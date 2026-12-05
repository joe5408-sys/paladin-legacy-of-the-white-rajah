/**
 * Global game state (Zustand). Holds the current scene, mode, story flags,
 * the interactable in range, the active conversation and scene transitions.
 * Per-frame data (positions, animation) stays in refs, not here.
 */
import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import { DIALOGUES } from '../../data/dialogue';
import {
  NEW_GAME_SCENE,
  NEW_GAME_SPAWN,
  SCENES,
  type SceneId,
  type SpawnPoint,
} from '../../data/scenes';
import { ENCOUNTERS, enemiesOf, playerStatsFor, type EncounterDef, type EnemyDef, type ItemId, type PlayerBattleStats } from '../../data/encounters';
import { ITEM_CAP, levelFor, statsForLevel, SWEEP_LEVEL } from '../combat/growth';

export { ITEM_CAP };
import {
  createGroup,
  describeGroupEvent,
  groupEnemyAction,
  groupPlayerAction,
  groupTick,
  nextReady,
  REMEDY_HEAL,
  type GroupCommand,
  type GroupEvent,
  type GroupState,
} from '../combat/group';
import { settingsStore } from '../settings/settings';
import { availableChoices, selectDialogue } from '../dialogue/rules';
import type { DialogueDef } from '../dialogue/types';
import type { StoryFlag, StoryFlags } from './flags';
import type { Interactable } from '../interaction/interaction';
import type { SaveData } from '../save/save';
import { isAtChapterEnd } from '../quests/quests';

export type GameMode = 'explore' | 'dialogue' | 'transition' | 'battle' | 'ending';

/**
 * UI pacing of a battle. The rules live in combat/battle.ts; stages only
 * decide what the screen shows and when the next step runs.
 */
export type BattleStage =
  | 'intro' // opening message
  | 'command' // waiting for the player's choice
  | 'player_action' // showing the player's action
  | 'enemy_action' // showing an enemy's action
  | 'waiting' // active battle time only: the bars are filling and nobody is ready
  | 'victory'
  | 'defeat';

/** What Adrian carries between fights (deeper battles, stage 2). His level comes from `xp`. */
export interface Progress {
  xp: number;
  /** Current HP outside battle. */
  hp: number;
  remedy: number;
  tonic: number;
}

/** What a victory gives, shown on the Victory screen and banked when the player continues. */
export interface Spoils {
  xp: number;
  levelBefore: number;
  levelAfter: number;
  /** Arts learned with the new level. */
  learned: string[];
  items: ItemId[];
}

export interface ActiveBattle {
  encounter: EncounterDef;
  /** The enemies in this fight, in the order of `state.enemies`. */
  enemies: EnemyDef[];
  /** Adrian's stats for this battle (River Ward once learned). */
  player: PlayerBattleStats;
  state: GroupState;
  stage: BattleStage;
  message: string;
  /** Increments with every action so animations can detect new events. */
  seq: number;
  lastEvent: GroupEvent | null;
  /** Set when the Victory screen appears. */
  spoils: Spoils | null;
}

const PROMPT_MESSAGE = 'What will Adrian do?';
const WAITING_MESSAGE = 'Adrian steadies his blade...';

export interface ActiveDialogue {
  def: DialogueDef;
  index: number;
  /** True once the current line's typewriter effect has finished. */
  revealed: boolean;
  /** Interactable that started it (e.g. the NPC to turn toward the player). */
  source: Interactable | null;
  onComplete?: () => void;
  /** Highlighted reply, when the last line offers choices. */
  choice: number;
}

/** The replies on screen now: the last line is fully shown and the conversation has choices. */
export function choicesOnScreen(d: ActiveDialogue | null, flags: StoryFlags) {
  if (!d || !d.revealed || d.index !== d.def.lines.length - 1) return [];
  return availableChoices(d.def, flags);
}

export interface SceneTransition {
  /** 'out' = fading to black, 'in' = fading back from black in the new scene. */
  phase: 'out' | 'in';
  to: SceneId;
  spawn: string;
}

export type Screen = 'title' | 'game';

