import type { GameState, Person, Role, Season } from './types';
import { ELDER_AGE, avg, clamp, eff, expressed, fact, has, measured, householdOf, isAdult, isSlave, round1, season, years, type Ctx } from './util';
import { obeys } from './behaviour';
import { reconcile } from './clans';
import { KEPT, spread } from './wealth';
import { isSpecialist, measureCrafts, placeSpecialists, practise } from './crafts';

const FORAGE: Record<Season, number> = { spring: 1.0, summer: 1.35, autumn: 1.3, winter: 0.45 };
const HUNT: Record<Season, number> = { spring: 1.0, summer: 1.0, autumn: 1.1, winter: 0.8 };
const FARM: Record<Season, number> = { spring: 0, summer: 1.0, autumn: 7.5, winter: 0 };

export const foodNeed = (p: Person) => (isAdult(p) ? 1 : 0.6);

/**
 * How hard a person works: industry, scaled by health and age. A slave works for someone else,
 * so their own industry counts for half as much; what makes up the difference is fear.
 */
export function effort(p: Person): number {
  const base = isSlave(p) ? 0.45 + expressed(p, 'industry') / 250 + p.fear / 200 : 0.6 + expressed(p, 'industry') / 125;
  const age = p.role === 'elder' ? 0.4 : p.role === 'child' ? (years(p) >= 10 ? 0.3 : 0) : 1;
  return base * (0.5 + p.health / 200) * age;
}

/** People choose work that suits them, from the work the tribe's policies make available. */
export function assignRoles(ctx: Ctx): void {
  const { s, rng } = ctx;
  const workers = s.people.filter((p) => isAdult(p) && p.age < ELDER_AGE);
  for (const p of s.people) {
    if (!isAdult(p)) p.role = 'child';
    else if (p.age >= ELDER_AGE) p.role = 'elder';
  }
  const fixed = new Set<number>();
  const take = (role: Role, count: number, score: (p: Person) => number) => {
    // Nobody arms a slave: they do not guard, and they do not hunt.
    const ranked = workers.filter((p) => !fixed.has(p.id) && !isSpecialist(p) && !(role === 'guard' && isSlave(p))).sort((a, b) => score(b) + (b.role === role ? 30 : 0) - score(a) - (a.role === role ? 30 : 0) || a.id - b.id);
    for (const p of ranked.slice(0, count)) {
      p.role = role;
      fixed.add(p.id);
    }
  };
  take('guard', Math.round(eff(s, 'guardShare') * workers.length), (p) => expressed(p, 'aggression') + expressed(p, 'boldness'));
  // In a village with food to spare, some do work that feeds nobody directly.
  if (s.era === 'village') {
    placeSpecialists(s, workers, fixed);
    measureCrafts(s);
  }
  if (has(s, 'herds')) take('herd', Math.min(Math.ceil(s.herd / 8) + 1, Math.ceil(workers.length / 4)), (p) => expressed(p, 'industry'));

  const options: { role: Role; weight: (p: Person) => number }[] = [
    { role: 'forage', weight: () => 3 },
    { role: 'hunt', weight: (p) => (isSlave(p) ? 0 : 2 * (s.game / 60) * (0.5 + expressed(p, 'boldness') / 100)) },
    { role: 'craft', weight: (p) => (has(s, 'roaming') ? 0.5 : 1) * (0.5 + expressed(p, 'curiosity') / 100) * Math.max(0.2, 1 + eff(s, 'craftPull')) },
  ];
  if (has(s, 'fishing')) options.push({ role: 'fish', weight: () => 1.5 });
  if (has(s, 'crops')) options.push({ role: 'farm', weight: (p) => (has(s, 'permanent_settlement') ? 4.5 : 3) * (0.5 + expressed(p, 'industry') / 100) });
  const valid = new Set(options.map((o) => o.role));
  for (const p of workers) {
    if (fixed.has(p.id)) continue;
    if (valid.has(p.role) && !(isSlave(p) && p.role === 'hunt') && rng.chance(0.8)) continue;
    p.role = rng.weighted(options, (o) => o.weight(p))!.role;
  }
}

export interface Harvest {
  /** Food each person brought in this quarter. */
  produced: Map<number, number>;
  total: number;
}

