/**
 * The battle stage: a close framing of the encounter's arena (the ancient chamber
 * or the Archives vault) with Adrian on the left and the enemy on the right. All motion here is presentation
 * only; it reacts to events from the store and never changes battle state.
 */
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CHARACTERS } from '../../data/characters';
import { FollowCamera } from '../camera/FollowCamera';
import { CAMERA_PITCH_DEG } from '../core/constants';
import { gameStore, useGame, type ActiveBattle } from '../core/gameStore';
import { frameColumn } from '../player/animation';
import { SPRITE_WORLD_HEIGHT } from '../player/spriteBody';
import {
  BATTLE_FRAME_H,
  BATTLE_FRAME_W,
  createHeroBattleTexture,
  setBattlePose,
  type BattlePose,
} from './heroBattleSprite';
import { Brazier } from '../scenes/AncientChamber';
import { getInsigniaTexture } from '../scenes/insignia';
import { surfaceTexture } from '../scenes/textures';
import { getGuardianTexture, getSpiritTexture, GUARDIAN_H, GUARDIAN_W } from './guardianSprite';
import { getSentinelTexture, getWardenTexture, SENTINEL_H, SENTINEL_W } from './sentinelSprite';
import { getIronWardenTexture, IRON_H, IRON_W } from './ironWardenSprite';
import { CROWNED_H, CROWNED_W, getCrownedSentinelTexture } from './crownedSentinelSprite';
import type { EncounterDef, EnemyDef } from '../../data/encounters';
import type { GroupEvent } from './group';
import { enemyFades } from './arenaRules';

const PLAYER_POS = new THREE.Vector3(-2.3, 0, 0.7);
const ENEMY_POS = new THREE.Vector3(2.0, 0, -0.5);
const CAMERA_TARGET = new THREE.Vector3(0, 0, 0.2);

/**
 * Where each enemy of a group stands (left to right, like their HUD panels) and
 * how much smaller a group's sprites are drawn so that none hides another.
 * A lone enemy stands exactly where bosses always have.
 */
const GROUP_SLOTS: Record<number, { scale: number; at: THREE.Vector3[] }> = {
  1: { scale: 1, at: [ENEMY_POS] },
  2: { scale: 0.78, at: [new THREE.Vector3(1.2, 0, -1.1), new THREE.Vector3(3.4, 0, 0.2)] },
  3: { scale: 0.64, at: [new THREE.Vector3(0.7, 0, -1.3), new THREE.Vector3(2.5, 0, 0.3), new THREE.Vector3(4.2, 0, -0.6)] },
};
/** The enemy an aimed blow lands on: the target, or for Sweeping Light the middle of those it hits. */
function struck(event: GroupEvent): number {
  return event.kind === 'sweep' ? (event.hits[Math.floor(event.hits.length / 2)]?.enemy ?? event.enemy) : event.enemy;
}

function slotOf(count: number, index: number): { scale: number; pos: THREE.Vector3 } {
  const group = GROUP_SLOTS[Math.min(3, Math.max(1, count))];
  return { scale: group.scale, pos: group.at[Math.min(index, group.at.length - 1)] };
}
/** Keep floating numbers below the HUD layer (drei defaults to a huge z-index). */
const POPUP_Z: [number, number] = [5, 0];

const HEIGHT_COMP = 1 / Math.cos(THREE.MathUtils.degToRad(CAMERA_PITCH_DEG));
/** World size and texture of each enemy sprite (the Iron Warden's and the Crowned Sentinel's depend on their armour). */
const ENEMY_SPRITES: Record<
  EncounterDef['sprite'],
  { width: number; height: number; texture: (armored: boolean, enc: EnemyDef | undefined, kneeling: boolean) => THREE.Texture }
