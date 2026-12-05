/**
 * Phase 10.2: play-test kit. Records objective times and battle results on the
 * device and turns them into a summary the tester can copy.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { gameStore } from '../../src/game/core/gameStore';
import { SCHEMA_VERSION } from '../../src/game/save/save';
import { eventsFor, flushFps, sampleFrame, startPlaytestRecorder, summarize, type PlaytestEvent } from '../../src/game/playtest/playtest';

const s = () => gameStore.getState();

/** In-memory stand-in for localStorage. */
function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

function winBattle() {
  for (let i = 0; i < 100 && s().battle && s().battle!.stage !== 'victory'; i++) {
    if (s().battle!.stage === 'command') s().chooseCommand(s().battle!.state.skillCharges > 0 ? 'skill' : 'attack');
    else s().advanceBattle();
  }
}
function loseBattle() {
  for (let i = 0; i < 200 && s().battle!.stage !== 'defeat'; i++) {
    if (s().battle!.stage === 'command') s().chooseCommand('defend');
    else s().advanceBattle();
  }
}

describe('play-test recorder', () => {
  let storage: ReturnType<typeof memoryStorage>;
  let stop: () => void;
  const log = (): PlaytestEvent[] => JSON.parse(storage.getItem('paladin-playtest') ?? '[]');

  beforeEach(() => {
    stop?.();
    s().returnToTitle();
    storage = memoryStorage();
    stop = startPlaytestRecorder(storage);
  });

  it('marks a new game, then records each completed objective once, in order', () => {
    s().startNewGame();
    s().setFlags(['entered_home']);
    s().setFlags(['entered_home']); // no change: not recorded twice
    s().setFlags(['met_mara']);
    expect(log().map((e) => e.kind)).toEqual(['session', 'objective', 'objective']);
    expect(log()[0]).toMatchObject({ kind: 'session', resumed: false });
    expect(log()[1]).toMatchObject({ chapter: 0, text: 'Find the ancestral family home.' });
  });

  it('records a loss and a win of the same battle with HP left and turns', () => {
    s().startNewGame();
    for (let i = 0; i < 200 && s().dialogue; i++) s().pressAction('Enter'); // the opening conversation
    expect(s().startBattle('covenant_guardian')).toBe(true);
    loseBattle();
    s().retryBattle();
    winBattle();
    const battles = log().filter((e) => e.kind === 'battle');
    expect(battles).toHaveLength(2);
    expect(battles[0]).toMatchObject({ kind: 'battle', won: false, hp: 0 });
    expect(battles[1]).toMatchObject({ kind: 'battle', won: true });
    const win = battles[1] as Extract<PlaytestEvent, { kind: 'battle' }>;
    expect(win.hp).toBeGreaterThan(0);
    expect(win.maxHp).toBeGreaterThanOrEqual(win.hp);
    expect(win.turns).toBeGreaterThan(0);
  });

  it('a loaded save is a resumed session, not a burst of completed objectives', () => {
    s().loadGame({ schemaVersion: SCHEMA_VERSION, savedAt: '', scene: 'village', position: { x: 0, z: 0, facing: 'south' }, flags: ['entered_home', 'met_mara'], playTimeMs: 60_000, prologueComplete: false, xp: 0, hp: 30, remedy: 0, tonic: 0 });
    expect(log()).toHaveLength(1);
    expect(log()[0]).toMatchObject({ kind: 'session', resumed: true });
  });

  it('records the chapter end', () => {
    s().startNewGame();
    s().endChapter();
    expect(log().at(-1)).toMatchObject({ kind: 'chapter_end', chapter: 0 });
  });

  it('keeps earlier runs when a new game starts', () => {
    s().startNewGame();
    s().setFlags(['entered_home']);
    s().returnToTitle();
    s().startNewGame();
    expect(log().filter((e) => e.kind === 'session')).toHaveLength(2);
  });

  it('survives storage that throws (private browsing)', () => {
    stop();
    stop = startPlaytestRecorder({
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    expect(() => s().startNewGame()).not.toThrow();
  });
});

describe('frame rate', () => {
  let storage: ReturnType<typeof memoryStorage>;
  let stop: () => void;
  const fps = () => (JSON.parse(storage.getItem('paladin-playtest') ?? '[]') as PlaytestEvent[]).filter((e) => e.kind === 'fps');
  beforeEach(() => {
    stop?.();
    flushFps(0);
    storage = memoryStorage();
    stop = startPlaytestRecorder(storage);
    storage.setItem('paladin-playtest', '[]');
  });

  it('records the average frame rate per place and graphics setting', () => {
    for (let i = 0; i < 100; i++) sampleFrame('Village', 'light', 0.05, 1000); // 5 s at 20 fps
    for (let i = 0; i < 120; i++) sampleFrame('Village', 'full', 0.05, 2000); // setting changed: a new record
    flushFps(3000);
    expect(fps()).toMatchObject([
      { place: 'Village', graphics: 'light', fps: 20, seconds: 5, at: 2000 },
      { place: 'Village', graphics: 'full', fps: 20, seconds: 6, at: 3000 },
    ]);
  });

  it('skips stalls (a hidden tab or a pause of a second or more) but keeps slow frames', () => {
    for (let i = 0; i < 20; i++) sampleFrame('Boat', 'light', 0.25, 0); // 4 fps, a very weak device
    sampleFrame('Boat', 'light', 5, 0);
    flushFps(0);
    expect(fps()).toMatchObject([{ place: 'Boat', fps: 4, seconds: 5 }]);
  });

  it('ignores visits too short to measure', () => {
    for (let i = 0; i < 10; i++) sampleFrame('Hall', 'light', 0.05, 0); // 0.5 s
    flushFps(0);
    expect(fps()).toEqual([]);
  });

  it('shows in the summary', () => {
    const text = summarize([{ kind: 'fps', at: 200_000, place: 'Village', graphics: 'light', fps: 48, seconds: 95 }], 'x');
    expect(text).toContain('3:20  Frame rate: Village, 48 fps (Graphics: light, 95 s)');
  });
});

describe('eventsFor', () => {
  it('ignores the title screen', () => {
    const title = { ...s(), screen: 'title' as const };
    expect(eventsFor(title, title, 0)).toEqual([]);
  });
});

describe('summarize', () => {
  const events: PlaytestEvent[] = [
    { kind: 'session', at: 0, resumed: false },
    { kind: 'objective', at: 42_000, chapter: 0, text: 'Find the ancestral family home.' },
    { kind: 'battle', at: 190_000, chapter: 0, enemy: 'Guardian', won: false, hp: 0, maxHp: 40, turns: 5 },
    { kind: 'battle', at: 230_000, chapter: 0, enemy: 'Guardian', won: true, hp: 12, maxHp: 40, turns: 7 },
    { kind: 'chapter_end', at: 295_000, chapter: 0 },
    { kind: 'chapter_start', at: 300_000, chapter: 1 },
    { kind: 'chapter_end', at: 1_380_000, chapter: 1 },
  ];
  const text = summarize(events, 'mouse and keyboard · 1280×720 · Graphics: full');

  it('lists times as m:ss with objectives, battles and the try number', () => {
    expect(text).toContain('0:42  Done: Find the ancestral family home.');
    expect(text).toContain('3:10  Battle lost: Guardian (turn 5)');
    expect(text).toContain('3:50  Battle won: Guardian (try 2, HP 12/40, 7 turns)');
  });

  it('gives each chapter its own play time', () => {
    expect(text).toContain('4:55  Chapter 0 complete (chapter time 4:55)');
    expect(text).toContain('23:00  Chapter 1 complete (chapter time 18:00)');
  });

  it('names the device and says nothing was sent', () => {
    expect(text).toContain('mouse and keyboard · 1280×720 · Graphics: full');
    expect(text.toLowerCase()).toContain('nothing was sent');
  });

  it('says so when nothing was recorded', () => {
    expect(summarize([], 'x')).toContain('Nothing recorded yet');
  });
});
