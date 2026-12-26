import { useCallback, useEffect, useMemo, useState } from 'react';
import { exportPlaythrough, finalState, gauge, importPlaythrough, newGame, replay, step, type Action, type Fact, type GameState, type ImpactKey } from '../sim';

const SAVE_KEY = 'mockracy.playthrough';

/** Everything that came of the most recently ended season, including any event the player then resolved. */
export interface Turn {
  facts: Fact[];
  /** The tribe's measures just before the season ended. */
  before: Record<ImpactKey, number>;
}

interface Game {
  seed: number;
  actions: Action[];
  state: GameState;
  turn: Turn | null;
}

/** Rebuild a game, and the report of its latest season, from the log. */
function rebuild(seed: number, actions: Action[]): Game {
  const last = actions.map((a) => a.type).lastIndexOf('EndQuarter');
  if (last < 0) return { seed, actions, state: finalState(seed, actions), turn: null };
  const states = replay(seed, actions);
  const facts: Fact[] = [];
  for (let i = last; i < actions.length; i++) if (actions[i].type === 'EndQuarter' || actions[i].type === 'ResolveEvent') facts.push(...states[i + 1].facts);
  return { seed, actions, state: states[states.length - 1], turn: { facts, before: gauge(states[last]) } };
}

function load(): Game | null {
  try {
    const text = localStorage.getItem(SAVE_KEY);
    if (!text) return null;
    const p = importPlaythrough(text);
    return rebuild(p.seed, p.actions);
  } catch {
    return null;
  }
}

const fresh = (seed: number): Game => ({ seed, actions: [], state: newGame(seed), turn: null });
export const randomSeed = () => Math.floor(Math.random() * 100000) + 1; // the only randomness outside the game: picking a seed

/**
 * The interface holds a seed, the list of actions and the current state.
 * The state is always exactly what replaying the actions on the seed gives.
 */
export function useGame() {
  const [game, setGame] = useState<Game>(() => load() ?? fresh(randomSeed()));
  /** When set, the player is looking at an earlier point of the playthrough. */
  const [viewing, setViewing] = useState<number | null>(null);

  useEffect(() => {
    localStorage.setItem(SAVE_KEY, exportPlaythrough(game.seed, game.actions));
    (window as unknown as Record<string, unknown>).mockracy = { state: game.state, seed: game.seed, actions: game.actions };
  }, [game]);

  const act = useCallback((action: Action) => {
    setViewing(null);
    setGame((g) => {
      const next = step(g.state, action);
      // A rejected action changes nothing, so it is not part of the playthrough.
      if (next.facts.some((f) => f.type === 'rejected')) return g;
      const turn =
        action.type === 'EndQuarter' ? { facts: next.facts, before: gauge(g.state) } : action.type === 'ResolveEvent' && g.turn ? { ...g.turn, facts: [...g.turn.facts, ...next.facts] } : g.turn;
      return { seed: g.seed, actions: [...g.actions, action], state: next, turn };
    });
  }, []);

  const restart = useCallback((seed: number) => {
    setViewing(null);
    setGame(fresh(seed));
  }, []);

  const loadText = useCallback((text: string) => {
    const p = importPlaythrough(text);
    setViewing(null);
    setGame(rebuild(p.seed, p.actions));
  }, []);

  /** Throw away everything after the point being viewed and carry on from there. */
  const resumeHere = useCallback(() => {
    if (viewing == null) return;
    setGame((g) => {
      return rebuild(g.seed, g.actions.slice(0, viewing));
    });
    setViewing(null);
  }, [viewing]);

  const shown = useMemo(() => (viewing == null ? game : rebuild(game.seed, game.actions.slice(0, viewing))), [game, viewing]);

  return {
    state: shown.state,
    turn: shown.turn,
    /** How many decisions lead to the state being shown. */
    at: shown.actions.length,
    lastAction: shown.actions[shown.actions.length - 1]?.type ?? null,
    live: viewing == null,
    seed: game.seed,
    actions: game.actions,
    viewing,
    setViewing,
    act,
    restart,
    loadText,
    resumeHere,
    exportText: () => exportPlaythrough(game.seed, game.actions),
  };
}

export type GameApi = ReturnType<typeof useGame>;
