import { makeName } from '../content/names';
import { blankPerson, randomNature } from './setup';
import { inherit } from './traits';
import type { Person } from './types';
import { ADULT_AGE, clamp, eff, expressed, fact, has, householdOf, isAdult, removePeople, season, years, zeroTraits, type Ctx } from './util';

export function agePeople(ctx: Ctx): void {
  for (const p of ctx.s.people) {
    p.age += 1;
    if (p.age === ADULT_AGE) {
      p.role = 'forage';
      fact(ctx, { type: 'came_of_age', who: [p.id], text: `${p.name} is now counted as an adult.`, tone: 'neutral' });
    }
  }
}

export function updateHealth(ctx: Ctx): void {
  for (const p of ctx.s.people) {
    let change = p.hunger < 20 ? 4 : p.hunger > 30 ? -(p.hunger - 30) / 4 : 0;
    if (years(p) > 60) change -= 1.5;
    p.health = clamp(Math.round(p.health + change));
  }
}

function baseHazard(ageYears: number): number {
  if (ageYears < 1) return 0.03;
  if (ageYears < 5) return 0.008;
  if (ageYears < 40) return 0.002;
  if (ageYears < 55) return 0.005;
  if (ageYears < 65) return 0.015;
  if (ageYears < 75) return 0.04;
  if (ageYears < 85) return 0.1;
  return 0.3;
}

export function die(ctx: Ctx, p: Person, cause: string, text?: string): void {
  fact(ctx, { type: 'death', who: [p.id], ref: cause, text: text ?? `${p.name} died of ${cause}, aged ${years(p)}.`, tone: 'bad' });
  removePeople(ctx.s, [p.id]);
}

export function deaths(ctx: Ctx): void {
  const { s, rng } = ctx;
  const winter = season(s) === 'winter';
  const shelter = has(s, 'shelters');
  for (const p of s.people.slice()) {
    const y = years(p);
    let hazard = baseHazard(y);
    let cause = y >= 55 ? 'old age' : y < 1 ? 'infancy' : 'illness';
    if (p.health < 40) hazard *= 1 + (40 - p.health) / 15;
    if (p.hunger > 50) {
      hazard *= 1 + (p.hunger - 50) / 10;
      cause = 'hunger';
    }
    if (winter && (y < 5 || y >= 55)) hazard *= shelter ? 0.9 : 1.4;
    if (rng.chance(Math.min(0.9, hazard))) die(ctx, p, cause);
  }
}

const related = (a: Person, b: Person) =>
  (a.motherId != null && a.motherId === b.motherId) || a.motherId === b.id || a.fatherId === b.id || b.motherId === a.id || b.fatherId === a.id;

export function pairUp(ctx: Ctx): void {
  const { s, rng } = ctx;
  const free = (p: Person) => p.partnerId == null && years(p) >= 16 && years(p) < 50;
  const rate = 0.12 * (1 + eff(s, 'pairRate'));
  for (const w of rng.shuffle(s.people.filter((p) => p.sex === 'f' && free(p)))) {
    if (!rng.chance(rate)) continue;
    const men = s.people.filter((m) => m.sex === 'm' && free(m) && !related(w, m) && Math.abs(m.age - w.age) <= 60);
    if (!men.length) continue;
    const m = rng.pick(men);
    w.partnerId = m.id;
    m.partnerId = w.id;
    fact(ctx, { type: 'paired', who: [w.id, m.id], text: `${w.name} and ${m.name} became a couple.`, tone: 'good' });
  }
}

/** A child is born to a mother and her partner. Returns the child. */
export function bearChild(ctx: Ctx, mother: Person, father: Person): Person {
  const { s, rng } = ctx;
  const sex = rng.chance(0.5) ? 'f' : 'm';
  const child = blankPerson(s.nextId++, sex, 0, inherit(mother.nature, father.nature, rng), makeName(sex, rng.pick));
  child.motherId = mother.id;
  child.fatherId = father.id;
  child.approval = Math.round((mother.approval + father.approval) / 2);
  child.fear = Math.round((mother.fear + father.fear) / 2);
  mother.lastBirthQuarter = s.quarter;
  s.people.push(child);
  fact(ctx, { type: 'birth', who: [child.id, mother.id, father.id], text: `${child.name} was born to ${mother.name} and ${father.name}.`, tone: 'good' });
  return child;
}

