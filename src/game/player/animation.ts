import { IDLE_FPS, WALK_FPS } from '../core/constants';

/** Contact A, passing, contact B, passing: four distinct poses, the body dipping on contacts. */
const WALK_CYCLE = [2, 4, 3, 5] as const;
const IDLE_CYCLE = [0, 0, 0, 1] as const; // mostly still, occasional breath

/** Sprite-sheet column. While moving, `stateTime` is the walk phase (seconds at walking speed); otherwise seconds standing. */
export function frameColumn(moving: boolean, stateTime: number): number {
  if (moving) return WALK_CYCLE[Math.floor(stateTime * WALK_FPS) % WALK_CYCLE.length];
  return IDLE_CYCLE[Math.floor(stateTime * IDLE_FPS) % IDLE_CYCLE.length];
}
