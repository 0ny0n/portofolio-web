import {
  BufferGeometry,
  Float32BufferAttribute,
  ShapeUtils,
  Vector2,
} from "three";

/** A right-angled corner. The radius rounds it. */
export type Corner = [x: number, z: number, radius: number];
export type Contour = Vector2[];
type Height = number | ((x: number, z: number) => number);

const CORNER_STEPS = 5;

export const rectangle = (
  width: number,
  depth: number,
  radius: number,
  x = 0,
  z = 0,
): Corner[] => [
  [x - width / 2, z - depth / 2, radius],
  [x + width / 2, z - depth / 2, radius],
  [x + width / 2, z + depth / 2, radius],
  [x - width / 2, z + depth / 2, radius],
];

/**
 * The outline of a shape with right angles, listed clockwise as seen from above.
 * Every inset gives the same number of points, so two of them make a wall.
 * Edge steps add points along the edges for shapes that bend.
 */
export function contour(corners: Corner[], inset = 0, edgeSteps = 0): Contour {
  const rounded = corners.map(([x, z, radius], index) => {
    const before = corners.at(index - 1)!;
    const after = corners[(index + 1) % corners.length];
    const incoming = new Vector2(x - before[0], z - before[1]).normalize();
    const outgoing = new Vector2(after[0] - x, after[1] - z).normalize();
    const isOuter = incoming.cross(outgoing) > 0;
    // The inside lies to the right of both edges.
    const tip = new Vector2(x, z)
      .add(new Vector2(-incoming.y, incoming.x).multiplyScalar(inset))
      .add(new Vector2(-outgoing.y, outgoing.x).multiplyScalar(inset));
    const round = Math.max(0.01, isOuter ? radius - inset : radius + inset);
    const middle = tip
      .clone()
      .addScaledVector(incoming, -round)
      .addScaledVector(outgoing, round);
    return Array.from({ length: CORNER_STEPS + 1 }, (_, step) => {
      const angle = (step / CORNER_STEPS) * (Math.PI / 2);
      return middle
        .clone()
        .addScaledVector(outgoing, -round * Math.cos(angle))
        .addScaledVector(incoming, round * Math.sin(angle));
    });
  });
  return rounded.flatMap((points, index) => {
    const next = rounded[(index + 1) % rounded.length][0];
    const last = points[points.length - 1];
    const between = Array.from({ length: edgeSteps }, (_, step) =>
      last.clone().lerp(next, (step + 1) / (edgeSteps + 1)),
    );
    return [...points, ...between];
  });
}

const heightAt = (height: Height, { x, y }: Vector2) =>
  typeof height === "number" ? height : height(x, y);

function build(points: number[], faces: number[], uv?: number[]) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
  // Textures lie flat on the board, one texture unit per millimetre.
  geometry.setAttribute(
    "uv",
    new Float32BufferAttribute(
      uv ??
        points.flatMap((value, index) =>
          index % 3 === 0 ? [value, -points[index + 2]] : [],
        ),
      2,
    ),
  );
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

/** A wall through outlines from bottom to top. Holes face the other way. */
export function wall(
  levels: { outline: Contour; y: Height }[],
  side: "outside" | "inside" = "outside",
) {
  const count = levels[0].outline.length;
  const points = levels.flatMap(({ outline, y }) =>
    outline.flatMap((point) => [point.x, heightAt(y, point), point.y]),
  );
  const faces: number[] = [];
  for (let level = 0; level < levels.length - 1; level += 1) {
    for (let index = 0; index < count; index += 1) {
      const next = (index + 1) % count;
      const a = level * count + index;
      const b = level * count + next;
      const c = a + count;
      const d = b + count;
      faces.push(
        ...(side === "outside" ? [a, c, b, b, c, d] : [a, b, c, b, d, c]),
      );
    }
  }
  // Textures wrap around a wall instead of streaking down on it.
  const uv = levels.flatMap(({ outline, y }) => {
    let along = 0;
    return outline.flatMap((point, index) => {
      along += index ? point.distanceTo(outline[index - 1]) : 0;
      return [along, heightAt(y, point)];
    });
  });
  return build(points, faces, uv);
}

/** A flat face with holes. */
export function face(
  outline: Contour,
  holes: Contour[],
  y: Height,
  looks: "up" | "down",
) {
  const triangles = ShapeUtils.triangulateShape(outline, holes);
  const points = [outline, ...holes]
    .flat()
    .flatMap((point) => [point.x, heightAt(y, point), point.y]);
  const geometry = build(
    points,
    triangles.flatMap(([a, b, c]) => {
      const [p, q, r] = [a, b, c].map(
        (index) => new Vector2(points[index * 3], points[index * 3 + 2]),
      );
      const isUp = q.clone().sub(p).cross(r.clone().sub(p)) < 0;
      return isUp === (looks === "up") ? [a, b, c] : [a, c, b];
    }),
  );
  return geometry;
}

/** A flat sheet with holes that go all the way through. */
export function sheet(
  corners: Corner[],
  holes: Corner[][],
  bottom: number,
  top: number,
) {
  const outline = contour(corners);
  const cuts = holes.map((hole) => contour(hole));
  return [
    face(outline, cuts, top, "up"),
    face(outline, cuts, bottom, "down"),
    wall([
      { outline, y: bottom },
      { outline, y: top },
    ]),
    ...cuts.map((cut) =>
      wall(
        [
          { outline: cut, y: bottom },
          { outline: cut, y: top },
        ],
        "inside",
      ),
    ),
  ];
}
