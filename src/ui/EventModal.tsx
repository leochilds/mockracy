import { EVENT_BY_ID } from '../content/events';
import type { GameState } from '../sim';
import type { GameApi } from './store';

export function EventModal({ state, game }: { state: GameState; game: GameApi }) {
  const pending = state.pendingEvent;
  if (!pending) return null;
  const def = EVENT_BY_ID[pending.id];
  return (
    <div className="overlay">
      <div className="card modal" role="dialog" aria-modal="true" aria-labelledby="event-title">
        <h2 id="event-title">{def.title}</h2>
        <p>{def.text(state, pending.data)}</p>
        <ul className="choices">
          {def.choices!.map((c, i) => {
            const blocked = c.blocked?.(state) ?? null;
            return (
              <li key={c.label}>
                <button type="button" className="choice" disabled={!game.live || !!blocked} onClick={() => game.act({ type: 'ResolveEvent', choice: i })}>
                  <strong>{c.label}</strong>
                  <span>{blocked ?? c.detail}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
