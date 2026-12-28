import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  type RefObject,
} from "react";
import { BoatShape } from "@/components/paperBoat";
import { loadBest, saveBest } from "@/lib/keyboard/bestSpeed";
import {
  createRainGame,
  findLevel,
  MAX_MISSED,
  stepRain,
  tapInRain,
  typeInRain,
  type Drop,
} from "@/lib/keyboard/rainGame";

/** The longest step, so a busy moment doesn't cost anybody a word. */
const MAX_STEP = 0.05;
/** People who don't want movement see the words step down, not slide. */
const CALM_STEPS = 9;

type WordProps = {
  drop: Drop;
  lanes: number;
  isTarget: boolean;
  onTap: (drop: Drop) => void;
};

function FallingWord({ drop, lanes, isTarget, onTap }: WordProps) {
  const { word, typed, lane, end } = drop;
  const farewell = {
    caught:
      "animate-out fade-out slide-out-to-top-6 fill-mode-forwards duration-300 motion-reduce:hidden",
    missed: "animate-out fade-out fill-mode-forwards duration-300",
  };
  return (
    <span
      data-drop={drop.id}
      // The invisible edge around it is for fingers.
      className="absolute bottom-full after:absolute after:-inset-x-5 after:-top-2 after:-bottom-4"
      style={{ left: `${((lane + 0.5) / lanes) * 100}%` }}
      onPointerDown={(event) => {
        // With a mouse that would be too easy.
        if (event.pointerType !== "mouse") onTap(drop);
      }}
    >
      <span
        className={`flex flex-col items-center ${end ? farewell[end] : ""}`}
      >
        <span
          className={`h-7 w-px bg-linear-to-b from-transparent ${isTarget ? "to-primary" : "to-foreground/40"}`}
        />
        <span>
          <span className="text-primary">{word.slice(0, typed)}</span>
          {word.slice(typed)}
        </span>
      </span>
      {end === "missed" && (
        <span className="absolute top-full left-1/2 -mt-1 -ml-8 h-2 w-16 animate-ping rounded-[50%] border border-primary motion-reduce:hidden" />
      )}
    </span>
  );
}

type Props = {
  /** Hears every key while the game is open. */
  play: RefObject<((key: string) => void) | null>;
  /** Somebody caught this word with a finger. */
  onTap: (word: string) => void;
};

const startGame = () =>
  createRainGame(window.matchMedia("(pointer: coarse)").matches);

/** Words fall like rain. The water rises with every word that hits it. */
export function RainGame({ play, onTap }: Props) {
  const sky = useRef<HTMLDivElement>(null);
  const [game, setGame] = useState(startGame);
  const [, draw] = useReducer((count: number) => count + 1, 0);
  const { phase, drops, target, caught, missed } = game;

  const restart = useCallback(() => setGame(startGame()), []);
  useEffect(() => {
    play.current = (key) => {
      if (key === "Tab") return restart();
      typeInRain(game, key);
      draw();
    };
    return () => {
      play.current = null;
    };
  }, [play, game, restart]);

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let last = performance.now();
    let isAway = false;
    const step = (now: number) => {
      frame = requestAnimationFrame(step);
      const seconds = Math.min((now - last) / 1000, MAX_STEP);
      last = now;
      if (!isAway && stepRain(game, Math.max(0, seconds))) draw();
      const height = sky.current!.clientHeight;
      for (const node of sky.current!.children) {
        const id = Number((node as HTMLElement).dataset.drop);
        const drop = game.drops.find((entry) => entry.id === id);
        if (!drop) continue;
        const y = calm.matches
          ? Math.floor(drop.y * CALM_STEPS) / CALM_STEPS
          : drop.y;
        (node as HTMLElement).style.translate = `-50% ${y * height}px`;
      }
    };
    frame = requestAnimationFrame(step);
    // The rain waits for people who switch to another window.
    const leave = () => (isAway = true);
    const comeBack = () => (isAway = false);
    window.addEventListener("blur", leave);
    // Not every phone says when somebody is back, but a tap or a key does.
    const signs = ["focus", "pointerdown", "keydown"];
    for (const sign of signs) window.addEventListener(sign, comeBack, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("blur", leave);
      for (const sign of signs) {
        window.removeEventListener(sign, comeBack, true);
      }
    };
  }, [game]);

  const isDone = phase === "done";
  /** What there was to beat when this game started. */
  const [best, setBest] = useState(0);
  useEffect(() => setBest(loadBest("rain")), [game]);
  const isBest = isDone && caught > best;
  useEffect(() => {
    if (isBest) saveBest("rain", caught);
  }, [isBest, caught]);

  const left = MAX_MISSED - missed;
  const status = {
    ready: `${game.isTouch ? "Tap" : "Type"} the words before they hit the water${best ? `. Your best is ${best}` : ""}`,
    running: `${caught} caught, ${left} ${left === 1 ? "miss" : "misses"} left`,
    done: isBest
      ? best
        ? `New best! It was ${best} before`
        : "That's your first result"
      : `The water got to the top. Your best is ${best}`,
  }[phase];

  return (
    <div className="relative mx-auto w-full max-w-[66rem] px-4 in-[:fullscreen]:max-w-[80vw]">
      <div className="relative h-[min(16rem,34dvh)] short:h-[45dvh] overflow-hidden rounded-lg border bg-background font-display text-xl font-light sm:text-2xl">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-primary/25 transition-transform duration-700 ease-out motion-reduce:transition-none"
          style={{ transform: `translateY(${(1 - findLevel(game)) * 100}%)` }}
        >
          {/* It sits between two lanes, so no word hides it for long. */}
          <div className="absolute bottom-full left-1/3 w-12 -translate-x-1/2 translate-y-2 sm:w-14">
            <BoatShape className="origin-bottom animate-[rock_3.4s_ease-in-out_infinite_alternate] motion-reduce:animate-none" />
          </div>
          <svg
            viewBox="0 0 800 8"
            preserveAspectRatio="none"
            className="absolute bottom-full left-0 h-2 w-[200%] animate-[tide_7s_linear_infinite] fill-primary/25 motion-reduce:animate-none"
          >
            <path d="M0 8V4q50-6 100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0V8z" />
          </svg>
        </div>
        <div ref={sky} className="absolute inset-0">
          {drops.map((drop) => (
            <FallingWord
              key={drop.id}
              drop={drop}
              lanes={game.lanes}
              isTarget={drop === target}
              onTap={(tapped) => {
                if (tapInRain(game, tapped)) onTap(tapped.word);
                draw();
              }}
            />
          ))}
        </div>
        {isDone && (
          <p
            role="status"
            className="absolute inset-0 flex animate-in items-center justify-center gap-[0.35em] fade-in motion-reduce:animate-none"
          >
            You caught
            <span className="text-[1.7em] leading-none font-semibold text-primary">
              {caught}
            </span>
            {caught === 1 ? "word" : "words"}
          </p>
        )}
      </div>
      <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground tabular-nums">
        <span>{status}</span>
        <button
          type="button"
          className="shrink-0 hover:text-foreground pointer-coarse:py-2 pointer-coarse:pl-6 pointer-coarse:text-sm pointer-coarse:text-foreground"
          onMouseDown={(event) => event.preventDefault()}
          onClick={restart}
        >
          <span className="pointer-coarse:hidden">
            <kbd className="font-sans text-foreground">Tab</kbd> to start over
          </span>
          <span className="hidden pointer-coarse:inline">Start over</span>
        </button>
      </div>
    </div>
  );
}
