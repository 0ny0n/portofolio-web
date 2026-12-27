import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type Material,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  FIELD,
  KEYS,
  UNIT,
  keyCenter,
  stabilizerReach,
  type Key,
  type SwitchKind,
} from "@/lib/keyboard/layout";
import { LOGO } from "@/lib/keyboard/logo";
import {
  contour,
  face,
  rectangle,
  sheet,
  wall,
  type Contour,
  type Corner,
} from "@/lib/keyboard/shapes";
import {
  LEGEND_ROWS,
  paintBadge,
  paintBoard,
  paintFoam,
  paintLegends,
  paintLogo,
  paintMirror,
  paintPlate,
  paintTape,
} from "@/lib/keyboard/textures";

/**
 * All heights are in millimetres above the top of the plate. The case follows
 * the official size of the Rainy75: 317.5 x 139.7 x 37.6 mm at 7 degrees.
 */
const CASE = { width: 317.5, depth: 139.7, top: 7.5, seam: -12.5 };
export const TYPING_ANGLE = (7 * Math.PI) / 180;
const FIELD_WIDTH = FIELD.width * UNIT;
const FIELD_DEPTH = FIELD.depth * UNIT;
const CAP_BOTTOM = 6.2;
/** How far a key goes down. */
export const TRAVEL = 3.5;

export type LayerId =
  | "keycaps"
  | "topCase"
  | "y2"
  | "silent"
  | "stabilizers"
  | "plate"
  | "plateFoam"
  | "board"
  | "bottomFoam"
  | "bottomCase";

const merge = (geometries: BufferGeometry[]) => {
  const merged = mergeGeometries(geometries);
  for (const geometry of geometries) geometry.dispose();
  return merged;
};

const box = (
  [width, height, depth]: [number, number, number],
  [x, y, z]: [number, number, number],
) => new BoxGeometry(width, height, depth).translate(x, y, z);

const middle = (outline: Contour) =>
  outline
    .reduce((sum, point) => sum.add(point), new Vector2())
    .divideScalar(outline.length);

const shrink = (outline: Contour, scale: number) => {
  const center = middle(outline);
  return outline.map((point) => point.clone().lerp(center, 1 - scale));
};

/* Keycaps */

/** Height and tilt of the Cherry profile, one entry per row of the board. */
const PROFILE = [
  { height: 9.2, tilt: 0.1 },
  { height: 9.2, tilt: 0.1 },
  { height: 8, tilt: 0.045 },
  { height: 7.2, tilt: -0.02 },
  { height: 7.6, tilt: -0.085 },
  { height: 7.6, tilt: -0.085 },
];
const PLUS: Corner[] = (() => {
  const [long, short, radius] = [2.1, 0.68, 0.1];
  return [
    [-short, -long, radius],
    [short, -long, radius],
    [short, -short, radius],
    [long, -short, radius],
    [long, short, radius],
    [short, short, radius],
    [short, long, radius],
    [-short, long, radius],
    [-short, short, radius],
    [-long, short, radius],
    [-long, -short, radius],
    [-short, -short, radius],
  ];
})();

function createCap({ width, row, code }: Key) {
  const { height, tilt } = PROFILE[row];
  const isSpace = width > 6;
  const size = { x: width * UNIT - 0.95, z: UNIT - 0.95 };
  const crown = { x: size.x - 5.9, z: size.z - 3.9, shift: -0.75 };
  const top = (x: number, z: number) => {
    const across = Math.min(1, Math.abs((x * 2) / crown.x));
    const along = Math.min(1, Math.abs(((z - crown.shift) * 2) / crown.z));
    const dish = isSpace ? along ** 2 * 0.9 : 0.85 * (1 - across ** 2);
    return height - dish - tilt * z;
  };
  const skirt = (at: number, inset = 0) =>
    contour(
      rectangle(
        size.x + (crown.x - size.x) * at,
        size.z + (crown.z - size.z) * at,
        1.1 + 1.7 * at,
        0,
        crown.shift * at,
      ),
      inset,
      6,
    );
  const crownRim = skirt(1, 0.85);
  const outside = wall([
    ...[0, 0.35, 0.7, 0.94].map((at) => ({
      outline: skirt(at),
      y: (x: number, z: number) => (top(x, z) - 0.55) * at,
    })),
    { outline: skirt(1, 0.05), y: (x, z) => top(x, z) - 0.42 },
    { outline: skirt(1, 0.32), y: (x, z) => top(x, z) - 0.12 },
    { outline: crownRim, y: top },
    ...[0.8, 0.55, 0.3, 0].map((scale) => ({
      outline: shrink(crownRim, scale),
      y: top,
    })),
  ]);
  const ceiling = height - 2.4;
  const inside = [skirt(0, 1.4), skirt(0.72, 1.4)];
  const pieces = [
    outside,
    face(skirt(0), [inside[0]], 0, "down"),
    wall(
      [
        { outline: inside[0], y: 0 },
        { outline: inside[1], y: ceiling },
      ],
      "inside",
    ),
    face(inside[1], [], ceiling, "down"),
  ];
  const reach = stabilizerReach({ width } as Key);
  for (const x of reach ? [-reach, 0, reach] : [0]) {
    const post = contour(rectangle(5.5, 5.5, 2.7));
    const plus = contour(PLUS);
    const stem = [
      wall([
        { outline: post, y: 0.5 },
        { outline: post, y: ceiling },
      ]),
      face(post, [plus], 0.5, "down"),
      wall(
        [
          { outline: plus, y: 0.5 },
          { outline: plus, y: ceiling },
        ],
        "inside",
      ),
    ];
    pieces.push(...stem.map((piece) => piece.translate(x, 0, 0)));
  }
  if (code === "KeyF" || code === "KeyJ") {
    pieces.push(box([3.6, 0.5, 0.7], [0, top(0, 4.2) + 0.12, 4.2]));
  }
  return merge(pieces);
}

