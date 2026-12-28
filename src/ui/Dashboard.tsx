import { NeighboursPanel } from './NeighboursPanel';
import { CraftsCard } from './CraftsCard';
import { useCallback, useState } from 'react';
import { GOVERNANCE } from '../content/governance';
import { PATIENCE, AGGRIEVED, GAP_WIDE, isAdult, standing, ERA_POPULATION, FEUD, TOWN_POPULATION, folk, inEra, quarrels, authorityCap, authorityIncome, rival, strength, authoritySources, avgApproval, avgFear, conspirators, has, person, policyFeeling, restless, situations, visibleCombinations, type GameState } from '../sim';
import { HistoryChart, TraitChart } from './Charts';
import { DemandCard } from './DemandCard';
import { EndScreen } from './EndScreen';
import { EventModal } from './EventModal';
import { PersonCard } from './PersonCard';
import { POLICY_BY_ID } from '../content/policies';
import { PolicyPanel } from './PolicyPanel';
import { ReplayTools, RulesChangedBanner, ViewingBanner } from './ReplayBar';
import { FactList, ReportModal } from './ReportModal';
import { randomSeed, type GameApi } from './store';
import { seasonName, when, yearNumber } from './text';
import { lensFor, SocietyDetail, SocietyWeb } from './SocietyWeb';
import { ClanPanel } from './ClanPanel';
import { LENSES, TribeField, type Lens, type Shade } from './TribeField';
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

/** Leaving a game throws it away, so it asks first. */
function NewGame({ game }: { game: GameApi }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="topbar-link" onClick={() => setAsking(true)}>
        New game
      </button>
    );
  }
  return (
    <span className="new-game" role="group" aria-label="Start a new game">
      Start a new tribe? This one stays in your saved games.
      <button type="button" className="topbar-link" onClick={() => game.restart(randomSeed())}>
        Start a new tribe
      </button>
      <button type="button" className="topbar-link" onClick={() => setAsking(false)}>
        Keep playing
      </button>
    </span>
  );
}

/** Strengths and dangers worth the player's attention: dangers that hold or are close, and strengths within reach. */
function specialWatch(s: GameState): { text: string; tone: 'good' | 'bad' }[] {
  return visibleCombinations(s)
    .filter((c) => c.def.tone === 'bad' || c.near)
    .map((c) => {
      const missing = c.parts.filter((p) => !p.met).map((p) => p.text).join('; ');
      const text = c.holds ? `${c.def.name}. ${c.def.does}` : c.def.tone === 'bad' ? `${c.def.name} is close: ${missing}. ${c.def.does}` : `${c.def.name} is within reach: ${missing}. ${c.def.does}`;
      return { text, tone: c.def.tone };
    });
}

