/**
 * Graphics upgrade: Light mode halves every scene's shadow maps, so no scene may
 * fix its shadow-map size; each takes it from useShadowMapSize.
 */
import { describe, expect, it } from 'vitest';

const sources = import.meta.glob('/src/**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('shadow-map sizes', () => {
  it('reads the scene sources', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(20);
  });

  it('no scene hard-codes a shadow-map size', () => {
    const fixed = Object.entries(sources)
      .filter(([, text]) => /shadow-mapSize=\{\[\s*\d/.test(text))
      .map(([file]) => file);
    expect(fixed).toEqual([]);
  });
});
