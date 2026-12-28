import { POLICY_BY_ID } from '../content/policies';
import { GOVERNANCE } from '../content/governance';
import { folk, inEra, type GameState } from '../sim';
import { TraitChart, HistoryChart } from './Charts';
import { randomSeed, type GameApi } from './store';
import { when } from './text';

const TITLES: Record<string, string> = {
  deposed: 'The tribe stopped following you',
  voted_out: 'The assembly voted you out',
  coup: 'You were overthrown',
  uprising: 'The tribe rose against you',
  assassinated: 'The leader was killed',
  slave_revolt: 'The slaves took the tribe',
  overrun: 'The tribe was overrun',
  dissolved: 'The tribe is no more',
  era_complete: 'The village has become a town',
};

export function EndScreen({ state, game }: { state: GameState; game: GameApi }) {
  const e = state.ending!;
  const start = state.history[0];
  return (
    <section className="card end" aria-live="polite">
      <h2>{inEra(state, TITLES[e.kind])}</h2>
      <p className="lede">{e.text}</p>
      <p>
        Your government lasted {Math.floor(e.quarter / 4)} years and {e.quarter % 4} seasons, ending in {when(e.quarter).toLowerCase()}. It went from {start.population} people to {state.people.length} under{' '}
        {state.heritage && state.heritage !== state.governance ? `${GOVERNANCE[state.heritage].name.toLowerCase()} and then ` : ''}
        {GOVERNANCE[state.governance!].name.toLowerCase()}.
      </p>
      <p>
        <strong>Ways of the {folk(state)} at the end:</strong> {state.policies.map((id) => POLICY_BY_ID[id].name).join(', ')}.
      </p>
      <div className="end-charts">
        <TraitChart state={state} />
        <HistoryChart history={state.history} />
      </div>
      <div className="replay-buttons">
        <button type="button" className="btn btn-primary" onClick={() => game.restart(randomSeed())}>Start again with a new tribe</button>
        <button type="button" className="btn" onClick={() => game.restart(game.seed)}>Try again with the same tribe</button>
      </div>
    </section>
  );
}
