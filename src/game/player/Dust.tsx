/**
 * Small dust puffs at Adrian's feet while he runs (movement and feel, 2026-11-30).
 * A fixed pool of pixel sprites, reused; nothing is created per frame.
 */
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { playerTracker } from '../core/playerTracker';

const POOL = 6;
const EVERY_S = 0.15;
const LIFE_S = 0.4;

function puffTexture(): THREE.DataTexture {
  // 4x3 soft pixel cloud: '#' solid, '+' faint, '.' clear.
  const rows = ['.++.', '+##+', '.##.'];
  const data = new Uint8Array(4 * 3 * 4);
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      data.set([214, 196, 160, ch === '#' ? 220 : 110], ((2 - y) * 4 + x) * 4); // rows start at the bottom
    }),
  );
  const tex = new THREE.DataTexture(data, 4, 3, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

const TEXTURE = puffTexture();

export function Dust() {
  const sprites = useRef<(THREE.Sprite | null)[]>([]);
  const ages = useRef<number[]>(Array(POOL).fill(LIFE_S));
  const timer = useRef(0);
  const next = useRef(0);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    timer.current += dt;
    if (playerTracker.running && timer.current >= EVERY_S) {
      timer.current = 0;
      const i = next.current;
      next.current = (i + 1) % POOL;
      ages.current[i] = 0;
      sprites.current[i]?.position.set(playerTracker.x + (Math.random() - 0.5) * 0.2, 0.08, playerTracker.z + 0.1);
    }
    sprites.current.forEach((sp, i) => {
      if (!sp) return;
      const age = (ages.current[i] = Math.min(LIFE_S, ages.current[i] + dt));
      const t = age / LIFE_S;
      sp.visible = t < 1;
      sp.position.y += dt * 0.4; // drifts up
      sp.scale.setScalar(0.35 + t * 0.3);
      (sp.material as THREE.SpriteMaterial).opacity = 0.9 * (1 - t);
    });
  });

  return (
    <>
      {Array.from({ length: POOL }, (_, i) => (
        <sprite key={i} ref={(el) => void (sprites.current[i] = el)} visible={false}>
          <spriteMaterial map={TEXTURE} transparent depthWrite={false} />
        </sprite>
      ))}
    </>
  );
}
