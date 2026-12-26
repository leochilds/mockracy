import { useState } from 'react';
import { GOVERNANCE } from '../content/governance';
import { ERA_POPULATION, authorityCap, authorityIncome, avgApproval, avgFear, conspirators, has, person, upkeep, type Fact, type GameState } from '../sim';
import { HistoryChart, TraitChart } from './Charts';
import { EndScreen } from './EndScreen';
import { EventModal } from './EventModal';
import { PersonCard } from './PersonCard';
import { PolicyPanel } from './PolicyPanel';
import { ReplayTools, ViewingBanner } from './ReplayBar';
import type { GameApi } from './store';
import { seasonName, yearNumber } from './text';
import { LENSES, TribeField, type Lens } from './TribeField';
import { useTip } from './Tip';

const MARK: Record<string, string> = { good: '\u25B2', bad: '\u25BC', neutral: '\u2022' };
const HIDDEN = new Set(['came_of_age', 'event_choice']);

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
  if (s.lowApprovalStreak > 0) out.push(`Approval has been dangerously low for ${s.lowApprovalStreak} ${s.lowApprovalStreak === 1 ? 'season' : 'seasons'}.`);
  if (s.game < 35) out.push('Game is getting scarce. Hunters are bringing back less.');
  if (s.lastFed < 0.9) out.push('The tribe is not getting enough to eat. Hungry people stop having children, break laws and leave.');
  if (has(s, 'roaming') && s.people.length > 50) out.push('The land cannot feed many more foragers. A roaming tribe this size needs another way to eat.');
  const net = authorityIncome(s) - upkeep(s);
  if (net < 0) out.push('Your policies cost more authority to uphold than you gain. The costliest will lapse when authority runs out.');
  return out;
}

function Report({ facts, onSelect }: { facts: Fact[]; onSelect(id: number): void }) {
  const shown = facts.filter((f) => !HIDDEN.has(f.type));
  if (!shown.length) return <p className="muted">Nothing has happened yet. Choose policies, then end the season.</p>;
  return (
    <ul className="report">
      {shown.map((f, i) => (
        <li key={i} className={`fact fact-${f.tone ?? 'neutral'}`}>
          <span className="fact-mark" aria-label={f.tone === 'good' ? 'Good news' : f.tone === 'bad' ? 'Bad news' : 'News'}>{MARK[f.tone ?? 'neutral']}</span>
          <span>
            {f.text}
            {f.who?.length === 1 && (
              <>
                {' '}
                <button type="button" className="link" onClick={() => onSelect(f.who![0])}>Who?</button>
              </>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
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
            <h2>{state.quarter === 0 ? 'The beginning' : 'What happened'}</h2>
            <Report facts={state.facts} onSelect={setSelected} />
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
            <h2>Becoming a village</h2>
            <ul className="goals">
              <li className={state.people.length >= ERA_POPULATION ? 'done' : ''}>
                <span>{state.people.length >= ERA_POPULATION ? 'Done' : 'Not yet'}</span> {ERA_POPULATION} people (now {state.people.length})
              </li>
              <li className={has(state, 'permanent_settlement') ? 'done' : ''}>
                <span>{has(state, 'permanent_settlement') ? 'Done' : 'Not yet'}</span> A permanent settlement
              </li>
              <li className={state.surplusStreak >= 4 ? 'done' : ''}>
                <span>{state.surplusStreak >= 4 ? 'Done' : 'Not yet'}</span> A full year with everyone fed and food to spare ({Math.min(4, state.surplusStreak)} of 4 seasons)
              </li>
            </ul>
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
    </div>
  );
}
