import { GAP_FELT, clanOf, standing, folk, obeyChance, person, violenceChance, years, type GameState } from '../sim';
import { ROLE_LABEL, when } from './text';
import { TraitRadar } from './TraitRadar';

const pct = (v: number) => `${Math.round(v * 100)}%`;

export function PersonCard({ state, id, onClose }: { state: GameState; id: number; onClose(): void }) {
  const p = person(state, id);
  if (!p) {
    return (
      <aside className="card person">
        <p>This person is no longer here.</p>
        <button type="button" className="btn" onClick={onClose}>Close</button>
      </aside>
    );
  }
  const mother = person(state, p.motherId);
  const father = person(state, p.fatherId);
  const partner = person(state, p.partnerId);
  const children = state.people.filter((c) => c.motherId === p.id || c.fatherId === p.id);
  return (
    <aside className="card person" aria-label={`About ${p.name}`}>
      <header>
        <div>
          <h3>{p.name}</h3>
          <p className="muted">
            {years(p)} years old, {ROLE_LABEL[p.role].toLowerCase()}
            {p.craft && p.role === p.craft ? ` (skill ${p.skill} of 100)` : p.craft && p.skill > 0 ? `, raised to be a ${ROLE_LABEL[p.craft].toLowerCase()} (skill ${p.skill})` : ''}
            {p.id === state.leaderId ? `, leader of the ${folk(state)}` : ''}
            {p.outsider ? ', came from outside' : ''}
            {state.clans.length ? (clanOf(state, p) ? `, of ${clanOf(state, p)!.name}${clanOf(state, p)!.headId === p.id ? ' and its head' : ''}` : ', of no clan') : ''}
            {p.status === 'slave' ? `. A slave of the ${folk(state)} since ${when(p.boundSince).toLowerCase()}: no say, and everything they gather is the ${folk(state)}\u2019s` : p.status === 'newcomer' ? `. A newcomer since ${when(p.boundSince).toLowerCase()}: not yet a member, so no say` : ''}
          </p>
        </div>
        <button type="button" className="btn btn-quiet" onClick={onClose} aria-label="Close">Close</button>
      </header>
      <TraitRadar person={p} />
      <dl className="facts-grid">
        <div><dt>Approves of you</dt><dd>{p.approval}</dd></div>
        <div><dt>Fears you</dt><dd>{p.fear}</dd></div>
        <div><dt>Hunger</dt><dd>{p.hunger}</dd></div>
        <div><dt>Health</dt><dd>{p.health}</dd></div>
        {state.era === 'village' && years(p) >= 15 && p.status !== 'slave' && (
          <div>
            <dt>Holds in goods and stored food</dt>
            <dd>{Math.round(p.wealth * 10) / 10}{state.wealth.gap >= GAP_FELT ? (standing(state, p) <= -0.5 ? ', poor' : standing(state, p) >= 0.8 ? ', rich' : '') : ''}</dd>
          </div>
        )}
        {years(p) >= 15 && <div><dt>Likely to obey a law</dt><dd>{pct(obeyChance(p, state))}</dd></div>}
        {years(p) >= 15 && <div><dt>Likely to attack someone this season</dt><dd>{pct(violenceChance(state, p))}</dd></div>}
      </dl>
      <p className="muted small">
        {partner ? `Partner: ${partner.name}. ` : ''}
        {mother || father ? `Parents: ${[mother?.name, father?.name].filter(Boolean).join(' and ')}. ` : ''}
        {children.length ? `Children: ${children.map((c) => c.name).join(', ')}.` : ''}
      </p>
    </aside>
  );
}
