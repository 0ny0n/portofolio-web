"use client";

import { useEffect, useRef, useState } from "react";

const BEFORE_MB = 1420;
const AFTER_MB = 367;
/** One container on the screen. */
const BLOCK_MB = 100;
const INKS = ["#6a49c4", "#2da79c", "#dca514", "#dd6a1c", "#d93a75"];
/** By then a page turn that lands here is over. */
const START_MS = 1000;

/** The time between two containers that fall. */
const FALL_GAP_MS = 55;

const nameSize = (megabytes: number) =>
  megabytes >= 1000
    ? `${(megabytes / 1000).toFixed(2)} GB`
    : `${Math.round(megabytes)} MB`;

/** How much of each container is filled, from 0 to 1. */
const fill = (total: number, index: number) =>
  Math.min(1, Math.max(0, total / BLOCK_MB - index));
const BLOCKS = Array.from(
  { length: Math.ceil(BEFORE_MB / BLOCK_MB) },
  (_, index) => ({
    before: fill(BEFORE_MB, index),
    after: fill(AFTER_MB, index),
  }),
);

function Row({ isCut }: { isCut: boolean }) {
  return (
    <div className="flex gap-[3px]">
      {BLOCKS.map(({ before, after }, index) => (
        <span
          key={index}
          data-gone={isCut && !after ? "" : undefined}
          className="cargo"
          style={{
            flexGrow: before,
            backgroundColor: INKS[index % INKS.length],
            clipPath:
              isCut && after && after < 1
                ? `inset(0 ${(1 - after) * 100}% 0 0)`
                : undefined,
            transitionDelay: isCut
              ? `${(BLOCKS.length - index) * FALL_GAP_MS}ms`
              : undefined,
          }}
        />
      ))}
    </div>
  );
}

/** The Docker result: the containers I didn't need fall off the ship. */
export function ImageSize() {
  const root = useRef<HTMLElement>(null);
  const [isCut, setCut] = useState(false);
  const [size, setSize] = useState(BEFORE_MB);

  // The number goes down together with the containers.
  useEffect(() => {
    if (!isCut) return setSize(BEFORE_MB);
    const isStill = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (isStill.matches) return setSize(AFTER_MB);
    const start = performance.now();
    const timer = window.setInterval(() => {
      const fallen = ((performance.now() - start) / FALL_GAP_MS) * BLOCK_MB;
      setSize(Math.max(AFTER_MB, BEFORE_MB - fallen));
      if (BEFORE_MB - fallen <= AFTER_MB) window.clearInterval(timer);
    }, 40);
    return () => window.clearInterval(timer);
  }, [isCut]);

  useEffect(() => {
    let timer = 0;
    const sight = new IntersectionObserver(
      ([entry]) => {
        window.clearTimeout(timer);
        if (!entry.isIntersecting) return;
        timer = window.setTimeout(() => {
          sight.disconnect();
          setCut(true);
        }, START_MS);
      },
      { threshold: 0.8 },
    );
    sight.observe(root.current!);
    return () => {
      sight.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  const replay = () => {
    setCut(false);
    window.setTimeout(() => setCut(true), 450);
  };

  return (
    <figure ref={root} data-small-changes className="max-w-2xl pt-1 pb-2">
      <div
        role="img"
        aria-label="The Docker image was 1.42 GB before and is 367 MB after, 74% smaller."
        className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 text-[min(0.875rem,3.8vw)] tabular-nums"
      >
        <span className="text-muted-foreground">Before</span>
        <Row isCut={false} />
        <span>1.42 GB</span>
        <span className="text-muted-foreground">After</span>
        <Row isCut={isCut} />
        <span className="min-w-[4.2em] font-semibold text-primary">
          {nameSize(size)}
        </span>
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
        One container is 100 MB.
        <button
          type="button"
          className="cursor-pointer text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground pointer-coarse:py-3"
          onClick={replay}
        >
          Unload it again
        </button>
      </figcaption>
    </figure>
  );
}
