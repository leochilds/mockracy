import { GOVERNANCE } from '../content/governance';
import { POLICIES, POLICY_BY_ID } from '../content/policies';
import { clanConsent, consent, enactBar, feelingAboutChange, repealBar, type Consent } from './policies';
import { clanById, clanMembers, clansBySize, soothe, wrong } from './clans';
import { pickLeader } from './politics';
import { speakerFor } from './governing';
import { SEASONS, type Demand, type GameState } from './types';
import { avg, clamp, fact, measured, members, person, round1, type Ctx } from './util';

/** The share of members who must want a change before anyone puts it to the government. */
export const POPULAR = 0.6;
/** If fewer than this share still want it, the matter is dropped. */
export const STILL_WANTED = 0.45;
/** Quarters the government has to do what was asked. */
export const TERM = 4;
/** Nothing is asked before this quarter of a new game. */
export const FIRST_DEMAND = 6;
/** Quarters of quiet after a demand is kept, dropped or ignored. */
const REST = { kept: 12, lapsed: 4, ignored: 12 };
/** Quarters before something the government let lapse is asked for again. */
export const MEMORY = 20;

export interface PopularChange {
  policy: string;
  kind: 'enact' | 'repeal';
  consent: Consent;
  /** How strongly members feel about it, on average. */
  feeling: number;
}

const key = (d: { policy: string; kind: string; clan?: number | null }) => `${d.clan != null ? `clan${d.clan}:` : ''}${d.kind}:${d.policy}`;
const share = (c: Consent) => (c.adults ? c.for / c.adults : 0);
const whenText = (quarter: number) => `${SEASONS[quarter % 4]} of year ${Math.floor(quarter / 4) + 1}`;

/**
 * Changes the tribe might ask for, the most wanted first: ones most members want, that could be
 * made if the government chose to pay for them, and that it has not lately refused.
 */
export function popularChanges(s: GameState): PopularChange[] {
  const grown = members(s);
  const out: PopularChange[] = [];
  for (const def of POLICIES) {
    const kind = s.policies.includes(def.id) ? 'repeal' : 'enact';
    if (kind === 'enact' ? enactBar(s, def.id) : repealBar(s, def.id)) continue;
    const since = s.refused[key({ policy: def.id, kind })];
    if (since != null && s.quarter - since < MEMORY) continue;
    const c = consent(s, def.id, kind);
    if (share(c) < POPULAR) continue;
    out.push({ policy: def.id, kind, consent: c, feeling: avg(grown.map((p) => feelingAboutChange(s, p, def.id, kind))) });
  }
  return out.sort((a, b) => b.feeling - a.feeling);
}

/** A clan needs this many grown members before it asks for anything as a clan. */
export const CLAN_QUORUM = 5;
/** What doing as a clan asked, or not, does: to its grievance, and to what its members think of the government. */
export const CLAN_KEPT = { grievance: 8, approval: 4 };
export const CLAN_IGNORED = { grievance: 12 };

/** How much of a clan wants a change. */
const clanShare = (s: GameState, clan: number, policy: string, kind: 'enact' | 'repeal') => {
  const c = clanConsent(s, clan, policy, kind);
  return c.members ? c.for / c.members : 0;
};

/**
 * Changes a clan might ask for on its own account, the most wanted first: ones most of its own
 * people want and most of the village does not, that could be made, and that were not lately refused.
 */
export function clanAsks(s: GameState): (Omit<PopularChange, 'consent'> & { clan: number; for: number; members: number })[] {
  const out: ReturnType<typeof clanAsks> = [];
  const clans = clansBySize(s).filter((c) => clanMembers(s, c.id).length >= CLAN_QUORUM);
  if (!clans.length) return out;
  for (const def of POLICIES) {
    const kind = s.policies.includes(def.id) ? 'repeal' : 'enact';
    if (kind === 'enact' ? enactBar(s, def.id) : repealBar(s, def.id)) continue;
    // What most of the village wants is the village's to ask for.
    if (share(consent(s, def.id, kind)) >= POPULAR) continue;
    for (const c of clans) {
      const since = s.refused[key({ policy: def.id, kind, clan: c.id })];
      if (since != null && s.quarter - since < MEMORY) continue;
      const v = clanConsent(s, c.id, def.id, kind);
      if (v.for / v.members < POPULAR) continue;
      out.push({ policy: def.id, kind, clan: c.id, for: v.for, members: v.members, feeling: avg(clanMembers(s, c.id).map((p) => feelingAboutChange(s, p, def.id, kind))) });
    }
  }
  return out.sort((a, b) => b.feeling - a.feeling);
}

