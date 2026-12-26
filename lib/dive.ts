import {
  COVERED_SECONDS,
  DIVE_SCENES,
  DIVE_SECONDS,
  diveFragment,
} from "@/lib/diveShader";
import { canPaintSections } from "@/lib/paintSections";
import { createSectionPictures, hasEntered } from "@/lib/sectionPictures";
import { createShaderLater, type Shader } from "@/lib/shader";

// Same reason as in the flood: a busy frame slows the dive down instead of skipping it.
const MAX_STEP_MS = 34;
const SETTLE_MS = 160;
/** Longest wait for entrance animations that outlast the dive. */
const MAX_HOLD_MS = 900;

type Role = "leaving" | "arriving";
type Turn = {
  /** Positions in the list of sections. */
  from: number;
  to: number;
  /** The page is out of sight, so it can jump to the next section. */
  onHidden: () => void;
  onEnd: () => void;
};

/**
 * Turns one section into another with a camera that goes through water. It works
 * on pictures of the sections. Every border between two sections has its own
 * scene, with one way down and another way up.
 */
export function createDive(
  canvas: HTMLCanvasElement,
  /** The parent of all sections. */
  page: HTMLElement,
  sections: HTMLElement[],
) {
  const gl = canPaintSections()
    ? canvas.getContext("webgl2", { antialias: false })
    : null;
  if (!gl) {
    return {
      isReady: () => false,
      isPlaying: () => false,
      play: () => {},
      dispose: () => {},
    };
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const touchFirst = window.matchMedia("(pointer: coarse)");
  const isWanted = () => !reducedMotion.matches && !touchFirst.matches;
  /** The puddle. It can be in view below the last section, but has no picture. */
  const beyond = page.nextElementSibling as HTMLElement | null;
  /** The name and the keyboard draw themselves, which a picture of the page misses. */
  const findLive = (index: number) => {
    const live = sections[index].querySelector("canvas");
    return live && getComputedStyle(live).visibility === "visible"
      ? live
      : null;
  };
  let frame = 0;
  let settleTimer = 0;
  let isDisposed = false;
  const shaders: Shader[] = [];
  /** The one that draws, with short names for what it needs most. */
  let uniform: Shader["uniform"] = () => null;
  let draw: (seconds: number) => void = () => {};
  /** Ends a dive that still plays, or one that waits for its section. */
  let finish: (() => void) | undefined;

  const createLiveTexture = () => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return texture;
  };
  const liveTextures = {
    leaving: createLiveTexture(),
    arriving: createLiveTexture(),
  };

  const show = (isShown: boolean) => {
    window.clearTimeout(settleTimer);
    canvas.style.visibility = isShown ? "visible" : "hidden";
    canvas.style.transition = "";
    canvas.style.opacity = "";
  };

  const resize = () => {
    const scale = Math.min(window.devicePixelRatio, 2);
    canvas.width = Math.round(document.documentElement.clientWidth * scale);
    canvas.height = Math.round(window.innerHeight * scale);
  };

  const library = createSectionPictures(canvas, gl, sections, (isShown) => {
    if (isShown) gl.clear(gl.COLOR_BUFFER_BIT);
    show(isShown);
  });

  const useShader = (shader: Shader) => {
    shader.use();
    uniform = shader.uniform;
    draw = (seconds) => {
      gl.uniform1f(uniform("time"), seconds);
      shader.draw();
    };
    gl.uniform2f(uniform("size"), canvas.width, canvas.height);
  };

  /** One after the other from the top of the page, so the first dive is ready first. */
  const prepareShaders = async () => {
    for (const index of DIVE_SCENES.keys()) {
      const shader = await createShaderLater(gl, diveFragment(index));
      if (isDisposed || !shader) return shader?.dispose();
      while (finish) await new Promise((resolve) => setTimeout(resolve, 200));
      if (isDisposed) return shader.dispose();
      // The first draw takes longest, so it should not be one that people see.
      useShader(shader);
      draw(0.3);
      gl.clear(gl.COLOR_BUFFER_BIT);
      shaders[index] = shader;
    }
  };

  const hidePage = (isHidden: boolean) => {
    page.style.opacity = isHidden ? "0" : "";
  };

  const hideBeyond = (isHidden: boolean) => {
    if (beyond) beyond.style.opacity = isHidden ? "0" : "";
  };

  const isBeyondInView = (index: number) =>
    index === sections.length - 1 &&
    sections[index].getBoundingClientRect().bottom < window.innerHeight - 1;

  /** Pictures show looping animations at their start, so the page has to match. */
  const loops = (index: number) =>
    sections[index]
      .getAnimations({ subtree: true })
      .filter((animation) => animation instanceof CSSAnimation);

  /** Tells the shader where a section sits on the screen right now. */
  const place = (role: Role, index: number) => {
    const { section, texture, crop, scale } = library.pictures[index];
    const { left, top } = section.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const height = window.innerHeight;
    gl.uniform4f(
      uniform(`${role}Box`),
      (left + crop.left) / width,
      top / height,
      crop.width / width,
      crop.height / height,
    );
    gl.uniform1f(uniform("density"), (scale * width) / canvas.width);
    const unit = role === "leaving" ? 0 : 1;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(uniform(role), unit);

    const live = findLive(index);
    if (!live) return;
    const box = live.getBoundingClientRect();
    gl.uniform4f(
      uniform(`${role}LiveBox`),
      box.left / width,
      box.top / height,
      box.width / width,
      box.height / height,
    );
    copyLive(role, live);
  };

  const copyLive = (role: Role, live: HTMLCanvasElement) => {
    const unit = role === "leaving" ? 2 : 3;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, liveTextures[role]);
    gl.uniform1i(uniform(`${role}Live`), unit);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, live);
  };

  const setScene = (index: number, isRising: boolean) => {
    const [inkA, inkB] = DIVE_SCENES[index];
    useShader(shaders[index]);
    gl.uniform1i(uniform("rising"), isRising ? 1 : 0);
    gl.uniform3f(uniform("inkA"), ...inkA);
    gl.uniform3f(uniform("inkB"), ...inkB);
    gl.uniform1f(uniform("seed"), Math.random() * 6);
    // The way from Home to About keeps the side it was designed for.
    const canFlip = index > 0 || isRising;
    gl.uniform1f(uniform("mirror"), canFlip && Math.random() < 0.5 ? -1 : 1);
    // The shaders are used again, so a canvas of the last dive has to go.
    gl.uniform4f(uniform("leavingLiveBox"), 0, 0, 0, 0);
    gl.uniform4f(uniform("arrivingLiveBox"), 0, 0, 0, 0);
  };

  /** A jump past other sections takes the scene right before its destination. */
  const findScene = (from: number, to: number) => (to < from ? to : to - 1);

  /** The old section has to fill the screen, because only sections have pictures. */
  const isReady = (from: number, to: number) => {
    if (!isWanted() || frame || gl.isContextLost()) return false;
    if (!shaders[findScene(from, to)]) return false;
    const { pictures } = library;
    if (!pictures[from].isUsable || !pictures[to].isUsable) return false;
    const { top, bottom } = sections[from].getBoundingClientRect();
    return top < 1 && (bottom > window.innerHeight - 1 || isBeyondInView(from));
  };

  function play({ from, to, onHidden, onEnd }: Turn) {
    finish?.();
    library.pause();
    const isRising = to < from;
    const covered = isRising ? COVERED_SECONDS.rising : COVERED_SECONDS.sinking;
    // The puddle would vanish with the jump, so that has to wait for the water.
    const jumpsAt = isBeyondInView(from) ? covered : 0;
    const moving = findLive(to);
    let hasArrived = false;
    let elapsed = 0;
    let last = 0;

    const arrive = () => {
      hasArrived = true;
      onHidden();
      place("arriving", to);
      hideBeyond(isBeyondInView(to));
      for (const loop of loops(to)) {
        loop.currentTime = 0;
        loop.pause();
      }
    };

    const reveal = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      finish = undefined;
      hidePage(false);
      hideBeyond(false);
      for (const loop of loops(to)) loop.play();
      canvas.style.transition = `opacity ${SETTLE_MS}ms ease-out`;
      canvas.style.opacity = "0";
      settleTimer = window.setTimeout(() => show(false), SETTLE_MS + 40);
      library.resume();
    };

    /** The page works again, but stays hidden until its entrance is over. */
    const end = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      finish = reveal;
      if (!hasArrived) arrive();
      onEnd();
      const restsAt = window.scrollY;
      const until = performance.now() + MAX_HOLD_MS;
      const hold = () => {
        if (finish !== reveal) return;
        const isOver =
          hasEntered(sections[to]) ||
          performance.now() > until ||
          Math.abs(window.scrollY - restsAt) > 1;
        if (isOver) reveal();
        else requestAnimationFrame(hold);
      };
      hold();
    };

    const render = () => {
      const now = performance.now();
      const isFirst = last === 0;
      elapsed += isFirst ? 0 : Math.min(now - last, MAX_STEP_MS) / 1000;
      last = now;
      if (isFirst) {
        setScene(findScene(from, to), isRising);
        place("leaving", from);
      }
      if (!hasArrived && elapsed >= jumpsAt) arrive();
      if (elapsed >= covered) hideBeyond(false);
      // The name keeps moving while it comes into view.
      if (moving) copyLive("arriving", moving);
      draw(Math.min(elapsed, DIVE_SECONDS));
      if (isFirst) {
        show(true);
        hidePage(true);
      }
      if (elapsed >= DIVE_SECONDS) end();
      else frame = requestAnimationFrame(render);
    };
    finish = () => {
      end();
      if (finish === reveal) reveal();
    };
    frame = requestAnimationFrame(render);
  }

  const handleResize = () => {
    finish?.();
    resize();
    library.expireAll();
  };
  window.addEventListener("resize", handleResize);
  resize();
  if (isWanted()) {
    prepareShaders();
    library.start();
  }

  const dispose = () => {
    isDisposed = true;
    window.removeEventListener("resize", handleResize);
    window.clearTimeout(settleTimer);
    cancelAnimationFrame(frame);
    frame = 0;
    finish = undefined;
    hidePage(false);
    hideBeyond(false);
    show(false);
    library.dispose();
    for (const texture of Object.values(liveTextures))
      gl.deleteTexture(texture);
    for (const shader of shaders) shader.dispose();
  };

  return { isReady, isPlaying: () => frame > 0, play, dispose };
}
