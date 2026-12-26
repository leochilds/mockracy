import { summarise } from './setup';
import { type Ctx } from './util';

/** Everything that happens when the player ends a quarter. */
export function runQuarter(ctx: Ctx): void {
  const { s } = ctx;
  for (const p of s.people) p.age += 1;
  s.quarter += 1;
  s.history.push(summarise(s));
}
