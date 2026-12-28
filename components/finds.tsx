"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import {
  FINDS,
  findWatchers,
  loadFinds,
  useFinds,
  type FindId,
} from "@/lib/finds";

const FindList = dynamic(() => import("@/components/findList"), { ssr: false });
const FindNote = dynamic(() => import("@/components/findNote"), { ssr: false });

/** The button for the list, and the note that appears after a find. */
export function Finds() {
  const count = useFinds().length;
  const [isOpen, setOpen] = useState(false);
  /** The note loads with the first find. After that it listens on its own. */
  const [first, setFirst] = useState<FindId | null>(null);

  useEffect(() => {
    loadFinds();
    const notice = (id: FindId) => setFirst((before) => before ?? id);
    findWatchers.add(notice);
    return () => {
      findWatchers.delete(notice);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        className="cursor-pointer text-sm text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground pointer-coarse:py-2"
        onClick={() => setOpen(true)}
      >
        {count
          ? `${count} of ${FINDS.length} things found`
          : `${FINDS.length} things to find`}
      </button>
      {first && <FindNote first={first} />}
      {isOpen && <FindList onClose={() => setOpen(false)} />}
    </>
  );
}
