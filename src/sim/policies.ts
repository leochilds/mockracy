import { GOVERNANCE } from '../content/governance';
import { POLICY_BY_ID } from '../content/policies';
import { policyFeeling } from './politics';
import type { Era, GameState, Person, PolicyDef } from './types';
import { release } from './bondage';
import { AGGRIEVED, clanMembers, wrong } from './clans';
import { eff, expressed, fact, members, round1, slaves, type Ctx } from './util';

export interface Consent {
  /** Adults who want the change, who oppose it, and all adults. */
  for: number;
  against: number;
  /** Adults who oppose it but are too afraid of the government to say so. They do not count against. */
  silenced: number;
  adults: number;
  /** What the change costs compared with a tribe that does not care either way: 0.4 to 1.6. */
  multiplier: number;
  /** Under a council of clan heads, the clans for and against: these set the cost, not the heads counted. */
  clans?: { for: number; against: number; of: number };
}

/**
 * What one person would gain from a change over what it replaces: how much better they like the
 * way of living it brings than the one it ends.
 */
export function preference(s: GameState, p: Person, id: string, kind: 'enact' | 'repeal'): number {
  const def = POLICY_BY_ID[id];
  const others = def.group ? Object.values(POLICY_BY_ID).filter((d) => d.group === def.group && d.id !== id) : [];
  if (kind === 'enact') return policyFeeling(p, id, s) - others.filter((d) => s.policies.includes(d.id)).reduce((a, d) => a + policyFeeling(p, d.id, s), 0);
  const fallback = others.find((d) => d.initial);
  return (fallback ? policyFeeling(p, fallback.id, s) : 0) - policyFeeling(p, id, s);
}

/** A preference this strong settles the matter for a person, whatever their appetite for change. */
export const DECIDED = 1;

/**
 * How one person feels about a change, as opposed to living under a policy. Someone who clearly
 * likes or dislikes what it would bring feels exactly that. Someone with no strong view goes by
 * their appetite for change itself: the curious welcome anything new, the conforming resist it,
 * and the hungry will try anything. This is opinion, not behaviour: someone can oppose a law and
 * obey it, or want one and break it.
 */
export function feelingAboutChange(s: GameState, p: Person, id: string, kind: 'enact' | 'repeal'): number {
  const f = preference(s, p, id, kind);
  if (Math.abs(f) >= DECIDED) return f;
  return f + ((expressed(p, 'curiosity') - expressed(p, 'conformity')) / 50) * 2 + p.hunger / 20;
}

/** Someone this afraid of the government keeps their objections to themselves. */
export const COWED = 40;

/** Who is for and against a change, and what that does to its cost. */
export function consent(s: GameState, id: string, kind: 'enact' | 'repeal' = 'enact'): Consent {
  // Slaves are not asked.
  const grown = members(s);
  let yes = 0;
  let no = 0;
  let silenced = 0;
  for (const p of grown) {
    const f = feelingAboutChange(s, p, id, kind);
    if (f > 0.5) yes++;
    else if (f < -0.5) p.fear >= COWED ? silenced++ : no++;
  }
  if (s.governance === 'council' && s.clans.length) {
    // The heads decide, each as their clan would have them. A clan with a grievance is against whatever is put to it.
    let clansFor = 0;
    let clansNo = 0;
    for (const c of s.clans) {
      const v = clanConsent(s, c.id, id, kind);
      if (c.grievance >= AGGRIEVED || v.against > v.members / 2) clansNo++;
      else if (v.for > v.members / 2) clansFor++;
    }
    return { for: yes, against: no, silenced, adults: grown.length, multiplier: 1 - 0.6 * ((clansFor - clansNo) / s.clans.length), clans: { for: clansFor, against: clansNo, of: s.clans.length } };
  }
  const net = grown.length ? (yes - no) / grown.length : 0;
  return { for: yes, against: no, silenced, adults: grown.length, multiplier: 1 - 0.6 * net };
}

/** What a policy would cost a tribe that did not care either way. */
export function baseCost(s: GameState, def: PolicyDef): number {
  const discount = s.governance ? GOVERNANCE[s.governance].discounts[def.category] ?? 1 : 1;
  return Math.ceil(def.cost * discount);
}

/** How the tribe as a whole takes to change of any kind: open minds make it cheaper, a tribe set in its ways dearer. */
export const appetiteForChange = (s: GameState) => Math.max(0.5, 1 + eff(s, 'reform'));

/** What a policy costs this government to enact: less if the tribe wants it, more if it does not. */
export function policyCost(s: GameState, def: PolicyDef): number {
  return Math.max(1, Math.round(baseCost(s, def) * consent(s, def.id, 'enact').multiplier * appetiteForChange(s)));
}

/** Abandoning a policy is cheaper than enacting one, and also depends on who wants it gone. */
export function repealCost(s: GameState, def: PolicyDef): number {
  return Math.max(1, Math.round((baseCost(s, def) / 3) * consent(s, def.id, 'repeal').multiplier * appetiteForChange(s)));
}

