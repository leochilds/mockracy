import { useState } from 'react';
import { GOVERNANCE_LIST } from '../content/governance';
import { pickLeader } from '../sim/politics';
import { isAdult, years } from '../sim';
import { randomSeed, type GameApi } from './store';
import { describeTemperament } from './text';
import { TribeField, LENSES, type Lens } from './TribeField';
import { PersonCard } from './PersonCard';
import { ReplayTools, SavedGames } from './ReplayBar';

export function StartScreen({ game }: { game: GameApi }) {
  const { state } = game;
  const [lens, setLens] = useState<Lens>('cooperation');
  const [selected, setSelected] = useState<number | null>(null);
  const [seedText, setSeedText] = useState(String(game.seed));
  const grown = state.people.filter(isAdult).length;

  return (
    <main className="start">
      <header className="start-head">
        <h1>Mockracy</h1>
        <p className="lede">
          {state.people.length} people, {grown} of them grown, living off what they can gather. Each one below is a real member of your tribe, with a nature they were born with and
          habits they will learn. You are about to become their government.
        </p>
      </header>

      {game.saves.length > 0 && (
        <section className="card">
          <h2>Carry on with a saved tribe</h2>
          <SavedGames game={game} />
        </section>
      )}

      <section className="card start-tribe">
        <div className="row-between">
          <div>
            <h2>Your tribe</h2>
            <p>{describeTemperament(state.temperament)}</p>
          </div>
          <label className="select">
            Shade by
            <select value={lens} onChange={(e) => setLens(e.target.value as Lens)}>
              {LENSES.filter((l) => !['approval', 'fear', 'hunger'].includes(l.id)).map((l) => (
                <option key={l.id} value={l.id}>{l.label}</option>
              ))}
            </select>
          </label>
        </div>
        <TribeField state={state} lens={lens} selected={selected} onSelect={setSelected} />
        {selected != null && <PersonCard state={state} id={selected} onClose={() => setSelected(null)} />}
        <form
          className="seed"
          onSubmit={(e) => {
            e.preventDefault();
            const n = Number(seedText);
            if (Number.isFinite(n)) game.restart(Math.floor(n));
          }}
        >
          <label>
            Tribe number
            <input inputMode="numeric" value={seedText} onChange={(e) => setSeedText(e.target.value)} />
          </label>
          <button type="submit" className="btn">Meet this tribe</button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const s = randomSeed();
              setSeedText(String(s));
              game.restart(s);
            }}
          >
            Meet a different tribe
          </button>
          <span className="muted small">The same number always gives the same tribe.</span>
        </form>
      </section>

      <section>
        <h2>Who governs?</h2>
        <p className="muted">This decides where your authority comes from, and how you can lose it. Leaders will die and be replaced; you are the government, not the person.</p>
        <div className="gov-grid">
          {GOVERNANCE_LIST.map((g) => {
            const leader = pickLeader(state, g.id);
            return (
              <article className="card gov" key={g.id}>
                <h3>{g.name}</h3>
                <p>{g.summary}</p>
                <dl>
                  <dt>Strength</dt>
                  <dd>{g.strengths}</dd>
                  <dt>Risk</dt>
                  <dd>{g.risk}</dd>
                  <dt>Would lead first</dt>
                  <dd>{leader ? `${leader.name}, ${years(leader)}` : 'Nobody'}</dd>
                </dl>
                <button type="button" className="btn btn-primary" onClick={() => game.act({ type: 'ChooseGovernance', form: g.id })}>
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
