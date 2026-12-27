import type { GameState, Person } from './types';
import { clamp, eff, expressed, fact, has, isAdult, isNewcomer, isSlave, removePeople, season, slaves, years, type Ctx } from './util';

/** Whether the tribe keeps slaves at all. */
export const keepsSlaves = (s: GameState) => eff(s, 'captives') > 0;

/** Make someone a slave of the tribe. Returns false if they already were. */
export function bind(s: GameState, p: Person): boolean {
  if (isSlave(p)) return false;
  p.status = 'slave';
  p.boundSince = s.quarter;
  p.approval = Math.min(p.approval, 15);
  p.fear = clamp(Math.max(p.fear, 60));
  if (p.role === 'hunt' || p.role === 'guard') p.role = 'forage';
  return true;
}

/** A member of the tribe, and the young children who depend on them, become slaves. */
export function enslave(ctx: Ctx, who: Person[], why: string, text: string): void {
  const { s } = ctx;
  const bound = who.filter((p) => p.id !== s.leaderId && bind(s, p));
  if (!bound.length) return;
  // Everyone who is still free has just seen what can happen to a member of the tribe.
  for (const p of s.people) if (!isSlave(p)) p.fear = clamp(p.fear + 2);
  fact(ctx, { type: 'enslaved', who: bound.map((p) => p.id), ref: why, amount: bound.length, tone: 'bad', text });
}

/** Slaves become members of the tribe. They do not forget, but they are glad of it. */
export function release(ctx: Ctx, who: Person[], why: string, text: string): void {
  const freed = who.filter(isSlave);
  if (!freed.length) return;
  for (const p of freed) {
    p.status = 'free';
    p.boundSince = -1;
    p.approval = clamp(p.approval + 30);
    p.fear = clamp(p.fear - 20);
  }
  fact(ctx, { type: 'freed', who: freed.map((p) => p.id), ref: why, amount: freed.length, tone: 'good', text });
}

/** A slave's young children, who go where their parent goes. */
export function dependants(s: GameState, parents: Person[]): Person[] {
  const ids = new Set(parents.map((p) => p.id));
  return s.people.filter((c) => !isAdult(c) && isSlave(c) && ((c.motherId != null && ids.has(c.motherId)) || (c.fatherId != null && ids.has(c.fatherId))));
}

/**
 * Slaves who would act against their bondage if they could: neither content nor afraid enough,
 * or simply starving. Fear is what holds slaves; a government that does not frighten cannot keep them.
 */
export function restless(s: GameState): Person[] {
  // In a desperate tribe fear holds nobody.
  const fearless = eff(s, 'fearless') > 0;
  return slaves(s).filter((p) => isAdult(p) && years(p) < 55 && ((p.approval < 30 && (fearless || p.fear < 55)) || p.hunger > 45));
}

/** The chance that a slave runs this quarter. */
export function flightChance(s: GameState, p: Person): number {
  if (p.approval >= 40) return 0;
  const watched = eff(s, 'guardShare') > 0 ? 0.5 : 1;
  const open = has(s, 'roaming') ? 1.4 : has(s, 'palisade') ? 0.6 : 1;
  const fear = eff(s, 'fearless') ? 0 : p.fear;
  // Slaves who can see how few hold them run sooner.
  return 0.05 * Math.max(0, 1 - fear / 70) * (0.5 + expressed(p, 'boldness') / 100) * (1 + p.hunger / 50) * watched * open * (1 + eff(s, 'unrest'));
}

/** Slaves who are not afraid enough slip away, taking their children. */
export function flight(ctx: Ctx): void {
  const { s, rng } = ctx;
  const gone = new Set<number>();
  for (const p of slaves(s)) {
    if (!isAdult(p) || gone.has(p.id) || years(p) > 55 || !rng.chance(flightChance(s, p))) continue;
    const group = [p, ...dependants(s, [p])].filter((q) => !gone.has(q.id));
    const partner = s.people.find((q) => q.id === p.partnerId && isSlave(q) && !gone.has(q.id));
    if (partner) group.push(partner);
    for (const q of group) gone.add(q.id);
    fact(ctx, {
      type: 'escaped', who: group.map((q) => q.id), amount: group.length, tone: 'bad',
      text: group.length > 1 ? `${p.name} and ${group.length - 1} other ${group.length === 2 ? 'slave' : 'slaves'} ran from the tribe.` : `${p.name}, a slave, ran from the tribe.`,
    });
  }
  removePeople(s, [...gone]);
}

