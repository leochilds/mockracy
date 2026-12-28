import { GOVERNANCE } from '../content/governance';
import { foundClans } from './clans';
import { foundNeighbours } from './neighbours';
import { avgApproval, avgFear } from './politics';
import { POLICIES, POLICY_BY_ID } from '../content/policies';
import type { Ending, GameState } from './types';
import { expressed, fact, has, members, type Ctx } from './util';

/** A tribe this large has become a village. */
export const ERA_POPULATION = 150;
/** A village this large has become a town, which is where the game ends for now. */
export const TOWN_POPULATION = 500;

function end(ctx: Ctx, kind: Ending['kind'], text: string): void {
  ctx.s.ending = { kind, quarter: ctx.s.quarter, text };
}

/** The assembly's confidence vote. Each adult votes on approval, nudged by habit of conformity. */
export function holdVote(ctx: Ctx): number {
  const { s, rng } = ctx;
  const voters = members(s);
  const yes = voters.filter((p) => p.approval + (expressed(p, 'conformity') - 50) * 0.3 + rng.normal() * 6 >= 50).length;
  const share = voters.length ? yes / voters.length : 1;
  s.lastVoteQuarter = s.quarter;
  fact(ctx, { type: 'vote', amount: Math.round(share * 100), tone: share >= 0.5 ? 'good' : 'bad', text: `The assembly voted on your government: ${Math.round(share * 100)}% in favour.` });
  return share;
}

/** The ways a village starts with: the defaults of choices a tribe never had to make. */
export function villageWays(s: GameState): void {
  for (const def of POLICIES) {
    if (!def.initial || def.requires?.era !== 'village') continue;
    if (!s.policies.some((id) => POLICY_BY_ID[id].group === def.group)) s.policies.push(def.id);
  }
}

/** The tribe has outgrown itself. Nothing ends: the same people and the same government go on as a village. */
export function becomeVillage(ctx: Ctx): void {
  const { s } = ctx;
  const settled = has(s, 'permanent_settlement');
  fact(ctx, {
    type: 'era_begins', ref: 'village', tone: 'good',
    text: `${settled ? 'The tribe has become a village' : 'The tribe has become a people on the move'}: too many for everyone to know everyone, or for custom alone to hold them together. A new era begins.`,
  });
  s.era = 'village';
  villageWays(s);
  foundClans(ctx);
  foundNeighbours(s);
  // A village must decide again how it is governed. Nothing else happens until it has.
  s.heritage = s.governance;
  s.pendingEvent = null;
  s.phase = 'chooseGovernance';
}

/** A village still under a tribe's government that has not yet been asked how it will be governed. */
export const unasked = (s: GameState) => s.era === 'village' && !s.ending && s.heritage == null && !!s.governance && GOVERNANCE[s.governance].era === 'tribe';

/** Checked at the end of every quarter and after every event. */
export function checkEndings(ctx: Ctx, quarterEnded: boolean): void {
  const { s } = ctx;
  if (!s.ending && s.people.length < 8) end(ctx, 'dissolved', 'Too few remain to call a tribe. The last families drifted away to join others.');

  if (!s.ending && quarterEnded) {
    const approval = avgApproval(s);
    const gov = s.governance ? GOVERNANCE[s.governance] : null;
    // Whoever rules by fear need not be liked, but must be feared. Hated and unfeared, the tribe rises.
    const byFear = gov?.loses.fear != null;
    const lost = !!gov && approval < gov.loses.approval && (!byFear || avgFear(s) < gov.loses.fear!);
    const patience = gov?.loses.patience ?? 6;
    s.lowApprovalStreak = lost ? s.lowApprovalStreak + 1 : 0;
    if (s.lowApprovalStreak === patience - 2) {
      fact(ctx, { type: 'warning', tone: 'bad', text: byFear ? 'The tribe hates its ruler and has stopped being afraid. This cannot go on much longer.' : 'The tribe has all but stopped listening to its leader. This cannot go on much longer.' });
    }
    if (s.lowApprovalStreak >= patience) {
      if (byFear) end(ctx, 'uprising', 'The tribe rose together against the rule of the strongest. No one took the old leader\'s place: they chose another way to live. Your government is over.');
      else end(ctx, 'deposed', 'The tribe stopped listening. One morning the families simply chose someone else, and your government was over.');
    }

    if (!s.ending && has(s, 'assembly') && s.quarter - s.lastVoteQuarter >= 8) {
      if (holdVote(ctx) < 0.5) end(ctx, 'voted_out', 'The assembly voted against you. Your government stepped down.');
    }

    if (!s.ending && s.era === 'tribe' && s.people.length >= ERA_POPULATION) becomeVillage(ctx);
    else if (!s.ending && s.era === 'village' && s.people.length >= TOWN_POPULATION) {
      end(ctx, 'era_complete', 'The village has become a town: more people than any one of them will ever know by name, held together by more than kinship. A new era begins.');
    }
  }

  if (s.ending) {
    s.phase = 'ended';
    s.pendingEvent = null;
    fact(ctx, { type: 'ending', ref: s.ending.kind, text: s.ending.text, tone: s.ending.kind === 'era_complete' ? 'good' : 'bad' });
  }
}
