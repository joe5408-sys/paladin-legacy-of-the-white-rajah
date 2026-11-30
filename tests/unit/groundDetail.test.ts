/**
 * Graphics upgrade, Task 4: scattered ground detail stays off paths and obstacles.
 */
import { describe, expect, it } from 'vitest';
import { scatter } from '../../src/game/scenes/GroundDetail';
import { boxFromCenter } from '../../src/game/core/collision';

const area = { minX: -10, maxX: 10, minZ: -5, maxZ: 5 };
const path = boxFromCenter(0, 0, 20, 1.6);
const house = boxFromCenter(5, -3, 4, 3);

describe('scatter', () => {
  it('places the requested number of items inside the area, never in an avoided box', () => {
    const items = scatter(area, [path, house], 80, 7);
    expect(items).toHaveLength(80);
    for (const p of items) {
      expect(p.x >= area.minX && p.x <= area.maxX && p.z >= area.minZ && p.z <= area.maxZ).toBe(true);
      for (const b of [path, house]) expect(p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ).toBe(false);
    }
  });

  it('is deterministic for a seed', () => {
    expect(scatter(area, [path], 20, 3)).toEqual(scatter(area, [path], 20, 3));
    expect(scatter(area, [path], 20, 3)).not.toEqual(scatter(area, [path], 20, 4));
  });

  it('gives up gracefully when there is no room', () => {
    expect(scatter(area, [boxFromCenter(0, 0, 30, 30)], 10, 1)).toEqual([]);
  });
});