/** How long a slave must serve before they can be taken in as a member, in quarters. */
export const SERVICE = 20;

/** Where the custom allows it, slaves who have served their years without offence become members. */
export function earnFreedom(ctx: Ctx): void {
  const { s } = ctx;
  if (!eff(s, 'manumit')) return;
  const due = slaves(s).filter((p) => isAdult(p) && p.offences === 0 && s.quarter - p.boundSince >= SERVICE);
  if (!due.length) return;
  const all = [...due, ...dependants(s, due)];
  release(ctx, all, 'earned', all.length > 1 ? `${all.length} slaves who had served their years were taken in as members of the tribe.` : `${due[0].name}, who had served their years as a slave, was taken in as a member of the tribe.`);
}

/** How much fight the slaves could put up if they rose together. */
export function slaveStrength(s: GameState): number {
  let total = 0;
  for (const p of slaves(s)) {
    if (!isAdult(p) || years(p) > 55) continue;
    total += ((expressed(p, 'aggression') + expressed(p, 'boldness')) / 200) * 0.8 * (0.5 + p.health / 200);
  }
  return Math.round(total * 10) / 10;
}

// ---- Newcomers ----

/** How long a newcomer lives with the tribe before they can be tried, in quarters. */
export const PROBATION = 8;

/** The chance that a newcomer passes the trial: the tribe wants to see nerve and hard work. */
export function trialChance(p: Person): number {
  return clamp(0.2 + (expressed(p, 'boldness') + expressed(p, 'industry')) / 250, 0.1, 0.95);
}

/** Newcomers become members. */
export function admit(ctx: Ctx, who: Person[], why: string, text: string): void {
  const admitted = who.filter(isNewcomer);
  if (!admitted.length) return;
  for (const p of admitted) {
    p.status = 'free';
    p.boundSince = -1;
    p.approval = clamp(p.approval + 15);
  }
  fact(ctx, { type: 'admitted', who: admitted.map((p) => p.id), ref: why, amount: admitted.length, tone: 'good', text });
}

/**
 * Each spring, newcomers who have lived two years with the tribe without offence face its trial.
 * Those who pass become members, with their young children. Those who fail may try again, and think
 * less of the tribe meanwhile. A child who came as a newcomer faces the trial when grown.
 * Anyone born in the tribe is a member from birth.
 */
export function trials(ctx: Ctx): void {
  const { s, rng } = ctx;
  const waiting = s.people.filter(isNewcomer);
  if (!waiting.length) return;
  if (eff(s, 'bornOnly')) return;
  if (!eff(s, 'trial')) return admit(ctx, waiting, 'open', `The tribe decided that whoever joins is one of them. ${waiting.length} ${waiting.length === 1 ? 'newcomer became a member' : 'newcomers became members'}.`);
  if (season(s) !== 'spring') return;
  const passed: Person[] = [];
  const failed: Person[] = [];
  for (const p of waiting) {
    if (!isAdult(p) || p.offences > 0 || s.quarter - p.boundSince < PROBATION) continue;
    if (rng.chance(trialChance(p))) passed.push(p);
    else {
      failed.push(p);
      p.approval = clamp(p.approval - 10);
    }
  }
  if (passed.length) {
    const ids = new Set(passed.map((p) => p.id));
    const young = waiting.filter((c) => !isAdult(c) && ((c.motherId != null && ids.has(c.motherId)) || (c.fatherId != null && ids.has(c.fatherId))));
    const all = [...passed, ...young];
    admit(ctx, all, 'trial', passed.length > 1 ? `${passed.length} newcomers passed the tribe's trial and became members.` : `${passed[0].name}, a newcomer, passed the tribe's trial and became a member.`);
  }
  if (failed.length) fact(ctx, { type: 'trial_failed', who: failed.map((p) => p.id), amount: failed.length, tone: 'neutral', text: `${failed.length} ${failed.length === 1 ? 'newcomer' : 'newcomers'} failed the tribe's trial and must wait another year.` });
}
