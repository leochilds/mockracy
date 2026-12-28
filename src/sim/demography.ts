import { makeName } from '../content/names';
import { blankPerson, randomNature } from './setup';
import { inherit } from './traits';
import type { GameState, Person } from './types';
import { enslave } from './bondage';
import { stir } from './clans';
import { inherit as inheritWealth } from './wealth';
import { ADULT_AGE, clamp, eff, expressed, fact, has, householdOf, isAdult, isFree, isSlave, removePeople, season, years, zeroTraits, type Ctx } from './util';

export function agePeople(ctx: Ctx): void {
  for (const p of ctx.s.people) {
    p.age += 1;
    if (p.age === ADULT_AGE) {
      p.role = 'forage';
      fact(ctx, { type: 'came_of_age', who: [p.id], text: `${p.name} is now counted as an adult.`, tone: 'neutral' });
    }
  }
}

/** How much a person's health moves this quarter. Under famine fever the hungry and the sick sink faster. */
export function healthChange(s: GameState, p: Person): number {
  let change = p.hunger < 20 ? 4 : p.hunger > 30 ? -(p.hunger - 30) / 4 : 0;
  if (years(p) > 60) change -= 1.5;
  if (eff(s, 'fever') && (p.hunger > 30 || p.health < 60)) change -= 3;
  // Someone who knows herbs and wounds gets the sick back on their feet.
  if (p.health < 60 && eff(s, 'healing')) change += 5 * eff(s, 'healing');
  return change;
}

export function updateHealth(ctx: Ctx): void {
  for (const p of ctx.s.people) p.health = clamp(Math.round(p.health + healthChange(ctx.s, p)));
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
  inheritWealth(ctx, p);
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
    if (p.health < 40) hazard *= (1 + (40 - p.health) / 15) * (eff(s, 'fever') ? 1.5 : 1);
    if (cause === 'illness') hazard *= 1 - eff(s, 'healing');
    if (p.hunger > 50) {
      hazard *= 1 + (p.hunger - 50) / 6;
      cause = 'hunger';
    }
    if (winter && (y < 5 || y >= 55)) hazard *= shelter ? 0.9 : 1.4;
    if (rng.chance(Math.min(0.9, hazard))) die(ctx, p, cause);
  }
}

export const related = (a: Person, b: Person) =>
  (a.motherId != null && a.motherId === b.motherId) || a.motherId === b.id || a.fatherId === b.id || b.motherId === a.id || b.fatherId === a.id;

/** A couple from two clans ties them together, and takes some of the heat out of any quarrel. */
export function wed(ctx: Ctx, a: Person, b: Person): void {
  if (a.clan != null && b.clan != null && a.clan !== b.clan) stir(ctx, a.clan, b.clan, -6);
}

