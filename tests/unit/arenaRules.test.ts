/** Deeper battles, stage 1: when a beaten enemy fades from the arena. */
import { describe, expect, it } from 'vitest';
import { enemyFades } from '../../src/game/combat/arenaRules';
import type { GroupEvent } from '../../src/game/combat/group';

const hit: GroupEvent = { kind: 'attack', actor: 'player', damage: 6, enemy: 0 };
const defend: GroupEvent = { kind: 'defend', actor: 'player', damage: 0, enemy: 0 };
const base = { index: 0, kneels: false, enemies: 2, victory: false };

describe('enemyFades', () => {
  it('in a group, a beaten enemy stays for its own hit animation, then fades', () => {
    expect(enemyFades({ ...base, out: 'defeated', event: hit, t: 0.2 })).toBe(false);
    expect(enemyFades({ ...base, out: 'defeated', event: hit, t: 1 })).toBe(true);
  });

  it('stays gone when Adrian then defends (an event that names enemy 0 but is not a hit)', () => {
    expect(enemyFades({ ...base, out: 'defeated', event: defend, t: 0.1 })).toBe(true);
  });

  it('an enemy beaten by Sweeping Light also shows its hit first', () => {
    const sweep: GroupEvent = { kind: 'sweep', actor: 'player', damage: 12, hits: [{ enemy: 0, damage: 6 }, { enemy: 1, damage: 6 }], enemy: 0 };
    expect(enemyFades({ ...base, index: 1, out: 'defeated', event: sweep, t: 0.2 })).toBe(false);
    expect(enemyFades({ ...base, index: 1, out: 'defeated', event: sweep, t: 1 })).toBe(true);
  });

  it('a lone boss fades only at the victory, and a kneeling one never does', () => {
    const lone = { ...base, enemies: 1, event: hit, t: 1 };
    expect(enemyFades({ ...lone, out: 'defeated' })).toBe(false);
    expect(enemyFades({ ...lone, out: 'defeated', victory: true })).toBe(true);
    expect(enemyFades({ ...lone, out: 'yielded', victory: true })).toBe(true);
    expect(enemyFades({ ...lone, out: 'yielded', victory: true, kneels: true })).toBe(false);
  });

  it('an enemy still fighting never fades', () => {
    expect(enemyFades({ ...base, out: null, event: hit, t: 1, victory: true })).toBe(false);
  });
});
