/**
 * Touch controls: the analog joystick (movement and feel, 2026-11-30). The other
 * on-screen buttons send ordinary key events, covered by the existing tests.
 */
import { describe, expect, it } from 'vitest';
import { joystickVector, releaseStickOnBlur, touchStick } from '../../src/game/input/touch';

const R = 50; // stick radius in screen pixels
const at = (tilt: number, angle = 0) => joystickVector(Math.cos(angle) * tilt * R, Math.sin(angle) * tilt * R, R);

describe('joystickVector', () => {
  it('ignores small movements inside the dead zone', () => {
    expect(at(0)).toBeNull();
    expect(at(0.2)).toBeNull();
  });

  it('walks slowly on a small push', () => {
    const v = at(0.5)!;
    expect(v.scale).toBeGreaterThan(0.4);
    expect(v.scale).toBeLessThan(1);
    expect(v.running).toBe(false);
  });

  it('walks at full speed on a normal push (the phone test pushes 80 %)', () => {
    expect(at(0.8)).toMatchObject({ scale: 1, running: false });
  });

  it('runs at nearly full tilt', () => {
    expect(at(0.95)!.running).toBe(true);
  });

  it('maps screen-down to south (+z) and keeps diagonals', () => {
    expect(at(0.8, Math.PI / 2)!.z).toBeCloseTo(1, 6);
    const d = at(0.8, Math.PI / 4)!;
    expect(d.x).toBeCloseTo(Math.SQRT1_2, 6);
    expect(d.z).toBeCloseTo(Math.SQRT1_2, 6);
  });
});

describe('touchStick', () => {
  it('lets go when the window loses focus (a phone call, an app switch)', () => {
    const win = new EventTarget();
    releaseStickOnBlur(win);
    touchStick.current = at(0.95);
    win.dispatchEvent(new Event('blur'));
    expect(touchStick.current).toBeNull();
  });
});
