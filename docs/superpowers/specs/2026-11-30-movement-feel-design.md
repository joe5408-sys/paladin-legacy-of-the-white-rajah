# Movement and feel — design (approved 2026-11-30)

First of five improvement projects agreed with the owner, in this order: movement and feel → deeper battles (Adrian stays a lone fighter) → character art → story and world → music and sound. Phase 10 play-tests wait until after the battle project.

## Why
The owner finds movement stiff and the game plain. In the code today Adrian moves in four directions only, starts and stops instantly at one speed, and walks with two step poses plus the standing pose (16×24 px).

## Goals
1. **Eight-way movement.** Diagonals at the same speed as straight lines (vector normalised). Opposite keys cancel. On a diagonal he faces sideways (east/west); proper diagonal art belongs to the character-art project.
2. **Smooth start and stop.** Velocity eases toward the target: about 0.1 s to full speed, slightly quicker to stop.
3. **Run.** Hold Shift: about 1.7× walking speed. Touch: the joystick is analog. A small push walks slowly, a normal push walks at full speed (so the existing phone test's push still means "walk"), and nearly full tilt runs.
4. **Better walk.** Four distinct walking poses (two contacts, two passing poses with one leg lifted) instead of two plus the standing pose. Contact poses sit 1 px low and passing poses high, so the body bobs. Arms swing. The animation speed follows actual speed, so running animates faster. All characters share the generator, so NPC walks improve too.
5. **Run details.** Small dust puffs at the feet while running, and a quiet synthesized footstep on each contact pose while moving.
6. **Camera lead.** The camera looks slightly ahead in the direction of travel (derived from the target's own movement, so every scene gets it with no changes).

## Non-goals
Jumping, climbing, interacting while moving, new scenes, new diagonal sprite rows.

## Anti-goals
Floaty or slippery movement (long easing); anything that changes story flow, collisions or scene layouts; breaking the browser tests' ability to walk to exact spots.

## Constraints
- Collision already resolves x and z separately, so diagonals slide along walls without changes.
- Keyboard browser tests walk by measured distance, so they shouldn't be affected. The phone test times its joystick pushes, so it may need adjusting for the easing.
- Battle sprites reuse `drawCharacterFrame` columns 0–3; new walk poses take new columns so battle poses are unchanged.

## Approaches considered
- **A. Tune the existing system (chosen).** Add velocity, an input vector, analog touch and new frames to the current Player, input and sprite code. Smallest change; every scene benefits at once.
- **B. Physics-style character controller.** Not worth it: collisions already work, and it would add a dependency and new tuning.
- **C. Grid-based movement like older 2D RPGs.** Authentic to the genre, but it's the opposite of the "less stiff" goal and would break every scene's layout.

## Left to the builder
Exact easing rates, run speed, dust sprite look and footstep sound, within the goals above.
