import { GOVERNANCE, VILLAGE_GOVERNANCE } from '../content/governance';
import { POLICY_BY_ID } from '../content/policies';
import { AGGRIEVED, clanById, clanMembers, clansBySize, wrong } from './clans';
import { householdOf, isAdult, isFree, isSlave } from './util';
import { spread } from './wealth';
import type { GameState, GovernanceId, Person } from './types';
import { avg, clamp, expressed, fact, has, inEra, measured, members, person, round1, type Ctx } from './util';

/** The form of village government each way of ruling a tribe leads most naturally to. */
export const SUCCESSOR: Partial<Record<GovernanceId, GovernanceId>> = { elder: 'council', leader: 'giver', strongest: 'chief' };

/** What having been ruled a certain way is worth to the form that follows from it. */
export const HERITAGE = 12;
/** What it is worth to the leader's own kin that the leader's line should rule. */
export const OWN_LINE = 15;
/** What a clan holds against a government formed against its wishes. */
export const OVERRULED = 10;

/** How welcome one person would find a form of village government: by how the tribe was ruled, how it lives now, and their own nature. */
export function welcomeOf(s: GameState, p: Person, form: GovernanceId): number {
  const t = (name: 'conformity' | 'cooperation' | 'boldness' | 'curiosity' | 'aggression') => expressed(p, name) - 50;
  const heritage = s.heritage ?? s.governance;
  let v = heritage && SUCCESSOR[heritage] === form ? HERITAGE : 0;
  if (form === 'chief') {
    v += t('conformity') * 0.2 - t('boldness') * 0.1;
    if (has(s, 'tribute')) v += 6;
    const leader = person(s, s.leaderId);
    if (leader?.clan != null && leader.clan === p.clan) v += OWN_LINE;
  }
  if (form === 'council') {
    v += t('cooperation') * 0.15 + t('conformity') * 0.05;
    if (has(s, 'council')) v += 8;
    if (has(s, 'assembly')) v += 6;
  }
  if (form === 'giver') {
    v += t('cooperation') * 0.1 + t('curiosity') * 0.1;
    if (has(s, 'feasts')) v += 6;
    if (has(s, 'communal_pot')) v += 4;
  }
  return v;
}

export interface Welcome {
  form: GovernanceId;
  /** How welcome the members find it on average. */
  score: number;
  /** The clans that would rather have this form than either of the others. */
  clans: number[];
}

const best = (score: (form: GovernanceId) => number): GovernanceId =>
  VILLAGE_GOVERNANCE.map((g) => g.id).reduce((a, b) => (score(b) > score(a) ? b : a));

/** The form a clan would rather have: the one its members find most welcome. */
export const clanWish = (s: GameState, clan: number): GovernanceId => best((form) => avg(clanMembers(s, clan).map((p) => welcomeOf(s, p, form))));

