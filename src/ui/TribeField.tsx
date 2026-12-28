import { useMemo } from 'react';
import { TRAITS, clansBySize, expressed, householdOf, isAdult, years, type GameState, type Person } from '../sim';
import { ramp, type Lens } from './colours';
import { ROLE_LABEL, TRAIT_LABEL } from './text';
import { useTip } from './Tip';

export type { Lens } from './colours';
export const LENSES: { id: Lens; label: string }[] = [
  { id: 'approval', label: 'Approval' },
  { id: 'fear', label: 'Fear' },
  { id: 'hunger', label: 'Hunger' },
  ...TRAITS.map((t) => ({ id: t as Lens, label: TRAIT_LABEL[t] })),
];

const BANDS = ['0\u201319', '20\u201339', '40\u201359', '60\u201379', '80\u2013100'];

export function lensValue(p: Person, lens: Lens): number {
  if (lens === 'approval' || lens === 'fear' || lens === 'hunger') return p[lens];
  return expressed(p, lens);
}
const band = (v: number) => Math.min(4, Math.floor(v / 20));

/** A way of shading the tribe that is not one of the standing lenses. */
export interface Shade {
  label: string;
  colours: string[];
  bands: string[];
  band(p: Person): number;
  describe(p: Person): string;
}

interface Props {
  state: GameState;
  lens: Lens;
  /** Overrides the lens. */
  shade?: Shade;
  /** If given, only these people are picked out. */
  highlight?: Set<number>;
  selected: number | null;
  onSelect(id: number | null): void;
}

/** Every person in the tribe, grouped by household. This is the society, not a summary of it. */
export function TribeField({ state, lens, shade, highlight, selected, onSelect }: Props) {
  const tip = useTip();
  const homes = useMemo(() => {
    const byId = new Map(state.people.map((p) => [p.id, p]));
    const groups = new Map<number, Person[]>();
    for (const p of state.people) {
      const h = householdOf(state, p, byId);
      if (!groups.has(h)) groups.set(h, []);
      groups.get(h)!.push(p);
    }
    return [...groups.entries()]
      .map(([id, members]) => {
        const mother = members.find((p) => p.sex === 'f' && isAdult(p));
        return { id, clan: (mother ?? members.find((p) => p.clan != null) ?? members[0]).clan, members: members.sort((a, b) => b.age - a.age) };
      })
      .sort((a, b) => b.members.length - a.members.length || a.id - b.id);
  }, [state]);

  const label = shade?.label ?? LENSES.find((l) => l.id === lens)!.label;
  const colours = shade?.colours ?? ramp(lens);
  const bands = shade?.bands ?? BANDS;
  const size = state.people.length > 320 ? ' field-crowd' : state.people.length > 170 ? ' field-many' : '';
  const draw = (list: typeof homes) => (
    <div className={`field${size}`}>
        {list.map((home) => (
          <div className={`home${home.id === -1 ? ' home-orphans' : ''}`} key={home.id}>
            {home.members.map((p) => {
              const v = Math.round(lensValue(p, lens));
              const told = shade ? shade.describe(p) : `${label}: ${v}`;
              const cls = ['dot', highlight && !highlight.has(p.id) ? 'dot-faded' : '', isAdult(p) ? 'dot-adult' : 'dot-child', p.id === state.leaderId ? 'dot-leader' : '', p.status === 'slave' ? 'dot-slave' : p.status === 'newcomer' ? 'dot-newcomer' : '', p.id === selected ? 'dot-selected' : ''].join(' ');
              return (
                <button
                  key={p.id}
                  type="button"
                  className={cls}
                  style={{ background: colours[shade ? shade.band(p) : band(v)] }}
                  aria-label={`${p.name}, ${years(p)}, ${ROLE_LABEL[p.role]}${p.status === 'slave' ? ', slave' : p.status === 'newcomer' ? ', newcomer' : ''}, ${told}`}
                  aria-pressed={p.id === selected}
                  onClick={() => onSelect(p.id === selected ? null : p.id)}
                  {...tip(
                    <>
                      <strong>{p.name}</strong>
                      {p.id === state.leaderId ? ' (leader)' : p.status === 'slave' ? ' (slave)' : p.status === 'newcomer' ? ' (newcomer)' : ''}
                      <br />
                      {years(p)} years, {ROLE_LABEL[p.role].toLowerCase()}
                      <br />
                      {told}
                    </>,
                  )}
                />
              );
            })}
          </div>
        ))}
    </div>
  );
  // In a village the households are gathered under their clans; a household goes with its mother.
  const byClan = state.clans.length
    ? [...clansBySize(state).map((c) => ({ id: c.id as number | null, name: c.name })), { id: null, name: 'Outside the clans' }]
        .map((g) => ({ ...g, homes: homes.filter((h) => h.clan === g.id) }))
        .filter((g) => g.homes.length)
    : null;
  return (
    <div>
      <div aria-label={`The ${state.era === 'village' ? 'village' : 'tribe'}, shaded by ${label}`}>
        {byClan
          ? byClan.map((g) => (
              <section className="clan-group" key={g.id ?? 'none'} aria-label={g.name}>
                <h3 className="clan-label">{g.name} <span className="muted">{g.homes.reduce((a, h) => a + h.members.length, 0)} people</span></h3>
                {draw(g.homes)}
              </section>
            ))
          : draw(homes)}
      </div>
      <div className="legend" aria-hidden="true">
        <span className="legend-title">{label}</span>
        {colours.map((c, i) => (
          <span className="legend-item" key={c}>
            <span className="swatch" style={{ background: c }} />
            {bands[i]}
          </span>
        ))}
        <span className="legend-item">
          <span className="swatch swatch-leader" />
          Leader
        </span>
        {state.people.some((p) => p.status === 'slave') && (
          <span className="legend-item">
            <span className="swatch swatch-slave" />
            Slave
          </span>
        )}
        {state.people.some((p) => p.status === 'newcomer') && (
          <span className="legend-item">
            <span className="swatch swatch-newcomer" />
            Newcomer
          </span>
        )}
        <span className="legend-note">Small circles are children. Each cluster is a household.</span>
      </div>
    </div>
  );
}
