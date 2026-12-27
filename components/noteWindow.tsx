"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

type Props = { title: string; onClose: () => void; children: ReactNode };

/** A small window with something to read. */
export function NoteWindow({ title, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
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
      aria-labelledby={titleId}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] animate-in overflow-y-auto overscroll-contain rounded-xl border bg-popover p-0 text-popover-foreground shadow-2xl shadow-black/60 duration-200 fade-in zoom-in-95 backdrop:bg-background/60 backdrop:backdrop-blur-sm motion-reduce:animate-none"
      onClose={onClose}
      onKeyDown={(event) => event.stopPropagation()}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) dialog.current!.close();
      }}
    >
      <div className="p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="font-display text-2xl font-semibold">
            {title}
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
        {children}
      </div>
    </dialog>
  );
}
