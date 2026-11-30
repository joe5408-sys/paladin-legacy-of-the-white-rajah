# Graphics Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pixel-art textures drawn in code on every surface, a lighting pass on every scene, and optional HD-2D screen effects behind a Graphics: Full / Light setting.

**Architecture:** One texture module generates seamless RGBA tiles deterministically (pure code, testable in Node) and wraps them as cached `THREE.DataTexture`s with nearest filtering. Scenes opt in per surface (`GroundPatch tex`, roofs, floors). A `ScreenEffects` component inside the existing `<Canvas>` adds tilt-shift, bloom, vignette and a colour grade when `graphics === 'full'`.

**Tech Stack:** Vite, React 19, @react-three/fiber 9, three 0.186, zustand, vitest, Playwright; new: `@react-three/postprocessing@3.2.x` (+ its `postprocessing` peer).

**Spec:** `docs/superpowers/specs/2026-11-30-graphics-upgrade-design.md`

## Global Constraints
- 16 texture pixels per world unit; `NearestFilter`, no mipmaps; at most 5 colours per surface; low contrast between neighbours (about a 10–15% lightness step).
- Outdoor ground (grass, earth, planks, Rajang water) drawn in palette colours with material colour white; everything else is a near-white detail pattern multiplied by the surface's current colour.
- Palette: grass `#6aa843` (`#4f8a35`–`#89be52`), laterite `#a85a34` (`#9b5230`–`#c2724a`), planks `#7a5c46` (`#6b4f3c`–`#957660`, gaps `#3e2e22`), Rajang water `#8c6a45` (`#7f6040`–`#a3825a`).
- All art drawn in code; no image files; record in `docs/ASSET_REGISTER.md`. Never depict real buildings.
- Light: no effect pass, shadow maps at half size, pixel ratio capped at 1, no ground detail. Full: everything. Default Light on touch devices and in automated browsers, Full otherwise.
- Fallback: in Full, if the average FPS over the first 5 s of play is under 30, switch to Light once and show a notice.
- Performance target: 60 FPS in Full on a capable laptop (measured by the owner after deploy; cut order: ground detail, tilt-shift, pixel ratio).
- Deploy (push to `master`) only when `npm test`, `npx tsc -b` and the browser suite pass. Commits end with the session's attribution lines.

