/**
 * Group battles with time bars (deeper battles, stage 1). Adrian fights one to
 * three enemies; everyone has a bar that fills, and acts when it is full.
 *
 * The rules themselves (damage, armour, heavy blows, yielding, Defend, River
 * Ward) live in battle.ts and are applied here to one enemy at a time through a
 * "duel view", so a one-enemy group plays exactly like the duel (tested).
 * Pure functions, no React or timers.
 */
import type { EnemyDef, PlayerBattleStats } from '../../data/encounters';
import { enemyAction, playerAction, type BattleEvent, type BattlePhase, type BattleState, type Command } from './battle';

export interface Fighter {
  hp: number;
  maxHp: number;
  armored: boolean;
  charging: boolean;
  /** This enemy's own round counter (its heavy blows count from it). */
  turn: number;
  /** Time bar, 0 to 1. */
  gauge: number;
  /** Out of the fight: beaten, or stopped fighting (yielded) with HP left. */
  out: null | 'defeated' | 'yielded';
}

export interface GroupState {
  playerHp: number;
  playerMaxHp: number;
  skillCharges: number;
  wardCharges: number;
  /** River Ward: blocks the next single hit. */
  warded: boolean;
  /** Defend: softens every hit until Adrian's next turn. */
  defending: boolean;
  playerGauge: number;
  enemies: Fighter[];
  /** 'running': bars are filling. 'command': Adrian's bar is full and he may act. */
  phase: 'running' | 'command' | 'victory' | 'defeat';
  /** Adrian's turns taken, plus one. */
  round: number;
}

/** A battle event, with the enemy it hit or that acted (0 for Defend and River Ward). */
export type GroupEvent = BattleEvent & { enemy: number };

/** Seconds for a bar to fill at speed 1 (active mode). */
export const FILL_SECONDS = 2;
const TIE = 1e-9;

export function createGroup(player: PlayerBattleStats, defs: readonly EnemyDef[]): GroupState {
  return {
    playerHp: player.maxHp,
    playerMaxHp: player.maxHp,
    skillCharges: player.skillCharges,
    wardCharges: player.ward?.charges ?? 0,
    warded: false,
    defending: false,
    playerGauge: 1, // Adrian always opens
    // Part-way and staggered: with equal speeds an enemy acts between Adrian's turns, and no two at once.
    enemies: defs.map((d, i) => ({
      hp: d.enemyMaxHp,
      maxHp: d.enemyMaxHp,
      armored: !!d.armor,
      charging: false,
      turn: 1,
      gauge: Math.max(0, 0.5 - 0.15 * i),
      out: null,
    })),
    phase: 'command',
    round: 1,
  };
}

/** Indices of the enemies still fighting. */
export function standing(state: GroupState): number[] {
  return state.enemies.flatMap((e, i) => (e.out ? [] : [i]));
}

export function groupCanUse(state: GroupState, cmd: Command): boolean {
  if (state.phase !== 'command') return false;
  if (cmd === 'skill') return state.skillCharges > 0;
  if (cmd === 'ward') return state.wardCharges > 0;
  return true;
}

/** The fight against enemy `i` alone, as the duel rules see it. */
function duelView(state: GroupState, i: number, phase: BattlePhase): BattleState {
  const e = state.enemies[i];
  return {
    playerHp: state.playerHp,
    playerMaxHp: state.playerMaxHp,
    enemyHp: e.hp,
    enemyMaxHp: e.maxHp,
    skillCharges: state.skillCharges,
    wardCharges: state.wardCharges,
    warded: state.warded,
    defending: state.defending,
    armored: e.armored,
    charging: e.charging,
    phase,
    turn: e.turn,
  };
}

/** The fight against one enemy as the duel rules see it (for strategies and tests written against a duel). */
export function duelOf(state: GroupState, i = 0): BattleState {
  return duelView(state, i, state.phase === 'command' ? 'player' : state.phase === 'running' ? 'enemy' : state.phase);
}

const withEnemy = (state: GroupState, i: number, change: Partial<Fighter>): Fighter[] =>
  state.enemies.map((e, k) => (k === i ? { ...e, ...change } : e));

/**
 * Adrian's action. `target` is for Attack and Radiant Strike; one that is missing
 * or already out is re-aimed at the first enemy standing. Null if not allowed now.
 */
