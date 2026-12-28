import { plotChance as chanceOfPlot } from './events';
import { COMBINATION_BY_ID } from '../content/combinations';
import { defenceStrength, raidStrength } from '../content/events';
import { flightChance, restless } from './bondage';
import { GOVERNANCE } from '../content/governance';
import { POLICY_BY_ID } from '../content/policies';
import { obeyChance, tabooHold, violenceChance } from './behaviour';
import { FEUD, clanMembers, quarrels } from './clans';
import { GAP_FELT, GAP_WIDE, holders, standing, topShare } from './wealth';
import { conspirators } from './events';
import { rightOfChallenge } from './politics';
import { policyFeeling } from './politics';
import { TRAITS, type CombinationDef, type GameState, type TraitName } from './types';
import { adults, avg, clamp, eff, has, isAdult, members, slaves } from './util';

/**
 * A picture of the society for the player: the situations it is in, who is caught up in them,
 * and what pushes on what. Nothing here changes the game; it reads the same numbers the rules use.
 *
 * Nodes are named `policy:<id>`, `trait:<name>`, `feeling:approval`, `feeling:fear` and `situation:<id>`.
 */
export interface SocietyLink {
  from: string;
  to: string;
  /** 1: more of `from` means more of `to`. -1: more of `from` means less of `to`. */
  sign: 1 | -1;
  /** 1 (slight) to 3 (strong). */
  weight: number;
  why: string;
}

export interface Situation {
  id: string;
  name: string;
  /** 0 (not happening) to 100 (as bad as it gets). */
  level: number;
  /** The people caught up in it. */
  people: number[];
  text: string;
}

const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
const level = (v: number) => Math.round(clamp(v));

/** The chance a person attacks someone this quarter, allowing for a taboo they are likely to respect. */
function attackChance(s: GameState, p: GameState['people'][number]): number {
  const base = violenceChance(s, p);
  return has(s, 'violence_taboo') ? base * (1 - obeyChance(p, s) * tabooHold(s)) : base;
}

