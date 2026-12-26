import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import {
  FIELD,
  KEYS,
  UNIT,
  stabilizerReach,
  type Ink,
  type Key,
} from "@/lib/keyboard/layout";

const INKS: Record<Ink, string> = {
  yellow: "#dca514",
  pink: "#d93a75",
  violet: "#6a49c4",
  teal: "#2da79c",
  orange: "#dd6a1c",
};
export const CAP_COLOR = "#17171a";

type Sketch = CanvasRenderingContext2D;

function draw(width: number, height: number, paint: (pen: Sketch) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d")!;
  paint(pen);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Lays a picture over an area around the middle of the board, in millimetres. */
const spread = (texture: CanvasTexture, width: number, depth: number) => {
  texture.repeat.set(1 / width, 1 / depth);
  texture.offset.set(0.5, 0.5);
  return texture;
};

/** The signs of the keycaps, drawn on a field of one by one with the middle at 0. */
const SIGNS: Record<string, (pen: Sketch) => void> = {
  left: (pen) => {
    line(pen, [0.17, 0], [-0.17, 0]);
    line(pen, [-0.06, -0.1], [-0.17, 0], [-0.06, 0.1]);
  },
  right: (pen) => {
    pen.scale(-1, 1);
    SIGNS.left(pen);
  },
  up: (pen) => {
    pen.rotate(Math.PI / 2);
    SIGNS.left(pen);
  },
  down: (pen) => {
    pen.rotate(-Math.PI / 2);
    SIGNS.left(pen);
  },
  enter: (pen) => {
    line(pen, [0.26, -0.12], [0.26, 0.05], [-0.2, 0.05]);
    line(pen, [-0.09, -0.05], [-0.2, 0.05], [-0.09, 0.15]);
  },
  tab: (pen) => {
    line(pen, [0.18, -0.1], [-0.16, -0.1]);
    line(pen, [-0.08, -0.17], [-0.16, -0.1], [-0.08, -0.03]);
    line(pen, [-0.2, -0.18], [-0.2, -0.02]);
    line(pen, [-0.18, 0.12], [0.16, 0.12]);
    line(pen, [0.08, 0.05], [0.16, 0.12], [0.08, 0.19]);
    line(pen, [0.2, 0.04], [0.2, 0.2]);
  },
  shift: (pen) => {
    pen.lineWidth = 0.045;
    line(
      pen,
      [0, -0.19],
      [0.2, 0.02],
      [0.09, 0.02],
      [0.09, 0.17],
      [-0.09, 0.17],
      [-0.09, 0.02],
      [-0.2, 0.02],
      [0, -0.19],
    );
  },
  lock: (pen) => {
    pen.beginPath();
    pen.arc(0, 0.04, 0.13, 0, Math.PI * 2);
    pen.moveTo(-0.075, -0.07);
    pen.arc(0, -0.08, 0.075, Math.PI, 0);
    pen.stroke();
    line(pen, [-0.045, 0.04], [0.045, 0.04]);
  },
  escape: (pen) => {
    // A ring with a gap that an arrow leaves through.
    pen.beginPath();
    pen.arc(0.02, 0.03, 0.17, -Math.PI * 0.5, Math.PI);
    pen.stroke();
    line(pen, [0.03, 0.04], [-0.17, -0.16]);
    line(pen, [-0.17, -0.03], [-0.17, -0.16], [-0.04, -0.16]);
  },
};

function line(pen: Sketch, ...points: [x: number, y: number][]) {
  pen.beginPath();
  for (const [x, y] of points) pen.lineTo(x, y);
  pen.stroke();
}

/** Legends sit in the top left corner of a cap, like on the real set. */
function paintLegend(pen: Sketch, { legend, ink, width, row }: Key) {
  const [first, second] = legend;
  if (!first) return;
  pen.fillStyle = pen.strokeStyle = INKS[ink];
  pen.lineCap = pen.lineJoin = "round";
  const sign = first.length > 2 && first.match(/^\[(\w+)\]$/)?.[1];
  // The top of a cap starts further in than its skirt.
  const left = 0.235;
  if (sign) {
    pen.lineWidth = 0.05;
    pen.translate(width > 1 ? left + 0.2 : 0.46, row === 0 ? 0.42 : 0.4);
    pen.scale(0.92, 0.92);
    SIGNS[sign](pen);
    return;
  }
  const write = (text: string, x: number, y: number, size: number) => {
    // Canvas text gets blurry below one pixel, so it is drawn large and scaled down.
    pen.save();
    pen.translate(x, y);
    pen.scale(size / 100, size / 100);
    pen.font = "700 100px Arial, Helvetica, sans-serif";
    // A thin outline rounds the corners of the letters.
    pen.lineWidth = 4;
    pen.fillText(text, 0, 0);
    pen.strokeText(text, 0, 0);
    pen.restore();
  };
  if (second) {
    write(first, left, 0.4, 0.23);
    write(second, left, 0.67, 0.23);
  } else if (first.length === 1) {
    write(first, left, 0.47, 0.32);
  } else {
    write(
      first,
      width > 1 ? left : 0.21,
      0.45,
      first.length > 4 ? 0.155 : 0.185,
    );
  }
}

/** Every cap reads its own spot from one picture that has the shape of the board. */
export const LEGEND_ROWS = 6;
export function paintLegends() {
  const scale = 176;
  return draw(FIELD.width * scale, LEGEND_ROWS * scale, (pen) => {
    pen.fillStyle = CAP_COLOR;
    pen.fillRect(0, 0, pen.canvas.width, pen.canvas.height);
    for (const key of KEYS) {
      pen.save();
      pen.scale(scale, scale);
      pen.translate(key.x, key.row);
      paintLegend(pen, key);
      pen.restore();
    }
  });
}

/** Moves the pen to the field of keys, with millimetres as its unit. */
function useMillimetres(pen: Sketch, width: number, depth: number) {
  pen.scale(pen.canvas.width / width, pen.canvas.height / depth);
  pen.translate(width / 2, depth / 2);
}

const eachKey = (paint: (x: number, z: number, key: Key) => void) => {
  for (const key of KEYS) {
    paint(
      (key.x + key.width / 2 - FIELD.width / 2) * UNIT,
      (key.z + 0.5 - FIELD.depth / 2) * UNIT,
      key,
    );
  }
};

/** The red FR4 plate with its lighter lines around every opening. */
export const paintPlate = (width: number, depth: number, slots: number[][]) =>
  spread(
    draw(2048, 820, (pen) => {
      useMillimetres(pen, width, depth);
      pen.fillStyle = "#6a130d";
      pen.fillRect(-width / 2, -depth / 2, width, depth);
      pen.strokeStyle = "#d8261c";
      pen.lineWidth = 0.7;
      pen.strokeRect(-width / 2 + 1, -depth / 2 + 1, width - 2, depth - 2);
      eachKey((x, z, key) => {
        pen.strokeRect(x - 7.6, z - 7.6, 15.2, 15.2);
        const reach = stabilizerReach(key);
        if (!reach) return;
        for (const side of [-reach, reach]) {
          pen.strokeRect(x + side - 4.1, z - 7.2, 8.2, 15.6);
        }
      });
      for (const [x, z, slotWidth, slotDepth] of slots) {
        pen.beginPath();
        pen.roundRect(
          x - slotWidth / 2 - 0.7,
          z - slotDepth / 2 - 0.7,
          slotWidth + 1.4,
          slotDepth + 1.4,
          1.4,
        );
        pen.stroke();
      }
      pen.fillStyle = "#e23a2e";
      pen.font = "4px Arial, sans-serif";
      pen.textAlign = "center";
      pen.fillText("Rainy 75 Designed by WOB", 0, -37.4);
    }),
    width,
    depth,
  );

/** The top of the PCB: a black pad with holes and the lights below the switches. */
export const paintBoard = (width: number, depth: number) =>
  spread(
    draw(2048, 820, (pen) => {
      useMillimetres(pen, width, depth);
      pen.fillStyle = "#141418";
      pen.fillRect(-width / 2, -depth / 2, width, depth);
      const hole = (x: number, z: number, radius: number, color: string) => {
        pen.fillStyle = color;
        pen.beginPath();
        pen.arc(x, z, radius, 0, Math.PI * 2);
        pen.fill();
      };
      eachKey((x, z) => {
        hole(x, z, 2.1, "#000000");
        hole(x - 5.08, z, 0.9, "#000000");
        hole(x + 5.08, z, 0.9, "#000000");
        hole(x - 3.8, z - 2.5, 1.5, "#0a0a0c");
        hole(x + 2.5, z - 5, 1.5, "#0a0a0c");
        pen.fillStyle = "#e9e6da";
        pen.fillRect(x - 1.7, z + 3.6, 3.4, 2.6);
        hole(x, z + 4.9, 0.8, "#f6d977");
      });
    }),
    width,
    depth,
  );

/** Strips of masking tape. The sockets below push through as soft bumps. */
export const paintTape = (width: number, depth: number) =>
  spread(
    draw(2048, 820, (pen) => {
      useMillimetres(pen, width, depth);
      const strips = 5;
      const step = depth / strips;
      for (let strip = 0; strip < strips; strip += 1) {
        const top = -depth / 2 + strip * step;
        pen.fillStyle = strip % 2 ? "#dcc695" : "#e3cf9f";
        pen.fillRect(-width / 2, top, width, step + 2);
        pen.fillStyle = "rgb(120 92 40 / 0.35)";
        pen.fillRect(-width / 2, top + step - 0.5, width, 0.6);
      }
      eachKey((x, z) => {
        const bump = pen.createLinearGradient(x, z - 7, x, z + 1);
        bump.addColorStop(0, "rgb(255 248 220 / 0.55)");
        bump.addColorStop(0.55, "rgb(255 248 220 / 0)");
        bump.addColorStop(1, "rgb(110 82 30 / 0.4)");
        pen.fillStyle = bump;
        pen.beginPath();
        pen.roundRect(x - 6, z - 6.6, 11, 6.6, 2.4);
        pen.fill();
      });
      // The fine creases of paper tape.
      for (let crease = 0; crease < 1600; crease += 1) {
        const x = (Math.random() - 0.5) * width;
        const z = (Math.random() - 0.5) * depth;
        pen.fillStyle = `rgb(255 250 225 / ${Math.random() * 0.22})`;
        pen.fillRect(x, z, 0.25, 1 + Math.random() * 4);
      }
    }),
    width,
    depth,
  );

/** The open cells of foam. One tile covers 40 millimetres. */
export function paintFoam(cells: number, light: string) {
  const texture = draw(256, 256, (pen) => {
    pen.fillStyle = "#1a1a1d";
    pen.fillRect(0, 0, 256, 256);
    for (let cell = 0; cell < cells; cell += 1) {
      const isHole = Math.random() < 0.55;
      pen.fillStyle = isHole ? "#0b0b0d" : light;
      pen.globalAlpha = 0.35 + Math.random() * 0.5;
      pen.beginPath();
      pen.arc(
        Math.random() * 256,
        Math.random() * 256,
        0.6 + Math.random() * (24000 / cells) ** 0.5,
        0,
        Math.PI * 2,
      );
      pen.fill();
    }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(1 / 40, 1 / 40);
  return texture;
}

/** The mirror plate below: pink and violet on one side, teal on the other. */
export const paintMirror = (width: number, depth: number) =>
  spread(
    draw(512, 128, (pen) => {
      const colors = pen.createLinearGradient(512, 20, 0, 108);
      colors.addColorStop(0, "#d99bf2");
      colors.addColorStop(0.28, "#a888ee");
      colors.addColorStop(0.55, "#7093d6");
      colors.addColorStop(0.75, "#4d97c8");
      colors.addColorStop(1, "#357fa3");
      pen.fillStyle = colors;
      pen.fillRect(0, 0, 512, 128);
    }),
    width,
    depth,
  );

function cloud(pen: Sketch) {
  pen.beginPath();
  pen.arc(-0.2, 0.02, 0.17, Math.PI * 0.55, Math.PI * 1.5);
  pen.arc(-0.02, -0.12, 0.2, Math.PI * 1.1, Math.PI * 1.85);
  pen.arc(0.2, 0.01, 0.15, Math.PI * 1.4, Math.PI * 0.5);
  pen.lineTo(-0.22, 0.17);
}

/** Lines cut into metal: a dark one with a bright edge below it. */
const engrave = (pen: Sketch, width: number, paint: () => void) => {
  pen.lineCap = pen.lineJoin = "round";
  pen.lineWidth = width;
  for (const [shift, color] of [
    [width * 0.55, "rgb(255 255 255 / 0.75)"],
    [0, "#6d80ad"],
  ] as const) {
    pen.save();
    pen.translate(0, shift);
    pen.strokeStyle = color;
    paint();
    pen.restore();
  }
};

/** The small cloud next to the arrow keys. */
export const paintBadge = () =>
  draw(256, 256, (pen) => {
    pen.scale(256, 256);
    pen.translate(0.5, 0.42);
    engrave(pen, 0.026, () => {
      cloud(pen);
      pen.stroke();
      for (const x of [-0.14, 0, 0.14])
        line(pen, [x + 0.02, 0.27], [x - 0.015, 0.36]);
    });
  });

/** The large rain cloud on the back. It crosses the edge of the mirror. */
export const paintRainCloud = () =>
  draw(512, 512, (pen) => {
    pen.scale(512, 512);
    pen.translate(0.44, 0.36);
    engrave(pen, 0.024, () => {
      pen.save();
      pen.translate(0.2, 0.03);
      pen.scale(0.72, 0.72);
      cloud(pen);
      pen.stroke();
      pen.restore();
      cloud(pen);
      pen.stroke();
      for (let row = 0; row < 4; row += 1) {
        for (let column = 0; column < 4; column += 1) {
          const x = -0.27 + column * 0.125 - row * 0.035;
          const y = 0.28 + row * 0.075;
          line(pen, [x + 0.03, y - 0.012], [x - 0.03, y + 0.012]);
        }
      }
    });
  });
