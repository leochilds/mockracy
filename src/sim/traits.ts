import { COMBINATION_BY_ID } from '../content/combinations';
import { POLICY_BY_ID } from '../content/policies';
import type { Rng } from './rng';
import { TRAITS, type GameState, type Person, type Traits } from './types';
import { ADULT_AGE, clamp, eff, expressed, has, zeroTraits } from './util';

/** A child's nature: the average of both parents, plus chance. */
export function inherit(mother: Traits, father: Traits, rng: Rng): Traits {
  const out = zeroTraits();
  for (const t of TRAITS) out[t] = clamp(Math.round((mother[t] + father[t]) / 2 + rng.normal() * 7), 2, 98);
  return out;
}

/** The push that active policies, and the strengths and dangers that hold, put on each nurtured trait. */
export function policyNurtureTargets(s: GameState): Traits {
  const out = zeroTraits();
  for (const id of s.policies) {
    const n = POLICY_BY_ID[id]?.nurture;
    if (n) for (const t of TRAITS) out[t] += n[t] ?? 0;
  }
  for (const id of s.combinations) {
    const n = COMBINATION_BY_ID[id]?.nurture;
    if (n) for (const t of TRAITS) out[t] += n[t] ?? 0;
  }
  for (const t of TRAITS) out[t] = clamp(out[t], -35, 35);
  return out;
}

export interface Experience {
  /** Violent incidents per adult this quarter. */
  violenceRate: number;
}

/**
 * Nurture drifts toward a target set by policy and experience.
 * Children move quickly; adults barely move. Nature is never touched.
 */
export function driftNurture(s: GameState, exp: Experience): void {
  const targets = policyNurtureTargets(s);
  const teach = 1 + eff(s, 'teach');
  const byId = new Map(s.people.map((p) => [p.id, p]));
  const parentWeight = has(s, 'fosterage') ? 0.08 : 0.2;
  for (const p of s.people) {
    const child = p.age < ADULT_AGE;
    const rate = child ? 0.06 * teach : 0.012 * (1 + eff(s, 'adultLearning'));
    const parents = [p.motherId, p.fatherId].map((id) => (id != null ? byId.get(id) : undefined)).filter(Boolean) as Person[];
    for (const t of TRAITS) {
      let target = targets[t];
      if (child && parents.length) {
        // Children take after how their parents actually behave.
        const shown = parents.reduce((a, q) => a + expressed(q, t), 0) / parents.length;
        target += (shown - p.nature[t]) * parentWeight;
      }
      if (t === 'aggression') target += Math.min(15, exp.violenceRate * 250) + (p.hunger > 40 ? 4 : 0);
      if (t === 'cooperation' && p.hunger > 40) target -= 5;
      p.nurture[t] = Math.round((p.nurture[t] + (target - p.nurture[t]) * rate) * 100) / 100;
    }
  }
}
