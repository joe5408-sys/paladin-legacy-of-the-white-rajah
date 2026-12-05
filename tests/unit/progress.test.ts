/**
 * Deeper battles, stage 2: experience, items and carried HP in the game state.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ENCOUNTERS, type EncounterDef } from '../../src/data/encounters';
import { gameStore, ITEM_CAP, statusOf } from '../../src/game/core/gameStore';
import { settingsStore } from '../../src/game/settings/settings';
import '../../src/chapters/chapter1/content';
import '../../src/chapters/chapter2/content';
import '../../src/chapters/chapter3/content';

const s = () => gameStore.getState();
const b = () => s().battle!;
const setProgress = (p: Partial<ReturnType<typeof s>['progress']>) => gameStore.setState({ progress: { ...s().progress, ...p } });

const base = { enemyAttackText: 'strikes', sprite: 'guardian' as const };
/** A weak field enemy worth enough XP to reach level 2 in one fight. */
const FIELD: EncounterDef = {
  ...ENCOUNTERS.covenant_guardian,
  id: 'test_field',
  tutorial: false,
  field: true,
  xp: 60,
  reward: undefined,
  victoryFlags: [],
  victoryDialogue: undefined,
  enemies: [{ ...base, enemyName: 'Shard', enemyMaxHp: 6, enemyAttack: 3 }],
};
/** A boss that hits hard enough to lose to. */
const BRUTE: EncounterDef = { ...FIELD, id: 'test_brute', field: false, xp: 5, reward: 'remedy', enemies: [{ ...base, enemyName: 'Brute', enemyMaxHp: 40, enemyAttack: 30 }] };

function start(id: string) {
  expect(s().startBattle(id)).toBe(true);
  s().advanceBattle(); // intro → command
}
function toCommand() {
  for (let i = 0; i < 50 && !['command', 'victory', 'defeat'].includes(b().stage); i++) s().advanceBattle();
}
function win() {
  for (let i = 0; i < 60 && b().stage !== 'victory'; i++) {
    if (b().stage === 'command') s().chooseCommand(b().state.skillCharges > 0 ? 'skill' : 'attack');
    else s().advanceBattle();
  }
  expect(b().stage).toBe('victory');
}

beforeAll(() => {
  ENCOUNTERS.test_field = FIELD;
  ENCOUNTERS.test_brute = BRUTE;
});
afterAll(() => {
  delete ENCOUNTERS.test_field;
  delete ENCOUNTERS.test_brute;
});
beforeEach(() => {
  settingsStore.getState().update({ battleTime: 'wait' });
  s().reset();
});

describe('a new game', () => {
  it('starts at level 1 with full HP and nothing carried', () => {
    expect(s().progress).toEqual({ xp: 0, hp: 30, remedy: 0, tonic: 0 });
  });
});

describe('winning a boss fight', () => {
  it('shows the rewards on the Victory screen and banks them on continue', () => {
    start('covenant_guardian');
    win();
    expect(b().spoils).toEqual({ xp: 10, levelBefore: 1, levelAfter: 1, learned: [], items: ['remedy'] });
    expect(s().progress).toEqual({ xp: 0, hp: 30, remedy: 0, tonic: 0 }); // nothing yet
    const endHp = b().state.playerHp;
    s().advanceBattle();
    expect(s().battle).toBeNull();
    expect(s().progress).toEqual({ xp: 10, hp: endHp, remedy: 1, tonic: 0 });
    expect(s().flags.guardian_defeated).toBe(true);
  });

  it('banks nothing if the player quits to the title on the Victory screen', () => {
    start('covenant_guardian');
    win();
    s().returnToTitle();
    expect(s().progress.xp).toBe(0);
    expect(s().progress.remedy).toBe(0);
    expect(s().flags.guardian_defeated).toBeUndefined();
  });

  it('never carries more than 9 of an item', () => {
    setProgress({ remedy: ITEM_CAP });
    start('covenant_guardian');
    win();
    s().advanceBattle();
    expect(s().progress.remedy).toBe(ITEM_CAP);
  });

  it('a story boss is always met at full HP', () => {
    setProgress({ hp: 7 });
    start('covenant_guardian');
    expect(b().state.playerHp).toBe(30);
  });
});

