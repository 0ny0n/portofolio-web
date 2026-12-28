type Star = { x: number; y: number; size: number; pace: number; phase: number };
type Fall = { x: number; y: number; age: number; length: number };

const FALL_LIFE = 0.9;

/** Below this width the cards reach the corner of the moon. */
const CARDS_COVER = 1100;

/** The moon with its glow, drawn once and used as a picture after that. */
function createMoon(radius: number, ratio: number) {
  const moon = document.createElement("canvas");
  const side = radius * 8;
  moon.width = moon.height = side * ratio;
  const context = moon.getContext("2d")!;
  context.scale(ratio, ratio);
  context.translate(side / 2, side / 2);
  const glow = context.createRadialGradient(0, 0, radius, 0, 0, side / 2);
  glow.addColorStop(0, "rgb(170 180 255 / 0.22)");
  glow.addColorStop(0.4, "rgb(150 160 255 / 0.07)");
  glow.addColorStop(1, "transparent");
  context.fillStyle = glow;
  context.fillRect(-side / 2, -side / 2, side, side);
  const disc = context.createRadialGradient(
    -radius * 0.4,
    -radius * 0.4,
    radius * 0.2,
    0,
    0,
    radius,
  );
  disc.addColorStop(0, "rgb(250 248 255)");
  disc.addColorStop(1, "rgb(196 200 240)");
  context.fillStyle = disc;
  context.beginPath();
  context.arc(0, 0, radius, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "rgb(140 146 205 / 0.35)";
  for (const [x, y, size] of [
    [-0.35, -0.2, 0.22],
    [0.3, 0.1, 0.3],
    [-0.1, 0.5, 0.16],
    [0.25, -0.5, 0.12],
  ]) {
    context.beginPath();
    context.arc(x * radius, y * radius, size * radius, 0, Math.PI * 2);
    context.fill();
  }
  return { picture: moon, side };
}

/** Stars that twinkle, a moon, and now and then a shooting star. */
export function createNightSky(width: number, height: number, ratio: number) {
  const stars: Star[] = Array.from(
    { length: Math.min(260, Math.floor((width * height) / 6500)) },
    () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: 0.5 + Math.random() ** 3 * 1.3,
      pace: 0.4 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
    }),
  );
  // It stays in the corner, clear of the name.
  const radius = width < 768 ? 18 : width < 1400 ? 24 : 34;
  const moon = createMoon(radius, ratio);
  const moonAt = {
    x: width * (width < 1200 || width >= 1400 ? 0.87 : 0.93),
    y: width < 1400 ? 82 + radius : height * 0.22,
  };
  let fall: Fall | undefined;
  let nextFall = 3;

  return (
    context: CanvasRenderingContext2D,
    time: number,
    passed: number,
    strength: number,
    /** Where somebody wants the next shooting star. */
    aim?: [x: number, y: number],
  ) => {
    for (const { x, y, size, pace, phase } of stars) {
      const twinkle = 0.62 + 0.38 * Math.sin(time * pace + phase);
      context.globalAlpha = strength * twinkle * (0.35 + size * 0.35);
      context.beginPath();
      context.arc(x, y, size, 0, Math.PI * 2);
      context.fill();
    }
    // On a narrow screen the cards cover it, so it sets once the page scrolls.
    const shown = width < CARDS_COVER ? 1 - window.scrollY / (height * 0.5) : 1;
    context.globalAlpha = strength * Math.max(0, shown);
    context.drawImage(
      moon.picture,
      moonAt.x - moon.side / 2,
      moonAt.y - moon.side / 2,
      moon.side,
      moon.side,
    );

    nextFall -= passed;
    if (nextFall < 0) {
      nextFall = 6 + Math.random() * 9;
      fall = {
        x: width * (0.3 + Math.random() * 0.6),
        y: height * Math.random() * 0.35,
        age: 0,
        length: 90 + Math.random() * 90,
      };
    }
    if (aim) {
      nextFall = 6;
      // Halfway through its fall it crosses that place.
      fall = { x: aim[0] + 210, y: aim[1] - 95, age: 0, length: 170 };
    }

    if (!fall) return;
    fall.age += passed;
    const at = fall.age / FALL_LIFE;
    if (at >= 1) {
      fall = undefined;
      return;
    }
    const headX = fall.x - at * 420;
    const headY = fall.y + at * 190;
    const tail = context.createLinearGradient(
      headX,
      headY,
      headX + fall.length,
      headY - fall.length * 0.45,
    );
    tail.addColorStop(0, "rgb(255 255 255 / 0.9)");
    tail.addColorStop(1, "transparent");
    context.globalAlpha = strength * Math.sin(at * Math.PI);
    context.strokeStyle = tail;
    context.lineWidth = 1.6;
    context.beginPath();
    context.moveTo(headX, headY);
    context.lineTo(headX + fall.length, headY - fall.length * 0.45);
    context.stroke();
  };
}
