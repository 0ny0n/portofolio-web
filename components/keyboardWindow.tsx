"use client";

import { Maximize2, Minimize2, Volume2, VolumeX, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { RainGame } from "@/components/rainGame";
import { TypedText } from "@/components/typedText";
import { TypingTest } from "@/components/typingTest";
import { Button } from "@/components/ui/button";
import type { Key } from "@/lib/keyboard/layout";
import type { KeyboardScene } from "@/lib/keyboard/scene";
import {
  createKeySounds,
  fetchKeySounds,
  type KeySounds,
} from "@/lib/keyboard/sound";
import { loadSoundOn, saveSoundOn } from "@/lib/keyboard/soundSetting";
import { createWordListener } from "@/lib/magicWords";
import { createTapReader, typeInto } from "@/lib/keyboard/typing";
import { createTypingTest, typeInTest } from "@/lib/keyboard/typingTest";

const ZOOM = { duration: 480, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };
const ZOOM_BACK = { duration: 340, easing: "cubic-bezier(0.32, 0.72, 0, 1)" };
/** The time between two letters that the keyboard types by itself. */
const LETTER_MS = 55;
const FADE = { duration: 150, easing: "ease-out" };

/** Free typing, a typing test with this many seconds, or the rain game. */
export type Mode = "free" | 15 | 30 | "rain";
/** The mouse can't be the only way to choose, and Tab belongs to the keyboard. */
const MODES: { key: string; mode: Mode; name: string }[] = [
  { key: "F1", mode: "free", name: "Free typing" },
  { key: "F2", mode: 15, name: "15 seconds" },
  { key: "F3", mode: 30, name: "30 seconds" },
  { key: "F4", mode: "rain", name: "Word rain" },
];

/** Every key belongs to the keyboard, but these also move the typed text. */
function scrollText(box: HTMLElement, key: string) {
  const line = parseFloat(getComputedStyle(box).lineHeight);
  if (key === "PageUp") box.scrollTop -= box.clientHeight;
  else if (key === "PageDown") box.scrollTop += box.clientHeight;
  else if (key === "ArrowUp") box.scrollTop -= line;
  else if (key === "ArrowDown") box.scrollTop += line;
  else if (key === "Home") box.scrollTop = 0;
  else if (key === "End") box.scrollTop = box.scrollHeight;
}

/** Only Chrome and Edge have this, and it only works in full screen. */
type KeyLock = { lock: () => Promise<void>; unlock: () => void };
const findKeyLock = () =>
  (navigator as Navigator & { keyboard?: KeyLock }).keyboard;

type Props = {
  /** What the window starts with. */
  start: Mode;
  scene: KeyboardScene;
  /** The picture of the keyboard. It stays in here while the window is open. */
  canvas: HTMLCanvasElement;
  /** Where the picture belongs on the page. */
  home: HTMLElement;
  sounds: RefObject<KeySounds | null>;
  /** Hears about every key that is clicked or tapped. */
  tapped: RefObject<((key: Key) => void) | null>;
  /** The key that was pressed last, or that the mouse points at. */
  hint?: string;
  /** The window starts to close. */
  onLeave: () => void;
  onClose: () => void;
};

/**
 * Zooms the keyboard out of the page into a window of its own. In here, every
 * key press goes to the keyboard and none of them to the browser.
 */
export function KeyboardWindow({
  start,
  scene,
  canvas,
  home,
  sounds,
  tapped,
  hint,
  onLeave,
  onClose,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const textBox = useRef<HTMLDivElement>(null);
  const playRain = useRef<(key: string) => void>(null);
  const isLeaving = useRef(false);
  const [isSoundOn, setSoundOn] = useState(loadSoundOn);
  const [isFullScreen, setFullScreen] = useState(false);
  const [text, setText] = useState("");
  const [mode, setMode] = useState(start);
  const [test, setTest] = useState(createTypingTest);
  const [listen] = useState(createWordListener);

  const restart = useCallback(() => setTest(createTypingTest()), []);
  const chooseMode = useCallback(
    (next: Mode) => {
      setMode(next);
      restart();
    },
    [restart],
  );
  const endTest = useCallback(
    () => setTest((before) => ({ ...before, phase: "done" })),
    [],
  );

  /** What one key does besides moving and sounding. */
  const enter = useCallback(
    (key: string, isShortcut = false, isRepeat = false) => {
      const choice = MODES.find((entry) => entry.key === key);
      // Phones only get free typing.
      const canTest = !window.matchMedia("(pointer: coarse)").matches;
      if (choice && canTest) {
        if (!isRepeat) chooseMode(choice.mode);
      } else if (mode === "free") {
        setText((before) => typeInto(before, key, isShortcut));
        if (!isShortcut) listen(key);
        scrollText(textBox.current!, key);
      } else if (mode === "rain") {
        if (!isShortcut && !isRepeat) playRain.current?.(key);
      } else if (key === "Tab") {
        if (!isRepeat) restart();
      } else setTest((before) => typeInTest(before, key, isShortcut));
    },
    [mode, chooseMode, restart, listen],
  );

  /** The keyboard types a word by itself. */
  const typeOut = useCallback(
    (word: string) => {
      [...word].forEach((letter, index) => {
        const code = `Key${letter.toUpperCase()}`;
        window.setTimeout(() => scene.hold(code), index * LETTER_MS);
        window.setTimeout(() => scene.letGo(code), (index + 0.9) * LETTER_MS);
      });
    },
    [scene],
  );

  /** Moves between the page and the window. Resolves when it is there. */
  const zoom = useCallback(
    (isIn: boolean) => {
      const box = panel.current!;
      const place = stage.current!;
      const isCalm = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const timing = isCalm ? FADE : isIn ? ZOOM : ZOOM_BACK;
      // Without a first frame, the way back starts wherever the way in got to.
      const play = (target: Element, frames: Keyframe[], pseudo?: string) =>
        target.animate(isIn ? frames : frames.slice(0, 1), {
          ...timing,
          fill: "both",
          pseudoElement: pseudo,
        }).finished;
      const fade = [{ opacity: 0 }, { opacity: 1 }];

      // Puts the big keyboard exactly over its place on the page.
      const from = home.getBoundingClientRect();
      const scale = from.width / place.offsetWidth;
      const middle = {
        x: box.offsetLeft + (place.offsetLeft + place.offsetWidth / 2) * scale,
        y: box.offsetTop + (place.offsetTop + place.offsetHeight / 2) * scale,
      };
      const x = from.left + from.width / 2 - middle.x;
      const y = from.top + from.height / 2 - middle.y;
      const start = `translate(${x}px, ${y}px) scale(${scale})`;

      return Promise.all([
        play(dialog.current!, fade, "::backdrop"),
        ...(isCalm
          ? [play(box, fade)]
          : [
              play(box, [{ transform: start }, { transform: "none" }]),
              ...[...box.children]
                .filter((child) => child !== place)
                .map((child) => play(child, fade)),
            ]),
      ]);
    },
    [home],
  );

  useLayoutEffect(() => {
    let made: KeySounds | undefined;
    let isGone = false;
    dialog.current!.showModal();
    stage.current!.append(canvas);
    stage.current!.focus({ preventScroll: true });
    // The sound waits for the zoom, because its start would make that stutter.
    Promise.all([fetchKeySounds(), zoom(true)])
      .then(([recording]) => {
        if (isGone) return;
        made = createKeySounds(recording);
        made.setOn(loadSoundOn());
        sounds.current = made;
      })
      .catch((error) => console.warn("The keyboard has no sound:", error));
    return () => {
      isGone = true;
      home.append(canvas);
      made?.dispose();
      sounds.current = null;
    };
  }, [canvas, home, sounds, zoom]);

  const close = useCallback(async () => {
    if (isLeaving.current) return;
    isLeaving.current = true;
    if (document.fullscreenElement) await document.exitFullscreen();
    onLeave();
    await zoom(false);
    dialog.current?.close();
    onClose();
  }, [zoom, onLeave, onClose]);

  useEffect(() => {
    const read = createTapReader();
    tapped.current = (key) => enter(read(key));
    return () => {
      tapped.current = null;
    };
  }, [tapped, enter]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.type === "keyup") {
        scene.letGo(event.code);
        // A Mac doesn't report the end of keys that were held with Command.
        if (event.key === "Meta") scene.letGoAll();
        return;
      }
      // AltGr types letters in many languages, but it reports Ctrl and Alt.
      const isShortcut =
        (event.ctrlKey || event.altKey || event.metaKey) &&
        !event.getModifierState("AltGraph");
      enter(event.key, isShortcut, event.repeat);
      if (event.repeat) return;
      scene.hold(event.code);
      if (event.key !== "Escape") return;
      if (document.fullscreenElement) document.exitFullscreen();
      else close();
    };
    const early = { capture: true };
    window.addEventListener("keydown", handleKey, early);
    window.addEventListener("keyup", handleKey, early);
    // Another program gets the rest of the keys, for example after Alt+Tab.
    window.addEventListener("blur", scene.letGoAll);
    return () => {
      window.removeEventListener("keydown", handleKey, early);
      window.removeEventListener("keyup", handleKey, early);
      window.removeEventListener("blur", scene.letGoAll);
    };
  }, [scene, close, enter]);

  useEffect(() => {
    const element = dialog.current!;
    // The page behind the window stays where it is, only the text moves.
    const handleWheel = (event: WheelEvent) => {
      event.stopPropagation();
      const box = textBox.current;
      const isOnText = box?.contains(event.target as Node);
      if (isOnText && box!.scrollHeight > box!.clientHeight) return;
      event.preventDefault();
      if (box) box.scrollTop += event.deltaY;
    };
    const handleFullScreen = () => {
      const isFull = !!document.fullscreenElement;
      setFullScreen(isFull);
      if (!isFull) findKeyLock()?.unlock();
    };
    element.addEventListener("wheel", handleWheel, { passive: false });
    document.addEventListener("fullscreenchange", handleFullScreen);
    return () => {
      element.removeEventListener("wheel", handleWheel);
      document.removeEventListener("fullscreenchange", handleFullScreen);
    };
  }, []);

  const toggleFullScreen = async () => {
    try {
      if (document.fullscreenElement) return await document.exitFullscreen();
      await panel.current!.requestFullscreen();
      await findKeyLock()?.lock();
    } catch (error) {
      console.warn("Full screen is off:", error);
    }
  };

  const toggleSound = () => {
    setSoundOn(!isSoundOn);
    saveSoundOn(!isSoundOn);
    sounds.current?.setOn(!isSoundOn);
  };

  const shortcuts = !findKeyLock()
    ? "Careful with Ctrl+W, that one still closes the tab."
    : isFullScreen
      ? "Ctrl+W is safe now. So are Alt+Tab and the Windows key."
      : "Careful with Ctrl+W, that one still closes the tab. Full screen stops that.";

  const escape = (
    <kbd className="font-sans text-muted-foreground pointer-coarse:hidden">
      Esc
    </kbd>
  );

  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby="keyboard-window-title"
      aria-describedby="keyboard-window-help"
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none touch-none place-items-center overflow-hidden bg-transparent p-0 text-foreground backdrop:bg-background/55 backdrop:backdrop-blur-md open:grid"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClose={onClose}
    >
      <div
        ref={panel}
        className="relative flex w-[min(80rem,calc(100vw-1rem))] origin-top-left flex-col select-none sm:w-[min(80rem,calc(100vw-3rem))]"
      >
        <div className="absolute inset-0 rounded-xl border bg-popover shadow-2xl shadow-black/60 in-[:fullscreen]:rounded-none in-[:fullscreen]:border-0" />
        <div
          className="relative flex items-center gap-1 py-2 pr-2 pl-4 sm:pl-5"
          // A clicked button would keep the focus and show a ring while typing.
          onMouseDown={(event) => event.preventDefault()}
        >
          <h3 id="keyboard-window-title" className="font-semibold">
            Rainy75
          </h3>
          <div
            role="group"
            aria-label="What to type"
            className="ml-4 flex gap-1 max-md:hidden pointer-coarse:hidden short:hidden"
          >
            {MODES.map(({ key, mode: own, name }) => (
              <Button
                key={key}
                variant="ghost"
                size="sm"
                aria-pressed={mode === own}
                className="text-muted-foreground aria-pressed:bg-accent aria-pressed:text-foreground"
                onClick={() => chooseMode(own)}
              >
                {name}
                <kbd className="font-sans text-xs text-muted-foreground max-lg:hidden">
                  {key}
                </kbd>
              </Button>
            ))}
          </div>
          <div className="mr-auto" />
          <Button
            variant="ghost"
            className="pointer-coarse:h-11"
            aria-label={isSoundOn ? "Sound on" : "Sound off"}
            onClick={toggleSound}
          >
            {isSoundOn ? (
              <Volume2 aria-hidden="true" />
            ) : (
              <VolumeX aria-hidden="true" />
            )}
            {/* Between a phone and a laptop, the modes need this room. */}
            <span className="max-[22rem]:hidden md:max-lg:pointer-fine:hidden">
              {isSoundOn ? "Sound on" : "Sound off"}
            </span>
          </Button>
          {document.fullscreenEnabled && (
            <Button
              variant="ghost"
              className="pointer-coarse:h-11"
              aria-label={isFullScreen ? "Leave full screen" : "Full screen"}
              onClick={toggleFullScreen}
            >
              {isFullScreen ? (
                <Minimize2 aria-hidden="true" />
              ) : (
                <Maximize2 aria-hidden="true" />
              )}
              <span className="max-sm:hidden md:max-lg:pointer-fine:hidden">
                {isFullScreen ? "Leave full screen" : "Full screen"}
              </span>
              {isFullScreen && escape}
            </Button>
          )}
          <Button
            variant="ghost"
            className="pointer-coarse:size-11"
            aria-label="Close"
            onClick={close}
          >
            <X aria-hidden="true" />
            {!isFullScreen && escape}
          </Button>
        </div>

        {mode === "free" ? (
          <TypedText text={text} box={textBox}>
            <span className="pointer-coarse:hidden">
              Go on, type something. The word storm does more.
            </span>
            <span className="hidden pointer-coarse:inline">
              Go on, tap something. Maybe storm?
            </span>
          </TypedText>
        ) : mode === "rain" ? (
          <RainGame play={playRain} onTap={typeOut} />
        ) : (
          <TypingTest
            test={test}
            seconds={mode}
            onTimeUp={endTest}
            onRestart={restart}
          />
        )}

        <div
          ref={stage}
          tabIndex={-1}
          className={`relative w-full outline-none in-[:fullscreen]:h-auto in-[:fullscreen]:min-h-0 in-[:fullscreen]:flex-1 ${
            mode === "rain"
              ? "h-[min(36rem,calc(100dvh-12.75rem-min(16rem,34dvh)),46vw)] short:h-[calc(55dvh-7.5rem)]"
              : "h-[min(38rem,calc(100dvh-19rem),66vw)] sm:h-[min(36rem,calc(100dvh-20.5rem),46vw)] short:h-[calc(100dvh-4rem)]"
          }`}
        />

        <div
          id="keyboard-window-help"
          className="relative px-4 pt-1 pb-5 text-center short:hidden"
        >
          <p className="min-h-[1lh] text-lg">{hint}</p>
          <p className="mt-1 text-sm text-balance text-muted-foreground">
            <span className="pointer-coarse:hidden">{shortcuts}</span>
            <span className="hidden pointer-coarse:portrait:inline">
              {mode === "rain"
                ? "Tap a word, and the keyboard types it for you."
                : "Turn your phone on its side for bigger keys."}
            </span>
          </p>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
