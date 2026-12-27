import { useSyncExternalStore } from "react";

export type Weather = "rain" | "storm" | "clear";

const WEATHER_KEY = "weather";
const ALL: Weather[] = ["rain", "storm", "clear"];

let weather: Weather = "rain";
const listeners = new Set<() => void>();
/** Hears about every lightning. Thunder needs a moment to follow. */
export const lightningWatchers = new Set<() => void>();

export const getWeather = () => weather;

export function watchWeather(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setWeather(next: Weather) {
  if (next === weather) return;
  weather = next;
  try {
    localStorage.setItem(WEATHER_KEY, next);
  } catch {
    // The choice then lasts until the page closes.
  }
  for (const listener of listeners) listener();
}

/** Brings back the weather from the last visit. */
export function loadWeather() {
  try {
    const saved = ALL.find((it) => it === localStorage.getItem(WEATHER_KEY));
    if (saved) setWeather(saved);
  } catch {
    // Some browsers block storage. Then it rains.
  }
}

export const useWeather = () =>
  useSyncExternalStore(watchWeather, getWeather, () => "rain" as const);
