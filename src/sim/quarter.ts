import { conflict, coolEnmity } from './behaviour';
import { tendClans } from './clans';
import { refreshCombinations } from './combinations';
import { earnFreedom, flight, trials } from './bondage';
import { agePeople, births, deaths, migration, pairUp, updateHealth } from './demography';
import { assignRoles, distribute, produce } from './economy';
import { collectAuthority, succession, updateOpinion } from './politics';
import { demands } from './demands';
import { checkEndings, villageWays } from './endings';
import { tendWealth } from './wealth';
import { giveLargesse, heirOf } from './governing';
import { foundNeighbours } from './neighbours';
import { challenge, drawEvent } from './events';
import { summarise } from './setup';
import { driftNurture } from './traits';
import { measured, person, type Ctx } from './util';

/** Everything that happens when the player ends a quarter, in order. */
export function runQuarter(ctx: Ctx): void {
  const { s } = ctx;
  // A village from before villages had ways of their own.
  if (s.era === 'village') {
    villageWays(s);
    foundNeighbours(s);
  }
  assignRoles(ctx);
  distribute(ctx, produce(ctx));
  const violenceRate = conflict(ctx);
  updateHealth(ctx);
  deaths(ctx);
  pairUp(ctx);
  births(ctx);
  migration(ctx);
  flight(ctx);
  earnFreedom(ctx);
  trials(ctx);
  coolEnmity(s);
  tendWealth(ctx);
  giveLargesse(ctx);
  tendClans(ctx);
  driftNurture(s, { violenceRate });
  updateOpinion(ctx, violenceRate);
  measured(ctx, ['succession'], () => succession(ctx));
  if (s.governance === 'chief' && person(s, s.leaderId)) s.heirId = heirOf(s)?.id ?? null;
  collectAuthority(ctx);
  agePeople(ctx);
  s.quarter += 1;
  // What the season has made of the tribe is settled before anything new arrives.
  refreshCombinations(ctx);
  demands(ctx);
  // A challenge in the open is the season's business: nothing else arrives with it.
  if (!challenge(ctx)) drawEvent(ctx);
  checkEndings(ctx, true);
  s.history.push(summarise(s));
}
