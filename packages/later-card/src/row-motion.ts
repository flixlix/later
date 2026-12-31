const EASE_OUT = "cubic-bezier(0.25, 1, 0.5, 1)";
const ENTER_MS = 250;
const LEAVE_MS = 200;

const running = new WeakMap<HTMLElement, Animation>();

const prefersReducedMotion = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const FOLDED: Keyframe = {
  height: "0px",
  minHeight: "0px",
  marginTop: "0px",
  marginBottom: "0px",
  borderTopWidth: "0px",
  opacity: 0,
};

const shapeOf = (element: HTMLElement): Keyframe => {
  const { height, marginTop, marginBottom, borderTopWidth, opacity } = getComputedStyle(element);
  return { height, minHeight: "0px", marginTop, marginBottom, borderTopWidth, opacity };
};

function animate(
  element: HTMLElement,
  from: Keyframe,
  to: Keyframe,
  timing: KeyframeAnimationOptions
): Animation {
  const keyframes = prefersReducedMotion()
    ? [{ opacity: from.opacity }, { opacity: to.opacity }]
    : [
        { ...from, overflow: "hidden" },
        { ...to, overflow: "hidden" },
      ];
  const animation = element.animate(keyframes, { easing: EASE_OUT, ...timing });
  running.set(element, animation);
  return animation;
}

/** Unfolds `element` to its own height; from where it is if it was folding away. */
export function enter(element: HTMLElement): void {
  const interrupted = running.get(element);
  const from = interrupted ? shapeOf(element) : FOLDED;
  interrupted?.cancel();
  const animation = animate(element, from, shapeOf(element), { duration: ENTER_MS });
  animation.onfinish = () => running.delete(element);
}

/** Folds `element` away after `delay` ms, from where it is, and keeps it folded. */
export function leave(element: HTMLElement, delay: number, onGone: () => void): void {
  const from = shapeOf(element);
  running.get(element)?.cancel();
  const animation = animate(element, from, FOLDED, {
    duration: LEAVE_MS,
    delay,
    fill: "both",
  });
  animation.onfinish = onGone;
}

export const fadeIn = (element: HTMLElement): void => {
  element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: LEAVE_MS, easing: "ease" });
};
