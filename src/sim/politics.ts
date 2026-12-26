import { GOVERNANCE } from '../content/governance';
import { POLICY_BY_ID } from '../content/policies';
import { TRAITS, type GameState, type GovernanceId, type Person } from './types';
import { adults, avg, clamp, eff, expressed, fact, has, person, round1, years, type Ctx } from './util';

/** Who holds power under a given form of governance. */
export function pickLeader(s: GameState, form: GovernanceId): Person | undefined {
  const grown = adults(s);
  if (!grown.length) return undefined;
  const best = (score: (p: Person) => number) => grown.reduce((a, b) => (score(b) > score(a) ? b : a));
  if (form === 'elder') return best((p) => p.age);
  const prime = (p: Person) => (years(p) >= 18 && years(p) <= 50 ? 0 : -40);
  if (form === 'leader') return best((p) => expressed(p, 'cooperation') + expressed(p, 'boldness') + expressed(p, 'curiosity') + prime(p));
  return best((p) => expressed(p, 'aggression') + expressed(p, 'boldness') + p.health / 2 + prime(p) + (p.sex === 'm' ? 5 : 0));
}

export const governanceOf = (s: GameState) => (s.governance ? GOVERNANCE[s.governance] : null);

/** How a person feels about one policy, given who they are. */
export function policyFeeling(p: Person, policyId: string): number {
  const a = POLICY_BY_ID[policyId]?.approval;
  if (!a) return 0;
  let v = a.base ?? 0;
  for (const t of TRAITS) v += ((a.byTrait?.[t] ?? 0) * (expressed(p, t) - 50)) / 50;
  return v;
}

/** The approval a person is drifting toward. Opinion follows temperament, food and policy. */
export function approvalTarget(s: GameState, p: Person, violenceRate: number): number {
  let target = 50;
  if (s.governance === 'elder') target += (expressed(p, 'conformity') - 50) * 0.25;
  if (s.governance === 'leader') target += 4 + (expressed(p, 'cooperation') - 50) * 0.1;
  if (s.governance === 'strongest') target += -10 + (expressed(p, 'conformity') - 50) * 0.15 - (expressed(p, 'boldness') - 50) * 0.15;
  target += p.hunger < 10 ? 6 : -p.hunger * 0.6;
  for (const id of s.policies) target += policyFeeling(p, id);
  target -= Math.min(10, violenceRate * 100);
  if (p.outsider && has(s, 'welcome')) target += 5;
  return clamp(target);
}

export function fearTarget(s: GameState, p: Person): number {
  let target = governanceOf(s)?.baseFear ?? 0;
  for (const id of s.policies) target += POLICY_BY_ID[id]?.fear ?? 0;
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

export const avgApproval = (s: GameState) => avg(adults(s).map((p) => p.approval));
export const avgFear = (s: GameState) => avg(adults(s).map((p) => p.fear));
export const authorityCap = (s: GameState) => (governanceOf(s)?.authorityCap ?? 0) + eff(s, 'authorityCap');
export const upkeep = (s: GameState) => s.policies.reduce((a, id) => a + (POLICY_BY_ID[id]?.upkeep ?? 0), 0);

/** Authority gained each quarter, before upkeep. Each form of governance draws on something different. */
export function authorityIncome(s: GameState): number {
  const grown = adults(s);
  let income = 0;
  if (s.governance === 'elder') income = 1.5 + (avg(grown.map((p) => expressed(p, 'conformity'))) / 100) * 4.5;
  if (s.governance === 'leader') income = 0.5 + (avgApproval(s) / 100) * 6.5;
  if (s.governance === 'strongest') income = 2 + (avgFear(s) / 100) * 8;
  return round1(income + eff(s, 'authority'));
}

export function collectAuthority(ctx: Ctx): void {
  const { s } = ctx;
  const net = authorityIncome(s) - upkeep(s);
  s.authority = round1(clamp(s.authority + net, 0, authorityCap(s)));
  if (net < 0 && s.authority <= 0) {
    // Nothing left to hold the tribe to its costliest custom.
    const needed = (d: { id: string }) =>
      s.policies.some((id) => {
        const r = POLICY_BY_ID[id].requires;
        return r?.policies?.includes(d.id) || (r?.anyOf?.includes(d.id) && !r.anyOf.some((o) => o !== d.id && s.policies.includes(o)));
      });
    const costly = s.policies
      .map((id) => POLICY_BY_ID[id])
      .filter((d) => d.upkeep > 0 && !d.initial && d.group !== 'settlement' && !needed(d))
      .sort((a, b) => b.upkeep - a.upkeep || a.id.localeCompare(b.id))[0];
    if (costly) {
      s.policies = s.policies.filter((id) => id !== costly.id);
      fact(ctx, { type: 'policy_lapsed', ref: costly.id, tone: 'bad', text: `Without the authority to uphold it, ${costly.name} lapsed.` });
    }
  }
}

/** If the leader is gone, someone takes their place. The government goes on; the tribe is unsettled. */
export function succession(ctx: Ctx): void {
  const { s } = ctx;
  if (!s.governance || person(s, s.leaderId)) return;
  const next = pickLeader(s, s.governance);
  s.leaderId = next?.id ?? null;
  if (!next) return;
  const shock = s.governance === 'elder' ? 6 : s.governance === 'leader' ? 10 : 4;
  for (const p of s.people) {
    p.approval = clamp(p.approval - shock);
    if (s.governance === 'strongest') p.fear = clamp(p.fear - 12);
  }
  const how = s.governance === 'elder' ? 'As the oldest, ' : s.governance === 'leader' ? 'The tribe now looks to ' : 'After a struggle, power passed to ';
  fact(ctx, { type: 'succession', who: [next.id], tone: 'neutral', text: `${how}${next.name}${s.governance === 'elder' ? ' now speaks for the tribe' : ''}. The tribe is unsettled.` });
}
