import { GOVERNANCE } from '../content/governance';
import { pickLeader } from './politics';
import { enact, repeal } from './policies';
import { refreshCombinations } from './combinations';
import { keepDemand } from './demands';
import { checkEndings, unasked } from './endings';
import { chooseVillageGovernance } from './governing';
import { setStance } from './neighbours';
import { resolveEvent } from './events';
import { runQuarter } from './quarter';
import { openRng } from './rng';
import { summarise } from './setup';
import type { Action, GameState } from './types';
import { fact, measured, type Ctx } from './util';

/**
 * The only way the game moves forward: a pure function from a state and a player
 * action to the next state. The input is never modified. The new state's `facts`
 * explain what happened. Randomness comes from `state.rng`, so the same state and
 * action always give the same result.
 */
export function step(state: GameState, action: Action): GameState {
  const s = structuredClone(state);
  s.facts = [];
  const ctx: Ctx = { s, rng: openRng(s.rng), facts: s.facts };
  apply(ctx, action);
  // Doing what the tribe asked for is noticed at once.
  if (s.phase !== 'ended' && (action.type === 'EnactPolicy' || action.type === 'RepealPolicy')) keepDemand(ctx);
  // A policy or an event's outcome can make or break a strength or a danger at once.
  if (s.phase !== 'ended' && !ctx.facts.some((f) => f.type === 'rejected')) refreshCombinations(ctx);
  s.rng = ctx.rng.state;
  return s;
}

function reject(ctx: Ctx, text: string): void {
  fact(ctx, { type: 'rejected', text, tone: 'bad' });
}

function apply(ctx: Ctx, action: Action): void {
  const { s } = ctx;
  if (s.phase === 'ended') return reject(ctx, 'The game is over.');
  switch (action.type) {
    case 'ChooseGovernance': {
      if (s.phase !== 'chooseGovernance') return reject(ctx, 'Governance has already been chosen.');
      const def = GOVERNANCE[action.form];
      if (!def) return reject(ctx, 'Unknown form of governance.');
      if (def.era !== s.era) return reject(ctx, s.era === 'village' ? 'That is how a tribe is governed, not a village.' : 'That is how a village is governed, not a tribe.');
      if (s.era === 'village') return chooseVillageGovernance(ctx, action.form);
      s.governance = action.form;
      const leader = pickLeader(s, action.form);
      s.leaderId = leader?.id ?? null;
      for (const p of s.people) p.fear = def.baseFear;
      s.phase = 'playing';
      fact(ctx, { type: 'governance_chosen', ref: action.form, who: leader ? [leader.id] : [], text: `${def.name}. ${leader?.name ?? 'Nobody'} now speaks for the tribe.` });
      return;
    }
    case 'EndQuarter': {
      if (s.phase !== 'playing') return reject(ctx, s.phase === 'event' ? 'An event needs your decision first.' : 'Choose a form of governance first.');
      runQuarter(ctx);
      return;
    }
    case 'EnactPolicy':
    case 'RepealPolicy': {
      if (s.phase !== 'playing') return reject(ctx, 'Policies cannot be changed right now.');
      return measured(ctx, ['policy_enacted', 'policy_repealed'], () => (action.type === 'EnactPolicy' ? enact(ctx, action.id) : repeal(ctx, action.id)));
    }
    case 'SetStance': {
      if (s.phase !== 'playing') return reject(ctx, 'That cannot be decided right now.');
      return setStance(ctx, action.neighbour, action.stance);
    }
    case 'ResolveEvent': {
      resolveEvent(ctx, action.choice);
      if (!s.pendingEvent) {
        checkEndings(ctx, false);
        // A village opened from an older save, once what was waiting is dealt with.
        if (s.phase === 'playing' && unasked(s)) {
          s.heritage = s.governance;
          s.phase = 'chooseGovernance';
        }
        s.history[s.history.length - 1] = summarise(s);
      }
      return;
    }
  }
}