> = {
  guardian: { width: 2.3, height: 2.3 * (GUARDIAN_H / GUARDIAN_W) * HEIGHT_COMP, texture: getGuardianTexture },
  sentinel: { width: 2.2, height: 2.2 * (SENTINEL_H / SENTINEL_W) * HEIGHT_COMP, texture: getSentinelTexture },
  spirit: { width: 2.3, height: 2.3 * (GUARDIAN_H / GUARDIAN_W) * HEIGHT_COMP, texture: getSpiritTexture },
  warden: { width: 2.2, height: 2.2 * (SENTINEL_H / SENTINEL_W) * HEIGHT_COMP, texture: getWardenTexture },
  iron: { width: 2.45, height: 2.45 * (IRON_H / IRON_W) * HEIGHT_COMP, texture: getIronWardenTexture },
  // The royal seal stays on its chest unless it is armoured and the armour comes off (the final battle, 3.5).
  crowned: {
    width: 2.3,
    height: 2.3 * (CROWNED_H / CROWNED_W) * HEIGHT_COMP,
    texture: (armored, enc, kneeling) => getCrownedSentinelTexture(!enc?.armor || armored, kneeling),
  },
};

/** Colours of each battle backdrop. */
const ARENAS: Record<
  EncounterDef['arena'],
  { sky: string; ambient: string; key: string; floor: [string, string]; under: string; wall: string; sign: string }
> = {
  chamber: {
    sky: '#05060a',
    ambient: '#8aa0c0',
    key: '#c8d4ec',
    floor: ['#4b545c', '#454d55'],
    under: '#1c2127',
    wall: '#3a434c',
    sign: '#8fa3b8',
  },
  vault: {
    sky: '#060505',
    ambient: '#a89880',
    key: '#d8e4f0',
    floor: ['#4a423a', '#433b34'],
    under: '#1d1915',
    wall: '#332c26',
    sign: '#7a6a58',
  },
  // The waystation terrace: mossy paving and a green-shadowed cliff.
  waystation: {
    sky: '#0c1a16',
    ambient: '#9ac8b8',
    key: '#f0f4dc',
    floor: ['#56604c', '#4e5846'],
    under: '#1d2a22',
    wall: '#3c4a3e',
    sign: '#8fd0e0',
  },
  // The Sungai Awan boardwalk at dusk, with the dark hull of Harrow's barge behind.
  jetty: {
    sky: '#2a1c2c',
    ambient: '#e0a888',
    key: '#ffb47a',
    floor: ['#7a5a3e', '#705238'],
    under: '#1e1610',
    wall: '#2c2a30',
    sign: '#ff9a4a',
  },
  // The Palace forecourt in the morning: white stone, and gold-barred gates behind.
  palace: {
    sky: '#9ec4e0',
    ambient: '#fff4e0',
    key: '#fff2d8',
    floor: ['#e4ddcc', '#d6cfbc'],
    under: '#8a8270',
    wall: '#efe8d8',
    sign: '#c8a040',
  },
};

/** The encounter of the current battle, if any. */
function useEncounter(): EncounterDef | null {
  return useGame((s) => s.battle?.encounter ?? null);
}

/** Timing of an action animation, in seconds. */
const LUNGE_TIME = 0.45;
const HIT_TIME = 0.2; // when the blow lands (sound and damage numbers sync to this)
const HIT_STOP = 0.1; // attacker and target freeze for a beat on impact
const HURT_TIME = 0.45;

/** How far Adrian lunges so the blade tip reaches the Guardian (world units). */
const STRIKE_REACH = 2.45;

const PLAYER_SPRITE_W = BATTLE_FRAME_W / 16; // 16 px per world unit, like every sprite
const PLAYER_SPRITE_H = (BATTLE_FRAME_H / 16) * (1 / Math.cos(THREE.MathUtils.degToRad(CAMERA_PITCH_DEG)));

/** Forward offset (0..1) of a quick lunge-and-return (the Guardian's attack). */
function lunge(t: number): number {
  if (t >= LUNGE_TIME) return 0;
  return Math.sin((t / LUNGE_TIME) * Math.PI);
}

const easeOut = (k: number) => 1 - (1 - k) * (1 - k);

/**
 * Adrian's sword attack: wind up, dash in, hold on impact (hit-stop), step back.
 * Returns his forward offset and pose, or null once the move is finished.
 */