function watchList(s: GameState): string[] {
  const out: string[] = [];
  const plotters = conspirators(s);
  if (plotters.length) out.push(`${plotters.length} ${plotters.length === 1 ? 'person is' : 'people are'} aggressive, bold and unhappy enough to move against you: ${plotters.slice(0, 4).map((p) => p.name).join(', ')}${plotters.length > 4 ? ' and others' : ''}.`);
  if (s.lowApprovalStreak > 0) out.push(GOVERNANCE[s.governance!].byStrength ? `The ${folk(s)} has hated its ruler without fearing them for ${s.lowApprovalStreak} ${s.lowApprovalStreak === 1 ? 'season' : 'seasons'}. It will rise up if this goes on.` : `Approval has been dangerously low for ${s.lowApprovalStreak} ${s.lowApprovalStreak === 1 ? 'season' : 'seasons'}.`);
  if (s.governance === 'chief' && !person(s, s.heirId)) out.push('The chief has no grown heir among their own clan: no child, brother, sister, or child of theirs. If the chief dies now the clan\u2019s oldest takes the place, every other clan disputes it, and half your stored authority is lost.');
  if (s.governance === 'giver' && s.largesse < 0.5) out.push(`The leader\u2019s household has given ${Math.round(s.largesse * 100)}% of what was looked for of late. Authority and approval both fall with it, and someone richer may offer to take its place.`);
  const angry = restless(s);
  if (angry.length >= 3) out.push(`${angry.length} slaves are neither afraid nor reconciled enough to be relied on. They may rise together.`);
  if (s.enmity >= 40) out.push(`${s.neighbours.length ? s.neighbours.filter((n) => n.enmity >= 40).map((n) => n.name).join(' and ') + (s.neighbours.filter((n) => n.enmity >= 40).length === 1 ? ' has' : ' have') : 'The neighbours have'} reason to hate the ${folk(s)} (enmity ${Math.round(s.enmity)} of 100). Expect raiders more often, and more of them.`);
  for (const q of quarrels(s).filter((x) => x.level >= FEUD)) out.push(`There is a feud between ${q.a.name} and ${q.b.name} (bad blood ${Math.round(q.level)} of 100). Their people seek each other out, and every killing deepens it.`);
  for (const c of s.clans.filter((x) => x.grievance >= AGGRIEVED)) out.push(`${c.name} hold a grievance against your government (${Math.round(c.grievance)} of 100)${c.wrongs[0] ? `: ${c.wrongs[0].text}` : ''}. Every member of the clan thinks less of you for it.${c.sore >= PATIENCE / 2 ? ` They have been aggrieved for ${c.sore} seasons; after ${PATIENCE} they will leave or back a challenger.` : ''}`);
  if (s.wealth.gap >= GAP_WIDE) out.push(`A few hold most of what has been put by (gap ${s.wealth.gap} of 100). The poor think less of you for it and have begun to steal from the rich.`);
  if (s.game < 35) out.push('Game is getting scarce. Hunters are bringing back less.');
  if (s.lastFed < 0.9) out.push(`The ${folk(s)} is not getting enough to eat. Hungry people stop having children, break laws and leave.`);
  if (has(s, 'roaming') && s.people.length > 50) out.push('The land cannot feed many more foragers. A roaming people this size needs another way to eat.');
  return out;
}

const FEELING_COLOURS = ['#f47230', '#f9b996', '#efefef', '#84b9f3', '#257de0'];
const FEELING_BANDS = ['Strongly against', 'Against', 'Indifferent', 'For', 'Strongly for'];
const feelingBand = (f: number) => (f <= -4 ? 0 : f <= -1 ? 1 : f < 1 ? 2 : f < 4 ? 3 : 4);

const WEALTH_COLOURS = ['#f6efdc', '#e6d29a', '#cfae55', '#a5822b', '#6f5413'];
const WEALTH_BANDS = ['Nothing or nearly', 'Less than most', 'About average', 'More than most', 'Twice the average or more'];
const wealthBand = (at: number) => (at <= -0.6 ? 0 : at <= -0.2 ? 1 : at < 0.2 ? 2 : at < 0.8 ? 3 : 4);

/** Shade the village by what each person holds, against the average. */
function wealthShade(state: GameState): Shade {
  return {
    label: 'Wealth',
    colours: WEALTH_COLOURS,
    bands: WEALTH_BANDS,
    band: (p) => wealthBand(standing(state, p)),
    describe: (p) => `${WEALTH_BANDS[wealthBand(standing(state, p))]} (holds ${Math.round((isAdult(p) ? p.wealth : 0) * 10) / 10})`,
  };
}

/** Shade the tribe by how each person feels about one policy. */
function feelingShade(id: string, state: GameState): Shade {
  return {
    label: `Feeling about ${POLICY_BY_ID[id].name.toLowerCase()}`,
    colours: FEELING_COLOURS,
    bands: FEELING_BANDS,
    band: (p) => feelingBand(policyFeeling(p, id, state)),
    describe: (p) => FEELING_BANDS[feelingBand(policyFeeling(p, id, state))],
  };
}

