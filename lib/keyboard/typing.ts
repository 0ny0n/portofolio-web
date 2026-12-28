import type { Key } from "@/lib/keyboard/layout";

/** Enough for a rant, and it keeps the window fast. */
export const MAX_LETTERS = 1000;
export const countLetters = (text: string) => [...text].length;

/**
 * Adds one key to the text. Keys go by the names of KeyboardEvent.key. A full
 * text only gets shorter.
 */
export function typeInto(text: string, key: string, isShortcut = false) {
  if (key === "Backspace") {
    if (isShortcut) return text.replace(/\S*\s*$/, "");
    return [...text].slice(0, -1).join("");
  }
  if (isShortcut || countLetters(text) >= MAX_LETTERS) return text;
  if (key === "Enter") return `${text}\n`;
  if (key === "Tab") return `${text}\t`;
  // The other keys have longer names, like "ArrowUp".
  return [...key].length === 1 ? text + key : text;
}

/**
 * Finds out what a clicked or tapped key means. Nobody can hold Shift with the
 * mouse, so it counts for the next key.
 */
export function createTapReader() {
  let isShifted = false;
  let isCapsLocked = false;
  return ({ code, legend }: Key) => {
    const wasShifted = isShifted;
    isShifted = code.startsWith("Shift") && !wasShifted;
    if (code === "CapsLock") isCapsLocked = !isCapsLocked;
    if (code === "Space") return " ";
    if (legend.length === 2) return legend[wasShifted ? 0 : 1];
    if (!code.startsWith("Key")) return code;
    return wasShifted === isCapsLocked ? legend[0].toLowerCase() : legend[0];
  };
}
