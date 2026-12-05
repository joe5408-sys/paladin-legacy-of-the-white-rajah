import { RIVER_WARD } from '../../data/encounters';
import { REMEDY_HEAL } from '../combat/group';
import { levelFor, statsForLevel, SWEEP_LEVEL, xpToNext } from '../combat/growth';
import { gameStore, useGame } from '../core/gameStore';
import { MenuList } from './MenuList';

/** Adrian's level, health, arts and items (pause menu → Status). A Remedy can be used here while exploring. */
export function StatusPanel({ onBack }: { onBack: () => void }) {
  const progress = useGame((s) => s.progress);
  const flags = useGame((s) => s.flags);
  const exploring = useGame((s) => s.mode === 'explore');
  const level = levelFor(progress.xp, flags);
  const stats = statsForLevel(level);
  const next = xpToNext(progress.xp, flags);
  const arts = ['Radiant Strike', ...(level >= SWEEP_LEVEL ? ['Sweeping Light'] : []), ...(flags.c2_learned_ward ? [RIVER_WARD.name] : [])];
  const hp = Math.min(progress.hp, stats.maxHp);

  const remedyHint = !exploring
    ? 'Items are used from the battle menu during a fight.'
    : progress.remedy <= 0
      ? 'You have no Remedies.'
      : hp >= stats.maxHp
        ? 'Adrian is at full health.'
        : `Recover ${REMEDY_HEAL} HP.`;

  return (
    <div className="menu-panel pixel-panel" data-testid="status" role="dialog" aria-label="Status">
      <div className="menu-title">Adrian Vale</div>
      <dl className="status-list">
        <dt>Level</dt>
        <dd data-testid="status-level">Level {level}</dd>
        <dt>Experience</dt>
        <dd data-testid="status-xp">{next === null ? `${progress.xp} XP (highest level)` : `${progress.xp} XP · ${next} to the next level`}</dd>
        <dt>Health</dt>
        <dd data-testid="status-hp">
          {hp}/{stats.maxHp}
        </dd>
        <dt>Attack</dt>
        <dd>{stats.attack}</dd>
        <dt>Arts</dt>
        <dd>{arts.join(' · ')}</dd>
        <dt>Items</dt>
        <dd>
          Remedy ×{progress.remedy} · Tonic ×{progress.tonic}
        </dd>
      </dl>
      <MenuList
        label="Status"
        onBack={onBack}
        items={[
          {
            id: 'use-remedy',
            label: 'Use Remedy',
            value: `×${progress.remedy}`,
            disabled: !exploring || progress.remedy <= 0 || hp >= stats.maxHp,
            hint: remedyHint,
            onSelect: () => gameStore.getState().useRemedy(),
          },
          { id: 'status-back', label: 'Back', onSelect: onBack },
        ]}
      />
    </div>
  );
}
