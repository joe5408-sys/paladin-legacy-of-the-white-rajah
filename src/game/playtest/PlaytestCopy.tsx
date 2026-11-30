import { useState, type ReactNode } from 'react';
import { isTouchDevice } from '../input/touch';
import { settingsStore } from '../settings/settings';
import type { MenuItem } from '../ui/MenuList';
import { gameStore } from '../core/gameStore';
import { flushFps, PLAYTEST, readPlaytestLog, summarize } from './playtest';

function device(): string {
  return `${isTouchDevice() ? 'touch screen' : 'mouse and keyboard'} · ${window.innerWidth}×${window.innerHeight} · Graphics: ${settingsStore.getState().graphics}`;
}

/**
 * Play-test mode only: a "Copy play-test summary" menu item, and the summary
 * text it shows (selectable by hand where the clipboard is blocked).
 */
export function usePlaytestCopy(): { item: MenuItem | null; panel: ReactNode } {
  const [text, setText] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  if (!PLAYTEST) return { item: null, panel: null };
  const item: MenuItem = {
    id: 'playtest-copy',
    label: copied ? 'Summary copied ✓' : 'Copy play-test summary',
    hint: 'Copies your times and battle results to send to the developer.',
    onSelect: () => {
      flushFps(Date.now() - gameStore.getState().startedAt); // include the place the tester is in now
      const summary = summarize(readPlaytestLog(), device());
      setText(summary);
      navigator.clipboard?.writeText(summary).then(
        () => setCopied(true),
        () => setCopied(false),
      );
    },
  };
  const panel = text && (
    <textarea
      className="playtest-summary"
      data-testid="playtest-summary"
      readOnly
      value={text}
      aria-label="Play-test summary"
      onFocus={(e) => e.currentTarget.select()}
    />
  );
  return { item, panel };
}
