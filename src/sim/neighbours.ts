import { clanById, wrong } from './clans';
import type { GameState, Neighbour, Stance } from './types';
import { clamp, fact, has, measured, round1, type Ctx } from './util';

const NAMES = ['Oakford', 'Redwater', 'Stonehollow', 'Marshend', 'Highfell', 'Greywood', 'Saltmere', 'Thornfield', 'Ashby', 'Windrow', 'Coldbrook', 'Elmstead'];
const TEMPERS: Neighbour['temper'][] = ['peaceable', 'proud', 'warlike'];
/** Where a neighbour's enmity rests when nothing is done to it, added to the village's own: by temper and by stance. */
export const TEMPER_REST: Record<Neighbour['temper'], number> = { peaceable: 0, proud: 6, warlike: 15 };
export const STANCE_REST: Record<Stance, number> = { friend: -10, wary: 0, enemy: 35 };
/** Each marriage into a neighbour lowers where it rests by this much, up to five marriages. */
export const KIN_REST = 2;
/** What it costs to change how the village stands towards a neighbour. */
export const STANCE_COST = 4;
/** A neighbour with this much against the village will not be called a friend. */
export const NO_FRIEND = 40;
/** A neighbour with this much against the village does not trade with it. */
export const NO_DEALING = 60;

/**
 * The villages around this one. Which they are depends only on the game's seed, so the same tribe
 * always grows up among the same neighbours. What "the neighbours" held against the tribe is shared
 * out among them: one has all of it, the others less.
 */
export function foundNeighbours(s: GameState): void {
  if (s.neighbours.length) return;
  let x = (Math.abs(s.seed) * 2654435761 + 97) >>> 0;
  const next = (n: number) => {
    x = (Math.imul(x ^ (x >>> 15), 2246822519) + 3266489917) >>> 0;
    return x % n;
  };
  const count = 2 + next(2);
  const names = [...NAMES];
  const share = [1, 0.7, 0.4];
  for (let i = 0; i < count; i++) {
    const name = names.splice(next(names.length), 1)[0];
    s.neighbours.push({ id: i + 1, name, temper: TEMPERS[next(3)], strength: 140 + next(18) * 10, enmity: round1(clamp(s.enmity * share[i])), stance: 'wary', kin: [] });
  }
  // Wherever the old enmity sat, the most warlike of them holds the most of it.
  const held = s.neighbours.map((n) => n.enmity).sort((a, b) => b - a);
  [...s.neighbours].sort((a, b) => TEMPER_REST[b.temper] - TEMPER_REST[a.temper] || a.id - b.id).forEach((n, i) => (n.enmity = held[i]));
  syncEnmity(s);
}

export const neighbour = (s: GameState, id: number | null | undefined) => s.neighbours.find((n) => n.id === id);

/** In a village, "the neighbours' enmity" is that of whichever neighbour has most against it. */
export function syncEnmity(s: GameState): void {
  if (s.neighbours.length) s.enmity = Math.max(...s.neighbours.map((n) => n.enmity));
}

/** Whom the village's own raiders go for: an enemy if it has named one, otherwise whoever already has most against it, and never a friend unless there is nobody else. */
export function raidTarget(s: GameState): Neighbour | undefined {
  if (!s.neighbours.length) return undefined;
  const rank = (n: Neighbour) => (n.stance === 'enemy' ? 200 : n.stance === 'friend' ? -200 : 0) + n.enmity;
  return [...s.neighbours].sort((a, b) => rank(b) - rank(a) || a.id - b.id)[0];
}

/** Who sends raiders: whoever has most against the village, their temper counted in. Friends do not, short of real hatred. */
export function raider(s: GameState): Neighbour | undefined {
  const willing = s.neighbours.filter((n) => n.stance !== 'friend' || n.enmity >= 50);
  if (!willing.length) return undefined;
  const menace = (n: Neighbour) => n.enmity + TEMPER_REST[n.temper];
  return willing.sort((a, b) => menace(b) - menace(a) || a.id - b.id)[0];
}

