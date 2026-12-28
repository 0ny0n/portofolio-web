import { markFound } from "@/lib/finds";
import { setWeather, type Weather } from "@/lib/weather";

const WORDS: Record<string, Weather> = {
  rain: "rain",
  storm: "storm",
  thunder: "storm",
  clear: "clear",
  moon: "clear",
  stars: "clear",
};
const LONGEST = Math.max(...Object.keys(WORDS).map(({ length }) => length));

/** Listens to typed letters. Some words change the weather. */
export function createWordListener() {
  let recent = "";
  return (key: string) => {
    if (key === "Backspace") recent = recent.slice(0, -1);
    // Shift alone doesn't end a word.
    if (key.length !== 1) return;
    recent = (recent + key.toLowerCase()).slice(-LONGEST);
    const word = Object.keys(WORDS).find((it) => recent.endsWith(it));
    if (!word) return;
    setWeather(WORDS[word]);
    markFound("storm");
  };
}
