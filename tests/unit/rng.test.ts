import { describe, expect, it } from 'vitest';
import { openRng, seedToState } from '../../src/sim/rng';

describe('seeded random numbers', () => {
  it('gives the same sequence for the same seed', () => {
    const a = openRng(seedToState(9));
    const b = openRng(seedToState(9));
    expect([a.next(), a.next(), a.next()]).toEqual([b.next(), b.next(), b.next()]);
  });

  it('can be resumed from its stored position', () => {
    const a = openRng(seedToState(9));
    a.next();
    const b = openRng(a.state);
    expect(a.next()).toBe(b.next());
  });

  it('stays within range', () => {
    const r = openRng(1);
    for (let i = 0; i < 1000; i++) {
      const v = r.int(3, 7);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(7);
    }
  });
});
