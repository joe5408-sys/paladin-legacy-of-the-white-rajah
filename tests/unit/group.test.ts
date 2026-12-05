/**
 * Deeper battles, stage 1: the group engine. It runs a fight of Adrian against
 * one to three enemies with time bars, by applying the duel rules (battle.ts) to
 * one enemy at a time.
 */
import { describe, expect, it } from 'vitest';
import { canUse, createBattle, enemyAction, playerAction, type Command } from '../../src/game/combat/battle';
import {
  createGroup,
  describeGroupEvent,
  REMEDY_HEAL,
  groupCanUse,
  groupEnemyAction,
  groupPlayerAction,
  groupTick,
  nextReady,
  standing,
  type GroupState,
} from '../../src/game/combat/group';
import { ENCOUNTERS, enemiesOf, PLAYER_BATTLE_STATS, RIVER_WARD, type EnemyDef } from '../../src/data/encounters';

const P = { ...PLAYER_BATTLE_STATS, ward: RIVER_WARD };
const base = { enemyAttackText: 'strikes', sprite: 'guardian' as const };
const A: EnemyDef = { ...base, enemyName: 'A', enemyMaxHp: 10, enemyAttack: 3 };
const B: EnemyDef = { ...base, enemyName: 'B', enemyMaxHp: 10, enemyAttack: 4, speed: 2 };
const SLOW_B: EnemyDef = { ...B, speed: 1 };

/** Adrian acts, then every enemy that is ready before his next turn acts. Returns the state at his next command. */
function round(state: GroupState, defs: EnemyDef[], cmd: Command, target?: number) {
  let s = groupPlayerAction(state, P, defs, cmd, target)!.state;
  const actors: number[] = [];
  while (s.phase === 'running') {
    const next = nextReady(s, defs);
    s = next.state;
    if (next.actor === 'player') break;
    actors.push(next.actor);
    s = groupEnemyAction(s, P, defs, next.actor).state;
  }
  return { state: s, actors };
}

describe('createGroup', () => {
  it('Adrian opens; enemies start part-way, staggered', () => {
    const g = createGroup(P, [A, B]);
    expect(g.phase).toBe('command');
    expect(g.playerGauge).toBe(1);
    expect(g.enemies.map((e) => e.gauge)).toEqual([0.5, 0.35]);
    expect(g.round).toBe(1);
  });
});

describe('targeting', () => {
  it('hits only the chosen enemy; the default is the first one standing', () => {
    const g = createGroup(P, [A, B]);
    const hit = groupPlayerAction(g, P, [A, B], 'attack', 1)!;
    expect(hit.state.enemies.map((e) => e.hp)).toEqual([10, 10 - P.attack]);
    expect(hit.event.enemy).toBe(1);
    expect(groupPlayerAction(g, P, [A, B], 'attack')!.state.enemies[0].hp).toBe(10 - P.attack);
  });

  it('re-aims a stale target at the first enemy still standing', () => {
    const g = createGroup(P, [A, B]);
    const down: GroupState = { ...g, enemies: [{ ...g.enemies[0], hp: 0, out: 'defeated' }, g.enemies[1]] };
    const hit = groupPlayerAction(down, P, [A, B], 'attack', 0)!;
    expect(hit.event.enemy).toBe(1);
    expect(hit.state.enemies[0].hp).toBe(0);
    expect(standing(hit.state)).toEqual([1]);
  });
});

