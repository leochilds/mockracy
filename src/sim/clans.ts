import type { Clan, GameState, Person } from './types';
import { avg, clamp, eff, expressed, fact, isAdult, isFree, person, round1, years, type Ctx } from './util';

/** Bad blood at or past this is a feud: it is told, and can come before the government. */
export const FEUD = 40;
/** A grievance at or past this is told, and shows in how the clan behaves. */
export const AGGRIEVED = 40;
/** A clan is founded with at least this many people. */
export const CLAN_MIN = 10;
/** A village has at most this many clans. */
export const CLAN_MAX = 7;
/** This many people without a clan found one of their own. */
export const UNATTACHED = 30;

export const clanOf = (s: GameState, p: Person | undefined): Clan | undefined => (p?.clan == null ? undefined : s.clans.find((c) => c.id === p.clan));
export const clanById = (s: GameState, id: number | null | undefined): Clan | undefined => (id == null ? undefined : s.clans.find((c) => c.id === id));
/** Everyone of a clan, children included. */
export const clanPeople = (s: GameState, id: number) => s.people.filter((p) => p.clan === id);
/** The grown members of a clan: those whose opinion counts. */
export const clanMembers = (s: GameState, id: number) => s.people.filter((p) => p.clan === id && isAdult(p) && isFree(p));
/** Clans from largest to smallest. */
export const clansBySize = (s: GameState) => s.clans.map((c) => ({ clan: c, size: clanPeople(s, c.id).length })).sort((a, b) => b.size - a.size || a.clan.id - b.clan.id).map((x) => x.clan);

