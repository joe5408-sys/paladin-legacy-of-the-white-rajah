/**
 * Small grass tufts and flowers scattered on outdoor ground, to break up the
 * flat plane (Graphics: Full only). Tiny upright pixel sprites, one instanced
 * draw call per scene, kept off paths, buildings and interaction spots.
 */
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Box } from '../core/collision';
import { useSettings } from '../settings/settings';

export interface DetailItem {
  x: number;
  z: number;
  /** 0 = grass tuft, 1 = flower */
  kind: 0 | 1;
}

/** Deterministic positions inside `area`, outside every `avoid` box. Gives up on a spot after a few tries. */
export function scatter(area: Box, avoid: readonly Box[], count: number, seed: number): DetailItem[] {
  let s = seed * 9301 + 49297;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const inside = (x: number, z: number) => avoid.some((b) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ);
  const out: DetailItem[] = [];
  for (let tries = 0; out.length < count && tries < count * 20; tries++) {
    const x = area.minX + r() * (area.maxX - area.minX);
    const z = area.minZ + r() * (area.maxZ - area.minZ);
    if (!inside(x, z)) out.push({ x, z, kind: r() < 0.15 ? 1 : 0 });
  }
  return out;
}

const W = 8; // texels: half a world unit wide
const H = 6;

/** Two 8x6 pixel sprites side by side: a grass tuft and a small flower clump. */
function detailTexture(): THREE.DataTexture {
  const T = '.'; // transparent
  const rows = [
    '..g.....' + '...w....',
    '.gG..g..' + '..wyw.w.',
    '.Gg.gG..' + '...w.wyw',
    'gGg.Gg.g' + '..gG..w.',
    'GgGgGgG.' + '.gGgGgG.',
    '.GgGgGg.' + '..GgGg..',
  ];
  const colours: Record<string, number[]> = { g: [137, 190, 82], G: [79, 138, 53], w: [250, 246, 236], y: [240, 196, 64] };
  const data = new Uint8Array(W * 2 * H * 4);
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const i = ((H - 1 - y) * W * 2 + x) * 4; // DataTexture rows start at the bottom
      if (ch === T) return;
      data.set([...colours[ch], 255], i);
    }),
  );
  const tex = new THREE.DataTexture(data, W * 2, H, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

/** One texture shared by every scene's detail. */
let shared: { tuft: THREE.MeshStandardMaterial; flower: THREE.MeshStandardMaterial } | null = null;
function materials() {
  if (!shared) {
    const base = detailTexture();
    const half = (offset: number) => {
      const t = base.clone();
      t.repeat.set(0.5, 1);
      t.offset.set(offset, 0);
      return new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide });
    };
    shared = { tuft: half(0), flower: half(0.5) };
  }
  return shared;
}

const GEOMETRY = new THREE.PlaneGeometry(W / 16, H / 16).translate(0, H / 32, 0);

function Instances({ items, material }: { items: DetailItem[]; material: THREE.Material }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    items.forEach((p, i) => ref.current?.setMatrixAt(i, m.makeTranslation(p.x, 0, p.z)));
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  }, [items]);
  return <instancedMesh ref={ref} args={[GEOMETRY, material, items.length]} frustumCulled={false} />;
}

/** Scattered tufts and flowers; nothing in Graphics: Light. */
export function GroundDetail({ area, avoid, count, seed }: { area: Box; avoid: readonly Box[]; count: number; seed: number }) {
  const full = useSettings((s) => s.graphics === 'full');
  const items = useMemo(() => scatter(area, avoid, count, seed), [area, avoid, count, seed]);
  if (!full || items.length === 0) return null;
  const { tuft, flower } = materials();
  return (
    <>
      <Instances items={items.filter((p) => p.kind === 0)} material={tuft} />
      <Instances items={items.filter((p) => p.kind === 1)} material={flower} />
    </>
  );
}