/** Caps of the same shape share everything but the spot in the legend picture. */
function createCaps(material: Material) {
  const shapes = new Map<string, BufferGeometry>();
  return KEYS.map((key) => {
    const isHoming = key.code === "KeyF" || key.code === "KeyJ";
    const shapeId = `${key.width} ${PROFILE[key.row].height} ${isHoming}`;
    const shape = shapes.get(shapeId) ?? createCap(key);
    shapes.set(shapeId, shape);
    const geometry = new BufferGeometry();
    geometry.setIndex(shape.getIndex());
    const position = shape.getAttribute("position");
    geometry.setAttribute("position", position);
    geometry.setAttribute("normal", shape.getAttribute("normal"));
    const spots = new Float32Array(position.count * 2);
    for (let index = 0; index < position.count; index += 1) {
      const x = key.x + key.width / 2 + position.getX(index) / UNIT;
      const z = key.row + 0.5 + position.getZ(index) / UNIT;
      spots[index * 2] = x / FIELD.width;
      spots[index * 2 + 1] = 1 - z / LEGEND_ROWS;
    }
    geometry.setAttribute("uv", new Float32BufferAttribute(spots, 2));
    const cap = new Mesh(geometry, material);
    const { x, z } = keyCenter(key);
    cap.position.set(x, CAP_BOTTOM, z);
    return cap;
  });
}

/* Switches */

function createSwitchShapes() {
  const square = (size: number, radius = 0.8, depth = size) =>
    contour(rectangle(size, depth, radius));
  const cavity = square(11.6);
  const bottom = merge([
    wall([
      { outline: square(12.4), y: -5 },
      { outline: square(13.9), y: -0.6 },
      { outline: square(13.9), y: 0 },
    ]),
    face(square(12.4), [], -5, "down"),
    face(square(15.5), [square(13.9)], 0, "down"),
    wall([
      { outline: square(15.5), y: 0 },
      { outline: square(15.5), y: 1 },
    ]),
    face(square(15.5), [cavity], 1, "up"),
    wall(
      [
        { outline: cavity, y: -3.6 },
        { outline: cavity, y: 1 },
      ],
      "inside",
    ),
    face(cavity, [], -3.6, "up"),
    new CylinderGeometry(1.9, 1.7, 3.2, 16).translate(0, -6.6, 0),
    new CylinderGeometry(0.8, 0.8, 2.4, 10).translate(-5.08, -6.2, 0),
    new CylinderGeometry(0.8, 0.8, 2.4, 10).translate(5.08, -6.2, 0),
    // The tube that guides the spring.
    new CylinderGeometry(1.5, 1.5, 3, 16, 1, true).translate(0, -2.1, 0),
  ]);
  const opening = square(7.6, 0.4, 6.4);
  const hollow = [square(13), square(9.4, 0.8, 10)];
  const top = merge([
    wall([
      { outline: square(15.1), y: 1 },
      { outline: square(15), y: 2 },
      { outline: square(11, 1, 12), y: 6.2 },
      { outline: square(10.5, 0.8, 11.5), y: 6.5 },
    ]),
    face(square(10.5, 0.8, 11.5), [opening], 6.5, "up"),
    wall(
      [
        { outline: opening, y: 5.6 },
        { outline: opening, y: 6.5 },
      ],
      "inside",
    ),
    face(hollow[1], [opening], 5.6, "down"),
    wall(
      [
        { outline: hollow[0], y: 1 },
        { outline: hollow[1], y: 5.6 },
      ],
      "inside",
    ),
    face(square(15.1), [hollow[0]], 1, "down"),
  ]);
  const plus = contour(PLUS);
  const stem = merge([
    box([7, 3, 5.8], [0, 4.8, 0]),
    box([5.6, 3, 4.4], [0, 2.4, 0]),
    new CylinderGeometry(1.3, 1.3, 4, 14).translate(0, -0.6, 0),
    wall([
      { outline: plus, y: 6.3 },
      { outline: plus, y: 10 },
    ]),
    face(plus, [], 10, "up"),
  ]);
  const metal = merge([
    box([0.9, 3.4, 0.3], [-3.8, -6.6, -2.5]),
    box([0.9, 3.4, 0.3], [2.5, -6.6, -5]),
  ]);
  const slot = box([8.6, 0.8, 1], [0, 3.6, 6.9]);
  const leaf = merge([
    box([4.6, 6.4, 0.25], [0.6, 0, -5.2]),
    box([1.1, 5.4, 0.25], [-2.6, 0.8, -4.6]),
    box([1.1, 5.4, 0.25], [1.6, 0.8, -4.6]),
    box([4.6, 0.25, 0.9], [0.6, 3.1, -4.9]),
  ]);
  const turns = 13;
  const coil = Array.from({ length: turns * 12 + 1 }, (_, step) => {
    const angle = (step / 12) * Math.PI * 2;
    return new Vector3(
      Math.cos(angle) * 2.1,
      (step / (turns * 12) - 0.5) * 12,
      Math.sin(angle) * 2.1,
    );
  });
  const spring = new TubeGeometry(new CatmullRomCurve3(coil), 260, 0.22, 6);
  const pads = merge(
    [-1, 1].flatMap((side) => [
      box([1.3, 0.7, 4.4], [side * 2.9, 6.6, 0]),
      box([1.3, 0.7, 3.4], [side * 2.2, 0.7, 0]),
    ]),
  );
  return { bottom, top, stem, metal, slot, leaf, spring, pads };
}

