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

/** Inside the Canvas: samples frame times while exploring in Full, and decides once. */
export function FpsWatcher() {
  const samples = useRef<number[]>([]);
  const exploringSince = useRef<number | null>(null);
  const decided = useRef(false);
  useFrame((_, delta) => {
    if (decided.current || settingsStore.getState().graphics !== 'full') return;
    const g = gameStore.getState();
    const now = performance.now();
    if (g.screen !== 'game' || g.mode !== 'explore' || g.paused) {
      exploringSince.current = null;
      return;
    }
    exploringSince.current ??= now;
    if (now - exploringSince.current < SETTLE_MS) return;
    samples.current.push(delta * 1000);
    const total = samples.current.reduce((a, b) => a + b, 0);
    if (total < JUDGE_AFTER_MS) return;
    decided.current = true;
    if (shouldFallBack(samples.current, settingsStore.getState().graphicsChosen)) {
      settingsStore.getState().update({ graphics: 'light' });
      fallbackNotice.setState({ at: Date.now() });
    }
  });
  return null;
}
