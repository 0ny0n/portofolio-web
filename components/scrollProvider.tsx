"use client";

import type React from "react";
import Lenis from "lenis";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import InteractiveBackground from "@/components/interactiveBackground";
import { SectionRail } from "@/components/sectionRail";
import type { createDive } from "@/lib/dive";
import { createFlood } from "@/lib/flood";
import { catchRainOnCards } from "@/lib/rainOnCards";
import { createPager, findSection, sectionRange } from "@/lib/pager";
import { SECTIONS, type SectionId } from "@/lib/sections";

/** Until the dives are here, and in browsers without them, the flood takes over. */
const NO_DIVE: ReturnType<typeof createDive> = {
  isReady: () => false,
  isPlaying: () => false,
  play: () => {},
  dispose: () => {},
};
const STICKY_KEY = "sticky-scroll";
/** How far the page moves with the water, in screens. */
const DRIFT = 0.09;
/** Scrolling freely back and forth should not flood the screen again and again. */
const FLOOD_REST_MS = 700;
/** How long something the page scrolled to stays marked. */
const FOUND_MS = 3200;

/** The space between the header and something the page scrolled to. */
const TARGET_TOP = 96;

type Landing = "start" | "end" | HTMLElement;

function findLanding(index: number, landing: Landing) {
  const range = sectionRange(index);
  if (!(landing instanceof HTMLElement)) return range[landing];
  const top = landing.getBoundingClientRect().top + window.scrollY - TARGET_TOP;
  return Math.min(range.end, Math.max(range.start, top));
}

type Scroll = {
  /** `target` is the id of something inside the section. */
  scrollToSection: (id: SectionId, target?: string) => void;
  isSticky: boolean;
  setSticky: (isSticky: boolean) => void;
};

const ScrollContext = createContext<Scroll>({
  scrollToSection: () => {},
  isSticky: true,
  setSticky: () => {},
});

export const useScrollToSection = () =>
  useContext(ScrollContext).scrollToSection;

/** Sticky scroll moves the page one section at a time. */
export function useStickyScroll() {
  const { isSticky, setSticky } = useContext(ScrollContext);
  return { isSticky, setSticky };
}

