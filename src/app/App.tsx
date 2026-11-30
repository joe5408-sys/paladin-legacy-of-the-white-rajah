import { Canvas } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { AudioDirector } from '../game/audio/AudioDirector';
import { gameStore, useGame } from '../game/core/gameStore';
import { useActionKey } from '../game/interaction/useActionKey';
import { AutoSave } from '../game/save/AutoSave';
import { SceneView } from '../game/scenes/SceneView';
import { ScreenEffects } from '../game/scenes/ScreenEffects';
import { FpsWatcher, useFallbackNotice } from '../game/scenes/fpsFallback';
import { PLAYTEST } from '../game/playtest/playtest';
import { PlaytestFps } from '../game/playtest/PlaytestFps';
import { useSettings } from '../game/settings/settings';
import { Hud } from '../game/ui/Hud';
import { PauseMenu, usePauseKey } from '../game/ui/PauseMenu';
import { TitleScreen } from '../game/ui/TitleScreen';
import { RotateNotice } from '../game/ui/RotateNotice';
import { TouchControls } from '../game/ui/TouchControls';
import { ErrorBoundary } from './ErrorBoundary';

if (import.meta.env.DEV) {
  // Lets browser checks and future e2e tests inspect game state.
  (window as unknown as Record<string, unknown>).__PALADIN_STORE__ = gameStore;
}

export function App() {
  const screen = useGame((s) => s.screen);
  const full = useSettings((s) => s.graphics === 'full');
  useActionKey();
  usePauseKey();

  return (
    <div className="game-shell">
      <div className="game-frame">
        <AudioDirector />
        <ErrorBoundary>
          {screen === 'title' ? (
            <TitleScreen />
          ) : (
            <>
              <Canvas
                orthographic
                shadows={{ type: THREE.PCFShadowMap }}
                dpr={full ? [1, 2] : 1}
                camera={{ near: 0.1, far: 100, position: [0, 15, 15] }}
                gl={{ antialias: true }}
              >
                <SceneView />
                <ScreenEffects />
                <FpsWatcher />
                {PLAYTEST && <PlaytestFps />}
              </Canvas>
              <GraphicsNotice />
              <Hud />
              <TouchControls />
              <AutoSave />
              <PauseMenu />
            </>
          )}
        </ErrorBoundary>
      </div>
      <RotateNotice />
    </div>
  );
}

/** Shown for a few seconds when slow play switched Graphics to Light. */
function GraphicsNotice() {
  const at = useFallbackNotice();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (at === null) return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 6000);
    return () => clearTimeout(t);
  }, [at]);
  return visible ? (
    <div className="graphics-notice pixel-panel" data-testid="graphics-notice" role="status">
      Graphics set to Light for smoother play. Change it in Settings.
    </div>
  ) : null;
}