/* Case */

const at = (units: number) => (units - FIELD.width / 2) * UNIT;
const rowAt = (units: number) => (units - FIELD.depth / 2) * UNIT;

/** The openings for the keys, with a bay for the badge and a bar next to the arrows. */
function createOpenings(): Corner[][] {
  const gap = 0.5;
  const back = rowAt(0) - gap;
  const front = rowAt(1) + gap;
  const group = (from: number, to: number): Corner[] => [
    [at(from) - gap, back, 1.5],
    [at(to) + gap, back, 1.5],
    [at(to) + gap, front, 1.5],
    [at(from) - gap, front, 1.5],
  ];
  const [left, right] = [at(0) - gap, at(16) + gap];
  const [top, bottom] = [rowAt(1.25) - gap, rowAt(6.25) + gap];
  return [
    group(0, 1),
    group(1.25, 5.25),
    group(5.5, 9.5),
    group(9.75, 13.75),
    group(14, 16),
    [
      [left, top, 1.5],
      [right, top, 1.5],
      [right, rowAt(4.25) + gap, 1.5],
      [at(15) + gap, rowAt(4.25) + gap, 1.5],
      [at(15) + gap, rowAt(5.25) - gap, 1.5],
      [right, rowAt(5.25) - gap, 1.5],
      [right, bottom, 1.5],
      [at(13) - gap, bottom, 1.5],
      [at(13) - gap, rowAt(5.25) + gap, 1.5],
      [at(12.5) + gap, rowAt(5.25) + gap, 1.5],
      [at(12.5) + gap, bottom, 1.5],
      [left, bottom, 1.5],
    ],
  ];
}

/** The screws hide under the caps, right between two of them. */
const SCREWS: [x: number, z: number][] = [
  [at(3.25), rowAt(0) + 1.4],
  [at(12.75), rowAt(0) + 1.4],
  [at(0) + 1.4, rowAt(3.25)],
  [at(16) - 1.4, rowAt(3.25)],
  [at(2.5), rowAt(6.25) - 1.4],
  [at(11.25), rowAt(6.25) - 1.4],
];

