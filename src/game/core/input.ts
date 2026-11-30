/**
 * Four-direction keyboard input.
 * The most recently pressed direction wins, which feels natural when the
 * player rolls from one key to another without lifting the first.
 */

export type Direction = 'north' | 'south' | 'east' | 'west';

const KEY_TO_DIRECTION: Record<string, Direction> = {
  KeyW: 'north',
  ArrowUp: 'north',
  KeyS: 'south',
  ArrowDown: 'south',
  KeyA: 'west',
  ArrowLeft: 'west',
  KeyD: 'east',
  ArrowRight: 'east',
};

export function directionForKey(code: string): Direction | undefined {
  return KEY_TO_DIRECTION[code];
}

/** Ground-plane unit vector for each direction. North is away from the camera (-Z). */
export const DIRECTION_VECTORS: Record<Direction, { x: number; z: number }> = {
  north: { x: 0, z: -1 },
  south: { x: 0, z: 1 },
  east: { x: 1, z: 0 },
  west: { x: -1, z: 0 },
};

/** Four-way direction from one point toward another (dominant axis wins). */
export function directionToward(
  from: { x: number; z: number },
  to: { x: number; z: number },
): Direction {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? 'east' : 'west';
  return dz > 0 ? 'south' : 'north';
}

const RUN_KEYS = new Set(['ShiftLeft', 'ShiftRight']);

/** Tracks held movement keys in press order, and whether a run key (Shift) is held. */
export class DirectionalInput {
  private held: string[] = [];
  private runKeys = new Set<string>();

  /** A run key (Shift) is held. */
  get running(): boolean {
    return this.runKeys.size > 0;
  }

  press(code: string): boolean {
    if (RUN_KEYS.has(code)) {
      this.runKeys.add(code);
      return false; // not a movement key: leave the browser's default alone
    }
    if (!directionForKey(code)) return false;
    if (!this.held.includes(code)) this.held.push(code);
    return true;
  }

  release(code: string): boolean {
    this.runKeys.delete(code);
    const i = this.held.indexOf(code);
    if (i === -1) return false;
    this.held.splice(i, 1);
    return true;
  }

  clear(): void {
    this.held = [];
    this.runKeys.clear();
  }

  /** Unit vector of all held directions (eight-way), or null when idle or they cancel out. */
  vector(): { x: number; z: number } | null {
    let x = 0;
    let z = 0;
    for (const dir of new Set(this.held.map(directionForKey))) {
      if (!dir) continue;
      x += DIRECTION_VECTORS[dir].x;
      z += DIRECTION_VECTORS[dir].z;
    }
    const len = Math.hypot(x, z);
    return len < 1e-6 ? null : { x: x / len, z: z / len };
  }

  /** The active direction, or null when no movement key is held. */
  current(): Direction | null {
    const last = this.held[this.held.length - 1];
    return last ? (directionForKey(last) ?? null) : null;
  }
}
