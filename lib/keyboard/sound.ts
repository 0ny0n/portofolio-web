import { FIELD, UNIT, keyCenter, type Key } from "@/lib/keyboard/layout";

const FILE = "/keyboard-sounds.flac";
const VOLUME = 0.8;
/** How far the keys on the edge move to the left or the right ear. */
const SPREAD = 0.4;

/**
 * Single keys, cut out of recordings of the real keyboard. Every entry is the
 * start in the file and the length, both in seconds.
 */
const CUTS = {
  y2: [
    [0.02, 0.241],
    [0.281, 0.171],
    [0.472, 0.124],
    [0.617, 0.131],
    [0.768, 0.154],
    [0.942, 0.117],
    [1.079, 0.162],
  ],
  y2Up: [
    [1.261, 0.122],
    [1.403, 0.088],
    [1.511, 0.204],
  ],
  wide: [
    [1.735, 0.242],
    [1.997, 0.244],
  ],
  space: [
    [2.261, 0.244],
    [2.525, 0.112],
    [2.657, 0.124],
  ],
  silent: [
    [2.801, 0.224],
    [3.045, 0.244],
    [3.309, 0.104],
    [3.433, 0.116],
    [3.569, 0.124],
  ],
  silentUp: [
    [3.713, 0.124],
    [3.857, 0.124],
    [4.001, 0.072],
  ],
};
type Kind = keyof typeof CUTS;

function kindOf(key: Key, isDown: boolean): Kind {
  if (key.switchKind === "silent") return isDown ? "silent" : "silentUp";
  if (!isDown) return "y2Up";
  if (key.code === "Space") return "space";
  return key.width >= 2 ? "wide" : "y2";
}

/** Every key has its own pitch, and only the wide ones sound clearly deeper. */
function pitchOf(key: Key, kind: Kind) {
  const isRecordedWide = kind === "wide" || kind === "space";
  if (key.width >= 1.5 && !isRecordedWide) return 0.88;
  return 1 + (((key.x * 7 + key.row * 3) % 5) - 2) * 0.012;
}

export async function fetchKeySounds() {
  const response = await fetch(FILE);
  if (!response.ok) throw new Error(`${FILE}: ${response.status}`);
  return response.arrayBuffer();
}

/**
 * Browsers keep a page quiet until somebody clicks it. The first call can stop
 * the page for a moment while the sound hardware wakes up.
 */
export function createKeySounds(recording: ArrayBuffer) {
  const context = new AudioContext({ latencyHint: "interactive" });
  const output = new GainNode(context, { gain: VOLUME });
  output.connect(context.destination);
  const last: Partial<Record<Kind, number>> = {};
  let file: AudioBuffer | undefined;
  let isOn = true;

  context.decodeAudioData(recording).then(
    (decoded) => {
      file = decoded;
    },
    (error) => {
      if (context.state === "closed") return;
      console.warn("The keyboard has no sound:", error);
    },
  );

  // Safari only starts the sound inside one of these events.
  const run = new AbortController();
  const wake = () => {
    // This fails when the window closes first, and then nobody needs it.
    if (context.state === "suspended") context.resume().catch(() => {});
  };
  for (const type of ["keydown", "pointerup"]) {
    window.addEventListener(type, wake, { capture: true, signal: run.signal });
  }

  return {
    setOn: (next: boolean) => {
      isOn = next;
    },
    play: (key: Key, isDown: boolean) => {
      if (!file || !isOn) return;
      const kind = kindOf(key, isDown);
      const cuts = CUTS[kind];
      // The same recording twice in a row sounds like a machine.
      let pick = Math.floor(Math.random() * cuts.length);
      if (pick === last[kind]) pick = (pick + 1) % cuts.length;
      last[kind] = pick;
      const [start, length] = cuts[pick];
      const source = new AudioBufferSourceNode(context, {
        buffer: file,
        playbackRate: pitchOf(key, kind) * (0.985 + Math.random() * 0.03),
      });
      const reach = (FIELD.width * UNIT) / 2;
      source
        .connect(new GainNode(context, { gain: 0.85 + Math.random() * 0.15 }))
        .connect(
          new StereoPannerNode(context, {
            pan: (keyCenter(key).x / reach) * SPREAD,
          }),
        )
        .connect(output);
      source.start(0, start, length);
    },
    dispose: () => {
      run.abort();
      context.close();
    },
  };
}

export type KeySounds = ReturnType<typeof createKeySounds>;
