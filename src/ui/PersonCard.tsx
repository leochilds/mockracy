import { TRAITS, expressed, obeyChance, person, violenceChance, years, type GameState } from '../sim';
import { ROLE_LABEL, TRAIT_LABEL } from './text';

const pct = (v: number) => `${Math.round(v * 100)}%`;

export function PersonCard({ state, id, onClose }: { state: GameState; id: number; onClose(): void }) {
  const p = person(state, id);
  if (!p) {
    return (
      <aside className="card person">
        <p>This person is no longer with the tribe.</p>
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
            {p.id === state.leaderId ? ', leader of the tribe' : ''}
            {p.outsider ? ', came from outside' : ''}
          </p>
        </div>
        <button type="button" className="btn btn-quiet" onClick={onClose} aria-label="Close">Close</button>
      </header>
      <div className="person-traits">
        {TRAITS.map((t) => {
          const nature = p.nature[t];
          const shown = Math.round(expressed(p, t));
          const d = Math.round(shown - nature);
          return (
            <div className="trait-row" key={t}>
              <span className="trait-name">{TRAIT_LABEL[t]}</span>
              <svg viewBox="0 0 200 16" className="trait-svg" role="img" aria-label={`${TRAIT_LABEL[t]}: behaves as ${shown}, born with ${nature}`}>
                <line x1={0} x2={200} y1={15.5} y2={15.5} stroke="#c2c2c2" />
                <path d={`M0 3 H${Math.max(4, shown * 2 - 4)} a4 4 0 0 1 4 4 v2 a4 4 0 0 1 -4 4 H0 Z`} fill="#257de0" />
                <circle cx={nature * 2} cy={8} r={4.5} fill="#f47230" stroke="#fff" strokeWidth={2} />
              </svg>
              <span className="trait-value">
                {shown}
                <small>{d === 0 ? '' : ` ${d > 0 ? '+' : '\u2212'}${Math.abs(d)}`}</small>
              </span>
            </div>
          );
        })}
        <p className="muted small">Bar: how they behave. Dot: what they were born with.</p>
      </div>
      <dl className="facts-grid">
        <div><dt>Approves of you</dt><dd>{p.approval}</dd></div>
        <div><dt>Fears you</dt><dd>{p.fear}</dd></div>
        <div><dt>Hunger</dt><dd>{p.hunger}</dd></div>
        <div><dt>Health</dt><dd>{p.health}</dd></div>
        {years(p) >= 15 && <div><dt>Likely to obey a law</dt><dd>{pct(obeyChance(p))}</dd></div>}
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