export function pairUp(ctx: Ctx): void {
  const { s, rng } = ctx;
  const free = (p: Person) => p.partnerId == null && years(p) >= 16 && years(p) < 50;
  const rate = 0.12 * (1 + eff(s, 'pairRate'));
  for (const w of rng.shuffle(s.people.filter((p) => p.sex === 'f' && free(p)))) {
    if (!rng.chance(rate)) continue;
    // Members and slaves do not marry each other.
    let men = s.people.filter((m) => m.sex === 'm' && free(m) && isSlave(m) === isSlave(w) && !related(w, m) && Math.abs(m.age - w.age) <= 60);
    // Custom may say whom the people of a clan can marry.
    if (w.clan != null && eff(s, 'marryOut')) men = men.filter((m) => m.clan !== w.clan);
    if (w.clan != null && eff(s, 'marryIn') && men.some((m) => m.clan === w.clan)) men = men.filter((m) => m.clan === w.clan);
    if (!men.length) continue;
    const m = rng.pick(men);
    w.partnerId = m.id;
    m.partnerId = w.id;
    fact(ctx, { type: 'paired', who: [w.id, m.id], text: `${w.name} and ${m.name} became a couple.`, tone: 'good' });
    wed(ctx, w, m);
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
  // A child follows its mother's condition, unless the tribe has decided that nobody is born a slave.
  if (isSlave(mother) && !eff(s, 'freeBirth')) {
    child.status = 'slave';
    child.boundSince = s.quarter;
  }
  // A child is of its mother's clan, unless the village counts descent through the father.
  if (isFree(child)) child.clan = eff(s, 'paternal') ? (father.clan ?? mother.clan) : (mother.clan ?? father.clan);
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
    const p = 0.16 * boost * clamp(1 - w.hunger / 60, 0, 1) * (w.health / 100);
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
  // Where the tribe asks strangers to prove themselves, or never admits them, they arrive without a say.
  if (eff(s, 'trial') || eff(s, 'bornOnly')) {
    p.status = 'newcomer';
    p.boundSince = s.quarter;
  }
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

/**
 * People taken by force. They arrive as slaves: frightened, resentful, and owing nothing to this
 * tribe's temperament. Mostly the young, and more women than men; some come with a child.
 */
export function captives(ctx: Ctx, count: number): Person[] {
  const { s, rng } = ctx;
  const out: Person[] = [];
  const take = (ageYears: number, sex: 'f' | 'm') => {
    const p = addNewcomer(ctx, ageYears, sex);
    p.status = 'slave';
    p.boundSince = s.quarter;
    p.approval = 10;
    p.fear = clamp(Math.max(p.fear + 25, 60));
    out.push(p);
    return p;
  };
  while (out.length < count) {
    const adult = take(rng.int(15, 32), rng.chance(0.6) ? 'f' : 'm');
    if (out.length < count && adult.sex === 'f' && rng.chance(0.3)) {
      const c = take(rng.int(1, 9), rng.chance(0.5) ? 'f' : 'm');
      c.role = 'child';
      c.motherId = adult.id;
    }
  }
  return out;
}

/** The chance that an adult walks away this quarter, taking their household. Bold people go sooner. */
export function leaveChance(s: GameState, p: Person): { chance: number; why: 'hunger' | 'discontent' } {
  const unhappy = p.approval < 30 ? ((30 - p.approval) / 30) * 0.05 : 0;
  const hungry = p.hunger > 45 ? ((p.hunger - 45) / 55) * 0.12 : 0;
  return { chance: (unhappy + hungry) * (0.5 + expressed(p, 'boldness') / 100) * (1 + eff(s, 'exodus')), why: hungry > unhappy ? 'hunger' : 'discontent' };
}

export function migration(ctx: Ctx): void {
  const { s, rng } = ctx;
  // Leaving: unhappy or hungry households walk away. Bold people go sooner.
  const byId = new Map(s.people.map((p) => [p.id, p]));
  const leaving = new Set<number>();
  for (const p of s.people) {
    if (!isAdult(p) || isSlave(p) || p.id === s.leaderId || leaving.has(p.id) || years(p) > 55) continue;
    const { chance, why } = leaveChance(s, p);
    if (chance <= 0 || !rng.chance(chance)) continue;
    const home = householdOf(s, p, byId);
    const group = s.people.filter((q) => q.id !== s.leaderId && !isSlave(q) && householdOf(s, q, byId) === home);
    if (group.some((q) => q.id === p.partnerId && q.id === s.leaderId)) continue;
    // Where anyone can be bound, a starving household may give itself to the tribe to be fed.
    if (why === 'hunger' && eff(s, 'bondage') && rng.chance(0.6)) {
      enslave(ctx, group, 'hunger', group.length > 1 ? `${p.name}'s household of ${group.length} could not feed itself, and bound itself to the tribe as slaves.` : `${p.name} could not feed themselves, and bound themselves to the tribe as a slave.`);
      continue;
    }
    for (const q of group) leaving.add(q.id);
    fact(ctx, {
      type: 'left', who: group.map((q) => q.id), ref: why, amount: group.length, tone: 'bad',
      text: group.length > 1 ? `${p.name}'s household of ${group.length} left the tribe out of ${why}.` : `${p.name} left the tribe out of ${why}.`,
    });
  }
  removePeople(s, [...leaving]);

  // Joining: strangers are drawn to a tribe that eats well, if it lets them in.
  const openness = eff(s, 'immigration');
  // Fewer come to a tribe that will make them wait for a place, and fewer still to one that never gives it.
  const terms = eff(s, 'bornOnly') ? 0.6 : eff(s, 'trial') ? 0.85 : 1;
  // A trusted government draws strangers; a besieged tribe keeps them away.
  const chance = 0.07 * openness * terms * (s.lastFed > 0.95 ? 1 : 0.25) * Math.max(0, 1 + eff(s, 'renown'));
  if (openness > 0 && rng.chance(Math.min(0.6, chance))) {
    const group = arrivals(ctx, 1);
    fact(ctx, {
      type: 'joined', who: group.map((q) => q.id), amount: group.length, tone: 'good',
      text: group.length > 1 ? `${group.length} strangers joined the tribe.` : `A stranger, ${group[0].name}, joined the tribe.`,
    });
  }
}