export function situations(s: GameState): Situation[] {
  const grown = adults(s);
  const share = (count: number, of: number) => (of ? (count / of) * 100 : 0);

  const hungry = s.people.filter((p) => p.hunger > 30);
  const violent = grown.filter((p) => attackChance(s, p) > 0.04);
  const defiant = grown.filter((p) => obeyChance(p, s) < 0.5);
  const plotters = conspirators(s);
  const unhappy = members(s).filter((p) => p.approval < 35);
  const owned = slaves(s);
  const grownSlaves = owned.filter(isAdult);
  const angry = restless(s);
  const runners = grownSlaves.filter((p) => flightChance(s, p) > 0.01);
  const uneasy = [...new Set([...angry, ...runners])];
  const sick = s.people.filter((p) => p.health < 60);
  const plotChance = chanceOfPlot(s);
  const foragers = s.people.filter((p) => p.role === 'forage');
  const hunters = s.people.filter((p) => p.role === 'hunt');
  const typicalRaid = Math.max(3, raidStrength(s) * 1.1);
  const defence = defenceStrength(s);

  return [
    {
      id: 'hunger', name: 'Hunger', level: level(share(hungry.length, s.people.length) * 2), people: hungry.map((p) => p.id),
      text: hungry.length ? `${n(hungry.length, 'person is', 'people are')} going hungry. Hungry people fight, break laws, fall ill, stop having children and leave.` : 'Everyone has enough to eat.',
    },
    {
      id: 'violence', name: 'Violence', level: level(avg(grown.map((p) => attackChance(s, p))) * 2000), people: violent.map((p) => p.id),
      text: `${n(violent.length, 'adult is', 'adults are')} likely to attack someone. In a season about ${Math.round(grown.reduce((a, p) => a + attackChance(s, p), 0) * 10) / 10} attacks can be expected.`,
    },
    {
      id: 'defiance', name: 'Laws ignored', level: level(share(defiant.length, grown.length)), people: defiant.map((p) => p.id),
      text: `${n(defiant.length, 'adult is', 'adults are')} more likely to break a law than keep it. Laws only work as far as people follow them.`,
    },
    {
      id: 'discontent', name: 'Discontent', level: level(share(unhappy.length, members(s).length)), people: unhappy.map((p) => p.id),
      text: `${n(unhappy.length, 'member disapproves', 'members disapprove')} of the government. Newcomers and slaves are not asked.`,
    },
    {
      id: 'plots', name: 'Plotting', level: level((plotChance / 0.35) * 100), people: plotters.map((p) => p.id),
      text: (plotters.length ? `${n(plotters.length, 'person is', 'people are')} aggressive, bold and unhappy enough to move against the leader. The chance of a move this season is about ${Math.round(plotChance * 100)}%.` : 'Nobody is both willing and unhappy enough to move against the leader.')
        + (rightOfChallenge(s) ? ' Under the right of challenge, a killing in the night that succeeds ends your government.' : ''),
    },
    {
      id: 'sickness', name: 'Sickness', level: level(share(sick.length, s.people.length) * 2), people: sick.map((p) => p.id),
      text: sick.length ? `${n(sick.length, 'person is', 'people are')} in poor health.` : 'The tribe is in good health.',
    },
    {
      id: 'game', name: 'Game hunted out', level: level(100 - s.game), people: hunters.map((p) => p.id),
      text: `The land holds ${Math.round(s.game)}% of the game it could. ${n(hunters.length, 'hunter lives', 'hunters live')} off it.`,
    },
    {
      id: 'land', name: 'Land picked bare', level: level((1 - 1 / (1 + (foragers.length / 18) ** 2)) * 100), people: foragers.map((p) => p.id),
      text: `${n(foragers.length, 'forager shares', 'foragers share')} the same ground. The more of them, the less each brings back.`,
    },
    {
      id: 'raids', name: 'Open to raiders', level: level((1 - defence / (typicalRaid * 1.2)) * 100), people: [],
      text: `The tribe could muster a strength of ${Math.round(defence)}. A typical raid on a tribe this size, with the enemies it has, comes with about ${Math.round(typicalRaid)}.`,
    },
    {
      id: 'enemies', name: 'Enemies made', level: level(s.enmity), people: [],
      text: `${s.neighbours.length ? s.neighbours.map((n) => `${n.name} holds ${Math.round(n.enmity)} against you`).join(', ') + '. The most any of them holds' : "The neighbours' enmity"} is ${Math.round(s.enmity)} of 100. The higher it is, the more often raiders come and the more of them there are. It fades slowly if they are left alone, faster if the tribe trades with them, and drops when raiders are beaten off.`,
    },
    {
      id: 'bondage', name: 'Slaves restless', level: level(share(uneasy.length, grownSlaves.length)), people: uneasy.map((p) => p.id),
      text: owned.length
        ? `The tribe holds ${n(owned.length, 'slave', 'slaves')}. ${n(runners.length, 'is', 'are')} likely to run, and ${n(angry.length, 'is', 'are')} neither afraid nor reconciled enough to be relied on: three or more of those can rise together.`
        : 'The tribe holds no slaves.',
    },
    ...clanSituations(s),
    ...wealthSituations(s),
  ];
}

/** The gap between those who hold much and those who hold nothing. A tribe holds nothing to speak of. */
function wealthSituations(s: GameState): Situation[] {
  if (s.era !== 'village') return [];
  const all = holders(s);
  const poor = all.filter((p) => standing(s, p) <= -0.5);
  const share = topShare(s);
  return [
    {
      id: 'gap', name: 'Rich and poor', level: s.wealth.gap, people: s.wealth.gap >= GAP_FELT ? poor.map((p) => p.id) : [],
      text: s.wealth.gap >= GAP_FELT
        ? `The richest fifth hold ${share}% of everything that has been put by. ${n(poor.length, 'adult holds', 'adults hold')} little or nothing. Those with less than most think less of a government that lets it be so, and the poorest clan holds it against you. Past ${GAP_WIDE} the poor steal from the rich.`
        : 'Nobody holds much more than anybody else.',
    },
  ];
}

