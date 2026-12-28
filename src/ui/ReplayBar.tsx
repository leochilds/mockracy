import { useRef, useState } from 'react';
import { GOVERNANCE } from '../content/governance';
import type { GameApi, SaveEntry } from './store';
import { when } from './text';

const ENDED: Record<string, string> = { era_complete: 'became a town' };

function describe(e: SaveEntry): string {
  const form = e.governance ? GOVERNANCE[e.governance].name : 'No government yet';
  // Reaching 150 people used to end the game: such a game is a village now, and can be carried on.
  if (e.ended === 'era_complete' && e.people < 400) return `${form}. ${e.people} people, became a village in ${when(e.quarter).toLowerCase()}. It can be carried on.`;
  const where = e.ended ? (ENDED[e.ended] ?? 'ended') + ` in ${when(e.quarter).toLowerCase()}` : when(e.quarter).toLowerCase();
  return `${form}. ${e.people} people, ${where}.`;
}

const played = (at: number) => new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** The games kept in this browser: carry on with one, or delete it. */
export function SavedGames({ game }: { game: GameApi }) {
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState('');
  if (!game.saves.length) return <p className="muted small">No saved games yet. A tribe is saved as soon as you choose how it is governed, and after every decision.</p>;
  return (
    <>
      <ul className="saves" aria-label="Saved games">
        {game.saves.map((e) => (
          <li key={e.id} className={e.id === game.id ? 'save save-current' : 'save'}>
            <div>
              <strong>Tribe {e.seed}</strong>
              {e.id === game.id && <span className="save-now">Playing now</span>}
              <div>{describe(e)}</div>
              <div className="muted small">Last played {played(e.playedAt)}</div>
            </div>
            {deleting === e.id ? (
              <div className="save-actions" role="group" aria-label={`Delete tribe ${e.seed}`}>
                <span className="small">Delete it for good?</span>
                <button type="button" className="btn" onClick={() => (game.remove(e.id), setDeleting(null))}>Delete</button>
                <button type="button" className="btn" onClick={() => setDeleting(null)}>Keep</button>
              </div>
            ) : (
              <div className="save-actions">
                {e.id !== game.id && (
                  <button type="button" className="btn btn-primary" onClick={() => setError(game.open(e.id) ? '' : `Tribe ${e.seed} could not be read.`)}>
                    Carry on
                  </button>
                )}
                <button type="button" className="btn" onClick={() => setDeleting(e.id)} aria-label={`Delete tribe ${e.seed}, last played ${played(e.playedAt)}`}>Delete</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {error && <p className="blocker">{error}</p>}
    </>
  );
}

/** Saved games, files, and stepping back through the game being played. */
export function ReplayTools({ game }: { game: GameApi }) {
  const file = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const total = game.actions.length;
  const at = game.viewing ?? total;
  const all = game.earlier + total;

  const download = () => {
    const blob = new Blob([game.exportText()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mockracy-tribe-${game.seed}-${when(game.state.quarter).toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <details className="replay">
      <summary>Replay and saved games</summary>
      <div className="replay-body">
        <h3>Saved games</h3>
        <p className="muted small">Every tribe you govern is kept in this browser and saved after each decision. Starting a new game does not remove the others.</p>
        <SavedGames game={game} />
        {game.saveError && <p className="blocker">{game.saveError}</p>}
        <h3>This game</h3>
        <p className="muted small">
          Tribe {game.seed}, {all} {all === 1 ? 'decision' : 'decisions'} so far.
          {game.earlier > 0 && ` The first ${game.earlier} were made under earlier rules and cannot be looked back through.`} A file holds the whole game, so it can be moved to another browser or kept safe.
        </p>
        {total > 0 && (
          <label className="scrub">
            Look back
            <input type="range" min={0} max={total} value={at} onChange={(e) => game.setViewing(Number(e.target.value) === total ? null : Number(e.target.value))} aria-label="Step through the playthrough" />
            <span>{at} of {total}</span>
          </label>
        )}
        <div className="replay-buttons">
          <button type="button" className="btn" onClick={download}>Save this game to a file</button>
          <button type="button" className="btn" onClick={() => file.current?.click()}>Load a game from a file</button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                game.loadText(await f.text());
                setError('');
              } catch {
                setError('That file is not a Mockracy game.');
              }
              e.target.value = '';
            }}
          />
        </div>
        {error && <p className="blocker">{error}</p>}
      </div>
    </details>
  );
}

export function ViewingBanner({ game }: { game: GameApi }) {
  if (game.live) return null;
  return (
    <div className="banner" role="status">
      <span>
        You are looking back at decision {game.viewing} of {game.actions.length}. Nothing can be changed here.
      </span>
      <span className="banner-actions">
        <button type="button" className="btn" onClick={() => game.setViewing(Math.max(0, (game.viewing ?? 0) - 1))}>Back one</button>
        <button type="button" className="btn" onClick={() => game.setViewing((game.viewing ?? 0) + 1 >= game.actions.length ? null : (game.viewing ?? 0) + 1)}>Forward one</button>
        <button type="button" className="btn" onClick={game.resumeHere}>Play on from here</button>
        <button type="button" className="btn btn-primary" onClick={() => game.setViewing(null)}>Return to now</button>
      </span>
    </div>
  );
}

/** Shown once when a saved game is opened under rules newer than the ones it was saved with. */
export function RulesChangedBanner({ game }: { game: GameApi }) {
  if (!game.rulesChanged) return null;
  return (
    <div className="banner" role="status">
      <span>The rules of the game have changed since this tribe was saved. It carries on exactly as you left it, but its earlier seasons can no longer be looked back through.</span>
      <span className="banner-actions">
        <button type="button" className="btn btn-primary" onClick={game.dismissNotice}>Understood</button>
      </span>
    </div>
  );
}
