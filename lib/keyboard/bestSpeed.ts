/** The best typing speed for each length of the test, only in this browser. */
const keyFor = (seconds: number) => `typing-best-${seconds}`;

export function loadBest(seconds: number) {
  try {
    const saved = Number(localStorage.getItem(keyFor(seconds)));
    return Number.isFinite(saved) ? saved : 0;
  } catch {
    // Some browsers block storage. Then every visit starts at zero.
    return 0;
  }
}

export function saveBest(seconds: number, speed: number) {
  try {
    localStorage.setItem(keyFor(seconds), String(speed));
  } catch {
    // The result then only counts until the window closes.
  }
}
