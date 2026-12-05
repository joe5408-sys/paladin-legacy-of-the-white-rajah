# Deeper Battles, Stage 1 (Engine and HUD) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Battles run on a group engine with time bars (Wait and Active), targeting and a group-capable screen, and the 7 story bosses play exactly as today.

**Architecture:** The existing duel rules in `src/game/combat/battle.ts` stay the single source of the rules (attack, armour, heavy blows, yield, Defend, River Ward). A new `src/game/combat/group.ts` orchestrates a fight: Adrian's shared state, a list of enemies each with its own HP, armour, charge and time bar, and who acts next. It applies the duel rules to one enemy at a time through a "duel view". The store, the HUD and the arena switch to the group state. Stages 2 (growth, items, saves) and 3 (field enemies) get their own plans.

**Tech Stack:** TypeScript, zustand, React 19, @react-three/fiber, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-30-battle-depth-design.md`

## Global Constraints
- Rules stay pure functions; no React or timers in `battle.ts` or `group.ts`.
- **Wait mode with equal speeds must reproduce today's turn order** (Adrian, boss, Adrian, boss). Each boss's speed equals Adrian's; Adrian wins ties.
- The six boss test files (`battle`, `sentinel`, `waystation`, `warden`, `ironWarden`, `crownedSentinel`) keep proving each fight can be won and lost. Their rule-level tests are **not rewritten**: the duel API they call stays. Only tests that read the store's `battle.state` change.
- Defend lasts until Adrian's next turn (softens every hit before then). River Ward blocks the next single hit. Heavy blows count per enemy.
- Setting: "Battle time: Wait / Active", default Wait.
- Browser tests keep passing with the same HP numbers (for example `15/36` after the gate fight): that is the in-browser proof of equivalence.
- Every new choice works by tapping. No new dependencies.

## Decisions fixed by this plan
- Time bars run 0–1. A bar fills in `FILL_SECONDS = 2` at speed 1. Adrian starts full (he opens, as today). Enemy *i* starts at `0.5 − 0.15·i`, so with equal speeds an enemy acts halfway between Adrian's turns and several enemies never act at the same instant.
- **Wait mode skips idle time:** after an action, time jumps straight to whoever is ready next (the bars sweep there quickly). Nobody waits for a bar, and the order is exactly what the speeds give. **Active mode** fills bars in real time, including while the command menu is open, but not while an action message is on screen, the game is paused, or the tab is hidden.
- With one living enemy, Attack and Radiant Strike act at once (as today). With more, the HUD asks for a target.

## Review Focus
1. A command aimed at an enemy that is already down (stale target): it must re-aim at the first standing enemy, never hit a fallen one or be lost. (Task 1 test.)
2. Active mode: an enemy acts while the menu is open and defeats Adrian; a command chosen in the same moment must be refused. (Task 2 test.)
3. Active mode while paused or with a very long frame: no time passes when paused; `dt` is clamped to 0.1 s. (Task 2 and Task 4 tests.)
4. The player switches Wait/Active in Settings mid-battle: the fight must carry on from any stage. (Task 4 test.)
5. Retry after a defeat: bars, armour, charges and every enemy reset. (Task 4 test.)

---

### Task 1: Group engine, Wait mode

**Files:** Create `src/game/combat/group.ts`; Modify `src/data/encounters.ts`, `src/game/combat/battle.ts` (types only); Test `tests/unit/group.test.ts`

**Interfaces — Produces:**
```ts
// encounters.ts
export type EnemyDef = Pick<EncounterDef, 'enemyName' | 'enemyMaxHp' | 'enemyAttack' | 'enemyAttackText' | 'heavy' | 'armor' | 'yieldAt' | 'kneels' | 'victoryText' | 'sprite'> & { speed?: number };
// EncounterDef gains: enemies?: EnemyDef[]  (absent = the encounter itself is the one enemy)
export function enemiesOf(enc: EncounterDef): EnemyDef[];

