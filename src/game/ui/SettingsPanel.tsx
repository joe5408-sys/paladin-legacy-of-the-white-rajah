import { useSettings, settingsStore, type TextSpeed } from '../settings/settings';
import { MenuList } from './MenuList';

const SPEEDS: TextSpeed[] = ['slow', 'normal', 'fast', 'instant'];
const SPEED_LABEL: Record<TextSpeed, string> = {
  slow: 'Slow',
  normal: 'Normal',
  fast: 'Fast',
  instant: 'Instant',
};

/** Text speed, volume, sound and graphics. Changes apply and save immediately. */
export function SettingsPanel({ onBack, active = true }: { onBack: () => void; active?: boolean }) {
  const textSpeed = useSettings((s) => s.textSpeed);
  const volume = useSettings((s) => s.volume);
  const muted = useSettings((s) => s.muted);
  const graphics = useSettings((s) => s.graphics);
  const battleTime = useSettings((s) => s.battleTime);
  const toggleBattleTime = () => update({ battleTime: battleTime === 'wait' ? 'active' : 'wait' });
  const toggleGraphics = () => update({ graphics: graphics === 'full' ? 'light' : 'full', graphicsChosen: true });
  const update = settingsStore.getState().update;

  const cycleSpeed = (dir: -1 | 1) => {
    const i = SPEEDS.indexOf(textSpeed);
    update({ textSpeed: SPEEDS[(i + dir + SPEEDS.length) % SPEEDS.length] });
  };

  return (
    <div className="menu-panel pixel-panel" data-testid="settings">
      <div className="menu-title">Settings</div>
      <MenuList
        label="Settings"
        active={active}
        onBack={onBack}
        items={[
          {
            id: 'text-speed',
            label: 'Text speed',
            value: SPEED_LABEL[textSpeed],
            onAdjust: cycleSpeed,
            hint: 'How fast dialogue text appears. ←/→ to change.',
          },
          {
            id: 'volume',
            label: 'Volume',
            value: `${Math.round(volume * 100)}%`,
            onAdjust: (dir) => update({ volume: Math.round((volume + dir * 0.1) * 10) / 10 }),
            hint: '←/→ to change.',
          },
          {
            id: 'sound',
            label: 'Sound',
            value: muted ? 'Off' : 'On',
            onAdjust: () => update({ muted: !muted }),
            onSelect: () => update({ muted: !muted }),
          },
          {
            id: 'graphics',
            label: 'Graphics',
            value: graphics === 'full' ? 'Full' : 'Light',
            onAdjust: toggleGraphics,
            onSelect: toggleGraphics,
            hint: 'Light is faster on phones and older computers.',
          },
          {
            id: 'battle-time',
            label: 'Battle time',
            value: battleTime === 'wait' ? 'Wait' : 'Active',
            onAdjust: toggleBattleTime,
            onSelect: toggleBattleTime,
            hint: 'Wait: time stops while you choose. Active: enemies keep moving.',
          },
          { id: 'back', label: 'Back', onSelect: onBack },
        ]}
      />
    </div>
  );
}
