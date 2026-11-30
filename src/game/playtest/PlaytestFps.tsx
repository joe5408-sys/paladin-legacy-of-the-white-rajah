import { useFrame } from '@react-three/fiber';
import { SCENES } from '../../data/scenes';
import { gameStore } from '../core/gameStore';
import { settingsStore } from '../settings/settings';
import { sampleFrame } from './playtest';

/** Inside the Canvas, play-test mode only: measures the frame rate in each place and battle. */
export function PlaytestFps() {
  useFrame((_, delta) => {
    const g = gameStore.getState();
    const playing = !g.paused && !g.chapterCard && (g.mode === 'explore' || g.mode === 'dialogue' || g.mode === 'battle');
    if (!playing || document.hidden) return;
    const place = g.mode === 'battle' && g.battle ? `Battle: ${g.battle.encounter.enemyName}` : SCENES[g.scene].name;
    sampleFrame(place, settingsStore.getState().graphics, delta, Date.now() - g.startedAt);
  });
  return null;
}
