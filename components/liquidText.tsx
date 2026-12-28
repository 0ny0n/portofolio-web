"use client";

import { useEffect, useRef, useState } from "react";
import { swellLetters } from "@/lib/letterHeight";
import { rainSurfaces, type RainSurface } from "@/lib/rainSurfaces";
import { createShader } from "@/lib/shader";

const MAX_RINGS = 12;
const RING_LIFE = 1.4;
/** How far the pointer moves between two rings, relative to the line height. */
const TOUCH_GAP = 0.3;
/** Room around the letters for hanging drops, relative to the font size. */
const PADDING = 0.3;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size;    // CSS pixels
uniform float scale;  // canvas pixels per CSS pixel
uniform float em;
uniform float time;
uniform vec2 cursor;  // -1 to 1 across the window
uniform sampler2D letters;
uniform vec3 rings[${MAX_RINGS}]; // x, y, moment of impact
out vec4 color;

vec2 lettersAt(vec2 p) {
  return texture(letters, p / size).rg;
}

// A bright room for the water to mirror: a soft panel overhead that follows the
// cursor, a thin strip light, and a dim violet floor.
vec3 room(vec3 r, vec3 light) {
  vec3 seen = mix(vec3(0.05, 0.04, 0.22), vec3(0.16, 0.24, 0.72), smoothstep(-0.7, 0.9, -r.y));
  float panel = smoothstep(0.70, 0.93, dot(r, light));
  float strip = smoothstep(0.09, 0.0, abs(dot(r, normalize(vec3(-light.x, 0.62, 0.45))) - 0.86));
  return seen + vec3(0.92, 0.95, 1.0) * panel * 1.25 + vec3(0.62, 0.55, 1.0) * strip * 0.55;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * scale - gl_FragCoord.y) / scale;
  float e = 1.0 / scale;
  vec2 here = lettersAt(p);
  float alpha = smoothstep(0.25, 0.75, here.g);
  if (alpha <= 0.0) discard;

  // The skin stores height squared, so its slope stays finite where the letter ends.
  float bulge = sqrt(max(here.r, 0.0));
  vec2 slope = vec2(lettersAt(p + vec2(e, 0.0)).r - lettersAt(p - vec2(e, 0.0)).r,
                    lettersAt(p + vec2(0.0, e)).r - lettersAt(p - vec2(0.0, e)).r) * 0.25;
  vec3 normal = normalize(vec3(-slope, bulge * 0.92 + 0.35));

  vec2 q = p / em;
  normal.xy += 0.05 * vec2(sin(q.y * 9.0 + time * 0.9 + q.x * 3.0), cos(q.x * 7.0 - time * 0.7 + q.y * 4.0));
  for (int i = 0; i < ${MAX_RINGS}; i++) {
    float age = time - rings[i].z;
    if (age < 0.0 || age > ${RING_LIFE.toFixed(1)}) continue;
    vec2 away = p - rings[i].xy;
    float r = length(away);
    float front = age * em * 0.75;
    float width = em * 0.09;
    float swell = exp(-pow((r - front) / width, 2.0)) * exp(-age * 2.4);
    normal.xy += away / max(r, 1.0) * sin((r - front) / em * 48.0) * swell * 0.75;
  }
  normal = normalize(normal);

  vec3 light = normalize(vec3(cursor.x * 0.55 - 0.12, -0.72 + cursor.y * 0.22, 0.62));
  float across = clamp(p.x / size.x + (p.y / size.y - 0.5) * 0.18, 0.0, 1.0);
  vec3 tint = mix(vec3(0.20, 0.40, 1.00), vec3(0.66, 0.34, 1.00), smoothstep(0.12, 0.88, across));

  // Water is a lens: light from above gathers at the bottom of every curve.
  float gathered = smoothstep(-0.75, 0.95, dot(normal, normalize(vec3(-light.x, 0.8, 0.35))));
  vec3 water = tint * mix(0.34, 1.25, gathered) + vec3(0.55, 0.62, 1.0) * pow(gathered, 5.0) * 0.55;

  vec3 mirrored = room(vec3(2.0 * normal.z * normal.xy, 2.0 * normal.z * normal.z - 1.0), light);
  float grazing = 0.16 + 0.70 * pow(1.0 - normal.z, 2.2);
  water = mix(water, mirrored, clamp(grazing, 0.0, 1.0));
  water += vec3(1.0) * smoothstep(0.972, 0.995, dot(normal, normalize(light + vec3(0.0, 0.0, 1.0)))) * 0.85;

  color = vec4(water * alpha, alpha);
}`;

/** Text made of water. The real text stays underneath for reading and selecting. */
export function LiquidText({ text }: { text: string }) {
  const textRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const label = textRef.current;
    if (!canvas || !label) return;
    // The dive copies these letters, which needs their pixels to outlive the frame.
    const shader = createShader(canvas, FRAGMENT, {
      preserveDrawingBuffer: true,
    });
    if (!shader) return;
    const { gl, uniform, draw, dispose } = shader;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const rings = new Float32Array(MAX_RINGS * 3).fill(-100);
    const cursor = { x: 0, y: 0, towardX: 0, towardY: 0 };
    let tops: (number | null)[] = [];
    let frame = 0;
    let visible = false;
    let disposed = false;

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [name, value] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    ]) {
      gl.texParameteri(gl.TEXTURE_2D, name, value);
    }

    const shapeLetters = () => {
      const style = getComputedStyle(label);
      const em = parseFloat(style.fontSize);
      const padding = em * PADDING;
      const scale = Math.min(Math.max(window.devicePixelRatio, 1.5), 2);
      const width = label.offsetWidth + padding * 2;
      const height = label.offsetHeight + padding * 2;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      canvas.style.inset = `${-padding}px`;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const flat = document.createElement("canvas");
      flat.width = canvas.width;
      flat.height = canvas.height;
      const context = flat.getContext("2d", { willReadFrequently: true });
      if (!context) return;
      context.scale(scale, scale);
      context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      context.letterSpacing = style.letterSpacing;
      const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } =
        context.measureText(text);
      context.fillText(
        text,
        padding,
        padding + (label.offsetHeight - ascent - descent) / 2 + ascent,
      );
      const letters = swellLetters(
        context.getImageData(0, 0, flat.width, flat.height),
      );

      tops = Array.from({ length: Math.ceil(width) }, (_, x) => {
        const column = Math.min(Math.round(x * scale), letters.width - 1);
        for (let y = 0; y < letters.height; y++) {
          if (letters.data[(y * letters.width + column) * 2 + 1] > 0.5) {
            return y / scale;
          }
        }
        return null;
      });

      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RG16F,
        letters.width,
        letters.height,
        0,
        gl.RG,
        gl.FLOAT,
        letters.data,
      );
      gl.uniform2f(uniform("size"), width, height);
      gl.uniform1f(uniform("scale"), scale);
      gl.uniform1f(uniform("em"), em);
    };

    const render = (now: number) => {
      cursor.x += (cursor.towardX - cursor.x) * 0.06;
      cursor.y += (cursor.towardY - cursor.y) * 0.06;
      gl.uniform1f(uniform("time"), now / 1000);
      gl.uniform2f(uniform("cursor"), cursor.x, cursor.y);
      gl.uniform3fv(uniform("rings"), rings);
      draw();
      frame =
        visible && !reducedMotion.matches ? requestAnimationFrame(render) : 0;
    };
    const requestRender = () => {
      if (visible && !frame) frame = requestAnimationFrame(render);
    };

    const surface: RainSurface = {
      element: canvas,
      floor: false,
      // Only rain at the same distance as the name can touch it.
      landing: (x, depth) =>
        depth > 0.3 && depth < 0.62 ? (tops[Math.floor(x)] ?? null) : null,
      hit: (x, y) => {
        const time = performance.now() / 1000;
        for (let i = 0; i < rings.length; i += 3) {
          if (time - rings[i + 2] < RING_LIFE) continue;
          rings.set([x, y, time], i);
          return;
        }
      },
    };

    const followCursor = (event: PointerEvent) => {
      cursor.towardX = (event.clientX / window.innerWidth) * 2 - 1;
      cursor.towardY = (event.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", followCursor, { passive: true });

    // Touching the letters sends out rings too, and those take the oldest place.
    const touched = { x: 0, y: 0 };
    const touchLetters = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      const moved = Math.hypot(x - touched.x, y - touched.y);
      const isPress = event.type === "pointerdown";
      if (!isPress && moved < label.offsetHeight * TOUCH_GAP) return;
      const now = performance.now() / 1000;
      for (const delay of isPress ? [0, 0.13, 0.26] : [0]) {
        let oldest = 0;
        for (let i = 0; i < rings.length; i += 3) {
          if (rings[i + 2] < rings[oldest + 2]) oldest = i;
        }
        rings.set([x, y, now + delay], oldest);
      }
      Object.assign(touched, { x, y });
    };
    label.addEventListener("pointerdown", touchLetters);
    label.addEventListener("pointermove", touchLetters);

    const sizes = new ResizeObserver(() => {
      shapeLetters();
      requestRender();
    });
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      requestRender();
    });
    const { fontWeight, fontFamily } = getComputedStyle(label);
    document.fonts.load(`${fontWeight} 64px ${fontFamily}`, text).then(() => {
      if (disposed) return;
      sizes.observe(label);
      visibility.observe(canvas);
      rainSurfaces.add(surface);
      setIsReady(true);
    });

    return () => {
      disposed = true;
      visible = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", followCursor);
      label.removeEventListener("pointerdown", touchLetters);
      label.removeEventListener("pointermove", touchLetters);
      rainSurfaces.delete(surface);
      sizes.disconnect();
      visibility.disconnect();
      dispose();
    };
  }, [text]);

  return (
    <span className="relative inline-block">
      <span
        ref={textRef}
        className={`block transition-colors duration-500 ${isReady ? "text-transparent" : "text-primary"}`}
      >
        {text}
      </span>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`pointer-events-none absolute max-w-none transition-opacity duration-500 ${isReady ? "opacity-100" : "opacity-0"}`}
      />
    </span>
  );
}
