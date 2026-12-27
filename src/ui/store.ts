import { useCallback, useEffect, useMemo, useState } from 'react';
import { gauge, newGame, openSave, replayFrom, saveGame, startOf, step, type Action, type Fact, type GameState, type GovernanceId, type ImpactKey, type OpenedGame } from '../sim';

// Saved games live in this browser: a list of them, one entry each, and which one is being played.
const INDEX_KEY = 'mockracy.saves';
const CURRENT_KEY = 'mockracy.current';
const slot = (id: string) => `mockracy.save.${id}`;
/** Where the single automatic save used to be kept. It is taken in as a saved game the first time it is found. */
const LEGACY_KEY = 'mockracy.playthrough';

/** Everything that came of the most recently ended season, including any event the player then resolved. */
export interface Turn {
  facts: Fact[];
  /** The tribe's measures just before the season ended. */
  before: Record<ImpactKey, number>;
}

/** One line in the list of saved games. */
export interface SaveEntry {
  id: string;
  seed: number;
  governance: GovernanceId | null;
  quarter: number;
  people: number;
  ended: string | null;
  /** When it was last played, in milliseconds since 1970. */
  playedAt: number;
}

interface Game extends OpenedGame {
  /** Null until the first decision: a tribe that was only looked at is not kept. */
  id: string | null;
  turn: Turn | null;
}

const newId = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;

/** Work out the report of the latest season from the decisions that can still be replayed. */
function withTurn(g: OpenedGame, id: string | null): Game {
  const last = g.actions.map((a) => a.type).lastIndexOf('EndQuarter');
  if (last < 0) return { ...g, id, turn: null };
  const states = replayFrom(startOf(g), g.actions);
  const facts: Fact[] = [];
  for (let i = last; i < g.actions.length; i++) if (g.actions[i].type === 'EndQuarter' || g.actions[i].type === 'ResolveEvent') facts.push(...states[i + 1].facts);
  return { ...g, id, turn: { facts, before: gauge(states[last]) } };
}