export interface GameState {
  /** Title screen or in-game. */
  screen: Screen;
  /** Pause menu open (game logic and input frozen). */
  paused: boolean;
  scene: SceneId;
  spawn: SpawnPoint;
  mode: GameMode;
  flags: StoryFlags;
  nearby: Interactable | null;
  dialogue: ActiveDialogue | null;
  transition: SceneTransition | null;
  battle: ActiveBattle | null;
  /** Chapter title card on screen (e.g. "Chapter 1 · The Capital's Shadow"). */
  chapterCard: string | null;
  progress: Progress;
  /** Wall-clock time (ms) when this playthrough started and when the chapter ended. */
  startedAt: number;
  completedAt: number | null;

  setNearby(target: Interactable | null): void;
  setFlags(flags: readonly StoryFlag[]): void;
  /** Unsets puzzle flags (e.g. stones going dark). Story progress flags are never cleared. */
  clearFlags(flags: readonly StoryFlag[]): void;
  /** Runs the interaction for a target. Returns true if something happened. */
  interact(target: Interactable): boolean;
  startDialogue(id: string, opts?: { source?: Interactable; onComplete?: () => void }): boolean;
  revealLine(): void;
  advanceDialogue(): void;
  /** Moves the highlighted reply up (-1) or down (+1), wrapping around. */
  moveChoice(delta: number): void;
  /** Picks a reply by its index among the replies on screen. Returns false if there is none. */
  chooseOption(index: number): boolean;
  /** Routes an action key press (E / Enter / Space). Returns true if it was used. */
  pressAction(code: string): boolean;
  /** Starts a fade to another scene. */
  requestScene(to: SceneId, spawn: string): boolean;
  /** Called by the fade overlay once the screen is black: swaps the scene. */
  swapScene(): void;
  /** Called by the fade overlay once the new scene is visible. */
  finishTransition(): void;
  /** Plays the current scene's arrival conversation, if one applies. */
  arrive(): boolean;
  /** Switches to battle mode for an encounter. */
  startBattle(encounterId: string): boolean;
  /** Player picks a command (only during the 'command' stage). `target`: which enemy, for Attack and Radiant Strike. */
  chooseCommand(cmd: GroupCommand, target?: number): boolean;
  /** Active battle time: `dt` seconds pass. Does nothing in Wait mode, while paused or while a message is showing. */
  tickBattle(dt: number): void;
  /** Moves the battle to its next stage (called by the UI's pacing timer or a key press). */
  advanceBattle(): void;
  /** Restarts the encounter after a defeat, as it began (items used in the lost attempt come back). */
  retryBattle(): boolean;
  /** Uses a Remedy outside battle (while exploring). False if it can't help or there is none. */
  useRemedy(): boolean;
  /** Ends the chapter: freezes play and shows the completion screen. */
  endChapter(): void;
  /** Fresh playthrough from the opening scene. */
  newGame(): void;
  /** From the title screen: start a new game. */
  startNewGame(): void;
  /** From the title screen: resume a validated save. */
  loadGame(save: SaveData): void;
  /** Back to the title screen (unsaved progress is discarded). */
  returnToTitle(): void;
  /** Begins Chapter 1 (its content must already be loaded). Keeps story flags and play time. */
  startChapter1(): void;
  /** Starts a later chapter (1, 2 or 3) after the previous chapter's closing card. */
  startChapter(chapter: 1 | 2 | 3): void;
  /** Called when the chapter title card has been shown: hands control to the player. */
  dismissChapterCard(): void;
  /** Whether the pause menu may open right now. */
  canPause(): boolean;
  /** Opens/closes the pause menu. Returns the new paused state. */
  setPaused(paused: boolean): boolean;
  reset(): void;
}

const DIALOGUE_KEYS = new Set(['KeyE', 'Enter', 'Space', 'NumpadEnter']);
const CHOICE_UP_KEYS = new Set(['ArrowUp', 'KeyW']);
const CHOICE_DOWN_KEYS = new Set(['ArrowDown', 'KeyS']);