function loadSticky() {
  try {
    const saved = localStorage.getItem(STICKY_KEY);
    if (saved) return saved === "on";
  } catch {
    // Some browsers block storage. The default still works.
  }
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function saveSticky(isSticky: boolean) {
  try {
    localStorage.setItem(STICKY_KEY, isSticky ? "on" : "off");
  } catch {
    // The choice then lasts until the page closes.
  }
}

export function ScrollProvider({ children }: { children: React.ReactNode }) {
  const [active, setActive] = useState(0);
  const [isSticky, setIsSticky] = useState(true);
  const stickyRef = useRef(true);
  const floodLayer = useRef<HTMLDivElement>(null);
  const diveLayer = useRef<HTMLCanvasElement>(null);
  const goTo = useRef<Scroll["scrollToSection"]>(() => {});

  const applySticky = useCallback((next: boolean) => {
    stickyRef.current = next;
    document.documentElement.dataset.sticky = next ? "on" : "off";
    setIsSticky(next);
  }, []);

  useEffect(() => {
    const main = document.querySelector("main");
    const sections = SECTIONS.flatMap(
      ({ id }) => document.getElementById(id) ?? [],
    );
    if (!floodLayer.current || !diveLayer.current) return;
    if (!main || sections.length < SECTIONS.length) return;
    applySticky(loadSticky());
    const flood = createFlood(floodLayer.current);
    const divingCanvas = diveLayer.current;
    let dive = NO_DIVE;
    let isGone = false;
    // The page is readable without them, so they don't hold it up.
    import("@/lib/dive").then(
      ({ createDive }) => {
        if (!isGone) dive = createDive(divingCanvas, main, sections);
      },
      (error) => console.warn("The dives are off:", error),
    );
    const stopRainOnCards = catchRainOnCards(main);
    const touchFirst = window.matchMedia("(pointer: coarse)");
    let current = findSection(0);
    let isTurning = false;
    let floodedAt = -Infinity;
    let waiting: (() => void) | undefined;
    setActive(current);

    const lenis: Lenis = new Lenis({
      autoRaf: true,
      allowNestedScroll: true,
      smoothKeyboard: true,
      virtualScroll: (data) => !stickyRef.current || pager.handle(data),
    });

    const endFlood = () => {
      floodedAt = performance.now();
      waiting?.();
      waiting = undefined;
    };

    /** Lets the water carry the page away, then brings the new section in with it. */
    const turnTo = (index: number, landing: Landing) => {
      if (flood.isPlaying() || dive.isPlaying()) {
        waiting = () => turnTo(index, landing);
        return;
      }
      const from = lenis.scroll;
      const step = index > current ? 1 : -1;
      const drift = touchFirst.matches ? 0 : window.innerHeight * DRIFT * step;
      const moveTo = (y: number) =>
        lenis.scrollTo(y, { immediate: true, force: true });

      isTurning = true;
      if (dive.isReady(current, index)) {
        const arrive = () => moveTo(findLanding(index, landing));
        dive.play({
          from: current,
          to: index,
          onHidden: () => {
            current = index;
            setActive(index);
            arrive();
          },
          onEnd: () => {
            arrive();
            isTurning = false;
            pager.land();
            endFlood();
          },
        });
        return;
      }
      flood.play(step > 0 ? "rise" : "pour", (at) => {
        if (at < 0.5) {
          moveTo(from + drift * (at * 2) ** 2);
          return;
        }
        if (current !== index) {
          current = index;
          setActive(index);
        }
        moveTo(findLanding(index, landing) - drift * (2 - at * 2) ** 3);
        if (at < 1) return;
        isTurning = false;
        pager.land();
        endFlood();
      });
    };

    const pager = createPager({
      lenis: () => lenis,
      current: () => current,
      isTurning: () => isTurning,
      turnTo: (index) => turnTo(index, index > current ? "start" : "end"),
    });

    const handleScroll = () => {
      if (isTurning) return;
      const next = findSection(current);
      if (next === current) return;
      const isForward = next > current;
      current = next;
      setActive(next);
      const isRested = performance.now() - floodedAt > FLOOD_REST_MS;
      if (flood.isPlaying() || !isRested) return;
      flood.play(isForward ? "rise" : "pour", (at) => {
        if (at === 1) endFlood();
      });
    };
    window.addEventListener("scroll", handleScroll, { passive: true });

    goTo.current = (id, targetId) => {
      const index = SECTIONS.findIndex((section) => section.id === id);
      const target = targetId ? document.getElementById(targetId) : null;
      const landing = target ?? "start";
      if (index === current) lenis.scrollTo(findLanding(index, landing));
      else turnTo(index, landing);
      if (!target) return;
      target.focus({ preventScroll: true });
      target.dataset.found = "";
      window.setTimeout(() => delete target.dataset.found, FOUND_MS);
    };

    return () => {
      isGone = true;
      window.removeEventListener("scroll", handleScroll);
      stopRainOnCards();
      flood.dispose();
      dive.dispose();
      lenis.destroy();
    };
  }, [applySticky]);

  const scroll = useMemo<Scroll>(
    () => ({
      scrollToSection: (id, target) => goTo.current(id, target),
      isSticky,
      setSticky: (next) => {
        applySticky(next);
        saveSticky(next);
      },
    }),
    [isSticky, applySticky],
  );

  const isRainClose = active === 0 || active === SECTIONS.length - 1;

  return (
    <ScrollContext.Provider value={scroll}>
      <InteractiveBackground
        followCursor={true}
        rainColor="rgb(205, 212, 255)"
        style={{
          zIndex: -1,
          opacity: isRainClose ? 1 : 0.4,
          transition: "opacity 900ms ease",
        }}
      />
      {children}
      <canvas ref={diveLayer} aria-hidden="true" className="dive" />
      <SectionRail active={active} onSelect={scroll.scrollToSection} />
      <div ref={floodLayer} aria-hidden="true" className="flood">
        <div className="flood-blur backdrop-blur-[5px]" />
        <div className="flood-blur backdrop-blur-[16px]" />
        <canvas />
      </div>
    </ScrollContext.Provider>
  );
}
