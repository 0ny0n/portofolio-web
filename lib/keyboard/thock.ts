import { KEYS } from "@/lib/keyboard/layout";
import {
  createKeySounds,
  fetchKeySounds,
  type KeySounds,
} from "@/lib/keyboard/sound";
import { loadSoundOn } from "@/lib/keyboard/soundSetting";

let sounds: Promise<KeySounds> | undefined;

/** The first call stops the page for a moment, so the key moves before it. */
const nextFrame = () =>
  new Promise((resolve) =>
    requestAnimationFrame(() => window.setTimeout(resolve)),
  );

async function loadSounds() {
  const [recording] = await Promise.all([fetchKeySounds(), nextFrame()]);
  const made = createKeySounds(recording);
  await made.ready;
  return made;
}

/** Plays the sound of one key on my keyboard, away from the keyboard itself. */
export async function thock(code: string, isDown: boolean) {
  const key = KEYS.find((entry) => entry.code === code);
  if (!key || !loadSoundOn()) return;
  try {
    sounds ??= loadSounds();
    (await sounds).play(key, isDown);
  } catch (error) {
    sounds = undefined;
    console.warn("The keys have no sound:", error);
  }
}
