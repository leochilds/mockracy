import { GOVERNANCE } from '../content/governance';
import { POLICY_BY_ID } from '../content/policies';
import type { GameState, PolicyDef } from './types';
import { fact, round1, type Ctx } from './util';

/** What a policy costs this government to enact. */
export function policyCost(s: GameState, def: PolicyDef): number {
  const discount = s.governance ? GOVERNANCE[s.governance].discounts[def.category] ?? 1 : 1;
  return Math.ceil(def.cost * discount);
}

export const repealCost = (s: GameState, def: PolicyDef) => Math.ceil(policyCost(s, def) / 3);

function requirementsMet(def: PolicyDef, active: string[], population: number | null): string | null {
  const r = def.requires;
  if (!r) return null;
  if (population != null && r.minPop && population < r.minPop) return `Needs a population of ${r.minPop}.`;
  const missing = (r.policies ?? []).filter((id) => !active.includes(id));
  if (missing.length) return `Needs ${missing.map((id) => POLICY_BY_ID[id].name).join(' and ')}.`;
  if (r.anyOf && !r.anyOf.some((id) => active.includes(id))) return `Needs ${r.anyOf.map((id) => POLICY_BY_ID[id].name).join(' or ')}.`;
  return null;
}

/** Active policies that would lose something they depend on. */
function orphaned(active: string[]): PolicyDef[] {
  return active.map((id) => POLICY_BY_ID[id]).filter((d) => requirementsMet(d, active, null) != null);
}

/** Why a policy cannot be enacted right now, or null if it can. */
export function enactBlocker(s: GameState, id: string): string | null {
  const def = POLICY_BY_ID[id];
  if (!def) return 'Unknown policy.';
  if (s.policies.includes(id)) return 'Already in force.';
  const unmet = requirementsMet(def, s.policies, s.people.length);
  if (unmet) return unmet;
  if (def.group) {
    const after = s.policies.filter((p) => POLICY_BY_ID[p].group !== def.group).concat(id);
    const broken = orphaned(after);
    if (broken.length) return `${broken[0].name} depends on what this would replace.`;
  }
  const cost = policyCost(s, def);
  if (s.authority < cost) return `Needs ${cost} authority.`;
  if (def.materialCost && s.materials < def.materialCost) return `Needs ${def.materialCost} materials.`;
  return null;
}

export function repealBlocker(s: GameState, id: string): string | null {
  const def = POLICY_BY_ID[id];
  if (!def || !s.policies.includes(id)) return 'Not in force.';
  if (def.group && def.initial) return 'This is the default. Replace it with an alternative instead.';
  const broken = orphaned(s.policies.filter((p) => p !== id));
  if (broken.length) return `${broken[0].name} depends on it.`;
  const cost = repealCost(s, def);
  if (s.authority < cost) return `Needs ${cost} authority.`;
  return null;
}

export function enact(ctx: Ctx, id: string): void {
  const { s } = ctx;
  const blocker = enactBlocker(s, id);
  if (blocker) return fact(ctx, { type: 'rejected', ref: id, text: blocker, tone: 'bad' });
  const def = POLICY_BY_ID[id];
  s.authority = round1(s.authority - policyCost(s, def));
  if (def.materialCost) s.materials = round1(s.materials - def.materialCost);
  if (def.group) {
    for (const old of s.policies.filter((p) => POLICY_BY_ID[p].group === def.group)) {
      fact(ctx, { type: 'policy_replaced', ref: old, text: `${POLICY_BY_ID[old].name} gave way to ${def.name}.` });
    }
    s.policies = s.policies.filter((p) => POLICY_BY_ID[p].group !== def.group);
  }
  s.policies.push(id);
  if (id === 'herds') s.herd = Math.max(s.herd, 6);
  if (id === 'assembly') s.lastVoteQuarter = s.quarter;
  fact(ctx, { type: 'policy_enacted', ref: id, text: `${def.name} is now the way of the tribe.`, tone: 'good' });
}

export function repeal(ctx: Ctx, id: string): void {
  const { s } = ctx;
  const blocker = repealBlocker(s, id);
  if (blocker) return fact(ctx, { type: 'rejected', ref: id, text: blocker, tone: 'bad' });
  const def = POLICY_BY_ID[id];
  s.authority = round1(s.authority - repealCost(s, def));
  s.policies = s.policies.filter((p) => p !== id);
  // Leaving a group empty falls back to its default.
  if (def.group) {
    const fallback = Object.values(POLICY_BY_ID).find((d) => d.group === def.group && d.initial);
    if (fallback) s.policies.push(fallback.id);
  }
  fact(ctx, { type: 'policy_repealed', ref: id, text: `${def.name} was abandoned.` });
}
