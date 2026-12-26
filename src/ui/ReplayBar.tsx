import { useRef, useState } from 'react';
import type { GameApi } from './store';

/** Save, load and step back through a playthrough. A playthrough is a seed and a list of actions. */
export function ReplayTools({ game }: { game: GameApi }) {
  const file = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const total = game.actions.length;
  const at = game.viewing ?? total;

  const download = () => {
    const blob = new Blob([game.exportText()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mockracy-tribe-${game.seed}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <details className="replay">
      <summary>Replay and saved games</summary>
      <div className="replay-body">
        <p className="muted small">
          Tribe {game.seed}, {total} {total === 1 ? 'decision' : 'decisions'} so far. The game is saved in this browser automatically. A saved file replays the game exactly.
        </p>
        {total > 0 && (
          <label className="scrub">
            Look back
            <input type="range" min={0} max={total} value={at} onChange={(e) => game.setViewing(Number(e.target.value) === total ? null : Number(e.target.value))} aria-label="Step through the playthrough" />
            <span>{at} of {total}</span>
          </label>
        )}
        <div className="replay-buttons">
          <button type="button" className="btn" onClick={download}>Save playthrough to a file</button>
          <button type="button" className="btn" onClick={() => file.current?.click()}>Load a playthrough</button>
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
                setError('That file is not a Mockracy playthrough.');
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
