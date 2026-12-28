/** Something the rain lands on instead of falling past. */
export type RainSurface = {
  element: Element;
  /** Nothing falls below a floor. Rain can still pass behind anything else. */
  floor: boolean;
  /** Distance from the element's top where a drop at `x` lands, or null if it misses. */
  landing: (x: number, depth: number, width: number) => number | null;
  hit: (x: number, y: number, depth: number) => void;
};

export const rainSurfaces = new Set<RainSurface>();
