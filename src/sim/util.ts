import { COMBINATION_BY_ID } from '../content/combinations';
import { POLICY_BY_ID } from '../content/policies';
import type { Rng } from './rng';
import { IMPACT_KEYS, SEASONS, TRAITS, type Era, type Fact, type Impact, type ImpactKey, type GameState, type Person, type Season, type TraitName, type Traits } from './types';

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
/** A full member of the tribe. */
export const isFree = (p: Person) => p.status === 'free';
export const isNewcomer = (p: Person) => p.status === 'newcomer';
export const isSlave = (p: Person) => p.status === 'slave';
/** The adults whose opinion counts: grown members, not newcomers on trial and not slaves. */
export const members = (s: GameState) => s.people.filter((p) => isAdult(p) && isFree(p));
export const slaves = (s: GameState) => s.people.filter(isSlave);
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

/** Whether a strength or danger holds right now. */
export const holds = (s: GameState, id: string) => s.combinations.includes(id);

/** What specialists add to the numbers the rules read, by effect key, from how many there are for every hundred people. */
export const GIVEN: Record<string, (c: GameState['crafts']) => number> = {
  forageYield: (c) => Math.min(0.25, c.tools * 0.08),
  huntYield: (c) => Math.min(0.25, c.tools * 0.08),
  cropYield: (c) => Math.min(0.25, c.tools * 0.08),
  drill: (c) => Math.min(0.12, c.tools * 0.04),
  craft: (c) => Math.min(0.3, c.tools * 0.1),
  spoilage: (c) => -Math.min(0.15, c.pots * 0.05),
  healing: (c) => Math.min(0.4, c.healing * 0.15),
};

/** Sum of a numeric effect across active policies, the strengths and dangers that hold, and the village's specialists. */
export function eff(s: GameState, key: string): number {
  let total = 0;
  for (const id of s.policies) total += POLICY_BY_ID[id]?.effects?.[key] ?? 0;
  for (const id of s.combinations) total += COMBINATION_BY_ID[id]?.effects?.[key] ?? 0;
  // What the village's specialists add.
  const made = GIVEN[key];
  if (made && s.crafts) total += made(s.crafts);
  return total;
}

export function person(s: GameState, id: number | null): Person | undefined {
  return id == null ? undefined : s.people.find((p) => p.id === id);
}

/** Facts about people coming and going always change the head count; say so unless the rule already has. */
function defaultImpact(f: Fact): Impact | undefined {
  const n = f.who?.length ?? 0;
  if (f.type === 'birth') return { people: 1 };
  if (f.type === 'death') return { people: -1 };
  if (f.type === 'joined' || f.type === 'captured') return { people: n };
  if (f.type === 'left' || f.type === 'exiled' || f.type === 'escaped' || f.type === 'taken') return { people: -n };
  return undefined;
}

/** What the people call themselves as a whole: a tribe, then a village. */
export const folk = (s: { era: Era }) => (s.era === 'village' ? 'village' : 'tribe');

/**
 * Wording for the era. Rules and content are written about "the tribe"; once it is a village
 * the same sentences say so. Names of policies are left as they are.
 */
export function inEra(s: { era: Era }, text: string): string {
  if (s.era !== 'village') return text;
  return text.replace(/(?<!Closed )\b(t|T)ribe(s?)\b/g, (_, t: string, plural: string) => `${t === 'T' ? 'V' : 'v'}illage${plural}`);
}

export function fact(ctx: Ctx, f: Fact): void {
  const impact = f.impact ?? defaultImpact(f);
  const told = { ...f, text: inEra(ctx.s, f.text) };
  ctx.facts.push(impact ? { ...told, impact } : told);
}

/** The measures an impact is counted in. Approval and fear are averages over free adults. */
export function gauge(s: GameState): Record<ImpactKey, number> {
  const grown = members(s);
  return {
    people: s.people.length,
    food: s.food,
    materials: s.materials,
    herd: s.herd,
    authority: s.authority,
    approval: avg(grown.map((p) => p.approval)),
    fear: avg(grown.map((p) => p.fear)),
  };
}

export function impactBetween(before: Record<ImpactKey, number>, after: Record<ImpactKey, number>): Impact | undefined {
  const out: Impact = {};
  for (const k of IMPACT_KEYS) {
    const d = k === 'authority' ? round1(after[k] - before[k]) : Math.round(after[k] - before[k]);
    if (d !== 0) out[k] = d;
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * Run a rule and record what it changed on the fact that explains it: the last fact of one of
 * the given types that the rule pushed. If the rule pushed no such fact, nothing is recorded.
 */
export function measured(ctx: Ctx, types: string[], run: () => void): void {
  const before = gauge(ctx.s);
  const from = ctx.facts.length;
  run();
  for (let i = ctx.facts.length - 1; i >= from; i--) {
    if (!types.includes(ctx.facts[i].type)) continue;
    const impact = impactBetween(before, gauge(ctx.s));
    if (impact) ctx.facts[i] = { ...ctx.facts[i], impact };
    return;
  }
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
