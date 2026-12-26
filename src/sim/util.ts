import { POLICY_BY_ID } from '../content/policies';
import type { Rng } from './rng';
import { SEASONS, TRAITS, type Fact, type GameState, type Person, type Season, type TraitName, type Traits } from './types';

/** Everything a rule needs while a step is being worked out. `s` is a private copy. */
export interface Ctx {
  s: GameState;
  rng: Rng;
  facts: Fact[];
}

export const ADULT_AGE = 15 * 4;
export const ELDER_AGE = 55 * 4;

export const clamp = (v: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v));
export const round1 = (v: number) => Math.round(v * 10) / 10;

export function expressed(p: Person, trait: TraitName): number {
  return clamp(p.nature[trait] + p.nurture[trait]);
}

export const years = (p: Person) => Math.floor(p.age / 4);
export const isAdult = (p: Person) => p.age >= ADULT_AGE;
export const adults = (s: GameState) => s.people.filter(isAdult);
export const season = (s: GameState): Season => SEASONS[s.quarter % 4];
export const yearOf = (s: GameState) => Math.floor(s.quarter / 4) + 1;

export function avg(values: number[]): number {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}

export const zeroTraits = (): Traits =>
  Object.fromEntries(TRAITS.map((t) => [t, 0])) as Traits;

export function tribeTraits(s: GameState, who: Person[] = s.people): Traits {
  const out = zeroTraits();
  for (const t of TRAITS) out[t] = round1(avg(who.map((p) => expressed(p, t))));
  return out;
}

export const has = (s: GameState, id: string) => s.policies.includes(id);

/** Sum of a numeric effect across active policies. */
export function eff(s: GameState, key: string): number {
  let total = 0;
  for (const id of s.policies) total += POLICY_BY_ID[id]?.effects?.[key] ?? 0;
  return total;
}

export function person(s: GameState, id: number | null): Person | undefined {
  return id == null ? undefined : s.people.find((p) => p.id === id);
}

export function fact(ctx: Ctx, f: Fact): void {
  ctx.facts.push(f);
}

/** Remove people from the tribe and tidy up partner links. */
export function removePeople(s: GameState, ids: number[]): void {
  if (!ids.length) return;
  const gone = new Set(ids);
  s.people = s.people.filter((p) => !gone.has(p.id));
  for (const p of s.people) if (p.partnerId != null && gone.has(p.partnerId)) p.partnerId = null;
}

/** The household a person eats with: a couple and their young children. */
export function householdOf(s: GameState, p: Person, byId: Map<number, Person>): number {
  if (isAdult(p)) return p.partnerId != null ? Math.min(p.id, p.partnerId) : p.id;
  const mother = p.motherId != null ? byId.get(p.motherId) : undefined;
  if (mother) return householdOf(s, mother, byId);
  const father = p.fatherId != null ? byId.get(p.fatherId) : undefined;
  if (father) return householdOf(s, father, byId);
  return -1; // orphan: depends on the tribe
}
