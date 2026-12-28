const SOUND_KEY = "keyboard-sound";

/** One choice for the big keyboard and for the keys in Skills. */
export function loadSoundOn() {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    // Some browsers block storage. The default still works.
    return true;
  }
}

export function saveSoundOn(isOn: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, isOn ? "on" : "off");
  } catch {
    // The choice then lasts until the window closes.
  }
}
