import type { Action, GameState } from '../src/sim';

export interface Strategy {
  policies(s: GameState): Action[];
  event?(s: GameState): number;
}

/** Scripted players, used to check the game can be won and lost. */
export const STRATEGIES: Record<string, Strategy> = {
  none: { policies: () => [] },
};