/** A demand is met when the policy is in force, or gone, however that came about. */
export const demandMet = (s: GameState, d: Demand) => s.policies.includes(d.policy) === (d.kind === 'enact');

/** What is being asked, in words: a new way, an end to one, or one in place of another. */
export function demandText(s: GameState, d: { policy: string; kind: 'enact' | 'repeal' }): string {
  const def = POLICY_BY_ID[d.policy];
  if (d.kind === 'repeal') return `an end to ${def.name}`;
  const old = def.group ? POLICIES.find((p) => p.group === def.group && s.policies.includes(p.id)) : undefined;
  return old ? `${def.name} in place of ${old.name}` : def.name;
}

/** What doing it, or not, would change under this form of governance. */
export const demandStakes = (s: GameState) => (s.governance ? GOVERNANCE[s.governance].demand : null);

function settle(s: GameState, how: keyof typeof REST): void {
  s.demand = null;
  s.demandRest = s.quarter + REST[how];
}

/** If the government has done what was asked, the tribe sees that it was heard. */
export function keepDemand(ctx: Ctx): void {
  const { s } = ctx;
  const d = s.demand;
  const stakes = demandStakes(s);
  if (!d || !stakes || !demandMet(s, d)) return;
  if (d.clan != null) {
    const clan = clanById(s, d.clan);
    measured(ctx, ['demand_kept'], () => {
      soothe(ctx, d.clan, CLAN_KEPT.grievance);
      for (const p of clanMembers(s, d.clan!)) p.approval = clamp(p.approval + CLAN_KEPT.approval);
      fact(ctx, { type: 'demand_kept', ref: d.policy, tone: 'good', text: `${clan?.name ?? 'A clan'} asked for ${demandText(s, d)} and it was done. They saw that they had been heard.` });
    });
    return settle(s, 'kept');
  }
  measured(ctx, ['demand_kept'], () => {
    for (const p of members(s)) p.approval = clamp(p.approval + stakes.kept.approval);
    s.authority = round1(Math.max(0, s.authority + stakes.kept.authority));
    const name = POLICY_BY_ID[d.policy].name;
    fact(ctx, { type: 'demand_kept', ref: d.policy, tone: 'good', text: d.kind === 'enact' ? `The tribe asked for ${name} and was given it. People saw that they had been heard.` : `The tribe asked for an end to ${name} and it is gone. People saw that they had been heard.` });
  });
  settle(s, 'kept');
}

function ignore(ctx: Ctx, d: Demand): void {
  const { s } = ctx;
  if (d.clan != null) {
    const clan = clanById(s, d.clan);
    measured(ctx, ['demand_ignored'], () => {
      fact(ctx, { type: 'demand_ignored', ref: d.policy, who: person(s, d.by) ? [d.by!] : undefined, tone: 'bad', text: `${clan?.name ?? 'A clan'} asked for ${demandText(s, d)}, waited a year, and were not answered. They will remember it.` });
      wrong(ctx, d.clan, CLAN_IGNORED.grievance, `they asked for ${demandText(s, d)} and were not answered`);
    });
    s.refused[key(d)] = s.quarter;
    return settle(s, 'ignored');
  }
  const stakes = demandStakes(s)!.ignored;
  measured(ctx, ['demand_ignored'], () => {
    const speaker = person(s, d.by);
    for (const p of members(s)) if (feelingAboutChange(s, p, d.policy, d.kind) > 0.5) p.approval = clamp(p.approval + stakes.approval);
    for (const p of s.people) p.fear = clamp(p.fear + stakes.fear);
    if (speaker) speaker.approval = clamp(speaker.approval + stakes.speaker);
    s.authority = round1(Math.max(0, s.authority + stakes.authority));
    const cost =
      s.governance === 'elder' ? 'The eldest is thought less of for it.'
      : s.governance === 'chief' ? 'The other clans say the chief hears only their own kin.'
      : s.governance === 'council' ? 'A council that does not answer is not much of a council.'
      : s.governance === 'giver' ? 'Those who eat at your table think less of the hand that feeds them.'
      : s.governance === 'strongest' ? `${speaker ? `${speaker.name} asked to their face, was refused, and nothing happened to them. ` : ''}The tribe is a little less afraid.`
      : 'Those who wanted it think less of their leader.';
    fact(ctx, { type: 'demand_ignored', ref: d.policy, who: speaker ? [speaker.id] : undefined, tone: 'bad', text: `The tribe asked for ${demandText(s, d)}, waited a year, and was not answered. ${cost}` });
  });
  s.refused[key(d)] = s.quarter;
  settle(s, 'ignored');
}

