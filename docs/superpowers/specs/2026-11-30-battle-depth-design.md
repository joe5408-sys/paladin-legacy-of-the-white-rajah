# Deeper battles — design (2026-11-30)

Second of five improvement projects (movement → **battles** → character art → story and world → music and sound). Phase 10 play-tests wait until this project ships.

## Why
The owner finds the game too simple and wants battles that feel like the old Final Fantasy games, with Adrian **fighting alone**. Today the whole first story has 7 battles, all one-on-one boss fights built into the story. Adrian grows only at story points (River Ward in Chapter 2, more HP in Chapter 3). With so few fights, levels and items would have nothing to grow from.

## Owner's decisions
1. **Adrian fights alone.** No party members.
2. **Extra fights come from visible enemies in the dangerous places** (option B). Hollow constructs and restless spirits wander the ancient chamber, the vault and the waystation. The player sees them and can avoid them; touching one starts a fight. Towns, streets, homes and the palace stay free of enemies.
3. **Timed turns (active time).** Each combatant has a bar that fills; they act when it is full. **"Wait" is on by default:** time pauses while Adrian's command menu is open. A Settings option ("Battle time: Wait / Active") lets time keep running.
4. **Health carries over between fights** (as in old Final Fantasy). Each dangerous place has a **rest point** (a glowing Paladin shrine) that restores health, and **Adrian is fully healed before every boss** (a short story beat), so bosses stay balanced. Radiant Strike and River Ward uses still refill at the start of every fight.

## Goals
1. **Battle engine.** Groups of 1–3 enemies, each with its own HP, bar and special rules (armour, heavy blows, yielding). Attack and Radiant Strike pick a target. All 7 story battles move onto this engine.
2. **Growth.** Wins give experience points (XP). Levels raise HP and attack. At a set level Adrian learns a new art: **Sweeping Light**. It hits every enemy for less damage, uses Radiant Strike's uses (so a Tonic refills it too), and **does not break armour**: only a focused Radiant Strike does.
3. **Items.** Two kinds to begin with: **Remedy** (restores HP) and **Tonic** (restores one Radiant Strike use). Using one in battle takes Adrian's turn. Items can be used in boss fights. Enemies sometimes drop them, and each boss victory gives one. Carry up to 9 of each.
4. **Field enemies.** Three new kinds, drawn in code like the others:
   - **Hollow Shard**: weak, common.
   - **Restless Wisp**: fast, low HP.
   - **Stone Sentry**: armoured; Radiant Strike breaks the armour, as with the Iron Warden.
   
   Placed in the vault (Ch 1) and the waystation landing and hall (Ch 2), 2–4 per scene, and **only where Adrian already has his blade and the story allows**. The chamber (Ch 0) has none: Adrian first gains his blade in the Guardian fight there, which also teaches the controls. On the waystation landing, enemies appear only once the Spirit's lesson (River Ward) is over. They wander slowly and move toward Adrian when he is close, at walking speed, so running escapes them. Beaten ones stay gone until Adrian leaves the scene. A field fight ends with Adrian back where he was standing.
5. **Fairness floor.** Each chapter sets a minimum level. On reaching a chapter, Adrian is raised to at least that level, with stats that **reproduce today's story stats exactly**:
   - Chapters 0–2: level 1, 30 HP, attack 6.
   - Chapter 3: level 3, 36 HP, attack 6.
   
   A player who avoids every enemy therefore meets every boss exactly as balanced today (full health, no items needed). Extra levels and items only add margin. The boss tests assume **floor level and no items**.
6. **Health, rest and defeat.**
   - Current HP is kept between fights, in the game state and in the save.
   - Rest shrines (one per dangerous place) restore full HP when used, and are placed away from enemies.
   - A full heal happens automatically just before every story boss.
   - Remedies can be used from the Status screen outside battle.
   - **Losing a field fight:** the fight is retried, and items used in the lost attempt are given back.
   - **Run:** field fights have a Run command that returns Adrian to the field with the HP he had (Adrian gets a moment of grace before enemies can touch him again). Boss fights have no Run.
   - XP and drops are awarded only on victory.
   - Boss retries also give back items used in the lost attempt.
7. **Screens.**
   - The battle HUD shows the enemy group with HP bars, Adrian's time bar, target selection (←/→ or a tap on the enemy) and an Items submenu.
   - The victory panel shows XP gained, level-ups and items found.
   - The pause menu gains **Status**: level, XP to the next level, HP, attack, arts and items.
8. **Saves.**
   - Save format version 2 adds level, XP, current HP and items.
   - Version 1 saves load and are upgraded: level becomes the chapter's floor, full HP, with no XP and no items. **An existing save must never be lost or rejected because of this change.**

## Non-goals
Shops, money, equipment, more party members, random (unseen) encounters, new scenes, status effects (poison and so on), and a "game over" screen. Today's "retry this battle" stays.

## Anti-goals
- Grinding being necessary to finish the story.
- Fights so frequent that a dungeon becomes a chore. Every field enemy can be walked around.
- Changing any story event, dialogue or boss outcome.
- Breaking existing saves.

## Constraints
- The rules stay pure functions (`src/game/combat/battle.ts` style), so they can be tested without a browser.
- **Wait mode with equal speeds must reproduce today's turn order:** Adrian, the boss, Adrian, the boss. Each boss's speed equals Adrian's, and Adrian wins ties. The existing boss tests (`battle`, `sentinel`, `waystation`, `warden`, `ironWarden`, `crownedSentinel`) are ported to the new interface and must still prove each fight can be won and can be lost at the floor level.
- **Defend** lasts until Adrian's next turn, so it softens every hit before then. **River Ward** blocks the next single hit. Heavy blows count per enemy.
- Randomness (drops) uses a seeded generator passed into the rules, so tests are deterministic.
- Browser tests must still pass. The full-story and Chapter 3 tests fight every boss, and their routes through the chamber, vault and waystation will meet field enemies, so they need a way to avoid or skip them. Use a test-only hook, the way `__PALADIN__` exists today.
- Touch: every new choice (target, item) must work by tapping, and the phone test must still pass.

## Approaches considered (for the engine)
- **A. Extend today's engine to groups plus a time bar (chosen).** Keep `battle.ts`'s pure style and its event and message model, and generalise its state to an enemy list with per-combatant gauges. The boss rules (armour, heavy, yield) move to each enemy as they are. This is the least risk to the 7 tuned fights.
- **B. Rewrite as a real-time simulation.** Every combatant would tick every frame in React. This is closer to a real active-time system, but the rules would live in components and testing would be hard. Rejected.
- **C. Keep strict alternating turns and fake the bars as decoration.** The least work, but it isn't what the owner chose. Rejected.

## Delivery in three shippable stages
1. **Engine and HUD:** groups, time bars, Wait/Active setting, targeting. The 7 bosses run on it with today's balance, and every test passes.
2. **Growth:** XP, levels, the floor, Sweeping Light, items, save version 2 with migration, the Status screen and the victory panel.
3. **Field enemies:** three kinds, sprites, wandering and approach behaviour, placement, drops, tuning, and the test hook for the browser tests.

## Left to the builder
- The XP curve and the level-up stat table, within the fixed floor values and a cap of level 10 for the first story.
- The exact damage and HP of the new enemies.
- Drop rates, the time-bar fill speeds, and the Sweeping Light level and damage.
- The look of the new sprites and HUD, consistent with the existing pixel style.
