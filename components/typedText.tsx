import {
  useCallback,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { countLetters, MAX_LETTERS } from "@/lib/keyboard/typing";

const SLIDE = { duration: 180, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };

type Props = {
  text: string;
  /** The part that scrolls. The window moves it with the page keys. */
  box: RefObject<HTMLDivElement | null>;
  /** Shown until somebody types. */
  children: ReactNode;
};

/** Big text with a caret. The newest line is at the bottom, old ones scroll. */
export function TypedText({ text, box, children }: Props) {
  const lines = useRef<HTMLParagraphElement>(null);
  const end = useRef<HTMLSpanElement>(null);
  const caret = useRef<HTMLSpanElement>(null);
  const caretTop = useRef(0);
  const height = useRef(0);

  /** Text only fades at an edge that hides more of it. */
  const fadeEdges = useCallback(() => {
    const { scrollTop, scrollHeight, clientHeight, style } = box.current!;
    const below = scrollHeight - clientHeight - scrollTop;
    style.setProperty("--above", scrollTop > 1 ? "0.9lh" : "0px");
    style.setProperty("--below", below > 1 ? "0.9lh" : "0px");
  }, [box]);

  const placeCaret = useCallback(() => {
    const { offsetLeft, offsetTop } = end.current!;
    // It glides along a line, but it doesn't fly across to the next one.
    const isSameLine = offsetTop === caretTop.current;
    caret.current!.style.transitionProperty = isSameLine ? "" : "none";
    caret.current!.style.transform = `translate(${offsetLeft}px, ${offsetTop}px)`;
    caretTop.current = offsetTop;
    height.current = lines.current!.offsetHeight;
    box.current!.scrollTop = box.current!.scrollHeight;
    fadeEdges();
  }, [box, fadeEdges]);

  useLayoutEffect(() => {
    const before = height.current;
    placeCaret();
    const growth = height.current - before;
    if (!before || !growth) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    lines.current!.animate(
      [{ transform: `translateY(${growth}px)` }, { transform: "none" }],
      SLIDE,
    );
  }, [text, placeCaret]);

  useLayoutEffect(() => {
    const sizes = new ResizeObserver(placeCaret);
    sizes.observe(lines.current!);
    return () => sizes.disconnect();
  }, [placeCaret]);

  const count = countLetters(text);
  const isFull = count >= MAX_LETTERS;

  return (
    <div className="relative mx-auto w-full max-w-[66rem] px-4 short:absolute short:top-3 short:right-80 short:left-24 short:w-auto short:px-0 short:pointer-coarse:top-2 in-[:fullscreen]:max-w-[80vw]">
      <div
        ref={box}
        onScroll={fadeEdges}
        className="flex h-[3lh] touch-pan-y flex-col overflow-x-hidden overflow-y-auto overscroll-contain font-display text-2xl leading-[1.4] font-light [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin] [mask-image:linear-gradient(transparent,black_var(--above),black_calc(100%-var(--below)),transparent)] sm:text-3xl short:h-[1lh] short:text-xl short:[mask-image:none] short:[scrollbar-width:none] sm:in-[:fullscreen]:text-4xl"
      >
        <p
          ref={lines}
          className="relative mt-auto [overflow-wrap:anywhere] whitespace-break-spaces [tab-size:4]"
        >
          {text}
          {/* A line without any letters would have no height. */}
          <span ref={end}>{"\u200B"}</span>
          <span
            ref={caret}
            aria-hidden="true"
            className="absolute top-0 left-0 transition-transform duration-75 motion-reduce:transition-none"
          >
            {/* A new key starts the blinking over, so it stays bright while typing. */}
            <span
              key={text}
              className="block h-[1.25em] w-[0.1em] animate-pulse rounded-full bg-primary motion-reduce:animate-none"
            />
          </span>
          {!text && (
            <span className="pl-[0.3em] text-muted-foreground">{children}</span>
          )}
        </p>
      </div>
      <p
        className={`mt-1 text-right text-xs tabular-nums short:mt-0 short:text-left ${isFull ? "text-primary" : "text-muted-foreground"}`}
      >
        {count}/{MAX_LETTERS} characters
      </p>
      <p role="status" className="sr-only">
        {isFull && "The text is full. The keys still work."}
      </p>
    </div>
  );
}