function playerStrike(t: number): { offset: number; pose: BattlePose } | null {
  const windup = 0.12;
  const recover = 0.62;
  if (t < windup) return { offset: -0.15 * (t / windup), pose: 'windup' };
  if (t < HIT_TIME) {
    const k = (t - windup) / (HIT_TIME - windup);
    return { offset: -0.15 + (STRIKE_REACH + 0.15) * easeOut(k), pose: k < 0.45 ? 'windup' : 'strike' };
  }
  if (t < HIT_TIME + HIT_STOP) return { offset: STRIKE_REACH, pose: 'strike' };
  if (t < recover) {
    const k = (t - HIT_TIME - HIT_STOP) / (recover - HIT_TIME - HIT_STOP);
    return { offset: STRIKE_REACH * (1 - easeOut(k)), pose: k < 0.35 ? 'strike' : 'ready' };
  }
  return null;
}

/** Sideways shake and whether to show the hit flash, for the side taking damage. */
function hurt(t: number): { shake: number; flash: boolean } {
  const k = t - HIT_TIME;
  if (k < 0) return { shake: 0, flash: false };
  if (k < HIT_STOP) return { shake: 0, flash: true }; // frozen on impact
  const s = k - HIT_STOP;
  if (s > HURT_TIME) return { shake: 0, flash: false };
  return {
    shake: Math.sin(s * 70) * 0.09 * (1 - s / HURT_TIME),
    flash: Math.floor(s * 16) % 2 === 0,
  };
}

/** Tracks the latest battle event and how long ago it started. */
function useEventClock() {
  const clock = useRef<{ seq: number; t: number; event: GroupEvent | null }>({
    seq: -1,
    t: 0,
    event: null,
  });
  return (battle: ActiveBattle, dt: number) => {
    const c = clock.current;
    if (battle.seq !== c.seq) {
      c.seq = battle.seq;
      c.t = 0;
      c.event = battle.lastEvent;
    } else {
      c.t += dt;
    }
    return c;
  };
}

export function BattleArena() {
  const target = useRef(CAMERA_TARGET.clone());
  const encounter = useEncounter();
  const arenaId = encounter?.arena ?? 'chamber';
  const arena = ARENAS[arenaId];
  return (
    <>
      <color attach="background" args={[arena.sky]} />
      <hemisphereLight args={[arena.ambient, arena.under, 0.55]} />
      <directionalLight position={[-3, 9, 6]} intensity={1.15} color={arena.key} />

      {/* Floor: planks on the jetty, flagstones everywhere else */}
      <ArenaFloor arenaId={arenaId} color={arena.floor[0]} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.01}>
        <planeGeometry args={[14, 9]} />
        <meshStandardMaterial color={arena.under} />
      </mesh>
      {/* Back wall with the carved sign */}
      <mesh position={[0, 1.6, -3.3]}>
        <boxGeometry args={[13, 3.2, 0.4]} />
        <meshStandardMaterial color={arena.wall} />
      </mesh>
      {arenaId === 'jetty' ? (
        // The barge's hull: an orange company stripe and a row of floodlights
        <group position={[0, 0, -3.08]}>
          <mesh position={[0, 1.2, 0]}>
            <planeGeometry args={[13, 0.18]} />
            <meshBasicMaterial color="#d8742a" toneMapped={false} />
          </mesh>
          {[-4.5, -1.5, 1.5, 4.5].map((x) => (
            <mesh key={x} position={[x, 2.8, 0]}>
              <planeGeometry args={[0.5, 0.22]} />
              <meshBasicMaterial color="#fff2c8" toneMapped={false} />
            </mesh>
          ))}
        </group>
      ) : (
        <mesh position={[0, 1.9, -3.09]}>
          <planeGeometry args={[1.3, 1.3]} />
          <meshBasicMaterial map={getInsigniaTexture(arena.sign)} transparent alphaTest={0.3} />
        </mesh>
      )}
      <Brazier x={-4.2} z={-2.6} />
      <Brazier x={4.2} z={-2.6} />

      {arenaId === 'jetty' ? null : arenaId !== 'vault' && arenaId !== 'palace' ? (
        // Glowing sign the Guardian (or the river spirit) rose from
        <mesh rotation-x={-Math.PI / 2} position={[ENEMY_POS.x, 0.02, ENEMY_POS.z]}>
          <planeGeometry args={[2.8, 2.8]} />
          <meshBasicMaterial
            map={getInsigniaTexture(arenaId === 'waystation' ? '#a8e8ff' : '#ffe08a')}
            transparent
            opacity={0.7}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ) : (
        // The vault's inner gate behind the Sentinel (gilded at the Palace)
        <group position={[ENEMY_POS.x, 0, -3.05]}>
          {[-0.9, -0.45, 0, 0.45, 0.9].map((x) => (
            <mesh key={x} position={[x, 1.25, 0]}>
              <boxGeometry args={[0.08, 2.5, 0.08]} />
              <meshStandardMaterial color={arenaId === 'palace' ? '#c8a040' : '#25272b'} metalness={0.6} roughness={0.5} />
            </mesh>
          ))}
          {[0.4, 2.4].map((y) => (
            <mesh key={y} position={[0, y, 0]}>
              <boxGeometry args={[2.0, 0.1, 0.1]} />
              <meshStandardMaterial color={arenaId === 'palace' ? '#c8a040' : '#25272b'} metalness={0.6} roughness={0.5} />
            </mesh>
          ))}
        </group>
      )}

      <BattlePlayer />
      <BattleEnemies />
      <SlashTrail />
      <ArmorShards />
      <DamagePopups />
      <FollowCamera target={target} viewHeight={7} />
    </>
  );
}

