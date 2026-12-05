/**
 * Deeper battles, stage 2: levels, stats by level, the chapter floor and boss rewards.
 */
import { describe, expect, it } from 'vitest';
import { floorLevel, levelFor, MAX_LEVEL, statsForLevel, xpToNext, XP_FOR_LEVEL } from '../../src/game/combat/growth';
import { CHAPTER3_MAX_HP, ENCOUNTERS, enemiesOf, PLAYER_BATTLE_STATS, playerStatsFor, RIVER_WARD } from '../../src/data/encounters';
import { createGroup, groupPlayerAction } from '../../src/game/combat/group';
import type { StoryFlags } from '../../src/game/core/flags';

describe('stats by level', () => {
  it('level 1 and level 3 reproduce the story stats exactly', () => {
    expect(statsForLevel(1)).toEqual({ maxHp: 30, attack: 6, skillDamage: 10 });
    expect(statsForLevel(3)).toEqual({ maxHp: CHAPTER3_MAX_HP, attack: 6, skillDamage: 10 });
  });

  it('grows 3 HP a level, and attack from level 4', () => {
    expect(statsForLevel(2).maxHp).toBe(33);
    expect(statsForLevel(4)).toEqual({ maxHp: 39, attack: 7, skillDamage: 11 });
    expect(statsForLevel(MAX_LEVEL)).toEqual({ maxHp: 57, attack: 10, skillDamage: 14 });
  });
});

describe('levels', () => {
  it('follows the XP table', () => {
    expect(XP_FOR_LEVEL.slice(1)).toEqual([0, 60, 110, 170, 240, 320, 410, 510, 620, 740]);
    expect(levelFor(0, {})).toBe(1);
    expect(levelFor(59, {})).toBe(1);
    expect(levelFor(60, {})).toBe(2);
    expect(levelFor(99999, {})).toBe(MAX_LEVEL);
  });

  it('never drops below the chapter floor, and the floor gives no XP', () => {
    expect(floorLevel({})).toBe(1);
    expect(floorLevel({ chapter3_started: true })).toBe(3);
    expect(levelFor(0, { chapter3_started: true })).toBe(3);
    expect(xpToNext(0, { chapter3_started: true })).toBe(170);
  });

  it('says how much XP the next level needs, or null at the cap', () => {
    expect(xpToNext(50, {})).toBe(10);
    expect(xpToNext(740, {})).toBeNull();
  });
});

describe("Adrian's battle stats", () => {
  const guardian = ENCOUNTERS.covenant_guardian;

  it('with no XP are exactly the stats the story was balanced on', () => {
    expect(playerStatsFor({}, guardian)).toEqual(PLAYER_BATTLE_STATS);
    expect(playerStatsFor({ chapter3_started: true }, guardian).maxHp).toBe(CHAPTER3_MAX_HP);
  });

  it('at level 2 he has 33 HP and knows Sweeping Light', () => {
    const s = playerStatsFor({}, guardian, 60);
    expect(s.maxHp).toBe(33);
    expect(s.sweep).toEqual({ name: 'Sweeping Light', damage: 6 });
    expect(playerStatsFor({ c2_learned_ward: true }, guardian, 60).ward).toEqual(RIVER_WARD);
  });
});

describe('story bosses', () => {
  // In story order, with the flags of the chapter each is fought in.
  const bosses: [string, StoryFlags][] = [
    ['covenant_guardian', {}],
    ['hollow_sentinel', { chapter1_started: true }],
    ['training_spirit', { chapter2_started: true }],
    ['hollow_warden', { chapter2_started: true, c2_learned_ward: true }],
    ['iron_warden', { chapter2_started: true, c2_learned_ward: true }],
    ['crowned_sentinel_gate', { chapter3_started: true, c2_learned_ward: true }],
    ['crowned_sentinel_final', { chapter3_started: true, c2_learned_ward: true }],
  ];

  it('covers every encounter, and each gives XP and an item', () => {
    expect(bosses.map(([id]) => id).sort()).toEqual(Object.keys(ENCOUNTERS).sort());
    for (const [id] of bosses) {
      expect(ENCOUNTERS[id].xp, id).toBeGreaterThan(0);
      expect(['remedy', 'tonic'], id).toContain(ENCOUNTERS[id].reward);
    }
  });

  it('a player who fights only the bosses meets each one on the floor: exactly as balanced today', () => {
    let xp = 0;
    for (const [id, flags] of bosses) {
      const enc = ENCOUNTERS[id];
      expect(levelFor(xp, flags), id).toBe(floorLevel(flags));
      // The stats the story was balanced on, written out: 30 HP (36 in Chapter 3), attack 6,
      // Radiant Strike 10 with 2 uses, River Ward once learned or while it is taught.
      const chapter3 = !!flags.chapter3_started;
      expect(playerStatsFor(flags, enc, xp), id).toEqual({
        maxHp: chapter3 ? 36 : 30,
        attack: 6,
        skillName: 'Radiant Strike',
        skillDamage: 10,
        skillCharges: 2,
        defendMultiplier: 0.5,
        ...(flags.c2_learned_ward || enc.teachesWard ? { ward: RIVER_WARD } : {}),
        // New, and deliberate: from level 2 (so at the Chapter 3 floor) Adrian also knows Sweeping
        // Light. Against one enemy it is never better than Attack (next test), so no boss is easier.
        ...(chapter3 ? { sweep: { name: 'Sweeping Light', damage: 6 } } : {}),
      });
      xp += enc.xp!;
    }
  });

  it('Sweeping Light never beats a plain Attack against a lone boss, armoured or not', () => {
    for (const [id, flags] of bosses) {
      const enc = ENCOUNTERS[id];
      const player = playerStatsFor({ ...flags, chapter3_started: true }, enc, 740); // the strongest he can be
      const defs = enemiesOf(enc);
      const fresh = createGroup(player, defs);
      const sweep = groupPlayerAction(fresh, player, defs, 'sweep')!;
      const attack = groupPlayerAction(fresh, player, defs, 'attack')!;
      expect(sweep.event.damage, id).toBeLessThanOrEqual(attack.event.damage);
      expect(sweep.state.enemies[0].armored, id).toBe(fresh.enemies[0].armored); // armour never broken
      expect(sweep.state.skillCharges, id).toBe(fresh.skillCharges - 1); // and it costs a use
    }
  });
});
