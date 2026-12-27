import { FIELD, UNIT, keyCenter, type Key } from "@/lib/keyboard/layout";

const FILE = "/keyboard-sounds.flac";
const VOLUME = 0.6;
/** How far the keys on the edge move to the left or the right ear. */
const SPREAD = 0.4;

/**
 * Single keys. The first moment of each one comes from a recording of the real
 * keyboard. The deep part is rebuilt from the notes in that recording, because
 * the room was too loud there. Every entry is the start in the file and the
 * length, both in seconds.
 */
const CUTS = {
  y2: [
    [0.02, 0.127],
    [0.17, 0.128],
    [0.32, 0.135],
    [0.48, 0.122],
    [0.63, 0.132],
    [0.79, 0.127],
    [0.94, 0.131],
  ],
  y2Up: [
    [1.1, 0.083],
    [1.21, 0.083],
    [1.32, 0.081],
  ],
  wide: [
    [1.43, 0.174],
    [1.63, 0.174],
    [1.83, 0.18],
  ],
  space: [
    [2.03, 0.218],
    [2.27, 0.227],
    [2.52, 0.22],
  ],
  wideUp: [
    [2.76, 0.117],
    [2.9, 0.111],
  ],
  silent: [
    [3.04, 0.111],
    [3.18, 0.102],
    [3.31, 0.102],
    [3.44, 0.107],
  ],
  silentUp: [
    [3.57, 0.078],
    [3.67, 0.077],
  ],
  silentWide: [
    [3.77, 0.157],
    [3.95, 0.152],
    [4.13, 0.164],
  ],
};
type Kind = keyof typeof CUTS;

/** The big keys land in two steps: first the switch, then the stabilizer. */
function kindOf(key: Key, isDown: boolean): Kind {
  const isBig = key.width >= 1.5;
  if (key.switchKind === "silent") {
    if (!isDown) return "silentUp";
    return isBig ? "silentWide" : "silent";
  }
  if (!isDown) return isBig ? "wideUp" : "y2Up";
  if (key.code === "Space") return "space";
  return isBig ? "wide" : "y2";
}

/**
 * From the F keys down to the bottom letters. In the recording the top of the
 * keyboard is brighter and the bottom is deeper. The steps here are bigger than
 * the real ones, or small speakers would hide them.
 */
const ROW_PITCH = [1.08, 1.08, 1.03, 0.99, 0.94, 0.94];

function pitchOf(key: Key) {
  if (key.code === "Space") return 1;
  // The wider the key, the deeper it sounds.
  const width = key.width >= 1.5 && key.width < 2 ? 1.06 : 1;
  const own = 1 + (((key.x * 7 + key.row * 3) % 5) - 2) * 0.007;
  return ROW_PITCH[key.row] * width * own;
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
  // Three keys in the same moment would already crackle. One key stays below
  // the threshold, so the quiet switches don't get louder.
  const limiter = new DynamicsCompressorNode(context, {
    threshold: -6,
    knee: 0,
    ratio: 20,
    attack: 0,
    release: 0.08,
  });
  output.connect(limiter).connect(context.destination);
  const last: Partial<Record<Kind, number>> = {};
  let file: AudioBuffer | undefined;
  let isOn = true;

  const ready = context.decodeAudioData(recording).then(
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
    ready,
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
        playbackRate: pitchOf(key) * (0.985 + Math.random() * 0.03),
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
