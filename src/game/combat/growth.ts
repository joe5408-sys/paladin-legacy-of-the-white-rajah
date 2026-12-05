/**
 * Adrian's growth (deeper battles, stage 2): experience, levels and the stats
 * each level gives. Pure functions.
 *
 * The chapter floor: the story was balanced on fixed stats (30 HP in Chapters
 * 0-2, 36 HP in Chapter 3). Levels 1 and 3 reproduce those exactly, and Adrian
 * is never below his chapter's floor, so a player who fights only the bosses
 * meets each one as it was balanced. The floor gives no XP.
 */
import type { StoryFlags } from '../core/flags';

export const MAX_LEVEL = 10;
/** The most of one item Adrian can carry. */
export const ITEM_CAP = 9;
/** Total XP needed for each level (index = level; index 0 unused). */
export const XP_FOR_LEVEL: readonly number[] = [0, 0, 60, 110, 170, 240, 320, 410, 510, 620, 740];
/** The level at which Adrian learns Sweeping Light. */
export const SWEEP_LEVEL = 2;

export function floorLevel(flags: StoryFlags): number {
  return flags.chapter3_started ? 3 : 1;
}

export function levelFor(xp: number, flags: StoryFlags): number {
  let level = 1;
  while (level < MAX_LEVEL && xp >= XP_FOR_LEVEL[level + 1]) level++;
  return Math.max(level, floorLevel(flags));
}

/** XP still needed for the next level, or null at the level cap. */
export function xpToNext(xp: number, flags: StoryFlags): number | null {
  const level = levelFor(xp, flags);
  return level >= MAX_LEVEL ? null : XP_FOR_LEVEL[level + 1] - xp;
}

export function statsForLevel(level: number): { maxHp: number; attack: number; skillDamage: number } {
  const attack = 6 + Math.max(0, Math.floor((level - 2) / 2));
  return { maxHp: 30 + 3 * (level - 1), attack, skillDamage: attack + 4 };
}
