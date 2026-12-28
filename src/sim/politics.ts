import { GOVERNANCE } from '../content/governance';
import { COMBINATION_BY_ID } from '../content/combinations';
import { POLICY_BY_ID } from '../content/policies';
import { clanOf, wrong } from './clans';
import { WITHHELD, contentClans, councilSupport, heirOf, pickVillageLeader } from './governing';
import { envy, standing } from './wealth';
import { TRAITS, type GameState, type GovernanceId, type Person } from './types';
import { avg, clamp, eff, expressed, fact, has, isSlave, measured, members, person, removePeople, round1, years, type Ctx } from './util';

/** Who holds power under a given form of governance. */
export function pickLeader(s: GameState, form: GovernanceId, except: number | null = null): Person | undefined {
  const grown = members(s).filter((p) => p.id !== except);
  if (!grown.length) return undefined;
  const best = (score: (p: Person) => number) => grown.reduce((a, b) => (score(b) > score(a) ? b : a));
  if (GOVERNANCE[form].era === 'village') return pickVillageLeader(s, form, except);
  if (form === 'elder') return best((p) => p.age);
  if (form === 'leader') return best((p) => expressed(p, 'cooperation') + expressed(p, 'boldness') + expressed(p, 'curiosity') + prime(p));
  return best(strength);
}

/** Someone outside their best years is no longer the one a tribe looks to, or fears. */
const prime = (p: Person) => (years(p) >= 18 && years(p) <= 50 ? 0 : -40);

/** How strong someone is, as the rule of the strongest counts it: nerve, violence and health, in their best years. */
export const strength = (p: Person) => expressed(p, 'aggression') + expressed(p, 'boldness') + p.health / 2 + prime(p) + (p.sex === 'm' ? 5 : 0);

/** Whether the tribe has agreed that the leader may be challenged in the open: only where the strongest rules. */
export const rightOfChallenge = (s: GameState) => !!governanceOf(s)?.byStrength && eff(s, 'ring') > 0;

/** How much stronger than the leader someone must be before they think it worth a challenge. */
export const EDGE = 5;
/** How long the tribe goes without a challenge once one has been settled, in quarters. */
export const SETTLED = 8;

/** Under a right of challenge, the strongest member other than the leader. */
export function rival(s: GameState): Person | undefined {
  if (!rightOfChallenge(s) || !person(s, s.leaderId)) return undefined;
  return pickLeader(s, s.governance!, s.leaderId);
}

/** The rival, if they are strong enough to step forward: clearly stronger than the leader. */
export function contender(s: GameState): Person | undefined {
  const leader = person(s, s.leaderId);
  const r = rival(s);
  return leader && r && strength(r) >= strength(leader) + EDGE ? r : undefined;
}

export const governanceOf = (s: GameState) => (s.governance ? GOVERNANCE[s.governance] : null);

/** How a person feels about one policy, given who they are. */
export function policyFeeling(p: Person, policyId: string, s?: GameState): number {
  const a = POLICY_BY_ID[policyId]?.approval;
  if (!a) return 0;
  let v = a.base ?? 0;
  // What a person owns shapes what they want, once some own much more than others.
  if (a.byWealth && s) v += a.byWealth * standing(s, p);
  // What favours the ruling clan is liked by it and resented by the rest.
  if (a.byRulingClan && s && s.rulingClan != null && p.clan != null) v += p.clan === s.rulingClan ? a.byRulingClan : -a.byRulingClan;
  for (const t of TRAITS) v += ((a.byTrait?.[t] ?? 0) * (expressed(p, t) - 50)) / 50;
  return v;
}

/** What each point of a clan's grievance takes from its members' approval. */
export const GRIEVANCE_WEIGHT = 0.25;
/** What it is worth to a person that one of their own kin leads. */
export const RULING_CLAN = 4;
/** What it costs the chief's line with everyone who is not of it. */
export const NOT_OURS = 3;
/** The approval between a giver who gives all that is looked for and one who gives nothing. */
export const GIVING = 14;