function spawnPoint(scene: SceneId, spawn: string): SpawnPoint {
  const point = SCENES[scene].spawns[spawn];
  if (!point) throw new Error(`Unknown spawn "${spawn}" in scene "${scene}"`);
  return point;
}

function initialState() {
  return {
    screen: 'game' as Screen,
    paused: false,
    scene: NEW_GAME_SCENE,
    spawn: spawnPoint(NEW_GAME_SCENE, NEW_GAME_SPAWN),
    mode: 'explore' as GameMode,
    flags: {} as StoryFlags,
    nearby: null,
    dialogue: null,
    transition: null,
    battle: null,
    chapterCard: null as string | null,
    progress: { xp: 0, hp: statsForLevel(1).maxHp, remedy: 0, tonic: 0 } as Progress,
    startedAt: Date.now(),
    completedAt: null,
  };
}

/** Where each later chapter begins. */
const CHAPTER_STARTS: Record<1 | 2 | 3, { flag: StoryFlag; scene: SceneId; spawn: string; card: string }> = {
  1: { flag: 'chapter1_started', scene: 'waterfront', spawn: 'arrival', card: "Chapter 1 · The Capital's Shadow" },
  2: { flag: 'chapter2_started', scene: 'boat', spawn: 'arrival', card: 'Chapter 2 · The River Remembers' },
  3: { flag: 'chapter3_started', scene: 'boat_night', spawn: 'arrival', card: "Chapter 3 · The Crown's Word" },
};

/** What winning this fight gives. */
function spoilsFor(encounter: EncounterDef, flags: StoryFlags, progress: Progress): Spoils {
  const xp = encounter.xp ?? 0;
  const levelBefore = levelFor(progress.xp, flags);
  const levelAfter = levelFor(progress.xp + xp, flags);
  return {
    xp,
    levelBefore,
    levelAfter,
    learned: levelBefore < SWEEP_LEVEL && levelAfter >= SWEEP_LEVEL ? ['Sweeping Light'] : [],
    items: encounter.reward ? [encounter.reward] : [],
  };
}

/** Enemy `i` takes its action; the battle moves to showing it. */
function enemyActs(b: ActiveBattle, i: number): ActiveBattle {
  const result = groupEnemyAction(b.state, b.player, b.enemies, i);
  return {
    ...b,
    state: result.state,
    stage: 'enemy_action',
    message: describeGroupEvent(result.event, b.player, b.enemies),
    seq: b.seq + 1,
    lastEvent: result.event,
  };
}

function freshBattle(encounter: EncounterDef, flags: StoryFlags, progress: Progress, stage: BattleStage, message: string): ActiveBattle {
  const player = playerStatsFor(flags, encounter, progress.xp);
  const enemies = enemiesOf(encounter);
  return {
    encounter,
    enemies,
    player,
    // A story boss is met at full HP; a field fight with the HP Adrian has. Items come along either way.
    state: createGroup(player, enemies, {
      hp: encounter.field ? progress.hp : undefined,
      items: { remedy: progress.remedy, tonic: progress.tonic },
    }),
    spoils: null,
    stage,
    message,
    seq: 0,
    lastEvent: null,
  };
}

