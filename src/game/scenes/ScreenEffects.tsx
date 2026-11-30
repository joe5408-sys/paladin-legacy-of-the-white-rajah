/**
 * HD-2D screen effects (Graphics: Full only): tilt-shift blur at the top and
 * bottom of the screen, bloom on bright light sources, a soft vignette and a
 * mild warm grade. The UI is HTML over the canvas, so it is never blurred.
 */
import { Bloom, BrightnessContrast, EffectComposer, HueSaturation, TiltShift2, Vignette } from '@react-three/postprocessing';
import { useSettings } from '../settings/settings';

export function ScreenEffects() {
  const full = useSettings((s) => s.graphics === 'full');
  if (!full) return null;
  return (
    <EffectComposer multisampling={0}>
      {/* Sharp along the middle of the screen, where the player is; blurred towards top and bottom. */}
      <TiltShift2 blur={0.12} taper={0.6} start={[0, 0.5]} end={[1, 0.5]} samples={8} />
      <Bloom luminanceThreshold={0.85} luminanceSmoothing={0.2} intensity={0.7} mipmapBlur />
      <HueSaturation saturation={0.08} />
      <BrightnessContrast contrast={0.06} />
      <Vignette offset={0.3} darkness={0.45} />
    </EffectComposer>
  );
}

/** Shadow-map size for a scene light: full size in Full, half in Light. */
export function useShadowMapSize(full: number): number {
  return useSettings((s) => (s.graphics === 'full' ? full : full / 2));
}
