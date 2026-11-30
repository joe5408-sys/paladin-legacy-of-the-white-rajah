# Movement and Feel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eight-way, eased movement with a run, an analog touch stick, a four-pose walk with bob, dust and footsteps, and a camera that leads.

**Architecture:** Pure functions carry the logic (input vector, velocity easing, facing, joystick analog, frame choice, camera lead) and are unit-tested. `Player.tsx`, `FollowCamera.tsx`, `TouchControls.tsx` and `pixelSprite.ts` call them. Nothing changes in scenes, story or collision.

**Tech Stack:** TypeScript, React 19, @react-three/fiber 9, three 0.186, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-30-movement-feel-design.md`

## Global Constraints
- Walk speed stays `PLAYER_SPEED = 3.2` u/s; run = 1.7 × walk.
- Ease to full speed in about 0.1 s; stop slightly quicker.
- Diagonals at walk speed (normalised); opposite keys cancel; diagonal facing is east/west.
- Touch: dead zone 25 % of the stick radius; full walk speed at ≥ 70 % tilt; run at ≥ 90 % (the phone test pushes 80 %, which must stay "walk at full speed").
- Battle poses keep using columns 0–3 of the character sheet.
- No new dependencies.

## Review Focus
1. Shift held with no direction: Adrian must not move or animate. (Task 1 test.)
2. Mode changes mid-run (dialogue opens): velocity must drop to zero at once, not slide into the conversation. (Task 5: zero velocity whenever input is blocked.)
3. Window blur while running: Shift and directions both clear. (Task 1 test.)
4. Very long frames (tab return, dt clamp 0.1): easing must not overshoot the target. (Task 2 test.)
5. Joystick released while the scene changes: the analog stick must reset to zero. (Task 3 test.)

---

### Task 1: Input vector and run key

**Files:** Modify `src/game/core/input.ts`, `src/game/core/useDirectionalInput.ts`; Test `tests/unit/input.test.ts`

**Interfaces — Produces:** `DirectionalInput.vector(): { x: number; z: number } | null` (unit length, null when idle or cancelled); `DirectionalInput.running: boolean` (Shift held). `current()` stays for compatibility.

- [ ] **Step 1: Failing tests** in `describe('DirectionalInput vector')`:
  - `KeyW`+`KeyD` held → `vector()` ≈ `{ x: 0.7071, z: -0.7071 }`.
  - `KeyA`+`KeyD` held → `null` (cancel).
  - `ShiftLeft` alone → `vector()` null, `running` true.
  - after `clear()` → `running` false, `vector()` null.
- [ ] **Step 2:** `npx vitest run tests/unit/input.test.ts` → FAIL (`vector` not a function).
- [ ] **Step 3:** Implement. `press`/`release` also track `ShiftLeft`/`ShiftRight` (press returns false for Shift so it isn't `preventDefault`ed). `vector()` sums `DIRECTION_VECTORS` of held keys (each direction once) and normalises.
- [ ] **Step 4:** Tests pass.
- [ ] **Step 5:** Commit `Movement: eight-way input vector and run key`.

### Task 2: Motion model

**Files:** Create `src/game/player/motion.ts`; Test `tests/unit/motion.test.ts`

**Interfaces — Produces:**
- `RUN_MULTIPLIER = 1.7`
- `targetVelocity(dir: {x,z} | null, speedScale: number, running: boolean): {x,z}` — `dir × PLAYER_SPEED × speedScale × (running ? 1.7 : 1)`.
- `easeVelocity(v: {x,z}, target: {x,z}, dt: number): {x,z}` — exponential approach, rate 30/s speeding up, 40/s when the target is zero.
- `facingFor(v: {x,z}, previous: Direction): Direction` — previous when speed < 0.05; east/west when `|x| ≥ 0.5·|z|`, else north/south.

- [ ] **Step 1: Failing tests:**
  - from rest toward walk east, after 0.1 s speed ≥ 0.9 × 3.2 and ≤ 3.2.
  - from walk to zero, after 0.08 s speed ≤ 0.1 × 3.2.
  - `dt = 0.1` repeated 20 times never exceeds target (no overshoot).
  - `targetVelocity({x:1,z:0}, 1, true).x` = 5.44.
  - `facingFor({x:1,z:-1},'south')` = `'east'`; `facingFor({x:0.2,z:-1},'south')` = `'north'`; `facingFor({x:0,z:0},'west')` = `'west'`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Pass.
- [ ] **Step 5:** Commit `Movement: eased velocity and facing`.

### Task 3: Analog joystick

**Files:** Modify `src/game/input/touch.ts`, `src/game/ui/TouchControls.tsx`; Test `tests/unit/touch.test.ts`

**Interfaces — Produces:** `joystickVector(dx: number, dy: number, radius: number): { x: number; z: number; scale: number; running: boolean } | null`; module state `touchStick: { current: ReturnType<typeof joystickVector> }`. Replaces `joystickKey` (delete it and its tests). The joystick no longer sends arrow keys.

- [ ] **Step 1: Failing tests:** dead zone (tilt 0.2) → null; tilt 0.5 → `scale` between 0.4 and 1, `running` false; tilt 0.8 → `scale` 1, `running` false; tilt 0.95 → `running` true; screen-down → `z > 0`; diagonal keeps both components.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement: scale ramps linearly from 0.4 at the dead-zone edge to 1 at 70 % tilt. `TouchControls` sets `touchStick.current` on move and `null` on end and on unmount.
- [ ] **Step 4:** Pass.
- [ ] **Step 5:** Commit `Movement: analog touch stick`.

### Task 4: Four-pose walk with bob

**Files:** Modify `src/game/player/pixelSprite.ts`, `src/game/player/animation.ts`, `src/game/core/constants.ts`; Test `tests/unit/input.test.ts` (`frameColumn` block)

**Interfaces — Produces:** `SHEET_COLS = 6`; columns 4 and 5 are passing poses (left leg lifted, right leg lifted; body 1 px higher than contacts 2/3; arms mid-swing). `frameColumn(moving: boolean, t: number)`: walking cycle `[2, 4, 3, 5]`; `t` is now *walk phase in seconds at walk speed* (Task 5 advances it by `dt × speed / PLAYER_SPEED`). `WALK_FPS = 9`.

- [ ] **Step 1:** Update the `frameColumn` walk test to expect `[2, 4, 3, 5]` at `t = 0, 1/9, 2/9, 3/9` (plus a small epsilon); add a test that the sheet constants give 6 columns.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement the two new poses in `drawCharacterFrame` for south, north and east (long skirts: hem shifts 1 px instead of legs). Bob: columns 2, 3 dip 1 px; 0, 4, 5 don't; column 1 (breath) dips as today.
- [ ] **Step 4:** Pass. Battle snapshot/strategy tests still pass (columns 0–3 untouched).
- [ ] **Step 5:** Commit `Movement: four-pose walk with bob`.

### Task 5: Player, camera lead, dust and footsteps

**Files:** Modify `src/game/player/Player.tsx`, `src/game/camera/FollowCamera.tsx`, `src/game/audio/audio.ts`; Create `src/game/player/Dust.tsx`; Test `tests/unit/motion.test.ts`; e2e `tests/e2e/mobile.spec.ts` if timings need it

**Interfaces — Consumes:** Tasks 1–4. **Produces:** `cameraLead(velocity: {x,z}): {x,z}` in `motion.ts` = velocity × 0.3 s, length capped at 1.2; `SfxName` gains `'step'`; `playerTracker` gains `running: boolean`.

- [ ] **Step 1: Failing tests:** `cameraLead({x:3.2,z:0})` ≈ `{x:0.96,z:0}`; `cameraLead({x:5.44,z:0}).x` = 1.2.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
  - Player: input = touch stick if set, else keys; velocity eased; when input is blocked (not exploring, paused) velocity is set to zero at once; `moveWithCollision(pos, v·dt)`; `moving` = speed > 0.3; walk phase advances by `dt × speed / PLAYER_SPEED`; `audio.play('step')` when the frame becomes column 2 or 3.
  - FollowCamera: estimates the target's velocity from frame-to-frame movement (smoothed) and adds `cameraLead` to the focus target.
  - Dust: pool of 6 small pixel puffs (4×3 px texture), spawned every 0.15 s while running, rising and fading over 0.4 s.
  - `step` sound: a very short, quiet filtered noise tick (gain about a fifth of `select`).
- [ ] **Step 4:** Unit tests, `npx tsc -b`, then `npm run build` and the browser tests:
  `PW_EXECUTABLE=/opt/pw-browsers/chromium npx playwright test tests/e2e/smoke.spec.ts tests/e2e/mobile.spec.ts` → all pass (adjust the phone test's distances only if the easing makes it fall short, and say so in the commit).
- [ ] **Step 5:** Screenshots of walk and run (village) checked by eye; commit `Movement: eased player, run, camera lead, dust and footsteps`.

### Task 6: Full check and deploy
- [ ] `npm test`, `npx tsc -b`, full browser suite in the background (`npm run e2e`); record results in `docs/PROGRESS.md` (new "Improvement 1 — Movement and feel" section) and `docs/ROADMAP.md`.
- [ ] Push to `master` and the session branch when tests pass; confirm the live bundle updated.