/** What stands between the clans of a village, and between them and the government. A tribe has neither. */
function clanSituations(s: GameState): Situation[] {
  if (!s.clans.length) return [];
  const worst = quarrels(s)[0];
  const sore = s.clans.filter((c) => c.grievance >= 10).sort((a, b) => b.grievance - a.grievance);
  return [
    {
      id: 'feuds', name: 'Clans at odds', level: level(worst?.level ?? 0), people: worst ? [...clanMembers(s, worst.a.id), ...clanMembers(s, worst.b.id)].map((p) => p.id) : [],
      text: worst
        ? `The worst bad blood is between ${worst.a.name} and ${worst.b.name}, at ${Math.round(worst.level)} of 100. At ${FEUD} it is a feud: their people seek each other out to fight, and the matter may be brought to you.`
        : 'There is no bad blood between the clans.',
    },
    {
      id: 'grievance', name: 'Clans aggrieved', level: level(sore[0]?.grievance ?? 0), people: sore.flatMap((c) => clanMembers(s, c.id)).map((p) => p.id),
      text: sore.length
        ? `${sore.map((c) => `${c.name} hold a grievance of ${Math.round(c.grievance)} against your government${c.wrongs[0] ? ` (${c.wrongs[0].text})` : ''}`).join('. ')}. A clan's grievance lowers what every one of its members thinks of you.`
        : 'No clan holds anything against your government.',
    },
  ];
}

const FOOD_EFFECTS: Record<string, string> = {
  forageYield: 'Foragers bring back more.',
  huntYield: 'Hunters bring back more.',
  cropYield: 'Fields give more.',
  fishing: 'Fish are a steady source of food.',
  crops: 'Fields give a large autumn harvest.',
  herds: 'A herd feeds the tribe all year.',
  share: 'More of what is gathered reaches those who have none.',
  trade: 'Materials are traded for food when the tribe is short.',
  raiding: 'Raiding parties bring back food.',
};

const weightOf = (v: number, unit: number) => Math.max(1, Math.min(3, Math.round(Math.abs(v) / unit)));

/** How the adults of this tribe feel about a policy: it depends on who they are. */
export function policyFeelings(s: GameState, id: string): { like: number; dislike: number; average: number } {
  const feelings = members(s).map((p) => policyFeeling(p, id, s));
  return { like: feelings.filter((f) => f >= 1).length, dislike: feelings.filter((f) => f <= -1).length, average: avg(feelings) };
}

