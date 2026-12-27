import { useEffect, useState } from "react";

const INK_KEY = "ink";
/** The five legend colours on my keyboard. Violet is the normal one. */
const INKS = [
  { id: "violet", letter: "O" },
  { id: "teal", letter: "W" },
  { id: "yellow", letter: "E" },
  { id: "orange", letter: "N" },
  { id: "pink", letter: "!" },
] as const;
type Ink = (typeof INKS)[number]["id"];

/** The colours themselves are in globals.css. */
export function showSavedInk() {
  try {
    const saved = localStorage.getItem(INK_KEY);
    if (INKS.some(({ id }) => id === saved))
      document.documentElement.dataset.ink = saved!;
  } catch {
    // Some browsers block storage. Then it stays violet.
  }
}

function findInk(): Ink {
  const current = document.documentElement.dataset.ink;
  return INKS.find(({ id }) => id === current)?.id ?? "violet";
}

/** Five small keycaps that change the colour of buttons, links and marks. */
export function InkPicker() {
  const [ink, setInk] = useState<Ink>("violet");
  useEffect(() => setInk(findInk()), []);

  const choose = async (next: Ink, letter: string) => {
    setInk(next);
    document.documentElement.dataset.ink = next;
    try {
      localStorage.setItem(INK_KEY, next);
    } catch {
      // The choice then lasts until the page closes.
    }
    const { thock } = await import("@/lib/keyboard/thock");
    thock(letter === "!" ? "Digit1" : `Key${letter}`, true);
  };

  return (
    <fieldset className="mt-2 border-t px-2 pt-2 pb-1">
      <legend className="float-left mb-2 w-full pt-1 text-muted-foreground">
        And the keycap colour?
      </legend>
      <div className="clear-both flex justify-between">
        {INKS.map(({ id, letter }) => (
          <label key={id} data-ink={id} className="ink-key dark">
            <input
              type="radio"
              name="ink"
              className="sr-only"
              aria-label={id}
              checked={ink === id}
              onChange={() => choose(id, letter)}
            />
            <span aria-hidden="true">{letter}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
