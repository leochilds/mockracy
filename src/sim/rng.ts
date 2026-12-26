// Seeded random numbers (mulberry32). The generator's position is a single integer
// that lives in the game state. `step` opens an Rng on that integer, uses it, and
// writes the new position back, so no randomness ever comes from outside the state.

export interface Rng {
  state: number;
  /** Uniform in [0, 1). */
  next(): number;
  /** Integer in [min, max] inclusive. */
  int(min: number, max: number): number;
  chance(p: number): boolean;
  pick<T>(items: readonly T[]): T;
  /** Roughly normal, mean 0, standard deviation 1. */
  normal(): number;
  weighted<T>(items: readonly T[], weight: (item: T) => number): T | null;
  shuffle<T>(items: readonly T[]): T[];
}

export function openRng(state: number): Rng {
  const rng: Rng = {
    state: state >>> 0,
    next() {
      rng.state = (rng.state + 0x6d2b79f5) >>> 0;
      let t = rng.state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min, max) {
      return min + Math.floor(rng.next() * (max - min + 1));
    },
    chance(p) {
      return rng.next() < p;
    },
    pick(items) {
      return items[Math.floor(rng.next() * items.length)];
    },
    normal() {
      return (rng.next() + rng.next() + rng.next() + rng.next() - 2) * 1.732;
    },
    weighted(items, weight) {
      const weights = items.map((i) => Math.max(0, weight(i)));
      const total = weights.reduce((a, b) => a + b, 0);
      if (total <= 0) return null;
      let roll = rng.next() * total;
      for (let i = 0; i < items.length; i++) {
        roll -= weights[i];
        if (roll < 0) return items[i];
      }
      return items[items.length - 1];
    },
    shuffle(items) {
      const out = items.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rng.next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
  return rng;
}

/** Turn any seed into a well-mixed starting position. */
export function seedToState(seed: number): number {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