describe('victory and defeat', () => {
  it('needs every enemy out', () => {
    let g = createGroup(P, [A, SLOW_B]);
    g = groupPlayerAction(g, P, [A, SLOW_B], 'skill', 0)!.state; // 10 damage: A falls
    expect(g.enemies[0].out).toBe('defeated');
    expect(g.phase).toBe('running');
    g = { ...g, phase: 'command' };
    g = groupPlayerAction(g, P, [A, SLOW_B], 'skill', 1)!.state;
    expect(g.phase).toBe('victory');
  });

  it('an enemy that yields is out but keeps its HP', () => {
    const gate = ENCOUNTERS.crowned_sentinel_gate;
    const g = createGroup(P, enemiesOf(gate));
    const near: GroupState = { ...g, enemies: [{ ...g.enemies[0], hp: gate.yieldAt! + 1 }] };
    const r = groupPlayerAction(near, P, enemiesOf(gate), 'attack')!;
    expect(r.state.enemies[0].out).toBe('yielded');
    expect(r.state.enemies[0].hp).toBeGreaterThan(0);
    expect(r.state.phase).toBe('victory');
  });

  it('ends in defeat when Adrian falls, and then accepts no command', () => {
    let g = createGroup(P, [A]);
    g = { ...g, playerHp: 2, phase: 'running' };
    g = groupEnemyAction(g, P, [A], 0).state;
    expect(g.phase).toBe('defeat');
    expect(groupCanUse(g, 'attack')).toBe(false);
    expect(groupPlayerAction(g, P, [A], 'attack')).toBeNull();
  });
});

describe('Defend and River Ward against a group', () => {
  it('Defend softens every hit until Adrian acts again, then wears off', () => {
    const defs = [A, SLOW_B];
    const r = round(createGroup(P, defs), defs, 'defend');
    expect(r.actors).toEqual([0, 1]);
    expect(r.state.playerHp).toBe(P.maxHp - Math.round(3 * P.defendMultiplier) - Math.round(4 * P.defendMultiplier));
    expect(r.state.defending).toBe(false);
  });

  it('River Ward blocks only the first hit', () => {
    const defs = [A, SLOW_B];
    const r = round(createGroup(P, defs), defs, 'ward');
    expect(r.state.playerHp).toBe(P.maxHp - 4); // A's hit swallowed, B's lands
    expect(r.state.warded).toBe(false);
  });
});

describe('turn order from the time bars (wait mode)', () => {
  it('equal speeds alternate: Adrian, enemy, Adrian, enemy', () => {
    let g = createGroup(P, [A]);
    for (let i = 0; i < 3; i++) {
      const r = round(g, [A], 'defend');
      expect(r.actors).toEqual([0]);
      expect(r.state.phase).toBe('command');
      g = r.state;
    }
    expect(g.round).toBe(4);
  });

  it('an enemy twice as fast acts twice per Adrian turn', () => {
    const r1 = round(createGroup(P, [B]), [B], 'defend');
    const r2 = round(r1.state, [B], 'defend');
    expect(r1.actors.length + r2.actors.length).toBe(4);
  });

  it('a tie goes to Adrian', () => {
    const g = createGroup(P, [A]);
    const tied: GroupState = { ...g, phase: 'running', playerGauge: 0.5, enemies: [{ ...g.enemies[0], gauge: 0.5 }] };
    expect(nextReady(tied, [A]).actor).toBe('player');
  });

  it('counts heavy blows per enemy', () => {
    const heavy = { every: 2, damage: 9, guardedMultiplier: 0, chargeText: 'winds up', attackText: 'smashes' };
    const defs: EnemyDef[] = [{ ...A, heavy }, SLOW_B];
    let g = round(createGroup(P, defs), defs, 'defend').state; // round 1: both attack normally
    g = round(g, defs, 'defend').state; // round 2: A (its own turn 2) winds up; B just attacks
    expect(g.enemies[0].charging).toBe(true);
    expect(g.enemies[1].charging).toBe(false);
  });
});

