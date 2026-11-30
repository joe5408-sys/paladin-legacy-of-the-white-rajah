import { describe, expect, it } from 'vitest';
import { DirectionalInput, directionForKey } from '../../src/game/core/input';
import { frameColumn } from '../../src/game/player/animation';
import { SHEET_COLS } from '../../src/game/player/pixelSprite';

describe('directionForKey', () => {
  it('maps WASD and arrow keys to four directions', () => {
    expect(directionForKey('KeyW')).toBe('north');
    expect(directionForKey('ArrowUp')).toBe('north');
    expect(directionForKey('KeyS')).toBe('south');
    expect(directionForKey('ArrowDown')).toBe('south');
    expect(directionForKey('KeyA')).toBe('west');
    expect(directionForKey('ArrowLeft')).toBe('west');
    expect(directionForKey('KeyD')).toBe('east');
    expect(directionForKey('ArrowRight')).toBe('east');
    expect(directionForKey('KeyE')).toBeUndefined();
  });
});

describe('DirectionalInput', () => {
  it('is idle with no keys held', () => {
    expect(new DirectionalInput().current()).toBeNull();
  });

  it('uses the most recently pressed key', () => {
    const input = new DirectionalInput();
    input.press('KeyW');
    input.press('KeyD');
    expect(input.current()).toBe('east');
    input.release('KeyD');
    expect(input.current()).toBe('north');
    input.release('KeyW');
    expect(input.current()).toBeNull();
  });

  it('ignores non-movement keys and repeated keydown events', () => {
    const input = new DirectionalInput();
    expect(input.press('KeyE')).toBe(false);
    input.press('KeyA');
    input.press('KeyA');
    input.release('KeyA');
    expect(input.current()).toBeNull();
  });

  it('clears all keys (e.g. on window blur)', () => {
    const input = new DirectionalInput();
    input.press('ArrowUp');
    input.clear();
    expect(input.current()).toBeNull();
  });
});

describe('DirectionalInput vector', () => {
  const held = (...codes: string[]) => {
    const input = new DirectionalInput();
    codes.forEach((c) => input.press(c));
    return input;
  };

  it('moves diagonally at unit length', () => {
    const v = held('KeyW', 'KeyD').vector()!;
    expect(v.x).toBeCloseTo(0.7071, 4);
    expect(v.z).toBeCloseTo(-0.7071, 4);
  });

  it('cancels opposite keys', () => {
    expect(held('KeyA', 'KeyD').vector()).toBeNull();
  });

  it('runs with Shift but never moves on Shift alone', () => {
    const input = held('ShiftLeft');
    expect(input.vector()).toBeNull();
    expect(input.running).toBe(true);
  });

  it('clears Shift and directions together (window blur)', () => {
    const input = held('ShiftRight', 'KeyW');
    input.clear();
    expect(input.running).toBe(false);
    expect(input.vector()).toBeNull();
  });
});

describe('frameColumn', () => {
  it('cycles four walking poses while moving (contact, passing, contact, passing)', () => {
    const frames = [0, 1 / 9, 2 / 9, 3 / 9].map((t) => frameColumn(true, t + 0.01));
    expect(frames).toEqual([2, 4, 3, 5]);
  });

  it('has a six-column sheet: two standing poses and four walking poses', () => {
    expect(SHEET_COLS).toBe(6);
  });

  it('uses idle frames when standing still', () => {
    expect(frameColumn(false, 0)).toBe(0);
    expect(frameColumn(false, 1.6)).toBe(1);
  });
});