/** The approval a person is drifting toward. Opinion follows temperament, food and policy. */
export function approvalTarget(s: GameState, p: Person, violenceRate: number): number {
  // A slave does not weigh the government's policies. They think of it what their own condition allows:
  // little, a little more with time, and more if there is a way out for them or their children.
  if (isSlave(p)) {
    const settled = Math.min(10, (s.quarter - p.boundSince) / 4);
    return clamp(12 + settled + (eff(s, 'manumit') ? 16 : 0) + (eff(s, 'freeBirth') ? 5 : 0) - (eff(s, 'slavesLast') ? 6 : 0) - p.hunger * 0.6);
  }
  let target = 50;
  // Someone kept waiting for a place thinks less of the tribe that keeps them waiting.
  if (p.status === 'newcomer') target -= eff(s, 'bornOnly') ? 12 : 5;
  // What they make of being ruled this way at all.
  const gov = governanceOf(s);
  if (gov) {
    let temper = gov.temper.base;
    for (const t of TRAITS) if (gov.temper.byTrait[t]) temper += (expressed(p, t) - 50) * gov.temper.byTrait[t]!;
    target += temper;
  }
  // A giver is thought of as they give.
  if (s.governance === 'giver') target += (s.largesse - 0.5) * GIVING;
  target += p.hunger < 10 ? 6 : -p.hunger * 0.6;
  for (const id of s.policies) target += policyFeeling(p, id, s);
  // The poor hold a wide gap against whoever governs.
  target -= envy(s, p);
  target -= Math.min(10, violenceRate * 100);
  if (p.outsider && has(s, 'welcome')) target += 5;
  // Strengths and dangers colour what people think: good years are credited, sieges and disorder blamed.
  target += eff(s, 'content');
  // In a village a person also sees the government as their clan does.
  const clan = clanOf(s, p);
  if (clan) {
    target -= clan.grievance * GRIEVANCE_WEIGHT;
    if (person(s, s.leaderId)?.clan === clan.id) target += RULING_CLAN;
    // Where one clan rules by right, the others feel it.
    else if (s.governance === 'chief') target -= NOT_OURS;
  }
  return clamp(target);
}

export function fearTarget(s: GameState, p: Person): number {
  let target = governanceOf(s)?.baseFear ?? 0;
  for (const id of s.policies) target += POLICY_BY_ID[id]?.fear ?? 0;
  target = Math.max(0, target + eff(s, 'fearShift'));
  // Slaves are held by force, so they fear whatever force the government has, and more.
  if (isSlave(p)) target = target * 1.2 + 14;
  // Bold people are harder to frighten.
  return clamp(target * (1.3 - (expressed(p, 'boldness') / 100) * 0.6));
}

export function updateOpinion(ctx: Ctx, violenceRate: number): void {
  const { s } = ctx;
  for (const p of s.people) {
    p.approval = Math.round(p.approval + (approvalTarget(s, p, violenceRate) - p.approval) * 0.25);
    p.fear = Math.round(p.fear + (fearTarget(s, p) - p.fear) * 0.2);
  }
}

/** What the tribe thinks of its government, and how much it fears it. Slaves are not asked. */
export const avgApproval = (s: GameState) => avg(members(s).map((p) => p.approval));
export const avgFear = (s: GameState) => avg(members(s).map((p) => p.fear));
export const authorityCap = (s: GameState) => (governanceOf(s)?.authorityCap ?? 0) + eff(s, 'authorityCap');
export interface AuthoritySource {
  label: string;
  amount: number;
  /** What the amount depends on, in words the player can act on. */
  detail: string;
}

/**
 * Where this season's authority comes from, line by line. Each form of governance draws on
 * something different in the people; a few policies add their own. Nothing drains it: a policy
 * costs authority once, when it is enacted.
 */
