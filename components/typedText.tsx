import { useCallback, useLayoutEffect, useRef, type ReactNode } from "react";

const SLIDE = { duration: 180, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };

type Props = {
  text: string;
  /** Shown until somebody types. */
  children: ReactNode;
};

/** Big text with a caret. The newest line is at the bottom, old ones fade out. */
export function TypedText({ text, children }: Props) {
  const lines = useRef<HTMLParagraphElement>(null);
  const end = useRef<HTMLSpanElement>(null);
  const caret = useRef<HTMLSpanElement>(null);
  const caretTop = useRef(0);
  const height = useRef(0);

  const placeCaret = useCallback(() => {
    const { offsetLeft, offsetTop } = end.current!;
    // It glides along a line, but it doesn't fly across to the next one.
    const isSameLine = offsetTop === caretTop.current;
    caret.current!.style.transitionProperty = isSameLine ? "" : "none";
    caret.current!.style.transform = `translate(${offsetLeft}px, ${offsetTop}px)`;
    caretTop.current = offsetTop;
    height.current = lines.current!.offsetHeight;
  }, []);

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

  return (
    <div className="pointer-events-none relative mx-auto flex h-[3lh] w-full max-w-[66rem] flex-col justify-end overflow-hidden px-4 font-display text-2xl leading-[1.4] font-light [mask-image:linear-gradient(transparent,black_1.6lh)] sm:text-3xl short:absolute short:top-3 short:pointer-coarse:top-4 short:right-80 short:left-24 short:h-[1lh] short:w-auto short:text-xl short:[mask-image:none] in-[:fullscreen]:max-w-[80vw] sm:in-[:fullscreen]:text-4xl">
      <p
        ref={lines}
        className="relative [overflow-wrap:anywhere] whitespace-break-spaces [tab-size:4]"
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
  );
}
