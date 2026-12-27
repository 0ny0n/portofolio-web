/** The typing test has a best for each length, the rain game has its own. */
type Game = number | "rain";
/** All of them stay in this browser. */
const keyFor = (game: Game) => `typing-best-${game}`;

export function loadBest(game: Game) {
  try {
    const saved = Number(localStorage.getItem(keyFor(game)));
    return Number.isFinite(saved) ? saved : 0;
  } catch {
    // Some browsers block storage. Then every visit starts at zero.
    return 0;
  }
}

export function saveBest(game: Game, result: number) {
  try {
    localStorage.setItem(keyFor(game), String(result));
  } catch {
    // The result then only counts until the window closes.
  }
}
