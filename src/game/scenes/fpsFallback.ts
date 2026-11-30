/**
 * Automatic fallback from Full to Light graphics when play is too slow.
 * Judged once, on the first 5 seconds of exploring (scene loads, fades and
 * battles don't count), and never when the player chose Full by hand.
 */
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import { gameStore } from '../core/gameStore';
import { settingsStore } from '../settings/settings';

const JUDGE_AFTER_MS = 5000;
const MIN_FPS = 30;
/** Frames right after entering exploration are skipped: the first ones after a scene load are slow. */
const SETTLE_MS = 2000;

/** Frame times in ms. True when 5 s of them average under 30 FPS and the player didn't choose Full. */
export function shouldFallBack(frameMs: number[], manuallyChosen: boolean): boolean {
  const total = frameMs.reduce((a, b) => a + b, 0);
  if (manuallyChosen || total < JUDGE_AFTER_MS) return false;
  return frameMs.length / (total / 1000) < MIN_FPS;
}

/** When the fallback fired (for the notice), or null. */
export const fallbackNotice = createStore<{ at: number | null }>()(() => ({ at: null }));
export const useFallbackNotice = () => useStore(fallbackNotice, (s) => s.at);

/** A frame longer than this is a stall (a hidden tab, a scene load), not a measure of speed. */
const STALL_S = 0.25;

export interface Watch {
  samples: number[];
  exploringSince: number | null;
  decided: boolean;
}
export interface Frame {
  /** Exploring, on the game screen, not paused. */
  exploring: boolean;
  /** The tab is hidden. */
  hidden: boolean;
  /** Seconds since the last frame. */
  delta: number;
  /** ms timestamp. */
  now: number;
}
export const newWatch = (): Watch => ({ samples: [], exploringSince: null, decided: false });

/**
 * One frame of the watcher. Counts frames only while exploring, after a 2 s
 * settling period; a stall (hidden tab, very long frame) restarts the settling
 * period and is never counted. Decides once.
 */
export function watchFrame(w: Watch, f: Frame, manuallyChosen: boolean): 'wait' | 'smooth' | 'fallback' | 'done' {
  if (w.decided) return 'done';
  if (!f.exploring || f.hidden || f.delta > STALL_S) {
    w.exploringSince = null;
    return 'wait';
  }
  w.exploringSince ??= f.now;
  if (f.now - w.exploringSince < SETTLE_MS) return 'wait';
  w.samples.push(f.delta * 1000);
  if (w.samples.reduce((a, b) => a + b, 0) < JUDGE_AFTER_MS) return 'wait';
  w.decided = true;
  return shouldFallBack(w.samples, manuallyChosen) ? 'fallback' : 'smooth';
}

/** Inside the Canvas: watches frames while exploring in Full, and falls back once if play is too slow. */
export function FpsWatcher() {
  const watch = useRef(newWatch());
  useFrame((_, delta) => {
    const settings = settingsStore.getState();
    if (settings.graphics !== 'full') return;
    const g = gameStore.getState();
    const frame = {
      exploring: g.screen === 'game' && g.mode === 'explore' && !g.paused,
      hidden: document.hidden,
      delta,
      now: performance.now(),
    };
    if (watchFrame(watch.current, frame, settings.graphicsChosen) === 'fallback') {
      settings.update({ graphics: 'light' });
      fallbackNotice.setState({ at: Date.now() });
    }
  });
  return null;
}