export function births(ctx: Ctx): void {
  const { s, rng } = ctx;
  const byId = new Map(s.people.map((p) => [p.id, p]));
  const boost = (1 + eff(s, 'birthRate')) * (has(s, 'shelters') ? 1.1 : 1);
  for (const w of s.people.slice()) {
    if (w.sex !== 'f' || w.partnerId == null || years(w) < 16 || years(w) > 42) continue;
    if (s.quarter - w.lastBirthQuarter < 6) continue;
    const father = byId.get(w.partnerId);
    if (!father) continue;
    const p = 0.125 * boost * clamp(1 - w.hunger / 60, 0, 1) * (w.health / 100);
    if (!rng.chance(p)) continue;
    bearChild(ctx, w, father);
    if (rng.chance(0.012)) die(ctx, w, 'childbirth', `${w.name} died in childbirth.`);
  }
}

/** A newcomer from outside: their nature owes nothing to this tribe's temperament. */
export function addNewcomer(ctx: Ctx, ageYears: number, sex: 'f' | 'm'): Person {
  const { s, rng } = ctx;
  const p = blankPerson(s.nextId++, sex, ageYears * 4 + rng.int(0, 3), randomNature(rng, zeroTraits()), makeName(sex, rng.pick));
  p.outsider = true;
  p.approval = 50;
  p.fear = Math.round(s.people.reduce((a, q) => a + q.fear, 0) / Math.max(1, s.people.length));
  s.people.push(p);
  return p;
}

/** A small group arrives: a single adult, or a couple who may bring a child. */
export function arrivals(ctx: Ctx, groups: number): Person[] {
  const { rng } = ctx;
  const out: Person[] = [];
  for (let g = 0; g < groups; g++) {
    if (rng.chance(0.45)) {
      out.push(addNewcomer(ctx, rng.int(16, 35), rng.chance(0.5) ? 'f' : 'm'));
    } else {
      const w = addNewcomer(ctx, rng.int(17, 34), 'f');
      const m = addNewcomer(ctx, rng.int(18, 38), 'm');
      w.partnerId = m.id;
      m.partnerId = w.id;
      out.push(w, m);
      if (rng.chance(0.5)) {
        const c = addNewcomer(ctx, rng.int(0, 8), rng.chance(0.5) ? 'f' : 'm');
        c.role = 'child';
        c.motherId = w.id;
        c.fatherId = m.id;
        out.push(c);
      }
    }
  }
  return out;
}

export function migration(ctx: Ctx): void {
  const { s, rng } = ctx;
  // Leaving: unhappy or hungry households walk away. Bold people go sooner.
  const byId = new Map(s.people.map((p) => [p.id, p]));
  const leaving = new Set<number>();
  for (const p of s.people) {
    if (!isAdult(p) || p.id === s.leaderId || leaving.has(p.id) || years(p) > 55) continue;
    const unhappy = p.approval < 30 ? ((30 - p.approval) / 30) * 0.05 : 0;
    const hungry = p.hunger > 45 ? ((p.hunger - 45) / 55) * 0.12 : 0;
    const chance = (unhappy + hungry) * (0.5 + expressed(p, 'boldness') / 100);
    if (chance <= 0 || !rng.chance(chance)) continue;
    const home = householdOf(s, p, byId);
    const group = s.people.filter((q) => q.id !== s.leaderId && householdOf(s, q, byId) === home);
    if (group.some((q) => q.id === p.partnerId && q.id === s.leaderId)) continue;
    for (const q of group) leaving.add(q.id);
    const why = hungry > unhappy ? 'hunger' : 'discontent';
    fact(ctx, {
      type: 'left', who: group.map((q) => q.id), ref: why, amount: group.length, tone: 'bad',
      text: group.length > 1 ? `${p.name}'s household of ${group.length} left the tribe out of ${why}.` : `${p.name} left the tribe out of ${why}.`,
    });
  }
  removePeople(s, [...leaving]);

  // Joining: strangers are drawn to a tribe that eats well, if it lets them in.
  const openness = eff(s, 'immigration');
  const chance = 0.07 * openness * (s.lastFed > 0.95 ? 1 : 0.25);
  if (openness > 0 && rng.chance(Math.min(0.6, chance))) {
    const group = arrivals(ctx, 1);
    fact(ctx, {
      type: 'joined', who: group.map((q) => q.id), amount: group.length, tone: 'good',
      text: group.length > 1 ? `${group.length} strangers joined the tribe.` : `A stranger, ${group[0].name}, joined the tribe.`,
    });
  }
}
