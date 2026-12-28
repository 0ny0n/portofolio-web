"use client";

import type React from "react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { paintReflection } from "@/lib/paintReflection";
import { rainSurfaces, type RainSurface } from "@/lib/rainSurfaces";
import type { SectionId } from "@/lib/sections";
import { createShader } from "@/lib/shader";

const MAX_RINGS = 20;
const RING_LIFE = 2.2;
/** How far below the top the water starts, on average. */
const SHORE = 30;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float scale;
uniform float time;
uniform sampler2D reflection;
uniform vec3 rings[${MAX_RINGS}]; // x, y, moment of impact
out vec4 color;

const float SHORE = ${SHORE.toFixed(1)};

// Distant water is squashed, which is what makes the surface look flat and receding.
float perspective(float y) {
  return mix(0.42, 1.0, clamp((y - SHORE) / (size.y - SHORE), 0.0, 1.0));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * scale - gl_FragCoord.y) / scale;
  float farShore = SHORE + 10.0 * sin(p.x * 0.0047 + 0.6) + 6.0 * sin(p.x * 0.0113 + 2.0)
                 + 2.5 * sin(p.x * 0.031) + 1.2 * sin(time * 0.9 + p.x * 0.012);
  float inland = p.y - farShore;
  float alpha = smoothstep(0.0, 1.5, inland);
  if (alpha <= 0.0) discard;
  float near = perspective(p.y);
  float s = (near - 0.42) / 0.58;

  vec2 ground = vec2(p.x, p.y * 3.0) / near;
  vec2 slope = 0.17 * vec2(sin(ground.x * 0.018 + ground.y * 0.021 + time * 0.9),
                           sin(ground.y * 0.034 - time * 1.3 + ground.x * 0.007));
  slope += 0.13 * vec2(sin(ground.y * 0.083 + time * 1.7 + ground.x * 0.011), cos(ground.x * 0.043 - time * 1.1));

  float crest = 0.0;
  for (int i = 0; i < ${MAX_RINGS}; i++) {
    float age = time - rings[i].z;
    if (age < 0.0 || age > ${RING_LIFE.toFixed(1)}) continue;
    vec2 away = p - rings[i].xy;
    vec2 d = vec2(away.x, away.y * 3.0) / perspective(rings[i].y);
    float r = length(d);
    float front = 4.0 + age * 58.0;
    float width = 9.0 + age * 11.0;
    if (abs(r - front) > width * 2.6) continue;
    float swell = exp(-pow((r - front) / width, 2.0)) * exp(-age * 1.7);
    float wave = sin((r - front) * 0.34) * swell;
    slope += d / max(r, 1.0) * wave * 1.5;
    crest += wave;
  }

  vec2 at = vec2(p.x + slope.x * 26.0 * near, p.y - SHORE + slope.y * 30.0 * near);
  vec4 mirrored = vec4(0.0);
  float total = 0.0;
  for (int i = -3; i <= 3; i++) {
    float offset = float(i);
    float weight = exp(-offset * offset / 5.0);
    vec2 uv = (at + vec2(0.0, offset * mix(1.2, 4.5, s))) / size;
    mirrored += textureLod(reflection, uv, mix(0.6, 2.4, s)) * weight;
    total += weight;
  }
  mirrored = mirrored / total * smoothstep(1.0, 0.6, at.y / size.y);

  vec3 water = mix(vec3(0.060, 0.074, 0.190), vec3(0.016, 0.019, 0.056), sqrt(s));
  water += vec3(0.055, 0.065, 0.150) * (slope.y + slope.x * 0.5);
  water = water * (1.0 - 0.45 * mirrored.a) + mirrored.rgb * mix(1.0, 0.7, s);
  water += vec3(0.58, 0.63, 1.00) * max(crest, 0.0) * 0.6;
  water -= max(-crest, 0.0) * 0.05;
  water += vec3(0.50, 0.54, 0.95) * exp(-inland / 1.6) * 0.34;

  color = vec4(max(water, 0.0) * alpha, alpha);
}`;

const PaperBoat = dynamic(() => import("@/components/paperBoat"), {
  ssr: false,
});

/** How far the mouse moves between two rings. */
const STIR_GAP = 70;

type Props = {
  /** The section directly above the water. */
  reflects: SectionId;
  children: React.ReactNode;
};

/** Water that mirrors a section, catches the rain, and carries `children`. */
export function RainPuddle({ reflects, children }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hasWater, setHasWater] = useState(false);
  const addRing = useRef<(x: number, y: number) => void>(() => {});
  const ripple = useCallback(
    (x: number, y: number) => addRing.current(x, y),
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const above = document.getElementById(reflects);
    if (!canvas || !above) return;
    const shader = createShader(canvas, FRAGMENT);
    if (!shader) return;
    setHasWater(true);
    const { gl, uniform, draw, dispose } = shader;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mirror = document.createElement("canvas");
    const rings = new Float32Array(MAX_RINGS * 3).fill(-100);
    let width = 0;
    let height = 0;
    let frame = 0;
    let repaint = true;
    let visible = false;

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

    const surface: RainSurface = {
      element: canvas,
      floor: true,
      landing: (_, depth) => SHORE + 16 + depth * (height - SHORE - 24),
      hit: (x, y) => {
        // Every drop splashes, but only a few send out rings, or the water would boil.
        if (Math.random() > 0.14) return;
        const time = performance.now() / 1000;
        for (let i = 0; i < rings.length; i += 3) {
          if (time - rings[i + 2] < RING_LIFE) continue;
          rings.set([x, y, time], i);
          return;
        }
      },
    };
    rainSurfaces.add(surface);

    // A finger or the mouse stirs the water.
    const pond = canvas.parentElement!;
    const stirred = { x: 0, y: 0 };
    addRing.current = (x, y) => {
      let oldest = 0;
      for (let i = 0; i < rings.length; i += 3) {
        if (rings[i + 2] < rings[oldest + 2]) oldest = i;
      }
      rings.set([x, y, performance.now() / 1000], oldest);
    };
    const stir = (event: PointerEvent) => {
      if (reducedMotion.matches) return;
      const { left, top } = canvas.getBoundingClientRect();
      const x = event.clientX - left;
      const y = event.clientY - top;
      const isPress = event.type === "pointerdown";
      const moved = Math.hypot(x - stirred.x, y - stirred.y);
      if (y < SHORE + 16 || (!isPress && moved < STIR_GAP)) return;
      addRing.current(x, y);
      Object.assign(stirred, { x, y });
    };
    pond.addEventListener("pointerdown", stir);
    pond.addEventListener("pointermove", stir);

    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const scale = Math.min(window.devicePixelRatio, 1.25);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      gl.uniform2f(uniform("size"), width, height);
      gl.uniform1f(uniform("scale"), scale);
      repaint = true;
    };

    const updateReflection = () => {
      const waterline = canvas.getBoundingClientRect().top + SHORE;
      paintReflection(mirror, above, waterline, width, height);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        mirror,
      );
      gl.generateMipmap(gl.TEXTURE_2D);
      repaint = false;
    };

    const render = (now: number) => {
      const time = now / 1000;
      if (repaint) updateReflection();
      gl.uniform1f(uniform("time"), time);
      gl.uniform3fv(uniform("rings"), rings);
      draw();
      frame =
        visible && !reducedMotion.matches ? requestAnimationFrame(render) : 0;
    };

    const requestRender = () => {
      if (visible && !frame) frame = requestAnimationFrame(render);
    };
    const refresh = () => {
      repaint = true;
      requestRender();
    };

    const sizes = new ResizeObserver(() => {
      resize();
      requestRender();
    });
    sizes.observe(canvas);
    sizes.observe(above);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) refresh();
    });
    visibility.observe(canvas);
    const messages = new MutationObserver(refresh);
    messages.observe(above, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    above.addEventListener("input", refresh);
    document.fonts.ready.then(refresh);

    return () => {
      rainSurfaces.delete(surface);
      pond.removeEventListener("pointerdown", stir);
      pond.removeEventListener("pointermove", stir);
      cancelAnimationFrame(frame);
      visible = false;
      sizes.disconnect();
      visibility.disconnect();
      messages.disconnect();
      above.removeEventListener("input", refresh);
      dispose();
    };
  }, [reflects]);

  return (
    <div
      data-water
      className="relative flex min-h-(--puddle) snap-end flex-col justify-end"
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-20 h-full w-full"
      />
      {hasWater && <PaperBoat shore={SHORE} ripple={ripple} />}
      {children}
    </div>
  );
}
