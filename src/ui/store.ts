import { useCallback, useEffect, useMemo, useState } from 'react';
import { exportPlaythrough, finalState, importPlaythrough, newGame, step, type Action, type GameState } from '../sim';

const SAVE_KEY = 'mockracy.playthrough';

interface Game {
  seed: number;
  actions: Action[];
  state: GameState;
}

function load(): Game | null {
  try {
    const text = localStorage.getItem(SAVE_KEY);
    if (!text) return null;
    const p = importPlaythrough(text);
    return { seed: p.seed, actions: p.actions, state: finalState(p.seed, p.actions) };
  } catch {
    return null;
  }
}

const fresh = (seed: number): Game => ({ seed, actions: [], state: newGame(seed) });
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
      return { seed: g.seed, actions: [...g.actions, action], state: next };
    });
  }, []);

  const restart = useCallback((seed: number) => {
    setViewing(null);
    setGame(fresh(seed));
  }, []);

  const loadText = useCallback((text: string) => {
    const p = importPlaythrough(text);
    setViewing(null);
    setGame({ seed: p.seed, actions: p.actions, state: finalState(p.seed, p.actions) });
  }, []);

  /** Throw away everything after the point being viewed and carry on from there. */
  const resumeHere = useCallback(() => {
    if (viewing == null) return;
    setGame((g) => {
      const actions = g.actions.slice(0, viewing);
      return { seed: g.seed, actions, state: finalState(g.seed, actions) };
    });
    setViewing(null);
  }, [viewing]);

  const shown = useMemo(
    () => (viewing == null ? game.state : finalState(game.seed, game.actions.slice(0, viewing))),
    [game, viewing],
  );

  return {
    state: shown,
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
