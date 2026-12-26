import { avgApproval } from './politics';
import type { Ending } from './types';
import { adults, expressed, fact, has, type Ctx } from './util';

export const ERA_POPULATION = 150;

function end(ctx: Ctx, kind: Ending['kind'], text: string): void {
  ctx.s.ending = { kind, quarter: ctx.s.quarter, text };
}

/** The assembly's confidence vote. Each adult votes on approval, nudged by habit of conformity. */
export function holdVote(ctx: Ctx): number {
  const { s, rng } = ctx;
  const voters = adults(s);
  const yes = voters.filter((p) => p.approval + (expressed(p, 'conformity') - 50) * 0.3 + rng.normal() * 6 >= 50).length;
  const share = voters.length ? yes / voters.length : 1;
  s.lastVoteQuarter = s.quarter;
  fact(ctx, { type: 'vote', amount: Math.round(share * 100), tone: share >= 0.5 ? 'good' : 'bad', text: `The assembly voted on your government: ${Math.round(share * 100)}% in favour.` });
  return share;
}

/** Checked at the end of every quarter and after every event. */
export function checkEndings(ctx: Ctx, quarterEnded: boolean): void {
  const { s } = ctx;
  if (!s.ending && s.people.length < 8) end(ctx, 'dissolved', 'Too few remain to call a tribe. The last families drifted away to join others.');

  if (!s.ending && quarterEnded) {
    const approval = avgApproval(s);
    const limit = s.governance === 'leader' ? 30 : s.governance === 'elder' ? 22 : 0;
    const patience = s.governance === 'leader' ? 6 : 8;
    s.lowApprovalStreak = approval < limit ? s.lowApprovalStreak + 1 : 0;
    if (s.lowApprovalStreak === patience - 2) fact(ctx, { type: 'warning', tone: 'bad', text: 'The tribe has all but stopped listening to its leader. This cannot go on much longer.' });
    if (s.lowApprovalStreak >= patience) end(ctx, 'deposed', 'The tribe stopped listening. One morning the families simply chose someone else, and your government was over.');

    if (!s.ending && has(s, 'assembly') && s.quarter - s.lastVoteQuarter >= 8) {
      if (holdVote(ctx) < 0.5) end(ctx, 'voted_out', 'The assembly voted against you. Your government stepped down.');
    }

    s.surplusStreak = s.lastFed >= 0.98 && s.food >= s.people.length * 0.25 ? s.surplusStreak + 1 : 0;
    if (!s.ending && s.people.length >= ERA_POPULATION && has(s, 'permanent_settlement') && s.surplusStreak >= 4) {
      end(ctx, 'era_complete', 'The tribe has become a village: settled, fed through every season, and too large for everyone to know everyone. A new era begins.');
    }
  }

  if (s.ending) {
    s.phase = 'ended';
    s.pendingEvent = null;
    fact(ctx, { type: 'ending', ref: s.ending.kind, text: s.ending.text, tone: s.ending.kind === 'era_complete' ? 'good' : 'bad' });
  }
}