/**
 * Add to (or take from) what the neighbours hold against the tribe. A tribe's neighbours are one
 * thing; a village's each remember separately, so say which, or it falls on the one the village raids.
 */
export function provoke(s: GameState, amount: number, id?: number | null): void {
  if (!s.neighbours.length) {
    s.enmity = clamp(s.enmity + amount);
    return;
  }
  const n = neighbour(s, id) ?? raidTarget(s)!;
  n.enmity = clamp(Math.round((n.enmity + amount) * 10) / 10);
  syncEnmity(s);
}

/** The clans that have kin among a neighbour. */
export const kinClans = (s: GameState, n: Neighbour) => [...new Set(n.kin)].filter((id) => clanById(s, id));

/** Where a neighbour's enmity settles if nothing more is done to it. */
export function restOf(s: GameState, n: Neighbour): number {
  return Math.max(0, (has(s, 'trade') ? 5 : 15) + TEMPER_REST[n.temper] + STANCE_REST[n.stance] - KIN_REST * Math.min(5, n.kin.filter((id) => clanById(s, id)).length));
}

/** Each neighbour forgives, or does not, at its own pace. */
export function coolNeighbours(s: GameState): void {
  const rate = has(s, 'trade') ? 0.12 : 0.06;
  for (const n of s.neighbours) {
    n.enmity = Math.round((n.enmity + (restOf(s, n) - n.enmity) * rate) * 10) / 10;
    // Friendship does not survive real hatred.
    if (n.stance === 'friend' && n.enmity >= 50) n.stance = 'wary';
  }
  syncEnmity(s);
}

/** Why the village cannot take this stance towards this neighbour, or null. */
export function stanceBlocker(s: GameState, id: number, stance: Stance): string | null {
  const n = neighbour(s, id);
  if (!n) return s.neighbours.length ? 'There is no such neighbour.' : 'A tribe does not know its neighbours well enough to treat one differently from another.';
  if (n.stance === stance) return 'That is how things already stand.';
  if (stance === 'friend' && n.enmity >= NO_FRIEND) return `${n.name} has too much against the village to be called a friend (${Math.round(n.enmity)}; it must be under ${NO_FRIEND}).`;
  if (s.authority < STANCE_COST) return `Needs ${STANCE_COST} authority.`;
  return null;
}

/** Decide how the village stands towards one neighbour. */
export function setStance(ctx: Ctx, id: number, stance: Stance): void {
  const { s } = ctx;
  const blocker = stanceBlocker(s, id, stance);
  if (blocker) return fact(ctx, { type: 'rejected', text: blocker, tone: 'bad' });
  const n = neighbour(s, id)!;
  measured(ctx, ['stance'], () => {
    s.authority = round1(s.authority - STANCE_COST);
    n.stance = stance;
    if (stance === 'friend') provoke(s, -5, n.id);
    if (stance === 'enemy') {
      provoke(s, 10, n.id);
      for (const clan of kinClans(s, n)) wrong(ctx, clan, 6, `you named their kin at ${n.name} enemies`);
    }
    fact(ctx, {
      type: 'stance', ref: String(n.id), tone: stance === 'enemy' ? 'bad' : stance === 'friend' ? 'good' : 'neutral',
      text: stance === 'friend' ? `The village now counts ${n.name} as friends. They will not raid while it lasts, and trade with them is worth more.` : stance === 'enemy' ? `The village now counts ${n.name} as enemies. Its raiders will go there first.` : `The village is wary of ${n.name} again, as of any neighbour.`,
    });
  });
}

/** Neighbours who will deal with the village's traders, and how much the friends among them add. */
export const dealing = (s: GameState) => s.neighbours.filter((n) => n.stance !== 'enemy' && n.enmity < NO_DEALING);
export const friends = (s: GameState) => s.neighbours.filter((n) => n.stance === 'friend');
