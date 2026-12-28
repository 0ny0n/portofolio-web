import { WORDS } from "@/lib/keyboard/words";

/** More than anybody can type in half a minute. */
const WORD_COUNT = 160;
/** Letters that may hang over the end of a word. */
const EXTRA = 6;

export type TypingTest = {
  phase: "ready" | "running" | "done";
  words: string[];
  /** What was typed for each word so far. The last one is still open. */
  typed: string[];
  hits: number;
  misses: number;
};

export function createTypingTest(): TypingTest {
  const words: string[] = [];
  while (words.length < WORD_COUNT) {
    const word = WORDS[Math.floor(Math.random() * WORDS.length)];
    if (word !== words.at(-1)) words.push(word);
  }
  return { phase: "ready", words, typed: [""], hits: 0, misses: 0 };
}

/** Types one key. Keys go by the names of KeyboardEvent.key. */
export function typeInTest(
  test: TypingTest,
  key: string,
  isShortcut = false,
): TypingTest {
  if (test.phase === "done") return test;
  const { words, typed } = test;
  const place = typed.length - 1;
  const word = words[place];
  const input = typed[place];
  const withInput = (next: string) => [...typed.slice(0, -1), next];
  const count = (isRight: boolean) => ({
    hits: test.hits + (isRight ? 1 : 0),
    misses: test.misses + (isRight ? 0 : 1),
  });

  if (key === "Backspace") {
    if (input) {
      const next = isShortcut ? "" : input.slice(0, -1);
      return { ...test, typed: withInput(next) };
    }
    // A finished word only opens again when there is something to fix.
    if (!place || typed[place - 1] === words[place - 1]) return test;
    return { ...test, typed: typed.slice(0, -1) };
  }
  if (isShortcut || key.length !== 1) return test;
  if (key === " ") {
    if (!input || place === words.length - 1) return test;
    return { ...test, ...count(input === word), typed: [...typed, ""] };
  }
  if (input.length >= word.length + EXTRA) return test;
  return {
    ...test,
    ...count(key === word[input.length]),
    phase: "running",
    typed: withInput(input + key),
  };
}

/** Five letters count as one word, and only words without mistakes count. */
export function scoreTest(
  { words, typed, hits, misses }: TypingTest,
  seconds: number,
) {
  const letters = typed.reduce((sum, input, index) => {
    const word = words[index];
    if (index < typed.length - 1) {
      return sum + (input === word ? word.length + 1 : 0);
    }
    return sum + (word.startsWith(input) ? input.length : 0);
  }, 0);
  return {
    speed: Math.round((letters / 5) * (60 / seconds)),
    accuracy: Math.round((hits / Math.max(1, hits + misses)) * 100),
  };
}
