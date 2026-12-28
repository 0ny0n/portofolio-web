import type Lenis from "lenis";
import type { VirtualScrollData } from "lenis";
import { SECTIONS } from "@/lib/sections";

/** How far you have to push past the edge of a section before the page turns. */
const PUSH_PX = 36;
/** After reaching an edge or landing on a section, input rests this long. */
const REST_MS = 320;
/** Pauses that separate two spins of a mouse wheel, or two trackpad swipes. */
const NOTCH_GAP_MS = 90;
const SWIPE_GAP_MS = 130;
const LONG_GAP_MS = 400;

const LAST = SECTIONS.length - 1;

/** Scroll positions where a section starts and where its last screen ends. */
export function sectionRange(index: number) {
  const top = (at: number) =>
    window.scrollY +
    (document.getElementById(SECTIONS[at].id)?.getBoundingClientRect().top ?? 0);
  const limit = document.documentElement.scrollHeight - window.innerHeight;
  const start = index === 0 ? 0 : Math.min(top(index), limit);
  const end = index === LAST ? limit : top(index + 1) - window.innerHeight;
  return { start, end: Math.max(start, end) };
}

/**
 * The next section takes over at half the screen, but the previous one only
 * returns at 65%, so small scrolls around a boundary don't switch back and forth.
 */
export function findSection(current: number) {
  const { innerHeight, scrollY } = window;
  const start = (index: number) => sectionRange(index).start - scrollY;
  let index = current;
  while (index < LAST && start(index + 1) <= innerHeight * 0.5) index++;
  while (index > 0 && start(index) > innerHeight * 0.65) index--;
  return index;
}

/** Whether the element under the pointer still has its own text to scroll. */
function scrollsItself(target: EventTarget | null, delta: number) {
  const box = target instanceof Element ? target.closest("textarea") : null;
  if (!box) return false;
  return delta > 0
    ? box.scrollTop + box.clientHeight < box.scrollHeight - 1
    : box.scrollTop > 0;
}

type Options = {
  lenis: () => Lenis;
  current: () => number;
  /** Whether a page turn is already running. */
  isTurning: () => boolean;
  turnTo: (index: number) => void;
};

/**
 * Keeps the wheel and keyboard inside the current section, and turns the page
 * when someone pushes past its edge.
 */
export function createPager({ lenis, current, isTurning, turnTo }: Options) {
  let push = 0;
  let isPushing = false;
  let restUntil = 0;
  let hasLanded = false;
  let last = { time: 0, delta: 0 };

  const rest = () => {
    push = 0;
    isPushing = false;
    restUntil = performance.now() + REST_MS;
  };

  /** Call after a page turn. The rest of the gesture that caused it is ignored. */
  const land = () => {
    rest();
    hasLanded = true;
  };

  /**
   * A trackpad keeps sending shrinking deltas after the fingers lift, and a busy
   * page can hold some back. So a short pause only counts as a new swipe when
   * the push did not get weaker.
   */
  const isNewPush = (event: Event, delta: number) => {
    const previous = last;
    last = { time: event.timeStamp, delta };
    if (event instanceof KeyboardEvent) return !event.repeat;
    if (Math.sign(delta) !== Math.sign(previous.delta)) return true;

    const gap = last.time - previous.time;
    const isNotchedWheel =
      "wheelDeltaY" in event && Number(event.wheelDeltaY) % 120 === 0;
    if (isNotchedWheel) return gap > NOTCH_GAP_MS;

    const strength = Math.abs(delta);
    const before = Math.abs(previous.delta);
    return (
      gap > LONG_GAP_MS ||
      (gap > SWIPE_GAP_MS && strength >= before) ||
      strength > before * 1.3 + 3
    );
  };

  /** The section this input should turn to, or null to stay on this one. */
  const findTurn = (event: Event, delta: number, isNew: boolean) => {
    if (event instanceof KeyboardEvent) {
      if (event.key === "Home" && current() > 0) return 0;
      if (event.key === "End" && current() < LAST) return LAST;
    }
    const isSettled = Math.abs(lenis().scroll - lenis().targetScroll) < 40;
    if (!isSettled || performance.now() < restUntil) return null;
    if (isNew) isPushing = true;
    if (!isPushing) return null;
    push = Math.sign(push) === Math.sign(delta) ? push + delta : delta;
    const next = current() + Math.sign(delta);
    return Math.abs(push) >= PUSH_PX && next >= 0 && next <= LAST ? next : null;
  };

  /** Lenis runs this before every scroll. Returning false keeps the page still. */
  function handle(data: VirtualScrollData) {
    const { event, deltaX, deltaY: delta } = data;
    if (event.type.startsWith("touch") || event.ctrlKey) return true;
    const isNew = isNewPush(event, delta);
    if (isNew && performance.now() >= restUntil) hasLanded = false;

    if (!isTurning() && !hasLanded) {
      if (scrollsItself(event.target, delta)) return true;
      if (!delta || Math.abs(deltaX) > Math.abs(delta)) return true;
      const { start, end } = sectionRange(current());
      const from = lenis().targetScroll;
      const room = delta > 0 ? end - from : from - start;
      const isJump =
        event instanceof KeyboardEvent &&
        (event.key === "Home" || event.key === "End");
      if (room > 1 && !isJump) {
        data.deltaY = Math.sign(delta) * Math.min(Math.abs(delta), room);
        rest();
        return true;
      }
      const turn = findTurn(event, delta, isNew);
      if (turn !== null) turnTo(turn);
      else if (isJump && room > 1) return true;
    }
    if (event.cancelable) event.preventDefault();
    return false;
  }

  return { handle, land };
}
