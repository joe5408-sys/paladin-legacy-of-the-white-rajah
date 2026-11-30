/**
 * Touch support. The on-screen controls work by sending the same keyboard
 * events a player would type, so every existing listener (movement, the action
 * key, menus, battles, pause) works on touch screens without changes.
 */
import { useSyncExternalStore } from 'react';

function send(type: 'keydown' | 'keyup', code: string) {
  window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true }));
}

/** Holds a key down (e.g. a movement direction while the joystick is pushed). */
export function pressKey(code: string): void {
  send('keydown', code);
}

export function releaseKey(code: string): void {
  send('keyup', code);
}

/** A single press and release (E to interact, Escape for the menu). */
export function tapKey(code: string): void {
  send('keydown', code);
  send('keyup', code);
}

// ── Is this a touch screen? ──────────────────────────────
// True on devices whose main pointer is coarse (phones, tablets), or as soon as
// the player touches the screen on any device (e.g. a laptop with a touchscreen).

let touched = false;
const listeners = new Set<() => void>();
const coarse = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

if (typeof window !== 'undefined') {
  window.addEventListener(
    'touchstart',
    () => {
      if (touched) return;
      touched = true;
      listeners.forEach((l) => l());
    },
    { passive: true, capture: true },
  );
}

export function isTouchDevice(): boolean {
  return touched || coarse();
}

/** React hook: whether to show touch controls and touch wording. */
export function useTouchDevice(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    isTouchDevice,
    () => false,
  );
}

/** Analog stick reading: ground direction (unit length), walk speed scale, and whether to run. */
export interface StickReading {
  x: number;
  z: number;
  scale: number;
  running: boolean;
}

const DEAD_ZONE = 0.25; // of the stick radius
const FULL_WALK = 0.7; // tilt for full walking speed
const RUN_TILT = 0.9; // tilt for running

/** Reads a joystick offset (screen pixels, +y is down) of a stick with `radius`; null inside the dead zone. */
export function joystickVector(dx: number, dy: number, radius: number): StickReading | null {
  const tilt = Math.min(1, Math.hypot(dx, dy) / radius);
  if (tilt < DEAD_ZONE) return null;
  const len = Math.hypot(dx, dy);
  const scale = Math.min(1, 0.4 + (0.6 * (tilt - DEAD_ZONE)) / (FULL_WALK - DEAD_ZONE));
  return { x: dx / len, z: dy / len, scale, running: tilt >= RUN_TILT };
}

/** The on-screen joystick's current reading (null when not pushed). Read by the player every frame. */
export const touchStick: { current: StickReading | null } = { current: null };

/** Lets go of the stick when the window loses focus: no pointerup arrives then, and Adrian would keep walking. */
export function releaseStickOnBlur(win: Pick<EventTarget, 'addEventListener'>) {
  win.addEventListener('blur', () => void (touchStick.current = null));
}
if (typeof window !== 'undefined') releaseStickOnBlur(window);
