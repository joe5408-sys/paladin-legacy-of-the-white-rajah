/**
 * Play-test kit (Phase 10.2). Opened with `?playtest` in the address. Records,
 * in this device's localStorage only, the play time at each completed objective,
 * each battle's result, each chapter's start and end, and the average frame
 * rate in each place (per Graphics setting, Phase 10.4). The tester copies a
 * plain-text summary from the chapter card or the pause menu; nothing is sent.
 */
import { gameStore, type GameState } from '../core/gameStore';
import { activeChapter, objectivesFor } from '../quests/quests';
import { formatPlaytime } from '../ui/ChapterComplete';

export const PLAYTEST_KEY = 'paladin-playtest';
export const PLAYTEST = typeof location !== 'undefined' && new URLSearchParams(location.search).has('playtest');

/** `at` is play time in ms since that game started (the clock the chapter card shows; pauses included). */
export type PlaytestEvent =
  | { kind: 'session'; at: number; resumed: boolean }
  | { kind: 'objective'; at: number; chapter: number; text: string }
  | { kind: 'battle'; at: number; chapter: number; enemy: string; won: boolean; hp: number; maxHp: number; turns: number }
  | { kind: 'chapter_start'; at: number; chapter: number }
  | { kind: 'chapter_end'; at: number; chapter: number }
  | { kind: 'fps'; at: number; place: string; graphics: string; fps: number; seconds: number };

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

/** What happened between two game states. */
export function eventsFor(prev: GameState, next: GameState, now: number): PlaytestEvent[] {
  if (next.screen !== 'game') return [];
  const at = now - next.startedAt;
  // A new game or a loaded save: one marker, and the save's old flags aren't news.
  if (prev.screen !== 'game' || prev.startedAt !== next.startedAt) {
    return [{ kind: 'session', at, resumed: Object.keys(next.flags).length > 0 }];
  }
  const chapter = activeChapter(next.flags);
  const out: PlaytestEvent[] = [];
  if (next.chapterCard && !prev.chapterCard) out.push({ kind: 'chapter_start', at, chapter });
  for (const o of objectivesFor(next.flags)) {
    if (next.flags[o.completeWhen] && !prev.flags[o.completeWhen]) out.push({ kind: 'objective', at, chapter, text: o.text });
  }
  const b = next.battle;
  if (b && (b.stage === 'victory' || b.stage === 'defeat') && prev.battle?.stage !== b.stage) {
    const { playerHp, playerMaxHp, round } = b.state;
    out.push({ kind: 'battle', at, chapter, enemy: b.encounter.enemyName, won: b.stage === 'victory', hp: playerHp, maxHp: playerMaxHp, turns: round - 1 });
  }
  if (next.mode === 'ending' && prev.mode !== 'ending') out.push({ kind: 'chapter_end', at, chapter });
  return out;
}

export function readPlaytestLog(storage: Storage = localStorage): PlaytestEvent[] {
  try {
    return JSON.parse(storage.getItem(PLAYTEST_KEY) ?? '[]');
  } catch {
    return [];
  }
}

let storage: Storage | null = null;

function append(events: PlaytestEvent[]) {
  if (!storage || events.length === 0) return;
  try {
    storage.setItem(PLAYTEST_KEY, JSON.stringify([...readPlaytestLog(storage), ...events]));
  } catch {
    // Storage blocked or full: the game must carry on; the summary will just be shorter.
  }
}

/** Starts recording. Returns a function that stops it. */
export function startPlaytestRecorder(to: Storage = localStorage): () => void {
  storage = to;
  const stop = gameStore.subscribe((next, prev) => {
    if (prev.screen === 'game' && next.screen !== 'game') flushFps(Date.now() - prev.startedAt);
    append(eventsFor(prev, next, Date.now()));
  });
  return () => {
    stop();
    storage = null;
  };
}

/** A frame this long or longer is a stall (hidden tab, scene load), not speed. Kept high so very weak devices still count. */
const STALL_S = 1;
const MIN_SECONDS = 3;
let fps: { place: string; graphics: string; frames: number; seconds: number } | null = null;

/** One rendered frame in `place`. `at` is the current play time in ms. */
export function sampleFrame(place: string, graphics: string, delta: number, at: number) {
  if (delta >= STALL_S) return;
  if (fps && (fps.place !== place || fps.graphics !== graphics)) flushFps(at);
  fps ??= { place, graphics, frames: 0, seconds: 0 };
  fps.frames++;
  fps.seconds += delta;
}

/** Records the frame rate measured since the last flush (if long enough to mean anything). */
export function flushFps(at: number) {
  if (fps && fps.seconds >= MIN_SECONDS) {
    const { place, graphics, frames, seconds } = fps;
    append([{ kind: 'fps', at, place, graphics, fps: Math.round(frames / seconds), seconds: Math.round(seconds) }]);
  }
  fps = null;
}

/** Plain-text summary for the tester to send. */
export function summarize(events: readonly PlaytestEvent[], device: string): string {
  const lines = [
    'Paladin play-test summary',
    `Device: ${device}`,
    'Times are play time (m:ss) since the start of that game, pauses included.',
    'This was kept on your device only; nothing was sent anywhere.',
    '',
  ];
  if (events.length === 0) return [...lines, 'Nothing recorded yet.'].join('\n');
  const t = (ms: number) => formatPlaytime(ms).padStart(5);
  events.forEach((e, i) => {
    const before = events.slice(0, i);
    switch (e.kind) {
      case 'session':
        lines.push(e.resumed ? `Continued from a save (play time ${formatPlaytime(e.at)})` : 'New game');
        return;
      case 'fps':
        lines.push(`${t(e.at)}  Frame rate: ${e.place}, ${e.fps} fps (Graphics: ${e.graphics}, ${e.seconds} s)`);
        return;
      case 'chapter_start':
        lines.push(`${t(e.at)}  Chapter ${e.chapter} begins`);
        return;
      case 'objective':
        lines.push(`${t(e.at)}  Done: ${e.text}`);
        return;
      case 'battle': {
        if (!e.won) {
          lines.push(`${t(e.at)}  Battle lost: ${e.enemy} (turn ${e.turns})`);
          return;
        }
        // Tries = losses to this enemy since this game began or since it was last beaten, plus this win.
        let tries = 1;
        for (let j = before.length - 1; j >= 0; j--) {
          const p = before[j];
          if (p.kind === 'session' || (p.kind === 'battle' && p.enemy === e.enemy && p.won)) break;
          if (p.kind === 'battle' && p.enemy === e.enemy) tries++;
        }
        lines.push(`${t(e.at)}  Battle won: ${e.enemy} (try ${tries}, HP ${e.hp}/${e.maxHp}, ${e.turns} turns)`);
        return;
      }
      case 'chapter_end': {
        // The chapter began at its start card, or (Chapter 0) at the new game.
        const start = [...before]
          .reverse()
          .find((p) => (p.kind === 'chapter_start' && p.chapter === e.chapter) || (e.chapter === 0 && p.kind === 'session' && !p.resumed));
        const chapterTime = start ? ` (chapter time ${formatPlaytime(e.at - start.at)})` : '';
        lines.push(`${t(e.at)}  Chapter ${e.chapter} complete${chapterTime}`);
        return;
      }
    }
  });
  return lines.join('\n');
}
