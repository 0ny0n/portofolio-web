"use client";

import { FlipVertical2, Keyboard as KeyboardIcon, Layers } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardWindow } from "@/components/keyboardWindow";
import { Button } from "@/components/ui/button";
import type { Hover, KeyboardScene, PartId, View } from "@/lib/keyboard/scene";
import type { KeySounds } from "@/lib/keyboard/sound";

const DESCRIPTION =
  "My modded Rainy75, a light blue 75% keyboard with black keycaps and colourful legends";

const PARTS: { id: PartId; name: string; text: string }[] = [
  {
    id: "keycaps",
    name: "Keycaps",
    text: "Black PBT keycaps in Cherry profile with coloured legends. The set is called Underground A.",
  },
  {
    id: "y2",
    name: "Keygeek Y2",
    text: "Linear switches under 50 keys, including the spacebar. They have a nylon housing, a UPE stem and a 20 mm spring.",
  },
  {
    id: "silent",
    name: "KTT 1989 Silent",
    text: "Quiet linear switches under the 31 keys around the edge. Soft pads on the stem dampen the sound.",
  },
  {
    id: "stabilizers",
    name: "Stabilizers",
    text: "Durock V3 screw-in stabilizers keep the wide keys level. With the Holee mod, thin strips inside the stems stop the wire from rattling.",
  },
  {
    id: "plate",
    name: "FR4 plate",
    text: "The switches click into this plate. FR4 is the same glass fibre that circuit boards are made of.",
  },
  {
    id: "foam",
    name: "Foam",
    text: "I kept all the foam it came with. It fills the empty space, so the keyboard doesn't sound hollow.",
  },
  {
    id: "board",
    name: "Tape mod",
    text: "Tape on the back of the circuit board, also called the tempest mod. It makes the typing sound deeper.",
  },
  {
    id: "case",
    name: "Case",
    text: "Light blue aluminium. Rubber mounts keep the circuit board off the metal. Flip it over to see the mirror on its back.",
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
  const [scene, setScene] = useState<KeyboardScene>();
  const [view, setView] = useState<View>(CLOSED);
  const [hover, setHover] = useState<Hover>(null);
  const [isWindowOpen, setWindowOpen] = useState(false);

  const openWindow = useCallback(() => {
    setView({ ...CLOSED, isTyping: true });
    setWindowOpen(true);
  }, []);
  const leaveWindow = useCallback(() => setView(CLOSED), []);
  const closeWindow = useCallback(() => setWindowOpen(false), []);

  useEffect(() => {
    if (!stage.current) return;
    const run = new AbortController();
    let made: KeyboardScene | undefined;
    const cancel = whenNear(stage.current, async () => {
      try {
        const { createKeyboardScene } = await import("@/lib/keyboard/scene");
        if (run.signal.aborted || !canvas.current) return;
        made = await createKeyboardScene(canvas.current, run.signal, {
          hover: setHover,
          select: (part) => setView({ ...CLOSED, part }),
          open: openWindow,
          press: (key, isDown) => {
            if (isDown) setHover({ key });
            sounds.current?.play(key, isDown);
          },
        });
        setScene(made);
      } catch (error) {
        // The still picture stays, and the texts work without the model.
        console.warn("The 3D keyboard is off:", error);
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
  const help = view.isOpen ? (
    "Drag it to turn it, or pick a part to look closer."
  ) : (
    <>
      <span className="pointer-coarse:hidden">Click</span>
      <span className="hidden pointer-coarse:inline">Tap</span> the keyboard to
      make it big, or drag it to turn it.
    </>
  );

  return (
    <div className="mt-20" data-small-changes>
      <h3 className="mb-2 text-center text-2xl font-semibold text-foreground">
        My Keyboard
      </h3>
      <p className="mx-auto max-w-[56ch] text-center text-balance text-muted-foreground">
        A Rainy75 that I modded. Turn it around, press its keys, or open it up
        to see what&apos;s inside.
      </p>

      <div
        ref={stage}
        className="relative mt-4 aspect-[4/3] w-full select-none sm:aspect-[16/9]"
      >
        {!scene && (
          <img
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

      <div className="mt-2 flex justify-center">
        <Button
          size="lg"
          className="pointer-coarse:h-12"
          disabled={!scene}
          onClick={openWindow}
        >
          <KeyboardIcon aria-hidden="true" />
          <span className="pointer-coarse:hidden">
            Try it yourself, type on your keyboard!
          </span>
          <span className="hidden pointer-coarse:inline">
            Try it yourself, tap the keys!
          </span>
        </Button>
      </div>
      {isWindowOpen && scene && canvas.current && home.current && (
        <KeyboardWindow
          scene={scene}
          canvas={canvas.current}
          home={home.current}
          sounds={sounds}
          hint={hint}
          onLeave={leaveWindow}
          onClose={closeWindow}
        />
      )}

      <p
        aria-live={hint ? "off" : "polite"}
        className="mx-auto mt-2 flex min-h-[4.5rem] max-w-[62ch] items-center justify-center text-center text-balance text-muted-foreground sm:min-h-14"
      >
        <span>{(!isWindowOpen && hint) || part?.text || help}</span>
      </p>

      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Button
          variant="outline"
          className="pointer-coarse:h-11"
          disabled={!scene}
          onClick={() => setView({ ...CLOSED, isOpen: !isApart })}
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