function createTopCase() {
  const { width, depth, top, seam } = CASE;
  const shell = rectangle(width, depth, 6.5);
  const outer = (inset: number) => contour(shell, inset);
  const cavity = contour(rectangle(width - 6, depth - 6, 4));
  const openings = createOpenings();
  const below = 0.5;
  return merge([
    wall([
      { outline: outer(0.5), y: seam },
      { outline: outer(0), y: seam + 0.6 },
      { outline: outer(0), y: top - 1.1 },
      { outline: outer(0.32), y: top - 0.32 },
      { outline: outer(1.1), y: top },
    ]),
    face(
      outer(1.1),
      openings.map((opening) => contour(opening, -0.6)),
      top,
      "up",
    ),
    ...openings.map((opening) =>
      wall(
        [
          { outline: contour(opening), y: below },
          { outline: contour(opening), y: top - 0.6 },
          { outline: contour(opening, -0.18), y: top - 0.18 },
          { outline: contour(opening, -0.6), y: top },
        ],
        "inside",
      ),
    ),
    face(
      cavity,
      openings.map((opening) => contour(opening)),
      below,
      "down",
    ),
    wall(
      [
        { outline: cavity, y: seam },
        { outline: cavity, y: below },
      ],
      "inside",
    ),
    // The back of the lower half sits further in, so a lip closes the gap.
    face(outer(0.5), [contour(BASE_SHAPE, 0.4)], seam, "down"),
    ...SCREWS.map(([x, z]) =>
      new CylinderGeometry(3.2, 3.2, 1, 24).translate(x, below, z),
    ),
  ]);
}

const BASE = {
  width: 306,
  front: CASE.depth / 2 - 2,
  back: 9 - CASE.depth / 2,
};
const BASE_DEPTH = BASE.front - BASE.back;
const BASE_SHAPE = rectangle(
  BASE.width,
  BASE_DEPTH,
  6,
  0,
  (BASE.front + BASE.back) / 2,
);
/** The bottom of the case is a wedge, which tilts the board towards the hands. */
const floorAt = (z: number) =>
  CASE.seam - 1.4 - (BASE.front - z) * Math.tan(TYPING_ANGLE);
const MIRROR = { width: 272, depth: 60, z: BASE.back + 9 + 30 };
/** The logo sits on the front edge of the mirror. */
const LOGO_X = 83;
const LOGO_SIDE = 46;

function createBottomCase() {
  const { seam } = CASE;
  const outer = (inset: number) => contour(BASE_SHAPE, inset);
  const tray = contour(BASE_SHAPE, 3);
  const mirror = contour(rectangle(MIRROR.width, MIRROR.depth, 3, 0, MIRROR.z));
  const above = (offset: number) => (_: number, z: number) =>
    Math.min(seam - 0.2, floorAt(z) + offset);
  return merge([
    wall([
      { outline: outer(1), y: above(0) },
      { outline: outer(0.3), y: above(0.3) },
      { outline: outer(0), y: above(1) },
      { outline: outer(0), y: seam },
    ]),
    face(outer(1), [mirror], above(0), "down"),
    wall(
      [
        { outline: mirror, y: above(0) },
        { outline: mirror, y: above(0.9) },
      ],
      "inside",
    ),
    face(outer(0), [tray], seam, "up"),
    wall(
      [
        { outline: tray, y: above(2) },
        { outline: tray, y: seam },
      ],
      "inside",
    ),
    face(tray, [], above(2), "up"),
  ]);
}

/** Puts a flat thing on the sloping underside of the case. */
const onFloor = (geometry: BufferGeometry, x: number, z: number, y = 0) =>
  geometry.rotateX(-TYPING_ANGLE).translate(x, floorAt(z) + y, z);

/* Plate, foam and PCB */

/** Long cuts between the rows let the plate bend. Each has two ends in units. */
const ROW_CUTS: { z: number; width: number; cuts: [number, number][] }[] = [
  {
    z: 1.125,
    width: 2.8,
    cuts: [
      [0.12, 1.78],
      [1.89, 6.18],
      [6.29, 10.6],
      [10.7, 15],
    ],
  },
  {
    z: 2.25,
    width: 2,
    cuts: [
      [0.06, 4.92],
      [5.01, 8.91],
      [9, 12.9],
    ],
  },
  {
    z: 3.25,
    width: 2,
    cuts: [
      [0.5, 4.43],
      [4.94, 8.39],
      [8.51, 10.44],
      [10.8, 12.87],
    ],
  },
  {
    z: 4.25,
    width: 2,
    cuts: [
      [1.69, 5.66],
      [5.77, 8.65],
      [8.78, 12.7],
      [14, 15.33],
    ],
  },
  {
    z: 5.25,
    width: 2,
    cuts: [
      [2.03, 4.02],
      [9.64, 13.2],
    ],
  },
];
const SLOTS: [x: number, z: number, width: number, depth: number][] = [
  ...ROW_CUTS.flatMap(({ z, width, cuts }) =>
    cuts.map(([from, to]): [number, number, number, number] => [
      at((from + to) / 2),
      rowAt(z),
      (to - from) * UNIT,
      width,
    ]),
  ),
  [at(15), rowAt(2.55), 1.6, 2.4 * UNIT],
];

