import { createShader } from "@/lib/shader";

/** "rise" floods from the bottom edge up, "pour" from the top edge down. */
export type FloodDirection = "rise" | "pour";

const DURATION_MS = 920;
// A new section can freeze the page while it loads. Capping each step makes the
// water wait for it instead of skipping ahead.
const MAX_STEP_MS = 34;

// The water is one tall band that sweeps past the screen. Sizes are in screens.
const FULL = 1.4;
const FEATHER = 0.72;
const BAND = FULL + FEATHER * 2;
/** The blurs reach this far past the water, so text softens before it sinks. */
const BLUR_LEAD = 0.16;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float centre; // of the band, from the edge the water comes from
uniform float direction;
uniform float time;
uniform float seed; // a new shape every time
out vec4 color;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec2 lean(vec2 p) {
  float angle = 6.2832 * hash(p);
  return vec2(cos(angle), sin(angle));
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 x = vec2(1.0, 0.0);
  float low = mix(dot(lean(i), f), dot(lean(i + x.xy), f - x.xy), u.x);
  float high = mix(dot(lean(i + x.yx), f - x.yx), dot(lean(i + x.xx), f - x.xx), u.x);
  return 0.5 + 0.75 * mix(low, high, u.y);
}

float cloud(vec2 p) {
  float sum = 0.0;
  float weight = 0.5;
  for (int i = 0; i < 3; i++) {
    sum += weight * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    weight *= 0.5;
  }
  return sum / 0.875;
}

