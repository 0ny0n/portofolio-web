/**
 * Chrome and Edge can paint live page content into a WebGL texture. TypeScript
 * doesn't know these calls yet: https://github.com/WICG/html-in-canvas
 */
type PaintingCanvas = HTMLCanvasElement & {
  onpaint: (() => void) | null;
  requestPaint: () => void;
};
type PaintingContext = WebGL2RenderingContext & {
  texElementSubImage2D: (
    target: number,
    level: number,
    x: number,
    y: number,
    element: Element,
    area: {
      sx: number;
      sy: number;
      swidth: number;
      sheight: number;
      width: number;
      height: number;
    },
  ) => void;
};

/** The part of a section worth painting, in CSS pixels from its top left corner. */
export type Crop = { left: number; width: number; height: number };

/**
 * The first time a browser draws some logos and shadows takes long. Strips with
 * pauses in between turn one long freeze into short ones.
 */
const STRIP = 240;
const STRIP_PAUSE_MS = 40;
/** Room for shadows and glows around the column with the content. */
const MARGIN = 40;

export const canPaintSections = () =>
  "requestPaint" in HTMLCanvasElement.prototype &&
  "texElementSubImage2D" in WebGL2RenderingContext.prototype;

export function cropSection(section: HTMLElement): Crop {
  const { left, width } = (
    section.firstElementChild ?? section
  ).getBoundingClientRect();
  const from = Math.max(0, Math.floor(left - MARGIN));
  const to = Math.min(section.offsetWidth, Math.ceil(left + width + MARGIN));
  return { left: from, width: to - from, height: section.offsetHeight };
}

/** A still copy that shows the section after its entrance animations. */
function copySection(section: HTMLElement) {
  const copy = section.cloneNode(true) as HTMLElement;
  copy.removeAttribute("id");
  for (const node of copy.querySelectorAll<HTMLElement>("[style]")) {
    if (node.style.opacity) node.style.opacity = "1";
    if (node.style.transform) node.style.transform = "none";
  }
  // Two logos with the same ids inside would both use the colours of the first one.
  for (const icon of copy.querySelectorAll("svg")) {
    icon.innerHTML = icon.innerHTML.replace(
      /( id="|url\(#|href="#)/g,
      "$1copy-",
    );
  }
  // Browsers never paint other sites into a canvas, and a copy would load them twice.
  for (const embed of copy.querySelectorAll("iframe")) {
    const box = document.createElement("div");
    box.className = embed.className;
    box.style.height = `${embed.height}px`;
    // The two greys of the Spotify player.
    box.style.background = "linear-gradient(#1f1f1f 200px, #121212 200px)";
    embed.replaceWith(box);
  }

  const frame = document.createElement("div");
  frame.setAttribute("drawable", "");
  frame.inert = true;
  frame.style.cssText = `width:${section.offsetWidth}px;height:${section.offsetHeight}px;overflow:hidden`;
  frame.append(copy);
  return frame;
}

/** Resolves when the browser has painted the copy, or when the signal stops it. */
const nextPaint = (stage: PaintingCanvas, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    stage.onpaint = () => resolve();
    signal.addEventListener("abort", () => resolve(), { once: true });
    stage.requestPaint();
  });

/**
 * Paints a picture of one section into a texture, a strip per frame. Returns
 * false when the signal stopped it.
 */
export async function paintSection(
  canvas: HTMLCanvasElement,
  gl: WebGL2RenderingContext,
  section: HTMLElement,
  texture: WebGLTexture,
  crop: Crop,
  scale: number,
  signal: AbortSignal,
) {
  const stage = canvas as PaintingCanvas;
  const frame = copySection(section);
  const images = [...frame.querySelectorAll("img")];
  for (const image of images) image.loading = "eager";
  await Promise.allSettled(images.map((image) => image.decode()));
  if (signal.aborted) return false;

  const width = Math.round(crop.width * scale);
  const height = Math.round(crop.height * scale);
  const strip = Math.round(STRIP * scale);
  stage.setAttribute("content", "drawable");
  stage.replaceChildren(frame);
  try {
    // The first paint only lays the copy out. It can be read from the next one on.
    await nextPaint(stage, signal);
    for (let y = 0; y < height; y += strip) {
      if (y > 0) {
        await new Promise((resolve) => setTimeout(resolve, STRIP_PAUSE_MS));
      }
      if (signal.aborted) return false;
      await nextPaint(stage, signal);
      if (signal.aborted) return false;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      if (y === 0) {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          width,
          height,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          null,
        );
      }
      const rows = Math.min(strip, height - y);
      (gl as PaintingContext).texElementSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        y,
        frame,
        {
          sx: crop.left,
          sy: y / scale,
          swidth: crop.width,
          sheight: rows / scale,
          width,
          height: rows,
        },
      );
    }
    gl.generateMipmap(gl.TEXTURE_2D);
    const error = gl.getError();
    if (error) throw new Error(`WebGL error ${error}`);
    return true;
  } finally {
    stage.onpaint = null;
    stage.replaceChildren();
  }
}
