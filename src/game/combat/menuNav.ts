/**
 * Moving the cursor on a battle menu. The menu shows up to `rows` lines in a
 * column and then starts a second column, so ↑/↓ walk the list in order and
 * ←/→ jump across to the same row of the other column.
 */
export function menuStep<T>(
  entries: readonly T[],
  usable: (entry: T) => boolean,
  current: T,
  dir: 'up' | 'down' | 'left' | 'right',
  rows = 3,
): T {
  if (dir === 'left' || dir === 'right') {
    const across = entries[entries.indexOf(current) + (dir === 'right' ? rows : -rows)];
    return across !== undefined && usable(across) ? across : current;
  }
  const open = entries.filter(usable);
  if (open.length === 0) return current;
  const i = open.indexOf(current);
  return open[(i + (dir === 'up' ? -1 : 1) + open.length) % open.length];
}
