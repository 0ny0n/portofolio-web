"use client";

import dynamic from "next/dynamic";

/** Keeps the place of the board, so nothing jumps when it arrives. */
const Waiting = () => (
  <div className="w-full max-w-88">
    <div className="aspect-square rounded-lg border" />
    <div className="mt-2 min-h-11" />
  </div>
);

export const ChessClub = dynamic(() => import("@/components/chessPuzzle"), {
  ssr: false,
  loading: Waiting,
});
