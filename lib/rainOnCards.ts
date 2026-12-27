import { rainSurfaces, type RainSurface } from "@/lib/rainSurfaces";

const CARDS = "[data-slot=card], .skill-case, .scrolling-tech-container";
/** Only the closest drops hit a card. The others fall behind it. */
const NEAR = 0.5;
/** The rounded corners stay dry. */
const CORNER = 10;

/** Lets the rain splash on every card in view. Returns a function that stops it. */
export function catchRainOnCards(root: HTMLElement) {
  const surfaces = new Map<Element, RainSurface>();
  const sight = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const known = surfaces.get(target);
      if (!isIntersecting) {
        if (known) rainSurfaces.delete(known);
        continue;
      }
      const surface: RainSurface = known ?? {
        element: target,
        floor: false,
        landing: (x, depth) => {
          const isOnTop = x > CORNER && x < target.clientWidth - CORNER;
          return isOnTop && depth > NEAR ? 1 : null;
        },
        hit: () => {},
      };
      surfaces.set(target, surface);
      rainSurfaces.add(surface);
    }
  });
  for (const card of root.querySelectorAll(CARDS)) sight.observe(card);
  return () => {
    sight.disconnect();
    for (const surface of surfaces.values()) rainSurfaces.delete(surface);
  };
}