function BattlePlayer() {
  // Adrian in battle: dedicated poses holding the blade of light.
  const texture = useMemo(() => createHeroBattleTexture(CHARACTERS.adrian), []);
  useEffect(() => () => texture.dispose(), [texture]);
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const shield = useRef<THREE.Mesh>(null);
  const shieldMat = useRef<THREE.MeshBasicMaterial>(null);
  const bladeLight = useRef<THREE.PointLight>(null);
  const idle = useRef(0);
  const fall = useRef(0);
  const tick = useEventClock();

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const b = gameStore.getState().battle;
    if (!b || !group.current || !body.current || !mat.current) return;
    const c = tick(b, dt);
    idle.current += dt;

    let x = PLAYER_POS.x;
    let pose: BattlePose = frameColumn(false, idle.current) === 0 ? 'ready' : 'ready2';
    let flash = false;
    let striking = false;
    let z = PLAYER_POS.z;
    if (c.event?.kind === 'attack' || c.event?.kind === 'skill' || c.event?.kind === 'sweep') {
      const s = playerStrike(c.t);
      if (s) {
        // The dash ends at the targeted enemy: further along x and across in z for a group's slots.
        const slot = slotOf(b.enemies.length, struck(c.event)).pos;
        const k = s.offset / STRIKE_REACH;
        x += k * (STRIKE_REACH + slot.x - ENEMY_POS.x);
        z += Math.max(0, k) * (slot.z - ENEMY_POS.z);
        pose = s.pose;
        striking = s.pose === 'strike';
      }
    } else if (c.event?.kind === 'enemy_attack') {
      const h = hurt(c.t);
      x += h.shake;
      flash = h.flash;
    }
    if (b.stage === 'victory') pose = 'windup'; // blade raised in triumph
    group.current.position.set(x, 0, z);
    setBattlePose(texture, pose);
    mat.current.color.set(flash ? '#ff7070' : '#ffffff');

    // The blade glows softly, flaring on each strike (brighter for Radiant Strike).
    if (bladeLight.current) {
      const flare = striking ? (c.event?.kind === 'attack' ? 5 : 9) : 0;
      bladeLight.current.intensity = b.stage === 'defeat' ? 0 : 1.6 + Math.sin(idle.current * 4) * 0.3 + flare;
    }

    // Collapse sideways on defeat; stand back up on retry.
    fall.current = b.stage === 'defeat' ? Math.min(1, fall.current + dt * 2.5) : 0;
    body.current.rotation.z = fall.current * (Math.PI / 2);
    if (b.stage === 'defeat') mat.current.color.set('#8a8a9a');

    // Defend shield shimmers while the guard is up.
    if (shield.current && shieldMat.current) {
      shield.current.visible = b.state.defending || b.state.warded;
      shieldMat.current.color.set(b.state.warded ? '#9ff0e0' : '#7fc8ff');
      shieldMat.current.opacity = 0.35 + Math.sin(idle.current * 6) * 0.12;
    }
  });

  return (
    <group ref={group} position={PLAYER_POS.toArray()}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}>
        <circleGeometry args={[0.34, 20]} />
        <meshBasicMaterial color="#000" transparent opacity={0.4} depthWrite={false} />
      </mesh>
      {/* Pivot at the feet so the defeat fall rotates naturally */}
      <group ref={body}>
        {/* 40x32 pose frame: the character is centred, with room for the blade */}
        <mesh position-y={PLAYER_SPRITE_H / 2}>
          <planeGeometry args={[PLAYER_SPRITE_W, PLAYER_SPRITE_H]} />
          <meshBasicMaterial ref={mat} map={texture} alphaTest={0.5} toneMapped={false} />
        </mesh>
      </group>
      <pointLight ref={bladeLight} position={[0.6, 1.1, 0.4]} color="#ffd98a" intensity={1.6} distance={3} />
      <mesh ref={shield} position={[0.15, SPRITE_WORLD_HEIGHT / 2, 0.2]} visible={false}>
        <circleGeometry args={[1.0, 24]} />
        <meshBasicMaterial
          ref={shieldMat}
          color="#7fc8ff"
          transparent
          opacity={0.35}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function BattleEnemies() {
  const count = useGame((s) => s.battle?.enemies.length ?? 0);
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <BattleEnemy key={i} index={i} />
      ))}
    </>
  );
}

