import { GOVERNANCE, VILLAGE_GOVERNANCE } from '../content/governance';
import { POLICY_BY_ID } from '../content/policies';
import { OVERRULED, SUCCESSOR, clanById, clanMembers, clanOf, has, welcome, wouldLead, years, type GameState, type GovernanceId } from '../sim';
import { HistoryChart, TraitChart } from './Charts';
import { ReplayTools } from './ReplayBar';
import type { GameApi } from './store';
import { when } from './text';

/** What in the tribe's past and present speaks for a form, in the player's words. */
function reasons(s: GameState, form: GovernanceId): string[] {
  const out: string[] = [];
  const was = s.heritage ?? s.governance;
  if (was && SUCCESSOR[was] === form) out.push(`it was ruled by ${GOVERNANCE[was].name.toLowerCase()}`);
  const ways: Record<string, string[]> = { chief: ['tribute'], council: ['council', 'assembly'], giver: ['feasts', 'communal_pot'] };
  for (const id of ways[form]) if (has(s, id)) out.push(`it keeps ${POLICY_BY_ID[id].name.toLowerCase()}`);
  return out;
}

const LEADS: Record<string, string> = {
  chief: 'Stays as chief, and their clan becomes the ruling clan.',
  council: 'The head of the clan with least against you, chosen by the other heads.',
  giver: 'Holds the most of anyone, so has the most to give.',
};

/** The second choice of the game: a tribe that has become a village decides again how it is governed. */
export function VillageChoice({ game }: { game: GameApi }) {
  const { state } = game;
  const start = state.history[0];
  const was = state.heritage ?? state.governance;
  const ranked = welcome(state);
  const top = ranked[0];
  const clanCount = state.clans.length;
  return (
    <main className="start village-choice">
      <header className="start-head">
        <h1>The tribe has become a village</h1>
        <p className="lede">
          {start.population} people became {state.people.length}, in {clanCount} clans, over {Math.floor(state.quarter / 4)} years under {was ? GOVERNANCE[was].name.toLowerCase() : 'its first government'}. They are too
          many now for everyone to know everyone. Before anything else happens, the village must decide again how it is governed.
        </p>
      </header>

      <section className="card">
        <h2>What the tribe became</h2>
        <p className="muted">
          {when(state.quarter)}. Ways of the village: {state.policies.map((id) => POLICY_BY_ID[id].name).join(', ')}.
        </p>
        <div className="end-charts">
          <TraitChart state={state} />
          <HistoryChart history={state.history} />
        </div>
      </section>

      <section>
        <h2>Who governs the village?</h2>
        <p className="muted">
          Every clan has a form it would rather have, shaped by how the tribe was ruled, how it lives, and what its people are like. You can choose against them: a clan that wanted otherwise holds it against you
          ({OVERRULED} grievance), and a form most people did not look for starts with less authority.
        </p>
        <div className="gov-grid">
          {VILLAGE_GOVERNANCE.map((g) => {
            const w = ranked.find((x) => x.form === g.id)!;
            const leader = wouldLead(state, g.id);
            const clan = leader ? clanOf(state, leader) : undefined;
            const short = Math.round(Math.max(0, top.score - w.score));
            const why = reasons(state, g.id);
            return (
              <article className={`card gov${w.form === top.form ? ' gov-welcome' : ''}`} key={g.id} data-form={g.id}>
                <h3>{g.name}</h3>
                {w.form === top.form && <p className="gov-flag">What most people look for</p>}
                <p>{g.summary}</p>
                <dl>
                  <dt>Strength</dt>
                  <dd>{g.strengths}</dd>
                  <dt>Risk</dt>
                  <dd>{g.risk}</dd>
                  <dt>Would lead first</dt>
                  <dd>
                    {leader ? `${leader.name}, ${years(leader)}${clan ? `, of ${clan.name}` : ''}. ` : 'Nobody. '}
                    <span className="muted">{LEADS[g.id]}</span>
                  </dd>
                  <dt>
                    Wanted by {w.clans.length} of {clanCount} clans
                  </dt>
                  <dd>
                    {w.clans.length ? (
                      <ul className="clan-chips" aria-label={`Clans that want ${g.name}`}>
                        {w.clans.map((id) => (
                          <li key={id}>
                            {clanById(state, id)!.name} <span className="muted">{clanMembers(state, id).length}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      'No clan would choose it.'
                    )}
                    {why.length > 0 && <span className="muted small"> The village leans this way because {why.join(' and ')}.</span>}
                  </dd>
                  <dt>If you choose it</dt>
                  <dd>
                    {clanCount - w.clans.length === 0
                      ? 'No clan holds it against you.'
                      : `${clanCount - w.clans.length} ${clanCount - w.clans.length === 1 ? 'clan holds' : 'clans hold'} it against you.`}{' '}
                    {short >= 1 ? `You start with ${short} less authority.` : 'Your stored authority carries over.'}
                  </dd>
                </dl>
                <button type="button" className="btn btn-primary" disabled={!game.live} onClick={() => game.act({ type: 'ChooseGovernance', form: g.id })}>
                  Govern this way
                </button>
              </article>
            );
          })}
        </div>
      </section>
      <ReplayTools game={game} />
    </main>
  );
}