export function produce(ctx: Ctx): Harvest {
  const { s, rng } = ctx;
  const now = season(s);
  const produced = new Map<number, number>();
  const by = (role: Role) => s.people.filter((p) => p.role === role);
  const foragers = s.people.filter((p) => p.role === 'forage' || p.role === 'elder' || p.role === 'child');
  const forageWork = foragers.reduce((a, p) => a + effort(p), 0);
  // The land nearby only holds so much: past a point, more foragers find less each.
  const crowd = 1 / (1 + (forageWork / 18) ** 2);
  for (const p of foragers) produced.set(p.id, 2.9 * FORAGE[now] * (1 + eff(s, 'forageYield')) * crowd * effort(p));

  const hunters = by('hunt');
  if (hunters.length) {
    const teamwork = 0.8 + avg(hunters.map((p) => expressed(p, 'cooperation'))) / 250;
    for (const p of hunters) {
      produced.set(p.id, 3.0 * HUNT[now] * (s.game / 70) * (1 + eff(s, 'huntYield')) * teamwork * effort(p));
      if (rng.chance(0.006 * (1 - eff(s, 'huntSafety')))) {
        p.health = clamp(p.health - 30);
        fact(ctx, { type: 'injury', who: [p.id], ref: 'hunting', text: `${p.name} was hurt while hunting.`, tone: 'bad' });
      }
    }
    s.game -= hunters.length * 0.9 * (s.game / 70) * (1 + eff(s, 'gameToll'));
  }
  s.game = round1(clamp(s.game + (100 - s.game) * 0.06 + (has(s, 'roaming') ? 2.5 : 1.5)));

  const fishers = by('fish');
  for (const p of fishers) produced.set(p.id, (now === 'winter' ? 1.2 : 1.8) * (1 / (1 + fishers.length / 15)) * effort(p));

  const cropYield = Math.max(0.2, 1 + eff(s, 'cropYield'));
  for (const p of by('farm')) produced.set(p.id, FARM[now] * cropYield * effort(p));

  const herders = by('herd');
  if (has(s, 'herds')) {
    if (s.herd < 4) s.herd = 4;
    const tended = Math.min(1, (herders.length * 8) / Math.max(1, s.herd));
    const yieldEach = (s.herd * 0.3 * tended) / Math.max(1, herders.length);
    for (const p of herders) produced.set(p.id, yieldEach * (0.7 + effort(p) * 0.3));
    s.herd = Math.round((s.herd + s.herd * 0.07 * tended + 0.5) * 10) / 10;
  }

  const crafted = by('craft').reduce((a, p) => a + 1.2 * effort(p), 0) * (1 + eff(s, 'craft')) + s.people.length * 0.03 + (has(s, 'trade') ? 3 : 0);
  s.materials = round1(s.materials + crafted);
  // In a village, what a maker makes beyond the common need is theirs.
  if (s.era === 'village') for (const p of by('craft')) if (!isSlave(p)) p.wealth = round1(p.wealth + 0.3 * effort(p));

  practise(ctx);

  // Where people leave the work to others, members bring in less. Slaves are not given the choice.
  const slack = eff(s, 'slack');
  if (slack) for (const p of s.people) if (!isSlave(p) && produced.has(p.id)) produced.set(p.id, produced.get(p.id)! * (1 - slack));

  let total = 0;
  for (const v of produced.values()) total += v;
  return { produced, total };
}

/** The share of what they have that a person is inclined to give away. */
export const generosity = (s: GameState, p: Person) => 0.15 + 0.6 * (expressed(p, 'cooperation') / 100) + eff(s, 'generosity');

/** How much of their food a person hands to the tribe. The law asks; the person decides. */
export function shareFraction(ctx: Ctx, p: Person, defiers: number[]): number {
  const { s } = ctx;
  const inclination = generosity(s, p);
  const law = ['communal_pot', 'hunters_share', 'family_stores'].find((id) => has(s, id));
  if (!law) return inclination;
  const required = eff(s, 'share');
  if (obeys(ctx, p)) return required;
  if (inclination * 0.6 < required) defiers.push(p.id);
  return Math.min(required, inclination * 0.6);
}

/** Share, eat, and store what is left. Sets everyone's hunger. */
/** The feast of all clans: every clan at one table in spring, which eases what lies between them and what they hold against you. */
export function holdClanFeast(ctx: Ctx): void {
  const { s } = ctx;
  measured(ctx, ['feast'], () => {
    s.food = round1(s.food - s.people.length * 0.3);
    fact(ctx, { type: 'feast', ref: 'feast_of_clans', tone: 'good', text: 'Every clan sat down together at the feast of all clans.' });
    reconcile(ctx, 10);
  });
}

