import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  type RefObject,
} from "react";
import { FRAME_LOOK } from "@/components/typedText";
import { loadBest, saveBest } from "@/lib/keyboard/bestSpeed";
import {
  createRainGame,
  findLevel,
  LANES,
  MAX_MISSED,
  stepRain,
  typeInRain,
  type Drop,
} from "@/lib/keyboard/rainGame";

/** The longest step, so a busy moment doesn't cost anybody a word. */
const MAX_STEP = 0.05;
/** People who don't want movement see the words step down, not slide. */
const CALM_STEPS = 9;

function FallingWord({ drop, isTarget }: { drop: Drop; isTarget: boolean }) {
  const { word, typed, lane, end } = drop;
  const farewell = {
    caught:
      "animate-out fade-out slide-out-to-top-6 fill-mode-forwards duration-300 motion-reduce:hidden",
    missed: "animate-out fade-out fill-mode-forwards duration-300",
  };
  return (
    <span
      data-drop={drop.id}
      className="absolute bottom-full"
      style={{ left: `${((lane + 0.5) / LANES) * 100}%` }}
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
};

/** Words fall like rain. The water rises with every word that hits it. */
export function RainGame({ play }: Props) {
  const sky = useRef<HTMLDivElement>(null);
  const [game, setGame] = useState(createRainGame);
  const [, draw] = useReducer((count: number) => count + 1, 0);
  const { phase, drops, target, caught, missed } = game;

  const restart = useCallback(() => setGame(createRainGame()), []);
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
    window.addEventListener("focus", comeBack);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("blur", leave);
      window.removeEventListener("focus", comeBack);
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
    ready: `Type the words before they hit the water${best ? `. Your best is ${best}` : ""}`,
    running: `${caught} caught, the water is full after ${left} more`,
    done: isBest
      ? best
        ? `New best! It was ${best} before`
        : "That's your first result"
      : `The water got to the top. Your best is ${best}`,
  }[phase];

  return (
    <div className={FRAME_LOOK}>
      <div className="relative h-[min(16rem,34dvh)] overflow-hidden rounded-lg border bg-background font-display text-xl font-light sm:text-2xl">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-primary/25 transition-transform duration-700 ease-out motion-reduce:transition-none"
          style={{ transform: `translateY(${(1 - findLevel(game)) * 100}%)` }}
        >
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
            <FallingWord key={drop.id} drop={drop} isTarget={drop === target} />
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
      <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground tabular-nums short:hidden">
        <span>{status}</span>
        <button
          type="button"
          className="hover:text-foreground"
          onMouseDown={(event) => event.preventDefault()}
          onClick={restart}
        >
          <kbd className="font-sans text-foreground">Tab</kbd> to start over
        </button>
      </div>
    </div>
  );
}
