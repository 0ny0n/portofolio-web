import {
  getWeather,
  lightningWatchers,
  watchWeather,
  type Weather,
} from "@/lib/weather";

/** How loud each part is. Everything here is made of noise and simple waves. */
const MIX: Record<
  Weather,
  { wash: number; hiss: number; wind: number; night: number; drops: number }
> = {
  rain: { wash: 0.34, hiss: 0.055, wind: 0, night: 0, drops: 9 },
  keycaps: { wash: 0.34, hiss: 0.055, wind: 0, night: 0, drops: 9 },
  storm: { wash: 0.6, hiss: 0.1, wind: 0.22, night: 0, drops: 20 },
  clear: { wash: 0, hiss: 0, wind: 0.09, night: 1, drops: 0 },
};
const VOLUME = 0.5;
const FADE = 0.8;
const NOISE_SECONDS = 5;

/** Pink noise that loops without a click. */
function createNoise(context: BaseAudioContext) {
  const rate = context.sampleRate;
  const length = rate * NOISE_SECONDS;
  const blend = rate / 2;
  const raw = new Float32Array(length + blend);
  let low = 0;
  let middle = 0;
  let high = 0;
  for (let i = 0; i < raw.length; i++) {
    const white = Math.random() * 2 - 1;
    low = 0.99765 * low + white * 0.099046;
    middle = 0.963 * middle + white * 0.2965164;
    high = 0.57 * high + white * 1.0526913;
    raw[i] = (low + middle + high + white * 0.1848) * 0.12;
  }
  const buffer = context.createBuffer(1, length, rate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    // The end runs into the start.
    const mix = Math.min(1, i / blend);
    samples[i] =
      raw[i] * Math.sqrt(mix) +
      (i < blend ? raw[length + i] * Math.sqrt(1 - mix) : 0);
  }
  return buffer;
}

export function createWeatherSound(context: BaseAudioContext) {
  const output = new GainNode(context, { gain: VOLUME });
  output.connect(context.destination);
  const noise = createNoise(context);

  const createLayer = (
    type: BiquadFilterType,
    frequency: number,
    Q: number,
  ) => {
    const source = new AudioBufferSourceNode(context, {
      buffer: noise,
      loop: true,
    });
    const filter = new BiquadFilterNode(context, { type, frequency, Q });
    const gain = new GainNode(context, { gain: 0 });
    source.connect(filter).connect(gain).connect(output);
    source.start(0, Math.random() * NOISE_SECONDS);
    return { gain: gain.gain, filter };
  };
  const wash = createLayer("lowpass", 1300, 0.3);
  const hiss = createLayer("bandpass", 5200, 0.5);
  const wind = createLayer("bandpass", 420, 1.4);
  const sway = new OscillatorNode(context, { frequency: 0.11 });
  sway
    .connect(new GainNode(context, { gain: 170 }))
    .connect(wind.filter.frequency);
  sway.start();

  /** One drop into a puddle. The pitch jumps up when the bubble closes. */
  const drip = (at: number) => {
    const pitch = 700 + Math.random() * 1700;
    const length = 0.05 + Math.random() * 0.07;
    const tone = new OscillatorNode(context, { frequency: pitch });
    tone.frequency.setValueAtTime(pitch, at);
    tone.frequency.exponentialRampToValueAtTime(pitch * 1.7, at + length);
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.012 + Math.random() * 0.03, at + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0005, at + length);
    const pan = new StereoPannerNode(context, {
      pan: Math.random() * 1.6 - 0.8,
    });
    tone.connect(gain).connect(pan).connect(output);
    tone.start(at);
    tone.stop(at + length);
  };

  /** Three quick strokes, like a cricket. */
  const chirp = (at: number, pitch: number, side: number) => {
    const tone = new OscillatorNode(context, { frequency: pitch });
    const gain = new GainNode(context, { gain: 0 });
    for (let stroke = 0; stroke < 3; stroke++) {
      const start = at + stroke * 0.045;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.06, start + 0.01);
      gain.gain.linearRampToValueAtTime(0, start + 0.032);
    }
    tone
      .connect(gain)
      .connect(new StereoPannerNode(context, { pan: side }))
      .connect(output);
    tone.start(at);
    tone.stop(at + 0.2);
  };

  const thunder = () => {
    if (getWeather() !== "storm") return;
    const at = context.currentTime + 0.5 + Math.random() * 1.6;
    const source = new AudioBufferSourceNode(context, {
      buffer: noise,
      loop: true,
      playbackRate: 0.45,
    });
    const filter = new BiquadFilterNode(context, { type: "lowpass" });
    filter.frequency.setValueAtTime(420, at);
    filter.frequency.exponentialRampToValueAtTime(70, at + 3.4);
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(1.1, at + 0.09);
    gain.gain.linearRampToValueAtTime(0.35, at + 0.5);
    gain.gain.linearRampToValueAtTime(0.7, at + 0.8);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 4);
    source.connect(filter).connect(gain).connect(output);
    source.start(at, Math.random() * NOISE_SECONDS);
    source.stop(at + 4);
  };

  const mix = () => {
    const levels = MIX[getWeather()];
    for (const [layer, level] of [
      [wash, levels.wash],
      [hiss, levels.hiss],
      [wind, levels.wind],
    ] as const) {
      layer.gain.setTargetAtTime(level, context.currentTime, FADE);
    }
  };

  let until = 0;
  const nextChirp = [0.4, 0.9];
  /** Plans the small sounds for the next moment. Call it again before that ends. */
  const plan = (seconds: number) => {
    const { drops, night } = MIX[getWeather()];
    const now = context.currentTime;
    const from = Math.max(until, now);
    until = now + seconds;
    const span = until - from;
    if (span <= 0) return;
    const count = Math.floor(drops * span + Math.random());
    for (let i = 0; i < count; i++) drip(from + Math.random() * span);
    nextChirp.forEach((time, index) => {
      let at = Math.max(time, from);
      for (; night && at < until; at += 0.75 + Math.random() * (0.6 + index)) {
        chirp(at, index ? 4650 : 4200, index ? 0.6 : -0.5);
      }
      nextChirp[index] = at;
    });
  };

  mix();
  lightningWatchers.add(thunder);
  const unwatch = watchWeather(mix);
  return {
    plan,
    thunder,
    stop: () => {
      unwatch();
      lightningWatchers.delete(thunder);
      output.gain.setTargetAtTime(0, context.currentTime, 0.15);
    },
  };
}

/** Call this right after a click, or the browser keeps the page quiet. */
export function playWeather() {
  const context = new AudioContext();
  const sound = createWeatherSound(context);
  context.resume().catch(() => {});
  sound.plan(1.5);
  const timer = window.setInterval(() => sound.plan(1.5), 400);
  const rest = () => {
    // Nobody wants to look for the tab that rains.
    if (document.hidden) context.suspend();
    else context.resume();
  };
  document.addEventListener("visibilitychange", rest);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", rest);
    sound.stop();
    window.setTimeout(() => context.close(), 800);
  };
}
