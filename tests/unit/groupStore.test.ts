/**
 * Deeper battles, stage 1: the game store runs fights on the group engine,
 * in Wait and Active battle time.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createBattle, enemyAction, playerAction, type Command } from '../../src/game/combat/battle';
import { ENCOUNTERS, PLAYER_BATTLE_STATS, type EncounterDef } from '../../src/data/encounters';
import { gameStore } from '../../src/game/core/gameStore';
import { settingsStore } from '../../src/game/settings/settings';

const s = () => gameStore.getState();
const b = () => s().battle!;

const base = { enemyAttackText: 'strikes', sprite: 'guardian' as const };
const PAIR: EncounterDef = {
  ...ENCOUNTERS.covenant_guardian,
  id: 'test_pair',
  tutorial: false,
  victoryFlags: ['met_lim'],
  victoryDialogue: undefined,
  enemies: [
    { ...base, enemyName: 'Shard', enemyMaxHp: 10, enemyAttack: 3 },
    { ...base, enemyName: 'Wisp', enemyMaxHp: 10, enemyAttack: 4 },
  ],
};

/** Advances message stages until Adrian can act again or the fight ends. */
function toCommand() {
  for (let i = 0; i < 50 && !['command', 'victory', 'defeat'].includes(b().stage); i++) s().advanceBattle();
}
function start(id: string) {
  s().reset();
  expect(s().startBattle(id)).toBe(true);
  s().advanceBattle(); // intro → command
}

beforeAll(() => void (ENCOUNTERS.test_pair = PAIR));
afterAll(() => void delete ENCOUNTERS.test_pair);
beforeEach(() => settingsStore.getState().update({ battleTime: 'wait' }));

describe('a group fight through the store (wait mode)', () => {
  it('hits the chosen enemy, and both enemies act before the next command', () => {
    start('test_pair');
    expect(b().enemies.map((e) => e.enemyName)).toEqual(['Shard', 'Wisp']);
    expect(s().chooseCommand('attack', 1)).toBe(true);
    expect(b().state.enemies.map((e) => e.hp)).toEqual([10, 4]);
    expect(b().lastEvent).toMatchObject({ kind: 'attack', enemy: 1 });
    expect(b().message).toContain('Wisp');
    const seen: string[] = [];
    for (let i = 0; i < 10 && b().stage !== 'command'; i++) {
      s().advanceBattle();
      if (b().stage === 'enemy_action') seen.push(b().message);
    }
    expect(seen).toHaveLength(2);
    expect(seen[0]).toContain('Shard');
    expect(seen[1]).toContain('Wisp');
    expect(b().state.playerHp).toBe(PLAYER_BATTLE_STATS.maxHp - 7);
  });

  it('is won only when both are down, and sets the victory flags once', () => {
    start('test_pair');
    s().chooseCommand('skill', 0);
    toCommand();
    expect(b().stage).toBe('command');
    expect(s().flags.met_lim).toBeUndefined();
    s().chooseCommand('skill', 1);
    toCommand();
    expect(b().stage).toBe('victory');
    s().advanceBattle();
    expect(s().battle).toBeNull();
    expect(s().flags.met_lim).toBe(true);
  });

  it('retry after a defeat restores Adrian, both enemies and the bars', () => {
    start('test_pair');
    gameStore.setState({ battle: { ...b(), state: { ...b().state, playerHp: 1 } } });
    s().chooseCommand('skill', 0); // one enemy down, charges spent, bars moved
    toCommand();
    expect(b().stage).toBe('defeat');
    expect(s().retryBattle()).toBe(true);
    expect(b().stage).toBe('command');
    expect(b().state).toMatchObject({ playerHp: PLAYER_BATTLE_STATS.maxHp, skillCharges: PLAYER_BATTLE_STATS.skillCharges, playerGauge: 1, round: 1 });
    expect(b().state.enemies.map((e) => [e.hp, e.out, e.gauge])).toEqual([[10, null, 0.5], [10, null, 0.35]]);
  });
});

describe('the story bosses through the store', () => {
  it('the Covenant Guardian fight ends with the same HP as the duel rules give', () => {
    const cmds: Command[] = ['attack', 'defend', 'skill', 'attack', 'skill', 'attack', 'attack', 'attack'];
    const enc = ENCOUNTERS.covenant_guardian;
    let duel = createBattle(PLAYER_BATTLE_STATS, enc);
    for (const c of cmds) {
      duel = playerAction(duel, PLAYER_BATTLE_STATS, c, enc)!.state;
      if (duel.phase === 'victory') break;
      duel = enemyAction(duel, PLAYER_BATTLE_STATS, enc)!.state;
    }
    expect(duel.phase).toBe('victory');

    start('covenant_guardian');
    for (const c of cmds) {
      if (b().stage !== 'command') break;
      s().chooseCommand(c);
      toCommand();
    }
    expect(b().stage).toBe('victory');
    expect(b().state.playerHp).toBe(duel.playerHp);
    expect(b().state.enemies[0].hp).toBe(0);
  });
});

describe('active battle time', () => {
  const tick = (seconds: number) => {
    for (let t = 0; t < seconds - 1e-9; t += 0.1) s().tickBattle(0.1);
  };

  it('does nothing in wait mode', () => {
    start('test_pair');
    const before = b().state;
    tick(3);
    expect(b().state).toBe(before);
  });

  it('enemies act in real time, even while the command menu is open', () => {
    settingsStore.getState().update({ battleTime: 'active' });
    start('test_pair');
    expect(b().stage).toBe('command');
    tick(1); // the first enemy's bar (half full) fills in 1 s
    expect(b().stage).toBe('enemy_action');
    expect(b().message).toContain('Shard');
    s().advanceBattle();
    expect(b().stage).toBe('command'); // Adrian's bar is still full
  });

  it('after Adrian acts, the fight waits for the bars', () => {
    settingsStore.getState().update({ battleTime: 'active' });
    start('test_pair');
    s().chooseCommand('defend');
    s().advanceBattle();
    expect(b().stage).toBe('waiting');
    for (let i = 0; i < 100 && b().stage !== 'command'; i++) {
      if (b().stage === 'waiting') s().tickBattle(0.1);
      else s().advanceBattle();
    }
    expect(b().stage).toBe('command');
    expect(b().state.playerHp).toBeLessThan(PLAYER_BATTLE_STATS.maxHp);
  });

  it('no time passes while the game is paused', () => {
    settingsStore.getState().update({ battleTime: 'active' });
    start('test_pair');
    s().setPaused(true);
    const before = b().state;
    tick(3);
    expect(b().state).toBe(before);
    s().setPaused(false);
  });

  it('switching Wait/Active in the middle of a fight never strands it', () => {
    for (const from of ['wait', 'active'] as const) {
      settingsStore.getState().update({ battleTime: from });
      start('test_pair');
      s().chooseCommand('defend');
      s().advanceBattle(); // an enemy's action (wait) or 'waiting' (active)
      settingsStore.getState().update({ battleTime: from === 'wait' ? 'active' : 'wait' });
      for (let i = 0; i < 200 && b().stage !== 'command'; i++) {
        s().tickBattle(0.1);
        if (b().stage !== 'command') s().advanceBattle();
      }
      expect(b().stage, `from ${from}`).toBe('command');
    }
  });
});
