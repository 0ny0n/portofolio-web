import {
  BackSide,
  Box3,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PMREMGenerator,
  Raycaster,
  Scene,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from "three";
import {
  KEYS,
  UNIT,
  keyCenter,
  type Key,
  type SwitchKind,
} from "@/lib/keyboard/layout";
import { TRAVEL, createBoard, type LayerId } from "@/lib/keyboard/parts";
import { Spring } from "@/lib/keyboard/spring";

export type PartId =
  | "keycaps"
  | "y2"
  | "silent"
  | "stabilizers"
  | "plate"
  | "foam"
  | "board"
  | "case";
export type View = {
  part: PartId | null;
  isOpen: boolean;
  isFlipped: boolean;
  /** In its own window, where every key press belongs to the keyboard. */
  isTyping: boolean;
};
export type Hover = { key: Key } | { part: PartId } | null;

type Pose = {
  yaw: number;
  pitch: number;
  /** How far the layers move away from the plate, in millimetres. */
  lifts?: Partial<Record<LayerId, number>>;
  /** Layers that make room for what is behind them. */
  hidden?: LayerId[];
  model?: SwitchKind;
};

const TOP: LayerId[] = ["keycaps", "topCase"];
const POSES: Record<"closed" | "typing" | "back" | "open" | PartId, Pose> = {
  closed: { yaw: -0.3, pitch: 0.86 },
  typing: { yaw: 0, pitch: 1.02 },
  back: { yaw: Math.PI - 0.3, pitch: -0.9 },
  open: {
    yaw: -0.62,
    pitch: 0.4,
    lifts: {
      keycaps: 104,
      topCase: 70,
      y2: 40,
      silent: 40,
      stabilizers: 20,
      plateFoam: -20,
      board: -42,
      bottomFoam: -64,
      bottomCase: -86,
    },
  },
  keycaps: { yaw: -0.4, pitch: 0.62, lifts: { keycaps: 38 } },
  y2: {
    yaw: -0.35,
    pitch: 0.62,
    lifts: { y2: 16 },
    hidden: TOP,
    model: "y2",
  },
  silent: {
    yaw: -0.35,
    pitch: 0.62,
    lifts: { silent: 16 },
    hidden: TOP,
    model: "silent",
  },
  stabilizers: {
    yaw: -0.35,
    pitch: 0.68,
    lifts: { stabilizers: 34 },
    hidden: TOP,
  },
  plate: {
    yaw: -0.35,
    pitch: 0.75,
    lifts: { plateFoam: -24, board: -46, bottomFoam: -68, bottomCase: -92 },
    hidden: [...TOP, "y2", "silent", "stabilizers"],
  },
  foam: {
    yaw: -0.45,
    pitch: 0.55,
    lifts: { plateFoam: 18, board: -14, bottomFoam: -46, bottomCase: -80 },
    hidden: [...TOP, "y2", "silent", "stabilizers", "plate"],
  },
  board: {
    yaw: Math.PI - 0.35,
    pitch: -0.85,
    hidden: [
      ...TOP,
      "y2",
      "silent",
      "stabilizers",
      "plate",
      "plateFoam",
      "bottomFoam",
      "bottomCase",
    ],
  },
  case: {
    yaw: -0.4,
    pitch: 0.66,
    lifts: { topCase: 54, keycaps: 54, bottomCase: -20 },
    hidden: [
      "keycaps",
      "y2",
      "silent",
      "stabilizers",
      "plate",
      "plateFoam",
      "board",
      "bottomFoam",
    ],
  },
};

/** Which part a layer belongs to when somebody points at it. */
const PART_OF: Record<LayerId, PartId> = {
  keycaps: "keycaps",
  topCase: "case",
  y2: "y2",
  silent: "silent",
  stabilizers: "stabilizers",
  plate: "plate",
  plateFoam: "foam",
  board: "board",
  bottomFoam: "foam",
  bottomCase: "case",
};
/** What shows through the gaps between the keycaps. */
const UNDER_CAPS: LayerId[] = ["y2", "silent", "stabilizers", "plate"];
const FIELD_OF_VIEW = 18;
/** The share of the picture that the board may fill. */
const FILL = 0.94;
const SMALL_SCREEN_FILL = 0.98;
/** Where the opened switch floats, and the space that it takes. */
const MODEL = { height: 78, scale: 3.3, tilt: -1.25, span: [130, 30, 30] };
/** Daylight that reaches the switches while the keycaps are on. */
const COVERED = 0.3;
/** The light plate needs more shade, or it shines through the gaps. */
const COVERED_PLATE = 0.06;
const HOVER_LIFT = 9;
const TAP_MS = 110;
/** Moving further than this turns the board instead of pressing a key. */
const DRAG_START = 6;
/** Fingers slide a little while they type. */
const TYPING_DRAG_START = 16;

/** Soft lights around the board, which the metal and the plastic reflect. */
function createStudio(renderer: WebGLRenderer) {
  const studio = new Scene();
  const lamp = (
    color: string,
    strength: number,
    size: [number, number, number],
    place: [number, number, number],
  ) => {
    const material = new MeshBasicMaterial({
      color: new Color(color).multiplyScalar(strength),
    });
    const mesh = new Mesh(new BoxGeometry(...size), material);
    mesh.position.set(...place);
    studio.add(mesh);
  };
  studio.add(
    new Mesh(
      new BoxGeometry(20, 20, 20),
      new MeshBasicMaterial({ color: "#4b4f5e", side: BackSide }),
    ),
  );
  lamp("#ffffff", 7, [9, 0.2, 5], [0, 8, 2]);
  lamp("#eef1ff", 4, [0.2, 5, 9], [-9, 2, 2]);
  lamp("#d9d0ff", 3, [0.2, 6, 7], [9, 1, -1]);
  lamp("#ffffff", 3.5, [10, 5, 0.2], [0, 1, 9.5]);
  lamp("#e6ecff", 3, [10, 0.2, 6], [0, -8, 3]);
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(studio, 0.03);
  generator.dispose();
  studio.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.geometry.dispose();
    node.material.dispose();
  });
  return texture;
}

