import {
  Fragment,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { CaretBar, FRAME_LOOK, TEXT_LOOK } from "@/components/typedText";
import { loadBest, saveBest } from "@/lib/keyboard/bestSpeed";
import { scoreTest, type TypingTest as Test } from "@/lib/keyboard/typingTest";

type WordProps = {
  word: string;
  /** Undefined until somebody gets there. */
  input?: string;
  isOpen: boolean;
};

const Word = memo(function Word({ word, input, isOpen }: WordProps) {
  const isWrong = input !== undefined && !isOpen && input !== word;
  return (
    <span
      data-open={isOpen || undefined}
      className={`inline-block ${isWrong ? "underline decoration-destructive-foreground decoration-2 underline-offset-[0.2em]" : ""}`}
    >
      {[...word.padEnd(input?.length ?? 0)].map((letter, index) => {
        const typed = input?.[index];
        const look = !typed
          ? "text-muted-foreground"
          : typed === word[index]
            ? "text-foreground"
            : "text-destructive-foreground";
        return (
          <span key={index} className={look}>
            {/* Letters that don't belong there hang over the end of the word. */}
            {word[index] ?? typed}
          </span>
        );
      })}
    </span>
  );
});

type Props = {
  test: Test;
  seconds: number;
  onTimeUp: () => void;
  onRestart: () => void;
};

/** Three lines of words. The one that is being typed stays in the middle. */
export function TypingTest({ test, seconds, onTimeUp, onRestart }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const lines = useRef<HTMLParagraphElement>(null);
  const caret = useRef<HTMLSpanElement>(null);
  const caretTop = useRef(-1);
  const [left, setLeft] = useState(seconds);
  const { phase, words, typed } = test;

  const placeCaret = useCallback(() => {
    if (!lines.current) return;
    const word = lines.current.querySelector<HTMLElement>("[data-open]")!;
    const letter = word.children[typed.at(-1)!.length] as HTMLElement;
    const last = word.lastElementChild as HTMLElement;
    const x = letter?.offsetLeft ?? last.offsetLeft + last.offsetWidth;
    const y = word.offsetTop;
    const isSameLine = y === caretTop.current;
    caret.current!.style.transitionProperty = isSameLine ? "" : "none";
    caret.current!.style.transform = `translate(${x}px, ${y}px)`;
    caretTop.current = y;
    const height = word.offsetHeight;
    const row = Math.round(y / height);
    const above = Math.round(box.current!.clientHeight / height) > 1 ? 1 : 0;
    const shift = Math.max(0, row - above) * height;
    lines.current.style.transform = `translateY(${-shift}px)`;
  }, [typed]);

  useLayoutEffect(placeCaret, [placeCaret, phase]);
  useEffect(() => {
    const sizes = new ResizeObserver(placeCaret);
    sizes.observe(box.current!);
    return () => sizes.disconnect();
  }, [placeCaret]);

  useEffect(() => {
    if (phase === "ready") setLeft(seconds);
    if (phase !== "running") return;
    const start = performance.now();
    const ticks = window.setInterval(() => {
      const gone = (performance.now() - start) / 1000;
      setLeft(Math.max(0, Math.ceil(seconds - gone)));
    }, 100);
    const end = window.setTimeout(onTimeUp, seconds * 1000);
    return () => {
      window.clearInterval(ticks);
      window.clearTimeout(end);
    };
  }, [phase, seconds, onTimeUp]);

  const isDone = phase === "done";
  const { speed, accuracy } = scoreTest(test, seconds);

  /** What there was to beat when this test started. */
  const [best, setBest] = useState(0);
  useEffect(() => {
    if (phase === "ready") setBest(loadBest(seconds));
  }, [phase, seconds]);
  const isBest = isDone && speed > best;
  useEffect(() => {
    if (isBest) saveBest(seconds, speed);
  }, [isBest, seconds, speed]);

  const status = {
    ready: `${seconds} seconds, from your first letter${best ? `. Your best is ${best}` : ""}`,
    running: `${left} seconds left`,
    done: isBest
      ? best
        ? `New best! It was ${best} before`
        : "That's your first result"
      : best
        ? `Time's up. Your best is ${best}`
        : "Time's up",
  }[phase];

  return (
    <div className={FRAME_LOOK}>
      <div
        ref={box}
        className={`${TEXT_LOOK} overflow-hidden ${isDone ? "justify-center" : ""}`}
      >
        {isDone ? (
          // The key keeps the shift of the words away from the result.
          <p
            key="result"
            role="status"
            className="flex animate-in items-baseline justify-center gap-[0.35em] fade-in motion-reduce:animate-none"
          >
            <span className="text-[1.7em] leading-none font-semibold text-primary">
              {speed}
            </span>
            <span className="text-muted-foreground">words per minute,</span>
            <span className="text-[1.7em] leading-none font-semibold">
              {accuracy}%
            </span>
            <span className="text-muted-foreground">right</span>
          </p>
        ) : (
          <p
            key="words"
            ref={lines}
            className="relative transition-transform duration-150 motion-reduce:transition-none"
          >
            {words.map((word, index) => (
              <Fragment key={index}>
                <Word
                  word={word}
                  input={typed[index]}
                  isOpen={index === typed.length - 1}
                />{" "}
              </Fragment>
            ))}
            <CaretBar ref={caret} beat={typed} />
          </p>
        )}
      </div>
      <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground tabular-nums short:hidden">
        <span>{status}</span>
        <button
          type="button"
          className="hover:text-foreground"
          onMouseDown={(event) => event.preventDefault()}
          onClick={onRestart}
        >
          <kbd className="font-sans text-foreground">Tab</kbd> for new words
        </button>
      </div>
    </div>
  );
}
