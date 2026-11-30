/**
 * Graphics upgrade, Task 3: Full switches to Light once when play is too slow.
 */
import { describe, expect, it } from 'vitest';
import { shouldFallBack } from '../../src/game/scenes/fpsFallback';

const frames = (count: number, ms: number) => Array.from({ length: count }, () => ms);

describe('shouldFallBack', () => {
  it('falls back after 5 s averaging under 30 FPS', () => {
    expect(shouldFallBack(frames(120, 50), false)).toBe(true); // 6 s at 20 FPS
  });
  it('stays in Full when play is smooth', () => {
    expect(shouldFallBack(frames(360, 20), false)).toBe(false); // 7 s at 50 FPS
  });
  it('waits for 5 s of samples before judging', () => {
    expect(shouldFallBack(frames(50, 50), false)).toBe(false); // 2.5 s
  });
  it('never overrides a choice the player made by hand', () => {
    expect(shouldFallBack(frames(120, 50), true)).toBe(false);
  });
  it('treats exactly 30 FPS as smooth enough', () => {
    expect(shouldFallBack(frames(180, 1000 / 30), false)).toBe(false);
  });
});