const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Draws the keyboard only while something moves, so it costs nothing at rest. */
export async function createKeyboardScene(
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
  on: {
    hover: (hover: Hover) => void;
    select: (part: PartId) => void;
    /** Somebody clicked the keyboard on the page. */
    open: () => void;
    press: (key: Key, isDown: boolean) => void;
    /** Somebody clicked or tapped a key in the window, without a drag. */
    tap: (key: Key) => void;
  },
) {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    // The dive copies the picture between two frames.
    preserveDrawingBuffer: true,
  });
  renderer.toneMapping = NeutralToneMapping;
  // Reading the shader logs blocks the page until everything is compiled.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  const scene = new Scene();
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 100, 3000);
  await nextTask();
  scene.environment = createStudio(renderer);
  await nextTask();
  const lamp = new DirectionalLight("#ffffff", 2.2);
  lamp.position.set(-260, 620, 420);
  lamp.castShadow = true;
  lamp.shadow.mapSize.setScalar(2048);
  lamp.shadow.radius = 5;
  lamp.shadow.normalBias = 0.6;
  lamp.shadow.intensity = 0.85;
  Object.assign(lamp.shadow.camera, {
    left: -230,
    right: 230,
    top: 230,
    bottom: -230,
    near: 300,
    far: 1300,
  });
  scene.add(lamp);
  renderer.shadowMap.enabled = true;

  const board = await createBoard(nextTask);
  const { root, layers, caps, plate, switches, models } = board;
  const layerIds = Object.keys(layers) as LayerId[];
  const pivot = new Group();
  const turntable = new Group();
  turntable.add(root);
  pivot.add(turntable);
  scene.add(pivot);
  for (const model of Object.values(models)) {
    model.scale.setScalar(MODEL.scale);
    model.position.y = MODEL.height;
    model.rotation.z = MODEL.tilt;
    root.add(model);
  }

  /** Every layer fades on its own, so it needs its own copies of the materials. */
  const materials = new Map<Object3D, Material[]>();
  for (const group of [...Object.values(layers), ...Object.values(models)]) {
    const copies = new Map<Material, Material>();
    group.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      const source = node.material as Material;
      const copy = copies.get(source) ?? source.clone();
      copy.userData.opacity = source.opacity;
      node.castShadow = node.receiveShadow = !source.transparent;
      if (source.transparent) node.renderOrder = 1;
      copy.transparent = true;
      copies.set(source, copy);
      node.material = copy;
    });
    materials.set(group, [...copies.values()]);
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const yaw = new Spring(POSES.closed.yaw, 7);
  const pitch = new Spring(POSES.closed.pitch, 7);
  const center = { x: new Spring(0, 7), y: new Spring(0, 7) };
  const distance = new Spring(1200, 7);
  const lifts = new Map(layerIds.map((id) => [id, new Spring(0, 8)]));
  const fades = new Map<Object3D, Spring>([
    ...layerIds.map((id) => [layers[id], new Spring(1, 11)] as const),
    ...Object.values(models).map((model) => [model, new Spring(0, 9)] as const),
  ]);
  const raises = KEYS.map(() => new Spring(0, 16));
  const presses = KEYS.map(() => new Spring(0, 42));
  const springs = [
    yaw,
    pitch,
    center.x,
    center.y,
    distance,
    ...lifts.values(),
    ...fades.values(),
    ...raises,
    ...presses,
  ];

  let view: View = {
    part: null,
    isOpen: false,
    isFlipped: false,
    isTyping: false,
  };
  let frame = 0;
  let last = 0;
  let slowFrames = 0;
  let ratio = Math.min(window.devicePixelRatio, 2);
  let isReady = false;

  /** Where the switch of a key sits in the list of its kind. */
  const spots = new Map<string, number>();
  for (const kind of ["y2", "silent"] as const) {
    KEYS.filter(({ switchKind }) => switchKind === kind).forEach(
      ({ code }, index) => spots.set(code, index),
    );
  }
  const matrix = new Matrix4();
  const shade = new Color();
  const plateColor = (plate.material as MeshStandardMaterial).color;
  const restingCaps = caps.map(({ position }) => position.y);

  const place = () => {
    pivot.rotation.x = pitch.value;
    turntable.rotation.y = yaw.value;
    for (const [id, lift] of lifts) layers[id].position.y = lift.value;
    for (const [group, fade] of fades) {
      group.visible = fade.value > 0.01;
      for (const material of materials.get(group)!) {
        material.opacity = material.userData.opacity * fade.value;
        material.depthWrite =
          fade.value > 0.5 && material.userData.opacity === 1;
      }
    }
    for (const model of Object.values(models)) {
      const open = fades.get(model)!.value;
      for (const piece of model.children) {
        piece.position.y =
          (piece.userData.rest ??= piece.position.y) +
          piece.userData.lift * open;
      }
    }
    const isBare =
      1 -
      fades.get(layers.keycaps)!.value *
        (1 - Math.min(1, lifts.get("keycaps")!.value / 25));
    plateColor.setScalar(COVERED_PLATE + (1 - COVERED_PLATE) * isBare);
    KEYS.forEach((entry, index) => {
      const press = presses[index].value * TRAVEL;
      caps[index].position.y = restingCaps[index] + raises[index].value - press;
      const { stems, housings } = switches[entry.switchKind];
      const { x, z } = keyCenter(entry);
      const spot = spots.get(entry.code)!;
      stems.setMatrixAt(spot, matrix.makeTranslation(x, -press, z));
      const light = Math.max(isBare, raises[index].value / HOVER_LIFT);
      shade.setScalar(COVERED + (1 - COVERED) * light);
      for (const mesh of [stems, ...housings]) mesh.setColorAt(spot, shade);
    });
    for (const { stems, housings } of Object.values(switches)) {
      stems.instanceMatrix.needsUpdate = true;
      for (const mesh of [stems, ...housings]) {
        mesh.instanceColor!.needsUpdate = true;
      }
    }
    camera.position.set(center.x.value, center.y.value, distance.value);
  };

  const sizesOf = new Map(
    layerIds.map((id) => [id, new Box3().setFromObject(layers[id])]),
  );
  const [across, high, deep] = MODEL.span;
  const modelSize = new Box3(
    new Vector3(-across, MODEL.height - high, -deep),
    new Vector3(across, MODEL.height + high, deep),
  );

  /** Aims the camera so that everything on show just fits into the picture. */
  const frameBoard = (pose: Pose, at: { yaw: number; pitch: number }) => {
    const turn = new Matrix4()
      .makeRotationX(at.pitch)
      .multiply(new Matrix4().makeRotationY(at.yaw));
    const boxes = layerIds
      .filter((id) => !pose.hidden?.includes(id))
      .map((id) => ({ size: sizesOf.get(id)!, lift: pose.lifts?.[id] ?? 0 }));
    if (pose.model) boxes.push({ size: modelSize, lift: 0 });
    const corners = boxes.flatMap(({ size: { min, max }, lift }) =>
      [min.x, max.x].flatMap((x) =>
        [min.y, max.y].flatMap((y) =>
          [min.z, max.z].map((z) =>
            new Vector3(x, y + lift, z).applyMatrix4(turn),
          ),
        ),
      ),
    );
    const fill = canvas.clientWidth < 640 ? SMALL_SCREEN_FILL : FILL;
    const up = Math.tan((FIELD_OF_VIEW * Math.PI) / 360) * fill;
    /** The closest camera that keeps all corners between two sloping planes. */
    const fit = (axis: "x" | "y", slope: number) => {
      const plus = Math.max(...corners.map((p) => p[axis] + slope * p.z));
      const minus = Math.max(...corners.map((p) => slope * p.z - p[axis]));
      return {
        distance: (plus + minus) / (2 * slope),
        center: (plus - minus) / 2,
      };
    };
    const x = fit("x", up * camera.aspect);
    const y = fit("y", up);
    return {
      x: x.center,
      y: y.center,
      distance: Math.max(x.distance, y.distance),
    };
  };
  const findPose = () => {
    const { part, isOpen, isFlipped, isTyping } = view;
    if (part) return POSES[part];
    if (isOpen) return POSES.open;
    if (isFlipped) return POSES.back;
    return isTyping ? POSES.typing : POSES.closed;
  };
  /** Turning the board by hand never brings it closer, only further away. */
  const aim = () => {
    const pose = findPose();
    const { distance: closest } = frameBoard(pose, pose);
    const now = frameBoard(pose, { yaw: yaw.target, pitch: pitch.target });
    center.x.target = now.x;
    center.y.target = now.y;
    distance.target = Math.max(closest, now.distance);
  };

  const draw = () => {
    place();
    renderer.render(scene, camera);
  };

  const tick = (now: number) => {
    const passed = last ? now - last : 16;
    last = now;
    const seconds = Math.min(passed, 40) / 1000;
    const isMoving = springs
      .map((spring) => {
        if (reducedMotion.matches) spring.jump();
        return spring.step(seconds);
      })
      .some(Boolean);
    draw();
    // A weak graphics chip gets fewer pixels instead of a slideshow.
    slowFrames = passed > 26 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    if (slowFrames > 14 && ratio > 1) {
      slowFrames = 0;
      ratio = Math.max(1, ratio * 0.75);
      resize();
    }
    if (isMoving) {
      frame = requestAnimationFrame(tick);
    } else {
      frame = 0;
      last = 0;
    }
  };
  const wake = () => {
    if (isReady && !frame) frame = requestAnimationFrame(tick);
  };

  function resize() {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    aim();
    // On the way into the window, the camera glides instead.
    if (!frame) {
      for (const spring of [center.x, center.y, distance]) spring.jump();
    }
    if (isReady) draw();
  }

  const setView = (next: View) => {
    view = next;
    letGoAll();
    const pose = findPose();
    // The shortest way around, however often the board was turned.
    const turns = Math.round((yaw.value - pose.yaw) / (Math.PI * 2));
    yaw.target = pose.yaw + turns * Math.PI * 2;
    pitch.target = pose.pitch;
    aim();
    for (const [id, lift] of lifts) {
      const isHidden = !!pose.hidden?.includes(id);
      lift.target = pose.lifts?.[id] ?? (isHidden && TOP.includes(id) ? 46 : 0);
      fades.get(layers[id])!.target = isHidden ? 0 : 1;
    }
    for (const kind of ["y2", "silent"] as const) {
      fades.get(models[kind])!.target = pose.model === kind ? 1 : 0;
    }
    point(null);
    wake();
  };

  /* Pointing, pressing and turning */

  const raycaster = new Raycaster();
  const pointer = new Vector2();
  let hovered = -1;
  let hoverFrame = 0;
  /** Everything that touches the canvas, with the key below it. */
  const pointers = new Map<
    number,
    { x: number; y: number; index: number; isTurning: boolean }
  >();
  /** Keys that are down. A timer means that the key is already let go. */
  const held = new Map<number, { since: number; timer: number }>();

  const canType = () => !view.part && !view.isOpen;

  function point(hover: Hover) {
    const index = hover && "key" in hover ? KEYS.indexOf(hover.key) : -1;
    if (index !== hovered) {
      if (hovered >= 0) raises[hovered].target = 0;
      if (index >= 0) raises[index].target = HOVER_LIFT;
      hovered = index;
      wake();
    }
    canvas.style.cursor = hover ? "pointer" : "grab";
    on.hover(hover);
  }

  /** The gaps between the keys are easy to hit with a finger. */
  const findNearest = (point: Vector3) => {
    const at = layers.keycaps.worldToLocal(point.clone());
    const gapTo = (entry: Key) => {
      const { x, z } = keyCenter(entry);
      const side = Math.abs(at.x - x) - (entry.width * UNIT) / 2;
      return Math.max(side, Math.abs(at.z - z) - UNIT / 2);
    };
    return KEYS.reduce((best, entry) =>
      gapTo(entry) < gapTo(best) ? entry : best,
    );
  };

  const cast = (event: PointerEvent) => {
    const { left, top, width, height } = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - left) / width) * 2 - 1,
      1 - ((event.clientY - top) / height) * 2,
    );
    raycaster.setFromCamera(pointer, camera);
    const visible = layerIds
      .filter((id) => fades.get(layers[id])!.target === 1)
      .map((id) => layers[id]);
    return raycaster.intersectObjects(visible).at(0);
  };

  const find = (event: PointerEvent): Hover => {
    const hit = cast(event);
    if (!hit) return null;
    const id = layerIds.find((name) => layers[name] === hit.object.parent)!;
    if (canType()) {
      const cap = caps.findIndex((each) => each === hit.object);
      if (cap >= 0) return { key: KEYS[cap] };
      return UNDER_CAPS.includes(id) ? { key: findNearest(hit.point) } : null;
    }
    return PART_OF[id] === view.part ? null : { part: PART_OF[id] };
  };

  const moveKey = (index: number, isDown: boolean) => {
    presses[index].target = isDown ? 1 : 0;
    wake();
  };

  /** Presses a key and lets it go again, without a sound. */
  const tap = (index: number, delay = 0) => {
    window.setTimeout(() => {
      moveKey(index, true);
      window.setTimeout(() => {
        if (!held.has(index)) moveKey(index, false);
      }, TAP_MS);
    }, delay);
  };

  const raise = (index: number) => {
    const state = held.get(index);
    if (!state) return;
    window.clearTimeout(state.timer);
    held.delete(index);
    moveKey(index, false);
    on.press(KEYS[index], false);
  };

  /** Even a very short press moves the key all the way down first. */
  const letGo = (index: number) => {
    const state = held.get(index);
    if (!state || state.timer) return;
    const rest = TAP_MS - (performance.now() - state.since);
    if (rest > 0) state.timer = window.setTimeout(raise, rest, index);
    else raise(index);
  };

  function letGoAll() {
    for (const index of held.keys()) letGo(index);
  }

  const hold = (index: number) => {
    const before = held.get(index);
    if (before && !before.timer) return;
    raise(index);
    held.set(index, { since: performance.now(), timer: 0 });
    moveKey(index, true);
    on.press(KEYS[index], true);
  };

  const handleDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    const hit = find(event);
    const index = hit && "key" in hit ? KEYS.indexOf(hit.key) : -1;
    pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      index,
      isTurning: false,
    });
    // On the page, a finger may be about to scroll.
    const isPress = view.isTyping || event.pointerType === "mouse";
    if (index >= 0 && isPress) hold(index);
  };

  const handleMove = (event: PointerEvent) => {
    const drag = pointers.get(event.pointerId);
    if (drag) {
      const x = event.clientX - drag.x;
      const y = event.clientY - drag.y;
      if (!drag.isTurning) {
        const start = view.isTyping ? TYPING_DRAG_START : DRAG_START;
        if (Math.hypot(x, y) < start || pointers.size > 1) return;
        drag.isTurning = true;
        canvas.setPointerCapture(event.pointerId);
        letGo(drag.index);
        point(null);
      }
      canvas.style.cursor = "grabbing";
      yaw.target += x * 0.008;
      pitch.target = Math.max(-1.5, Math.min(1.5, pitch.target + y * 0.007));
      drag.x = event.clientX;
      drag.y = event.clientY;
      aim();
      wake();
      return;
    }
    if (event.pointerType !== "mouse" || hoverFrame) return;
    hoverFrame = requestAnimationFrame(() => {
      hoverFrame = 0;
      point(find(event));
    });
  };

  const handleUp = (event: PointerEvent) => {
    const drag = pointers.get(event.pointerId);
    if (!drag) return;
    pointers.delete(event.pointerId);
    canvas.style.cursor = "grab";
    letGo(drag.index);
    const isTap = !drag.isTurning && event.type === "pointerup";
    if (!isTap) return;
    if (view.isTyping) {
      if (drag.index >= 0) on.tap(KEYS[drag.index]);
      return;
    }
    if (canType()) {
      if (cast(event)) on.open();
      return;
    }
    const hit = find(event);
    if (hit && "part" in hit) on.select(hit.part);
  };

  const handleLeave = (event: PointerEvent) => {
    // A finger leaves with every tap, and the name of its key should stay.
    if (!pointers.size && event.pointerType === "mouse") point(null);
  };

  canvas.addEventListener("pointerdown", handleDown);
  canvas.addEventListener("pointermove", handleMove);
  canvas.addEventListener("pointerup", handleUp);
  canvas.addEventListener("pointercancel", handleUp);
  canvas.addEventListener("pointerleave", handleLeave);
  const sizes = new ResizeObserver(resize);

  const dispose = () => {
    sizes.disconnect();
    cancelAnimationFrame(frame);
    cancelAnimationFrame(hoverFrame);
    for (const { timer } of held.values()) window.clearTimeout(timer);
    isReady = false;
    canvas.removeEventListener("pointerdown", handleDown);
    canvas.removeEventListener("pointermove", handleMove);
    canvas.removeEventListener("pointerup", handleUp);
    canvas.removeEventListener("pointercancel", handleUp);
    canvas.removeEventListener("pointerleave", handleLeave);
    scene.environment?.dispose();
    scene.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      node.geometry.dispose();
      const material = node.material as Material;
      for (const value of Object.values(material)) {
        if (value instanceof Texture) value.dispose();
      }
      material.dispose();
    });
    renderer.dispose();
  };

  resize();
  place();
  for (const model of Object.values(models)) model.visible = true;
  await renderer.compileAsync(scene, camera);
  // The first picture of a layer is slow, so each one gets its own task.
  const groups = [...materials.keys()];
  for (const group of groups) {
    for (const each of groups) each.visible = each === group;
    renderer.render(scene, camera);
    await nextTask();
  }
  if (signal.aborted) {
    dispose();
    return undefined;
  }
  isReady = true;
  canvas.style.cursor = "grab";
  sizes.observe(canvas);
  draw();

  /** Keys go by the name of the real one, and other keys do nothing. */
  const findKey = (code: string) =>
    canType() ? KEYS.findIndex((entry) => entry.code === code) : -1;

  return {
    setView,
    dispose,
    /** Shows a key press on the page, where the real key may do other things. */
    type: (code: string) => {
      const index = findKey(code);
      if (index >= 0) tap(index);
    },
    /** Keeps a key down until it is let go. */
    hold: (code: string) => {
      const index = findKey(code);
      if (index >= 0) hold(index);
    },
    letGo: (code: string) => letGo(findKey(code)),
    letGoAll,
    /** A ripple over all keys, like one drop on water. */
    ripple: () => {
      if (reducedMotion.matches || !canType()) return;
      KEYS.forEach((entry, index) => {
        const { x, z } = keyCenter(entry);
        tap(index, Math.hypot(x, z) * 4);
      });
    },
    /** Stands still at once. Only the poster needs this. */
    settle: () => {
      for (const spring of springs) spring.jump();
      draw();
    },
  };
}

export type KeyboardScene = NonNullable<
  Awaited<ReturnType<typeof createKeyboardScene>>
>;
