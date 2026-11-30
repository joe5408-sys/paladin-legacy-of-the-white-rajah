import { useMemo, type ReactNode } from 'react';
import { boxFromCenter, type Box } from '../core/collision';
import type { SpawnPoint } from '../../data/scenes';
import type { SceneLayout } from './layout';
import { BOARDWALK, BUILDINGS, PROPS, RIVER, VILLAGE_LAYOUT } from '../../data/villageSquare';
import { Boardwalk, Building, GroundPatch, Prop, River } from './environment';
import { ExplorationRig } from './ExplorationRig';
import { GroundDetail } from './GroundDetail';
import { useShadowMapSize } from './ScreenEffects';

/** Decorative tree line on the far bank: [x, z, scale]. Not walkable, no colliders. */
const FAR_TREES: Array<[number, number, number]> = Array.from({ length: 22 }, (_, i) => {
  const x = -26 + i * 2.5 + ((i * 7) % 3) * 0.4;
  const z = -15.5 - ((i * 5) % 4) * 0.9;
  const s = 0.8 + ((i * 3) % 5) * 0.12;
  return [x, z, s];
});

/** Sky and sun for each time of day. Dusk is Chapter 2's finale. */
const LIGHTING = {
  // Warm sun, cooler sky fill: more contrast between lit and shaded faces.
  day: { sky: '#9fc6c9', fog: '#b9d3cf', hemi: ['#d8ecff', '#5a4a30', 0.75], sun: [-8, 14, 6], sunColor: '#ffe0b0', sunIntensity: 2.7 },
  // Low orange sun, purple shadow fill; lit windows and lamps carry the scene.
  dusk: { sky: '#4a3448', fog: '#5e4250', hemi: ['#e0b0d0', '#40304a', 1.0], sun: [-14, 6, 4], sunColor: '#ffa060', sunIntensity: 2.6 },
} as const;

/**
 * Area A — the riverside village square of Sungai Awan.
 * Later chapters reuse it with their own layout (people, interactions), extra props and lighting.
 */
export function VillageSquare({
  spawn,
  layout = VILLAGE_LAYOUT,
  lighting = 'day',
  children,
}: {
  spawn: SpawnPoint;
  layout?: SceneLayout;
  lighting?: keyof typeof LIGHTING;
  children?: ReactNode;
}) {
  const L = LIGHTING[lighting];
  const shadowSize = useShadowMapSize(2048);
  const detailAvoid = useMemo(() => avoidBoxes(layout), [layout]);
  return (
    <>
      <color attach="background" args={[L.sky]} />
      <fog attach="fog" args={[L.fog, 30, 55]} />

      {/* Warm late-afternoon light with soft sky fill (or a low red sun at dusk) */}
      <hemisphereLight args={[L.hemi[0], L.hemi[1], L.hemi[2]]} />
      <directionalLight
        position={[L.sun[0], L.sun[1], L.sun[2]]}
        intensity={L.sunIntensity}
        color={L.sunColor}
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-near={1}
        shadow-camera-far={40}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />

      {/* Village ground stops at the boardwalk so the river shows behind it */}
      <GroundPatch x={0} z={4} width={60} depth={20.4} color="#6f9a52" y={0} tex="grass" />
      {/* Far riverbank and rainforest edge */}
      <GroundPatch x={0} z={-24} width={80} depth={20} color="#3f6b3c" y={-0.1} tex="grass" tint="#7c9a78" />
      {FAR_TREES.map(([x, z, s], i) => (
        <mesh key={i} position={[x, 1.2 * s, z]} scale={s} castShadow>
          <icosahedronGeometry args={[1.4, 0]} />
          <meshStandardMaterial color={i % 2 ? '#2e5a33' : '#3a6b3a'} flatShading />
        </mesh>
      ))}
      {/* Dirt paths linking the square to each building */}
      <GroundPatch x={0} z={3.9} width={24} depth={1.6} color="#b99a6b" tex="earth" />
      <GroundPatch x={-6} z={6} width={1.6} depth={4.5} color="#b99a6b" tex="earth" />
      <GroundPatch x={6.8} z={2.4} width={1.6} depth={2.6} color="#b99a6b" tex="earth" />
      <GroundPatch x={-7.5} z={1.2} width={1.4} depth={2} color="#b99a6b" tex="earth" />
      <GroundPatch x={-1.5} z={1.1} width={1.4} depth={2} color="#b99a6b" tex="earth" />
      <GroundPatch x={0} z={-4.2} width={24} depth={1.0} color="#a98b5f" tex="earth" />

      <GroundDetail area={DETAIL_AREA} avoid={detailAvoid} count={90} seed={11} />
      {/* At dusk the brown river picks up the purple sky */}
      <River {...RIVER} tint={lighting === 'dusk' ? '#a890b8' : undefined} />
      <Boardwalk {...BOARDWALK} />

      {BUILDINGS.map((b) => (
        <Building key={b.id} def={b} />
      ))}
      {PROPS.map((p, i) => (
        <Prop key={i} def={p} />
      ))}

      {children}

      <ExplorationRig layout={layout} spawn={spawn} />
    </>
  );
}

/** Where tufts may grow: the village ground south of the boardwalk. */
const DETAIL_AREA: Box = { minX: -12, maxX: 12, minZ: -3.6, maxZ: 8 };
/** The dirt paths drawn above, as boxes (kept clear of tufts). */
const PATHS: Box[] = [
  boxFromCenter(0, 3.9, 24, 1.6),
  boxFromCenter(-6, 6, 1.6, 4.5),
  boxFromCenter(6.8, 2.4, 1.6, 2.6),
  boxFromCenter(-7.5, 1.2, 1.4, 2),
  boxFromCenter(-1.5, 1.1, 1.4, 2),
  boxFromCenter(0, -4.2, 24, 1.0),
];
/** Keep tufts off paths, buildings, props and people, and away from anything you can interact with. */
function avoidBoxes(layout: SceneLayout): Box[] {
  return [
    ...PATHS,
    ...layout.colliders({}).map((b) => ({ minX: b.minX - 0.2, maxX: b.maxX + 0.2, minZ: b.minZ - 0.2, maxZ: b.maxZ + 0.2 })),
    ...layout.interactables.map((t) => boxFromCenter(t.x, t.z, 1.2, 1.2)),
  ];
}