export function authoritySources(s: GameState): AuthoritySource[] {
  const grown = members(s);
  const out: AuthoritySource[] = [];
  if (s.governance === 'elder') {
    const conformity = avg(grown.map((p) => expressed(p, 'conformity')));
    out.push({ label: 'The standing of the eldest', amount: 1.5, detail: 'Fixed.' });
    out.push({ label: 'A tribe that follows custom', amount: round1((conformity / 100) * 4.5), detail: `Average conformity is ${Math.round(conformity)}. Every 10 points is worth about 0.5. Raise it through upbringing and belief.` });
  }
  if (s.governance === 'leader') {
    const approval = avgApproval(s);
    out.push({ label: 'Being the one the tribe looks to', amount: 0.5, detail: 'Fixed.' });
    out.push({ label: 'The tribe\'s approval', amount: round1((approval / 100) * 6.5), detail: `Average approval is ${Math.round(approval)}. Every 10 points is worth about 0.7. Keep people fed and choose policies they like.` });
  }
  if (s.governance === 'strongest') {
    const fear = avgFear(s);
    out.push({ label: 'Being the strongest', amount: 2, detail: 'Fixed.' });
    out.push({ label: 'The tribe\'s fear', amount: round1((fear / 100) * 8), detail: `Average fear is ${Math.round(fear)}. Every 10 points is worth about 0.8. Fear comes from guards, judgement and punishment, and fades without them.` });
  }
  if (s.governance === 'chief') {
    const conformity = avg(grown.map((p) => expressed(p, 'conformity')));
    const line = grown.filter((p) => p.clan != null && p.clan === s.rulingClan).length;
    const share = grown.length ? line / grown.length : 0;
    out.push({ label: 'The chief\u2019s line', amount: 1.5, detail: 'Fixed.' });
    out.push({ label: 'The numbers of the ruling clan', amount: round1(Math.min(4, share * 10)), detail: `${line} of ${grown.length} members are of the ruling clan. Every tenth of the tribe is worth 1, up to 4. Kin who marry in or are adopted add to it.` });
    out.push({ label: 'A tribe that follows custom', amount: round1((conformity / 100) * 3), detail: `Average conformity is ${Math.round(conformity)}. Every 10 points is worth about 0.3.` });
  }
  if (s.governance === 'council') {
    out.push({ label: 'The council sitting', amount: 1, detail: 'Fixed.' });
    out.push({ label: 'Clans that are content', amount: round1(councilSupport(s) * 6), detail: `${contentClans(s)} of ${s.clans.length} clans are content. Each gives less the more it holds against you, and nothing once its grievance reaches ${WITHHELD}.` });
  }
  if (s.governance === 'giver') {
    out.push({ label: 'Being the one who gives', amount: 0.5, detail: 'Fixed.' });
    out.push({ label: 'What the leader\u2019s household gives away', amount: round1(s.largesse * 8), detail: `Over the last few seasons it has given ${Math.round(s.largesse * 100)}% of what was looked for. It gives from its own wealth, which comes from what households bring to its table.` });
  }
  for (const id of s.policies) {
    const amount = POLICY_BY_ID[id]?.effects?.authority ?? 0;
    if (amount) out.push({ label: POLICY_BY_ID[id].name, amount, detail: 'For as long as it is in force.' });
  }
  for (const id of s.combinations) {
    const amount = COMBINATION_BY_ID[id]?.effects?.authorityGain ?? 0;
    if (amount) out.push({ label: COMBINATION_BY_ID[id].name, amount, detail: 'For as long as it lasts.' });
  }
  return out;
}

/** Authority gained each quarter. */
export const authorityIncome = (s: GameState) => Math.max(0, round1(authoritySources(s).reduce((a, x) => a + x.amount, 0)));

export function collectAuthority(ctx: Ctx): void {
  const { s } = ctx;
  s.authority = round1(clamp(s.authority + authorityIncome(s), 0, authorityCap(s)));
}

/** If the leader is gone, someone takes their place. The government goes on; the tribe is unsettled. */
export function succession(ctx: Ctx): void {
  const { s } = ctx;
  if (!s.governance || person(s, s.leaderId)) return;
  const gov = GOVERNANCE[s.governance];
  const heir = s.governance === 'chief' ? person(s, s.heirId) : undefined;
  const next = pickLeader(s, s.governance);
  s.leaderId = next?.id ?? null;
  if (!next) return;
  for (const p of s.people) {
    p.approval = clamp(p.approval - gov.succession.approval);
    if (gov.succession.fear) p.fear = clamp(p.fear - gov.succession.fear);
  }
  if (s.governance === 'chief') {
    s.rulingClan ??= next.clan;
    const disputed = !heir || heir.id !== next.id;
    s.heirId = heirOf(s)?.id ?? null;
    if (disputed) {
      fact(ctx, { type: 'succession', who: [next.id], ref: 'disputed', tone: 'bad', text: `The chief left no grown heir. ${next.name}, the oldest of the ruling clan, took their place, and the other clans do not accept it quietly.` });
      for (const c of s.clans) if (c.id !== s.rulingClan) wrong(ctx, c.id, DISPUTED_SUCCESSION, `${next.name} became chief with no clear right to it`);
      s.authority = round1(s.authority / 2);
      return;
    }
  }
  fact(ctx, { type: 'succession', who: [next.id], tone: 'neutral', text: `${gov.succession.how}${next.name}${gov.succession.after ?? ''}. The tribe is unsettled.` });
}