function BattleEnemy({ index }: { index: number }) {
  const def = useGame((s) => s.battle?.enemies[index]);
  const count = useGame((s) => s.battle?.enemies.length ?? 1);
  const { scale, pos } = slotOf(count, index);
  const sprite = ENEMY_SPRITES[def?.sprite ?? 'guardian'];
  const armored = useGame((s) => !!s.battle?.state.enemies[index]?.armored);
  // An enemy that kneels when it yields stays on the field, kneeling, instead of fading away.
  const kneeling = useGame((s) => !!s.battle?.enemies[index]?.kneels && s.battle.stage === 'victory');
  const texture = sprite.texture(armored, def, kneeling);
  const chargeLight = useRef<THREE.PointLight>(null);
  const group = useRef<THREE.Group>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const burst = useRef<THREE.Mesh>(null);
  const burstMat = useRef<THREE.MeshBasicMaterial>(null);
  const light = useRef<THREE.PointLight>(null);
  const shadow = useRef<THREE.MeshBasicMaterial>(null);
  const time = useRef(0);
  const fade = useRef(0);
  const tick = useEventClock();

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const b = gameStore.getState().battle;
    if (!b || !group.current || !mat.current) return;
    const c = tick(b, dt);
    time.current += dt;

    const me = b.state.enemies[index];
    if (!me) return;
    // Only the enemy an event is about reacts to it.
    // An unaimed event (Defend, River Ward, an item) is nobody's; Sweeping Light is everyone's it hit.
    const ev = c.event;
    const unaimed = ev?.kind === 'defend' || ev?.kind === 'ward' || ev?.kind === 'item' || ev?.kind === 'sweep';
    const mine = ev && ev.enemy === index && !unaimed ? ev : null;
    const swept = ev?.kind === 'sweep' && ev.hits.some((h) => h.enemy === index);
    let x = pos.x;
    let flash = false;
    if (mine?.kind === 'enemy_attack') {
      x -= lunge(c.t) * (mine.heavy ? 1.7 : 1.3);
    } else if (mine?.kind === 'attack' || mine?.kind === 'skill' || swept) {
      const h = hurt(c.t);
      x += h.shake;
      flash = h.flash;
    }
    // Slow, heavy hover (out of step with its neighbours)
    const y = Math.sin(time.current * 1.4 + index * 1.7) * 0.06;
    group.current.position.set(x, y, pos.z);
    // Winding up a heavy blow: it rears back and pulses white-blue until it strikes.
    const charging = me.charging && b.stage !== 'victory';
    const pulse = 0.5 + Math.sin(time.current * 9) * 0.5;
    if (charging) {
      const rear = mine?.kind === 'enemy_charge' ? Math.min(1, c.t / 0.3) : 1;
      x += rear * 0.35;
    }
    if (chargeLight.current) chargeLight.current.intensity = charging ? 3 + pulse * 5 : 0;
    const tint = charging && pulse > 0.5 ? '#cfe9ff' : '#ffffff';
    mat.current.color.set(flash ? '#ff8a8a' : tint);

    // Beaten: it sinks and fades into light. In a group that happens as soon as its last hit has
    // landed; a lone enemy (and one that withdraws) goes at the victory, as it always has.
    const beaten = enemyFades({
      index,
      out: me.out,
      kneels: !!b.enemies[index].kneels,
      enemies: b.enemies.length,
      victory: b.stage === 'victory',
      event: c.event,
      t: c.t,
    });
    fade.current = beaten ? Math.min(1, fade.current + dt * 0.8) : 0;
    mat.current.opacity = 1 - fade.current;
    mat.current.transparent = fade.current > 0;
    // Hard pixel edges normally; a low cutoff while fading so it doesn't pop out at 50%.
    mat.current.alphaTest = fade.current > 0 ? 0.02 : 0.5;
    group.current.position.y -= fade.current * 0.6;
    if (shadow.current) shadow.current.opacity = 0.45 * (1 - fade.current);

    // Radiant Strike burst: an expanding golden ring and a flash of light.
    const skillT = mine?.kind === 'skill' ? c.t - HIT_TIME : -1;
    const bursting = skillT >= 0 && skillT < 0.6;
    if (burst.current && burstMat.current && light.current) {
      burst.current.visible = bursting;
      const s = (0.3 + Math.max(0, skillT) * 4) * scale;
      burst.current.scale.set(s, s, s);
      burstMat.current.opacity = bursting ? 1 - skillT / 0.6 : 0;
      light.current.intensity = bursting ? 25 * (1 - skillT / 0.6) : 0;
    }
  });

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[pos.x, 0.02, pos.z + 0.1]} scale={scale}>
        <circleGeometry args={[0.9, 24]} />
        <meshBasicMaterial ref={shadow} color="#000" transparent opacity={0.45} depthWrite={false} />
      </mesh>
      <group ref={group} position={pos.toArray()} scale={scale}>
        <mesh position-y={sprite.height / 2}>
          <planeGeometry args={[sprite.width, sprite.height]} />
          <meshBasicMaterial ref={mat} map={texture} alphaTest={0.5} toneMapped={false} />
        </mesh>
      </group>
      <mesh ref={burst} position={[pos.x, 1.6 * scale, pos.z + 0.4]} visible={false}>
        <ringGeometry args={[0.8, 1, 32]} />
        <meshBasicMaterial
          ref={burstMat}
          color="#ffe08a"
          transparent
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <pointLight ref={light} position={[pos.x, 1.6 * scale, pos.z + 1]} color="#ffd27a" intensity={0} distance={8} />
      <pointLight ref={chargeLight} position={[pos.x + 0.3, 1.8 * scale, pos.z + 0.8]} color="#bfe2ff" intensity={0} distance={5} />
    </group>
  );
}

