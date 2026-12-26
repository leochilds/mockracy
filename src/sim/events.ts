import { EVENT_BY_ID, EVENTS } from '../content/events';
import { GOVERNANCE } from '../content/governance';
import { eff, expressed, fact, measured, members, type Ctx } from './util';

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

/** Each quarter: a plot if one is ripe, otherwise perhaps something from the wider world. */
export function drawEvent(ctx: Ctx): void {
  const { s, rng } = ctx;
  const plotters = conspirators(s);
  if (plotters.length && s.governance) {
    const chance = Math.min(0.35, 0.04 * plotters.length * GOVERNANCE[s.governance].plotFactor * Math.max(0.2, 1 + eff(s, 'plots')));
    if (rng.chance(chance)) {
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
