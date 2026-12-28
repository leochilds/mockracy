import { clanById, clanMembers, resent, wrong } from './clans';
import type { GameState, Person } from './types';
import { clamp, eff, expressed, fact, has, isAdult, isFree, isSlave, measured, person, round1, season, type Ctx } from './util';

/** What is put by wastes: this share of it is lost each season. */
export const WASTE = 0.02;
/** How much of a surplus a household manages to keep as lasting goods. */
export const KEPT = 0.9;
/** Below this the gap between rich and poor is not something people act on. */
export const GAP_FELT = 15;
/** At or past this the poor steal from the rich and the poorest clan resents it. */
export const GAP_WIDE = 40;

/** Those who can hold wealth: grown people who are not owned. */
export const holders = (s: GameState) => s.people.filter((p) => isAdult(p) && !isSlave(p));
export const totalWealth = (s: GameState) => round1(s.people.reduce((a, p) => a + p.wealth, 0));

/** Add to (or take from) what a set of people hold, in equal shares. Returns what could not be taken. */
export function spread(people: Person[], amount: number): number {
  if (!people.length) return amount;
  if (amount >= 0) {
    for (const p of people) p.wealth = round1(p.wealth + amount / people.length);
    return 0;
  }
  const have = people.reduce((a, p) => a + p.wealth, 0);
  const take = Math.min(have, -amount);
  for (const p of people) p.wealth = round1(Math.max(0, p.wealth - (have > 0 ? (take * p.wealth) / have : 0)));
  return -amount - take;
}

/**
 * Where someone stands against what people here hold on average: -1 with nothing, 0 with the
 * average, 1 with twice it or more. A child stands where its mother does. Zero for everyone where
 * there is no gap to speak of: what nobody holds divides nobody.
 */
export function standing(s: GameState, p: Person): number {
  if (s.wealth.gap < GAP_FELT) return 0;
  const of = isAdult(p) ? p : (person(s, p.motherId) ?? person(s, p.fatherId) ?? p);
  return clamp((of.wealth - s.wealth.mean) / Math.max(1, s.wealth.mean), -1, 1);
}

/**
 * How unevenly wealth is held, 0 (everyone holds the same) to 100 (one person holds everything):
 * the Gini coefficient of what grown people hold. Zero while there is hardly anything to hold.
 */
export function gapOf(s: GameState): number {
  const held = holders(s).map((p) => p.wealth).sort((a, b) => a - b);
  const total = held.reduce((a, b) => a + b, 0);
  if (held.length < 5 || total < held.length * 0.5) return 0;
  let weighted = 0;
  held.forEach((w, i) => (weighted += (i + 1) * w));
  return Math.round(clamp(((2 * weighted) / (held.length * total) - (held.length + 1) / held.length) * 100));
}

/** The share of everything held by the richest fifth, as a percentage. */
export function topShare(s: GameState): number {
  const held = holders(s).map((p) => p.wealth).sort((a, b) => b - a);
  const total = held.reduce((a, b) => a + b, 0);
  return total > 0 ? Math.round((held.slice(0, Math.max(1, Math.round(held.length / 5))).reduce((a, b) => a + b, 0) / total) * 100) : 0;
}

/** Read the spread of wealth off the people. Stored so that rules can ask where someone stands cheaply. */
export function measureWealth(s: GameState): void {
  const held = holders(s);
  s.wealth = { gap: gapOf(s), mean: round1(held.reduce((a, p) => a + p.wealth, 0) / Math.max(1, held.length)) };
}

/** What someone held passes on when they die: to their partner, and otherwise as the village's custom says. */
export function inherit(ctx: Ctx, dead: Person): void {
  const { s } = ctx;
  const left = dead.wealth;
  if (left <= 0) return;
  dead.wealth = 0;
  const partner = person(s, dead.partnerId);
  if (partner && !isSlave(partner)) {
    partner.wealth = round1(partner.wealth + left);
    return;
  }
  const children = s.people.filter((p) => (p.motherId === dead.id || p.fatherId === dead.id) && !isSlave(p)).sort((a, b) => b.age - a.age || a.id - b.id);
  const kin = dead.clan != null ? clanMembers(s, dead.clan).filter((p) => p.id !== dead.id) : [];
  const tell = (heirs: Person[], text: string) => left >= 5 && fact(ctx, { type: 'inherited', who: heirs.map((p) => p.id), amount: Math.round(left), tone: 'neutral', text });
  if (has(s, 'inherit_village') || (!children.length && !kin.length)) {
    s.food = round1(s.food + left);
    return void (left >= 5 && fact(ctx, { type: 'inherited', ref: 'village', who: [], amount: Math.round(left), impact: { food: Math.round(left) }, tone: 'neutral', text: `What ${dead.name} held, worth ${Math.round(left)}, went to the common store.` }));
  }
  if (has(s, 'inherit_clan') && kin.length) {
    spread(kin, left);
    return void tell([], `What ${dead.name} held, worth ${Math.round(left)}, was shared out among ${clanById(s, dead.clan)!.name}.`);
  }
  if (!children.length) {
    spread(kin, left);
    return void tell([], `${dead.name} left no children. What they held, worth ${Math.round(left)}, went to their clan.`);
  }
  if (has(s, 'inherit_eldest')) {
    children[0].wealth = round1(children[0].wealth + left);
    return void tell([children[0]], `${children[0].name}, the eldest, inherited everything ${dead.name} held, worth ${Math.round(left)}.`);
  }
  spread(children, left);
  tell(children, `What ${dead.name} held, worth ${Math.round(left)}, was split among ${children.length === 1 ? 'their child' : `their ${children.length} children`}.`);
}