const switchHoles = (size: number) =>
  KEYS.flatMap((key) => {
    const { x, z } = keyCenter(key);
    const reach = stabilizerReach(key);
    const holes = [rectangle(size, size, 0.5, x, z)];
    if (reach) {
      for (const side of [-reach, reach]) {
        holes.push(rectangle(size - 7, 13.4, 0.5, x + side, z + 0.6));
      }
    }
    return holes;
  });

/** The edge of the plate, with a round notch for every screw of the case. */
const PLATE: Corner[] = (() => {
  const x = FIELD_WIDTH / 2 + 0.8;
  const z = FIELD_DEPTH / 2 + 0.8;
  const half = 2.9;
  const [shallow, deep] = [3, 5];
  const side = rowAt(3.25);
  const [backLeft, backRight, frontLeft, frontRight] = [3.25, 12.75, 2.5, 11.25]
    .map(at);
  const notch = (points: [number, number][]) =>
    points.map(([px, pz], index): Corner => [
      px,
      pz,
      index === 1 || index === 2 ? half - 0.1 : 0.4,
    ]);
  const back = (middle: number) =>
    notch([
      [middle - half, -z],
      [middle - half, shallow - z],
      [middle + half, shallow - z],
      [middle + half, -z],
    ]);
  const front = (middle: number) =>
    notch([
      [middle + half, z],
      [middle + half, z - deep],
      [middle - half, z - deep],
      [middle - half, z],
    ]);
  return [
    [-x, -z, 1],
    ...back(backLeft),
    ...back(backRight),
    [x, -z, 1],
    ...notch([
      [x, side - half],
      [x - deep, side - half],
      [x - deep, side + half],
      [x, side + half],
    ]),
    [x, z, 1],
    ...front(frontRight),
    ...front(frontLeft),
    [-x, z, 1],
    ...notch([
      [-x, side + half],
      [deep - x, side + half],
      [deep - x, side - half],
      [-x, side - half],
    ]),
  ];
})();
const BOARD_SIZE = { width: FIELD_WIDTH + 1, depth: FIELD_DEPTH + 1 };
const BOARD = { top: -5, bottom: -6.6 };

/** Fourteen rubber mounts sit around the PCB: five at each long side, two at each short one. */
const MOUNTS: [x: number, z: number][] = [
  ...[-0.42, -0.21, 0, 0.21, 0.42].flatMap((share): [number, number][] => [
    [share * FIELD_WIDTH, -BOARD_SIZE.depth / 2 - 1.6],
    [share * FIELD_WIDTH, BOARD_SIZE.depth / 2 + 1.6],
  ]),
  ...[-0.26, 0.26].flatMap((share): [number, number][] => [
    [-BOARD_SIZE.width / 2 - 0.2, share * FIELD_DEPTH],
    [BOARD_SIZE.width / 2 + 0.2, share * FIELD_DEPTH],
  ]),
];

function createMount() {
  const profile = [
    [0, -4.6],
    [1, -4.6],
    [1.1, -3.2],
    [2.2, -2.9],
    [2.3, -0.9],
    [1.3, -0.7],
    [1.3, 0.7],
    [2.3, 0.9],
    [2.2, 2.9],
    [1.1, 3.2],
    [1, 4.6],
    [0, 4.6],
  ];
  return new LatheGeometry(
    profile.map(([x, y]) => new Vector2(x, y)),
    18,
  );
}

/** Tape over the back of the PCB. It bends over every socket. */
function createTape() {
  const width = BOARD_SIZE.width - 5;
  const depth = BOARD_SIZE.depth - 4;
  const geometry = new PlaneGeometry(width, depth, 220, 90)
    .rotateX(Math.PI / 2)
    .translate(0, BOARD.bottom - 0.25, 0);
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  const centers = KEYS.map(keyCenter);
  const ramp = (distance: number) =>
    Math.min(1, Math.max(0, 1 - distance / 1.6));
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index);
    const z = position.getZ(index);
    let bump = 0;
    for (const center of centers) {
      const dx = Math.max(0, Math.abs(x - center.x + 0.5) - 5);
      const dz = Math.max(0, Math.abs(z - center.z + 3.4) - 2.4);
      if (dx < 1.6 && dz < 1.6) bump = Math.max(bump, ramp(Math.hypot(dx, dz)));
    }
    position.setY(
      index,
      position.getY(index) - bump * bump * (3 - 2 * bump) * 1.5,
    );
    uv.setXY(index, x, -z);
  }
  geometry.computeVertexNormals();
  return { geometry, width, depth };
}

/* Stabilizers */

