import { NO_FRIEND, STANCE_COST, clanById, kinClans, raidTarget, raider, restOf, stanceBlocker, type GameState, type Neighbour, type Stance } from '../sim';
import type { GameApi } from './store';

const TEMPER: Record<Neighbour['temper'], string> = {
  peaceable: 'Peaceable: slow to anger, quick to forgive.',
  proud: 'Proud: remembers a slight.',
  warlike: 'Warlike: never far from raiding, and may demand tribute if it is stronger than you.',
};
const STANCES: { id: Stance; label: string; does: string }[] = [
  { id: 'friend', label: 'Friend', does: 'They do not raid you, they settle lower, and your traders bring back a quarter more.' },
  { id: 'wary', label: 'Wary', does: 'As with any neighbour.' },
  { id: 'enemy', label: 'Enemy', does: 'Your raiders go there first, your traders do not, and they settle much higher.' },
];

/** The villages around this one: what each holds against it, how it has chosen to treat each, and which clans have kin there. */
export function NeighboursPanel({ state, game }: { state: GameState; game: GameApi }) {
  if (!state.neighbours.length) return null;
  const prey = state.policies.includes('raiding') ? raidTarget(state) : undefined;
  const threat = raider(state);
  return (
    <section className="card neighbours" aria-label="The neighbours">
      <h2>The neighbours</h2>
      <p className="muted small">
        Each village remembers separately what yours has done to it. Changing how you treat one costs {STANCE_COST} authority.
      </p>
      <ul className="neighbour-list">
        {state.neighbours.map((n) => {
          const kin = kinClans(state, n).map((id) => clanById(state, id)!.name);
          const rest = Math.round(restOf(state, n));
          return (
            <li key={n.id} className="neighbour" data-neighbour={n.name}>
              <div className="row-between">
                <h3>{n.name}</h3>
                <span className="muted small">
                  {n.strength} people to your {state.people.length}
                </span>
              </div>
              <p className="small">{TEMPER[n.temper]}</p>
              <div className="neighbour-enmity">
                <span className="clan-meter" role="img" aria-label={`Enmity ${Math.round(n.enmity)} of 100`}>
                  <span className={n.enmity >= 40 ? 'clan-meter-bad' : 'clan-meter-fill'} style={{ width: `${n.enmity}%` }} />
                </span>
                <span className="small">
                  <strong>{Math.round(n.enmity)}</strong> against you, settling towards {rest}
                </span>
              </div>
              <p className="small muted">
                {kin.length ? `${kin.join(' and ')} ${kin.length === 1 ? 'has' : 'have'} kin there: they hold it against you if you raid it or name it an enemy.` : 'No clan has kin there.'}
                {threat?.id === n.id && n.enmity >= 25 ? ' If raiders come, they will come from here.' : ''}
                {prey?.id === n.id ? ' Your raiding parties go here.' : ''}
              </p>
              <div className="seg" role="group" aria-label={`How to treat ${n.name}`}>
                {STANCES.map((x) => {
                  const blocker = x.id === n.stance ? null : stanceBlocker(state, n.id, x.id);
                  return (
                    <button
                      key={x.id}
                      type="button"
                      aria-pressed={n.stance === x.id}
                      className={n.stance === x.id ? 'on' : ''}
                      disabled={n.stance !== x.id && (!game.live || state.phase !== 'playing' || !!blocker)}
                      title={blocker ?? x.does}
                      onClick={() => n.stance !== x.id && game.act({ type: 'SetStance', neighbour: n.id, stance: x.id })}
                    >
                      {x.label}
                    </button>
                  );
                })}
              </div>
              <p className="small muted">{STANCES.find((x) => x.id === n.stance)!.does}{n.stance !== 'friend' && n.enmity >= NO_FRIEND ? ` They have too much against you to be called friends (it must be under ${NO_FRIEND}).` : ''}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
