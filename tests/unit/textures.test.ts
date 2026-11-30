/**
 * Graphics upgrade, Task 1: pixel-art surface textures drawn in code.
 */
import { describe, expect, it } from 'vitest';
import { groundTexture, surfaceTexture, tilePixels, TILE_UNITS, TINTED, type SurfaceKind } from '../../src/game/scenes/textures';

const KINDS = Object.keys(TILE_UNITS) as SurfaceKind[];

const px = (data: Uint8ClampedArray, size: number, x: number, y: number) => {
  const i = (y * size + x) * 4;
  return [data[i], data[i + 1], data[i + 2]];
};
const diff = (a: number[], b: number[]) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
/** Mean colour difference between two columns (or rows, with `rows`). */
function lineDiff(data: Uint8ClampedArray, size: number, a: number, b: number, rows = false) {
  let sum = 0;
  for (let k = 0; k < size; k++) sum += rows ? diff(px(data, size, k, a), px(data, size, k, b)) : diff(px(data, size, a, k), px(data, size, b, k));
  return sum / size;
}

describe('surface textures', () => {
  it('covers every planned kind', () => {
    expect(KINDS.sort()).toEqual(['boards', 'carpet', 'earth', 'grass', 'planks', 'roof', 'stone', 'tiles', 'water']);
  });

  it('tilePixels is deterministic', () => {
    for (const k of KINDS) expect(tilePixels(k).data, k).toEqual(tilePixels(k).data);
  });

  it('tiles are 16 px per world unit', () => {
    for (const k of KINDS) {
      const { size, data } = tilePixels(k);
      expect(size, k).toBe(TILE_UNITS[k] * 16);
      expect(data.length, k).toBe(size * size * 4);
    }
  });

  it('uses at most 5 distinct colours per kind', () => {
    for (const k of KINDS) {
      const { data } = tilePixels(k);
      const seen = new Set<number>();
      for (let i = 0; i < data.length; i += 4) seen.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
      expect(seen.size, k).toBeLessThanOrEqual(5);
    }
  });

  it('tiles wrap seamlessly (the edge is no rougher than the roughest interior line)', () => {
    for (const k of KINDS) {
      const { size, data } = tilePixels(k);
      for (const rows of [false, true]) {
        let max = 0;
        for (let x = 0; x < size - 1; x++) max = Math.max(max, lineDiff(data, size, x, x + 1, rows));
        expect(lineDiff(data, size, size - 1, 0, rows), `${k} ${rows ? 'rows' : 'columns'}`).toBeLessThanOrEqual(max + 1);
      }
    }
  });

  it('tinted kinds are near-white detail patterns', () => {
    for (const k of TINTED) {
      const { data } = tilePixels(k);
      for (let i = 0; i < data.length; i += 4) expect(Math.min(data[i], data[i + 1], data[i + 2]), k).toBeGreaterThanOrEqual(170);
    }
    for (const k of ['grass', 'earth', 'planks', 'water'] as SurfaceKind[]) expect(TINTED.has(k), k).toBe(false);
  });

  it('caches one base texture per kind and sets the repeat from the surface size', () => {
    const a = surfaceTexture('grass', 4, 4);
    const b = surfaceTexture('grass', 8, 2);
    expect(a.source).toBe(b.source);
    expect([a.repeat.x, a.repeat.y]).toEqual([2, 2]);
    expect([b.repeat.x, b.repeat.y]).toEqual([4, 1]);
  });
});

describe('world-anchored textures', () => {
  /** The texture coordinate a horizontal patch (centre x,z; size w x d) shows at world point (wx, wz). */
  function texAt(kind: SurfaceKind, x: number, z: number, w: number, d: number, wx: number, wz: number) {
    const t = groundTexture(kind, x, z, w, d);
    const u = (wx - (x - w / 2)) / w; // planeGeometry u runs along +x
    const v = (-(wz - z) + d / 2) / d; // rotated flat, v runs along -z
    const frac = (n: number) => ((n % 1) + 1) % 1;
    return [frac(u * t.repeat.x + t.offset.x), frac(v * t.repeat.y + t.offset.y)].map((n) => Math.round(n * 1e6) / 1e6);
  }

  it('two overlapping patches show the same texel at the same world point', () => {
    for (const [wx, wz] of [[-6, 4], [-5.4, 4.5], [-6.7, 3.8]]) {
      expect(texAt('earth', 0, 3.9, 24, 1.6, wx, wz)).toEqual(texAt('earth', -6, 6, 1.6, 4.5, wx, wz));
    }
  });
});
