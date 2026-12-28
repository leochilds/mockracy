import { FIRST_DEMAND } from './demands';
import { unasked } from './endings';
import { foundClans } from './clans';
import { foundNeighbours } from './neighbours';
import { newGame } from './setup';
import { step } from './step';
import type { Action, GameState } from './types';

/**
 * A saved game. It holds the game itself (`state`), not only the decisions that led to it, so a
 * game in progress is never changed by a later change to the rules.
 *
 * `actions` can be replayed from `base` (or from a new game on `seed` if there is no base) to give
 * `state`. `earlier` counts decisions made before `base`, which can no longer be replayed.
 */
export interface SavedGame {
  game: 'mockracy';
  version: 2;
  seed: number;
  earlier: number;
  base: GameState | null;
  actions: Action[];
  state: GameState;
}

export interface OpenedGame extends Omit<SavedGame, 'game' | 'version'> {
  /** True if replaying the decisions no longer gives the saved game: the rules have changed since. */
  rulesChanged: boolean;
}

/**
 * Fill in anything a state saved by an older version of the game lacks. When a field is added to
 * the state, give it its default here.
 */
export function adoptState(state: GameState): GameState {
  const s = structuredClone(state);
  s.combinations ??= [];
  s.enmity ??= 15;
  if (s.demand === undefined) s.demand = null;
  // An older game is given the same breathing space as a new one.
  s.demandRest ??= s.quarter + FIRST_DEMAND;
  s.refused ??= {};
  s.clans ??= [];
  s.feuds ??= {};
  if (s.heritage === undefined) s.heritage = null;
  if (s.rulingClan === undefined) s.rulingClan = null;
  if (s.heirId === undefined) s.heirId = null;
  s.largesse ??= 0;
  s.askedByClan ??= false;
  s.challengeRest ??= 0;
  s.neighbours ??= [];
  s.crafts ??= { tools: 0, pots: 0, healing: 0, trade: 0 };
  for (const c of s.clans) c.sore ??= 0;
  s.wealth ??= { gap: 0, mean: 0 };
  if (!s.era) {
    // Reaching 150 people used to end the game. Such a game is a village now, and can be carried on.
    const outgrew = s.ending?.kind === 'era_complete';
    s.era = outgrew ? 'village' : 'tribe';
    if (outgrew) {
      s.ending = null;
      s.phase = 'playing';
    }
  }
  for (const p of s.people) {
    p.status ??= 'free';
    p.boundSince ??= -1;
    if (p.clan === undefined) p.clan = null;
    p.wealth ??= 0;
    if (p.craft === undefined) p.craft = null;
    p.skill ??= 0;
  }
  if (s.era === 'village') foundNeighbours(s);
  // A village from before villages chose their own government is asked now, with its clans formed so
  // that they can be asked too. Founding clans uses no chance, and what it would report is not news.
  if (unasked(s) && s.phase === 'playing') {
    if (!s.clans.length) foundClans({ s, rng: undefined as never, facts: [] });
    s.heritage = s.governance;
    s.phase = 'chooseGovernance';
  }
  return s;
}

/** Every state from a starting point through a list of actions. */
export function replayFrom(start: GameState, actions: Action[]): GameState[] {
  const states = [start];
  for (const a of actions) states.push(step(states[states.length - 1], a));
  return states;
}

export const startOf = (g: { seed: number; base: GameState | null }) => g.base ?? newGame(g.seed);

export function saveGame(g: Omit<SavedGame, 'game' | 'version'>): string {
  const out: SavedGame = { game: 'mockracy', version: 2, seed: g.seed, earlier: g.earlier, base: g.base, actions: g.actions, state: g.state };
  return JSON.stringify(out);
}

function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((k) => same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/**
 * Open a saved game, or an older playthrough file holding only a seed and decisions.
 * If replaying the decisions under today's rules does not give the saved game, the saved game is
 * kept and becomes the new starting point: it can be played on, but not looked back through.
 */
export function openSave(text: string): OpenedGame {
  const p = JSON.parse(text) as Partial<SavedGame>;
  if (p?.game !== 'mockracy' || typeof p.seed !== 'number' || !Array.isArray(p.actions)) throw new Error('Not a Mockracy game.');
  const base = p.base ? adoptState(p.base) : null;
  const earlier = p.earlier ?? 0;
  let replayed: GameState | null = null;
  try {
    const states = replayFrom(startOf({ seed: p.seed, base }), p.actions);
    replayed = states[states.length - 1];
  } catch {
    // Decisions that no longer make sense under today's rules: fall back on the saved game.
  }
  // A file with only decisions has nothing to compare against.
  if (!p.state) {
    if (!replayed) throw new Error('This playthrough cannot be replayed.');
    return { seed: p.seed, earlier, base, actions: p.actions, state: replayed, rulesChanged: false };
  }
  const saved = adoptState(p.state);
  // Compare as the save would hold it: a save drops fields that are undefined.
  if (replayed && same(JSON.parse(JSON.stringify(replayed)), saved)) return { seed: p.seed, earlier, base, actions: p.actions, state: replayed, rulesChanged: false };
  return { seed: p.seed, earlier: earlier + p.actions.length, base: saved, actions: [], state: saved, rulesChanged: true };
}
