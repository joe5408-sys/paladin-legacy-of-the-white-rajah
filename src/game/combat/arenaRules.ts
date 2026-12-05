/** Presentation rules of the battle arena that are worth testing without a renderer. */
import type { Fighter, GroupEvent } from './group';

/** How long a hit's flash and shake last (s): the blow lands at 0.2, freezes 0.1, then shakes 0.45. */
export const HIT_ANIMATION_S = 0.75;

/**
 * Has this enemy left the field (it sinks and fades)? In a group that happens as
 * soon as the hit that beat it has played; a lone enemy, and one that withdraws,
 * goes at the victory, as bosses always have. One that kneels stays.
 */
export function enemyFades(o: {
  index: number;
  out: Fighter['out'];
  kneels: boolean;
  /** How many enemies the fight started with. */
  enemies: number;
  victory: boolean;
  /** The event being shown, and seconds since it began. */
  event: GroupEvent | null;
  t: number;
}): boolean {
  if (!o.out) return false;
  if (o.out === 'defeated' && o.enemies > 1) {
    const e = o.event;
    const beingHit =
      ((e?.kind === 'attack' || e?.kind === 'skill') && e.enemy === o.index) ||
      (e?.kind === 'sweep' && e.hits.some((h) => h.enemy === o.index));
    return !(beingHit && o.t < HIT_ANIMATION_S);
  }
  return o.victory && !o.kneels;
}
