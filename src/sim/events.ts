import { EVENT_BY_ID, EVENTS } from '../content/events';
import { GOVERNANCE } from '../content/governance';
import { contender } from './politics';
import { eff, expressed, fact, measured, members, season, type Ctx } from './util';

/** Raise an event. Events without choices, or ones the tribe is prepared for, resolve at once. */
export function triggerEvent(ctx: Ctx, id: string, given?: Record<string, number>): void {
  const { s } = ctx;
  const def = EVENT_BY_ID[id];
  if (!def) throw new Error(`Unknown event: ${id}`);
  const averted = def.averted?.(s);
  if (averted) {
    fact(ctx, { type: 'event_averted', ref: id, text: averted, tone: 'good' });
    return;
  }
  const data = given ?? def.setup?.(ctx) ?? {};
  if (def.auto) {
    fact(ctx, { type: 'event', ref: id, text: def.title, tone: 'neutral' });
    measured(ctx, ['event_result'], () => def.auto!(ctx, data));
    return;
  }
  s.pendingEvent = { id, data };
  s.phase = 'event';
  fact(ctx, { type: 'event', ref: id, text: `${def.title}. ${def.text(s, data)}`, tone: 'neutral' });
}

export function resolveEvent(ctx: Ctx, choice: number): void {
  const { s } = ctx;
  const pending = s.pendingEvent;
  if (s.phase !== 'event' || !pending) return fact(ctx, { type: 'rejected', text: 'There is nothing to decide.', tone: 'bad' });
  const option = EVENT_BY_ID[pending.id].choices?.[choice];
  if (!option) return fact(ctx, { type: 'rejected', text: 'That is not one of the options.', tone: 'bad' });
  const blocked = option.blocked?.(s);
  if (blocked) return fact(ctx, { type: 'rejected', text: blocked, tone: 'bad' });
  s.pendingEvent = null;
  s.phase = 'playing';
  fact(ctx, { type: 'event_choice', ref: pending.id, amount: choice, text: option.label, tone: 'neutral' });
  measured(ctx, ['event_result'], () => option.apply(ctx, pending.data));
}

/** People who might move against the government: aggressive, bold and unhappy. */
export function conspirators(ctx: Ctx['s']) {
  return members(ctx).filter((p) => p.id !== ctx.leaderId && expressed(p, 'aggression') > 60 && expressed(p, 'boldness') > 60 && p.approval < 35 && p.fear < 75);
}

/** Past this many members, plotters count by their share of the village and not by their number. */
export const CROWD = 40;

/**
 * The chance that someone moves against the government this season. In a tribe every malcontent is known
 * and counts; in a village a handful is lost in the crowd, and it takes the same share of the people to be as dangerous.
 */
export function plotChance(s: Ctx['s']): number {
  if (!s.governance) return 0;
  const plotters = conspirators(s).length;
  const weight = s.era === 'village' ? Math.min(1, CROWD / Math.max(1, members(s).length)) : 1;
  return Math.min(0.35, 0.04 * plotters * weight * GOVERNANCE[s.governance].plotFactor * Math.max(0.2, 1 + eff(s, 'plots')));
}

/**
 * Under a right of challenge, each spring whoever is strong enough steps forward. Returns true if someone did.
 * Who it is follows from the people alone: no chance is involved.
 */
export function challenge(ctx: Ctx): boolean {
  const { s } = ctx;
  if (season(s) !== 'spring' || s.quarter < s.challengeRest) return false;
  const who = contender(s);
  if (!who) return false;
  triggerEvent(ctx, 'ring', { who: who.id });
  return true;
}

/** Each quarter: a plot if one is ripe, otherwise perhaps something from the wider world. */
export function drawEvent(ctx: Ctx): void {
  const { s, rng } = ctx;
  const plotters = conspirators(s);
  if (plotters.length && s.governance) {
    if (rng.chance(plotChance(s))) {
      const who = rng.pick(plotters);
      // The frightened do not challenge in the open, and many of them never act at all.
      if (who.fear < 40) return triggerEvent(ctx, 'challenger', { who: who.id });
      if (rng.chance(0.5)) return triggerEvent(ctx, 'assassin', { who: who.id });
    }
  }
  if (!rng.chance(0.45)) return;
  const def = rng.weighted(EVENTS, (e) => e.weight(s));
  if (def) triggerEvent(ctx, def.id);
}
