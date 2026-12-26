import { newGame } from './setup';
import { step } from './step';
import type { Action, GameState, Playthrough } from './types';

/** Rebuild every state of a game from its seed and the player's actions. */
export function replay(seed: number, actions: Action[]): GameState[] {
  const states = [newGame(seed)];
  for (const a of actions) states.push(step(states[states.length - 1], a));
  return states;
}

export const finalState = (seed: number, actions: Action[]): GameState => {
  let s = newGame(seed);
  for (const a of actions) s = step(s, a);
  return s;
};

export function exportPlaythrough(seed: number, actions: Action[]): string {
  const p: Playthrough = { game: 'mockracy', version: 1, seed, actions };
  return JSON.stringify(p);
}

export function importPlaythrough(text: string): Playthrough {
  const p = JSON.parse(text) as Playthrough;
  if (p?.game !== 'mockracy' || typeof p.seed !== 'number' || !Array.isArray(p.actions)) {
    throw new Error('Not a Mockracy playthrough.');
  }
  return p;
}
