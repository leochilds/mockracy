import { useCallback, useState } from 'react';
import { GOVERNANCE } from '../content/governance';
import { ERA_POPULATION, authorityCap, authorityIncome, avgApproval, avgFear, conspirators, has, person, upkeep, type GameState } from '../sim';
import { HistoryChart, TraitChart } from './Charts';
import { EndScreen } from './EndScreen';
import { EventModal } from './EventModal';
import { PersonCard } from './PersonCard';
import { PolicyPanel } from './PolicyPanel';
import { ReplayTools, ViewingBanner } from './ReplayBar';
import { FactList, ReportModal } from './ReportModal';
import type { GameApi } from './store';
import { seasonName, when, yearNumber } from './text';
import { LENSES, TribeField, type Lens } from './TribeField';
import { useTip } from './Tip';


function Stat({ label, value, note, help }: { label: string; value: string | number; note?: string; help: string }) {
  const tip = useTip();
  return (
    <div className="stat" tabIndex={0} {...tip(help)}>
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {note && <span className="stat-note">{note}</span>}
    </div>
  );
}

function watchList(s: GameState): string[] {
  const out: string[] = [];
  const plotters = conspirators(s);
  if (plotters.length) out.push(`${plotters.length} ${plotters.length === 1 ? 'person is' : 'people are'} aggressive, bold and unhappy enough to move against you: ${plotters.slice(0, 4).map((p) => p.name).join(', ')}${plotters.length > 4 ? ' and others' : ''}.`);
  if (s.lowApprovalStreak > 0) out.push(s.governance === 'strongest' ? `The tribe has hated its ruler without fearing them for ${s.lowApprovalStreak} ${s.lowApprovalStreak === 1 ? 'season' : 'seasons'}. It will rise up if this goes on.` : `Approval has been dangerously low for ${s.lowApprovalStreak} ${s.lowApprovalStreak === 1 ? 'season' : 'seasons'}.`);
  if (s.game < 35) out.push('Game is getting scarce. Hunters are bringing back less.');
  if (s.lastFed < 0.9) out.push('The tribe is not getting enough to eat. Hungry people stop having children, break laws and leave.');
  if (has(s, 'roaming') && s.people.length > 50) out.push('The land cannot feed many more foragers. A roaming tribe this size needs another way to eat.');
  const net = authorityIncome(s) - upkeep(s);
  if (net < 0) out.push('Your policies cost more authority to uphold than you gain. The costliest will lapse when authority runs out.');
  return out;
}

export function Dashboard({ game }: { game: GameApi }) {
  const { state } = game;
  const [lens, setLens] = useState<Lens>('approval');
  const [selected, setSelected] = useState<number | null>(null);
  const gov = GOVERNANCE[state.governance!];
  const leader = person(state, state.leaderId);
  const net = Math.round((authorityIncome(state) - upkeep(state)) * 10) / 10;
  const watch = watchList(state);
  const ended = state.phase === 'ended';
  // The report opens by itself once a season (and any event it raised) is settled, and stays shut once dismissed.
  const [readAt, setReadAt] = useState(game.at);
  const [reopened, setReopened] = useState(false);
  const settled = game.lastAction === 'EndQuarter' || game.lastAction === 'ResolveEvent';
  const reportOpen = !!game.turn && state.phase !== 'event' && (reopened || (game.live && settled && !ended && readAt !== game.at));
  const closeReport = useCallback(() => {
    setReadAt(game.at);
    setReopened(false);
  }, [game.at]);
  const justNow = settled ? [] : state.facts.filter((f) => f.type !== 'rejected');

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <h1>Mockracy</h1>
          <p>
            {seasonName(state)}, year {yearNumber(state)}. {gov.name}
            {leader ? `: ${leader.name}` : ''}.
          </p>
        </div>
        <div className="stats">
          <Stat label="People" value={state.people.length} help="Everyone in the tribe, children included." />
          <Stat label="Food stored" value={Math.round(state.food)} note={`${Math.round(state.lastFed * 100)}% fed`} help="Food kept for the seasons ahead, and how well the tribe ate last season. Food spoils unless it is stored properly." />
          <Stat label="Materials" value={Math.round(state.materials)} help="Wood, hide and stone. Needed for building. Made mostly by makers." />
          <Stat label="Authority" value={state.authority} note={`${net >= 0 ? '+' : '\u2212'}${Math.abs(net)} a season, up to ${authorityCap(state)}`} help="What you spend to enact policies. Where it comes from depends on your form of governance." />
          <Stat label="Approval" value={Math.round(avgApproval(state))} help="What adults think of your government, 0 to 100. It is not the same as how they behave." />
          <Stat label="Fear" value={Math.round(avgFear(state))} help="How afraid adults are of your government, 0 to 100. Frightened people obey, and do not challenge openly." />
        </div>
        <button type="button" className="btn btn-primary end-turn" disabled={!game.live || state.phase !== 'playing'} onClick={() => game.act({ type: 'EndQuarter' })}>
          End {seasonName(state).toLowerCase()}
        </button>
      </header>

      <ViewingBanner game={game} />

      {ended && <EndScreen state={state} game={game} />}

      <div className="columns">
        <section className="col col-report">
          <div className="card">
            <h2>{game.turn ? `Last season: ${when(Math.max(0, state.quarter - 1)).toLowerCase()}` : 'The beginning'}</h2>
            {justNow.length > 0 && <FactList facts={justNow} onSelect={setSelected} />}
            {game.turn ? (
              <button type="button" className="btn open-report" onClick={() => setReopened(true)}>See what happened</button>
            ) : (
              justNow.length === 0 && <p className="muted">Nothing has happened yet. Choose policies, then end the season.</p>
            )}
          </div>
          {watch.length > 0 && !ended && (
            <div className="card">
              <h2>Worth watching</h2>
              <ul className="watch">
                {watch.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="card">
            <h2>Outgrowing the tribe</h2>
            <p className="small">
              At {ERA_POPULATION} people the tribe is too large for everyone to know everyone, and this era ends. How it gets there, settled or wandering, fed or hungry, is yours to govern.
            </p>
            <div className="growth" role="img" aria-label={`${state.people.length} of ${ERA_POPULATION} people`}>
              <div style={{ width: `${Math.min(100, (state.people.length / ERA_POPULATION) * 100)}%` }} />
            </div>
            <p className="small muted">{state.people.length} of {ERA_POPULATION} people</p>
          </div>
          <ReplayTools game={game} />
        </section>

        <section className="col col-tribe">
          <div className="card">
            <div className="row-between">
              <h2>The tribe</h2>
              <label className="select">
                Shade by
                <select value={lens} onChange={(e) => setLens(e.target.value as Lens)}>
                  {LENSES.map((l) => (
                    <option key={l.id} value={l.id}>{l.label}</option>
                  ))}
                </select>
              </label>
            </div>
            <TribeField state={state} lens={lens} selected={selected} onSelect={setSelected} />
          </div>
          {selected != null && <PersonCard state={state} id={selected} onClose={() => setSelected(null)} />}
          {!ended && (
            <>
              <div className="card"><TraitChart state={state} /></div>
              <div className="card"><HistoryChart history={state.history} /></div>
            </>
          )}
        </section>

        <section className="col col-policy">
          <PolicyPanel state={state} game={game} />
        </section>
      </div>

      {state.phase === 'event' && <EventModal state={state} game={game} />}
      {reportOpen && <ReportModal state={state} turn={game.turn!} onClose={closeReport} onSelect={setSelected} />}
    </div>
  );
}