function raise(ctx: Ctx): void {
  const { s } = ctx;
  if (!s.governance) return;
  const top = popularChanges(s)[0];
  // A clan's own wish is heard in turn with the village's: never two clan asks running if the village has one of its own.
  const own = s.clans.length ? clanAsks(s)[0] : undefined;
  if (own && (!s.askedByClan || !top)) {
    const clan = clanById(s, own.clan)!;
    const head = person(s, clan.headId);
    s.askedByClan = true;
    s.demand = { policy: own.policy, kind: own.kind, by: head?.id ?? null, since: s.quarter, due: s.quarter + TERM, clan: clan.id };
    fact(ctx, {
      type: 'demand_raised', ref: own.policy, who: head ? [head.id] : undefined, tone: 'neutral',
      text: `${head ? `${head.name} speaks for ${clan.name}` : `${clan.name} speak`}: they want ${demandText(s, own)}. ${own.for} of the clan's ${own.members} members want it; most of the tribe does not. They will wait until ${whenText(s.demand.due)}.`,
    });
    return;
  }
  if (!top) return;
  s.askedByClan = false;
  // Whoever would lead if the leader did not is the one with the standing to ask.
  const speaker = speakerFor(s) ?? pickLeader(s, s.governance, s.leaderId);
  s.demand = { policy: top.policy, kind: top.kind, by: speaker?.id ?? null, since: s.quarter, due: s.quarter + TERM };
  const who = GOVERNANCE[s.governance].demand.who;
  fact(ctx, {
    type: 'demand_raised', ref: top.policy, who: speaker ? [speaker.id] : undefined, tone: 'neutral',
    text: `${speaker ? `${speaker.name} speaks for ${who}` : 'The tribe speaks'}: they want ${demandText(s, top)}. ${top.consent.for} of ${top.consent.adults} members agree. They will wait until ${whenText(s.demand.due)}.`,
  });
}

/** Each quarter: see whether a standing demand was kept, dropped or ignored, and whether a new one is raised. */
export function demands(ctx: Ctx): void {
  const { s } = ctx;
  if (!s.governance) return;
  const d = s.demand;
  if (d) {
    if (demandMet(s, d)) return keepDemand(ctx);
    const possible = !(d.kind === 'enact' ? enactBar(s, d.policy) : repealBar(s, d.policy));
    if (d.clan != null) {
      const clan = clanById(s, d.clan);
      if (!clan || !possible || clanShare(s, d.clan, d.policy, d.kind) < STILL_WANTED) {
        fact(ctx, { type: 'demand_lapsed', ref: d.policy, tone: 'neutral', text: !clan ? 'The clan that asked is no more. The matter is dropped.' : possible ? `${clan.name} no longer care enough about ${demandText(s, d)} to press for it. The matter is dropped.` : `What ${clan.name} asked for, ${demandText(s, d)}, can no longer be done. The matter is dropped.` });
        return settle(s, 'lapsed');
      }
      if (s.quarter >= d.due) ignore(ctx, d);
      return;
    }
    if (!possible || share(consent(s, d.policy, d.kind)) < STILL_WANTED) {
      fact(ctx, { type: 'demand_lapsed', ref: d.policy, tone: 'neutral', text: possible ? `The tribe no longer cares enough about ${demandText(s, d)} to press for it. The matter is dropped.` : `What the tribe asked for, ${demandText(s, d)}, can no longer be done. The matter is dropped.` });
      return settle(s, 'lapsed');
    }
    if (s.quarter >= d.due) ignore(ctx, d);
    return;
  }
  if (s.quarter >= s.demandRest) raise(ctx);
}