/** What a policy pushes on, whether or not it is in force. */
export function policyLinks(s: GameState, id: string): SocietyLink[] {
  const def = POLICY_BY_ID[id];
  if (!def) return [];
  const from = `policy:${id}`;
  const out: SocietyLink[] = [];
  const link = (to: string, value: number, unit: number, why: string) => value !== 0 && out.push({ from, to, sign: value > 0 ? 1 : -1, weight: weightOf(value, unit), why });

  for (const t of TRAITS) {
    const v = def.nurture?.[t] ?? 0;
    link(`trait:${t}`, v, 4, `Children raised under it grow up with ${v > 0 ? 'more' : 'less'} ${t}; adults shift slowly.`);
  }
  const feel = policyFeelings(s, id);
  if (Math.abs(feel.average) >= 0.5) link('feeling:approval', feel.average, 3, `${feel.like} adult members like it and ${feel.dislike} dislike it, given who they are.`);
  link('feeling:fear', def.fear ?? 0, 4, 'It makes people more afraid of the government.');

  const e = def.effects ?? {};
  for (const [key, why] of Object.entries(FOOD_EFFECTS)) if (e[key]) link('situation:hunger', -1, 1, why);
  if (e.spoilage) link('situation:hunger', e.spoilage, 0.2, e.spoilage < 0 ? 'Less food spoils.' : 'More food spoils.');
  if (e.tribute) link('situation:hunger', 1, 1, 'Part of what every household gathers goes to the leader.');
  if (e.violence) link('situation:violence', e.violence, 0.15, e.violence < 0 ? 'It gives quarrels another way to end.' : 'It makes fighting an accepted way to settle things.');
  if (e.taboo) link('situation:violence', -tabooHold(s), 0.3, `Those who respect the taboo hold back ${Math.round(tabooHold(s) * 100)}% of their violence. It weakens as the tribe grows.`);
  if (e.lethality) link('situation:violence', e.lethality, 0.1, 'Fights more often end in a death.');
  if (e.catchRate) link('feeling:fear', e.catchRate, 0.3, 'Offenders who are caught learn to be afraid.');
  if (e.plots) link('situation:plots', e.plots, 0.3, e.plots < 0 ? 'It gives ambitious people a place and a voice.' : 'It gives ambitious people a reason to act.');
  if (e.sickness) link('situation:sickness', e.sickness, 0.15, e.sickness < 0 ? 'It keeps illness from spreading.' : 'People living close together pass illness on.');
  if (e.shelter) link('situation:sickness', -1, 1, 'Fewer die of cold in winter.');
  if (e.defence || e.palisade) link('situation:raids', -1, 0.5, 'It makes the tribe harder to attack.');
  if (e.raiding) link('situation:enemies', 1, 0.5, 'The neighbours remember who raided them.');
  if (e.trade) link('situation:enemies', -1, 0.5, 'Neighbours who trade with the tribe have less reason to attack it.');
  if (e.captives) link('situation:enemies', 1, 1, 'Taking people makes more enemies than taking food.');
  if (e.captives) link('situation:hunger', -1, 1, 'Everything slaves gather goes to the tribe, though they must be fed from it.');
  if (e.bondage) link('situation:bondage', 1, 1, 'Members made slaves do not forget what they were.');
  if (e.manumit) link('situation:bondage', -1, 0.5, 'Slaves with a way out are more reconciled to waiting for it.');
  if (e.slavesLast) link('situation:bondage', 1, 0.5, 'Hungry slaves run, and rise.');
  if (e.guardShare) link('situation:bondage', -1, 1, 'Slaves who are watched run half as often.');
  if (e.palisade) link('situation:bondage', -1, 1, 'A wall keeps people in as well as out.');
  if (e.huntYield) link('situation:game', 1, 1, 'Better hunting draws more of the tribe into hunting.');
  if (e.roaming) link('situation:game', -1, 1, 'Moving on lets the land recover.');
  if (e.roaming) link('situation:land', 1, 1, 'Without fields or herds, most of the tribe forages.');
  if (e.crops || e.herds || e.fishing) link('situation:land', -1, 1, 'Fewer people have to forage.');
  // What it does to the clans and to the gap between rich and poor, in a village.
  if (s.era === 'village') out.push(...[...CLAN_LINKS, ...WEALTH_LINKS].filter((l) => l.from === from));
  return out;
}

const trait = (t: TraitName, to: string, sign: 1 | -1, weight: number, why: string): SocietyLink => ({ from: `trait:${t}`, to: `situation:${to}`, sign, weight, why });
const feeling = (f: 'approval' | 'fear', to: string, sign: 1 | -1, weight: number, why: string): SocietyLink => ({ from: `feeling:${f}`, to: `situation:${to}`, sign, weight, why });
const knock = (from: string, to: string, weight: number, why: string): SocietyLink => ({ from: `situation:${from}`, to: `situation:${to}`, sign: 1, weight, why });

