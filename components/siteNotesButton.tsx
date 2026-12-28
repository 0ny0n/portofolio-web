"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

const SiteNotes = dynamic(() => import("@/components/siteNotes"), {
  ssr: false,
});

export function SiteNotesButton() {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="cursor-pointer text-sm text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground pointer-coarse:py-2"
        onClick={() => setOpen(true)}
      >
        How I made this site
      </button>
      {isOpen && <SiteNotes onClose={() => setOpen(false)} />}
    </>
  );
}
