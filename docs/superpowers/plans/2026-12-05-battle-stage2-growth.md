# Deeper Battles, Stage 2 (Growth, Items, Saves) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adrian gains experience and levels, learns Sweeping Light, carries Remedies and Tonics, keeps his health between fights, and all of it is saved, without changing how any story boss plays for a player who only fights bosses.

**Architecture:** A pure `growth.ts` holds the level table and stats. The group engine (`group.ts`) gains items, Sweeping Light and a starting-HP option. The store gains a `progress` record (XP, HP, items) that a battle copies in at its start and writes back only when the battle ends in victory. Saves move to version 2 with an upgrade path from version 1. Field enemies, drops, rest shrines and the Run command are Stage 3.

**Tech Stack:** TypeScript, zustand, React 19, @react-three/fiber, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-30-battle-depth-design.md`

## Global Constraints
- Level cap 10. Floor per chapter, reproducing today's stats exactly: Chapters 0–2 level 1 (30 HP, attack 6); Chapter 3 level 3 (36 HP, attack 6).
- **A player who avoids every field enemy and uses no items meets every boss exactly as balanced today.** The boss tests assume floor level and no items.
- Items: Remedy (restores HP), Tonic (restores one Radiant Strike use). Using one in battle takes Adrian's turn. Usable in boss fights. Carry up to 9 of each. Each boss victory gives one.
- Sweeping Light hits every enemy for less, uses Radiant Strike's uses, and does not break armour.
- HP carries over between fights; Adrian is fully healed before every story boss; Radiant Strike and River Ward uses refill every fight.
- Losing a fight: retry, and items used in the lost attempt are given back. XP and items are awarded only on victory.
- **An existing save must never be lost or rejected because of this change.** Version 1 saves load as: floor level, full HP, no XP, no items.
- Rules stay pure functions. Browser tests keep passing with the same boss HP numbers.

## Decisions fixed by this plan
- **Level table** (total XP needed): L2 60, L3 110, L4 170, L5 240, L6 320, L7 410, L8 510, L9 620, L10 740.
- **Stats by level:** max HP `30 + 3·(L−1)`; attack `6 + max(0, floor((L−2)/2))` (6 at L1–3, 7 at L4–5, … 10 at L10); Radiant Strike damage `attack + 4`.
- **Boss XP:** Guardian 10, Hollow Sentinel 15, Spirit 10, Hollow Warden 20, Iron Warden 30, gate Sentinel 30, final Sentinel 50. With the table above, a boss-only player is still level 1 at every Chapter 0–2 boss and level 3 (the floor) at both Chapter 3 bosses: today's stats exactly. Field fights (Stage 3) are what lift a player above the floor.
- **Boss rewards:** Guardian Remedy, Hollow Sentinel Tonic, Spirit Remedy, Hollow Warden Tonic, Iron Warden Remedy, gate Sentinel Remedy, final Sentinel Remedy.
- **Level** = the higher of the level for the XP and the chapter floor. No XP is added by the floor.
- **Sweeping Light:** learned at level 2. Damage per enemy = attack; an armoured enemy takes its armour's glancing damage instead.
- **Remedy** restores 15 HP; unusable at full HP. **Tonic** is unusable at full Radiant Strike uses.
- A level-up adds the HP gain to current HP. Starting a new chapter restores full HP.
- Rewards are computed when the Victory screen appears and applied when the player continues, together with the victory flags, so quitting on the Victory screen can't be used to collect them twice.

## Review Focus
1. A tampered or damaged version 2 save (negative XP, 99 Remedies, HP above the maximum, text where numbers belong): values are clamped or reset, the save still loads. (Task 4 tests.)
2. A save made by the old game (version 1) at each chapter, including on a chapter's closing card: loads with the floor level and full HP. (Task 4 tests.)
3. Using an item when it can't help (Remedy at full HP, Tonic at full uses, none left): refused, and no turn is spent. (Task 2 tests.)
4. Winning with more than 9 of an item after the reward: capped at 9, nothing breaks. (Task 3 test.)
5. Quit to title on the Victory screen, then continue the save: no XP or item was banked, and the boss is fought again. (Task 3 test.)

---

### Task 1: Growth rules and boss rewards

**Files:** Create `src/game/combat/growth.ts`; Modify `src/data/encounters.ts`; Test `tests/unit/growth.test.ts`

**Interfaces — Produces:**
```ts
// growth.ts
export const MAX_LEVEL = 10;
export const XP_FOR_LEVEL: readonly number[]; // index = level, [0, 0, 60, 110, 170, 240, 320, 410, 510, 620, 740]
export function floorLevel(flags: StoryFlags): number;           // 3 once chapter3_started, else 1
export function levelFor(xp: number, flags: StoryFlags): number; // max(level for xp, floor), capped at 10
export function xpToNext(xp: number, flags: StoryFlags): number | null; // null at the cap
export function statsForLevel(level: number): { maxHp: number; attack: number; skillDamage: number };
export const SWEEP_LEVEL = 2;
// encounters.ts
export type ItemId = 'remedy' | 'tonic';
// EncounterDef gains: xp?: number; reward?: ItemId; field?: boolean (a field fight: HP carries in; Stage 3 sets it)
// PlayerBattleStats gains: sweep?: { name: string; damage: number }
export function playerStatsFor(flags: StoryFlags, enc: EncounterDef, xp?: number): PlayerBattleStats; // xp defaults to 0
```

- [ ] **Step 1: Failing tests:**
  - `statsForLevel(1)` = `{ maxHp: 30, attack: 6, skillDamage: 10 }`; level 3 = `{ 36, 6, 10 }`; level 4 attack 7; level 10 = `{ 57, 10, 14 }`.
  - `levelFor(0, {})` 1; `levelFor(59, {})` 1; `levelFor(60, {})` 2; `levelFor(0, { chapter3_started: true })` 3; `levelFor(99999, {})` 10.
  - `xpToNext(50, {})` 10; `xpToNext(0, { chapter3_started: true })` 170 (the floor gives no XP); `null` at level 10.
  - `playerStatsFor({}, guardian)` equals today's `PLAYER_BATTLE_STATS` (no `sweep`); with `xp: 60` it has `sweep: { name: 'Sweeping Light', damage: 6 }` and `maxHp` 33; River Ward rules unchanged.
  - **Boss-only path stays on the floor:** walking the seven bosses in story order with their chapter's flags, summing `xp` after each victory, `levelFor` before each fight equals `floorLevel`, and `playerStatsFor` equals what it returns with `xp: 0`.
  - Every boss has an `xp` and a `reward`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** Whole suite passes, `npx tsc -b` clean.
- [ ] **Step 5:** Commit `Battles: levels, stats by level and boss rewards`.

### Task 2: Items and Sweeping Light in the engine

**Files:** Modify `src/game/combat/group.ts`; Test `tests/unit/group.test.ts`

**Interfaces — Produces:**
```ts
export type GroupCommand = Command | 'sweep' | ItemId;
export const REMEDY_HEAL = 15;
// GroupState gains: items: Record<ItemId, number>
export function createGroup(player, defs, start?: { hp?: number; items?: Record<ItemId, number> }): GroupState; // hp defaults to max, items to none
export type GroupEvent = (BattleEvent | { kind: 'sweep'; actor: 'player'; damage: number; hits: { enemy: number; damage: number; armored?: true }[] } | { kind: 'item'; actor: 'player'; damage: 0; item: ItemId; heal: number }) & { enemy: number };
export function groupCanUse(state: GroupState, cmd: GroupCommand, player?: PlayerBattleStats): boolean; // 'sweep' needs player.sweep and a Radiant Strike use
export function groupPlayerAction(state, player, defs, cmd: GroupCommand, target?): { state; event } | null;
export function describeGroupEvent(event: GroupEvent, player: PlayerBattleStats, defs: readonly EnemyDef[]): string;
```

- [ ] **Step 1: Failing tests:**
  - Sweep hits both enemies for `player.sweep.damage`, spends one Radiant Strike use, leaves an armoured enemy armoured (it takes the glancing damage), and can win the fight.
  - Sweep is refused without `player.sweep` or without uses.
  - Remedy heals `min(15, missing HP)`, uses one Remedy and Adrian's turn; refused at full HP and with none left, and the state is unchanged (Review Focus 3).
  - Tonic restores one use up to the maximum; refused at full uses.
  - `createGroup(P, defs, { hp: 12, items: { remedy: 2, tonic: 0 } })` starts at 12 HP with those items.
  - The existing equivalence test still passes unchanged.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** Pass.
- [ ] **Step 5:** Commit `Battles: items and Sweeping Light in the group engine`.

### Task 3: Progress in the store

**Files:** Modify `src/game/core/gameStore.ts`; Test `tests/unit/progress.test.ts`

**Interfaces — Consumes:** Tasks 1–2. **Produces:**
```ts
export interface Progress { xp: number; hp: number; remedy: number; tonic: number }
export interface Spoils { xp: number; levelBefore: number; levelAfter: number; learned: string[]; items: ItemId[] }
// GameState gains: progress: Progress; useRemedy(): boolean (exploring only)
// ActiveBattle gains: spoils: Spoils | null (set when the Victory screen appears)
// chooseCommand(cmd: GroupCommand, target?: number)
export const ITEM_CAP = 9;
```
- A battle starts with `hp`: full for bosses, `min(progress.hp, max)` when `encounter.field`; and with the items in `progress`.
- Continuing from Victory applies: XP, items left in the battle plus the reward (capped at 9), HP = the battle's end HP plus any level-up gain, then the victory flags.
- Retry rebuilds the battle from `progress` (so used items come back).
- `newGame` and `returnToTitle` reset progress; `startChapter` keeps XP and items and restores full HP.

- [ ] **Step 1: Failing tests:**
  - Beating the Guardian: the Victory screen shows spoils `{ xp: 10, levelBefore: 1, levelAfter: 1, items: ['remedy'] }`; `progress` is unchanged until continue, then `xp` 10, `remedy` 1, and `hp` equals the fight's end HP.
  - Review Focus 5: `returnToTitle()` on the Victory screen banks nothing.
  - A Remedy used in a lost fight is back after `retryBattle()`; one used in a won fight is gone.
  - Review Focus 4: with 9 Remedies, a Remedy reward leaves 9.
  - A synthetic `field: true` encounter starts at `progress.hp`; a boss starts at full HP.
  - Crossing 60 XP: `levelAfter` 2, `learned` includes `'Sweeping Light'`, and `hp` rises by 3.
  - `useRemedy()` heals while exploring, is refused in battle, at full HP and with none.
  - `startChapter(3)` keeps XP and items and sets HP to 36.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** Whole suite passes.
- [ ] **Step 5:** Commit `Battles: XP, items and carried HP in the game state`.

### Task 4: Save version 2

**Files:** Modify `src/game/save/save.ts`, `src/game/save/AutoSave.tsx` if it builds saves, `src/game/core/gameStore.ts` (`loadGame`); Test `tests/unit/save.test.ts`

**Interfaces — Produces:** `SCHEMA_VERSION = 2`; `SaveData` gains `xp`, `hp`, `remedy`, `tonic`. `validateSave` accepts version 1 (upgraded, not flagged as repaired) and version 2; any other number is `'incompatible'`.

- [ ] **Step 1: Failing tests:**
  - A version 1 save from each chapter (and one on a closing card) loads `ok` with `xp: 0`, `remedy: 0`, `tonic: 0` and `hp` = the floor level's max HP (30, or 36 in Chapter 3) (Review Focus 2).
  - A version 2 save round-trips through `buildSave` → `validateSave` → `loadGame`.
  - Review Focus 1: `xp: -5` → 0; `xp: 'lots'` → 0; `remedy: 99` → 9; `tonic: -1` → 0; `hp: 999` → max for the level; `hp: 0` → max; each marks the save `repaired`, none rejects it.
  - `schemaVersion: 3` → `'incompatible'`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** Whole suite passes.
- [ ] **Step 5:** Commit `Saves: version 2 with XP, HP and items; version 1 saves upgrade on load`.

### Task 5: Battle screen and arena

**Files:** Modify `src/game/combat/BattleHud.tsx`, `src/game/combat/BattleArena.tsx`, `src/styles/global.css`; e2e `tests/e2e/full-story.spec.ts` (one added check)

**Produces (test ids):** `cmd-sweep`, `cmd-items`, `item-remedy`, `item-tonic`, `items-back`, `battle-xp`, `battle-levelup`, `battle-found`.

- [ ] **Step 1:** Commands: Attack, Radiant Strike, Sweeping Light (when known), River Ward (when known), Defend, Items. Items opens a submenu (Remedy ×n, Tonic ×n, Back; ↑↓, E, Esc; tappable). More than four commands lay out in two columns so the menu fits a phone held sideways.
- [ ] **Step 2:** Victory screen: "+N XP", "Level N!" with what was gained and any art learned, and "Found: Remedy".
- [ ] **Step 3:** Arena: Sweeping Light makes every hit enemy flash and shake, with a damage number over each; an item shows "+N" or "Tonic!" over Adrian.
- [ ] **Step 4:** Full-story browser test: after the Guardian falls, `battle-xp` contains `+10 XP`.
- [ ] **Step 5:** Dev-server screenshots (desktop and 844×390): the six-command menu, the Items submenu, a sweep on three enemies, the Victory screen with a level-up. Unit suite, `npx tsc -b`.
- [ ] **Step 6:** Commit `Battles: items menu, Sweeping Light and rewards on screen`.

### Task 6: Status screen

**Files:** Create `src/game/ui/StatusPanel.tsx`; Modify `src/game/ui/PauseMenu.tsx`; e2e `tests/e2e/smoke.spec.ts`

**Produces (test ids):** pause menu item `menu-status`; panel `status` with `status-level`, `status-xp`, `status-hp`; items `menu-use-remedy`, `menu-status-back`.

- [ ] **Step 1:** Pause menu gains **Status** (after Save). The panel shows level, XP and XP to the next level, HP, attack, arts known, and items; **Use Remedy** works while exploring (disabled with a reason otherwise).
- [ ] **Step 2:** Smoke browser test: open Status in the village, see `Level 1` and `30/30`.
- [ ] **Step 3:** Unit suite, `npx tsc -b`, smoke and phone browser tests.
- [ ] **Step 4:** Commit `Status screen in the pause menu`.

### Task 7: Full check, review and deploy
- [ ] `npm test`, `npx tsc -b`, `npm run build`, the full browser suite in the background (boss HP numbers unchanged).
- [ ] Whole-branch review by a fresh reviewer on the most capable model, with this plan's Review Focus.
- [ ] `docs/PROGRESS.md`, `docs/ROADMAP.md`.
- [ ] Push to `master` and the session branch when tests pass; confirm the live build.