function readIndex(): SaveEntry[] {
  try {
    const list = JSON.parse(localStorage.getItem(INDEX_KEY) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function readSave(id: string): Game | null {
  try {
    const text = localStorage.getItem(slot(id));
    return text ? withTurn(openSave(text), id) : null;
  } catch {
    return null;
  }
}

function load(): Game | null {
  try {
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const g = openSave(legacy);
      return withTurn(g, g.actions.length ? newId() : null);
    }
  } catch {
    // An unreadable old save is dropped.
  }
  const current = localStorage.getItem(CURRENT_KEY);
  return current ? readSave(current) : null;
}

const fresh = (seed: number): Game => ({ id: null, seed, earlier: 0, base: null, actions: [], state: newGame(seed), turn: null, rulesChanged: false });
export const randomSeed = () => Math.floor(Math.random() * 100000) + 1; // the only randomness outside the game: picking a seed

/**
 * The interface holds the game being played and the list of saved games. Every decision is saved at
 * once, as the game itself and the decisions that led to it.
 */
export function useGame() {
  const [game, setGame] = useState<Game>(() => load() ?? fresh(randomSeed()));
  const [saves, setSaves] = useState<SaveEntry[]>(readIndex);
  const [saveError, setSaveError] = useState('');
  const [noticeRead, setNoticeRead] = useState(false);
  /** When set, the player is looking at an earlier point of the playthrough. */
  const [viewing, setViewing] = useState<number | null>(null);

  useEffect(() => {
    (window as unknown as Record<string, unknown>).mockracy = { state: game.state, seed: game.seed, actions: game.actions };
    // The old single save has been taken in by now (see load), so it is not read again.
    localStorage.removeItem(LEGACY_KEY);
    if (!game.id) return;
    const s = game.state;
    const entry: SaveEntry = { id: game.id, seed: game.seed, governance: s.governance, quarter: s.quarter, people: s.people.length, ended: s.ending?.kind ?? null, playedAt: Date.now() };
    try {
      localStorage.setItem(slot(game.id), saveGame(game));
      const list = [entry, ...readIndex().filter((e) => e.id !== game.id)];
      localStorage.setItem(INDEX_KEY, JSON.stringify(list));
      localStorage.setItem(CURRENT_KEY, game.id);
      setSaves(list);
      setSaveError('');
    } catch {
      setSaveError('This browser has no room left to save the game. Delete a saved game, or save this one to a file.');
    }
  }, [game]);

  const act = useCallback((action: Action) => {
    setViewing(null);
    setGame((g) => {
      const next = step(g.state, action);
      // A rejected action changes nothing, so it is not part of the playthrough.
      if (next.facts.some((f) => f.type === 'rejected')) return g;
      const turn =
        action.type === 'EndQuarter' ? { facts: next.facts, before: gauge(g.state) } : action.type === 'ResolveEvent' && g.turn ? { ...g.turn, facts: [...g.turn.facts, ...next.facts] } : g.turn;
      return { ...g, id: g.id ?? newId(), actions: [...g.actions, action], state: next, turn };
    });
  }, []);

  const show = useCallback((g: Game) => {
    setViewing(null);
    setNoticeRead(false);
    setGame(g);
  }, []);

  /** Start a new tribe. The game being played stays in the list of saved games. */
  const restart = useCallback(
    (seed: number) => {
      localStorage.removeItem(CURRENT_KEY);
      show(fresh(seed));
    },
    [show],
  );

  /** Take in a game from a file, as a new saved game. */
  const loadText = useCallback((text: string) => show(withTurn(openSave(text), newId())), [show]);

  /** Carry on with one of the saved games. Returns false if it could not be read. */
  const open = useCallback(
    (id: string) => {
      const g = readSave(id);
      if (g) show(g);
      return !!g;
    },
    [show],
  );

  const remove = useCallback(
    (id: string) => {
      localStorage.removeItem(slot(id));
      const list = readIndex().filter((e) => e.id !== id);
      localStorage.setItem(INDEX_KEY, JSON.stringify(list));
      setSaves(list);
      setSaveError('');
      if (game.id === id) {
        localStorage.removeItem(CURRENT_KEY);
        show(fresh(randomSeed()));
      }
    },
    [game.id, show],
  );

  /** Throw away everything after the point being viewed and carry on from there. */
  const resumeHere = useCallback(() => {
    if (viewing == null) return;
    setGame((g) => {
      const actions = g.actions.slice(0, viewing);
      const states = replayFrom(startOf(g), actions);
      return withTurn({ ...g, actions, state: states[states.length - 1], rulesChanged: false }, g.id);
    });
    setViewing(null);
  }, [viewing]);

  const shown = useMemo(() => {
    if (viewing == null) return game;
    const actions = game.actions.slice(0, viewing);
    const states = replayFrom(startOf(game), actions);
    return withTurn({ ...game, actions, state: states[states.length - 1] }, game.id);
  }, [game, viewing]);

  return {
    state: shown.state,
    turn: shown.turn,
    /** How many decisions lead to the state being shown. */
    at: shown.actions.length,
    lastAction: shown.actions[shown.actions.length - 1]?.type ?? null,
    live: viewing == null,
    seed: game.seed,
    /** The decisions that can be looked back through. */
    actions: game.actions,
    /** Decisions made before the rules last changed under this game, which cannot be looked back through. */
    earlier: game.earlier,
    /** The rules changed since this game was last saved, and the player has not been told yet. */
    rulesChanged: game.rulesChanged && !noticeRead,
    dismissNotice: () => setNoticeRead(true),
    id: game.id,
    saves,
    saveError,
    viewing,
    setViewing,
    act,
    restart,
    loadText,
    open,
    remove,
    resumeHere,
    exportText: () => saveGame(game),
  };
}

export type GameApi = ReturnType<typeof useGame>;