/** How welcome each form of village government would be, most welcome first. */
export function welcome(s: GameState): Welcome[] {
  const grown = members(s);
  const wishes = s.clans.map((c) => [c.id, clanWish(s, c.id)] as const);
  return VILLAGE_GOVERNANCE
    .map((g, i) => ({ form: g.id, i, score: round1(avg(grown.map((p) => welcomeOf(s, p, g.id)))), clans: wishes.filter(([, w]) => w === g.id).map(([id]) => id) }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map(({ form, score, clans }) => ({ form, score, clans }));
}

/** The grown people of the leader's household who can hold wealth. */
export function leadersHousehold(s: GameState): Person[] {
  const leader = person(s, s.leaderId);
  if (!leader) return [];
  const byId = new Map(s.people.map((p) => [p.id, p]));
  const home = householdOf(s, leader, byId);
  return s.people.filter((p) => isAdult(p) && !isSlave(p) && householdOf(s, p, byId) === home);
}

/** Who would lead a village under each form, leaving one person out. */
export function pickVillageLeader(s: GameState, form: GovernanceId, except: number | null = null): Person | undefined {
  const grown = members(s).filter((p) => p.id !== except);
  if (!grown.length) return undefined;
  if (form === 'chief') {
    // The named heir, then a grown child of the old chief within the ruling clan, then the clan's oldest.
    const heir = person(s, s.heirId);
    if (heir && heir.id !== except && isFree(heir) && isAdult(heir)) return heir;
    const line = grown.filter((p) => p.clan === s.rulingClan);
    const pool = line.length ? line : grown;
    return pool.reduce((a, b) => (b.age > a.age ? b : a));
  }
  if (form === 'council') {
    // The head whose clan holds least against the government; among equals, the head of the largest.
    const heads = clansBySize(s)
      .filter((c) => c.headId !== except && person(s, c.headId))
      .sort((a, b) => a.grievance - b.grievance);
    return (heads.length ? person(s, heads[0].headId) : undefined) ?? grown.reduce((a, b) => (b.age > a.age ? b : a));
  }
  // The giver: whoever holds most. Among equals the present leader, then the elder.
  return grown.reduce((a, b) => (b.wealth > a.wealth || (b.wealth === a.wealth && a.id !== s.leaderId && (b.id === s.leaderId || b.age > a.age)) ? b : a));
}

/** Who would lead first if the village took this form now. Under the chief's line the present leader stays. */
export function wouldLead(s: GameState, form: GovernanceId): Person | undefined {
  const old = person(s, s.leaderId);
  return form === 'chief' && old && isFree(old) ? old : pickVillageLeader(s, form);
}

/**
 * Who follows a chief: their nearest grown kin within the ruling clan. A child first (the eldest),
 * then a brother or sister, then a sister's or brother's child. Nobody, if there is no such person:
 * then the clan's oldest takes it, and the other clans dispute it.
 */
export function heirOf(s: GameState): Person | undefined {
  const leader = person(s, s.leaderId);
  if (s.governance !== 'chief' || !leader) return undefined;
  const fit = (p: Person) => p.id !== leader.id && isAdult(p) && isFree(p) && p.clan === s.rulingClan;
  const eldest = (list: Person[]) => (list.length ? list.reduce((a, b) => (b.age > a.age ? b : a)) : undefined);
  const childOf = (parent: Person) => (p: Person) => p.motherId === parent.id || p.fatherId === parent.id;
  const sibling = (p: Person) => (leader.motherId != null && p.motherId === leader.motherId) || (leader.fatherId != null && p.fatherId === leader.fatherId);
  const kin = s.people.filter(fit);
  const siblings = s.people.filter((p) => p.id !== leader.id && sibling(p));
  return eldest(kin.filter(childOf(leader))) ?? eldest(kin.filter(sibling)) ?? eldest(kin.filter((p) => siblings.some((sib) => childOf(sib)(p))));
}

/** The village decides how it will be governed. What it was, and what its clans wanted, decide how that is taken. */
export function chooseVillageGovernance(ctx: Ctx, form: GovernanceId): void {
  const { s } = ctx;
  const def = GOVERNANCE[form];
  measured(ctx, ['governance_chosen'], () => {
    const ranked = welcome(s);
    const scores = (p: Person) => VILLAGE_GOVERNANCE.map((g) => [g.id, welcomeOf(s, p, g.id)] as const);
    // People take it as they would have chosen: glad of what they wanted, sore at what they did not.
    for (const p of members(s)) {
      const all = scores(p);
      const mine = all.find(([id]) => id === form)![1];
      const other = Math.max(...all.filter(([id]) => id !== form).map(([, v]) => v));
      p.approval = clamp(Math.round(p.approval + clamp((mine - other) / 2, -8, 8)));
    }
    const wishes = s.clans.map((c) => [c.id, clanWish(s, c.id)] as const);
    s.heritage ??= s.governance;
    s.governance = form;
    // What only the old form of government allowed goes with it.
    s.policies = s.policies.filter((id) => !POLICY_BY_ID[id]?.requires?.governance || POLICY_BY_ID[id].requires!.governance!.includes(form));
    // Who leads.
    const first = wouldLead(s, form);
    s.leaderId = first?.id ?? null;
    s.rulingClan = form === 'chief' ? (first?.clan ?? null) : null;
    s.heirId = heirOf(s)?.id ?? null;
    s.largesse = form === 'giver' ? 0.5 : 0;
    s.lowApprovalStreak = 0;
    // A government formed against the grain starts with less to spend, and with clans that remember.
    const short = Math.max(0, ranked[0].score - ranked.find((w) => w.form === form)!.score);
    s.authority = round1(clamp(s.authority - short, 0, def.authorityCap));
    const leader = person(s, s.leaderId);
    const against = wishes.filter(([, wish]) => wish !== form).map(([id]) => id);
    fact(ctx, {
      type: 'governance_chosen', ref: form, who: leader ? [leader.id] : [], tone: 'neutral',
      text: `${def.name}. ${leader?.name ?? 'Nobody'} now ${form === 'chief' ? 'rules, and their kin after them' : form === 'council' ? 'speaks for the heads of the clans' : 'leads, for as long as they have the most to give'}.`
        + (s.clans.length ? ` ${s.clans.length - against.length} of ${s.clans.length} clans wanted it so.` : '')
        + (short >= 1 ? ` It was not what most people looked for, and cost ${Math.round(short)} authority.` : ''),
    });
    for (const id of against) wrong(ctx, id, OVERRULED, `the village is governed by ${inEra(s, def.name).replace(/^The /, 'the ').replace(/^Council/, 'a council')}, which they did not want`);
  });
  s.phase = 'playing';
}

/** What a giver is looked to for each season, for every member: this much of what they hold. */
export const LOOKED_FOR = 0.1;
/** The most of its wealth a giver's household will part with in a season. */
export const OPEN_HAND = 0.25;
/** The share of what each household holds that it brings to the giver's table each season. */
export const BROUGHT = 0.03;

/**
 * Under the giver of feasts: households bring gifts to the leader, and the leader's household gives
 * to those with least. How fully it met what was looked for is `state.largesse`, which is where the
 * giver's authority and much of their welcome come from.
 */
export function giveLargesse(ctx: Ctx): void {
  const { s } = ctx;
  if (s.governance !== 'giver') return;
  const home = leadersHousehold(s);
  if (!home.length) return;
  const ids = new Set(home.map((p) => p.id));
  const others = s.people.filter((p) => isAdult(p) && !isSlave(p) && !ids.has(p.id));
  measured(ctx, ['largesse'], () => {
    // Gifts come in.
    let brought = 0;
    for (const p of others) {
      const gift = p.wealth * BROUGHT;
      p.wealth = round1(p.wealth - gift);
      brought += gift;
    }
    spread(home, brought);
    // And go out again, to those who hold least.
    const held = home.reduce((a, p) => a + p.wealth, 0);
    const looked = Math.max(1, members(s).length * LOOKED_FOR);
    const given = Math.min(looked, held * OPEN_HAND);
    spread(home, -given);
    const poorest = [...others].sort((a, b) => a.wealth - b.wealth || a.id - b.id).slice(0, Math.max(1, Math.ceil(others.length / 3)));
    spread(poorest, given);
    const now = clamp(given / looked, 0, 1);
    // A giver is judged on the last few seasons, not on one.
    s.largesse = Math.round((s.largesse + (now - s.largesse) * 0.5) * 100) / 100;
    const leader = person(s, s.leaderId)!;
    fact(ctx, {
      type: 'largesse', who: [leader.id], amount: round1(given), tone: now >= 0.6 ? 'good' : now >= 0.3 ? 'neutral' : 'bad',
      text: given < 0.5
        ? `${leader.name}'s household had nothing to give this season. A giver who does not give is not looked to for long.`
        : `${leader.name}'s household gave away ${round1(given)} of what it held to those with least${now >= 0.95 ? ', all that was looked for' : `, ${Math.round(now * 100)}% of what was looked for`}.`,
    });
  });
}

/** A member rich enough to out-give a giver who has run short, if there is one. */
export function richerRival(s: GameState): Person | undefined {
  if (s.governance !== 'giver' || s.largesse >= 0.5) return undefined;
  const home = new Set(leadersHousehold(s).map((p) => p.id));
  const mine = Math.max(0, ...leadersHousehold(s).map((p) => p.wealth));
  const rivals = members(s).filter((p) => !home.has(p.id) && p.wealth >= 10 && p.wealth > mine * 1.5);
  return rivals.length ? rivals.reduce((a, b) => (b.wealth > a.wealth ? b : a)) : undefined;
}

/** Whoever has the standing to put the village's asks to its government. */
export function speakerFor(s: GameState): Person | undefined {
  if (s.governance === 'chief' || s.governance === 'council') {
    const leader = person(s, s.leaderId);
    const other = clansBySize(s).find((c) => c.id !== (s.governance === 'chief' ? s.rulingClan : leader?.clan) && person(s, c.headId) && c.headId !== s.leaderId);
    if (other) return person(s, other.headId);
  }
  return undefined;
}

/** How much of the council's support each clan gives: all of it while content, none once it is aggrieved past this. */
export const WITHHELD = 60;
export const councilSupport = (s: GameState) => (s.clans.length ? avg(s.clans.map((c) => 1 - clamp(c.grievance / WITHHELD, 0, 1))) : 0);
export const contentClans = (s: GameState) => s.clans.filter((c) => c.grievance < AGGRIEVED).length;
export { clanById };
