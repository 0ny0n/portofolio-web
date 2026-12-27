"use client";

import {
  CloudRain,
  FlipVertical2,
  Keyboard as KeyboardIcon,
  Layers,
} from "lucide-react";
import { LaterImage } from "@/components/laterImage";
import { markFound } from "@/lib/finds";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Mode } from "@/components/keyboardWindow";
import { Button } from "@/components/ui/button";
import type { Key } from "@/lib/keyboard/layout";
import type { Hover, KeyboardScene, PartId, View } from "@/lib/keyboard/scene";
import type { KeySounds } from "@/lib/keyboard/sound";

/** Comes with the 3D model, so it doesn't slow down the first visit. */
const loadWindow = () => import("@/components/keyboardWindow");
const KeyboardWindow = dynamic(
  () => loadWindow().then((module) => module.KeyboardWindow),
  { ssr: false },
);

const DESCRIPTION =
  "A light blue Rainy75 keyboard with black keycaps and colourful legends";

const PARTS: { id: PartId; name: string; text: string }[] = [
  {
    id: "keycaps",
    name: "Keycaps",
    text: "Black PBT keycaps with a different colour on almost every key. The set is called Underground A.",
  },
  {
    id: "y2",
    name: "Keygeek Y2",
    text: "The thocky ones. They're under 49 keys, like the letters, F1 to F12 and the spacebar. Nylon housing, UPE stem, 20 mm spring.",
  },
  {
    id: "silent",
    name: "KTT 1989 Silent",
    text: "The quiet ones, under 32 keys: the number row and most of the edge. Soft pads on the stem catch most of the noise.",
  },
  {
    id: "stabilizers",
    name: "Stabilizers",
    text: "They stop the long keys from wobbling. These are Durock V3, with thin strips inside so the wire doesn't rattle. That trick is called the Holee mod.",
  },
  {
    id: "plate",
    name: "FR4 plate",
    text: "The switches click into this. FR4 is the same stuff circuit boards are made of. Mine is stubborn, and a few keys still act up sometimes.",
  },
  {
    id: "foam",
    name: "Foam",
    text: "All the foam it came with. I left it in, because without it the board sounds hollow.",
  },
  {
    id: "board",
    name: "Tape mod",
    text: "Yes, that's tape on the circuit board. It makes the typing sound deeper. I put it on too early, so I had to poke holes in it for the stabilizer screws.",
  },
  {
    id: "case",
    name: "Case",
    text: "Light blue aluminium, with rubber between the metal and the circuit board. There's a mirror on the back, so flip it over.",
  },
];
const nameOf = (id: PartId) => PARTS.find((part) => part.id === id)!.name;

const CLOSED: View = {
  part: null,
  isOpen: false,
  isFlipped: false,
  isTyping: false,
};
/** By then the water of a page turn is gone. */
const TURN_MS = 1300;

/**
 * Runs a task once the visitor is within a screen of an element and the browser
 * has time. The wait keeps the work out of a page turn that lands there.
 */
function whenNear(element: Element, task: () => void) {
  let timer = 0;
  let idle = 0;
  const sight = new IntersectionObserver(
    ([entry]) => {
      window.clearTimeout(timer);
      if (!entry.isIntersecting) return;
      timer = window.setTimeout(() => {
        sight.disconnect();
        // Safari has no idle callback.
        if (window.requestIdleCallback) {
          idle = window.requestIdleCallback(task, { timeout: 3000 });
        } else task();
      }, TURN_MS);
    },
    { rootMargin: "100% 0px" },
  );
  sight.observe(element);
  return () => {
    sight.disconnect();
    window.clearTimeout(timer);
    window.cancelIdleCallback?.(idle);
  };
}

function describe(hover: Hover) {
  if (!hover) return undefined;
  if ("part" in hover) return `Look closer: ${nameOf(hover.part)}`;
  return `${hover.key.name}: ${nameOf(hover.key.switchKind)} switch`;
}

