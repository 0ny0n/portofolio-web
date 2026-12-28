import { useSyncExternalStore } from "react";

const FINDS_KEY = "finds";

/** Small things hidden on the page, in the order of the page. */
export const FINDS = [
  { id: "keyboard", hint: "Take my keyboard apart" },
  { id: "game", hint: "Meet the other Owen in Awakened Things" },
  { id: "capsule", hint: "Pull the legendary capsule in Gacha Heist" },
  { id: "chess", hint: "Checkmate in one move" },
  { id: "storm", hint: "Change the weather by typing it" },
] as const;
export type FindId = (typeof FINDS)[number]["id"];

/** Replaced on every find, so React notices. */
let found: readonly FindId[] = [];
const NONE: readonly FindId[] = [];
const listeners = new Set<() => void>();
/** Hears about new finds only, not about those of an earlier visit. */
export const findWatchers = new Set<(id: FindId) => void>();

function show(next: readonly FindId[]) {
  found = next;
  for (const listener of listeners) listener();
}

export function markFound(id: FindId) {
  if (found.includes(id)) return;
  show([...found, id]);
  try {
    localStorage.setItem(FINDS_KEY, found.join());
  } catch {
    // The finds then last until the page closes.
  }
  for (const watcher of findWatchers) watcher(id);
}

/** Brings back what somebody found on an earlier visit. */
export function loadFinds() {
  try {
    const saved = localStorage.getItem(FINDS_KEY)?.split(",") ?? [];
    show(FINDS.map(({ id }) => id).filter((id) => saved.includes(id)));
  } catch {
    // Some browsers block storage. Then every visit starts at zero.
  }
}

function watchFinds(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useFinds = () =>
  useSyncExternalStore(
    watchFinds,
    () => found,
    () => NONE,
  );
