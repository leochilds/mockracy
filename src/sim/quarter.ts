import { agePeople, births, deaths, migration, pairUp, updateHealth } from './demography';
import { summarise } from './setup';
import { driftNurture } from './traits';
import { type Ctx } from './util';

/** Everything that happens when the player ends a quarter, in order. */
export function runQuarter(ctx: Ctx): void {
  const { s } = ctx;
  updateHealth(ctx);
  deaths(ctx);
  pairUp(ctx);
  births(ctx);
  migration(ctx);
  driftNurture(s, { violenceRate: 0 });
  agePeople(ctx);
  s.quarter += 1;
  s.history.push(summarise(s));
}