const key = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`);
/** How much bad blood there is between two clans, 0 to 100. */
export const badBlood = (s: GameState, a: number, b: number) => (a === b ? 0 : (s.feuds[key(a, b)] ?? 0));
/** The clan this one has most against, and how much. */
export function worstFeud(s: GameState, id: number): { with: number; level: number } | null {
  let best: { with: number; level: number } | null = null;
  for (const c of s.clans) {
    const level = badBlood(s, id, c.id);
    if (level > 0 && (!best || level > best.level)) best = { with: c.id, level };
  }
  return best;
}
/** Every pair of clans with bad blood between them, worst first. */
export function quarrels(s: GameState): { a: Clan; b: Clan; level: number }[] {
  const out: { a: Clan; b: Clan; level: number }[] = [];
  for (const [k, level] of Object.entries(s.feuds)) {
    const [x, y] = k.split(':').map(Number);
    const a = clanById(s, x);
    const b = clanById(s, y);
    if (a && b && level > 0) out.push({ a, b, level });
  }
  return out.sort((p, q) => q.level - p.level || p.a.id - q.a.id || p.b.id - q.b.id);
}
/** Couples with one partner in each clan: what ties two clans together. */
export const marriageTies = (s: GameState, a: number, b: number) =>
  s.people.filter((p) => p.clan === a && p.partnerId != null && person(s, p.partnerId)?.clan === b).length;

/** Change the bad blood between two clans, telling the village when a feud begins or ends. */
export function stir(ctx: Ctx, a: number, b: number, amount: number): void {
  const { s } = ctx;
  if (a === b || !clanById(s, a) || !clanById(s, b)) return;
  const k = key(a, b);
  const before = s.feuds[k] ?? 0;
  const after = clamp(Math.round((before + amount) * 10) / 10);
  if (after <= 0) delete s.feuds[k];
  else s.feuds[k] = after;
  const [x, y] = [clanById(s, a)!, clanById(s, b)!];
  if (before < FEUD && after >= FEUD) fact(ctx, { type: 'feud_began', ref: k, tone: 'bad', text: `There is a feud between ${x.name} and ${y.name}.` });
  if (before >= FEUD && after < FEUD / 2) fact(ctx, { type: 'feud_ended', ref: k, tone: 'good', text: `The feud between ${x.name} and ${y.name} has cooled.` });
}

/** A clan has been wronged, as it sees it, by the government. It remembers what for. */
export function wrong(ctx: Ctx, id: number | null | undefined, amount: number, why: string): void {
  const { s } = ctx;
  const c = clanById(s, id);
  if (!c || amount <= 0) return;
  const before = c.grievance;
  c.grievance = clamp(Math.round((c.grievance + amount) * 10) / 10);
  c.wrongs = [{ text: why, quarter: s.quarter }, ...c.wrongs.filter((w) => w.text !== why)].slice(0, 4);
  if (before < AGGRIEVED && c.grievance >= AGGRIEVED) fact(ctx, { type: 'clan_aggrieved', ref: String(c.id), who: c.headId != null ? [c.headId] : [], tone: 'bad', text: `${c.name} hold a grievance against your government: ${why}.` });
}

/** A clan's grievance eases. */
export function soothe(ctx: Ctx, id: number | null | undefined, amount: number): void {
  const c = clanById(ctx.s, id);
  if (!c || amount <= 0) return;
  const before = c.grievance;
  c.grievance = clamp(Math.round((c.grievance - amount) * 10) / 10);
  if (c.grievance === 0) c.wrongs = [];
  if (before >= AGGRIEVED && c.grievance < AGGRIEVED / 2) fact(ctx, { type: 'clan_settled', ref: String(c.id), tone: 'good', text: `${c.name} have let their grievance rest.` });
}

const oldestAdult = (people: Person[]) => people.filter((p) => isAdult(p) && isFree(p)).reduce<Person | undefined>((a, b) => (!a || b.age > a.age || (b.age === a.age && b.id < a.id) ? b : a), undefined);

/**
 * The tribe's kin groups become clans. People are first gathered into lines of descent through
 * their mothers; the smallest lines then join the line they are most bound to by fathers and
 * marriages, until a handful of clans is left, none of them tiny. Uses no randomness.
 */
export function foundClans(ctx: Ctx): void {
  const { s } = ctx;
  const byId = new Map(s.people.map((p) => [p.id, p]));
  const inside = (p: Person) => isFree(p);
  // A line is known by its topmost mother: followed up through living mothers, and one step past
  // the last of them, so that the children of a mother who has died are still one line.
  const lineOf = (p: Person): number => {
    let at = p;
    for (let i = 0; i < 12; i++) {
      if (at.motherId == null) return at.id;
      const m = byId.get(at.motherId);
      if (!m || !inside(m)) return at.motherId;
      at = m;
    }
    return at.id;
  };
  const line = new Map<number, number>();
  for (const p of s.people) if (inside(p)) line.set(p.id, lineOf(p));
  // A man with no line of his own to speak of stands with his wife's.
  const sizes = () => {
    const n = new Map<number, number>();
    for (const l of line.values()) n.set(l, (n.get(l) ?? 0) + 1);
    return n;
  };
  const bonds = (l: number) => {
    const to = new Map<number, number>();
    const add = (other: number | undefined, w: number) => {
      if (other != null && other !== l) to.set(other, (to.get(other) ?? 0) + w);
    };
    for (const p of s.people) {
      const mine = line.get(p.id);
      if (mine == null) continue;
      const partner = p.partnerId != null ? line.get(p.partnerId) : undefined;
      const father = p.fatherId != null ? line.get(p.fatherId) : undefined;
      if (mine === l) {
        add(partner, 2);
        add(father, 1);
      } else if (father === l) add(mine, 1);
    }
    return to;
  };
  const target = Math.min(CLAN_MAX, Math.max(4, Math.round(line.size / 30)));
  for (;;) {
    const n = sizes();
    const lines = [...n.entries()].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    if (lines.length <= 1) break;
    const [smallest, size] = lines[0];
    if (lines.length <= target && size >= CLAN_MIN) break;
    const to = bonds(smallest);
    // Joins the line it is most bound to; with no bonds at all, the smallest other line.
    const into = [...to.entries()].sort((a, b) => b[1] - a[1] || (n.get(a[0]) ?? 0) - (n.get(b[0]) ?? 0) || a[0] - b[0])[0]?.[0] ?? lines[1][0];
    for (const [id, l] of line) if (l === smallest) line.set(id, into);
  }

  s.clans = [];
  s.feuds = {};
  const groups = new Map<number, Person[]>();
  for (const p of s.people) {
    p.clan = null;
    const l = line.get(p.id);
    if (l == null) continue;
    if (!groups.has(l)) groups.set(l, []);
    groups.get(l)!.push(p);
  }
  const used = new Set<string>();
  let id = 1;
  for (const people of [...groups.values()].sort((a, b) => b.length - a.length || a[0].id - b[0].id)) {
    const head = oldestAdult(people) ?? people.reduce((a, b) => (b.age > a.age ? b : a));
    let name = `${head.name}\u2019s kin`;
    if (used.has(name)) name = `${head.name} the younger\u2019s kin`;
    used.add(name);
    const clan: Clan = { id: id++, name, founder: head.name, headId: isAdult(head) ? head.id : null, grievance: 0, wrongs: [], sore: 0 };
    s.clans.push(clan);
    for (const p of people) p.clan = clan.id;
  }
  fact(ctx, {
    type: 'clans_founded', tone: 'neutral', amount: s.clans.length,
    text: `People now stand with their kin. There are ${s.clans.length} clans: ${s.clans.map((c) => `${c.name} (${clanPeople(s, c.id).length})`).join(', ')}.`,
  });
}

/** Each season: who belongs where, who speaks for each clan, and what time does to old wrongs. */
export function tendClans(ctx: Ctx): void {
  const { s } = ctx;
  if (s.era !== 'village') return;
  // A village from before there were clans.
  if (!s.clans.length) foundClans(ctx);
  const byId = new Map(s.people.map((p) => [p.id, p]));
  for (const p of s.people) {
    // Whoever is not free stands outside the clans.
    if (!isFree(p)) {
      p.clan = null;
      continue;
    }
    if (p.clan != null && !clanById(s, p.clan)) p.clan = null;
    if (p.clan != null) continue;
    const mother = p.motherId != null ? byId.get(p.motherId) : undefined;
    const partner = p.partnerId != null ? byId.get(p.partnerId) : undefined;
    const father = p.fatherId != null ? byId.get(p.fatherId) : undefined;
    const line = eff(s, 'paternal') ? (father?.clan ?? mother?.clan) : mother?.clan;
    if (!isAdult(p) && line != null) p.clan = line;
    else if (isAdult(p) && partner?.clan != null) {
      // Marrying in is how someone without kin here comes to have some.
      p.clan = partner.clan;
      fact(ctx, { type: 'clan_joined', who: [p.id], ref: String(partner.clan), tone: 'neutral', text: `${p.name} married into ${clanById(s, partner.clan)!.name} and is now one of them.` });
    }
  }
  // Children follow a parent who has just found a clan.
  for (const p of s.people) {
    if (p.clan != null || !isFree(p) || isAdult(p)) continue;
    const parent = [p.motherId, p.fatherId].map((id) => (id != null ? byId.get(id) : undefined)).find((q) => q?.clan != null);
    if (parent) p.clan = parent.clan;
  }

  // Where clans adopt, grown people without kin are taken in by the smallest clans, and their children with them.
  if (eff(s, 'adopt') && s.clans.length) {
    const strays = s.people.filter((p) => isFree(p) && isAdult(p) && p.clan == null);
    const sizes = new Map(s.clans.map((c) => [c.id, clanPeople(s, c.id).length]));
    for (const p of strays) {
      const into = s.clans.reduce((a, b) => (sizes.get(b.id)! < sizes.get(a.id)! ? b : a));
      const kin = [p, ...s.people.filter((q) => q.clan == null && isFree(q) && (q.id === p.partnerId || (!isAdult(q) && (q.motherId === p.id || q.fatherId === p.id))))];
      for (const q of kin) q.clan = into.id;
      sizes.set(into.id, sizes.get(into.id)! + kin.length);
    }
    if (strays.length) fact(ctx, { type: 'clan_joined', who: strays.map((p) => p.id), ref: 'adopted', tone: 'good', text: `${strays.length} ${strays.length === 1 ? 'person' : 'people'} without kin here ${strays.length === 1 ? 'was' : 'were'} taken in by the clans.` });
  }

  // Enough people with no kin here become kin to each other.
  const loose = s.people.filter((p) => isFree(p) && p.clan == null);
  if (loose.length >= UNATTACHED && s.clans.length < CLAN_MAX) {
    const head = oldestAdult(loose);
    if (head) {
      const taken = new Set(s.clans.map((c) => c.name));
      const name = taken.has(`${head.name}\u2019s kin`) ? `${head.name} the younger\u2019s kin` : `${head.name}\u2019s kin`;
      const clan: Clan = { id: Math.max(0, ...s.clans.map((c) => c.id)) + 1, name, founder: head.name, headId: head.id, grievance: 0, wrongs: [], sore: 0 };
      s.clans.push(clan);
      for (const p of loose) p.clan = clan.id;
      fact(ctx, { type: 'clan_founded', ref: String(clan.id), who: [head.id], tone: 'neutral', text: `${loose.length} people with no kin here now stand together as a clan of their own: ${name}.` });
    }
  }

  for (const c of s.clans.slice()) {
    const people = clanPeople(s, c.id);
    if (!people.length) {
      s.clans = s.clans.filter((x) => x.id !== c.id);
      for (const k of Object.keys(s.feuds)) if (k.split(':').map(Number).includes(c.id)) delete s.feuds[k];
      fact(ctx, { type: 'clan_gone', ref: String(c.id), tone: 'bad', text: `${c.name} are no more: the last of them are gone.` });
      continue;
    }
    const head = byId.get(c.headId ?? -1);
    if (!head || head.clan !== c.id || !isFree(head)) {
      const next = oldestAdult(people);
      const had = c.headId != null;
      c.headId = next?.id ?? null;
      if (next && had) fact(ctx, { type: 'clan_head', who: [next.id], ref: String(c.id), tone: 'neutral', text: `${next.name}, aged ${years(next)}, now speaks for ${c.name}.` });
    }
  }

  // Going hungry while others eat is held against whoever shares out the food.
  const fedAll = avg(s.people.filter(isFree).map((p) => p.hunger));
  for (const c of s.clans) {
    const hunger = avg(clanPeople(s, c.id).map((p) => p.hunger));
    if (hunger >= fedAll + 10 && hunger >= 15) wrong(ctx, c.id, 2, 'they go hungry while others eat');
    else soothe(ctx, c.id, 0.5);
  }
  // Where one clan rules by right and takes the best of everything, the others keep count.
  if (eff(s, 'privilege') && s.rulingClan != null) {
    for (const c of s.clans) if (c.id !== s.rulingClan) resent(ctx, c, PRIVILEGE + eff(s, 'resentment'), 'the ruling clan takes the best of everything');
  } else if (eff(s, 'resentment')) {
    const top = clansBySize(s)[0];
    for (const c of s.clans) if (c.id !== top.id) resent(ctx, c, eff(s, 'resentment'), `${top.name} stand above everyone else`);
  }
  // Bad blood cools when nothing feeds it; faster where a wrong can be paid for, or where the clans are kin to each other.
  const cooling = (s.policies.includes('restitution') ? 4 : 2) + eff(s, 'kinship');
  for (const q of quarrels(s)) stir(ctx, q.a.id, q.b.id, -cooling);
  // A clan counts the seasons it has been aggrieved.
  for (const c of s.clans) c.sore = c.grievance >= AGGRIEVED ? c.sore + 1 : 0;
}

/** A standing resentment is as far as envy goes by itself: it takes a wrong done to a clan to carry it further. */
export const RESENTMENT = 30;

/** Add to what a clan holds against the government for how things stand, not for anything done to it. It stops at a standing resentment. */
export function resent(ctx: Ctx, c: Clan, amount: number, why: string): void {
  if (c.grievance < RESENTMENT) wrong(ctx, c.id, Math.min(amount, RESENTMENT - c.grievance), why);
}

/** What privileges for the ruling clan add to every other clan's grievance each season. */
export const PRIVILEGE = 1.5;
/** Seasons a clan stays aggrieved before it acts. */
export const PATIENCE = 8;
/** A clan whose people are at least this bold and fierce on average backs a challenger; a milder one leaves. */
export const FIERCE = 55;

/** The clan that has been aggrieved longest, if any has run out of patience. */
export function soreClan(s: GameState): Clan | undefined {
  const out = s.clans.filter((c) => c.sore >= PATIENCE && clanMembers(s, c.id).length >= 3);
  return out.length ? out.reduce((a, b) => (b.sore > a.sore ? b : a)) : undefined;
}

/** Whether a clan out of patience fights or leaves. Where the heads sit in council there is nobody to overthrow. */
export function fights(s: GameState, clan: number): boolean {
  if (s.governance === 'council') return false;
  const grown = clanMembers(s, clan);
  return avg(grown.map((p) => (expressed(p, 'boldness') + expressed(p, 'aggression')) / 2)) >= FIERCE;
}

/** What a killing across clans costs the killer's clan where there is a blood price. */
export const BLOOD_PRICE = 10;

/** How much of all marriages within the clans join two different clans, 0 to 100. */
export function tiesShare(s: GameState): number {
  const wed = s.people.filter((p) => p.clan != null && p.partnerId != null && person(s, p.partnerId)?.clan != null);
  return wed.length ? Math.round((wed.filter((p) => person(s, p.partnerId)!.clan !== p.clan).length / wed.length) * 100) : 0;
}

/** The share of the clans' people, and of their wealth, that belongs to the largest clan: 0 to 100 each. */
export function topClan(s: GameState): { people: number; wealth: number } {
  const top = clansBySize(s)[0];
  if (!top) return { people: 0, wealth: 0 };
  const all = s.people.filter((p) => p.clan != null && isAdult(p));
  const mine = all.filter((p) => p.clan === top.id);
  const held = all.reduce((a, p) => a + p.wealth, 0);
  return { people: all.length ? Math.round((mine.length / all.length) * 100) : 0, wealth: held > 0 ? Math.round((mine.reduce((a, p) => a + p.wealth, 0) / held) * 100) : 0 };
}

/** A feast, or anything else that brings the whole village together, eases what lies between people. */
export function reconcile(ctx: Ctx, amount: number): void {
  const { s } = ctx;
  for (const c of s.clans) soothe(ctx, c.id, amount);
  for (const q of quarrels(s)) stir(ctx, q.a.id, q.b.id, -amount);
}

/** A fight or a killing between people of two clans is a matter between the clans. */
export function clanBlow(ctx: Ctx, attacker: Person, victim: Person, killed: boolean): void {
  if (attacker.clan == null || victim.clan == null || attacker.clan === victim.clan) return;
  const { s } = ctx;
  // Where a killing can be paid for between clans, the killer's kin pay and the matter is mostly closed.
  if (killed && eff(s, 'bloodPrice')) {
    const payers = clanMembers(s, attacker.clan).filter((p) => p.wealth > 0);
    const held = payers.reduce((a, p) => a + p.wealth, 0);
    const paid = Math.min(BLOOD_PRICE, held);
    if (paid > 0) {
      for (const p of payers) p.wealth = round1(p.wealth - (paid * p.wealth) / held);
      const kin = clanMembers(s, victim.clan);
      for (const p of kin) p.wealth = round1(p.wealth + paid / kin.length);
      fact(ctx, { type: 'blood_price', who: [attacker.id], ref: String(victim.clan), amount: round1(paid), tone: 'neutral', text: `${clanById(s, attacker.clan)!.name} paid ${clanById(s, victim.clan)!.name} a blood price of ${round1(paid)} for the killing of ${victim.name}.` });
      return stir(ctx, attacker.clan, victim.clan, 6);
    }
  }
  stir(ctx, attacker.clan, victim.clan, killed ? 15 : 3);
}

/** How much more readily someone comes to blows because of their clan's quarrels. */
export function feudHeat(s: GameState, p: Person): number {
  if (p.clan == null || !s.clans.length) return 0;
  return (worstFeud(s, p.clan)?.level ?? 0) / 200;
}

/** Who a fight is picked with: someone of the clan theirs has most against, as often as the bad blood is deep. */
export function pickVictim(ctx: Ctx, p: Person, others: Person[]): Person {
  const { s, rng } = ctx;
  const feud = p.clan != null && s.clans.length ? worstFeud(s, p.clan) : null;
  if (feud && feud.level >= 10) {
    const foes = others.filter((q) => q.clan === feud.with);
    if (foes.length && rng.chance(feud.level / 100)) return rng.pick(foes);
  }
  return rng.pick(others);
}
