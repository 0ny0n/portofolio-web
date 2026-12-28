"use client";

import { useEffect, useRef, useState } from "react";
import { FINDS, findWatchers, useFinds, type FindId } from "@/lib/finds";

const SHOW_MS = 4200;

/** Tells somebody that they just found something, and then leaves again. */
export default function FindNote({ first }: { first: FindId }) {
  const note = useRef<HTMLDivElement>(null);
  const [id, setId] = useState<FindId | null>(first);
  const count = useFinds().length;

  useEffect(() => {
    findWatchers.add(setId);
    return () => {
      findWatchers.delete(setId);
    };
  }, []);

  useEffect(() => {
    if (!id) return;
    // The newest popover or window lies on top, so this one opens anew.
    const element = note.current!;
    if (element.matches(":popover-open")) element.hidePopover();
    element.showPopover();
    const timer = window.setTimeout(() => setId(null), SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [id]);

  const hint = FINDS.find((find) => find.id === id)?.hint;
  return (
    <div
      ref={note}
      popover="manual"
      role="status"
      className={`pointer-events-none fixed inset-auto bottom-5 left-1/2 m-0 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl border bg-popover px-5 py-3 text-center text-sm text-popover-foreground shadow-xl shadow-black/60 transition-opacity duration-300 ${id ? "opacity-100" : "opacity-0"}`}
    >
      {id && (
        <>
          <span className="block font-semibold">
            Found {count} of {FINDS.length}: {hint}
          </span>
          <span className="text-muted-foreground">
            The list is at the bottom of the page.
          </span>
        </>
      )}
    </div>
  );
}
