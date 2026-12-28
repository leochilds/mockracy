import { tiesShare, topClan } from './clans';
import { idleShare } from './crafts';
import { COMBINATIONS, COMBINATION_BY_ID } from '../content/combinations';
import { POLICY_BY_ID } from '../content/policies';
import { avgApproval, avgFear } from './politics';
import { situations, type Situation } from './society';
import type { CombinationDef, CombinationPart, GameState, TraitName } from './types';
import { adults, avg, clamp, expressed, fact, has, isAdult, members, slaves, type Ctx } from './util';

/** Once formed, a combination holds until a part slips this far past its threshold. */
export const HOLD = 5;
/** A combination is "nearly there" when its parts fall short by no more than this in total. */
export const NEAR = 10;

/**
 * The value of one part of the picture of society, 0 to 100, rounded as the player sees it.
 * Pass `sits` when reading many parts, to avoid working the situations out again each time.
 */
export function partValue(s: GameState, node: string, sits: Situation[] = situations(s)): number {
  const [kind, key] = node.split(':');
  let v = 0;
  if (kind === 'trait') v = avg(adults(s).map((p) => expressed(p, key as TraitName)));
  else if (kind === 'feeling') v = key === 'approval' ? avgApproval(s) : avgFear(s);
  else if (kind === 'situation') v = sits.find((x) => x.id === key)?.level ?? 0;
  else if (kind === 'policy') v = has(s, key) ? 100 : 0;
  // Grown slaves for every hundred members.
  else if (node === 'measure:slaves') v = (slaves(s).filter(isAdult).length / Math.max(1, members(s).length)) * 100;
  // Food in store: 50 is one season's food for everyone, 100 is two.
  else if (node === 'measure:stores') v = (s.food / Math.max(1, s.people.length)) * 50;
  else if (node === 'measure:ties') v = tiesShare(s);
  else if (node === 'measure:idle') v = idleShare(s);
  else if (node === 'measure:topclan') v = topClan(s).people;
  else if (node === 'measure:topclan_wealth') v = topClan(s).wealth;
  return Math.round(clamp(v));
}

/** How far a value is from satisfying a part. Zero or less means it is met. */
export const partGap = (value: number, part: CombinationPart) => (part.min != null ? part.min - value : value - (part.max ?? 100));

export function partLabel(node: string, sits: Situation[]): string {
  const [kind, key] = node.split(':');
  if (kind === 'trait') return key[0].toUpperCase() + key.slice(1);
  if (kind === 'feeling') return key === 'approval' ? 'Approval' : 'Fear';
  if (kind === 'situation') return sits.find((x) => x.id === key)?.name ?? key;
  if (kind === 'policy') return POLICY_BY_ID[key]?.name ?? key;
  if (node === 'measure:slaves') return 'Grown slaves for every 100 members';
  if (node === 'measure:stores') return 'Food in store (50 feeds everyone for a season)';
  if (node === 'measure:idle') return 'Workers who gather nothing, in every 100';
  if (node === 'measure:ties') return 'Marriages that join two clans, of every 100 within the clans';
  if (node === 'measure:topclan') return 'The largest clan\u2019s share of the clans\u2019 people';
  if (node === 'measure:topclan_wealth') return 'The largest clan\u2019s share of the clans\u2019 wealth';
  return node;
}

export interface PartReading {
  part: CombinationPart;
  label: string;
  value: number;
  met: boolean;
  /** For example "Cooperation is 52, and needs to be 60 or more". */
  text: string;
}

export interface CombinationReading {
  def: CombinationDef;
  parts: PartReading[];
  /** It holds right now. */
  holds: boolean;
  /** It does not hold, but every part is close. */
  near: boolean;
}

function readPart(s: GameState, part: CombinationPart, sits: Situation[]): PartReading {
  const value = partValue(s, part.node, sits);
  const label = partLabel(part.node, sits);
  const met = partGap(value, part) <= 0;
  const text = part.node.startsWith('policy:')
    ? `${label} ${met ? 'is' : 'is not'} in force`
    : `${label} is ${value}${met ? '' : ', and needs to be'}${met ? ` (${part.min != null ? `${part.min} or more` : `${part.max} or less`})` : part.min != null ? ` ${part.min} or more` : ` ${part.max} or less`}`;
  return { part, label, value, met, text };
}

/** Where every combination stands: what holds, what is close, and each part's value. */
export function readCombinations(s: GameState): CombinationReading[] {
  const sits = situations(s);
  return COMBINATIONS.map((def) => {
    const parts = def.parts.map((p) => readPart(s, p, sits));
    const holds = s.combinations.includes(def.id);
    return { def, parts, holds, near: !holds && parts.reduce((a, p) => a + Math.max(0, partGap(p.value, p.part)), 0) <= NEAR };
  });
}

/** The combinations the player can see: those that hold, then those that are nearly there. */
export function visibleCombinations(s: GameState): CombinationReading[] {
  const all = readCombinations(s).filter((c) => c.holds || c.near);
  return [...all.filter((c) => c.holds), ...all.filter((c) => !c.holds)];
}

/**
 * Settle which strengths and dangers hold. One forms when all its parts are met, and then lasts
 * until a part slips well past its threshold, so it does not flicker at the edge.
 */
export function refreshCombinations(ctx: Ctx): void {
  const { s } = ctx;
  if (!s.governance) return;
  const sits = situations(s);
  const next: string[] = [];
  for (const def of COMBINATIONS) {
    const had = s.combinations.includes(def.id);
    const parts = def.parts.map((p) => readPart(s, p, sits));
    const failing = parts.find((p) => partGap(p.value, p.part) > (had ? HOLD : 0));
    if (!failing) {
      next.push(def.id);
      if (!had) fact(ctx, { type: 'combination_formed', ref: def.id, tone: def.tone, text: `${def.name}. ${def.text} ${def.does}` });
    } else if (had) {
      fact(ctx, { type: 'combination_broken', ref: def.id, tone: def.tone === 'good' ? 'bad' : 'good', text: `${def.name} is over: ${failing.text[0].toLowerCase()}${failing.text.slice(1)}.` });
    }
  }
  s.combinations = next;
}

export { COMBINATION_BY_ID };