/** What every other clan holds against a chief who took the place with no clear right to it. */
export const DISPUTED_SUCCESSION = 10;

/**
 * Under the strongest, whoever kills the leader is the leader: that is the rule of strength working
 * as intended, not the end of it. The new master inherits the laws but not the old one's hold:
 * half the stored authority is lost, the tribe gives them a fresh hearing, and everyone has just
 * been shown what they are capable of.
 */
export function seizeByStrength(ctx: Ctx, rival: Person, how: string): void {
  const { s } = ctx;
  measured(ctx, ['succession'], () => {
    const old = person(s, s.leaderId);
    if (old && old.id !== rival.id) {
      fact(ctx, { type: 'death', who: [old.id], ref: 'violence', tone: 'bad', text: `${old.name}, who led the tribe, ${how}.` });
      removePeople(s, [old.id]);
    }
    s.leaderId = rival.id;
    s.authority = round1(s.authority / 2);
    s.lowApprovalStreak = 0;
    for (const p of s.people) {
      p.approval = Math.round(p.approval + (45 - p.approval) * 0.4);
      p.fear = clamp(p.fear + 6);
    }
    rival.approval = 90;
    rival.fear = 0;
    fact(ctx, { type: 'succession', who: [rival.id], ref: 'strength', tone: 'neutral', text: `${rival.name} now rules by strength. Half of your stored authority went with the old leader.` });
  });
}

/**
 * Under a right of challenge the leader has lost in the open, or stood down. This is the rule of strength
 * working as the tribe agreed it should: the old leader lives, and little is lost by the change.
 */
export function yieldByStrength(ctx: Ctx, winner: Person, fought: boolean): void {
  const { s } = ctx;
  measured(ctx, ['succession'], () => {
    const old = person(s, s.leaderId);
    if (old && fought) old.health = clamp(old.health - 30);
    s.leaderId = winner.id;
    s.authority = round1(s.authority * 0.8);
    s.lowApprovalStreak = 0;
    s.challengeRest = s.quarter + SETTLED;
    for (const p of s.people) {
      p.approval = Math.round(p.approval + (50 - p.approval) * 0.2);
      p.fear = clamp(p.fear + 3);
    }
    winner.approval = 90;
    winner.fear = 0;
    const how = old ? (fought ? `${winner.name} beat ${old.name} before the tribe` : `${old.name} stood down before the tribe for ${winner.name}`) : `${winner.name} stepped forward`;
    fact(ctx, { type: 'succession', who: [winner.id], ref: 'ring', tone: 'neutral', text: `${how}. ${winner.name} now rules by strength${old ? `, and ${old.name} lives` : ''}. A fifth of your stored authority went with the change.` });
  });
}

/** The leader has been killed by someone who meant to. What that means depends on how the tribe is ruled. */
export function leaderKilled(ctx: Ctx, killer: Person): void {
  const { s } = ctx;
  // Where the tribe agreed that strength is shown in the open, a killing in the night is not strength. Nothing is left of the agreement.
  if (rightOfChallenge(s)) {
    s.ending = { kind: 'assassinated', quarter: s.quarter, text: `The tribe had agreed that strength is shown in the open. ${killer.name} killed the leader in the night and proved the agreement worthless, and the rule of the strongest ended with it. Your government is over.` };
    return;
  }
  if (governanceOf(s)?.byStrength) return seizeByStrength(ctx, killer, `was killed in the night by ${killer.name}`);
  s.ending = { kind: 'assassinated', quarter: s.quarter, text: `${killer.name} killed the leader in the night, and those who had been afraid stood aside. Your government is over.` };
}
