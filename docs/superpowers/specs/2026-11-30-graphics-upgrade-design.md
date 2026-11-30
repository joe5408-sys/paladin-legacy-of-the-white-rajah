# Graphics upgrade: textured ground and better light (design)

> Status: **approved by the owner 2026-11-30**, with two answers: the graphics work comes **before Phase 10** (whose 10.4 Graphics setting this replaces), and it **deploys when the tests pass**, without waiting for a frame-rate check on the owner's PC (the automatic fallback protects slow machines; the owner measures afterwards).
> Decided with the owner: approach A (textures drawn in code) then B (screen effects); **pixel-art texture style, toned down**. Spike screenshots compared pixel and painted styles on the village; the spike code is not kept.

## Intent
The owner wants the game to look good enough that people will try it, as an indie game that could earn some side income: not AAA, but past "placeholder". The two complaints are **flat ground** (large single-colour surfaces) and **dull lighting** (flat, muddy at dusk and night, lamps and windows that don't glow). The pixel-art characters already read well and are not part of this work.

## Goals
1. Every walkable surface in every scene has a pixel-art texture: grass, laterite earth, plank floors and boardwalks, stone and tile floors, and water. Roofs get a corrugated-iron texture.
2. Lighting per scene is tuned for warmth, contrast and mood, and light sources (windows, lamps, braziers, the Paladin sign, Radiant Strike) visibly glow.
3. Water reads as water: brown upriver (the Rajang), darker and reflective in Kuching, with gentle movement.
4. Optional HD-2D screen effects: tilt-shift depth of field (blurred top and bottom), bloom, vignette and a light colour grade, behind a **Graphics: Full / Light** setting.
5. Phones stay playable: Light is the default on touch devices; Full is the default elsewhere.

## Non-goals
- New character sprites or animations.
- New scenes, story, or gameplay.
- Real-time reflections, volumetric light, or new 3D models beyond small ground details.
- Changing the camera.

## Anti-goals (a failure even if it technically works)
- Ground textures so busy that characters, interaction points or paths become hard to see. Readability beats detail.
- Any asset that isn't drawn in code or properly licensed. The reference photos (some NC/ND licensed) are for looking only: nothing is traced or copied.
- Depicting real buildings. The Kuching photos informed light and colour only.
- Full graphics making the game unplayable on a mid-range laptop, or Light graphics making it unplayable on a phone.
- Breaking saves, tests or the e2e suite.

## Constraints
- **Art direction (`MASTER_PROMPT.md` §3, §16, §17):** real 3D environment, pixel sprites, low-poly geometry, "no heavy post-processing", 60 FPS on capable laptops, degrade gracefully.
- **Assets:** all drawn in code at runtime (as the sprites are), recorded in `ASSET_REGISTER.md`. No image files.
- **Engine:** Vite + React 19 + react-three-fiber 9 + three 0.186. One new dependency is allowed for B: `@react-three/postprocessing` (3.2.x, peer-compatible) and its `postprocessing` peer.
- **Performance:** this cloud machine runs software graphics at about 10 to 17 FPS, so it can't judge real performance. Measure on the owner's PC; phones are Phase 10.4.

## Approaches considered
| Approach | Trade-off | Decision |
|---|---|---|
| A. Textures drawn in code (pixel style) | Big gain, no files, cheap at runtime, matches the sprites | **Chosen, first** |
| A'. Textures drawn in code (painted style) | Richer, closer to big HD-2D games, but softer than the sprites and heavier on memory | Rejected after the spike comparison |
| B. Screen effects (tilt-shift, bloom, vignette, grade) | The signature HD-2D feel; costs frame rate and adds a dependency | **Chosen, second**, behind a setting |
| C. AI-generated textures and backdrops | Fast, but breaks the original-assets rule and may clash with the sprites | Rejected |

## Look
**Palette** (from the reference round; eyeballed, to be tuned on screen):

| Surface | Base | Range |
|---|---|---|
| Tropical grass | `#6aa843` | `#4f8a35` to `#89be52`, rare yellow-green and bare-earth specks |
| Laterite earth (paths, banks) | `#a85a34` | `#9b5230` to `#c2724a` (toned down from the spike's redder look) |
| Weathered planks | `#7a5c46` | `#6b4f3c` to `#957660`, dark gaps `#3e2e22` |
| Rajang water (upriver) | `#8c6a45` | `#7f6040` to `#a3825a`, pale ripple lines |
| Kuching river (city, night) | darker blue-brown | reflective, takes the sky colour at dusk |
| Corrugated roof | the building's own roof colour | ridges, rust streaks, grey patches (a near-white pattern multiplied by the roof colour) |

**Texture rules** (the "toned down" decision, made concrete):
- 16 texture pixels per world unit, nearest-neighbour filtering, the same density as the sprites.
- At most 4 or 5 colours per surface, with low contrast between neighbours (roughly a 10 to 15% lightness step). Base colour covers most of the tile; specks and features are sparse.
- Seamless tiles (2 or 4 world units), drawn deterministically from a seeded random generator, so every load looks identical (and screenshots are comparable).
- **Two kinds of texture** (my call, resolving palette versus tint): **outdoor ground** (grass, laterite earth, planks, Rajang water) is drawn in the palette colours above, with the material colour white; these colours replace the current flat ones, as in the spike the owner chose. **Everything else** (roofs, interior floors, palace stone, carpet, Kuching's night river) is a near-white detail pattern multiplied by the surface's current colour, so each building and room keeps its identity. Dusk and night moods come from the lighting, not from re-colouring textures.

**Kinds of texture:** grass, earth, planks, water, roof, and for interiors and the palace: stone flags, floor tiles, carpet weave, wooden floorboards. Scenes that already draw tiles or planks as many separate meshes (the audience hall floor, the boardwalk) may swap those for a single textured surface where that is simpler.

**Ground detail (small, optional per scene):** scattered low grass tufts and a few flowers or pebbles as tiny pixel sprites on outdoor ground, kept out of paths and interaction areas, to break the flat plane. One draw call per scene (instanced). Drop it if it hurts readability or speed.

**Lighting pass per scene:** a warmer, slightly stronger sun with a cooler sky fill (more contrast between lit and shaded faces); window glass, lamps and braziers emissive enough to glow under bloom; night scenes darker overall but with pools of warm light; dusk with a pink-orange sky, purple shadow fill and lit windows. Water gets gentle texture scrolling and a sheen.

**Screen effects (Graphics: Full):** tilt-shift blur on the top and bottom of the screen with the player's band sharp; bloom only on bright emissive sources (threshold high enough that ground and sprites don't bloom); a light vignette; a mild warm colour grade. Battles use the same effects. UI is HTML over the canvas, so it is never blurred.

**Graphics setting** (this replaces the setting proposed in `PHASE_10.md` 10.4): in the existing Settings panel, beside text speed. **Light** = textures and lighting (the work in A), no effect pass, shadow maps at half size, pixel ratio capped at 1. **Full** = everything. The default is Light on touch devices and Full otherwise. **Fallback** (my call): if Full averages under 30 FPS over the first 5 seconds of play, the game switches to Light once and says so in a small notice; the player can switch back. The choice is saved with the other settings. Ground detail is dropped in Light. The browser tests run in Light (stable and fast on slow machines).

## Delivery order
1. **Showcase:** the texture module, plus the village by day and at dusk, and one battle arena, in both Light and Full. Show the owner screenshots and get a go-ahead before the rollout. (This is the one point where the owner reviews mid-work.)
2. **Rollout:** textures and lighting across every remaining scene, one chapter at a time.
3. **Screen effects and the Graphics setting** across all scenes.
4. **Wrap-up:** asset register, docs, all tests, screenshots of every scene, deploy, and the live check.

## Testing
- Unit tests: texture generation is deterministic and tiles seamlessly (the left and right edges continue each other), and the Graphics setting is saved, loaded and validated like text speed.
- Existing unit and browser tests must keep passing. The e2e helpers don't depend on visuals.
- Visual checks: before and after screenshots of every scene (desktop, Full and Light; plus the mobile viewport), reviewed by eye.
- Performance: the pass mark is MASTER_PROMPT's 60 FPS in Full on a capable laptop, in the village and in a battle. If Full misses it, cut in this order: ground detail, tilt-shift blur, pixel ratio. The automatic fallback protects slower machines either way. The cloud machine's numbers are not meaningful (software graphics).

## Left to the builder
- Exact palettes and speck densities within the rules above, tuned on screen.
- Tile sizes per surface, and which meshes to merge into textured surfaces.
- Tilt-shift band width and blur strength, bloom threshold and strength, vignette amount.
- Whether ground detail is worth keeping in each outdoor scene.
- File layout (for example a `textures.ts` beside `environment.tsx`).
