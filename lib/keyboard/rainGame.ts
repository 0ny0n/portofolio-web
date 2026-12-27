import { WORDS } from "@/lib/keyboard/words";

/** The water is at the top after this many missed words. */
export const MAX_MISSED = 5;
/** How long a word stays after its end, in seconds. */
const FAREWELL = 0.45;

export type Drop = {
  id: number;
  word: string;
  typed: number;
  lane: number;
  /** How far it fell: 0 is the top, 1 is the ground below the water. */
  y: number;
  end?: "caught" | "missed";
  /** Seconds since the end. */
  gone: number;
};

/** The game changes in place, because it moves on every frame. */
export type RainGame = {
  /** Tapping a word is quicker than typing it, so more of them fall. */
  isTouch: boolean;
  lanes: number;
  phase: "ready" | "running" | "done";
  drops: Drop[];
  /** The word that is being typed. */
  target?: Drop;
  /** The last letters that didn't fit the target. */
  stray: string;
  caught: number;
  missed: number;
  /** Seconds until the next word. */
  wait: number;
  count: number;
};

export function createRainGame(isTouch: boolean): RainGame {
  const lanes = isTouch ? 3 : 6;
  // The first word hangs still, until somebody types it.
  const first = { word: "rain", lane: (lanes - 1) / 2, y: 0.62 };
  return {
    isTouch,
    lanes,
    phase: "ready",
    drops: [{ id: 0, typed: 0, gone: 0, ...first }],
    stray: "",
    caught: 0,
    missed: 0,
    wait: 0.4,
    count: 1,
  };
}

/** How much of the sky is under water, from 0 to 1. The boat needs the rest. */
export const findLevel = ({ phase, missed }: RainGame) =>
  phase === "done" ? 0.82 : 0.08 + missed * 0.12;

const pick = <T>(list: readonly T[]) =>
  list[Math.floor(Math.random() * list.length)];

function addDrop(game: RainGame) {
  const falling = game.drops.filter(({ end }) => !end);
  // One letter has to be enough to tell which word somebody means.
  const taken = new Set(falling.map(({ word }) => word[0]));
  const words = WORDS.filter((word) => !taken.has(word[0]));
  const busy = game.drops.slice(-game.lanes / 2).map(({ lane }) => lane);
  const lanes = Array.from({ length: game.lanes }, (_, lane) => lane);
  if (!words.length) return;
  game.drops.push({
    id: game.count++,
    word: pick(words),
    typed: 0,
    lane: pick(lanes.filter((lane) => !busy.includes(lane))),
    y: 0,
    gone: 0,
  });
}

/** Lets time pass. Returns true when there is more to draw than movement. */
export function stepRain(game: RainGame, seconds: number) {
  let isNew = false;
  for (const drop of game.drops) if (drop.end) drop.gone += seconds;
  const left = game.drops.filter(({ gone }) => gone < FAREWELL);
  if (left.length < game.drops.length) {
    game.drops = left;
    isNew = true;
  }
  if (game.phase !== "running") return isNew;

  // Every word makes the rain a bit heavier.
  const fall = seconds / Math.max(4.5, 10 - game.count * 0.1);
  for (const drop of game.drops) {
    if (drop.end) continue;
    drop.y += fall;
    if (drop.y < 1 - findLevel(game)) continue;
    drop.end = "missed";
    game.missed++;
    if (game.target === drop) game.target = undefined;
    isNew = true;
    if (game.missed < MAX_MISSED) continue;
    game.phase = "done";
    game.drops = [];
    return true;
  }

  game.wait -= seconds;
  const isEmpty = game.drops.every(({ end }) => end);
  if (game.wait <= 0 || (isEmpty && game.wait > 0.4)) {
    addDrop(game);
    game.wait = (game.isTouch ? 1.4 : 2.2) * 0.976 ** game.count;
    isNew = true;
  }
  return isNew;
}

function catchDrop(game: RainGame, drop: Drop) {
  drop.typed = drop.word.length;
  drop.end = "caught";
  if (game.target === drop) game.target = undefined;
  game.phase = "running";
  game.caught++;
}

/** Catches a whole word with one tap. Returns false when it was too late. */
export function tapInRain(game: RainGame, drop: Drop) {
  if (game.phase === "done" || drop.end) return false;
  catchDrop(game, drop);
  return true;
}

/** Types one key. Keys go by the names of KeyboardEvent.key. */
export function typeInRain(game: RainGame, key: string) {
  if (game.phase === "done") return;
  if (key === "Backspace" && game.target) {
    // Lets go of the word, to save another one first.
    game.target.typed = 0;
    game.target = undefined;
  }
  if (key.length !== 1) return;
  const letter = key.toLowerCase();
  const find = (start: string) =>
    game.drops.find(({ word, end }) => !end && word.startsWith(start));
  let target = game.target ?? find(letter);
  if (!target) return;
  if (target.word[target.typed] === letter) {
    target.typed++;
  } else {
    // One wrong letter is a typo. Two that start another word are a change of mind.
    game.stray = (game.stray + letter).slice(-2);
    const other = game.stray.length === 2 && find(game.stray);
    if (!other || other === target) return;
    target.typed = 0;
    target = other;
    target.typed = 2;
  }
  game.stray = "";
  game.phase = "running";
  game.target = target;
  if (target.typed === target.word.length) catchDrop(game, target);
}
