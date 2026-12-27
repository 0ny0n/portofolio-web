// components/InteractiveBackground.tsx
"use client";

import React, { useEffect, useRef } from "react";
import type { createLightning } from "@/lib/lightning";
import type { createNightSky } from "@/lib/nightSky";
import { rainSurfaces, type RainSurface } from "@/lib/rainSurfaces";
import { getWeather, watchWeather, type Weather } from "@/lib/weather";

type Props = {
  mode?: "stars" | "rain";
  followCursor?: boolean;
  rainColor?: string;
  style?: React.CSSProperties;
};

/** `depth` runs from 0, far away, to 1, right in front of the screen. */
type Drop = {
  x: number;
  y: number;
  depth: number;
};

type Splash = {
  surface: RainSurface;
  x: number;
  y: number;
  depth: number;
  age: number;
  /** Each bead leaves the water with its own sideways and upward speed. */
  beads: { side: number; up: number }[];
};

const SPLASH_LIFE = 0.42;
/** Everything that has its own reaction to a press. */
const NOT_SKY =
  "a, button, label, input, textarea, header, dialog, canvas, .hero-name, .skill-case, [data-slot=card], [data-water]";
/** A drop that waits up here until the weather needs it. */
const WAITING = -1e6;
/** `share` is the number of drops compared to normal rain. */
const LOOKS: Record<
  Weather,
  { share: number; speed: number; wind: number; night: number }
> = {
  rain: { share: 1, speed: 1, wind: 0, night: 0 },
  keycaps: { share: 1, speed: 1, wind: 0, night: 0 },
  storm: { share: 2.2, speed: 1.35, wind: 0.24, night: 0 },
  clear: { share: 0, speed: 1, wind: 0, night: 1 },
};

/** The legend colours of my keycaps, a bit brighter because rain is thin. */
const KEYCAP_INKS = ["#8d6cf0", "#3fd0c2", "#f2bc2e", "#f5852f", "#f0538f"];

const lengthOf = (depth: number) => 12 + 88 * depth * depth;
const speedOf = (depth: number) => 560 + 1040 * depth;

/** One streak with soft sides and a fading tail, stretched to draw every drop. */
function createStreak(color: string) {
  const streak = document.createElement("canvas");
  streak.width = 16;
  streak.height = 128;
  const context = streak.getContext("2d");
  if (!context) return streak;
  context.fillStyle = color;
  context.fillRect(0, 0, 16, 128);
  context.globalCompositeOperation = "destination-in";
  const tail = context.createLinearGradient(0, 0, 0, 128);
  tail.addColorStop(0, "transparent");
  tail.addColorStop(0.6, "rgba(0, 0, 0, 0.35)");
  tail.addColorStop(0.95, "black");
  tail.addColorStop(1, "transparent");
  context.fillStyle = tail;
  context.fillRect(0, 0, 16, 128);
  const sides = context.createLinearGradient(0, 0, 16, 0);
  sides.addColorStop(0, "transparent");
  sides.addColorStop(0.5, "black");
  sides.addColorStop(1, "transparent");
  context.fillStyle = sides;
  context.fillRect(0, 0, 16, 128);
  return streak;
}