function createStabilizers() {
  const housings: BufferGeometry[] = [];
  const stems: BufferGeometry[] = [];
  const wires: BufferGeometry[] = [];
  const washers: BufferGeometry[] = [];
  for (const key of KEYS) {
    const reach = stabilizerReach(key);
    if (!reach) continue;
    const { x, z } = keyCenter(key);
    for (const side of [-reach, reach]) {
      housings.push(
        box([6.6, 6.4, 12.4], [x + side, -1.6, z + 0.6]),
        box([5.6, 3.4, 8], [x + side, 3.2, z - 0.4]),
        box([4.4, 1.8, 4], [x + side, -3.6, z + 8.2]),
      );
      stems.push(
        box([4.2, 4, 5], [x + side, 3.6, z - 0.4]),
        box([4.1, 3.6, 1.25], [x + side, 7.2, z]),
        box([1.15, 3.6, 4.1], [x + side, 7.2, z]),
      );
      washers.push(
        new CylinderGeometry(2.4, 2.4, 0.5, 20).translate(
          x + side,
          -4.6,
          z + 8.2,
        ),
      );
    }
    const arm = 8.6;
    const path = [
      new Vector3(x - reach - 3.6, 0.6, z - 1),
      new Vector3(x - reach - 3.6, 0.6, z - arm + 1),
      new Vector3(x - reach - 2.6, 0.6, z - arm),
      new Vector3(x + reach + 2.6, 0.6, z - arm),
      new Vector3(x + reach + 3.6, 0.6, z - arm + 1),
      new Vector3(x + reach + 3.6, 0.6, z - 1),
    ];
    wires.push(
      new TubeGeometry(
        new CatmullRomCurve3(path, false, "catmullrom", 0.05),
        90,
        0.8,
        8,
      ),
    );
  }
  return {
    housings: merge(housings),
    stems: merge(stems),
    wires: merge(wires),
    washers: merge(washers),
  };
}

/* Everything together */

const COLORS: Record<
  SwitchKind,
  { top: string; bottom: string; stem: string; depth: string }
> = {
  y2: { top: "#e8432f", bottom: "#d8331f", stem: "#f6bf45", depth: "#4a0a05" },
  silent: {
    top: "#dccca6",
    bottom: "#5d3b34",
    stem: "#f3ead0",
    depth: "#1c1610",
  },
};

const matrix = new Matrix4();

