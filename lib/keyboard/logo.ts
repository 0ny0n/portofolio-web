/**
 * The rain cloud on the back of the case, traced from the real one. It is in
 * millimetres, with the edge of the mirror at y = 0 and the mirror above it.
 */
type Arc = [x: number, y: number, radius: number, from: number, to: number];

/** Every line is open at the bottom, where the rain falls. */
const FRONT_CLOUD: Arc[] = [
  [-13.33, 3.96, 5.91, 1.55, 4.59],
  [-6.6, -1.75, 7.46, -3.12, -0.52],
  [1.14, -1.75, 3.92, -1.9, -0.02],
  [3.92, 3.98, 5.91, -1.38, 1.64],
];
/** Only the part that shows from behind the other cloud. */
const BACK_CLOUD: Arc[] = [
  [-2.53, -7.96, 2.76, -2.55, -0.86],
  [5.79, -6.89, 7.24, -2.69, 0.07],
  [12.13, -0.65, 5.8, -1.42, 1.67],
];
const RAIN = [
  { y: 10.6, from: -10.1, drops: 4 },
  { y: 14.5, from: -13.5, drops: 5 },
  { y: 18.4, from: -13.9, drops: 4 },
];
const DROP_STEP = 3.28;
const GROOVE = 1.55;

const ARC_STEPS = 14;
const follow = (arcs: Arc[], grow = 0) =>
  arcs.flatMap(([x, y, radius, from, to]) =>
    Array.from({ length: ARC_STEPS + 1 }, (_, step) => {
      const angle = from + ((to - from) * step) / ARC_STEPS;
      const reach = radius + grow;
      return [x + reach * Math.cos(angle), y + reach * Math.sin(angle)];
    }),
  );

export const LOGO = {
  groove: GROOVE,
  lines: [follow(BACK_CLOUD), follow(FRONT_CLOUD)],
  drops: RAIN.flatMap(({ y, from, drops }) =>
    Array.from({ length: drops }, (_, index) => {
      const x = from + index * DROP_STEP;
      return [
        [x - 0.8, y + 1.05],
        [x + 0.8, y - 1.05],
      ];
    }),
  ),
  /** The metal inside both clouds, which covers a part of the mirror. */
  island: follow(
    [...FRONT_CLOUD.slice(0, 2), ...BACK_CLOUD],
    GROOVE / 2,
  ).filter(([, y]) => y < 0.4),
};
