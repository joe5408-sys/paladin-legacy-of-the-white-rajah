/** Phase 10.5: the credits name the studio, disclose the AI tool, and list every code library. */
import { expect, it } from 'vitest';
import { CREDITS, LIBRARIES, STUDIO } from '../../src/game/ui/Credits';

const pkg = Object.values(import.meta.glob('/package.json', { query: '?raw', import: 'default', eager: true }))[0] as string;

it('credits the studio and the AI tool', () => {
  const text = CREDITS.flat().join(' ');
  expect(STUDIO).toBe('Project J Studio');
  expect(text).toContain('Project J Studio');
  expect(text).toContain('Claude Code (Anthropic)');
});

it('lists every runtime library in package.json', () => {
  expect(Object.keys(LIBRARIES).sort()).toEqual(Object.keys(JSON.parse(pkg).dependencies).sort());
});
