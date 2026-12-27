"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { markFound } from "@/lib/finds";
import { ChessPiece } from "@/components/chessPiece";
import {
  findMoves,
  isMate,
  isWhite,
  movePiece,
  PUZZLES,
  readBoard,
} from "@/lib/chess";

const NAMES: Record<string, string> = {
  p: "pawn",
  r: "rook",
  n: "knight",
  b: "bishop",
  q: "queen",
  k: "king",
};
const ARROWS: Record<string, [down: number, right: number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};
/** How long a wrong move stays before it goes back. */
const TAKE_BACK_MS = 900;

/** The name of a square, like e4. */
const nameOf = (square: number) =>
  `${"abcdefgh"[square & 7]}${8 - (square >> 3)}`;

type Move = { from: number; to: number };

/** Checkmate in one move, on a board that works with a tap or the arrow keys. */
export default function ChessPuzzle() {
  const grid = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [move, setMove] = useState<Move | null>(null);
  const [isWrong, setWrong] = useState(false);
  /** The one square that Tab reaches. */
  const [focus, setFocus] = useState(60);

  const puzzle = PUZZLES[at];
  const start = readBoard(puzzle.board);
  const board = move ? movePiece(start, move.from, move.to) : start;
  const isSolved = move !== null && isMate(board, false);
  const targets = picked === null ? [] : findMoves(start, picked);

  const press = (square: number) => {
    setFocus(square);
    if (move) return;
    if (picked !== null && targets.includes(square)) {
      const next = { from: picked, to: square };
      setPicked(null);
      setMove(next);
      const isRight = isMate(movePiece(start, picked, square), false);
      setWrong(!isRight);
      if (isRight) markFound("chess");
      else window.setTimeout(() => setMove(null), TAKE_BACK_MS);
      return;
    }
    const piece = start[square];
    const isMine = piece !== null && isWhite(piece);
    setPicked(isMine && square !== picked ? square : null);
    if (isMine) setWrong(false);
  };

  const handleKey = (event: KeyboardEvent) => {
    const step = ARROWS[event.key];
    if (!step) return;
    // The page scrolls with the same keys.
    event.preventDefault();
    event.stopPropagation();
    const row = Math.min(7, Math.max(0, (focus >> 3) + step[0]));
    const column = Math.min(7, Math.max(0, (focus & 7) + step[1]));
    const next = row * 8 + column;
    setFocus(next);
    (grid.current!.children[next] as HTMLElement).focus();
  };

  const status = isSolved
    ? `Checkmate! That's ${puzzle.mate}.`
    : isWrong
      ? "Not mate, the king still has a way out."
      : "White moves. Can you mate in one?";

  return (
    <div className="w-full max-w-88">
      <div className="relative aspect-square overflow-hidden rounded-lg border">
        <div
          ref={grid}
          role="group"
          aria-label="Chess board"
          className="grid size-full grid-cols-8 grid-rows-8"
          onKeyDown={handleKey}
        >
          {board.map((piece, square) => {
            const isDark = ((square >> 3) + square) % 2 === 1;
            const isTarget = targets.includes(square);
            const name = piece
              ? `, ${isWhite(piece) ? "white" : "black"} ${NAMES[piece.toLowerCase()]}`
              : "";
            return (
              <button
                key={square}
                type="button"
                tabIndex={square === focus ? 0 : -1}
                aria-label={`${nameOf(square)}${name}${isTarget ? ", you can go here" : ""}`}
                aria-pressed={square === picked}
                data-target={isTarget || undefined}
                className={`chess-square ${isDark ? "bg-[#23264a]" : "bg-[#4b5286]"}`}
                onClick={() => press(square)}
              />
            );
          })}
        </div>
        {/* The pieces lie on top, so they can slide from square to square. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          {start.map((piece, home) => {
            if (!piece) return null;
            const isMoving = move?.from === home;
            const isTaken = move?.to === home;
            const square = isMoving ? move.to : home;
            return (
              <span
                key={`${at}-${home}`}
                className={`absolute size-1/8 p-[1%] transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none ${isMoving ? "z-10" : ""} ${isTaken ? "opacity-0" : ""}`}
                style={{
                  transform: `translate(${(square & 7) * 100}%, ${(square >> 3) * 100}%)`,
                }}
              >
                <ChessPiece sign={piece} />
              </span>
            );
          })}
        </div>
      </div>
      <div className="mt-2 flex min-h-11 items-start justify-between gap-3 text-sm">
        <p role="status" className={isSolved ? "" : "text-muted-foreground"}>
          {status}
        </p>
        {isSolved && (
          <button
            type="button"
            className="shrink-0 cursor-pointer font-semibold text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary pointer-coarse:py-2"
            onClick={() => {
              setMove(null);
              setAt((at + 1) % PUZZLES.length);
            }}
          >
            Next puzzle
          </button>
        )}
      </div>
    </div>
  );
}
