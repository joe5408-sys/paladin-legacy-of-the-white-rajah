# Roadmap

Goal: a complete, playable 5–10 minute prologue ("Chapter 0: The Forgotten Heir"). No Chapter 1 work until Phase 6 is done.

| Phase | Scope | Acceptance | Status |
|---|---|---|---|
| 0 — Foundation | Vite/React/TS/R3F project, scripts, docs, build | App launches, build succeeds, no critical startup errors | ✅ Done |
| 1 — HD-2D Exploration | 3D test environment, 2D player sprite, fixed camera, movement, collision | Walk through a 3D environment; facing, camera follow and collision work | ✅ Done (village square) |
| 2 — NPC & Dialogue | One NPC, interaction prompt, dialogue box, story state | Approach NPC and complete a conversation | ✅ Done (Uncle Lim) |
| 3 — Story Objectives | Family home interior, heirloom, quest state machine, scene transitions | Discovery sequence can be completed | ✅ Done (plus a minimal chamber room) |
| 4 — Turn-Based Battle | Battle scene, Attack/Skill/Defend, HP, Guardian, win/lose, retry | Win or lose; retry works; victory advances story | ✅ Done |
| 5 — Complete Prologue | Connect scenes, revelation, Daniel Rengas, completion screen, pacing | Full prologue playable in ~5–10 min | ✅ Done (est. 4–6½ min; confirm with a human play-through) |
| 6 — Save & Deployment | localStorage save/load, pause menu, basic audio, polish, regression tests, Netlify | Deployed game runs; save/load works; no critical progression bugs | ✅ Done. Live at https://legacyofwhiterajah.netlify.app, verified end to end |

| 7 — Chapter 1: The Capital's Shadow | Lazy-loaded chapter system; Kuching milestones 1.1–1.4 (see `CHAPTER_1.md`) | Each milestone playable, tested (unit + Playwright) and deployed | ✅ Done (1.1–1.4), live |
| 8 — Chapter 2: The River Remembers (working title) | Five milestones 2.1–2.5, drafted in `CHAPTER_2.md` | Design doc agreed before any code; then each milestone playable, tested and deployed | ✅ Done (2.1–2.5), live |
| 9 — Chapter 3: The Crown's Word (working title) | Five milestones 3.1–3.5, drafted in `CHAPTER_3.md` | Design doc agreed before any code; then each milestone playable, tested and deployed | ✅ Done (3.1–3.5), live (3.5 not yet browser-tested against the live site). The first story is complete |
| 9b — Graphics upgrade | Pixel-art textures drawn in code for every surface, a lighting pass, and optional HD-2D screen effects behind a Graphics: Full / Light setting (`docs/superpowers/specs/2026-11-30-graphics-upgrade-design.md`) | Every scene textured and relit; tests pass; screenshots of every scene reviewed; deployed | ✅ Done (live; full-story browser test to re-run on the PC) |
| 10 — The First Story, Finished Properly | Verification debt, play-test kit, human play-tests and fixes, real phones and a Light graphics setting, an outside read, credits (`PHASE_10.md`) | Live suite passing and tests gating deploys; measured play times; fixes for problems found by 2+ testers; phone frame rates recorded; reader's notes acted on | 🔨 Agreed 2026-11-30; 10.1 nearly done (tests gate deploys; GitHub check added; PC test run pending); 10.2 play-test kit built (owner's Chapter 0 run pending); 10.3 tooling ready, play-tests waiting on testers; 10.4 frame-rate recording built, phone measurements waiting; 10.5 credits live and reader pack ready, outside reader to be arranged |
| 11 — Improvement projects | Owner's request: closer to the old Final Fantasy games, Adrian alone. 11.1 movement and feel; 11.2 deeper battles (groups, timed turns, levels, items, field enemies); 11.3 character art; 11.4 story and world; 11.5 music and sound | Each project designed and agreed first, then built, tested and deployed | 🔨 11.1 ✅ live (2026-12-05); 11.2 stage 1 (engine, time bars) ✅ live (2026-12-05), stage 2 (levels, items, saves) built and in checks, stage 3 (field enemies) next. Phase 10 play-tests wait for 11.2 |

See `MASTER_PROMPT.md` §19 for the detailed pass/fail acceptance tests.
