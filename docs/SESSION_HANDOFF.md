# Session Handoff

## Latest — 2026-11-30 (Claude Code, cloud session): graphics upgrade
**Result:** pixel-art textures drawn in code on every surface of every scene and battle, a lighting pass (warmer day, brighter dusk, glowing windows and lamps, water that reads as water), and a **Graphics: Full / Light** setting: HD-2D screen effects and grass tufts in Full, and an automatic fallback to Light on slow devices. Status: **deployed** (owner's decision); the full-story browser test did not pass on the cloud machine but also failed there on the pre-upgrade code. **First on the PC:** run `npm run e2e` (all 5 tests) and play the waystation landing once; then measure frame rate (below)

### Key files
- `src/game/scenes/textures.ts` (`surfaceTexture(kind, w, d)`, `tilePixels`, `TINTED`); `GroundPatch tex/tint` and `River tint` in `environment.tsx`
- `src/game/scenes/ScreenEffects.tsx` (effects, `useShadowMapSize`), `fpsFallback.ts` (`shouldFallBack`, `FpsWatcher`), `GroundDetail.tsx` (`scatter`); `graphics` and `graphicsChosen` in `game/settings/settings.ts`
- Design and plan: `docs/superpowers/specs/2026-11-30-graphics-upgrade-design.md`, `docs/superpowers/plans/2026-11-30-graphics-upgrade.md`

### Next steps
0. **Measure frame rate on the PC** in Full and Light, in the village and in a battle (pass mark: 60 FPS in Full on a capable laptop), and record it in `PROGRESS.md`.
1. Then Phase 10 (`docs/PHASE_10.md`).

### Watch out
- New scenes: use `GroundPatch tex=...` for ground and floors. Palette kinds (grass, earth, planks, water) ignore `color` unless `tint` is set; TINTED kinds multiply it. Call `surfaceTexture` once per surface (in render or `useMemo`), never per frame.
- Browser tests run in Light by default (`navigator.webdriver`). Screenshots of Full need `paladin.settings` set to `{"graphics":"full","graphicsChosen":true}`.

## Previous session — 2026-10-28 (Claude Code, cloud session): Milestone 3.5, Chapter 3 complete
**Result:** Milestone 3.5 (The Crown Remembers) is built: the ruling, Harrow's order, the final Crowned Sentinel battle (armour → heavy blows only River Ward blocks → it kneels), the Charter registered, Harrow dismissed, Elias Vale's name restored, the Sungai Awan epilogue (pull up the last survey peg) and a real **Chapter 3 Complete** card. **Chapter 3 and the first story are complete.** Status: **live** as `df5f134` (the live site serves the new build), but **not yet browser-tested live**: the cloud environment's network policy started refusing the Netlify host right after the deploy. **First thing on the PC:** run `E2E_BASE_URL=https://legacyofwhiterajah.netlify.app npx playwright test` and record the result in the docs.

### Key files
- 3.5 story: `src/chapters/chapter3/audienceData.ts` (`c3_ruling`, `c3_sentinel_final_again`, `c3_sentinel_kneels`; `hallSentinelAt(flags)`; the petitioner's place resumes every 3.5 step), `AudienceHall.tsx` (the Sentinel beside the throne → on the floor → kneeling), `src/chapters/chapter3/{epilogueData.ts,VillageEpilogue.tsx}` (scene `village_epilogue`)
- Battle: `crowned_sentinel_final` in `src/data/encounters.ts` (new optional `kneels` on `EncounterDef`), `getCrownedSentinelTexture(sealed, kneeling)` in `game/combat/crownedSentinelSprite.ts`, `ENEMY_SPRITES.crowned` in `BattleArena.tsx` (unsealed once an armoured Sentinel's armour is off; kneels at the end instead of fading)
- Chapter end: `isAtChapterEnd` in `game/quests/quests.ts` now uses `c3_pegs_pulled`; the Chapter 3 card in `game/ui/ChapterComplete.tsx`
- Engine: `moveWithCollision` in `game/core/collision.ts` stops flush against obstacles at any frame rate; `window.__PALADIN__` (`game/core/playerTracker.ts`) in every build
- Tests: `tests/unit/crownedSentinel.test.ts`; `tests/e2e/chapter3.spec.ts` now plays to the Chapter 3 Complete card; `tests/e2e/helpers.ts` `walk()` walks by distance inside the page

### Tests run
`npm test` 296/296 · `npx tsc -b` OK · browser tests (Chromium in the cloud container, `PW_EXECUTABLE=/opt/pw-browsers/chromium`): every test passed on the final code: Chapter 3 (to the Chapter 3 Complete card, 6.0 min), mobile (25 s) and both smoke tests in one full run, and the full story (Chapters 0–2, 12.5 min) in a run of its own after its last route fix · live: deployed as `df5f134`; live browser suite **not run** (host blocked from the cloud environment)

### Next steps
**Proposed next phase:** `docs/PHASE_10.md` (The First Story, Finished Properly: verify, play-test, phones, outside read, credits, all before a Chapter 4 design). Its decisions need the owner's agreement first. Items 0–2 below are its first steps.
0. **Run the browser suite against the live site** from the PC: `E2E_BASE_URL=https://legacyofwhiterajah.netlify.app npx playwright test` (5 tests), then note the result in `PROGRESS.md` and here.
1. A human play-through of Chapters 2–3 for pacing and difficulty (especially the final battle: 12/36 HP left with the intended play), and a real phone.
2. Someone from the region could read Chapter 3's characters and dialogue (see the sensitivity notes in `CHAPTER_3.md`).
3. A possible Chapter 4 would start from the open hooks in `CHAPTER_3.md` (the other erased families; who built the Crowned Sentinel; Harrow's half of the archive). Design first, as before.

### Watch out
- The browser tests now walk by distance using `window.__PALADIN__`; they no longer depend on the machine's speed, but a slow machine still moves Adrian about one frame's worth (0.2 units at 15 fps) per step, so give new routes at least 0.3 units of clearance and prefer walking until blocked by a wall.
- On a cloud machine, run the browser tests with `PW_EXECUTABLE=/opt/pw-browsers/chromium` (its Chromium doesn't match the project's Playwright version); on the owner's PC the default Edge channel still works. The full story takes about 12 min there (5 min on a fast PC).

## Previous session — 2026-10-28 (Claude Code): phones and tablets
**Result:** the game as it stands (Chapters 0–3.4) is playable on touch screens: a joystick, an action button and a ☰ Menu button while exploring (they send the keyboard's own key events, so no game logic changed), tap-to-continue dialogue, a tappable interaction prompt, sizing to the phone's visible height, a "turn your phone sideways" notice for phones held upright, and a Full Screen option on Android. **Live** as `f8ab31c`; all 5 browser tests (including the mobile one) pass against the live site. Tested only with Edge's phone emulation, not yet on a physical phone. **Next:** Milestone 3.5 (below). Key files: `src/game/input/touch.ts` (`pressKey`/`releaseKey`/`tapKey`, `useTouchDevice`, `joystickKey`), `src/game/ui/{TouchControls,RotateNotice}.tsx`, `public/manifest.webmanifest`, the touch section in `src/styles/global.css`; tests `tests/unit/touch.test.ts`, `tests/e2e/mobile.spec.ts`. **New scenes and UI should keep working by tap:** anything clickable inside the HUD needs `pointer-events: auto`, and new keyboard-only actions need a touch equivalent.

## Previous session — 2026-10-27 (Claude Code): Chapter 2 finished; Chapter 3 designed; Milestones 3.1–3.4
**Result:** Chapter 2 is complete and live (2.5 as `91e592a`). `docs/CHAPTER_3.md` ("The Crown's Word") was drafted and **agreed with all its default decisions**. Milestone 3.1 (The Long Way Down) is built: the Chapter 2 card continues into Chapter 3, the night express boat down the Rajang, Pell aboard, Adrian in the news as a wanted man, Daniel's call about the Petition Hour, Kuching before dawn → "To Be Continued". 3.1 is **live** as `04646ca`. Milestone 3.2 (A Wanted Man) adds **dialogue choices** (new system 1), the waterfront before dawn, Kak Jamilah's room, the Archivist's note, Pell's choice to sponsor the petition and Daniel's plan → "To Be Continued". 3.2 is **live** as `b4387c1`. Milestone 3.3 (The Palace Gate) adds **yield** (new system 2), the Palace forecourt, the Clerk of Petitions, Sergeant Osman, the petitioners, and the first Crowned Sentinel fight, which ends when it withdraws → "To Be Continued". 3.3 is **live** as `35bb970`. Milestone 3.4 (The Petition Hour) adds the audience hall, the Rajah, and **the hearing**: Harrow's four claims answered by presenting evidence, Mara's speech, Pell's testimony (worded by his 3.2 reply) → the Rajah rises to rule → "To Be Continued". 3.4 is **live** as `03e2eac`; all 4 browser tests pass against the live site (the full-story test needed one rerun after a timing flake at the dusk jetty; the test now pauses there before walking).

### Key files
- 2.5: `src/chapters/chapter2/{JettyDusk.tsx,jettyData.ts}`; boss armour in `game/combat/battle.ts` (`armored`, `armor` on `EncounterDef`; pass the encounter as `playerAction`'s 4th argument); `game/combat/ironWardenSprite.ts`; `lighting="dusk"` on `VillageSquare`
- 3.1: `src/chapters/chapter3/{content.ts,BoatNight.tsx,boatNightData.ts}`; `BoatScene` (layout + `time="night"`) exported from `src/chapters/chapter2/Boat.tsx`; `CHAPTER3_MAX_HP` in `data/encounters.ts`; Chapter 3 in `chapters/loader.ts`, `quests.ts`, `gameStore.ts` (`CHAPTER_STARTS[3]`), `save.ts`, `ChapterComplete.tsx`, `TitleScreen.tsx`; a `boat_night` ambience in `game/audio/audio.ts`
- 3.2: dialogue choices in `game/dialogue/types.ts` (`DialogueChoice`), `game/dialogue/rules.ts` (`availableChoices`), `game/core/gameStore.ts` (`choicesOnScreen`, `moveChoice`, `chooseOption`; `pressAction` routes ↑/↓/W/S and E/Enter while replies are on screen) and `game/ui/DialogueBox.tsx` (+ `.dialogue-choices` CSS); `src/chapters/chapter3/{kuchingData.ts,WaterfrontNight.tsx,JamilahRoom.tsx}`; `WaterfrontScene` exported from `src/chapters/chapter1/Waterfront.tsx`
- 3.3: `yieldAt` on `EncounterDef` and `yielded` events in `game/combat/battle.ts`; `crowned_sentinel_gate` in `data/encounters.ts`; `game/combat/crownedSentinelSprite.ts` (`getCrownedSentinelTexture(sealed)`: `false` shows the Paladin sign, for 3.5); a `palace` arena in `BattleArena.tsx`; new characters `clerk`, `sergeant`, `fisher`, `teacher` in `data/characters.ts`; `src/chapters/chapter3/{palaceData.ts,PalaceGate.tsx}`
- 3.4: `src/chapters/chapter3/{audienceData.ts,AudienceHall.tsx}` (`EVIDENCE`, `evidenceChoices(claim, answers)`; the petitioner's place resumes a half-finished hearing); the `rajah` character; an optional `verb` on `Interactable` (`game/interaction/interaction.ts`); the palace gate's `palace-enter` once `c3_gate_open`
- Tests: `tests/unit/{ironWarden,chapter3,palaceGate,hearing}.test.ts`; `tests/e2e/full-story.spec.ts` (Chapters 0–2) and **`tests/e2e/chapter3.spec.ts`** (starts from a saved game on the Chapter 2 Complete card)

### Tests run
`npm test` 276/276 · `npm run e2e` 5/5 (production build, Edge; full story 4.8 min, Chapter 3 test 1.4 min, mobile test 9 s on an emulated 844×390 touch screen) · `npx tsc -b` OK.

### Next steps
1. **Milestone 3.5 — The Crown Remembers** (see `docs/CHAPTER_3.md`), the end of Chapter 3 and of the first story: in the audience hall, the Rajah rules for the Charter; Harrow orders the Crowned Sentinel to "secure the Crown's documents" (the Charter) in a hall full of people. **Final battle** (`crowned_sentinel_final`, arena `palace`): three phases from existing pieces: **armour** (2.5: Radiant Strike breaks it; show the sprite unsealed, `getCrownedSentinelTexture(false)`, once the armour is off) → heavy blows where River Ward matters → **yield** (3.3) when the old Paladin sign shows and the medallion answers: it kneels. Harder than the Iron Warden but never needing perfect play; tune with strategy tests at 36 HP. Then the Rajah registers the Charter, dismisses Harrow from office (no fight with Harrow), and restores Elias Vale's name ("The Crown remembers its heroes"). Epilogue at Sungai Awan (the Chapter 2 village by day): the survey pegs come out. → **Chapter 3 Complete**, a real card (`hasChapterAfter(3)` stays false; Chapter 3 closes the first story, with the open hooks in the design doc). Move the chapter end from `c3_hearing_won`. A `c3_hearing_won` save should carry on (e.g. from the petitioner's place or an arrival rule).
2. Later Chapter 3 milestones should get their own browser tests that start from saved games, like `chapter3.spec.ts`.
3. A human play-through of Chapters 2–3 for pacing and difficulty.

### Watch out
- Pushing to `master` deploys to the public site. The owner wants every finished milestone committed, pushed and checked live without asking.
- Source files use Windows line endings (CRLF). For scripted multi-line edits, write a Node script to a file (long inline heredocs have broken the shell here) and normalise line endings in it.
- The "every interactable can be reached on foot" unit test tries four straight approaches and fails if a start point even touches a collider; place NPCs with a clear lane on at least one side.
- The Vite dev watcher can miss fast scripted multi-writes; restart `npm run dev` if the browser disagrees with the tests.
- The desktop app's browser pane throttles hidden pages. Prefer Playwright (`npx playwright test`) for real-time checks.
- Windows file names are case-insensitive: don't create `foo.ts` next to `Foo.tsx` in the same folder.
- e2e routes: wait out the fade-in after entering a scene without an arrival speech before walking, and walk around NPCs, stones and lamp posts (they are solid).
- No Python on this machine; use Node for scripts.
