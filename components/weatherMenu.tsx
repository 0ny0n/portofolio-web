"use client";

import { CloudLightning, CloudRain, Keyboard, MoonStar } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { InkPicker, showSavedInk } from "@/components/inkPicker";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { FINDS, useFinds } from "@/lib/finds";
import { createWordListener } from "@/lib/magicWords";
import {
  loadWeather,
  setWeather,
  useWeather,
  type Weather,
} from "@/lib/weather";

const CHOICES: { id: Weather; name: string; Sign: typeof CloudRain }[] = [
  { id: "rain", name: "Rain", Sign: CloudRain },
  { id: "storm", name: "Storm", Sign: CloudLightning },
  { id: "clear", name: "Clear night", Sign: MoonStar },
  { id: "keycaps", name: "Keycap rain", Sign: Keyboard },
];

const loadSound = () => import("@/lib/weatherSound");

/**
 * Picks the weather behind the whole page and the colour of its buttons. The
 * weather also has a sound for people who want it.
 */
export function WeatherMenu() {
  const weather = useWeather();
  const hasPrize = useFinds().length === FINDS.length;
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const stop = useRef<(() => void) | null>(null);
  const [isOpen, setOpen] = useState(false);
  const [isSoundOn, setSoundOn] = useState(false);

  useEffect(() => {
    loadWeather();
    showSavedInk();
    return () => stop.current?.();
  }, []);

  useEffect(() => {
    const listen = createWordListener();
    const handleKey = (event: KeyboardEvent) => {
      const isForm =
        event.target instanceof Element &&
        event.target.closest("input, textarea, select");
      const isShortcut = event.ctrlKey || event.altKey || event.metaKey;
      if (!isForm && !isShortcut) listen(event.key);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    // The browser only allows sound right after a click, so this can't wait.
    loadSound().catch(() => {});
    root
      .current!.querySelector<HTMLElement>("input[name=weather]:checked")
      ?.focus();
    const handlePointer = (event: PointerEvent) => {
      if (!root.current!.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointer);
    return () => document.removeEventListener("pointerdown", handlePointer);
  }, [isOpen]);

  const toggleSound = async (isOn: boolean) => {
    setSoundOn(isOn);
    stop.current?.();
    stop.current = null;
    if (!isOn) return;
    try {
      const { playWeather } = await loadSound();
      stop.current = playWeather();
    } catch (error) {
      setSoundOn(false);
      console.warn("The weather has no sound:", error);
    }
  };

  const { name, Sign } = CHOICES.find(({ id }) => id === weather)!;

  return (
    <div
      ref={root}
      className="relative"
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (next && !root.current!.contains(next)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (!isOpen) return;
        // Arrow keys choose the weather here, they don't scroll the page.
        event.stopPropagation();
        if (event.key !== "Escape") return;
        setOpen(false);
        button.current!.focus();
      }}
    >
      <Button
        ref={button}
        variant="ghost"
        size="icon"
        className="cursor-pointer text-muted-foreground hover:text-foreground pointer-coarse:size-11 xl:w-32 xl:justify-start xl:px-2.5"
        aria-label={`Weather: ${name}`}
        aria-expanded={isOpen}
        title="Weather and colour"
        onClick={() => setOpen(!isOpen)}
      >
        <Sign aria-hidden="true" className="size-5" />
        {/* The full width keeps the header still when the name changes. */}
        <span className="hidden xl:inline">{name}</span>
      </Button>
      {isOpen && (
        <div className="absolute top-full right-0 mt-2 max-h-[calc(100dvh-5rem)] w-56 animate-in overflow-y-auto overscroll-contain rounded-lg border bg-popover p-2 text-sm shadow-xl shadow-black/50 duration-150 fade-in slide-in-from-top-1 motion-reduce:animate-none">
          <fieldset>
            <legend className="px-2 pt-1 pb-2 text-muted-foreground">
              What&apos;s the weather like?
            </legend>
            {CHOICES.filter(({ id }) => id !== "keycaps" || hasPrize).map(
              ({ id, name, Sign }) => (
                <label
                  key={id}
                  className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-accent/60 has-checked:bg-accent has-checked:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring pointer-coarse:py-3"
                >
                  <input
                    type="radio"
                    name="weather"
                    className="sr-only"
                    checked={weather === id}
                    onChange={() => setWeather(id)}
                  />
                  <Sign
                    aria-hidden="true"
                    className={`size-4 ${weather === id ? "text-primary" : "text-muted-foreground"}`}
                  />
                  {name}
                </label>
              ),
            )}
          </fieldset>
          <label className="mt-2 flex cursor-pointer items-center justify-between border-t px-2 pt-3 pb-1 text-muted-foreground hover:text-foreground pointer-coarse:py-3">
            Weather sound
            <Switch
              checked={isSoundOn}
              onCheckedChange={toggleSound}
              className="cursor-pointer"
            />
          </label>
          <InkPicker />
        </div>
      )}
    </div>
  );
}