/** A pause between the parts keeps the page responsive while they are made. */
export async function createBoard(pause: () => Promise<void>) {
  const standard = (
    settings: ConstructorParameters<typeof MeshStandardMaterial>[0],
  ) => new MeshStandardMaterial(settings);
  const aluminium = new MeshPhysicalMaterial({
    color: "#b4c8ee",
    metalness: 0.15,
    roughness: 0.45,
    clearcoat: 0.35,
    clearcoatRoughness: 0.35,
  });
  const legends = paintLegends();
  await pause();
  const caps = createCaps(standard({ map: legends, roughness: 0.58 }));
  await pause();
  const shapes = createSwitchShapes();
  await pause();

  const layers = {} as Record<LayerId, Group>;
  const root = new Group();
  const layer = (id: LayerId) => {
    const group = new Group();
    group.name = id;
    layers[id] = group;
    root.add(group);
    return group;
  };
  const add = (group: Group, geometry: BufferGeometry, material: Material) => {
    const mesh = new Mesh(geometry, material);
    group.add(mesh);
    return mesh;
  };
  const addMany = (
    group: Group,
    geometry: BufferGeometry,
    material: Material,
    places: { x: number; z: number }[],
    y = 0,
  ) => {
    const mesh = new InstancedMesh(geometry, material, places.length);
    places.forEach(({ x, z }, index) =>
      mesh.setMatrixAt(index, matrix.makeTranslation(x, y, z)),
    );
    group.add(mesh);
    return mesh;
  };
  const steel = standard({ color: "#c9ccd6", metalness: 0.9, roughness: 0.3 });
  const black = standard({ color: "#0c0c0f", roughness: 0.6 });

  layer("keycaps").add(...caps);

  const topCase = layer("topCase");
  add(topCase, createTopCase(), aluminium);
  addMany(
    topCase,
    new CylinderGeometry(1.9, 1.9, 1, 20),
    steel,
    SCREWS.map(([x, z]) => ({ x, z })),
    1.5,
  );
  const badge = add(
    topCase,
    new PlaneGeometry(15, 15).rotateX(-Math.PI / 2),
    standard({
      map: paintBadge(),
      transparent: true,
      roughness: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  badge.position.set(at(15.5) + 0.6, CASE.top + 0.03, rowAt(4.75));
  await pause();

  const plateSize = [FIELD_WIDTH + 1.6, FIELD_DEPTH + 1.6] as const;
  const plate = add(
    layer("plate"),
    merge(
      sheet(
        PLATE,
        [
          ...switchHoles(14),
          ...SLOTS.map(([x, z, width, depth]) =>
            rectangle(width, depth, Math.min(width, depth) / 2 - 0.05, x, z),
          ),
        ],
        -1.5,
        0,
      ),
    ),
    standard({ map: paintPlate(...plateSize, SLOTS), roughness: 0.5 }),
  );
  const power = add(layers.plate, box([2.6, 1.6, 5], [0, 0, 0]), steel);
  power.position.set(at(1.52), 0.4, rowAt(3.75));
  await pause();

  const fine = paintFoam(5200, "#34343a");
  add(
    layer("plateFoam"),
    merge(sheet(PLATE, switchHoles(15.4), -4.9, -1.6)),
    standard({ map: fine, bumpMap: fine, bumpScale: 1.5, roughness: 1 }),
  );
  await pause();

  const switches = {} as Record<
    SwitchKind,
    { stems: InstancedMesh; housings: InstancedMesh[] }
  >;
  for (const kind of ["y2", "silent"] as const) {
    const group = layer(kind);
    const color = COLORS[kind];
    const places = KEYS.filter(({ switchKind }) => switchKind === kind).map(
      keyCenter,
    );
    const housing = (tint: string) =>
      new MeshPhysicalMaterial({
        color: tint,
        roughness: 0.4,
        clearcoat: 0.2,
      });
    const housings = [
      addMany(group, shapes.bottom, housing(color.bottom), places),
      addMany(group, shapes.top, housing(color.top), places),
    ];
    addMany(group, shapes.metal, steel, places);
    addMany(group, shapes.slot, black, places);
    const stemMaterial = standard({ color: color.stem, roughness: 0.45 });
    const stems = addMany(group, shapes.stem, stemMaterial, places);
    switches[kind] = { stems, housings };
  }
  await pause();

  const stabilizers = layer("stabilizers");
  const pieces = createStabilizers();
  add(
    stabilizers,
    pieces.wires,
    standard({ color: "#2a2a30", metalness: 0.85, roughness: 0.3 }),
  );
  add(
    stabilizers,
    pieces.stems,
    standard({ color: "#1d1d22", roughness: 0.4 }),
  );
  add(
    stabilizers,
    pieces.washers,
    standard({ color: "#c8372d", roughness: 0.8 }),
  );
  add(
    stabilizers,
    pieces.housings,
    new MeshPhysicalMaterial({
      color: "#4a4a55",
      roughness: 0.15,
      transparent: true,
      opacity: 0.55,
      clearcoat: 1,
    }),
  );
  await pause();

  const board = layer("board");
  const boardShape = rectangle(BOARD_SIZE.width, BOARD_SIZE.depth, 2);
  add(
    board,
    face(contour(boardShape), [], BOARD.top, "up"),
    standard({
      map: paintBoard(BOARD_SIZE.width, BOARD_SIZE.depth),
      roughness: 0.7,
    }),
  );
  const mask = standard({ color: "#17171d", roughness: 0.45 });
  add(
    board,
    merge([
      face(contour(boardShape), [], BOARD.bottom, "down"),
      wall([
        { outline: contour(boardShape), y: BOARD.bottom },
        { outline: contour(boardShape), y: BOARD.top },
      ]),
      // The tabs that hold the rubber mounts.
      ...MOUNTS.map(([x, z]) =>
        new CylinderGeometry(3.4, 3.4, BOARD.top - BOARD.bottom, 20).translate(
          x,
          (BOARD.top + BOARD.bottom) / 2,
          z,
        ),
      ),
    ]),
    mask,
  );
  addMany(
    board,
    createMount(),
    standard({ color: "#f2b83a", roughness: 0.55 }),
    MOUNTS.map(([x, z]) => ({ x, z })),
    (BOARD.top + BOARD.bottom) / 2,
  );
  const tape = createTape();
  add(
    board,
    tape.geometry,
    standard({ map: paintTape(tape.width, tape.depth), roughness: 0.6 }),
  );
  await pause();

  const coarse = paintFoam(1300, "#3a3a41");
  add(
    layer("bottomFoam"),
    merge(
      sheet(rectangle(FIELD_WIDTH - 6, FIELD_DEPTH - 4, 3), [], -12.2, -8.6),
    ),
    standard({ map: coarse, bumpMap: coarse, bumpScale: 4, roughness: 1 }),
  );

  const bottomCase = layer("bottomCase");
  add(bottomCase, createBottomCase(), aluminium);
  const mirror = onFloor(
    new PlaneGeometry(MIRROR.width, MIRROR.depth).rotateX(Math.PI / 2),
    0,
    MIRROR.z,
    0.8,
  );
  const mirrorMaterial = new MeshPhysicalMaterial({
    map: paintMirror(1, 1),
    metalness: 0.3,
    roughness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
  mirrorMaterial.map!.repeat.set(1, 1);
  mirrorMaterial.map!.offset.set(0, 0);
  add(bottomCase, mirror, mirrorMaterial);
  // Left and right trade places, because the back is seen from the other side.
  const island = LOGO.island.map(([x, y]) => new Vector2(-x, y)).reverse();
  const mirrorEdge = MIRROR.z + MIRROR.depth / 2;
  add(
    bottomCase,
    onFloor(
      merge([
        face(island, [], 0, "down"),
        wall([
          { outline: island, y: 0 },
          { outline: island, y: 0.9 },
        ]),
      ]),
      LOGO_X,
      mirrorEdge,
    ),
    aluminium,
  );
  add(
    bottomCase,
    onFloor(
      new PlaneGeometry(LOGO_SIDE, LOGO_SIDE)
        .rotateX(Math.PI / 2)
        .rotateY(Math.PI),
      LOGO_X,
      mirrorEdge,
      -0.06,
    ),
    standard({
      map: paintLogo(LOGO_SIDE),
      transparent: true,
      roughness: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  add(
    bottomCase,
    merge(
      [-122, 122].flatMap((x) =>
        [BASE.back + 5, BASE.front - 7].map((z) =>
          onFloor(merge(sheet(rectangle(27, 3.4, 1.7), [], -0.8, 0.4)), x, z),
        ),
      ),
    ),
    standard({ color: "#f4f5f8", roughness: 0.7 }),
  );
  add(
    bottomCase,
    merge(sheet(rectangle(13, 5.6, 1.8), [], 0, 0.7))
      .rotateX(-Math.PI / 2)
      .translate(0, CASE.seam - 8.4, BASE.back + 0.35),
    black,
  );
  add(
    bottomCase,
    merge(sheet(rectangle(9, 3.1, 1.5), [], 0, 0.8))
      .rotateX(-Math.PI / 2)
      .translate(0, CASE.seam - 8.4, BASE.back + 0.3),
    steel,
  );
  const rest = BASE.back + 41;
  add(
    bottomCase,
    onFloor(box([104, 5, 42], [0, 0, 0]), 0, rest, 5),
    standard({ color: "#c4c7cf", metalness: 0.55, roughness: 0.42 }),
  );
  add(
    bottomCase,
    merge(
      [-50, 50].map((x) =>
        onFloor(box([5, 5.3, 42.3], [0, 0, 0]), x, rest, 5),
      ),
    ),
    standard({ color: "#e0a321", metalness: 0.2, roughness: 0.35 }),
  );
  add(
    bottomCase,
    onFloor(box([30, 1.6, 14], [0, 0, 0]), 0, BASE.back + 11, 4),
    mask,
  );
  const wire = (from: number, bend: number) =>
    new TubeGeometry(
      new CatmullRomCurve3([
        new Vector3(from, floorAt(rest) + 6, rest - 12),
        new Vector3(from * 0.6, floorAt(rest) + 8, rest - 18 - bend),
        new Vector3(from * 0.3, floorAt(BASE.back + 14) + 6, BASE.back + 15),
      ]),
      20,
      0.7,
      6,
    );
  add(
    bottomCase,
    wire(9, 0),
    standard({ color: "#c4312a", roughness: 0.5 }),
  );
  add(bottomCase, wire(-9, 0), black);
  await pause();

  /** One switch in pieces, bigger than the others, for a close look. */
  const createModel = (kind: SwitchKind) => {
    const group = new Group();
    const color = COLORS[kind];
    const housing = (tint: string) =>
      new MeshPhysicalMaterial({
        color: tint,
        emissive: color.depth,
        roughness: 0.35,
        clearcoat: 0.3,
      });
    const copper = standard({
      color: "#d9995c",
      metalness: 0.85,
      roughness: 0.3,
    });
    const piece = (
      geometry: BufferGeometry,
      material: Material,
      lift: number,
    ) => {
      const mesh = new Mesh(geometry, material);
      mesh.userData.lift = lift;
      group.add(mesh);
      return mesh;
    };
    piece(shapes.top, housing(color.top), 23);
    piece(shapes.slot, black, 23);
    piece(shapes.stem, standard({ color: color.stem, roughness: 0.4 }), 9);
    if (kind === "silent") {
      piece(shapes.pads, standard({ color: "#8f949e", roughness: 0.9 }), 9);
    }
    piece(shapes.spring, steel, -2).position.y = -2;
    piece(shapes.leaf, copper, -17);
    piece(shapes.bottom, housing(color.bottom), -27);
    piece(shapes.metal, copper, -27);
    group.visible = false;
    return group;
  };
  const models = { y2: createModel("y2"), silent: createModel("silent") };

  return { root, layers, caps, plate, switches, models };
}
