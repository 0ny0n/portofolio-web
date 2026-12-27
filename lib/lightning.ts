import { lightningWatchers } from "@/lib/weather";

type Point = [x: number, y: number];

const LIFE = 0.7;
/** The whole screen only gets a little brighter. Strong flashes make people ill. */
const FLASH = 0.13;

function createBolt(from: Point, length: number, lean: number): Point[] {
  const points = [from];
  let [x, y] = from;
  const end = y + length;
  while (y < end) {
    y += 10 + Math.random() * 26;
    x += (Math.random() - 0.5) * 44 + lean;
    points.push([x, y]);
  }
  return points;
}

/** It flickers once, then it glows out. */
const brightness = (age: number) =>
  age < 0.05
    ? 1
    : age < 0.12
      ? 0.35
      : 0.85 * Math.max(0, 1 - (age - 0.12) / (LIFE - 0.12)) ** 2;

/** Bends a bolt so that it ends at one point. */
function aimBolt(bolt: Point[], x: number): Point[] {
  const missed = x - bolt[bolt.length - 1][0];
  return bolt.map(([at, y], index) => [
    at + (missed * index) / (bolt.length - 1),
    y,
  ]);
}

export function createLightning(width: number, height: number) {
  let bolts: Point[][] = [];
  let age = LIFE;
  let next = 1.2;

  return (
    context: CanvasRenderingContext2D,
    passed: number,
    /** Where somebody wants the next one. */
    aim?: Point,
  ) => {
    next -= passed;
    // One at a time, so nobody can make the screen flicker.
    if (next < 0 || (aim && age >= LIFE)) {
      next = 5 + Math.random() * 8;
      age = 0;
      const x = aim
        ? aim[0] + (Math.random() - 0.5) * 160
        : width * (0.12 + Math.random() * 0.76);
      const length = aim ? aim[1] : height * (0.45 + Math.random() * 0.3);
      const free = createBolt([x, -10], length, 0);
      const main = aim ? aimBolt(free, aim[0]) : free;
      const branch = () => {
        const from =
          main[Math.floor(main.length * (0.2 + Math.random() * 0.5))];
        return createBolt(from, height * 0.16, Math.random() < 0.5 ? -14 : 14);
      };
      bolts = [main, branch(), branch()];
      for (const watcher of lightningWatchers) watcher();
    }
    if (age >= LIFE) return;
    age += passed;
    const light = brightness(age);
    context.globalAlpha = light * FLASH;
    context.fillStyle = "rgb(190 195 255)";
    context.fillRect(0, 0, width, height);
    context.lineJoin = "round";
    context.strokeStyle = "rgb(215 218 255)";
    for (const [glow, share] of [
      [12, 0.07],
      [5, 0.2],
      [1.6, 1],
    ]) {
      bolts.forEach((bolt, index) => {
        context.globalAlpha = light * share * (index ? 0.5 : 1);
        context.lineWidth = glow * (index ? 0.6 : 1);
        context.beginPath();
        for (const [x, y] of bolt) context.lineTo(x, y);
        context.stroke();
      });
    }
  };
}
