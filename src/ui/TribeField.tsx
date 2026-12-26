import { useMemo } from 'react';
import { TRAITS, expressed, householdOf, isAdult, years, type GameState, type Person, type TraitName } from '../sim';
import { ROLE_LABEL, TRAIT_LABEL } from './text';
import { useTip } from './Tip';

export type Lens = 'approval' | 'fear' | 'hunger' | TraitName;
export const LENSES: { id: Lens; label: string }[] = [
  { id: 'approval', label: 'Approval' },
  { id: 'fear', label: 'Fear' },
  { id: 'hunger', label: 'Hunger' },
  ...TRAITS.map((t) => ({ id: t as Lens, label: TRAIT_LABEL[t] })),
];

// One hue, light to dark: more of the thing is darker.
export const RAMP = ['#cce3fd', '#84b9f3', '#338ced', '#1b64be', '#0e3d7e'];
const BANDS = ['0\u201319', '20\u201339', '40\u201359', '60\u201379', '80\u2013100'];

export function lensValue(p: Person, lens: Lens): number {
  if (lens === 'approval' || lens === 'fear' || lens === 'hunger') return p[lens];
  return expressed(p, lens);
}
const band = (v: number) => Math.min(4, Math.floor(v / 20));

interface Props {
  state: GameState;
  lens: Lens;
  selected: number | null;
  onSelect(id: number | null): void;
}

/** Every person in the tribe, grouped by household. This is the society, not a summary of it. */
export function TribeField({ state, lens, selected, onSelect }: Props) {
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

  const label = LENSES.find((l) => l.id === lens)!.label;
  return (
    <div>
      <div className="field" aria-label={`The tribe, shaded by ${label}`}>
        {homes.map((home) => (
          <div className={`home${home.id === -1 ? ' home-orphans' : ''}`} key={home.id}>
            {home.members.map((p) => {
              const v = Math.round(lensValue(p, lens));
              const cls = ['dot', isAdult(p) ? 'dot-adult' : 'dot-child', p.id === state.leaderId ? 'dot-leader' : '', p.id === selected ? 'dot-selected' : ''].join(' ');
              return (
                <button
                  key={p.id}
                  type="button"
                  className={cls}
                  style={{ background: RAMP[band(v)] }}
                  aria-label={`${p.name}, ${years(p)}, ${ROLE_LABEL[p.role]}, ${label} ${v}`}
                  aria-pressed={p.id === selected}
                  onClick={() => onSelect(p.id === selected ? null : p.id)}
                  {...tip(
                    <>
                      <strong>{p.name}</strong>
                      {p.id === state.leaderId ? ' (leader)' : ''}
                      <br />
                      {years(p)} years, {ROLE_LABEL[p.role].toLowerCase()}
                      <br />
                      {label}: <strong>{v}</strong>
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
        {RAMP.map((c, i) => (
          <span className="legend-item" key={c}>
            <span className="swatch" style={{ background: c }} />
            {BANDS[i]}
          </span>
        ))}
        <span className="legend-item">
          <span className="swatch swatch-leader" />
          Leader
        </span>
        <span className="legend-note">Small circles are children. Each cluster is a household.</span>
      </div>
    </div>
  );
}