/** One textured floor for the arena (12 x 7 units). */
function ArenaFloor({ arenaId, color }: { arenaId: EncounterDef['arena']; color: string }) {
  const jetty = arenaId === 'jetty';
  const map = useMemo(() => surfaceTexture(jetty ? 'planks' : 'stone', 12, 7), [jetty]);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0.4]} receiveShadow>
      <planeGeometry args={[12, 7]} />
      <meshStandardMaterial map={map} color={jetty ? '#ffffff' : color} />
    </mesh>
  );
}

/**
 * The arc of light left by Adrian's blade as it cuts across the Guardian.
 * Radiant Strike leaves a bigger, golden double arc.
 */
function SlashTrail() {
  const group = useRef<THREE.Group>(null);
  const mats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const tick = useEventClock();
  const DURATION = 0.32;

  useFrame((_, rawDt) => {
    const b = gameStore.getState().battle;
    if (!b || !group.current) return;
    const c = tick(b, Math.min(rawDt, 0.1));
    const kind = c.event?.kind;
    const p = (c.t - (HIT_TIME - 0.04)) / DURATION;
    const show = (kind === 'attack' || kind === 'skill' || kind === 'sweep') && p >= 0 && p <= 1;
    group.current.visible = show;
    if (!show || !c.event) return;
    const slot = slotOf(b.enemies.length, struck(c.event));
    group.current.position.set(slot.pos.x - 0.2, 1.55 * slot.scale, slot.pos.z + 0.7);
    const radiant = kind !== 'attack';
    // Sweep from upper-left to lower-right, swelling slightly as it fades.
    group.current.rotation.z = 0.8 - easeOut(p) * 1.5;
    // Sweeping Light is one wide arc across the whole group.
    group.current.scale.setScalar((kind === 'sweep' ? 2.6 : radiant ? 1.45 : 1) * (0.9 + p * 0.25) * slot.scale);
    mats.current.forEach((m, i) => {
      if (!m) return;
      m.color.set(radiant ? (i === 0 ? '#fff2c4' : '#ffc85a') : i === 0 ? '#ffffff' : '#bfe2ff');
      m.opacity = (1 - p) * (i === 0 ? 1 : radiant ? 0.85 : 0.5);
    });
  });

  const arcs: Array<[number, number]> = [
    [0.98, 1.16], // bright leading edge
    [0.78, 0.94], // fainter trailing edge
  ];
  return (
    <group ref={group} position={[ENEMY_POS.x - 0.2, 1.55, ENEMY_POS.z + 0.7]} visible={false}>
      {arcs.map(([inner, outer], i) => (
        <mesh key={i}>
          <ringGeometry args={[inner, outer, 40, 1, Math.PI * 0.12, Math.PI * 0.76]} />
          <meshBasicMaterial
            ref={(m) => {
              mats.current[i] = m;
            }}
            transparent
            opacity={0}
            depthWrite={false}
            toneMapped={false}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

/** Iron plates thrown off the boss when Radiant Strike breaks its armour; they fall and sink. */
const SHARDS: Array<{ vx: number; vy: number; spin: number; size: [number, number, number] }> = [
  { vx: 1.6, vy: 3.2, spin: 7, size: [0.5, 0.36, 0.08] },
  { vx: 2.4, vy: 2.2, spin: -9, size: [0.36, 0.3, 0.08] },
  { vx: 0.6, vy: 4.0, spin: 5, size: [0.42, 0.28, 0.08] },
  { vx: 2.9, vy: 3.0, spin: -6, size: [0.3, 0.24, 0.08] },
  { vx: 1.2, vy: 1.6, spin: 11, size: [0.46, 0.2, 0.08] },
];
function ArmorShards() {
  const group = useRef<THREE.Group>(null);
  const tick = useEventClock();
  useFrame((_, rawDt) => {
    const b = gameStore.getState().battle;
    if (!b || !group.current) return;
    const c = tick(b, Math.min(rawDt, 0.1));
    const t = c.event?.kind === 'skill' && c.event.brokeArmor ? c.t - HIT_TIME : -1;
    const show = t >= 0 && t < 1.2;
    group.current.visible = show;
    if (!show || !c.event) return;
    group.current.position.copy(slotOf(b.enemies.length, c.event.enemy).pos);
    group.current.children.forEach((m, i) => {
      const s = SHARDS[i];
      m.position.set(s.vx * t, 1.6 + s.vy * t - 4.9 * t * t, 0.3 + i * 0.05);
      m.rotation.z = s.spin * t;
    });
  });
  return (
    <group ref={group} position={[ENEMY_POS.x, 0, ENEMY_POS.z]} visible={false}>
      {SHARDS.map((s, i) => (
        <mesh key={i}>
          <boxGeometry args={s.size} />
          <meshStandardMaterial color={i % 2 ? '#474b52' : '#6e737c'} metalness={0.5} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

/** Floating damage numbers anchored above whoever was hit. */
function DamagePopups() {
  const seq = useGame((s) => s.battle?.seq ?? 0);
  const event = useGame((s) => s.battle?.lastEvent ?? null);
  const enemies = useGame((s) => s.battle?.enemies);
  if (!event || !enemies) return null;
  const slot = slotOf(enemies.length, event.enemy);
  const ENEMY_AT = slot.pos;
  const enemyHeight = ENEMY_SPRITES[enemies[event.enemy]?.sprite ?? 'guardian'].height * slot.scale;

  if (event.kind === 'sweep') {
    return (
      <>
        {event.hits.map((h) => {
          const at = slotOf(enemies.length, h.enemy);
          const height = ENEMY_SPRITES[enemies[h.enemy]?.sprite ?? 'guardian'].height * at.scale;
          return (
            <Html key={`${seq}:${h.enemy}`} position={[at.pos.x, height * 0.85, at.pos.z]} center zIndexRange={POPUP_Z}>
              <div className={`battle-popup ${h.armored ? 'glance' : 'skill'}`}>{h.armored ? `Clang! -${h.damage}` : `-${h.damage}`}</div>
            </Html>
          );
        })}
      </>
    );
  }
  if (event.kind === 'item') {
    return (
      <Html key={seq} position={[PLAYER_POS.x, SPRITE_WORLD_HEIGHT + 0.3, PLAYER_POS.z]} center zIndexRange={POPUP_Z}>
        <div className="battle-popup ward">{event.item === 'remedy' ? `+${event.heal}` : 'Tonic!'}</div>
      </Html>
    );
  }

  if (event.kind === 'enemy_charge') {
    return (
      <Html key={seq} position={[ENEMY_AT.x, enemyHeight * 0.95, ENEMY_AT.z]} center zIndexRange={POPUP_Z}>
        <div className="battle-popup charge">Charging!</div>
      </Html>
    );
  }

  if (event.kind === 'defend') {
    return (
      <Html key={seq} position={[PLAYER_POS.x, SPRITE_WORLD_HEIGHT + 0.3, PLAYER_POS.z]} center zIndexRange={POPUP_Z}>
        <div className="battle-popup guard">Guard!</div>
      </Html>
    );
  }
  if (event.kind === 'ward') {
    return (
      <Html key={seq} position={[PLAYER_POS.x, SPRITE_WORLD_HEIGHT + 0.3, PLAYER_POS.z]} center zIndexRange={POPUP_Z}>
        <div className="battle-popup ward">{event.heal > 0 ? `+${event.heal}` : 'Ward!'}</div>
      </Html>
    );
  }
  if ((event.kind === 'attack' || event.kind === 'skill') && (event.armored || event.brokeArmor)) {
    return (
      <Html key={seq} position={[ENEMY_AT.x, enemyHeight * 0.85, ENEMY_AT.z]} center zIndexRange={POPUP_Z}>
        <div className={`battle-popup ${event.brokeArmor ? 'skill armor-break' : 'glance'}`}>
          {event.brokeArmor ? `Armour broken! -${event.damage}` : `Clang! -${event.damage}`}
        </div>
      </Html>
    );
  }
  if (event.kind === 'enemy_attack' && event.damage === 0) {
    return (
      <Html key={seq} position={[PLAYER_POS.x, SPRITE_WORLD_HEIGHT + 0.3, PLAYER_POS.z]} center zIndexRange={POPUP_Z}>
        <div className="battle-popup guard blocked">Blocked!</div>
      </Html>
    );
  }
  const onEnemy = event.actor === 'player';
  const pos = onEnemy
    ? [ENEMY_AT.x, enemyHeight * 0.85, ENEMY_AT.z]
    : [PLAYER_POS.x, SPRITE_WORLD_HEIGHT + 0.3, PLAYER_POS.z];
  return (
    <Html key={seq} position={pos as [number, number, number]} center zIndexRange={POPUP_Z}>
      <div className={`battle-popup${event.kind === 'skill' ? ' skill' : ''}${onEnemy ? '' : ' hurt'}`}>
        -{event.damage}
      </div>
    </Html>
  );
}