function requirementsMet(def: PolicyDef, active: string[], population: number | null, era: Era | null = null, governance: GameState['governance'] = null): string | null {
  const r = def.requires;
  if (!r) return null;
  if (era && r.era && r.era !== era && era === 'tribe') return 'This is a matter for a village, not a tribe.';
  if (governance && r.governance && !r.governance.includes(governance)) return `Only under ${r.governance.map((g) => GOVERNANCE[g].name.replace(/^The /, 'the ')).join(' or ')}.`;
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

/** Why a policy could not be enacted whatever the government had to spend, or null if only the price stands in the way. */
export function enactBar(s: GameState, id: string): string | null {
  const def = POLICY_BY_ID[id];
  if (!def) return 'Unknown policy.';
  if (s.policies.includes(id)) return 'Already in force.';
  const unmet = requirementsMet(def, s.policies, s.people.length, s.era, s.governance);
  if (unmet) return unmet;
  if (def.group) {
    const after = s.policies.filter((p) => POLICY_BY_ID[p].group !== def.group).concat(id);
    const broken = orphaned(after);
    if (broken.length) return `${broken[0].name} depends on what this would replace.`;
  }
  return null;
}

/** Why a policy cannot be enacted right now, or null if it can. */
export function enactBlocker(s: GameState, id: string): string | null {
  const bar = enactBar(s, id);
  if (bar) return bar;
  const def = POLICY_BY_ID[id];
  const cost = policyCost(s, def);
  if (s.authority < cost) return `Needs ${cost} authority.`;
  if (def.materialCost && s.materials < def.materialCost) return `Needs ${def.materialCost} materials.`;
  return null;
}

export function repealBar(s: GameState, id: string): string | null {
  const def = POLICY_BY_ID[id];
  if (!def || !s.policies.includes(id)) return 'Not in force.';
  if (def.group && def.initial) return 'This is the default. Replace it with an alternative instead.';
  const broken = orphaned(s.policies.filter((p) => p !== id));
  if (broken.length) return `${broken[0].name} depends on it.`;
  return null;
}

export function repealBlocker(s: GameState, id: string): string | null {
  const bar = repealBar(s, id);
  if (bar) return bar;
  const def = POLICY_BY_ID[id];
  const cost = repealCost(s, def);
  if (s.authority < cost) return `Needs ${cost} authority.`;
  return null;
}

/** What it adds to a clan's grievance to make a change most of it is against. */
export const CROSSED = 8;

/** How one clan stands on a change: its grown members for and against. */
export function clanConsent(s: GameState, clan: number, id: string, kind: 'enact' | 'repeal'): { for: number; against: number; members: number } {
  const grown = clanMembers(s, clan);
  let yes = 0;
  let no = 0;
  for (const p of grown) {
    const f = feelingAboutChange(s, p, id, kind);
    if (f > 0.5) yes++;
    else if (f < -0.5) no++;
  }
  return { for: yes, against: no, members: grown.length };
}

/** The clans more than half of whose members are against a change. */
export function clansAgainst(s: GameState, id: string, kind: 'enact' | 'repeal'): number[] {
  return s.clans.filter((c) => {
    const v = clanConsent(s, c.id, id, kind);
    return v.members >= 3 && v.against > v.members / 2;
  }).map((c) => c.id);
}

export function enact(ctx: Ctx, id: string): void {
  const { s } = ctx;
  const blocker = enactBlocker(s, id);
  if (blocker) return fact(ctx, { type: 'rejected', ref: id, text: blocker, tone: 'bad' });
  const def = POLICY_BY_ID[id];
  const crossed = clansAgainst(s, id, 'enact');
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
  if (id === 'no_slaves') release(ctx, slaves(s), 'abolished', 'The tribe decided that no one is owned. Every slave became a member.');
  if (id === 'assembly') s.lastVoteQuarter = s.quarter;
  fact(ctx, { type: 'policy_enacted', ref: id, text: `${def.name} is now the way of the tribe.`, tone: 'good' });
  for (const c of crossed) wrong(ctx, c, CROSSED, `${def.name} was brought in against their wishes`);
}

export function repeal(ctx: Ctx, id: string): void {
  const { s } = ctx;
  const blocker = repealBlocker(s, id);
  if (blocker) return fact(ctx, { type: 'rejected', ref: id, text: blocker, tone: 'bad' });
  const def = POLICY_BY_ID[id];
  const crossed = clansAgainst(s, id, 'repeal');
  s.authority = round1(s.authority - repealCost(s, def));
  s.policies = s.policies.filter((p) => p !== id);
  // Leaving a group empty falls back to its default.
  if (def.group) {
    const fallback = Object.values(POLICY_BY_ID).find((d) => d.group === def.group && d.initial);
    if (fallback) s.policies.push(fallback.id);
  }
  fact(ctx, { type: 'policy_repealed', ref: id, text: `${def.name} was abandoned.` });
  for (const c of crossed) wrong(ctx, c, CROSSED, `${def.name} was abandoned against their wishes`);
}