// Soft, out-of-focus bubbles that drift along with the water.
float bubbles(vec2 p, float cell, float speed, float focus, float amount, float layer) {
  p.y -= time * speed;
  p.x += 0.12 * cell * sin(p.y / cell + time * 2.0 + layer);
  vec2 id = floor(p / cell) + layer * 17.0 + floor(seed * 9.0);
  if (hash(id) > amount) return 0.0;
  float radius = mix(0.07, 0.36, pow(hash(id + 1.3), 1.6));
  vec2 middle = (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * (1.0 - 2.0 * radius);
  vec2 d = (fract(p / cell) - 0.5 - middle) / radius;
  float r = length(d);
  float body = smoothstep(1.0, focus, r);
  float rim = body * r * r;
  float glint = exp(-dot(d - vec2(-0.32, 0.36), d - vec2(-0.32, 0.36)) * 9.0);
  return (rim * 0.55 + body * 0.16 + glint * 0.5) * mix(0.25, 1.0, hash(id + 9.2));
}

void main() {
  vec2 p = gl_FragCoord.xy / size.y;
  float along = direction > 0.0 ? p.y : 1.0 - p.y;
  float across = p.x * size.y / size.x;

  // Bending the space the clouds live in, twice, folds them like ink in water.
  vec2 q = vec2(p.x, along - centre * 0.6) * 1.35 + seed * 3.7;
  vec2 bend = vec2(cloud(q + time * 0.35), cloud(q + vec2(5.2, 1.3) - time * 0.28));
  float ink = cloud(q * 1.15 + 1.9 * bend + vec2(1.7, 9.2));

  // 0 at the tip of the soft edge, 1 where the water hides the page.
  float depth = (${(BAND / 2).toFixed(3)} - abs(along - centre)) / ${FEATHER.toFixed(3)};
  depth += (ink - 0.5) * 1.25 * (1.0 - smoothstep(0.65, 1.25, depth));
  depth = clamp(depth, 0.0, 1.0);
  float alpha = depth * depth * (3.0 - 2.0 * depth);
  if (alpha <= 0.002) discard;

  float hue = clamp(across + (bend.x - 0.5) * 0.7, 0.0, 1.0);
  vec3 tint = mix(vec3(0.16, 0.32, 1.00), vec3(0.56, 0.24, 1.00), smoothstep(0.1, 0.9, hue));
  float folds = smoothstep(0.34, 0.86, ink);
  float edge = 4.0 * alpha * (1.0 - alpha);

  vec3 water = vec3(0.010, 0.013, 0.036);
  water += tint * folds * (0.24 + 0.30 * edge);
  water += tint * (0.018 + 0.075 * edge);

  vec2 at = vec2(p.x, along);
  float floating = bubbles(at, 0.36, 0.14, 0.30, 0.40, 1.0) * 0.40
                 + bubbles(at + 0.4, 0.19, 0.24, 0.55, 0.30, 2.0) * 0.75
                 + bubbles(at + 0.7, 0.085, 0.36, 0.75, 0.22, 3.0) * 0.9;
  water += mix(tint, vec3(0.80, 0.84, 1.0), 0.4) * floating * 0.26 * smoothstep(0.25, 0.95, alpha);

  // Dark gradients show steps without a little grain.
  float grain = (hash(gl_FragCoord.xy + time) - 0.5) / 255.0;
  color = vec4(max(water * alpha + grain, 0.0), alpha);
}`;

const ease = (at: number) => at * at * (3 - 2 * at);

/** `layer` holds the water canvas and the blurs that melt the page around it. */
export function createFlood(layer: HTMLElement) {
  const canvas = layer.querySelector("canvas");
  const blurs = [...layer.querySelectorAll<HTMLElement>(".flood-blur")];
  const shader = canvas && createShader(canvas, FRAGMENT);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;

  const resize = () => {
    if (!canvas) return;
    // Everything in the water is soft, so half the pixels look the same.
    const scale = Math.min(window.devicePixelRatio, 1.25) * 0.6;
    canvas.width = Math.round(window.innerWidth * scale);
    canvas.height = Math.round(window.innerHeight * scale);
  };

  /** Places the band. At 0 and 1 it is just off the screen, at 0.5 it covers it. */
  const sweep = (at: number, direction: FloodDirection) => {
    const centre = 0.5 + (ease(at) - 0.5) * (1 + BAND);
    const height = BAND + BLUR_LEAD * 2;
    const top = (direction === "rise" ? 1 - centre : centre) - height / 2;
    for (const blur of blurs) {
      blur.style.height = `${height * 100}%`;
      blur.style.transform = `translateY(${top * window.innerHeight}px)`;
    }
    shader?.gl.uniform1f(shader.uniform("centre"), centre);
  };

  /**
   * Sweeps water across the screen. `onProgress` runs every frame from 0 to 1,
   * and the page is fully hidden at 0.5. Without water it only runs once, with 1.
   */
  function play(direction: FloodDirection, onProgress: (at: number) => void) {
    if (!shader || !canvas || reducedMotion.matches) return onProgress(1);

    const { gl, uniform, draw } = shader;
    gl.uniform2f(uniform("size"), canvas.width, canvas.height);
    gl.uniform1f(uniform("direction"), direction === "rise" ? 1 : -1);
    gl.uniform1f(uniform("seed"), Math.random() * 6);
    let elapsed = 0;
    let last = performance.now();

    const render = () => {
      const now = performance.now();
      elapsed += Math.min(now - last, MAX_STEP_MS);
      last = now;
      const progress = Math.min(elapsed / DURATION_MS, 1);
      frame = progress < 1 ? requestAnimationFrame(render) : 0;
      sweep(progress, direction);
      gl.uniform1f(uniform("time"), elapsed / 1000);
      draw();
      layer.style.visibility = frame ? "visible" : "hidden";
      onProgress(progress);
    };
    frame = requestAnimationFrame(render);
  }

  /** Browsers prepare shaders and blurs on first use, which would stall the first turn. */
  const warmUp = () => {
    if (!shader || reducedMotion.matches) return;
    sweep(0.12, "rise");
    shader.draw();
    layer.style.visibility = "visible";
    layer.style.opacity = "0.01";
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        frame = 0;
        layer.style.visibility = "hidden";
        layer.style.opacity = "";
      });
    });
  };

  function dispose() {
    window.removeEventListener("resize", resize);
    cancelAnimationFrame(frame);
    frame = 0;
    layer.style.visibility = "hidden";
    shader?.dispose();
  }

  resize();
  window.addEventListener("resize", resize);
  warmUp();

  return { play, isPlaying: () => frame > 0, dispose };
}
