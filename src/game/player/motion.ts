/**
 * Movement feel (2026-11-30): velocity eases toward the input instead of
 * snapping, a run multiplies the speed, and diagonals face sideways.
 */
import { PLAYER_SPEED } from '../core/constants';
import type { Direction } from '../core/input';

type V = { x: number; z: number };

export const RUN_MULTIPLIER = 1.7;
/** Per-second rates of the exponential approach: about 0.1 s to full speed, a bit quicker to stop. */
const ACCEL_RATE = 30;
const STOP_RATE = 40;

export function targetVelocity(dir: V | null, speedScale: number, running: boolean): V {
  if (!dir) return { x: 0, z: 0 };
  const s = PLAYER_SPEED * speedScale * (running ? RUN_MULTIPLIER : 1);
  return { x: dir.x * s, z: dir.z * s };
}

/** Moves `v` toward `target`; frame-rate independent and never overshoots. */
export function easeVelocity(v: V, target: V, dt: number): V {
  const stopping = target.x === 0 && target.z === 0;
  const k = 1 - Math.exp(-(stopping ? STOP_RATE : ACCEL_RATE) * dt);
  return { x: v.x + (target.x - v.x) * k, z: v.z + (target.z - v.z) * k };
}

/** Sprite facing for a velocity: sideways on diagonals, the previous facing when nearly still. */
export function facingFor(v: V, previous: Direction): Direction {
  if (Math.hypot(v.x, v.z) < 0.05) return previous;
  // A little hysteresis, so a wobbling thumb near the diagonal doesn't flip the sprite every frame.
  const sideways = previous === 'east' || previous === 'west';
  if (Math.abs(v.x) >= (sideways ? 0.4 : 0.6) * Math.abs(v.z)) return v.x > 0 ? 'east' : 'west';
  return v.z > 0 ? 'south' : 'north';
}

const LEAD_SECONDS = 0.3;
const MAX_LEAD = 1.2;

/** How far ahead of a moving target the camera looks: about 0.3 s of travel, at most 1.2 units. */
export function cameraLead(v: V): V {
  const x = v.x * LEAD_SECONDS;
  const z = v.z * LEAD_SECONDS;
  const len = Math.hypot(x, z);
  return len > MAX_LEAD ? { x: (x / len) * MAX_LEAD, z: (z / len) * MAX_LEAD } : { x, z };
}
