const RELAX_PASSES = 90;
const OVERSHOOT = 1.86;

export type Letters = {
  width: number;
  height: number;
  /** Two floats per pixel: the squared height of the swollen letter, and its coverage. */
  data: Float32Array;
};

/**
 * Swells flat letters the way water bulges inside an outline: it solves for a
 * stretched skin that is pinned to the letter edges and pushed up evenly.
 */
export function swellLetters(image: ImageData): Letters {
  const { width, height, data: pixels } = image;
  const skin = new Float32Array(width * height);
  const inside: number[] = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (pixels[i * 4 + 3] > 127) inside.push(i);
    }
  }
  for (let pass = 0; pass < RELAX_PASSES; pass++) {
    for (const i of inside) {
      const around = skin[i - 1] + skin[i + 1] + skin[i - width] + skin[i + width];
      skin[i] += OVERSHOOT * ((around + 1) / 4 - skin[i]);
    }
  }
  const data = new Float32Array(width * height * 2);
  for (let i = 0; i < skin.length; i++) {
    data[i * 2] = skin[i] * 2;
    data[i * 2 + 1] = pixels[i * 4 + 3] / 255;
  }
  return { width, height, data };
}