## Review Focus
1. **Saved settings from before this change** (no `graphics` field, or a junk value) load with the device default, with no crash. → test in Task 2.
2. **Switching Graphics in the pause menu mid-scene** applies at once, without remounting the scene or moving the player. → check in Task 3.
3. **Overlapping ground layers** (paths over grass, the petitioner's gold circle, floor signs, survey pegs) must not flicker (z-fighting) and must stay readable after texturing. → screenshot checks in Tasks 4–7.
4. **The fallback fires at most once**, never after the player picked Full by hand, and ignores scene-load and transition stalls (measure only during exploration). → test in Task 3.
5. **No texture is created per frame or per render:** one base texture per kind, with cheap clones for repeats inside `useMemo`. → test in Task 1 (cache) and code review.

---

### Task 1: Texture module

**Files:**
- Create: `src/game/scenes/textures.ts`
- Test: `tests/unit/textures.test.ts`

**Interfaces:**
- Produces:
  - `type SurfaceKind = 'grass' | 'earth' | 'planks' | 'water' | 'roof' | 'stone' | 'tiles' | 'boards' | 'carpet'`
  - `const TILE_UNITS: Record<SurfaceKind, number>`: world units per tile (2, or 4 for water)
  - `function tilePixels(kind: SurfaceKind): { size: number; data: Uint8ClampedArray }`: RGBA, `size = TILE_UNITS[kind] * 16`, deterministic (seeded PRNG, toroidal drawing so the edges wrap)
  - `function surfaceTexture(kind: SurfaceKind, width: number, depth: number): THREE.Texture`: clone of a cached base `DataTexture` (`RepeatWrapping`, `NearestFilter`, `SRGBColorSpace`, `generateMipmaps = false`) with `repeat = (width / TILE_UNITS, depth / TILE_UNITS)`
  - `const TINTED: ReadonlySet<SurfaceKind>`: the near-white detail kinds (`roof`, `stone`, `tiles`, `boards`, `carpet`); others are palette-coloured

- [ ] **Step 1: Write the failing tests** in `tests/unit/textures.test.ts`:
  - `tilePixels is deterministic`: two calls per kind return equal `data`.
  - `tiles are 16 px per world unit`: `size === TILE_UNITS[kind] * 16` for every kind.
  - `at most 5 distinct colours per kind`: count unique RGBA values ≤ 5.
  - `tiles wrap seamlessly`: for each kind, the mean absolute colour difference between column 0 and column `size-1` is no larger than the mean difference between two neighbouring interior columns (×1.5 margin); same for rows.
  - `tinted kinds are near-white`: for kinds in `TINTED`, every pixel's minimum channel is ≥ 170.
  - `base textures are cached`: `surfaceTexture('grass', 4, 4).source === surfaceTexture('grass', 8, 2).source`, and `repeat` equals `(2, 2)` and `(4, 1)`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/textures.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `textures.ts`. If the spike patch is still in the scratchpad (`spike/texture-spike.patch`), its pixel branch is a starting point for the drawing; either way, draw into a `Uint8ClampedArray` instead of a canvas, toned down per Global Constraints: grass specks under about 8% of pixels and tufts 2–3 per tile; planks run along +z, 0.25 units wide, with 1-px gaps; roof is corrugated ridges every 2 px with sparse streaks; stone/tiles are 1-unit flags with 1-px grout lines; boards are 0.5-unit floorboards; carpet is a fine 2-px weave.
- [ ] **Step 4: Run the tests.** Expected: PASS. Then `npx tsc -b`: no errors.
- [ ] **Step 5: Commit** `feat(graphics): procedural pixel-art surface textures`.

### Task 2: Graphics setting

**Files:**
- Modify: `src/game/settings/settings.ts`, `src/game/ui/SettingsPanel.tsx`
- Test: `tests/unit/save.test.ts` (the `settings` describe block)

**Interfaces:**
- Produces: `type Graphics = 'full' | 'light'`; `Settings.graphics: Graphics`; `Settings.graphicsChosen: boolean` (default false; true once the player changes Graphics in the panel); `function defaultGraphics(): Graphics` (`'light'` when `isTouchDevice()` from `src/game/input/touch.ts` or `navigator.webdriver` is true, else `'full'`); `validateSettings` falls back to `defaultGraphics()`.

- [ ] **Step 1: Write the failing tests:** `validateSettings({})` gives `graphics === defaultGraphics()`; `validateSettings({ graphics: 'ultra' })` gives the default; `{ graphics: 'light', graphicsChosen: true }` round-trips; a non-boolean `graphicsChosen` becomes false; an old stored settings JSON without `graphics` loads without throwing.
- [ ] **Step 2: Run** `npx vitest run tests/unit/save.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Add the field and validation; add a `graphics` item to `SettingsPanel` after Sound (value `Full`/`Light`; `onAdjust` and `onSelect` toggle and set `graphicsChosen: true`; hint `'Light is faster on phones and older computers.'`).
- [ ] **Step 4: Run** the tests and `npx tsc -b`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(graphics): Graphics Full/Light setting`.

### Task 3: Screen effects, Light mode limits and the fallback

**Files:**
- Create: `src/game/scenes/ScreenEffects.tsx`, `src/game/scenes/fpsFallback.ts`
- Modify: `package.json` (add `@react-three/postprocessing`), `src/app/App.tsx` (the `<Canvas>`: `dpr`, `shadows`, mount `<ScreenEffects />`; render the fallback notice), `src/styles/global.css` (notice style)
- Test: `tests/unit/fpsFallback.test.ts`

**Interfaces:**
- Consumes: `useSettings`, `settingsStore` (Task 2).
- Produces:
  - `ScreenEffects()`: renders nothing in Light; in Full an `EffectComposer` with `TiltShift2` (top and bottom blurred, middle band sharp), `Bloom` (`luminanceThreshold` about 0.85, `mipmapBlur`), `Vignette` (darkness about 0.45), and a mild warm `HueSaturation` / `BrightnessContrast`.
  - `function shouldFallBack(samples: number[], manuallyChosen: boolean): boolean`: `true` only when there are ≥ 5 s of samples (frame times in ms), the average FPS is < 30, and `manuallyChosen` is false.
  - `useFpsFallback()`: samples frame times only while `gameStore` `mode === 'explore'`, starting 2 s after entering it; when `shouldFallBack` says so, calls `update({ graphics: 'light' })` once and sets a flag that shows the notice "Graphics set to Light for smoother play. Change it in Settings." for 6 s.
  - Light: `<Canvas dpr={1}>`, and directional-light `shadow-mapSize` halved through a shared `useShadowMapSize(full: number): number` helper in `ScreenEffects.tsx`, used by scene lights as they are touched in Tasks 4–7.

- [ ] **Step 1: Write the failing tests** for `shouldFallBack`: 300 samples at 50 ms → true; at 20 ms → false; 50 samples at 50 ms (< 5 s) → false; `manuallyChosen` → false.
- [ ] **Step 2: Run** `npx vitest run tests/unit/fpsFallback.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** both files and wire them into `App.tsx`; pass `settingsStore.getState().graphicsChosen` as `manuallyChosen`.
- [ ] **Step 4: Verify.** The tests pass; `npx tsc -b` is clean; `npm run build` succeeds. In the browser (dev server): toggling Graphics in the pause menu switches effects instantly without moving the player (Review Focus 2).
- [ ] **Step 5: Commit** `feat(graphics): HD-2D screen effects, Light limits, FPS fallback`.

### Task 4: Showcase: the village (day and dusk) and the battle arena ⏸ owner checkpoint

**Files:**
- Modify: `src/game/scenes/environment.tsx` (`GroundPatch` gains `tex?: SurfaceKind`; `River` gains `kind?: 'rajang' | 'city'` with scrolling texture offset in `useFrame`; `Boardwalk` becomes one textured deck when textured; `Building` roofs use `surfaceTexture('roof', …)` tinted by `roofColor`; window glass `emissiveIntensity` raised for bloom), `src/game/scenes/VillageSquare.tsx` (textures on grass/paths/far bank, new `LIGHTING` values: warmer sun, cooler sky fill, dusk pink-orange with purple fill), `src/game/combat/BattleArena.tsx` (floor tiles → one textured surface per arena; backdrops' lights retuned)
- Create: `src/game/scenes/GroundDetail.tsx`: `GroundDetail({ area, avoid, count, seed })`, instanced tiny pixel tuft and flower sprites, rendered only in Full; `avoid: Box[]` keeps them off paths and interaction areas.

- [ ] **Step 1:** Implement the changes above; the village by day and at dusk (`jetty_dusk`) and every battle arena use them.
- [ ] **Step 2: Verify:** `npm test`, `npx tsc -b`, `npm run build` pass.
- [ ] **Step 3: Screenshots:** village (square, river), jetty at dusk, one battle per arena kind, each in Full and Light, at 960×540 and 844×390. Check Review Focus 3 (no flicker where layers overlap; paths, the notice board and survey pegs readable).
- [ ] **Step 4: Commit** `feat(graphics): showcase on the village and battles`, push to the session branch (not `master`).
- [ ] **Step 5: ⏸ Send the screenshots to the owner and wait for a go-ahead** before Task 5. Apply any tuning they ask for first.

### Task 5: Rollout: prologue and Chapter 1

**Files:** `src/game/scenes/FamilyHome.tsx` (`boards` floor), `src/game/scenes/AncientChamber.tsx` (`stone`), `src/chapters/chapter1/Waterfront.tsx` (plaza `stone` tinted, grass, `River kind="city"`), `Archives.tsx` (`tiles`), `Vault.tsx` (`stone`), `Records.tsx` (`boards`). Merge per-tile floor meshes into one textured surface where they were only faking tiles. Retune each scene's lights for contrast and glow (lamps, braziers, light shafts emissive).

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify:** `npm test`, `npx tsc -b` pass; before and after screenshots of each scene in Full and Light, checked against Review Focus 3.
- [ ] **Step 3: Commit** `feat(graphics): prologue and Chapter 1 scenes`.

### Task 6: Rollout: Chapter 2

**Files:** `src/chapters/chapter2/Boat.tsx` (`River kind="rajang"`, deck `planks`), `VillageC2.tsx` and `HomeC2.tsx` (inherit from the village and home; check survey pegs read on the new grass), `Waystation.tsx` (`stone` landing, mossy grass, river), `Hall.tsx` (`stone`), `JettyDusk.tsx` (already done in Task 4; check the barge floodlights bloom).

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify** as in Task 5.
- [ ] **Step 3: Commit** `feat(graphics): Chapter 2 scenes`.

### Task 7: Rollout: Chapter 3

**Files:** `src/chapters/chapter3/BoatNight.tsx` (via `BoatScene`; night water), `WaterfrontNight.tsx` (via `WaterfrontScene`; lamp pools of light), `JamilahRoom.tsx` (`boards`, lamp glow), `PalaceGate.tsx` (forecourt `stone` tinted, lawn grass, hedges with a leaf texture as `grass`), `AudienceHall.tsx` (`tiles` floor merged into one surface, red carpet `carpet` tinted, the gold petitioner's circle kept above the floor without flicker), `VillageEpilogue.tsx` (inherits the village).

- [ ] **Step 1:** Implement.
- [ ] **Step 2: Verify** as in Task 5.
- [ ] **Step 3: Commit** `feat(graphics): Chapter 3 scenes`.

### Task 8: Wrap-up, deploy and live check

**Files:** `docs/ASSET_REGISTER.md` (add the texture module and screen effects; also fill the existing gap from Chapter 2's spirit and wardens onward through Chapter 3), `docs/PROGRESS.md`, `docs/SESSION_HANDOFF.md`, `docs/ROADMAP.md` (9b done), `docs/PHASE_10.md` (10.4 now covers measuring phones only).

- [ ] **Step 1: Verify:** `npm test` and `npx tsc -b` pass; the full browser suite passes (`PW_EXECUTABLE=/opt/pw-browsers/chromium npx playwright test` in the cloud; tests run in Light by default).
- [ ] **Step 2:** Screenshots of every scene in Full and Light, attached to the progress entry (kept outside the repository).
- [ ] **Step 3:** Commit the docs; push to `master` (deploys), then the session branch.
- [ ] **Step 4:** Run the browser suite against the live site (`E2E_BASE_URL=https://legacyofwhiterajah.netlify.app`). If the cloud network blocks the host, record that and ask the owner to run it on the PC. Record the owner's frame-rate measurement when it comes in.