export const gameStore = createStore<GameState>()((set, get) => ({
  ...initialState(),
  screen: 'title',

  setNearby(target) {
    if (get().nearby?.id !== target?.id) set({ nearby: target });
  },

  setFlags(list) {
    if (list.length === 0 || list.every((f) => get().flags[f])) return;
    const flags = { ...get().flags };
    for (const f of list) flags[f] = true;
    set({ flags });
  },

  clearFlags(list) {
    if (!list.some((f) => get().flags[f])) return;
    const flags = { ...get().flags };
    for (const f of list) delete flags[f];
    set({ flags });
  },

  interact(target) {
    if (get().mode !== 'explore') return false;
    if (target.enter) return get().requestScene(target.enter.scene, target.enter.spawn);
    const id = target.dialogue ? selectDialogue(target.dialogue, get().flags) : null;
    return id ? get().startDialogue(id, { source: target }) : false;
  },

  startDialogue(id, opts = {}) {
    const def = DIALOGUES[id];
    if (!def || def.lines.length === 0 || get().mode !== 'explore') return false;
    set({
      mode: 'dialogue',
      nearby: null,
      dialogue: { def, index: 0, revealed: false, source: opts.source ?? null, onComplete: opts.onComplete, choice: 0 },
    });
    get().setFlags(def.lines[0].setFlags ?? []);
    return true;
  },

  revealLine() {
    const d = get().dialogue;
    if (d && !d.revealed) set({ dialogue: { ...d, revealed: true } });
  },

  advanceDialogue() {
    const d = get().dialogue;
    if (!d) return;
    // A conversation that ends in a choice waits for one.
    if (choicesOnScreen(d, get().flags).length > 0) return;
    if (d.index + 1 < d.def.lines.length) {
      const index = d.index + 1;
      set({ dialogue: { ...d, index, revealed: false } });
      get().setFlags(d.def.lines[index].setFlags ?? []);
      return;
    }
    // Finished: apply story effects, return to exploration, then notify.
    set({ mode: 'explore', dialogue: null });
    get().setFlags(d.def.setFlags ?? []);
    get().clearFlags(d.def.clearFlags ?? []);
    if (d.def.startBattle) get().startBattle(d.def.startBattle);
    else if (d.def.enterScene) get().requestScene(d.def.enterScene.scene, d.def.enterScene.spawn);
    else if (d.def.next) get().startDialogue(d.def.next);
    else if (d.def.endChapter) get().endChapter();
    d.onComplete?.();
  },

  moveChoice(delta) {
    const d = get().dialogue;
    const n = choicesOnScreen(d, get().flags).length;
    if (!d || n === 0) return;
    set({ dialogue: { ...d, choice: (((d.choice + delta) % n) + n) % n } });
  },

  chooseOption(index) {
    const d = get().dialogue;
    const choice = choicesOnScreen(d, get().flags)[index];
    if (!d || !choice) return false;
    set({ mode: 'explore', dialogue: null });
    get().setFlags([...(d.def.setFlags ?? []), ...(choice.setFlags ?? [])]);
    get().startDialogue(choice.next);
    d.onComplete?.();
    return true;
  },

  pressAction(code) {
    const s = get();
    if (s.paused || s.screen !== 'game') return false;
    if (s.mode === 'dialogue') {
      if (choicesOnScreen(s.dialogue, s.flags).length > 0) {
        if (CHOICE_UP_KEYS.has(code)) s.moveChoice(-1);
        else if (CHOICE_DOWN_KEYS.has(code)) s.moveChoice(1);
        else if (DIALOGUE_KEYS.has(code)) s.chooseOption(s.dialogue!.choice);
        else return false;
        return true;
      }
      if (!DIALOGUE_KEYS.has(code)) return false;
      if (s.dialogue?.revealed) s.advanceDialogue();
      else s.revealLine(); // first press skips the typewriter
      return true;
    }
    if (s.mode === 'explore' && code === 'KeyE' && s.nearby) return s.interact(s.nearby);
    return false;
  },

  requestScene(to, spawn) {
    if (get().mode !== 'explore' || !SCENES[to]?.spawns[spawn]) return false;
    set({ mode: 'transition', nearby: null, transition: { phase: 'out', to, spawn } });
    return true;
  },

  swapScene() {
    const t = get().transition;
    if (!t || t.phase !== 'out') return;
    set({ scene: t.to, spawn: spawnPoint(t.to, t.spawn), transition: { ...t, phase: 'in' } });
  },

  finishTransition() {
    const t = get().transition;
    if (!t || t.phase !== 'in') return;
    set({ mode: 'explore', transition: null });
    get().arrive();
  },

  arrive() {
    const rules = SCENES[get().scene].arrival;
    const id = rules ? selectDialogue(rules, get().flags) : null;
    return id ? get().startDialogue(id) : false;
  },

  startBattle(encounterId) {
    const encounter = ENCOUNTERS[encounterId];
    if (!encounter || get().mode !== 'explore') return false;
    set({
      mode: 'battle',
      nearby: null,
      battle: freshBattle(encounter, get().flags, get().progress, 'intro', encounter.intro),
      // Where the exploration scene resumes once the battle ends.
      spawn: spawnPoint(encounter.returnTo.scene, encounter.returnTo.spawn),
    });
    return true;
  },

  chooseCommand(cmd, target) {
    const b = get().battle;
    if (!b || b.stage !== 'command') return false;
    const result = groupPlayerAction(b.state, b.player, b.enemies, cmd, target);
    if (!result) return false; // e.g. no Radiant Strike charges left
    set({
      battle: {
        ...b,
        state: result.state,
        stage: 'player_action',
        message: describeGroupEvent(result.event, b.player, b.enemies),
        seq: b.seq + 1,
        lastEvent: result.event,
      },
    });
    return true;
  },

  tickBattle(dt) {
    const b = get().battle;
    if (!b || get().paused || settingsStore.getState().battleTime !== 'active') return;
    if (b.stage !== 'waiting' && b.stage !== 'command') return;
    const { state, actor } = groupTick(b.state, b.enemies, dt);
    if (actor === null) set({ battle: { ...b, state } });
    else if (actor === 'player') set({ battle: { ...b, state, stage: 'command', message: PROMPT_MESSAGE } });
    else set({ battle: enemyActs({ ...b, state }, actor) });
  },

  advanceBattle() {
    const b = get().battle;
    if (!b) return;
    // After a message: who is next? Wait mode jumps time to them; active mode lets the bars run.
    const resume = () => {
      if (settingsStore.getState().battleTime === 'active') {
        set({ battle: b.state.phase === 'command' ? { ...b, stage: 'command', message: PROMPT_MESSAGE } : { ...b, stage: 'waiting', message: WAITING_MESSAGE } });
        return;
      }
      if (b.state.phase === 'command') {
        set({ battle: { ...b, stage: 'command', message: PROMPT_MESSAGE } });
        return;
      }
      const { state, actor } = nextReady(b.state, b.enemies);
      set({ battle: actor === 'player' ? { ...b, state, stage: 'command', message: PROMPT_MESSAGE } : enemyActs({ ...b, state }, actor) });
    };
    switch (b.stage) {
      case 'intro':
        set({ battle: { ...b, stage: 'command', message: PROMPT_MESSAGE } });
        return;
      case 'player_action':
        if (b.state.phase === 'victory') {
          const fallen = b.enemies.length > 1 ? 'The last of them falls!' : `The ${b.encounter.enemyName} falls to one knee!`;
          set({ battle: { ...b, stage: 'victory', message: b.encounter.victoryText ?? fallen, spoils: spoilsFor(b.encounter, get().flags, get().progress) } });
          return;
        }
        resume();
        return;
      case 'enemy_action':
        if (b.state.phase === 'defeat') {
          set({ battle: { ...b, stage: 'defeat', message: 'Adrian collapses to the stone floor...' } });
          return;
        }
        resume();
        return;
      case 'waiting':
        // Only reached in Wait mode (the player switched from Active mid-fight): carry on from here.
        if (settingsStore.getState().battleTime !== 'active') resume();
        return;
      case 'victory': {
        // Bank the rewards with the victory itself (never earlier: quitting on this screen gives nothing),
        // then back to exploration and on with the story.
        const before = get().progress;
        const sp = b.spoils ?? spoilsFor(b.encounter, get().flags, before);
        const carried = (item: ItemId) => Math.min(ITEM_CAP, b.state.items[item] + sp.items.filter((i) => i === item).length);
        const maxAfter = statsForLevel(sp.levelAfter).maxHp;
        set({
          mode: 'explore',
          battle: null,
          progress: {
            xp: before.xp + sp.xp,
            // What he had left, plus the HP a new level adds.
            hp: Math.min(maxAfter, b.state.playerHp + maxAfter - statsForLevel(sp.levelBefore).maxHp),
            remedy: carried('remedy'),
            tonic: carried('tonic'),
          },
        });
        get().setFlags(b.encounter.victoryFlags);
        if (b.encounter.victoryDialogue) get().startDialogue(b.encounter.victoryDialogue);
        return;
      }
      default:
        return; // 'command' waits for chooseCommand, 'defeat' waits for retryBattle
    }
  },

  retryBattle() {
    const b = get().battle;
    if (!b || b.stage !== 'defeat') return false;
    set({
      battle: freshBattle(b.encounter, get().flags, get().progress, 'command', `The ${b.encounter.enemyName} waits. Steady yourself and try again.`),
    });
    return true;
  },

  useRemedy() {
    const s = get();
    const max = statsForLevel(levelFor(s.progress.xp, s.flags)).maxHp;
    if (s.screen !== 'game' || s.mode !== 'explore' || s.progress.remedy <= 0 || s.progress.hp >= max) return false;
    set({ progress: { ...s.progress, hp: Math.min(max, s.progress.hp + REMEDY_HEAL), remedy: s.progress.remedy - 1 } });
    return true;
  },

  endChapter() {
    if (get().mode === 'ending') return;
    set({ mode: 'ending', nearby: null, completedAt: Date.now() });
    get().setFlags(['prologue_complete']);
  },

  newGame() {
    set(initialState());
    get().arrive();
  },

  startNewGame() {
    get().newGame(); // initialState() puts us on the game screen
  },

  loadGame(save) {
    const flags: StoryFlags = Object.fromEntries(save.flags.map((f) => [f, true]));
    const now = Date.now();
    set({
      ...initialState(),
      scene: save.scene,
      spawn: { ...save.position },
      flags,
      progress: { xp: save.xp, hp: save.hp, remedy: save.remedy, tonic: save.tonic },
      startedAt: now - save.playTimeMs,
      // A save made at a chapter's end reopens on its closing card.
      mode: isAtChapterEnd(flags) ? 'ending' : 'explore',
      completedAt: isAtChapterEnd(flags) ? now : null,
    });
  },

  returnToTitle() {
    set({ ...initialState(), screen: 'title' });
  },

  startChapter1() {
    get().startChapter(1);
  },

  startChapter(chapter) {
    const s = get();
    const start = CHAPTER_STARTS[chapter];
    const flags = { ...s.flags, [start.flag]: true };
    set({
      ...initialState(),
      flags,
      // XP and items carry on; a new chapter begins rested.
      progress: { ...s.progress, hp: statsForLevel(levelFor(s.progress.xp, flags)).maxHp },
      startedAt: s.startedAt,
      scene: start.scene,
      spawn: spawnPoint(start.scene, start.spawn),
      // Input stays locked while the chapter title card is on screen.
      mode: 'transition',
      chapterCard: start.card,
    });
  },

  dismissChapterCard() {
    if (!get().chapterCard) return;
    set({ chapterCard: null, mode: 'explore' });
    get().arrive();
  },

  canPause() {
    const s = get();
    return s.screen === 'game' && (s.mode === 'explore' || s.mode === 'dialogue' || s.mode === 'battle');
  },

  setPaused(paused) {
    if (paused && !get().canPause()) return get().paused;
    set({ paused });
    return paused;
  },

  reset() {
    set(initialState());
  },
}));

/**
 * Adrian as the Status screen shows him: his level and stats, with HP and items
 * taken from the fight in progress when there is one (not from before it).
 */
export function statusOf(s: Pick<GameState, 'progress' | 'flags' | 'battle'>) {
  const level = levelFor(s.progress.xp, s.flags);
  const stats = statsForLevel(level);
  const live = s.battle?.state;
  return {
    level,
    ...stats,
    xp: s.progress.xp,
    hp: live ? live.playerHp : Math.min(s.progress.hp, stats.maxHp),
    remedy: live ? live.items.remedy : s.progress.remedy,
    tonic: live ? live.items.tonic : s.progress.tonic,
  };
}

/** React hook for components: subscribe to a slice of game state. */
export function useGame<T>(selector: (s: GameState) => T): T {
  return useStore(gameStore, selector);
}