describe('items across a fight', () => {
  it('one used in a lost fight comes back on retry', () => {
    setProgress({ remedy: 2 });
    start('test_brute'); // 30 damage a hit: Adrian falls to the first blow
    gameStore.setState({ battle: { ...b(), state: { ...b().state, playerHp: 20 } } });
    expect(s().chooseCommand('remedy')).toBe(true);
    expect(b().state.items.remedy).toBe(1);
    toCommand();
    expect(b().stage).toBe('defeat');
    expect(s().retryBattle()).toBe(true);
    expect(b().state.items.remedy).toBe(2);
    expect(s().progress.remedy).toBe(2);
  });

  it('one used in a won fight is gone', () => {
    setProgress({ tonic: 1 });
    start('test_field');
    gameStore.setState({ battle: { ...b(), state: { ...b().state, skillCharges: 0 } } });
    expect(s().chooseCommand('tonic')).toBe(true);
    toCommand();
    win();
    s().advanceBattle();
    expect(s().progress.tonic).toBe(0);
  });
});

describe('field fights and levels', () => {
  it('a field fight starts at the HP Adrian has, and he keeps what is left', () => {
    setProgress({ hp: 14 });
    start('test_field');
    expect(b().state.playerHp).toBe(14);
  });

  it('reaching 60 XP makes level 2: +3 HP and Sweeping Light', () => {
    setProgress({ hp: 20 });
    start('test_field');
    win();
    expect(b().spoils).toMatchObject({ xp: 60, levelBefore: 1, levelAfter: 2, learned: ['Sweeping Light'] });
    const endHp = b().state.playerHp;
    s().advanceBattle();
    expect(s().progress).toMatchObject({ xp: 60, hp: endHp + 3 });
    start('covenant_guardian');
    expect(b().player.sweep).toEqual({ name: 'Sweeping Light', damage: 6 });
    expect(b().state.playerMaxHp).toBe(33);
  });
});

describe('using a Remedy outside battle', () => {
  it('heals 15 HP while exploring', () => {
    setProgress({ hp: 10, remedy: 1 });
    expect(s().useRemedy()).toBe(true);
    expect(s().progress).toMatchObject({ hp: 25, remedy: 0 });
  });

  it('is refused at full HP, with none left, and during a battle', () => {
    setProgress({ remedy: 1 });
    expect(s().useRemedy()).toBe(false); // full HP
    setProgress({ hp: 10, remedy: 0 });
    expect(s().useRemedy()).toBe(false);
    setProgress({ remedy: 1 });
    start('covenant_guardian');
    expect(s().useRemedy()).toBe(false);
    expect(s().progress.remedy).toBe(1);
  });
});

describe('a new chapter', () => {
  it('keeps XP and items and restores full HP at the new floor', () => {
    setProgress({ xp: 85, hp: 4, remedy: 2, tonic: 1 });
    s().startChapter(3);
    expect(s().progress).toEqual({ xp: 85, hp: 36, remedy: 2, tonic: 1 });
  });
});

describe('the Status screen', () => {
  it('shows the fight in progress, not the numbers from before it', () => {
    setProgress({ hp: 30, remedy: 2 });
    expect(statusOf(s())).toMatchObject({ level: 1, hp: 30, maxHp: 30, remedy: 2, tonic: 0 });
    start('test_brute');
    gameStore.setState({ battle: { ...b(), state: { ...b().state, playerHp: 9, items: { remedy: 1, tonic: 0 } } } });
    expect(statusOf(s())).toMatchObject({ hp: 9, maxHp: 30, remedy: 1 });
  });
});
