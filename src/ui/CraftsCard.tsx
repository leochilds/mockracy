import { CARRIES, CRAFTS, ELDER_AGE, GIVEN, craftsKept, has, isAdult, isSpecialist, specialistPlaces, type GameState } from '../sim';

const pct = (v: number) => `${Math.round(Math.abs(v) * 100)}%`;
const NAMES: Record<string, [string, string]> = { toolmaker: ['toolmaker', 'toolmakers'], potter: ['potter', 'potters'], healer: ['healer', 'healers'], trader: ['trader', 'traders'] };

/** Who does work that feeds nobody directly, what the village gets for it, and how many more the stores would carry. */
export function CraftsCard({ state, onSelect }: { state: GameState; onSelect(id: number): void }) {
  if (state.era !== 'village') return null;
  const kept = craftsKept(state);
  if (!has(state, 'full_time_crafters')) return null;
  const workers = state.people.filter((p) => isAdult(p) && p.age < ELDER_AGE).length;
  const places = specialistPlaces(state, workers);
  const at = state.people.filter(isSpecialist);
  const c = state.crafts;
  const gives: Record<string, string> = {
    toolmaker: c.tools ? `Foraging, hunting and fields give ${pct(GIVEN.forageYield(c))} more; fighters are ${pct(GIVEN.drill(c))} stronger.` : '',
    potter: c.pots ? `${pct(GIVEN.spoilage(c))} less of what is stored spoils.` : '',
    healer: c.healing ? `${pct(GIVEN.healing(c))} fewer deaths from illness, and the sick mend faster.` : '',
    trader: c.trade ? 'They bring back materials every season.' : '',
  };
  return (
    <section className="card crafts" aria-label="Specialists">
      <h2>Specialists</h2>
      <p className="muted small">
        {at.length} at work. The stores would carry {places}: one for every {CARRIES} food stored, up to about one worker in eight. They gather nothing and are fed by the rest.
      </p>
      <ul className="craft-list">
        {CRAFTS.map((craft) => {
          const who = at.filter((p) => p.role === craft).sort((a, b) => b.skill - a.skill);
          const allowed = kept.includes(craft);
          return (
            <li key={craft}>
              <strong>
                {who.length} {NAMES[craft][who.length === 1 ? 0 : 1]}
              </strong>{' '}
              {who.length > 0 && (
                <span className="small">
                  {who.slice(0, 4).map((p, i) => (
                    <span key={p.id}>
                      {i > 0 && ', '}
                      <button type="button" className="link" onClick={() => onSelect(p.id)}>{p.name}</button> <span className="muted">skill {p.skill}</span>
                    </span>
                  ))}
                  {who.length > 4 && ` and ${who.length - 4} more`}.
                </span>
              )}{' '}
              <span className="small muted">{who.length ? gives[craft] : allowed ? 'No place for one yet.' : 'Needs trade with neighbours who are not enemies.'}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
