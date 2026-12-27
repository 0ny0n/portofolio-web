"use client";

import { useEffect } from "react";
import { showSavedInk } from "@/components/inkPicker";
import InteractiveBackground from "@/components/interactiveBackground";
import { loadWeather } from "@/lib/weather";

/** The rain for pages without a header, in the weather and colour somebody chose. */
export function SavedRain() {
  useEffect(() => {
    loadWeather();
    showSavedInk();
  }, []);

  return (
    <InteractiveBackground
      rainColor="rgb(205, 212, 255)"
      style={{ zIndex: -1 }}
    />
  );
}