export function groupPlayerAction(
  state: GroupState,
  player: PlayerBattleStats,
  defs: readonly EnemyDef[],
  cmd: Command,
  target?: number,
): { state: GroupState; event: GroupEvent } | null {
  if (!groupCanUse(state, cmd)) return null;
  const up = standing(state);
  const aimed = cmd === 'attack' || cmd === 'skill';
  const i = aimed && target !== undefined && up.includes(target) ? target : up[0];
  const r = playerAction(duelView(state, i, 'player'), player, cmd, defs[i]);
  if (!r) return null;
  const out = r.state.enemyHp <= 0 ? 'defeated' : r.state.phase === 'victory' ? 'yielded' : null;
  const enemies = withEnemy(state, i, { hp: r.state.enemyHp, armored: r.state.armored, out });
  return {
    state: {
      ...state,
      playerHp: r.state.playerHp,
      skillCharges: r.state.skillCharges,
      wardCharges: r.state.wardCharges,
      warded: r.state.warded,
      defending: r.state.defending,
      playerGauge: 0,
      enemies,
      phase: enemies.every((e) => e.out) ? 'victory' : 'running',
      round: state.round + 1,
    },
    event: { ...r.event, enemy: aimed ? i : 0 },
  };
}

/** Enemy `i` acts (its bar is full). */
export function groupEnemyAction(
  state: GroupState,
  player: PlayerBattleStats,
  defs: readonly EnemyDef[],
  i: number,
): { state: GroupState; event: GroupEvent } {
  const r = enemyAction(duelView(state, i, 'enemy'), player, defs[i])!;
  return {
    state: {
      ...state,
      playerHp: r.state.playerHp,
      warded: r.state.warded,
      // `defending` is not copied back: Defend lasts until Adrian's next turn, against every enemy.
      enemies: withEnemy(state, i, { charging: r.state.charging, turn: r.state.turn, gauge: 0 }),
      phase: r.state.playerHp <= 0 ? 'defeat' : state.phase,
    },
    event: { ...r.event, enemy: i },
  };
}

const speedOf = (def: EnemyDef) => def.speed ?? 1;

/** Adrian's turn begins: his guard from last turn wears off. */
const playerReady = (state: GroupState): GroupState => ({ ...state, playerGauge: 1, phase: 'command', defending: false });

/**
 * Wait mode: jumps time to whoever is ready next (Adrian on a tie) and returns
 * them. For Adrian the phase becomes 'command'; an enemy must then act.
 */
export function nextReady(state: GroupState, defs: readonly EnemyDef[]): { state: GroupState; actor: 'player' | number } {
  let wait = 1 - state.playerGauge;
  let actor: 'player' | number = 'player';
  for (const i of standing(state)) {
    const t = (1 - state.enemies[i].gauge) / speedOf(defs[i]);
    if (t < wait - TIE) {
      wait = t;
      actor = i;
    }
  }
  const moved: GroupState = {
    ...state,
    playerGauge: Math.min(1, state.playerGauge + wait),
    enemies: state.enemies.map((e, i) => (e.out ? e : { ...e, gauge: Math.min(1, e.gauge + wait * speedOf(defs[i])) })),
  };
  return actor === 'player' ? { state: playerReady(moved), actor } : { state: moved, actor };
}

const FULL = 1 - TIE;

/**
 * Active mode: `dt` seconds pass (long frames count as 0.1 s). Enemies fill even
 * while Adrian is choosing. Returns who became ready: Adrian first on a tie (the
 * phase becomes 'command'), else the first enemy with a full bar, else null.
 */
export function groupTick(state: GroupState, defs: readonly EnemyDef[], dt: number): { state: GroupState; actor: 'player' | number | null } {
  if (state.phase === 'victory' || state.phase === 'defeat') return { state, actor: null };
  const step = Math.min(dt, 0.1) / FILL_SECONDS;
  const moved: GroupState = {
    ...state,
    playerGauge: state.phase === 'running' ? Math.min(1, state.playerGauge + step) : state.playerGauge,
    enemies: state.enemies.map((e, i) => (e.out ? e : { ...e, gauge: Math.min(1, e.gauge + step * speedOf(defs[i])) })),
  };
  if (moved.phase === 'running' && moved.playerGauge >= FULL) return { state: playerReady(moved), actor: 'player' };
  const ready = standing(moved).find((i) => moved.enemies[i].gauge >= FULL);
  return { state: moved, actor: ready ?? null };
}
