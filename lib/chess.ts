/**
 * Just enough chess for a "mate in one" puzzle: no castling, no en passant, and
 * no pawn that reaches the other side. Squares run from 0 (a8) to 63 (h1).
 * White pieces are capitals, like in the usual notation.
 */
export type Board = (string | null)[];

const STRAIGHT = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
];
const DIAGONAL = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
const STEPS: Record<string, number[][]> = {
  n: [
    [1, 2],
    [2, 1],
    [-1, 2],
    [-2, 1],
    [1, -2],
    [2, -1],
    [-1, -2],
    [-2, -1],
  ],
  b: DIAGONAL,
  r: STRAIGHT,
  q: [...STRAIGHT, ...DIAGONAL],
  k: [...STRAIGHT, ...DIAGONAL],
};
const SLIDES = "brq";

export const isWhite = (piece: string) => piece < "a";

export function readBoard(notation: string): Board {
  return [...notation.replaceAll("/", "")].flatMap((sign) =>
    sign > "0" && sign < "9" ? Array<null>(Number(sign)).fill(null) : [sign],
  );
}

/** Where a piece could go if its own king didn't matter. */
function reach(board: Board, from: number): number[] {
  const piece = board[from]!;
  const row = from >> 3;
  const column = from & 7;
  const at = (down: number, right: number) => {
    const isInside = Math.min(down, right) >= 0 && Math.max(down, right) < 8;
    return isInside ? down * 8 + right : null;
  };
  const isEnemy = (square: number) =>
    board[square] !== null && isWhite(board[square]!) !== isWhite(piece);
  const kind = piece.toLowerCase();
  const found: number[] = [];

  if (kind === "p") {
    const ahead = isWhite(piece) ? -1 : 1;
    const isHome = row === (isWhite(piece) ? 6 : 1);
    for (let step = 1; step <= (isHome ? 2 : 1); step++) {
      const square = at(row + ahead * step, column);
      if (square === null || board[square]) break;
      found.push(square);
    }
    for (const side of [-1, 1]) {
      const square = at(row + ahead, column + side);
      if (square !== null && isEnemy(square)) found.push(square);
    }
    return found;
  }

  for (const [down, right] of STEPS[kind]) {
    for (let step = 1; step < 8; step++) {
      const square = at(row + down * step, column + right * step);
      if (square === null) break;
      if (!board[square] || isEnemy(square)) found.push(square);
      if (board[square] || !SLIDES.includes(kind)) break;
    }
  }
  return found;
}

export function movePiece(board: Board, from: number, to: number): Board {
  const next = [...board];
  next[to] = next[from];
  next[from] = null;
  return next;
}

function piecesOf(board: Board, white: boolean) {
  return board.flatMap((piece, square) =>
    piece && isWhite(piece) === white ? [square] : [],
  );
}

export function isInCheck(board: Board, white: boolean) {
  const king = board.indexOf(white ? "K" : "k");
  return piecesOf(board, !white).some((from) =>
    reach(board, from).includes(king),
  );
}

export function findMoves(board: Board, from: number) {
  const white = isWhite(board[from]!);
  return reach(board, from).filter(
    (to) => !isInCheck(movePiece(board, from, to), white),
  );
}

export function isMate(board: Board, white: boolean) {
  return (
    isInCheck(board, white) &&
    piecesOf(board, white).every((from) => !findMoves(board, from).length)
  );
}

/** White moves, and every puzzle has exactly one move that ends the game. */
export const PUZZLES = [
  { board: "3r2k1/5ppp/1p6/8/2n5/1B6/5PPP/3R2K1", mate: "the back-rank mate" },
  { board: "6rk/6pp/1q6/6N1/8/8/6PP/3R3K", mate: "the smothered mate" },
  {
    board: "5rk1/5pp1/1p6/p5NQ/8/8/1q3PPP/6K1",
    mate: "teamwork by the queen and the knight",
  },
  { board: "7k/R7/5N2/2b5/8/3r4/6PP/7K", mate: "the Arabian mate" },
  { board: "2kr4/3p1ppp/8/8/5B2/3B4/2q3PP/7K", mate: "Boden's mate" },
];