export default function InteractiveBackground({
  mode = "stars",
  followCursor = true,
  rainColor = "rgba(255,255,255,0.7)",
  style,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number>(0);
  const dropsRef = useRef<Drop[]>([]);

  useEffect(() => {
    if (typeof window === "undefined") {
      console.warn("Window is undefined, skipping canvas setup");
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      console.error("Canvas element is null");
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      console.error("Failed to get 2D context");
      return;
    }
    const context = ctx as CanvasRenderingContext2D;

    let width = window.innerWidth;
    let height = window.innerHeight;

    const DPR = Math.max(1, window.devicePixelRatio ?? 1); // DPR😭😭😭??? OH DEVICE PIXEL RATIO?

    const drops = dropsRef.current;
    const splashes: Splash[] = [];
    const streak = createStreak(rainColor);
    let keycapStreaks: HTMLCanvasElement[] | undefined;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const look = { ...LOOKS[getWeather()] };
    let normalCount = 0;
    let isGone = false;
    /** Rain needs none of this, so it only loads for the other weathers. */
    let skies:
      | {
          createNightSky: typeof createNightSky;
          createLightning: typeof createLightning;
        }
      | undefined;
    const loadSkies = async () => {
      const isPlain = getWeather() === "rain" || getWeather() === "keycaps";
      if (skies || isPlain) return;
      try {
        const [night, storm] = await Promise.all([
          import("@/lib/nightSky"),
          import("@/lib/lightning"),
        ]);
        skies = { ...night, ...storm };
        if (!isGone) start();
      } catch (error) {
        console.warn("The sky stays empty:", error);
      }
    };
    let drawSky: ReturnType<typeof createNightSky> | undefined;
    let drawLightning: ReturnType<typeof createLightning> | undefined;

    /** Puts every drop where it belongs, without waiting for it to fall. */
    const settleDrops = () => {
      Object.assign(look, LOOKS[getWeather()]);
      const count = normalCount * look.share;
      drops.forEach((drop, index) => {
        drop.y = index < count ? Math.random() * height : WAITING;
      });
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.floor(width * DPR);
      canvas.height = Math.floor(height * DPR);
      context.setTransform(DPR, 0, 0, DPR, 0, 0);
      try {
        drops.length = 0;
        normalCount = Math.floor((width * height) / 4500);
        const dropCount = Math.floor(normalCount * LOOKS.storm.share);
        for (let i = 0; i < dropCount; i++) {
          drops.push({
            x: Math.random() * width,
            y: Math.random() * height,
            depth: Math.random() ** 1.7,
          });
        }
        settleDrops();
        drawSky = undefined;
        drawLightning = undefined;
      } catch (error) {
        console.error("Error initializing particles:", error);
      }
    };

    const mouse = { x: width / 2, y: height / 2 };
    const handleMouseMove = (e: MouseEvent) => {
      try {
        const rect = canvas.getBoundingClientRect();
        mouse.x = e.clientX - rect.left;
        mouse.y = e.clientY - rect.top;
      } catch (error) {
        console.error("Error handling mouse move:", error);
      }
    };
    if (followCursor) {
      window.addEventListener("mousemove", handleMouseMove);
    }

    /** Where somebody pressed the empty sky. The next frame answers it. */
    let pressed: [x: number, y: number] | undefined;
    const pokes: Splash[] = [];
    const air: RainSurface = {
      element: canvas,
      floor: false,
      landing: () => null,
      hit: () => {},
    };
    const handleClick = ({ target, clientX, clientY }: MouseEvent) => {
      const isSky = target instanceof Element && !target.closest(NOT_SKY);
      const isSelecting = !window.getSelection()?.isCollapsed;
      if (!isSky || isSelecting || reducedMotion.matches) return;
      pressed = [clientX, clientY];
    };
    window.addEventListener("click", handleClick);
    /** Rain splashes where the finger was. */
    const poke = ([x, y]: [number, number]) => {
      const beads = Array.from({ length: 18 }, () => ({
        side: (Math.random() - 0.5) * 190,
        up: 30 + Math.random() * 130,
      }));
      pokes.push({ surface: air, x, y, depth: 1.9, age: 0, beads });
    };

    let last = performance.now();
    let slant = 0;

    const drawSplash = (splash: Splash, rect: DOMRect) => {
      const { surface, depth, age, beads } = splash;
      const x = rect.left + splash.x;
      const y = rect.top + splash.y;
      const size = 0.45 + depth;
      const fade = 1 - age / SPLASH_LIFE;
      if (surface.floor) {
        const radius = (3 + age * 60) * size;
        context.globalAlpha = fade * fade * (0.12 + 0.3 * depth);
        context.lineWidth = 0.6 + depth * 0.8;
        context.beginPath();
        context.ellipse(x, y, radius, radius * 0.32, 0, 0, Math.PI * 2);
        context.stroke();
      }
      context.globalAlpha = fade * 0.8;
      for (const { side, up } of beads) {
        const rise = up * age - 420 * age * age;
        if (rise < 0) continue;
        context.beginPath();
        context.arc(
          x + side * age * size,
          y - rise * size,
          0.95 * size * fade,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    };

    function drawRain(t: number) {
      try {
        const dt_sec = Math.min((t - last) / 1000, 0.05);
        last = t;
        context.setTransform(DPR, 0, 0, DPR, 0, 0);
        context.clearRect(0, 0, width, height);

        const surfaces = [...rainSurfaces].map((surface) => ({
          surface,
          rect: surface.element.getBoundingClientRect(),
        }));

        const weather = getWeather();
        const goal = LOOKS[weather];
        const change = Math.min(1, dt_sec * 1.8);
        look.speed += (goal.speed - look.speed) * change;
        look.wind += (goal.wind - look.wind) * change;
        look.night += (goal.night - look.night) * change;
        const dropCount = normalCount * goal.share;
        if (weather === "keycaps") keycapStreaks ??= KEYCAP_INKS.map(createStreak);
        const streaks =
          weather === "keycaps" && keycapStreaks ? keycapStreaks : [streak];

        if (skies && look.night > 0.01) {
          context.fillStyle = rainColor;
          drawSky ??= skies.createNightSky(width, height, DPR);
          drawSky(
            context,
            t / 1000,
            dt_sec,
            look.night,
            weather === "clear" ? pressed : undefined,
          );
        }
        if (skies && weather === "storm" && !reducedMotion.matches) {
          drawLightning ??= skies.createLightning(width, height);
          drawLightning(context, dt_sec, pressed);
        }
        if (pressed && goal.share) poke(pressed);
        pressed = undefined;

        const lean = followCursor ? (mouse.x / width - 0.5) * 2 : 0;
        const gust = look.wind * (1 + 0.35 * Math.sin(t / 1700));
        const slantGoal = lean * Math.tan(Math.PI / 14) - gust;
        slant += (slantGoal - slant) * Math.min(1, dt_sec * 4);

        // Every drop leans the same way, so one skewed transform draws them all.
        context.setTransform(DPR, 0, DPR * slant, DPR, 0, 0);
        for (let i = 0; i < drops.length; i++) {
          const d = drops[i];
          if (d.y === WAITING) {
            if (i >= dropCount) continue;
            d.y = -Math.random() * height * 1.6;
          }
          const length = lengthOf(d.depth);
          const before = d.y;
          d.y += speedOf(d.depth) * look.speed * dt_sec;
          d.x += (d.y - before) * slant;
          d.x = ((d.x % width) + width) % width;

          let landed = d.y > height + length;
          for (const { surface, rect } of surfaces) {
            if (landed || d.x < rect.left || d.x > rect.right) continue;
            const landing = surface.landing(
              d.x - rect.left,
              d.depth,
              rect.width,
            );
            if (landing === null || d.y < rect.top + landing) continue;
            const crossed = before < rect.top + landing;
            if (crossed) {
              const x = d.x - rect.left;
              surface.hit(x, landing, d.depth);
              const beads = Array.from(
                { length: Math.floor(Math.random() * 4) },
                () => ({
                  side: (Math.random() - 0.5) * 130,
                  up: 60 + Math.random() * 90,
                }),
              );
              splashes.push({
                surface,
                x,
                y: landing,
                depth: d.depth,
                age: 0,
                beads,
              });
            }
            landed = crossed || surface.floor;
          }
          if (landed) {
            d.x = Math.random() * width;
            d.y = i < dropCount ? -Math.random() * height * 0.4 : WAITING;
            continue;
          }

          const thickness = 1.6 + 3.4 * d.depth;
          context.globalAlpha = 0.24 + 0.5 * d.depth;
          context.drawImage(
            streaks[i % streaks.length],
            d.x - slant * d.y - thickness / 2,
            d.y - length,
            thickness,
            length,
          );
        }

        context.setTransform(DPR, 0, 0, DPR, 0, 0);
        context.strokeStyle = rainColor;
        context.fillStyle = rainColor;
        for (let i = splashes.length - 1; i >= 0; i--) {
          const splash = splashes[i];
          splash.age += dt_sec;
          const at = surfaces.find((item) => item.surface === splash.surface);
          if (splash.age > SPLASH_LIFE || !at) splashes.splice(i, 1);
          else drawSplash(splash, at.rect);
        }
        for (let i = pokes.length - 1; i >= 0; i--) {
          pokes[i].age += dt_sec;
          if (pokes[i].age > SPLASH_LIFE) pokes.splice(i, 1);
          else drawSplash(pokes[i], new DOMRect());
        }
        context.globalAlpha = 1;

        if (!reducedMotion.matches) {
          rafRef.current = requestAnimationFrame(drawRain);
        }
      } catch (error) {
        console.error("Error in drawRain:", error);
      }
    }
    const start = () => {
      cancelAnimationFrame(rafRef.current);
      last = performance.now();
      rafRef.current = requestAnimationFrame(drawRain);
    };
    const resizeObserver = new ResizeObserver(() => {
      resize();
      start();
    });
    resizeObserver.observe(canvas);
    reducedMotion.addEventListener("change", start);
    loadSkies();
    const unwatchWeather = watchWeather(() => {
      loadSkies();
      if (!reducedMotion.matches) return;
      settleDrops();
      start();
    });

    // Cleanup
    return () => {
      isGone = true;
      resizeObserver.disconnect();
      reducedMotion.removeEventListener("change", start);
      unwatchWeather();
      window.removeEventListener("click", handleClick);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
      if (followCursor) {
        window.removeEventListener("mousemove", handleMouseMove);
      }
    };
  }, [mode, followCursor, rainColor]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
      style={{
        background: "transparent",
        height: "100vh",
        width: "100vw",
        ...style,
      }}
      aria-hidden="true"
    />
  );
}
