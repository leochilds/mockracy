import { TRAITS, type GameState, type PolicyDef, type TraitName, type Traits } from '../sim';

export const TRAIT_LABEL: Record<TraitName, string> = {
  aggression: 'Aggression',
  cooperation: 'Cooperation',
  industry: 'Industry',
  curiosity: 'Curiosity',
  conformity: 'Conformity',
  boldness: 'Boldness',
};

export const TRAIT_HELP: Record<TraitName, string> = {
  aggression: 'How readily someone fights. Drives violence, and strength against raiders.',
  cooperation: 'How much someone shares and works with others. Drives food sharing and group hunts.',
  industry: 'How hard someone works. Drives how much food they bring in.',
  curiosity: 'How open someone is to new things. Shapes crafts and attitudes to strangers.',
  conformity: 'How much someone follows custom and law. The main reason people obey.',
  boldness: 'How much risk someone takes. Drives hunting, leaving, resisting fear and challenging leaders.',
};

const HIGH: Record<TraitName, string> = { aggression: 'quick to fight', cooperation: 'generous', industry: 'hard-working', curiosity: 'curious', conformity: 'bound by custom', boldness: 'bold' };
const LOW: Record<TraitName, string> = { aggression: 'gentle', cooperation: 'self-interested', industry: 'easy-going', curiosity: 'set in its ways', conformity: 'independent-minded', boldness: 'cautious' };

/** A sentence describing a tribe's inborn character. */
export function describeTemperament(t: Traits): string {
  const marked = TRAITS.map((k) => ({ k, v: t[k] })).filter((x) => Math.abs(x.v) >= 5).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 3);
  if (!marked.length) return 'By nature these people are unremarkable: no trait stands out.';
  const words = marked.map((x) => (x.v > 0 ? HIGH[x.k] : LOW[x.k]));
  const list = words.length === 1 ? words[0] : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
  return `By nature these people are ${list}.`;
}

export const seasonName = (s: GameState) => ['Spring', 'Summer', 'Autumn', 'Winter'][s.quarter % 4];
export const yearNumber = (s: GameState) => Math.floor(s.quarter / 4) + 1;
export const when = (quarter: number) => `${['Spring', 'Summer', 'Autumn', 'Winter'][quarter % 4]}, year ${Math.floor(quarter / 4) + 1}`;

export const ROLE_LABEL: Record<string, string> = {
  child: 'Child', forage: 'Forager', hunt: 'Hunter', fish: 'Fisher', farm: 'Farmer', herd: 'Herder', craft: 'Maker', guard: 'Guard', elder: 'Elder', toolmaker: 'Toolmaker', potter: 'Potter', healer: 'Healer', trader: 'Trader',
};

/** Plain-language consequences of a policy, read from its data. */
export function policyNotes(def: PolicyDef): string[] {
  const out: string[] = [];
  if (def.nurture) {
    const up = TRAITS.filter((t) => (def.nurture![t] ?? 0) > 0).map((t) => TRAIT_LABEL[t].toLowerCase());
    const down = TRAITS.filter((t) => (def.nurture![t] ?? 0) < 0).map((t) => TRAIT_LABEL[t].toLowerCase());
    if (up.length) out.push(`Children grow up with more ${up.join(' and ')}.`);
    if (down.length) out.push(`Children grow up with less ${down.join(' and ')}.`);
  }
  const by = def.approval?.byTrait;
  if (by) {
    const liked = TRAITS.filter((t) => (by[t] ?? 0) > 0).map((t) => `high ${TRAIT_LABEL[t].toLowerCase()}`);
    const disliked = TRAITS.filter((t) => (by[t] ?? 0) < 0).map((t) => `high ${TRAIT_LABEL[t].toLowerCase()}`);
    if (liked.length) out.push(`Liked by people with ${liked.join(' or ')}.`);
    if (disliked.length) out.push(`Disliked by people with ${disliked.join(' or ')}.`);
  }
  if ((def.approval?.byWealth ?? 0) > 0) out.push('Where some hold much more than others, the rich are for it and the poor against.');
  if ((def.approval?.byWealth ?? 0) < 0) out.push('Where some hold much more than others, the poor are for it and the rich against.');
  if ((def.approval?.base ?? 0) > 0) out.push('Generally popular.');
  if ((def.approval?.base ?? 0) < 0) out.push('Generally unpopular.');
  if (def.fear) out.push('Makes people more afraid of the government.');
  const e = def.effects ?? {};
  if (e.immigration === 0) out.push('No strangers join the tribe. It grows only by its own children.');
  if ((e.immigration ?? 0) > 1) out.push('Strangers join about three times as often, when the tribe is well fed.');
  if (e.trial) out.push('Newcomers count as people and fight for the tribe, but have no say in what a change costs or in what gives you authority. Slightly fewer strangers come.');
  if (e.bornOnly) out.push('Newcomers never get a say. Far fewer strangers come.');
  if (e.captives) out.push('Slaves count towards the size of the tribe. Fear is what holds them: unafraid slaves run, and three or more can rise together. Raiding for captives makes enemies faster.');
  if (e.manumit) out.push('Slaves think better of the tribe while they wait, so fewer run or rise. The tribe gains members with natures from outside.');
  if (e.slavesLast) out.push('Only matters when there is not enough food to go round.');
  if (e.raiding) out.push('Every season of raiding raises the neighbours\u2019 enmity, so their raiders come more often and in greater numbers.');
  if (e.trade) out.push('The neighbours\u2019 enmity fades twice as fast, and settles lower.');
  if (e.pairRate) out.push('Couples form sooner.');
  if (e.birthRate) out.push('More children are born.');
  if (def.requires?.minPop) out.push(`Only works in a tribe of ${def.requires.minPop} or more.`);
  if (def.effects?.authority) out.push(`Brings in ${def.effects.authority} authority every season.`);
  if (def.effects?.authorityCap) out.push(`Lets you hold ${def.effects.authorityCap} more authority.`);
  if (def.law) out.push('This is a law. It only works as far as people follow it.');
  return out;
}