describe('Sweeping Light', () => {
  const SWEEPER = { ...P, sweep: { name: 'Sweeping Light', damage: 6 } };
  const ARMOURED: EnemyDef = { ...A, armor: { attackDamage: 1, glanceText: 'clang', breakText: 'crack' } };

  it('hits every standing enemy and spends one Radiant Strike use', () => {
    const defs = [A, SLOW_B];
    const r = groupPlayerAction(createGroup(SWEEPER, defs), SWEEPER, defs, 'sweep')!;
    expect(r.state.enemies.map((e) => e.hp)).toEqual([4, 4]);
    expect(r.state.skillCharges).toBe(SWEEPER.skillCharges - 1);
    expect(r.event).toMatchObject({ kind: 'sweep', damage: 12, hits: [{ enemy: 0, damage: 6 }, { enemy: 1, damage: 6 }] });
    expect(describeGroupEvent(r.event, SWEEPER, defs)).toContain('Sweeping Light');
    expect(r.state.phase).toBe('running');
  });

  it('only glances off armour and never breaks it', () => {
    const defs = [ARMOURED, A];
    const r = groupPlayerAction(createGroup(SWEEPER, defs), SWEEPER, defs, 'sweep')!;
    expect(r.state.enemies[0]).toMatchObject({ hp: 9, armored: true });
    expect(r.event).toMatchObject({ hits: [{ enemy: 0, damage: 1, armored: true }, { enemy: 1, damage: 6 }] });
  });

  it('can end the fight', () => {
    const weak: EnemyDef = { ...A, enemyMaxHp: 5 };
    const r = groupPlayerAction(createGroup(SWEEPER, [weak, weak]), SWEEPER, [weak, weak], 'sweep')!;
    expect(r.state.enemies.map((e) => e.out)).toEqual(['defeated', 'defeated']);
    expect(r.state.phase).toBe('victory');
  });

  it('is refused until learned, and with no uses left', () => {
    const g = createGroup(P, [A]);
    expect(groupCanUse(g, 'sweep', P)).toBe(false);
    expect(groupPlayerAction(g, P, [A], 'sweep')).toBeNull();
    expect(groupCanUse({ ...g, skillCharges: 0 }, 'sweep', SWEEPER)).toBe(false);
  });
});

describe('items in battle', () => {
  const stocked = (hp: number, extra: Partial<GroupState> = {}) =>
    ({ ...createGroup(P, [A], { hp, items: { remedy: 2, tonic: 1 } }), ...extra }) as GroupState;

  it('a fight can start at the HP Adrian has, carrying his items', () => {
    const g = createGroup(P, [A], { hp: 12, items: { remedy: 2, tonic: 0 } });
    expect(g.playerHp).toBe(12);
    expect(g.playerMaxHp).toBe(P.maxHp);
    expect(g.items).toEqual({ remedy: 2, tonic: 0 });
    expect(createGroup(P, [A]).items).toEqual({ remedy: 0, tonic: 0 });
    expect(createGroup(P, [A], { hp: 999 }).playerHp).toBe(P.maxHp);
  });

  it('a Remedy heals up to 15 HP and takes the turn', () => {
    const r = groupPlayerAction(stocked(10), P, [A], 'remedy')!;
    expect(r.state.playerHp).toBe(10 + REMEDY_HEAL);
    expect(r.state.items.remedy).toBe(1);
    expect(r.state.phase).toBe('running');
    expect(r.state.round).toBe(2);
    expect(r.event).toMatchObject({ kind: 'item', item: 'remedy', heal: REMEDY_HEAL });
    expect(groupPlayerAction(stocked(P.maxHp - 4), P, [A], 'remedy')!.state.playerHp).toBe(P.maxHp);
  });

  it('a Tonic restores one Radiant Strike use', () => {
    const r = groupPlayerAction(stocked(20, { skillCharges: 0 }), P, [A], 'tonic')!;
    expect(r.state.skillCharges).toBe(1);
    expect(r.state.items.tonic).toBe(0);
  });

  it('an item that cannot help is refused and costs nothing', () => {
    const full = stocked(P.maxHp);
    expect(groupCanUse(full, 'remedy', P)).toBe(false);
    expect(groupPlayerAction(full, P, [A], 'remedy')).toBeNull();
    expect(groupCanUse(full, 'tonic', P)).toBe(false); // uses already full
    const none = createGroup(P, [A], { hp: 5 });
    expect(groupPlayerAction(none, P, [A], 'remedy')).toBeNull();
    expect(groupPlayerAction({ ...none, skillCharges: 0 }, P, [A], 'tonic')).toBeNull();
  });
});