export function Keyboard() {
  const stage = useRef<HTMLDivElement>(null);
  /** The place of the canvas on the page. It moves into the window and back. */
  const home = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sounds = useRef<KeySounds | null>(null);
  const tapped = useRef<((key: Key) => void) | null>(null);
  const [scene, setScene] = useState<KeyboardScene>();
  /** Some work computers have no 3D. They keep the picture and the texts. */
  const [isStill, setStill] = useState(false);
  const [view, setView] = useState<View>(CLOSED);
  const [hover, setHover] = useState<Hover>(null);
  /** What the window opened with, or null while it is closed. */
  const [windowMode, setWindowMode] = useState<Mode | null>(null);
  const isWindowOpen = windowMode !== null;

  const openWindow = useCallback((mode: Mode) => {
    setView({ ...CLOSED, isTyping: true });
    setWindowMode(mode);
  }, []);
  const leaveWindow = useCallback(() => setView(CLOSED), []);
  const closeWindow = useCallback(() => {
    setWindowMode(null);
    // The key that was pressed last says nothing out here.
    setHover(null);
  }, []);

  useEffect(() => {
    if (!stage.current) return;
    const run = new AbortController();
    let made: KeyboardScene | undefined;
    const cancel = whenNear(stage.current, async () => {
      try {
        const [{ createKeyboardScene }] = await Promise.all([
          import("@/lib/keyboard/scene"),
          loadWindow(),
        ]);
        if (run.signal.aborted || !canvas.current) return;
        made = await createKeyboardScene(canvas.current, run.signal, {
          hover: setHover,
          select: (part) => setView({ ...CLOSED, part }),
          open: () => openWindow("free"),
          press: (key, isDown) => {
            if (isDown) setHover({ key });
            sounds.current?.play(key, isDown);
          },
          tap: (key) => tapped.current?.(key),
        });
        setScene(made);
      } catch (error) {
        // The still picture stays, and the texts work without the model.
        console.warn("The 3D keyboard is off:", error);
        if (!run.signal.aborted) setStill(true);
      }
    });
    return () => {
      run.abort();
      cancel();
      made?.dispose();
      setScene(undefined);
    };
  }, [openWindow]);

  useEffect(() => scene?.setView(view), [scene, view]);

  // The keyboard on the desk presses the keys of the one on the page. The real
  // keys still scroll the page there, and only the window takes them over.
  useEffect(() => {
    if (!scene || !stage.current) return;
    let isInView = false;
    let timer = 0;
    let hasRippled = false;
    const sight = new IntersectionObserver(
      ([entry]) => {
        isInView = entry.isIntersecting;
        window.clearTimeout(timer);
        if (!isInView || hasRippled) return;
        timer = window.setTimeout(() => {
          hasRippled = true;
          scene.ripple();
        }, TURN_MS);
      },
      { threshold: 0.6 },
    );
    sight.observe(stage.current);
    const handleKey = (event: KeyboardEvent) => {
      if (isInView && !event.repeat) scene.type(event.code);
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      sight.disconnect();
      window.clearTimeout(timer);
      window.removeEventListener("keydown", handleKey);
    };
  }, [scene]);

  const part = PARTS.find(({ id }) => id === view.part);
  const isApart = view.isOpen || !!part;
  const hint = describe(hover);
  const help = isStill ? (
    "Pick a part to read about it."
  ) : view.isOpen ? (
    "Drag it around, or pick a part to look closer."
  ) : (
    <>
      <span className="pointer-coarse:hidden">Click</span>
      <span className="hidden pointer-coarse:inline">Tap</span> the keyboard to
      play with it, or drag it around.
      <span className="pointer-coarse:hidden">
        {" "}
        There&apos;s a typing test in there too.
      </span>
    </>
  );

  return (
    <div className="mt-20" data-small-changes>
      <h3 className="mb-2 text-center text-2xl font-semibold text-balance text-foreground">
        Oh, and I modded this keyboard
      </h3>
      <p className="mx-auto max-w-[56ch] text-center text-balance text-muted-foreground">
        I play a lot of games, so I&apos;m on a keyboard every day anyway. This
        Rainy75 is the second one I&apos;ve modded.
        {!isStill && " You can type on it, or take it apart."}
      </p>

      <div
        ref={stage}
        className="relative mt-4 aspect-[4/3] w-full select-none sm:aspect-[16/9]"
      >
        {!scene && (
          <LaterImage
            src="/keyboard.webp"
            alt={DESCRIPTION}
            width={2048}
            height={1152}
            className="absolute inset-0 h-full w-full object-contain"
          />
        )}
        <div ref={home} className="absolute inset-0">
          <canvas
            ref={canvas}
            role="img"
            aria-label={DESCRIPTION}
            className={`absolute inset-0 h-full w-full ${isWindowOpen ? "touch-none" : "touch-pan-y"} ${scene ? "" : "invisible"}`}
          />
        </div>
      </div>

      <div
        className={`mt-2 flex-wrap justify-center gap-3 ${isStill ? "hidden" : "flex"}`}
      >
        <Button
          size="lg"
          className="h-auto min-h-10 max-w-full py-2 whitespace-normal pointer-coarse:min-h-12"
          disabled={!scene}
          onClick={() => openWindow("free")}
        >
          <KeyboardIcon aria-hidden="true" />
          <span className="pointer-coarse:hidden">
            Try it yourself, type on your keyboard!
          </span>
          <span className="hidden pointer-coarse:inline">
            Try it yourself, tap the keys!
          </span>
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="pointer-coarse:h-12"
          disabled={!scene}
          onClick={() => openWindow("rain")}
        >
          <CloudRain aria-hidden="true" />
          Play word rain
        </Button>
      </div>
      {isWindowOpen && scene && canvas.current && home.current && (
        <KeyboardWindow
          start={windowMode}
          scene={scene}
          canvas={canvas.current}
          home={home.current}
          sounds={sounds}
          tapped={tapped}
          hint={hint}
          onLeave={leaveWindow}
          onClose={closeWindow}
        />
      )}

      <p
        aria-live={hint ? "off" : "polite"}
        className="mx-auto mt-2 flex min-h-24 max-w-[62ch] items-center justify-center text-center text-balance text-muted-foreground sm:min-h-14"
      >
        <span>{(!isWindowOpen && hint) || part?.text || help}</span>
      </p>

      <div
        className={`mt-4 flex-wrap justify-center gap-2 ${isStill ? "hidden" : "flex"}`}
      >
        <Button
          variant="outline"
          className="pointer-coarse:h-11"
          disabled={!scene}
          onClick={() => {
            setView({ ...CLOSED, isOpen: !isApart });
            if (!isApart) markFound("keyboard");
          }}
        >
          <Layers aria-hidden="true" />
          {isApart ? "Put it back together" : "Open it up"}
        </Button>
        <Button
          variant="outline"
          className="pointer-coarse:h-11"
          disabled={!scene}
          onClick={() => setView({ ...CLOSED, isFlipped: !view.isFlipped })}
        >
          <FlipVertical2 aria-hidden="true" />
          Flip it over
        </Button>
      </div>

      <div
        role="group"
        aria-label="Parts of the keyboard"
        className="mt-4 flex flex-wrap justify-center gap-2"
      >
        {PARTS.map(({ id, name }) => (
          <Button
            key={id}
            variant="secondary"
            size="sm"
            aria-pressed={view.part === id}
            className="pointer-coarse:h-11 aria-pressed:bg-accent aria-pressed:ring-1 aria-pressed:ring-primary"
            onClick={() =>
              setView({ ...CLOSED, part: view.part === id ? null : id })
            }
          >
            {name}
          </Button>
        ))}
      </div>
    </div>
  );
}
