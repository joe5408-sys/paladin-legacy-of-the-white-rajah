# Asset Register

Every asset in the game must be original, properly licensed, or explicitly authorised by the project owner. Record each one here.

| Asset | Type | Source | Author | License | Notes |
|---|---|---|---|---|---|
| Adrian Vale placeholder sprite sheet | Pixel art (generated at runtime) | `src/game/player/pixelSprite.ts` | Original, project code | Project-owned | 16×24 frames, 4×4 sheet |
| Uncle Lim placeholder sprite sheet | Pixel art (generated at runtime) | `pixelSprite.ts` + palette in `src/data/characters.ts` | Original, project code | Project-owned | Same frame layout as hero |
| Aunt Mara placeholder sprite sheet | Pixel art (generated at runtime) | `pixelSprite.ts` + `characters.ts` | Original, project code | Project-owned | Bun and long-skirt features |
| Paladin sign (sword over river) | Pixel-art symbol (generated at runtime) | `src/game/scenes/insignia.ts` | Original design | Project-owned | Fictional order; deliberately not based on any real religious or royal emblem |
| Family portrait | Pixel art (generated at runtime) | `FamilyHome.tsx` | Original, project code | Project-owned | |
| Home interior and chamber geometry | Procedural low-poly | `FamilyHome.tsx`, `AncientChamber.tsx` | Original, project code | Project-owned | |
| Adrian battle poses with blade of light | Pixel art (generated at runtime, 40×32 ×4) | `src/game/combat/heroBattleSprite.ts` | Original, project code | Project-owned | Ready / wind-up / strike |
| Covenant Guardian battle sprite | Pixel art (generated at runtime, 32×40) | `src/game/combat/guardianSprite.ts` | Original design | Project-owned | |
| Daniel Rengas placeholder sprite sheet | Pixel art (generated at runtime) | `pixelSprite.ts` + `characters.ts` | Original, project code | Project-owned | |
| Chamber inscription script | Abstract pixel glyphs (generated at runtime) | `AncientChamber.tsx` | Original | Project-owned | Not a real writing system |
| All music, ambience and sound effects | Synthesized at runtime (Web Audio oscillators and noise) | `src/game/audio/audio.ts` | Original, project code | Project-owned | No audio files are bundled |
| Favicon | SVG | `public/favicon.svg` | Original | Project-owned | Simplified Paladin sign |
| Title screen backdrop | CSS gradients | `src/styles/global.css` | Original | Project-owned | |
| Kak Jamilah placeholder sprite sheet | Pixel art (generated at runtime) | `pixelSprite.ts` + `characters.ts` | Original, project code | Project-owned | Headscarf and long skirt via palette and features |
| Kuching waterfront (shophouses, Archives, Palace, fort, stall, bandstand, pier, boat) | Procedural low-poly | `src/chapters/chapter1/Waterfront.tsx` | Original, project code | Project-owned | Fictional, alternate-history versions of recognisable waterfront features |
| The Archivist placeholder sprite sheet | Pixel art (generated at runtime) | `pixelSprite.ts` + `characters.ts` | Original, project code | Project-owned | Glasses, bun, long skirt |
| Kak Siti and Julian Pell placeholder sprite sheets | Pixel art (generated at runtime) | `pixelSprite.ts` + `characters.ts` | Original, project code | Project-owned | Chapter 2 |
| Chapter 2 village props (notice board, survey pegs, survey boat, longboat, map on the table) | Procedural low-poly | `src/chapters/chapter2/{VillageC2,HomeC2}.tsx` | Original, project code | Project-owned | |
| Captain Ah Hock, student and auntie placeholder sprite sheets | Pixel art (generated at runtime) | `pixelSprite.ts` + `characters.ts` | Original, project code | Project-owned | Chapter 2 |
| Express boat, river and drifting riverbank (jungle, longhouse silhouettes) | Procedural low-poly | `src/chapters/chapter2/Boat.tsx` | Original, project code | Project-owned | |
| Lord Chamberlain Harrow and Royal Security officer placeholder sprite sheets | Pixel art (generated at runtime) | `pixelSprite.ts` + `characters.ts` | Original, project code | Project-owned | |
| Sealed records interior (tin box shelves, reading table, VALE box, flood door) | Procedural low-poly | `src/chapters/chapter1/Records.tsx` | Original, project code | Project-owned | |
| Hollow Sentinel sprite | Pixel art (generated at runtime) | `src/game/combat/sentinelSprite.ts` | Original, project code | Project-owned | Brass-and-ironwood palace construct, original design |
| Vault interior (cabinets, oil lamps, inner gate, Sentinel wreckage) | Procedural low-poly | `src/chapters/chapter1/Vault.tsx` | Original, project code | Project-owned | |
| Royal Archives interior (bookcases, desk, iron door, light shafts) | Procedural low-poly | `src/chapters/chapter1/Archives.tsx` | Original, project code | Project-owned | |
| Dialogue text | Writing | `src/data/dialogue.ts` | Original | Project-owned | |
| Village buildings, props, terrain | Procedural low-poly geometry | `src/game/scenes/environment.tsx` | Original, project code | Project-owned | Three.js primitives only |
| Waystation spirit and Hollow Warden battle sprites | Pixel art (generated at runtime) | `src/game/combat/guardianSprite.ts` (`getSpiritTexture`), `src/game/combat/sentinelSprite.ts` (`getWardenTexture`) | Original, project code | Project-owned | Chapter 2 |
| Iron Warden battle sprite (armoured and exposed) | Pixel art (generated at runtime, 40×52) | `src/game/combat/ironWardenSprite.ts` | Original, project code | Project-owned | Chapter 2 |
| Crowned Sentinel sprite (sealed, Paladin sign, kneeling) | Pixel art (generated at runtime, 36×52) | `src/game/combat/crownedSentinelSprite.ts` | Original design | Project-owned | Chapter 3 |
| Clerk, Sergeant Osman, fisherman, schoolteacher and the Rajah placeholder sprite sheets | Pixel art (generated at runtime) | `pixelSprite.ts` + `characters.ts` | Original, project code | Project-owned | Chapter 3; the Rajah is fictional and unnamed |
| Chapter 2 scenes (express boat, village re-dress, waystation landing and hall, jetty at dusk, barge) | Procedural low-poly | `src/chapters/chapter2/` | Original, project code | Project-owned | |
| Chapter 3 scenes (night boat, night waterfront, Kak Jamilah's room, invented palace forecourt and audience hall, epilogue village) | Procedural low-poly | `src/chapters/chapter3/` | Original, project code | Project-owned | An invented palace; no real building is depicted |
| Pixel-art surface textures (grass, laterite earth, planks, river water, corrugated roof, stone, tiles, floorboards, carpet) | Pixel art (generated at runtime, 16 texels per world unit) | `src/game/scenes/textures.ts` | Original, project code | Project-owned | Graphics upgrade 2026-11-30. Colours chosen by eye after looking at openly licensed photos of Sarawak rivers and villages (Openverse / Wikimedia Commons); nothing was traced, copied or bundled |
| Grass tufts and small flowers | Pixel art (generated at runtime, 8×6) | `src/game/scenes/GroundDetail.tsx` | Original, project code | Project-owned | Graphics: Full only |
| Screen effects (tilt-shift, bloom, vignette, colour grade) | Shader effects from a library | `src/game/scenes/ScreenEffects.tsx` using `@react-three/postprocessing` / `postprocessing` | Library code (MIT / Zlib) | — | Graphics: Full only |
| UI font | System monospace (`Courier New` / `ui-monospace`) | User's OS | — | System font, not bundled | Replace with a licensed pixel font later |

**Third-party code libraries** (MIT unless noted): react, react-dom, three, @react-three/fiber, @react-three/drei, @react-three/postprocessing, postprocessing (Zlib), zustand, vite, vitest, typescript.

No third-party art, audio or fonts are bundled.