describe('active mode tick', () => {
  /** Ticks in 0.1 s steps until someone is ready or `seconds` pass. */
  function until(state: GroupState, defs: EnemyDef[], seconds: number) {
    let s = state;
    for (let t = 0; t < seconds - 1e-9; t += 0.1) {
      const r = groupTick(s, defs, 0.1);
      s = r.state;
      if (r.actor !== null) return { state: s, actor: r.actor, at: Math.round((t + 0.1) * 10) / 10 };
    }
    return { state: s, actor: null, at: seconds };
  }
  const afterAdrian = () => groupPlayerAction(createGroup(P, [A]), P, [A], 'defend')!.state;

  it('the enemy is ready after 1 s, Adrian after 2 s (bars fill in 2 s; the enemy starts half full)', () => {
    const first = until(afterAdrian(), [A], 5);
    expect(first).toMatchObject({ actor: 0, at: 1 });
    const acted = groupEnemyAction(first.state, P, [A], 0).state;
    const second = until(acted, [A], 5);
    expect(second).toMatchObject({ actor: 'player', at: 1 });
    expect(second.state.phase).toBe('command');
    expect(second.state.defending).toBe(false);
  });

  it('clamps a long frame to 0.1 s', () => {
    const s = afterAdrian();
    expect(groupTick(s, [A], 5).state).toEqual(groupTick(s, [A], 0.1).state);
  });

  it('enemies keep filling while Adrian is choosing, and can defeat him before he acts', () => {
    const g = createGroup(P, [A]); // phase 'command'
    const r = until({ ...g, playerHp: 2 }, [A], 5);
    expect(r.actor).toBe(0);
    const hit = groupEnemyAction(r.state, P, [A], 0).state;
    expect(hit.phase).toBe('defeat');
    expect(groupPlayerAction(hit, P, [A], 'attack')).toBeNull();
    expect(groupTick(hit, [A], 0.1)).toEqual({ state: hit, actor: null });
  });

  it('an enemy whose bar is full acts before a second one', () => {
    const g = afterAdrian();
    const both: GroupState = { ...g, enemies: [g.enemies[0], { ...g.enemies[0] }].map((e) => ({ ...e, gauge: 1 })) };
    expect(groupTick(both, [A, A], 0.1).actor).toBe(0);
  });
});

describe('equivalence with the duel rules (the balance guarantee)', () => {
  // Small seeded generator: the same sequences on every run.
  function rng(seed: number) {
    return () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  const CMDS: Command[] = ['attack', 'skill', 'defend', 'ward'];

  for (const enc of Object.values(ENCOUNTERS)) {
    it(`${enc.id}: a one-enemy group plays exactly like the duel`, () => {
      const defs = enemiesOf(enc);
      for (let seed = 1; seed <= 200; seed++) {
        const r = rng(seed * 7919);
        let duel = createBattle(P, enc);
        let group = createGroup(P, defs);
        const same = (when: string) => {
          const e = group.enemies[0];
          expect(
            [group.playerHp, e.hp, e.armored, e.charging, group.skillCharges, group.wardCharges, group.warded],
            `${enc.id} seed ${seed} ${when}`,
          ).toEqual([duel.playerHp, duel.enemyHp, duel.armored, duel.charging, duel.skillCharges, duel.wardCharges, duel.warded]);
        };
        for (let step = 0; step < 200; step++) {
          const legal = CMDS.filter((c) => canUse(duel, c));
          const cmd = legal[Math.floor(r() * legal.length)];
          expect(groupCanUse(group, cmd)).toBe(true);
          const d = playerAction(duel, P, cmd, enc)!;
          const g = groupPlayerAction(group, P, defs, cmd)!;
          expect({ ...g.event, enemy: undefined }).toEqual({ ...d.event, enemy: undefined });
          duel = d.state;
          group = g.state;
          same('after Adrian');
          if (duel.phase === 'victory') {
            expect(group.phase).toBe('victory');
            break;
          }
          const ready = nextReady(group, defs);
          expect(ready.actor).toBe(0);
          const de = enemyAction(duel, P, enc)!;
          const ge = groupEnemyAction(ready.state, P, defs, 0);
          expect({ ...ge.event, enemy: undefined }).toEqual({ ...de.event, enemy: undefined });
          duel = de.state;
          group = ge.state;
          same('after the enemy');
          if (duel.phase === 'defeat') {
            expect(group.phase).toBe('defeat');
            break;
          }
          const back = nextReady(group, defs);
          expect(back.actor).toBe('player');
          group = back.state;
          expect(group.defending).toBe(duel.defending);
        }
        expect(['victory', 'defeat']).toContain(duel.phase);
      }
    });
  }
});