/** How people's traits and feelings drive situations, and how situations feed each other. These are the rules of the game. */
export const PEOPLE_LINKS: SocietyLink[] = [
  trait('aggression', 'violence', 1, 3, 'Aggressive people start fights. The effect rises steeply at the top.'),
  trait('aggression', 'plots', 1, 2, 'It takes aggression to move against a leader.'),
  trait('aggression', 'raids', -1, 2, 'Aggressive people fight harder for the tribe.'),
  trait('boldness', 'plots', 1, 2, 'It takes boldness to move against a leader.'),
  trait('boldness', 'raids', -1, 2, 'Bold people stand their ground.'),
  trait('boldness', 'game', 1, 1, 'Bold people choose to hunt.'),
  trait('conformity', 'defiance', -1, 3, 'Conformity is the main reason people obey.'),
  trait('cooperation', 'hunger', -1, 2, 'Cooperative people share food and hunt well together.'),
  trait('industry', 'hunger', -1, 2, 'Hard workers bring in more food.'),
  feeling('fear', 'defiance', -1, 2, 'Frightened people obey.'),
  feeling('fear', 'violence', -1, 2, 'Frightened people keep their hands to themselves.'),
  feeling('fear', 'plots', -1, 2, 'The very frightened do not move against the leader, and the fairly frightened act only in secret.'),
  feeling('fear', 'bondage', -1, 3, 'Fear is what holds slaves. A government that does not frighten cannot keep them.'),
  feeling('approval', 'defiance', -1, 1, 'People who approve of the government obey it a little more.'),
  feeling('approval', 'plots', -1, 3, 'Only the unhappy plot.'),
  feeling('approval', 'discontent', -1, 3, 'Discontent is low approval.'),
  knock('hunger', 'violence', 2, 'Hungry people fight.'),
  knock('hunger', 'defiance', 2, 'Hunger wears obedience down.'),
  knock('hunger', 'discontent', 3, 'People blame the government for empty stomachs.'),
  knock('hunger', 'sickness', 2, 'The underfed fall ill.'),
  knock('violence', 'discontent', 1, 'People think less of a government that cannot keep the peace.'),
  knock('hunger', 'bondage', 2, 'Starving slaves have nothing to lose.'),
  knock('enemies', 'raids', 3, 'Enemies raid more often and in greater numbers.'),
  knock('land', 'hunger', 2, 'Crowded foragers each bring back less.'),
  knock('game', 'hunger', 2, 'Hunters bring back less when game is scarce.'),
];

/** Links that only exist in a village, where there is wealth to hold. */
export const WEALTH_LINKS: SocietyLink[] = [
  { from: 'policy:full_time_crafters', to: 'situation:hunger', sign: -1, weight: 2, why: 'Toolmakers make all work give more, and potters keep the store from spoiling. They must be fed meanwhile.' },
  { from: 'policy:full_time_crafters', to: 'situation:sickness', sign: -1, weight: 2, why: 'Healers keep the sick alive.' },
  { from: 'policy:full_time_crafters', to: 'situation:gap', sign: 1, weight: 1, why: 'Specialists grow wealthy by their craft.' },
  { from: 'policy:market_day', to: 'situation:gap', sign: 1, weight: 1, why: 'Traders and makers earn half as much again.' },
  { from: 'policy:crafts_in_clan', to: 'situation:gap', sign: 1, weight: 2, why: 'A craft kept in one clan keeps its earnings there.' },
  knock('gap', 'discontent', 2, 'The poor think less of a government that lets a few hold everything.'),
  knock('gap', 'grievance', 1, 'The poorest clan holds the gap against you.'),
  knock('gap', 'defiance', 1, 'Where the gap is wide, the poor steal from the rich.'),
  { from: 'trait:conformity', to: 'situation:gap', sign: -1, weight: 1, why: 'People who accept how things are resent the gap less. It does not close it.' },
  ...([
    ['communal_pot', -1, 3, 'With everything shared, households have little left over to keep.'],
    ['family_stores', 1, 3, 'Households keep most of what they produce, and some produce far more than others.'],
    ['household_land', 1, 3, 'Households keep back much of what their land gives.'],
    ['clan_land', 1, 1, 'Clans keep back part of what their land gives, and share it among their own.'],
    ['inherit_eldest', 1, 2, 'Wealth passes whole to one child and gathers in a few hands.'],
    ['inherit_village', -1, 2, 'Nobody is born rich: what the dead held goes to the common store.'],
    ['inherit_clan', -1, 1, 'What the dead held is spread among their clan.'],
    ['store_levy', -1, 2, 'Takes from those who hold most.'],
    ['winter_gifts', -1, 2, 'Gives to those who hold least.'],
    ['tribute', 1, 1, 'What is paid in tribute is the leader\u2019s to keep.'],
  ] as [string, 1 | -1, number, string][]).map(([id, sign, weight, why]) => ({ from: `policy:${id}`, to: 'situation:gap', sign, weight, why })),
];

