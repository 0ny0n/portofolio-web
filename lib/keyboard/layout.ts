/** Distance between two keys in millimetres. The whole model uses real sizes. */
export const UNIT = 19.05;
/** The key field in units. */
export const FIELD = { width: 16, depth: 6.25 };

export type Ink = "yellow" | "pink" | "violet" | "teal" | "orange";
export type SwitchKind = "y2" | "silent";

export type Key = {
  /** The same name as KeyboardEvent.code, so a real keyboard can press it. */
  code: string;
  /** What the key is called in the caption. */
  name: string;
  /** One or two lines of text, or the name of a drawn sign. */
  legend: string[];
  ink: Ink;
  /** Left edge, back edge and width in units. */
  x: number;
  z: number;
  width: number;
  /** 0 for the F keys to 5 for the row with the spacebar. */
  row: number;
  switchKind: SwitchKind;
};

type Entry = [code: string, legend: string, ink: Ink, width?: number];

/** Numbers are gaps in units. A legend in brackets is a drawn sign. */
const ROWS: { z: number; keys: (Entry | number)[] }[] = [
  {
    z: 0,
    keys: [
      ["Escape", "[escape]", "teal"],
      0.25,
      ["F1", "F1", "violet"],
      ["F2", "F2", "teal"],
      ["F3", "F3", "pink"],
      ["F4", "F4", "yellow"],
      0.25,
      ["F5", "F5", "violet"],
      ["F6", "F6", "teal"],
      ["F7", "F7", "yellow"],
      ["F8", "F8", "orange"],
      0.25,
      ["F9", "F9", "teal"],
      ["F10", "F10", "violet"],
      ["F11", "F11", "yellow"],
      ["F12", "F12", "pink"],
      0.25,
      ["Delete", "Delete", "pink"],
      ["Home", "Home", "teal"],
    ],
  },
  {
    z: 1.25,
    keys: [
      ["Backquote", "~ `", "violet"],
      ["Digit1", "! 1", "orange"],
      ["Digit2", "@ 2", "pink"],
      ["Digit3", "# 3", "yellow"],
      ["Digit4", "$ 4", "violet"],
      ["Digit5", "% 5", "teal"],
      ["Digit6", "^ 6", "yellow"],
      ["Digit7", "& 7", "pink"],
      ["Digit8", "* 8", "teal"],
      ["Digit9", "( 9", "violet"],
      ["Digit0", ") 0", "yellow"],
      ["Minus", "_ -", "teal"],
      ["Equal", "+ =", "orange"],
      ["Backspace", "[left]", "yellow", 2],
      ["End", "End", "yellow"],
    ],
  },
  {
    z: 2.25,
    keys: [
      ["Tab", "[tab]", "orange", 1.5],
      ["KeyQ", "Q", "violet"],
      ["KeyW", "W", "teal"],
      ["KeyE", "E", "orange"],
      ["KeyR", "R", "pink"],
      ["KeyT", "T", "violet"],
      ["KeyY", "Y", "orange"],
      ["KeyU", "U", "violet"],
      ["KeyI", "I", "yellow"],
      ["KeyO", "O", "teal"],
      ["KeyP", "P", "pink"],
      ["BracketLeft", "{ [", "violet"],
      ["BracketRight", "} ]", "pink"],
      ["Backslash", "| \\", "teal", 1.5],
      ["PageUp", "PgUp", "orange"],
    ],
  },
  {
    z: 3.25,
    keys: [
      ["CapsLock", "[lock]", "teal", 1.75],
      ["KeyA", "A", "yellow"],
      ["KeyS", "S", "violet"],
      ["KeyD", "D", "yellow"],
      ["KeyF", "F", "orange"],
      ["KeyG", "G", "pink"],
      ["KeyH", "H", "teal"],
      ["KeyJ", "J", "pink"],
      ["KeyK", "K", "orange"],
      ["KeyL", "L", "violet"],
      ["Semicolon", ": ;", "yellow"],
      ["Quote", "\" '", "teal"],
      ["Enter", "[enter]", "violet", 2.25],
      ["PageDown", "PgDn", "violet"],
    ],
  },
  {
    z: 4.25,
    keys: [
      ["ShiftLeft", "[shift]", "violet", 2.25],
      ["KeyZ", "Z", "orange"],
      ["KeyX", "X", "pink"],
      ["KeyC", "C", "teal"],
      ["KeyV", "V", "violet"],
      ["KeyB", "B", "yellow"],
      ["KeyN", "N", "orange"],
      ["KeyM", "M", "violet"],
      ["Comma", "< ,", "teal"],
      ["Period", "> .", "pink"],
      ["Slash", "? /", "orange"],
      ["ShiftRight", "[shift]", "yellow", 1.75],
      ["ArrowUp", "[up]", "teal"],
    ],
  },
  {
    z: 5.25,
    keys: [
      ["ControlLeft", "Ctrl", "yellow", 1.25],
      ["MetaLeft", "Code", "pink", 1.25],
      ["AltLeft", "Alt", "teal", 1.25],
      ["Space", "", "yellow", 6.25],
      ["Fn", "Fn", "pink", 1.25],
      ["ControlRight", "Ctrl", "teal", 1.25],
      0.5,
      ["ArrowLeft", "[left]", "pink"],
      ["ArrowDown", "[down]", "orange"],
      ["ArrowRight", "[right]", "yellow"],
    ],
  },
];

/** The quiet switches: the number row, the sides and the bottom corners. */
const SILENT = new Set(
  [
    "Escape Delete Home",
    "Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9",
    "Digit0 Minus Equal Backspace",
    "Tab CapsLock ShiftLeft",
    "ControlLeft MetaLeft AltLeft Fn ControlRight",
    "ArrowLeft ArrowDown ArrowRight ArrowUp",
    "PageDown PageUp End",
  ]
    .join(" ")
    .split(" "),
);

const nameKey = (code: string) =>
  code
    .replace(/^(Key|Digit)/, "")
    .replace("Meta", "Win")
    .replace("Backquote", "`")
    .replace(/(?<=[a-z])(?=[A-Z])/g, " ");

export const KEYS: Key[] = ROWS.flatMap(({ z, keys }, row) => {
  let x = 0;
  return keys.flatMap((entry) => {
    if (typeof entry === "number") {
      x += entry;
      return [];
    }
    const [code, legend, ink, width = 1] = entry;
    const key: Key = {
      code,
      name: nameKey(code),
      legend: legend.split(" "),
      ink,
      x,
      z,
      width,
      row,
      switchKind: SILENT.has(code) ? "silent" : "y2",
    };
    x += width;
    return [key];
  });
});

/** The middle of a key in millimetres, seen from the middle of the board. */
export const keyCenter = ({ x, z, width }: Key) => ({
  x: (x + width / 2 - FIELD.width / 2) * UNIT,
  z: (z + 0.5 - FIELD.depth / 2) * UNIT,
});

/** How far the stabilizers sit from the middle of a wide key, in millimetres. */
export const stabilizerReach = ({ width }: Key) =>
  width >= 6 ? 50 : width >= 2 ? 11.94 : 0;