export function Dashboard({ game }: { game: GameApi }) {
  const { state } = game;
  const [lens, setLens] = useState<Lens>('approval');
  const [selected, setSelected] = useState<number | null>(null);
  const gov = GOVERNANCE[state.governance!];
  const leader = person(state, state.leaderId);
  // Under a right of challenge, who would step forward and how they compare.
  const challenger = rival(state);
  const net = authorityIncome(state);
  const cap = authorityCap(state);
  const watch = [...specialWatch(state), ...watchList(state).map((text) => ({ text, tone: 'bad' as const }))];
  const owned = state.people.filter((p) => p.status === 'slave').length;
  const waiting = state.people.filter((p) => p.status === 'newcomer').length;
  const standing = [owned ? `${owned} ${owned === 1 ? 'slave' : 'slaves'}` : '', waiting ? `${waiting} ${waiting === 1 ? 'newcomer' : 'newcomers'}` : ''].filter(Boolean).join(', ');
  const ended = state.phase === 'ended';
  const village = state.era === 'village';
  const goal = village ? TOWN_POPULATION : ERA_POPULATION;
  // The part of the picture of society the player has picked: a policy, a trait or feeling, or a situation.
  const [picked, setPicked] = useState<string | null>(null);
  const stillThere = (id: string) => (id.startsWith('policy:') ? has(state, id.slice(7)) : id.startsWith('combination:') ? visibleCombinations(state).some((c) => `combination:${c.def.id}` === id) : true);
  const node = picked && stillThere(picked) ? picked : null;
  const pick = (id: string | null) => {
    setPicked(id);
    const l = lensFor(id);
    if (l) setLens(l);
  };
  const involved = node?.startsWith('situation:') ? situations(state).find((x) => `situation:${x.id}` === node)?.people : undefined;
  // A clan picked in the clans panel is picked out among the people instead.
  const [clanPick, setClanFocus] = useState<number | null>(null);
  const clanFocus = state.clans.some((c) => c.id === clanPick) ? clanPick : null;
  const highlight = clanFocus != null ? new Set(state.people.filter((p) => p.clan === clanFocus).map((p) => p.id)) : involved?.length ? new Set(involved) : undefined;
  const [byWealth, setByWealth] = useState(false);
  const shade = node?.startsWith('policy:') ? feelingShade(node.slice(7), state) : byWealth && village ? wealthShade(state) : undefined;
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
            {leader ? `: ${leader.name}` : ''}
            {state.governance === 'chief' && person(state, state.heirId) ? ` (heir: ${person(state, state.heirId)!.name})` : ''}
            {leader && challenger ? ` (strongest rival: ${challenger.name}, strength ${Math.round(strength(challenger))} against ${Math.round(strength(leader))})` : ''}.
          </p>
          <NewGame game={game} />
        </div>
        <div className="stats">
          <Stat label="People" value={state.people.length} note={standing || undefined} help="Everyone here, children included. Slaves and newcomers count as people but are not asked what they think: approval, fear and the cost of a change are counted among members only." />
          <Stat label="Food stored" value={Math.round(state.food)} note={`${Math.round(state.lastFed * 100)}% fed`} help="Food kept for the seasons ahead, and how well everyone ate last season. Food spoils unless it is stored properly." />
          <Stat label="Materials" value={Math.round(state.materials)} help="Wood, hide and stone. Needed for building. Made mostly by makers." />
          <Stat label="Authority" value={state.authority} note={`${net >= 0 ? '+' : '\u2212'}${Math.abs(net)} a season, up to ${authorityCap(state)}`} help="What you spend to enact policies. Enacting costs authority once; nothing drains it afterwards. The Authority panel shows where each season's gain comes from." />
          <Stat label="Approval" value={Math.round(avgApproval(state))} help="What adults think of your government, 0 to 100. It is not the same as how they behave." />
          <Stat label="Fear" value={Math.round(avgFear(state))} help="How afraid adults are of your government, 0 to 100. Frightened people obey, and do not challenge openly." />
        </div>
        <button type="button" className="btn btn-primary end-turn" disabled={!game.live || state.phase !== 'playing'} onClick={() => game.act({ type: 'EndQuarter' })}>
          End {seasonName(state).toLowerCase()}
        </button>
      </header>

      <ViewingBanner game={game} />
      <RulesChangedBanner game={game} />
      {game.saveError && <div className="banner" role="alert">{game.saveError}</div>}

      {ended && <EndScreen state={state} game={game} />}

      <div className="columns">
        <section className="col col-tribe">
          <div className="card">
            <h2>The state of society</h2>
            <SocietyWeb state={state} selected={node} onSelect={pick} />
            {node && <SocietyDetail state={state} selected={node} onSelect={pick} />}
          </div>
          <div className="card">
            <div className="row-between">
              <h2>The {folk(state)}</h2>
              <label className="select">
                Shade by
                <select
                  value={shade ? (shade.label === 'Wealth' ? 'wealth' : '') : lens}
                  onChange={(e) => {
                    if (node?.startsWith('policy:')) setPicked(null);
                    setByWealth(e.target.value === 'wealth');
                    if (e.target.value !== 'wealth') setLens(e.target.value as Lens);
                  }}
                >
                  {shade && shade.label !== 'Wealth' && <option value="">{shade.label}</option>}
                  {village && <option value="wealth">Wealth</option>}
                  {LENSES.map((l) => (
                    <option key={l.id} value={l.id}>{l.label}</option>
                  ))}
                </select>
              </label>
            </div>
            <TribeField state={state} lens={lens} shade={shade} highlight={highlight} selected={selected} onSelect={setSelected} />
          </div>
          {selected != null && <PersonCard state={state} id={selected} onClose={() => setSelected(null)} />}
          <ClanPanel state={state} focus={clanFocus} onFocus={setClanFocus} onSelect={setSelected} />
          {!ended && (
            <div className="pair">
              <div className="card"><TraitChart state={state} /></div>
              <div className="card"><HistoryChart history={state.history} /></div>
            </div>
          )}
        </section>

        <section className="col col-policy">
          <DemandCard state={state} game={game} onSelect={setSelected} />
          <div className="card authority" aria-label="Authority">
            <div className="row-between">
              <h2>Authority</h2>
              <span className="authority-now"><strong>{state.authority}</strong> of {cap}</span>
            </div>
            <div className="growth" role="img" aria-label={`${state.authority} of ${cap} authority held`}>
              <div style={{ width: `${Math.min(100, (state.authority / cap) * 100)}%` }} />
            </div>
            <p className="small">
              You spend authority once to enact a policy; keeping it in force costs nothing. Each season you gain <strong>{net}</strong>
              {state.authority >= cap ? ', but you are holding as much as you can, so it is wasted until you spend some.' : ', from:'}
            </p>
            <ul className="sources">
              {authoritySources(state).map((x) => (
                <li key={x.label}>
                  <span className="source-amount">{x.amount < 0 ? `\u2212${-x.amount}` : `+${x.amount}`}</span>
                  <span>
                    <strong>{inEra(state, x.label)}.</strong> <span className="muted">{inEra(state, x.detail)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <PolicyPanel state={state} game={game} onTrace={(id) => pick(`policy:${id}`)} />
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
                  <li key={w.text} className={w.tone === 'good' ? 'watch-good' : undefined}>{inEra(state, w.text)}</li>
                ))}
              </ul>
            </div>
          )}
          <NeighboursPanel state={state} game={game} />
          <CraftsCard state={state} onSelect={setSelected} />
          <div className="card">
            <h2>{village ? 'Growing into a town' : 'Outgrowing the tribe'}</h2>
            <p className="small">
              {village
                ? `At ${goal} people the village has become a town, which is as far as the game goes for now. How it gets there, and who it is by then, is yours to govern.`
                : `At ${goal} people the tribe is too large for everyone to know everyone, and becomes a village. How it gets there, settled or wandering, fed or hungry, is yours to govern.`}
            </p>
            <div className="growth" role="img" aria-label={`${state.people.length} of ${goal} people`}>
              <div style={{ width: `${Math.min(100, (state.people.length / goal) * 100)}%` }} />
            </div>
            <p className="small muted">{state.people.length} of {goal} people</p>
          </div>
          <ReplayTools game={game} />
        </section>
      </div>

      {state.phase === 'event' && <EventModal state={state} game={game} />}
      {reportOpen && <ReportModal state={state} turn={game.turn!} onClose={closeReport} onSelect={setSelected} />}
    </div>
  );
}
