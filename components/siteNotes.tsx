"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

const NOTES = [
  {
    title: "The rain",
    text: "Drawn on a canvas, drop by drop. The close ones land on my name, on the cards and in the puddle. The cloud in the header changes the weather.",
  },
  {
    title: "The water between sections",
    text: "Small WebGL shaders. Every border has its own scene, and it looks different on the way back up.",
  },
  {
    title: "The keyboard",
    text: "My own Rainy75, built in code with Three.js. The typing sounds come from recordings of the real one.",
  },
  {
    title: "The tools",
    text: "Next.js, React, TypeScript and Tailwind CSS. I also had a lot of help from AI tools, mostly Claude Code. The ideas and the final say are mine.",
  },
];

/** A small window about how the site is made. */
export default function SiteNotes({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    // The page behind it stays where it is.
    const handleWheel = (event: WheelEvent) => {
      event.stopPropagation();
      const isOutside = event.target === element;
      const canScroll = element.scrollHeight > element.clientHeight;
      if (isOutside || !canScroll) event.preventDefault();
    };
    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => element.removeEventListener("wheel", handleWheel);
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="site-notes-title"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] animate-in overflow-y-auto overscroll-contain rounded-xl border bg-popover p-0 text-popover-foreground shadow-2xl shadow-black/60 duration-200 fade-in zoom-in-95 backdrop:bg-background/60 backdrop:backdrop-blur-sm motion-reduce:animate-none"
      onClose={onClose}
      onKeyDown={(event) => event.stopPropagation()}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) dialog.current!.close();
      }}
    >
      <div className="p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <h2
            id="site-notes-title"
            className="font-display text-2xl font-semibold"
          >
            How I made this site
          </h2>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close"
            className="-mt-1 -mr-2 cursor-pointer pointer-coarse:size-11"
            onClick={() => dialog.current!.close()}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
        <dl className="mt-4 space-y-4">
          {NOTES.map(({ title, text }) => (
            <div key={title}>
              <dt className="font-semibold">{title}</dt>
              <dd className="mt-0.5 text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </dialog>
  );
}
