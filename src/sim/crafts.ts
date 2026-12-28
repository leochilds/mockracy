import { dealing, friends } from './neighbours';
import type { GameState, Person, Role, TraitName } from './types';
import { ELDER_AGE, clamp, eff, expressed, fact, has, isAdult, isSlave, measured, person, round1, type Ctx } from './util';

/** Work that feeds nobody directly: a village keeps as many of these as its stores allow. */
export const CRAFTS = ['toolmaker', 'potter', 'healer', 'trader'] as const;
export type Craft = (typeof CRAFTS)[number];
export const isSpecialist = (p: Person) => (CRAFTS as readonly string[]).includes(p.role);

/** The most of its workers a village will keep as specialists, however full the stores. */
export const MOST = 0.12;
/** Food in store that carries one specialist. */
export const CARRIES = 25;
/** Skill gained by a season at the work. */
export const PRACTICE = 2;
/** What a child can learn at a parent's side, as a share of the parent's skill; and with an apprenticeship. */
export const AT_THEIR_SIDE = 0.3;
export const APPRENTICED = 0.6;
/** Neighbours with this much against the village do not trade with it. */
export const NO_TRADE = 60;

const SUITS: Record<Craft, [TraitName, TraitName]> = {
  toolmaker: ['curiosity', 'industry'],
  potter: ['industry', 'conformity'],
  healer: ['cooperation', 'curiosity'],
  trader: ['boldness', 'curiosity'],
};

/** The crafts this village can keep now. Traders need someone to trade with. */
export function craftsKept(s: GameState): Craft[] {
  if (s.era !== 'village' || !eff(s, 'specialists')) return [];
  return CRAFTS.filter((c) => c !== 'trader' || (has(s, 'trade') && (s.neighbours.length ? dealing(s).length > 0 : s.enmity < NO_TRADE)));
}

/** How many specialists the village can carry: a share of its workers, and no more than its stores will feed. */
export function specialistPlaces(s: GameState, workers: number): number {
  if (!craftsKept(s).length) return 0;
  return Math.max(0, Math.min(Math.floor(workers * MOST), Math.floor(s.food / CARRIES)));
}

/** How much someone is worth at their craft: half a hand untrained, a hand and a half at full skill. */
export const hand = (p: Person) => 0.5 + p.skill / 100;

/**
 * Give out the specialists' places before other work is chosen. Whoever holds a place keeps it;
 * a place that opens goes to whoever was raised to the craft, then to whoever it suits. No chance
 * is involved. Returns the people placed.
 */
export function placeSpecialists(s: GameState, workers: Person[], taken: Set<number>): void {
  const kinds = craftsKept(s);
  const places = specialistPlaces(s, workers.length);
  const want = new Map<Craft, number>(kinds.map((c) => [c, 0]));
  for (let i = 0; i < places; i++) want.set(kinds[i % kinds.length], want.get(kinds[i % kinds.length])! + 1);
  for (const craft of kinds) {
    const [a, b] = SUITS[craft];
    const holders = workers.filter((p) => p.role === craft && !isSlave(p));
    // Where a craft is kept in the clan, only kin of those who practise it may take it up.
    const clans = eff(s, 'craftsInClan') ? new Set<number | null>(holders.map((p) => p.clan).filter((c) => c != null)) : null;
    const score = (p: Person) => (p.role === craft ? 1000 : 0) + (p.craft === craft ? 100 + p.skill : 0) + (expressed(p, a) + expressed(p, b)) / 4;
    const open = workers
      .filter((p) => !taken.has(p.id) && !isSlave(p) && p.status !== 'newcomer' && (p.role === craft || !(CRAFTS as readonly string[]).includes(p.role)))
      .filter((p) => p.role === craft || !clans || !clans.size || clans.has(p.clan))
      .sort((x, y) => score(y) - score(x) || x.id - y.id);
    for (const p of open.slice(0, want.get(craft)!)) {
      if (p.craft !== craft) {
        p.craft = craft;
        p.skill = 0;
      }
      p.role = craft;
      taken.add(p.id);
    }
  }
}

/** What the village's specialists amount to, for every hundred people: read once a season, used by every rule that asks. */
export function measureCrafts(s: GameState): void {
  const per = (craft: Craft) => {
    const sum = s.people.filter((p) => p.role === craft).reduce((a, p) => a + hand(p), 0);
    return Math.round((sum / Math.max(1, s.people.length)) * 1000) / 10;
  };
  s.crafts = { tools: per('toolmaker'), pots: per('potter'), healing: per('healer'), trade: per('trader') };
}

/** What a trader brings home in a season, in materials. */
export const traderTakings = (s: GameState, p: Person) => 1.5 * hand(p) * (1 + eff(s, 'market')) * (1 + 0.25 * friends(s).length);

/** A season at the work: skill grows, goods are made and traded, and children learn at a parent's side. */
export function practise(ctx: Ctx): void {
  const { s } = ctx;
  const at = s.people.filter(isSpecialist);
  if (!at.length) return;
  let brought = 0;
  for (const p of at) {
    p.skill = clamp(p.skill + PRACTICE);
    // What they make beyond the common need is theirs.
    p.wealth = round1(p.wealth + (p.role === 'trader' ? 0.8 : p.role === 'healer' ? 0.3 : 0.5) * hand(p) * (1 + eff(s, 'market')));
    if (p.role === 'trader') brought += traderTakings(s, p);
  }
  if (brought > 0) {
    measured(ctx, ['traders'], () => {
      s.materials = round1(s.materials + brought);
      fact(ctx, { type: 'traders', amount: round1(brought), who: at.filter((p) => p.role === 'trader').map((p) => p.id), tone: 'good', text: `The tribe's traders brought back ${round1(brought)} in materials from the neighbours.` });
    });
  }
  // A child of ten or more picks up a parent's craft, up to a share of what the parent knows.
  const share = eff(s, 'apprentice') ? APPRENTICED : AT_THEIR_SIDE;
  for (const child of s.people) {
    if (child.age < 40 || child.age >= ELDER_AGE || isSpecialist(child) || isSlave(child)) continue;
    const parent = [person(s, child.motherId), person(s, child.fatherId)].filter((q): q is Person => !!q && isSpecialist(q)).sort((x, y) => y.skill - x.skill)[0];
    if (!parent) continue;
    if (child.craft !== parent.role) {
      if (child.craft && child.skill > parent.skill * share) continue;
      child.craft = parent.role as Craft;
      child.skill = Math.min(child.skill, 0);
    }
    child.skill = Math.min(Math.round(parent.skill * share), child.skill + (eff(s, 'apprentice') ? 2 : 1));
  }
}

/** Workers who gather nothing, in every hundred: specialists, makers and guards. */
export function idleShare(s: GameState): number {
  const workers = s.people.filter((p) => isAdult(p) && p.age < ELDER_AGE);
  return workers.length ? Math.round((workers.filter((p) => isSpecialist(p) || p.role === 'guard' || p.role === 'craft').length / workers.length) * 100) : 0;
}
