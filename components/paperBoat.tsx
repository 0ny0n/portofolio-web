"use client";

import { useEffect, useRef } from "react";
import { messageWatchers } from "@/lib/messageSent";
import { getWeather } from "@/lib/weather";

type Props = {
  /** Where the water starts, in pixels from the top of the puddle. */
  shore: number;
  /** Sends out a ring in the water. */
  ripple: (x: number, y: number) => void;
};

/** How far a push in the water reaches. */
const REACH = 190;
const PUSH = 230;
/** The speed of a boat that carries a message, in pixels per second. */
const SAIL = 420;
const WAKE_MS = 900;
/** The boat stays in the part of the puddle that the footer leaves free. */
const LANE = { near: 0.42, far: 0.12 };

/** A paper boat that drifts on the puddle, away from every hand in the water. */
export default function PaperBoat({ shore, ripple }: Props) {
  const boat = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = boat.current!;
    const pond = element.parentElement!;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const size = { width: 0, height: 0 };
    const place = { x: 0.8, y: 0, speedX: 0, speedY: 0, tilt: 0 };
    let facing = -1;
    let frame = 0;
    let last = 0;
    let lastWake = 0;

    const lane = () => {
      const depth = size.height - shore;
      return {
        top: shore + depth * LANE.far,
        bottom: shore + depth * LANE.near,
      };
    };

    const draw = (now: number) => {
      const { top, bottom } = lane();
      // Close to the far shore everything is smaller.
      const near = (place.y - top) / (bottom - top);
      const isStorm = getWeather() === "storm";
      const swell = isStorm ? 2.4 : 1;
      const bob = Math.sin(now / 620) * 1.6 * swell;
      const roll = Math.sin(now / 890) * 2.2 * swell + place.tilt;
      element.style.transform = `translate(${place.x}px, ${place.y + bob}px) translate(-50%, -78%) scale(${0.72 + 0.38 * near}) rotate(${roll}deg)`;
      const sails = element.firstElementChild as HTMLElement;
      sails.style.transform = `scaleX(${facing})`;
    };

    const step = (now: number) => {
      frame = requestAnimationFrame(step);
      const seconds = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { top, bottom } = lane();
      const wind = getWeather() === "storm" ? 16 : 5;
      place.speedX += facing * wind * seconds;
      const drag = Math.exp(-0.75 * seconds);
      place.speedX *= drag;
      place.speedY *= drag;
      place.speedY += ((top + bottom) / 2 - place.y) * 0.12 * seconds;
      place.x += place.speedX * seconds;
      place.y += place.speedY * seconds;
      place.y = Math.min(bottom, Math.max(top, place.y));
      const edge = 46;
      if (place.x < edge || place.x > size.width - edge) {
        place.x = Math.min(size.width - edge, Math.max(edge, place.x));
        place.speedX *= -0.4;
        facing = place.x < size.width / 2 ? 1 : -1;
      }
      place.tilt +=
        (place.speedX * 0.06 - place.tilt) * Math.min(1, 4 * seconds);
      const speed = Math.hypot(place.speedX, place.speedY);
      if (speed > 9 && now - lastWake > WAKE_MS) {
        lastWake = now;
        ripple(place.x, place.y);
      }
      draw(now);
    };

    const push = (event: PointerEvent) => {
      const box = pond.getBoundingClientRect();
      const awayX = place.x - (event.clientX - box.left);
      const awayY = place.y - (event.clientY - box.top);
      const distance = Math.hypot(awayX, awayY);
      if (distance > REACH) return;
      const isPress = event.type === "pointerdown";
      const force = PUSH * (1 - distance / REACH) * (isPress ? 1 : 0.07);
      place.speedX += (awayX / Math.max(distance, 1)) * force;
      place.speedY += (awayY / Math.max(distance, 1)) * force * 0.35;
      if (Math.abs(place.speedX) > 12) facing = Math.sign(place.speedX);
    };

    const sail = () => {
      facing = place.x > size.width / 2 ? -1 : 1;
      place.speedX = facing * SAIL;
    };
    messageWatchers.add(sail);

    const start = () => {
      if (frame || reducedMotion.matches) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    const sizes = new ResizeObserver(() => {
      const share = size.width ? place.x / size.width : place.x;
      size.width = pond.clientWidth;
      size.height = pond.clientHeight;
      const { top, bottom } = lane();
      place.x = share * size.width;
      place.y = Math.min(bottom, Math.max(top, place.y || (top + bottom) / 2));
      draw(performance.now());
      element.style.visibility = "visible";
    });
    sizes.observe(pond);
    const sight = new IntersectionObserver(([entry]) =>
      entry.isIntersecting ? start() : stop(),
    );
    sight.observe(pond);
    pond.addEventListener("pointerdown", push);
    pond.addEventListener("pointermove", push);
    return () => {
      stop();
      messageWatchers.delete(sail);
      sizes.disconnect();
      sight.disconnect();
      pond.removeEventListener("pointerdown", push);
      pond.removeEventListener("pointermove", push);
    };
  }, [shore, ripple]);

  return (
    <div
      ref={boat}
      aria-hidden="true"
      className="print:hidden pointer-events-none invisible absolute top-0 left-0 -z-10 w-19 sm:w-24"
    >
      <div className="relative">
        <BoatShape className="relative" />
        {/* Its mirror image in the water. */}
        <BoatShape className="absolute top-[96%] left-0 origin-top -scale-y-60 translate-y-[60%] opacity-20 blur-[2px]" />
      </div>
    </div>
  );
}

export function BoatShape({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 120 66" className={`block w-full ${className}`}>
      <path d="M60 3 31 42h29z" fill="#dfe5ff" />
      <path d="M60 3v39h29z" fill="#a9b3e4" />
      <path d="M3 29 60 45v18H29z" fill="#f1f3ff" />
      <path d="M117 29 60 45v18h31z" fill="#c3cbf1" />
    </svg>
  );
}
