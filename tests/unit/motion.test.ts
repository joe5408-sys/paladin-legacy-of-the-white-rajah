/** Movement and feel: eased velocity, run speed and facing. */
import { describe, expect, it } from 'vitest';
import { cameraLead, easeVelocity, facingFor, targetVelocity } from '../../src/game/player/motion';

const speed = (v: { x: number; z: number }) => Math.hypot(v.x, v.z);
function run(v: { x: number; z: number }, target: { x: number; z: number }, seconds: number, dt = 1 / 60) {
  for (let t = 0; t < seconds - 1e-9; t += dt) v = easeVelocity(v, target, dt);
  return v;
}

describe('easeVelocity', () => {
  const walkEast = targetVelocity({ x: 1, z: 0 }, 1, false);

  it('reaches nearly full walking speed in about a tenth of a second', () => {
    const s = speed(run({ x: 0, z: 0 }, walkEast, 0.1));
    expect(s).toBeGreaterThanOrEqual(0.9 * 3.2);
    expect(s).toBeLessThanOrEqual(3.2);
  });

  it('stops a little quicker than it starts', () => {
    expect(speed(run(walkEast, { x: 0, z: 0 }, 0.08))).toBeLessThanOrEqual(0.1 * 3.2);
  });

  it('never overshoots, even on long frames', () => {
    let v = { x: 0, z: 0 };
    for (let i = 0; i < 20; i++) {
      v = easeVelocity(v, walkEast, 0.1);
      expect(v.x).toBeLessThanOrEqual(walkEast.x);
    }
  });
});

describe('targetVelocity', () => {
  it('runs at 1.7 times walking speed', () => {
    expect(targetVelocity({ x: 1, z: 0 }, 1, true).x).toBeCloseTo(5.44, 6);
  });

  it('stands still with no direction', () => {
    expect(targetVelocity(null, 1, true)).toEqual({ x: 0, z: 0 });
  });
});

describe('facingFor', () => {
  it('shows the side view on diagonals', () => {
    expect(facingFor({ x: 1, z: -1 }, 'south')).toBe('east');
    expect(facingFor({ x: -1, z: 1 }, 'north')).toBe('west');
  });

  it('faces up or down when mostly moving vertically', () => {
    expect(facingFor({ x: 0.2, z: -1 }, 'south')).toBe('north');
  });

  it('does not flicker when a thumb wobbles near the diagonal', () => {
    expect(facingFor({ x: 0.55, z: -1 }, 'north')).toBe('north');
    expect(facingFor({ x: 0.45, z: -1 }, 'east')).toBe('east');
  });

  it('keeps the last facing when nearly still', () => {
    expect(facingFor({ x: 0, z: 0 }, 'west')).toBe('west');
  });
});

describe('cameraLead', () => {
  it('looks about a third of a second ahead', () => {
    const l = cameraLead({ x: 3.2, z: 0 });
    expect(l.x).toBeCloseTo(0.96, 6);
    expect(l.z).toBe(0);
  });

  it('caps the lead when running', () => {
    expect(cameraLead({ x: 5.44, z: 0 }).x).toBeCloseTo(1.2, 6);
  });
});
