"use client";

import { Check } from "lucide-react";
import { NoteWindow } from "@/components/noteWindow";
import { Button } from "@/components/ui/button";
import { setWeather } from "@/lib/weather";
import { FINDS, useFinds } from "@/lib/finds";

/** What there is to find on the page, and what somebody already found. */
export default function FindList({ onClose }: { onClose: () => void }) {
  const found = useFinds();
  const isAll = found.length === FINDS.length;
  return (
    <NoteWindow
      title={isAll ? "You found everything!" : "Things to find"}
      onClose={onClose}
    >
      <ol className="mt-4 space-y-3">
        {FINDS.map(({ id, hint }) => {
          const isFound = found.includes(id);
          return (
            <li key={id} className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className={`grid size-7 shrink-0 place-items-center rounded-md border ${isFound ? "border-primary bg-primary text-primary-foreground" : ""}`}
              >
                {isFound && <Check className="size-4" />}
              </span>
              <span className={isFound ? "" : "text-muted-foreground"}>
                {hint}
                <span className="sr-only">
                  {isFound ? " (found)" : " (not found yet)"}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-5 text-muted-foreground">
        {isAll
          ? "Thanks for looking around this long! Your prize is rain in the colours of my keycaps. You can also find it in the weather menu."
          : "They're all somewhere on this page, and there's a prize for all five."}
      </p>
      {isAll && (
        <Button
          className="mt-4 cursor-pointer pointer-coarse:h-11"
          onClick={() => {
            setWeather("keycaps");
            onClose();
          }}
        >
          Let it rain
        </Button>
      )}
    </NoteWindow>
  );
}