/** The autumn feast: food spent on everyone eating together, which people credit and which eases what lies between them. */
export function holdFeast(ctx: Ctx): void {
  const { s } = ctx;
  measured(ctx, ['feast'], () => {
    s.food = round1(s.food - s.people.length * 0.3);
    for (const p of s.people) p.approval = clamp(p.approval + 6);
    fact(ctx, { type: 'feast', ref: 'feasts', tone: 'good', text: 'The tribe held its autumn feast.' });
    reconcile(ctx, 6);
  });
}

export function distribute(ctx: Ctx, harvest: Harvest): void {
  const { s } = ctx;
  const foodBefore = s.food;
  const byId = new Map(s.people.map((p) => [p.id, p]));
  const homes = new Map<number, { members: Person[]; store: number }>();
  for (const p of s.people) {
    const h = householdOf(s, p, byId);
    if (!homes.has(h)) homes.set(h, { members: [], store: 0 });
    homes.get(h)!.members.push(p);
  }

  let pool = s.food;
  let sharedTotal = 0;
  const defiers: number[] = [];
  const handedOver: number[] = [];
  const tribute = eff(s, 'tribute');
  const village = s.era === 'village';
  // Whoever holds the land keeps back part of what it gives before any sharing.
  const landKeep = village ? eff(s, 'landKeep') : 0;
  const clanPots = new Map<number, number>();
  let tributePaid = 0;
  for (const p of s.people) {
    let made = harvest.produced.get(p.id) ?? 0;
    if (made <= 0) continue;
    tributePaid += made * tribute;
    made *= 1 - tribute;
    // A slave keeps nothing: everything they gather is the tribe's.
    let share = isSlave(p) ? 1 : p.role === 'child' ? 0 : shareFraction(ctx, p, defiers);
    const fromLand = landKeep > 0 && !isSlave(p) && (p.role === 'farm' || p.role === 'herd');
    if (fromLand) share *= 1 - landKeep;
    if (isSlave(p)) handedOver.push(p.id);
    pool += made * share;
    sharedTotal += made * share;
    // Where the clans hold the land, what is kept back is the clan's, not the household's.
    if (fromLand && eff(s, 'clanLand') && p.clan != null) clanPots.set(p.clan, (clanPots.get(p.clan) ?? 0) + made * (1 - share));
    else homes.get(householdOf(s, p, byId))!.store += made * (1 - share);
  }
  for (const [clan, pot] of clanPots) {
    const theirs = [...homes.values()].filter((h) => h.members.some((p) => isAdult(p) && p.clan === clan));
    const need = theirs.reduce((a, h) => a + h.members.reduce((b, p) => b + foodNeed(p), 0), 0);
    for (const h of theirs) h.store += need > 0 ? (pot * h.members.reduce((b, p) => b + foodNeed(p), 0)) / need : 0;
  }
  // In a village, tribute is the leader's to keep.
  if (village && tributePaid > 0) {
    const leader = byId.get(s.leaderId ?? -1);
    if (leader) leader.wealth = round1(leader.wealth + tributePaid * KEPT);
  }
  if (defiers.length) {
    const law = ['communal_pot', 'hunters_share', 'family_stores'].find((id) => has(s, id))!;
    fact(ctx, { type: 'defiance', ref: law, who: defiers, amount: defiers.length, tone: 'bad', text: `${defiers.length} ${defiers.length === 1 ? 'person' : 'people'} kept back food the sharing law says belongs to the tribe.` });
  }

  if (handedOver.length) fact(ctx, { type: 'slave_labour', who: handedOver, amount: handedOver.length, tone: 'neutral', text: `Everything the tribe's ${handedOver.length} working ${handedOver.length === 1 ? 'slave' : 'slaves'} gathered went to the tribe.` });

  const sharedPct = harvest.total > 0 ? Math.round((sharedTotal / harvest.total) * 100) : 0;
  fact(ctx, { type: 'shared', amount: sharedPct, tone: 'neutral', text: `${sharedPct}% of what people gathered was handed to the tribe; the rest stayed with their own households.` });

  // Households eat from what they kept. Orphans have no household unless the tribe fosters them.
  const got = new Map<number, number>();
  // What is still needed after households have eaten their own: by members, and by slaves.
  const unmet = { free: 0, slave: 0 };
  for (const [id, home] of homes) {
    const need = home.members.reduce((a, p) => a + foodNeed(p), 0);
    const eaten = id === -1 ? 0 : Math.min(need, home.store);
    const keepers = village && id !== -1 ? home.members.filter((p) => isAdult(p) && !isSlave(p)) : [];
    const frac = need > 0 ? eaten / need : 1;
    for (const p of home.members) {
      got.set(p.id, foodNeed(p) * frac);
      unmet[isSlave(p) ? 'slave' : 'free'] += foodNeed(p) * (1 - frac);
    }
    // What a household cannot eat, it gives away only as far as it is inclined to.
    if (id !== -1) {
      const giving = avg(home.members.filter(isAdult).map((p) => generosity(s, p)));
      const over = Math.max(0, home.store - eaten);
      pool += over * giving;
      // What it neither eats nor gives away, it keeps: in a village that is the beginning of wealth.
      if (keepers.length) spread(keepers, over * (1 - giving) * KEPT);
    }
  }
  // The tribe's food makes up what households lack. Where slaves eat last, members are filled first.
  const top = { free: 1, slave: 1 };
  if (eff(s, 'slavesLast')) {
    const toFree = Math.min(pool, unmet.free);
    top.free = unmet.free > 0 ? toFree / unmet.free : 1;
    const toSlaves = Math.min(pool - toFree, unmet.slave);
    top.slave = unmet.slave > 0 ? toSlaves / unmet.slave : 1;
    pool -= toFree + toSlaves;
  } else {
    const all = unmet.free + unmet.slave;
    const fromPool = Math.min(pool, all);
    top.free = top.slave = all > 0 ? fromPool / all : 1;
    pool -= fromPool;
  }

  // A household still short after the common store has given what it can falls back on what it has put by.
  const own = new Map<number, number>();
  if (village) {
    for (const [id, home] of homes) {
      if (id === -1) continue;
      const keepers = home.members.filter((p) => isAdult(p) && !isSlave(p));
      const short = home.members.reduce((a, p) => a + (foodNeed(p) - got.get(p.id)!) * (1 - top[isSlave(p) ? 'slave' : 'free']), 0);
      if (!keepers.length || short <= 0.01) continue;
      const drawn = short - spread(keepers, -short);
      for (const p of home.members) own.set(p.id, drawn / short);
    }
  }

  let fedSum = 0;
  let eatenTotal = 0;
  for (const p of s.people) {
    const need = foodNeed(p);
    const fromStore = top[isSlave(p) ? 'slave' : 'free'];
    const have = got.get(p.id)! + (need - got.get(p.id)!) * (fromStore + (1 - fromStore) * (own.get(p.id) ?? 0));
    const f = clamp(have / need, 0, 1);
    eatenTotal += have;
    fedSum += f;
    p.hunger = Math.round(clamp(p.hunger * 0.45 + (1 - f) * 75));
  }

  let spoilRate = clamp(0.35 + eff(s, 'spoilage'), 0.05, 1);
  let kept = pool * (1 - spoilRate);
  if (has(s, 'roaming')) kept = Math.min(kept, s.people.length * 1.0);
  const spoiled = pool - kept;
  s.food = round1(kept);
  s.lastFed = Math.round((fedSum / Math.max(1, s.people.length)) * 100) / 100;
  s.lastProduction = round1(harvest.total);
  s.lastConsumption = round1(eatenTotal);

  fact(ctx, {
    type: 'food', amount: s.lastProduction, tone: 'neutral', impact: { food: Math.round(s.food - foodBefore) },
    text: `The tribe brought in ${Math.round(harvest.total)} food and ate ${Math.round(eatenTotal)}; ${Math.round(spoiled)} spoiled or was left behind, and ${Math.round(s.food)} is stored.`,
  });
  const hungry = s.people.filter((p) => p.hunger > 30).map((p) => p.id);
  if (hungry.length) {
    const text = s.lastFed < 0.9 ? `There was not enough to eat. ${hungry.length} people are going hungry.` : `There was enough food, but it did not reach everyone. ${hungry.length} ${hungry.length === 1 ? 'person is' : 'people are'} going hungry.`;
    fact(ctx, { type: 'hunger', who: hungry, amount: hungry.length, tone: 'bad', text });
  }

  if (has(s, 'feasts') && season(s) === 'autumn' && s.food >= s.people.length * 0.8) holdFeast(ctx);
  if (has(s, 'feast_of_clans') && season(s) === 'spring' && s.food >= s.people.length * 0.8) holdClanFeast(ctx);
  if (has(s, 'trade') && s.lastFed < 0.9 && s.materials >= 5) {
    s.materials = round1(s.materials - 5);
    s.food = round1(s.food + 6);
    fact(ctx, { type: 'trade', ref: 'trade', tone: 'neutral', impact: { materials: -5, food: 6 }, text: 'The tribe traded materials to its neighbours for food.' });
  }
}