// group.ts
export interface Fighter { hp: number; maxHp: number; armored: boolean; charging: boolean; turn: number; gauge: number; out: null | 'defeated' | 'yielded' }
export interface GroupState {
  playerHp: number; playerMaxHp: number; skillCharges: number; wardCharges: number;
  warded: boolean; defending: boolean; playerGauge: number;
  enemies: Fighter[];
  phase: 'running' | 'command' | 'victory' | 'defeat';
  /** Adrian's turns taken, plus one. */
  round: number;
}
export type GroupEvent = BattleEvent & { enemy: number }; // which enemy was hit or acted (0 for defend/ward)
export const FILL_SECONDS = 2;
export function createGroup(player: PlayerBattleStats, defs: readonly EnemyDef[]): GroupState; // phase 'command'
export function standing(state: GroupState): number[]; // indices not out
export function groupCanUse(state: GroupState, cmd: Command): boolean;
export function groupPlayerAction(state: GroupState, player: PlayerBattleStats, defs: readonly EnemyDef[], cmd: Command, target?: number): { state: GroupState; event: GroupEvent } | null;
/** Wait mode: jump time to the next ready fighter. Returns 'player' (phase becomes 'command') or an enemy index. */
export function nextReady(state: GroupState, defs: readonly EnemyDef[]): { state: GroupState; actor: 'player' | number };
export function groupEnemyAction(state: GroupState, player: PlayerBattleStats, defs: readonly EnemyDef[], enemy: number): { state: GroupState; event: GroupEvent };
```
`battle.ts`: `playerAction`/`enemyAction`/`describeEvent` take `EnemyDef` where they took `EncounterDef` (a wider type; callers unchanged).

- [ ] **Step 1: Failing tests** (`tests/unit/group.test.ts`), using two synthetic defs `A` (HP 10, attack 3) and `B` (HP 10, attack 4, speed 2) and the real `ENCOUNTERS`:
  - `createGroup`: phase `'command'`, `playerGauge` 1, enemy gauges `[0.5, 0.35]`.
  - Attack with `target: 1` damages only enemy 1; default target is the first standing enemy.
  - **Stale target:** with enemy 0 `out`, `groupPlayerAction(..., 'attack', 0)` hits enemy 1.
  - Victory only when every enemy is out; an enemy at 0 HP is `'defeated'`, one at or under `yieldAt` is `'yielded'`.
  - Defend halves **both** enemies' hits before Adrian's next turn and is cleared when his turn comes; River Ward blocks only the first hit.
  - `nextReady` with equal speeds and one enemy gives enemy, player, enemy, player; with `B` at speed 2, B acts twice per Adrian turn; a tie goes to Adrian.
  - Heavy blows count per enemy (`turn` is each enemy's own).
  - **Equivalence (the balance guarantee):** for each of the 7 `ENCOUNTERS` and 200 seeded-random command sequences, drive the duel engine (`createBattle`/`playerAction`/`enemyAction`) and the group engine (`createGroup`/`groupPlayerAction`/`nextReady`/`groupEnemyAction`) side by side with the same legal commands until one ends; after every step `playerHp`, the enemy's `hp`, `armored`, `charging`, charges and the outcome match.
- [ ] **Step 2:** `npx vitest run tests/unit/group.test.ts` → FAIL (module missing).
- [ ] **Step 3: Implement.** For an action on enemy *i*, build a duel `BattleState` view from Adrian's fields and `enemies[i]` (`phase` set to the side acting), call the duel function, and write the result back. Do **not** copy back `defending: false` from an enemy's action: clear `defending` when `nextReady` hands the turn to Adrian. After Adrian acts, `playerGauge = 0`, `round + 1`, phase `'running'`; after an enemy acts its `gauge = 0`. `nextReady` advances every standing fighter's bar by the smallest time-to-full and returns that fighter (Adrian on ties).
- [ ] **Step 4:** Group tests pass; `npx vitest run` whole suite passes; `npx tsc -b` clean.
- [ ] **Step 5:** Commit `Battles: group engine on top of the duel rules (wait mode)`.

### Task 2: Active mode tick

**Files:** Modify `src/game/combat/group.ts`; Test `tests/unit/group.test.ts`

**Interfaces — Produces:** `groupTick(state: GroupState, defs: readonly EnemyDef[], dt: number): { state: GroupState; actor: 'player' | number | null }` — fills standing fighters' bars by `min(dt, 0.1) · speed / FILL_SECONDS` (capped at 1). Returns the first enemy at 1 (lowest index), else `'player'` when Adrian's bar is 1 and phase is `'running'` (phase becomes `'command'`), else `null`. Does nothing when phase is `'victory'` or `'defeat'`. An enemy keeps filling while phase is `'command'`.

- [ ] **Step 1: Failing tests:** from a fresh group after Adrian acts, ticking 1 s in 0.1 s steps makes enemy 0 ready first, then Adrian at 2 s; `dt = 5` advances no more than `dt = 0.1`; with phase `'command'` an enemy still becomes ready (Review Focus 2: after `groupEnemyAction` brings `playerHp` to 0, phase is `'defeat'` and `groupPlayerAction` returns `null`); nothing moves after `'defeat'`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** Pass.
- [ ] **Step 5:** Commit `Battles: active-time tick`.

### Task 3: Battle time setting

**Files:** Modify `src/game/settings/settings.ts`, `src/game/ui/SettingsPanel.tsx`; Test `tests/unit/save.test.ts` (settings block)

**Interfaces — Produces:** `type BattleTime = 'wait' | 'active'`; `Settings.battleTime` (default `'wait'`); validated like `textSpeed`. Settings row: label `Battle time`, values `Wait` / `Active`, id `battle-time`, hint "Wait: time stops while you choose. Active: enemies keep moving."

- [ ] **Step 1: Failing tests:** default is `'wait'`; an invalid stored value falls back to `'wait'`; `'active'` round-trips.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** Pass.
- [ ] **Step 5:** Commit `Settings: battle time (Wait / Active)`.

### Task 4: Store on the group engine

**Files:** Modify `src/game/core/gameStore.ts`, `src/game/playtest/playtest.ts`; update store-reading tests (`chapter1`, `palaceGate`, `playtest`, and the store-driven parts of `battle`, `waystation`, `warden`, `ironWarden`, `crownedSentinel`); Test `tests/unit/groupStore.test.ts`

**Interfaces — Consumes:** Tasks 1–3. **Produces:**
- `ActiveBattle.state: GroupState`; `ActiveBattle.enemies: EnemyDef[]`; `ActiveBattle.lastEvent: GroupEvent | null`.
- `BattleStage` gains `'waiting'` (Active mode only: bars filling, nobody ready).
- `chooseCommand(cmd: Command, target?: number): boolean`.
- `tickBattle(dt: number): void` — Active mode only, and only in stages `'waiting'` and `'command'` while not paused.
- `advanceBattle()` in Wait mode: after `player_action` → victory, or `nextReady` → that enemy acts (`enemy_action`) or `command`; after `enemy_action` → defeat, or `nextReady` again. In Active mode: after a message → `'command'` if Adrian's bar is full, else `'waiting'`. A stage of `'waiting'` met in Wait mode resolves through `nextReady` (Review Focus 4).
- Messages use the acting or targeted enemy's def.
- Playtest recorder: `turns` = `state.round`; `enemy` = the encounter's `enemyName`.

- [ ] **Step 1: Failing tests** (`groupStore.test.ts`, with a synthetic two-enemy encounter added to `ENCOUNTERS` for the test and removed after):
  - `startBattle` → intro → `command`; `chooseCommand('attack', 1)` damages enemy 1; advancing runs both enemies' actions before the next `command`.
  - Victory needs both enemies out; `victoryFlags` are set once.
  - **Retry** after defeat restores full HP, charges, both enemies and bars (Review Focus 5).
  - **Switching to Active mid-battle and back** never strands the fight: from each stage, repeated `advanceBattle()`/`tickBattle(0.1)` reaches `command` again (Review Focus 4).
  - `tickBattle` does nothing while `paused` (Review Focus 3).
  - The Covenant Guardian fight played through the store with a fixed command list ends with the same `playerHp` as the duel engine gives.
- [ ] **Step 2:** FAIL. **Step 3:** Implement; update the existing tests that read `battle.state.enemyHp`/`armored`/`charging`/`turn` to read `state.enemies[0]`/`state.round`.
- [ ] **Step 4:** Whole unit suite passes; `npx tsc -b` clean.
- [ ] **Step 5:** Commit `Battles: the store runs fights on the group engine`.

### Task 5: Battle HUD for groups and time bars

**Files:** Modify `src/game/combat/BattleHud.tsx`, `src/styles/global.css`; e2e `tests/e2e/smoke.spec.ts` unchanged

**Interfaces — Consumes:** Task 4. **Produces (test ids):** the first enemy keeps `enemy-status`, `enemy-hp`, `enemy-armored`, `enemy-charging`; further enemies get `enemy-status-1`, `enemy-hp-1`, … ; `player-gauge`, `enemy-gauge` (and `-1`, `-2`); `target-prompt`.

- [ ] **Step 1:** Enemy panels: one compact panel per enemy (name, HP bar, armour and charging tags, time bar); fallen or yielded enemies are dimmed. Adrian's panel gains a time bar. Bars animate with a CSS width transition.
- [ ] **Step 2:** Target mode: choosing Attack or Radiant Strike with two or more standing enemies shows "Choose a target" and highlights one enemy; ←/→ (A/D) move, E/Enter/Space confirm, Esc goes back to the commands; tapping an enemy panel picks it. With one standing enemy the command acts at once.
- [ ] **Step 3:** Active mode: a `requestAnimationFrame` loop in the HUD calls `tickBattle(dt)` while the setting is `'active'`.
- [ ] **Step 4:** `npx tsc -b`; unit suite; build; `PW_EXECUTABLE=/opt/pw-browsers/chromium npx playwright test tests/e2e/smoke.spec.ts tests/e2e/mobile.spec.ts` → pass.
- [ ] **Step 5:** Commit `Battles: HUD with enemy group, time bars and targeting`.

### Task 6: Arena for groups

**Files:** Modify `src/game/combat/BattleArena.tsx`

**Interfaces — Consumes:** Task 4 (`battle.enemies`, `lastEvent.enemy`).

- [ ] **Step 1:** Enemy slots: one enemy stands where it does today (`ENEMY_POS`); two or three spread in depth and height around it so none hides another. `BattleEnemy` takes `index` and draws that enemy's sprite; its hurt flash, fade-out, kneel, charge glow and attack lunge play only for events whose `enemy` is its index. Adrian's strike and the slash trail aim at the targeted slot.
- [ ] **Step 2:** In the dev server, inject a three-enemy test encounter, start it, and screenshot: the opening, a targeted hit, and one enemy down. Check by eye that nothing overlaps the HUD. Screenshot the Guardian fight too: it must look as it does today.
- [ ] **Step 3:** Unit suite, `npx tsc -b`.
- [ ] **Step 4:** Commit `Battles: arena draws and animates an enemy group`.

### Task 7: Full check, review and deploy
- [ ] `npm test`, `npx tsc -b`, `npm run build`, then the full browser suite in the background. The boss fights' on-screen HP numbers must be unchanged.
- [ ] Whole-branch review by a fresh reviewer on the most capable model, with this plan's Review Focus.
- [ ] `docs/PROGRESS.md` ("Improvement 2 — Deeper battles, stage 1") and `docs/ROADMAP.md`.
- [ ] Push to `master` and the session branch when tests pass; confirm the live build.
