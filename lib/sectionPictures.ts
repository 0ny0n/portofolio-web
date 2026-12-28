import { cropSection, paintSection, type Crop } from "@/lib/paintSections";

/** Pictures of all sections together stay below this. Sharp screens get softer ones. */
const BUDGET_BYTES = 130e6;
/** Four bytes per pixel, and a third more for the smaller copies GPUs blur with. */
const BYTES_PER_PIXEL = 4 * (4 / 3);
const PAUSE_MS = 180;
const REST_MS = 400;
/** Longer, because small changes come in a row, like the names of keys. */
const SMALL_REST_MS = 1500;
/** Changes inside of these are too small to hold up a dive. */
const SMALL_CHANGES = "[data-small-changes]";

type Picture = {
  section: HTMLElement;
  texture: WebGLTexture;
  crop: Crop;
  scale: number;
  /** Whether it still shows exactly what the section shows. */
  isFresh: boolean;
  /** Whether it is close enough for a dive. */
  isUsable: boolean;
};

/** Whether everything in view has finished fading in. */
export function hasEntered(section: HTMLElement) {
  return [...section.querySelectorAll("canvas, .rise, [style*='opacity']")].every(
    (node) => {
      const { top, bottom } = node.getBoundingClientRect();
      const isInView = bottom > 0 && top < window.innerHeight;
      return !isInView || getComputedStyle(node).opacity === "1";
    },
  );
}

/**
 * Keeps a picture of every section, painted one by one while nothing else moves.
 * The closest sections go first, and one that changes is painted again.
 */
export function createSectionPictures(
  canvas: HTMLCanvasElement,
  gl: WebGL2RenderingContext,
  sections: HTMLElement[],
  /** Shows the canvas while it paints, which browsers need. */
  showStage: (isShown: boolean) => void,
) {
  let timer = 0;
  let painting: { section: HTMLElement; run: AbortController } | undefined;
  let isPaused = false;

  const createTexture = () => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    return texture;
  };
  const pictures = sections.map<Picture>((section) => ({
    section,
    texture: createTexture(),
    crop: { left: 0, width: 0, height: 0 },
    scale: 1,
    isFresh: false,
    isUsable: false,
  }));

  const findScale = () => {
    const pixels = sections
      .map(cropSection)
      .reduce((sum, { width, height }) => sum + width * height, 0);
    const fitting = Math.sqrt(BUDGET_BYTES / BYTES_PER_PIXEL / pixels);
    return Math.min(window.devicePixelRatio, 2, fitting);
  };

  const distance = ({ section }: Picture) => {
    const { top, bottom } = section.getBoundingClientRect();
    return Math.max(
      top - window.innerHeight / 2,
      window.innerHeight / 2 - bottom,
    );
  };

  const paintLater = (delay: number) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(paintNext, delay);
  };

  async function paintNext() {
    if (isPaused || painting) return;
    const [picture] = pictures
      .filter(({ isFresh }) => !isFresh)
      .sort((a, b) => distance(a) - distance(b));
    if (!picture) return;
    // Entrances would stutter, and a picture of a hidden tab stays empty.
    if (document.hidden || !sections.every(hasEntered)) return paintLater(200);

    const run = new AbortController();
    const { section } = picture;
    painting = { section, run };
    // A dive can still use the old picture while the new one is on its way.
    const next = {
      texture: createTexture(),
      crop: cropSection(section),
      scale: findScale(),
    };
    let spare = next.texture;
    showStage(true);
    try {
      const isPainted = await paintSection(
        canvas,
        gl,
        section,
        next.texture,
        next.crop,
        next.scale,
        run.signal,
      );
      if (isPainted) {
        spare = picture.texture;
        Object.assign(picture, next, { isFresh: true, isUsable: true });
      }
    } catch (error) {
      console.warn("The dives are off, the flood takes over:", error);
      for (const each of pictures) each.isFresh = each.isUsable = false;
      isPaused = true;
    }
    gl.deleteTexture(spare);
    painting = undefined;
    if (isPaused) return;
    showStage(false);
    paintLater(PAUSE_MS);
  }

  const expire = (
    isStale: (section: HTMLElement) => boolean,
    isSmall = false,
  ) => {
    for (const picture of pictures) {
      if (!isStale(picture.section)) continue;
      picture.isFresh = false;
      if (!isSmall) picture.isUsable = false;
    }
    if (painting && isStale(painting.section)) painting.run.abort();
    paintLater(isSmall ? SMALL_REST_MS : REST_MS);
  };

  const isSmallChange = ({ target }: MutationRecord) => {
    const element = target instanceof Element ? target : target.parentElement;
    return !!element?.closest(SMALL_CHANGES);
  };

  const changes = new MutationObserver((records) =>
    expire(
      (section) => records.some(({ target }) => section.contains(target)),
      records.every(isSmallChange),
    ),
  );
  // A new accent colour changes every section a little.
  const colours = new MutationObserver(() => expire(() => true, true));
  colours.observe(document.documentElement, { attributeFilter: ["data-ink"] });
  const handleInput = ({ target }: Event) =>
    expire((section) => target instanceof Node && section.contains(target));
  for (const section of sections) {
    changes.observe(section, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    section.addEventListener("input", handleInput);
  }

  return {
    pictures,
    start: () => paintLater(PAUSE_MS),
    /** Stops painting while something else needs the canvas. */
    pause: () => {
      isPaused = true;
      painting?.run.abort();
    },
    resume: () => {
      isPaused = false;
      paintLater(REST_MS);
    },
    /** Call after the layout changed. */
    expireAll: () => expire(() => true),
    dispose: () => {
      isPaused = true;
      painting?.run.abort();
      window.clearTimeout(timer);
      changes.disconnect();
      colours.disconnect();
      for (const { section, texture } of pictures) {
        section.removeEventListener("input", handleInput);
        gl.deleteTexture(texture);
      }
    },
  };
}
