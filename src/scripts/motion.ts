// "Pause animations" (WCAG 2.2.2 Pause, Stop, Hide): a visitor can stop everything that moves on its own.
// State: <html data-motion="paused">, kept in sessionStorage for the visit (a new tab starts with animations on).
// An inline script in BaseLayout's <head> restores it before the first paint, so nothing starts moving first.
// What reacts to it:
//   CSS — global.css → "Paused animations": CSS animations finish at once (marquees stand still, lines show drawn),
//         the scroll parallax is off;
//   JS  — anything that animates from a script (slider autoplay, counters, GSAP) checks isMotionPaused()
//         and listens with onMotionChange().
// The button is ui/MotionToggle (data-motion-toggle); it is hidden when the system "reduce motion" setting is on:
// then the animations are already off.

const STORAGE_KEY = 'motion';
const EVENT = 'motion-change';

export const isMotionPaused = (): boolean => document.documentElement.dataset.motion === 'paused';

export function setMotionPaused(paused: boolean): void {
  if (paused) document.documentElement.dataset.motion = 'paused';
  else delete document.documentElement.dataset.motion;
  try {
    if (paused) sessionStorage.setItem(STORAGE_KEY, 'paused');
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage blocked (private mode): the choice lasts until the page is left
  }
  document.dispatchEvent(new CustomEvent(EVENT, { detail: paused }));
}

/** Calls back with the new state whenever the visitor pauses or plays the animations */
export function onMotionChange(callback: (paused: boolean) => void): void {
  document.addEventListener(EVENT, (event) => callback((event as CustomEvent<boolean>).detail));
}

/** Wires every [data-motion-toggle] button: a click flips the state; the label is switched by CSS */
export function initMotionToggle(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-motion-toggle]').forEach((button) => {
    if (button.dataset.motionReady) return;
    button.dataset.motionReady = 'true';
    button.addEventListener('click', () => setMotionPaused(!isMotionPaused()));
  });
}
