import { EVENT_BY_ID, defenceStrength } from '../src/content/events';
import { enactBlocker, type Action, type GameState } from '../src/sim';

export interface Strategy {
  policies(s: GameState): Action[];
  event?(s: GameState): number;
}

/** Enact the first policy in a priority list that can be enacted now. */
const inOrder = (order: string[]) => (s: GameState): Action[] => {
  for (const id of order) {
    if (s.policies.includes(id)) continue;
    if (id === 'seasonal_camps' && s.policies.includes('permanent_settlement')) continue;
    if (!enactBlocker(s, id)) return [{ type: 'EnactPolicy', id }];
    // Save up for this one unless it is blocked by something other than authority.
    if (enactBlocker(s, id)!.startsWith('Needs') && enactBlocker(s, id)!.includes('authority')) return [];
  }
  return [];
};

/** Pick the first option from a preference list that is not blocked. */
function prefer(s: GameState, order: number[]): number {
  const def = EVENT_BY_ID[s.pendingEvent!.id];
  for (const i of order) if (def.choices![i] && !def.choices![i].blocked?.(s)) return i;
  return 0;
}

function cautious(s: GameState): number {
  const e = s.pendingEvent!;
  switch (e.id) {
    case 'challenger': return prefer(s, [2, 1, 0]);
    case 'rival_raid': return defenceStrength(s) >= e.data.strength * 1.2 ? 0 : prefer(s, [2, 1]);
    case 'predator_stalks': return prefer(s, [1, 0]);
    case 'wolves_at_herd': return prefer(s, [1, 0]);
    case 'great_herd': return 1;
    case 'boar_in_crops': return 0;
    case 'family_feud': return prefer(s, [2, 1, 0]);
    case 'strangers_ask': return 0;
    case 'drought': return prefer(s, [1, 0]);
    default: return 0;
  }
}

/** Scripted players, used to check the game can be won and lost. */
export const STRATEGIES: Record<string, Strategy> = {
  none: { policies: () => [] },
  builder: {
    policies: inOrder([
      'foraging_bands', 'storytelling', 'organised_hunts', 'fishing', 'seasonal_camps', 'food_stores', 'crops', 'hunters_share',
      'violence_taboo', 'permanent_settlement', 'seed_saving', 'shelters', 'welcome', 'well_waste', 'restitution', 'feasts',
      'herds', 'pair_bonding', 'guards', 'palisade', 'council', 'elders_teach',
    ]),
    event: cautious,
  },
  tyrant: {
    policies: inOrder([
      'guards', 'chiefs_judgement', 'tribute', 'warrior_training', 'organised_hunts', 'raiding', 'exile', 'seasonal_camps',
      'food_stores', 'crops', 'permanent_settlement', 'palisade', 'closed',
    ]),
    event: (s) => (s.pendingEvent!.id === 'challenger' ? prefer(s, [1, 0]) : s.pendingEvent!.id === 'rival_raid' ? (defenceStrength(s) >= s.pendingEvent!.data.strength * 0.85 ? 0 : 1) : cautious(s)),
  },
};
