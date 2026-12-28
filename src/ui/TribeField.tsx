import { useMemo } from 'react';
import { TRAITS, expressed, householdOf, isAdult, years, type GameState, type Person } from '../sim';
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
      .map(([id, members]) => ({ id, members: members.sort((a, b) => b.age - a.age) }))
      .sort((a, b) => b.members.length - a.members.length || a.id - b.id);
  }, [state]);

  const label = shade?.label ?? LENSES.find((l) => l.id === lens)!.label;
  const colours = shade?.colours ?? ramp(lens);
  const bands = shade?.bands ?? BANDS;
  return (
    <div>
      <div className={`field${state.people.length > 320 ? ' field-crowd' : state.people.length > 170 ? ' field-many' : ''}`} aria-label={`The ${state.era === 'village' ? 'village' : 'tribe'}, shaded by ${label}`}>
        {homes.map((home) => (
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
