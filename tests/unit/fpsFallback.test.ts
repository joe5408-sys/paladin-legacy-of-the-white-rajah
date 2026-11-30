/**
 * Graphics upgrade, Task 3: Full switches to Light once when play is too slow.
 */
import { describe, expect, it } from 'vitest';
import { newWatch, shouldFallBack, watchFrame } from '../../src/game/scenes/fpsFallback';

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

describe('watchFrame (the per-frame step of the fallback watcher)', () => {
  const explore = (delta: number, now: number, extra: Partial<Parameters<typeof watchFrame>[1]> = {}) => ({ exploring: true, hidden: false, delta, now, ...extra });
  /** Feeds frames of `ms` each, from `start`, and returns the first verdict that isn't 'wait'. */
  function run(w: ReturnType<typeof newWatch>, start: number, count: number, ms: number) {
    let first: ReturnType<typeof watchFrame> = 'wait';
    for (let i = 0; i < count; i++) {
      const v = watchFrame(w, explore(ms / 1000, start + i * ms), false);
      if (first === 'wait') first = v;
    }
    return first;
  }

  it('ignores the first 2 s after entering exploration, then judges once', () => {
    const w = newWatch();
    expect(run(w, 0, 100, 20)).toBe('wait'); // 2 s settling
    expect(run(w, 2000, 260, 20)).toBe('smooth'); // 5.2 s at 50 FPS
    expect(watchFrame(w, explore(0.2, 99999), false)).toBe('done');
  });

  it('a hidden tab or one very long frame is not counted, and restarts the settling period', () => {
    const w = newWatch();
    run(w, 0, 100, 16);
    run(w, 1600, 180, 16); // 2.9 s of smooth play
    expect(watchFrame(w, explore(4, 7000), false)).toBe('wait'); // back from another tab after 4 s
    expect(watchFrame(w, explore(0.016, 7016, { hidden: true }), false)).toBe('wait');
    expect(w.samples.reduce((a, b) => a + b, 0)).toBeLessThan(3000); // the gap was not recorded
    expect(run(w, 8000, 125, 16)).toBe('wait'); // settling again
    expect(run(w, 10000, 200, 16)).toBe('smooth'); // ends smooth, never 'fallback'
  });

  it('falls back when exploring is genuinely slow', () => {
    const w = newWatch();
    run(w, 0, 25, 80);
    expect(run(w, 2000, 70, 80)).toBe('fallback'); // 5.6 s at 12.5 FPS
  });

  it('pauses, dialogue and transitions are not counted', () => {
    const w = newWatch();
    run(w, 0, 100, 20);
    expect(watchFrame(w, { exploring: false, hidden: false, delta: 0.5, now: 2100 }, false)).toBe('wait');
    expect(w.samples).toEqual([]);
  });
});
