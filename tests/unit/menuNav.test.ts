/** Deeper battles, stage 2: moving the cursor on the battle menu (one or two columns). */
import { describe, expect, it } from 'vitest';
import { menuStep } from '../../src/game/combat/menuNav';

const SIX = ['attack', 'skill', 'sweep', 'ward', 'defend', 'items']; // shown as two columns of three
const all = () => true;

describe('menuStep', () => {
  it('up and down walk the list in order and wrap', () => {
    expect(menuStep(SIX, all, 'attack', 'down')).toBe('skill');
    expect(menuStep(SIX, all, 'attack', 'up')).toBe('items');
    expect(menuStep(SIX, all, 'items', 'down')).toBe('attack');
  });

  it('skips lines that cannot be chosen', () => {
    const noSkill = (e: string) => e !== 'skill' && e !== 'sweep';
    expect(menuStep(SIX, noSkill, 'attack', 'down')).toBe('ward');
  });

  it('left and right cross between the two columns', () => {
    expect(menuStep(SIX, all, 'attack', 'right')).toBe('ward');
    expect(menuStep(SIX, all, 'sweep', 'right')).toBe('items');
    expect(menuStep(SIX, all, 'defend', 'left')).toBe('skill');
  });

  it('left and right stay put when there is nothing usable across', () => {
    expect(menuStep(SIX, all, 'attack', 'left')).toBe('attack');
    expect(menuStep(SIX, (e) => e !== 'ward', 'attack', 'right')).toBe('attack');
    expect(menuStep(['attack', 'skill', 'defend'], all, 'attack', 'right')).toBe('attack'); // one column
    expect(menuStep(['attack', 'skill', 'sweep', 'defend', 'items'], all, 'sweep', 'right')).toBe('sweep'); // short second column
  });
});