/** Links that only exist once there are clans. */
export const CLAN_LINKS: SocietyLink[] = [
  knock('violence', 'feuds', 3, 'A blow struck across clans is a matter between the clans. A killing is a much greater one.'),
  knock('feuds', 'violence', 2, 'People of feuding clans seek each other out.'),
  knock('grievance', 'discontent', 3, 'A clan with a grievance thinks less of the government, every member of it.'),
  knock('hunger', 'grievance', 2, 'A clan that goes hungry while others eat blames whoever shares out the food.'),
  { from: 'policy:feasts', to: 'situation:feuds', sign: -1, weight: 2, why: 'Eating together cools bad blood.' },
  { from: 'policy:feasts', to: 'situation:grievance', sign: -1, weight: 1, why: 'Eating together eases old wrongs.' },
  { from: 'policy:restitution', to: 'situation:feuds', sign: -1, weight: 2, why: 'A wrong that can be paid for is forgotten twice as fast.' },
  { from: 'policy:exile', to: 'situation:grievance', sign: 1, weight: 1, why: 'A clan remembers every member cast out.' },
  { from: 'policy:marry_out', to: 'situation:feuds', sign: -1, weight: 2, why: 'Every marriage ties two clans together, and a couple across clans cools what lies between them.' },
  { from: 'policy:marry_within', to: 'situation:feuds', sign: 1, weight: 1, why: 'Clans that never marry each other have nobody to speak for the other side.' },
  { from: 'policy:blood_price_clans', to: 'situation:feuds', sign: -1, weight: 3, why: 'A killing that is paid for stirs far less bad blood.' },
  { from: 'policy:heads_judge', to: 'situation:grievance', sign: -1, weight: 2, why: 'A clan does not hold against you what its own head decided.' },
  { from: 'policy:one_court', to: 'situation:grievance', sign: 1, weight: 1, why: 'A clan takes it harder when a court of all the clans casts out one of its own.' },
  { from: 'policy:feast_of_clans', to: 'situation:feuds', sign: -1, weight: 2, why: 'Every clan at one table each spring.' },
  { from: 'policy:feast_of_clans', to: 'situation:grievance', sign: -1, weight: 2, why: 'A clan that is feasted forgets a little of what it holds against you.' },
  { from: 'policy:ruling_clan_privilege', to: 'situation:grievance', sign: 1, weight: 3, why: 'Every other clan keeps count of what the ruling clan takes.' },
  { from: 'policy:fosterage', to: 'situation:feuds', sign: -1, weight: 2, why: 'Children raised in another clan\u2019s household make poor enemies of it.' },
];

/** What makes a strength or danger, and what it pushes on. Its node is `combination:<id>`. */
export function combinationLinks(def: CombinationDef): SocietyLink[] {
  const node = `combination:${def.id}`;
  const made: SocietyLink[] = def.parts
    .filter((p) => !p.node.startsWith('measure:'))
    .map((p) => ({
      from: p.node, to: node, sign: p.min != null ? 1 : -1, weight: 2,
      why: p.node.startsWith('policy:') ? `${def.name} needs it in force.` : `${def.name} needs it at ${p.min != null ? `${p.min} or more` : `${p.max} or less`}.`,
    }));
  return [...made, ...def.feeds.map((f) => ({ from: node, ...f }))];
}

/**
 * Every link in the society as it stands: policies in force, the fixed links between people and
 * situations, and the strengths and dangers that hold.
 */
export function societyLinks(s: GameState): SocietyLink[] {
  const clans = s.clans.length ? CLAN_LINKS.filter((l) => !l.from.startsWith('policy:')) : [];
  const wealth = s.era === 'village' ? WEALTH_LINKS.filter((l) => !l.from.startsWith('policy:')) : [];
  return [...s.policies.flatMap((id) => policyLinks(s, id)), ...PEOPLE_LINKS, ...clans, ...wealth, ...s.combinations.flatMap((id) => combinationLinks(COMBINATION_BY_ID[id]))];
}