/** In winter the common store gives to the households with least. */
export function winterGifts(ctx: Ctx): void {
  const { s } = ctx;
  const all = holders(s).filter(isFree).sort((a, b) => a.wealth - b.wealth || a.id - b.id);
  const poorest = all.slice(0, Math.ceil(all.length / 4));
  const cost = Math.round(poorest.length * 2);
  if (!poorest.length || s.food < cost * 2) return;
  measured(ctx, ['gifts'], () => {
    s.food = round1(s.food - cost);
    for (const p of poorest) {
      p.wealth = round1(p.wealth + 2);
      p.approval = clamp(p.approval + 4);
    }
    fact(ctx, { type: 'gifts', ref: 'winter_gifts', who: poorest.map((p) => p.id), amount: cost, tone: 'good', text: `The common store gave ${cost} food to the ${poorest.length} people with least.` });
  });
}

/** Each season: what is put by wastes a little, couples hold together, the levy is taken, and the gap is measured. */
export function tendWealth(ctx: Ctx): void {
  const { s } = ctx;
  if (s.era !== 'village') return;
  const byId = new Map(s.people.map((p) => [p.id, p]));
  for (const p of s.people) {
    if (isSlave(p)) p.wealth = 0;
    else if (p.wealth > 0) p.wealth = round1(p.wealth * (1 - WASTE));
  }
  // A couple hold what they have together.
  for (const p of s.people) {
    const partner = p.partnerId != null ? byId.get(p.partnerId) : undefined;
    if (!partner || partner.id < p.id || isSlave(p) || isSlave(partner) || p.wealth === partner.wealth) continue;
    const each = (p.wealth + partner.wealth) / 2;
    p.wealth = round1(each);
    partner.wealth = round1(each);
  }
  measureWealth(s);

  const levy = eff(s, 'levy');
  if (levy > 0) {
    // Taken only from what a person holds beyond the ordinary.
    const line = s.wealth.mean * 2;
    let taken = 0;
    for (const p of holders(s)) {
      if (p.wealth <= line) continue;
      const due = round1((p.wealth - line) * levy);
      p.wealth = round1(p.wealth - due);
      taken += due;
    }
    if (taken >= 1) {
      s.food = round1(s.food + taken);
      fact(ctx, { type: 'levy', ref: 'store_levy', amount: Math.round(taken), impact: { food: Math.round(taken) }, tone: 'neutral', text: `The levy took ${Math.round(taken)} from those who hold most, for the common store.` });
    }
  }
  if (eff(s, 'gifts') && season(s) === 'winter') winterGifts(ctx);
  measureWealth(s);

  // The clan with least, where some hold much more than others, holds it against whoever lets it be so.
  if (s.wealth.gap >= GAP_FELT && s.clans.length >= 2) {
    const perHead = (id: number) => {
      const grown = clanMembers(s, id);
      return grown.length ? grown.reduce((a, p) => a + p.wealth, 0) / grown.length : 0;
    };
    const mean = s.wealth.mean;
    const poorest = s.clans.map((c) => ({ c, w: perHead(c.id) })).sort((a, b) => a.w - b.w || a.c.id - b.c.id)[0];
    if (poorest.w < mean * 0.5) resent(ctx, poorest.c, 1.5, 'they are the poorest of the clans');
  }
}

/** How much less a poor person thinks of the government for the gap: more the wider it is, less the more they accept how things are. */
export function envy(s: GameState, p: Person): number {
  const at = standing(s, p);
  if (at >= 0) return 0;
  return s.wealth.gap * 0.15 * -at * (1.3 - expressed(p, 'conformity') / 100);
}
