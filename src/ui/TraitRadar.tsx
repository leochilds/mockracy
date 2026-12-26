import { TRAITS, expressed, type Person } from '../sim';
import { LENS_HUE } from './colours';
import { TRAIT_HELP, TRAIT_LABEL } from './text';
import { useTip } from './Tip';

const BLUE = '#257de0';
const ORANGE = '#f47230';
const CX = 180;
const CY = 146;
const R = 100;

const at = (i: number, value: number, pad = 0): [number, number] => {
  const a = (Math.PI * 2 * i) / TRAITS.length - Math.PI / 2;
  const r = (value / 100) * R + pad;
  return [CX + Math.cos(a) * r, CY + Math.sin(a) * r];
};
const ring = (values: number[]) => values.map((v, i) => at(i, v).map((n) => n.toFixed(1)).join(',')).join(' ');

/** One person's six traits as a shape: how they behave, over what they were born with. */
export function TraitRadar({ person: p }: { person: Person }) {
  const tip = useTip();
  const shown = TRAITS.map((t) => Math.round(expressed(p, t)));
  const born = TRAITS.map((t) => p.nature[t]);
  const summary = TRAITS.map((t, i) => `${TRAIT_LABEL[t]}: behaves as ${shown[i]}, born with ${born[i]}`).join('; ');
  return (
    <figure className="radar">
      <div className="chart-legend">
        <span><span className="key key-bar" style={{ background: BLUE }} /> How they behave</span>
        <span><span className="key key-line" style={{ borderColor: ORANGE }} /> Born with</span>
      </div>
      <svg viewBox="0 0 360 292" role="img" aria-label={summary}>
        {[25, 50, 75, 100].map((v) => (
          <polygon key={v} points={ring(TRAITS.map(() => v))} fill="none" stroke={v === 50 ? '#c2c2c2' : '#e7e7e7'} />
        ))}
        {TRAITS.map((t, i) => {
          const [x, y] = at(i, 100);
          return <line key={t} x1={CX} y1={CY} x2={x} y2={y} stroke="#e7e7e7" />;
        })}
        <polygon points={ring(shown)} fill={BLUE} fillOpacity={0.22} stroke={BLUE} strokeWidth={2} strokeLinejoin="round" />
        <polygon points={ring(born)} fill="none" stroke={ORANGE} strokeWidth={2} strokeDasharray="5 4" strokeLinejoin="round" />
        {TRAITS.map((t, i) => {
          const [bx, by] = at(i, born[i]);
          const [sx, sy] = at(i, shown[i]);
          const [lx, ly] = at(i, 100, 14);
          const anchor = Math.abs(lx - CX) < 8 ? 'middle' : lx > CX ? 'start' : 'end';
          const d = shown[i] - born[i];
          const dotX = anchor === 'middle' ? lx - TRAIT_LABEL[t].length * 3.6 - 9 : anchor === 'start' ? lx + 4 : lx - 4;
          const textX = anchor === 'start' ? lx + 12 : anchor === 'end' ? lx - 12 : lx;
          const up = ly < CY - R;
          return (
            <g key={t}>
              <circle cx={bx} cy={by} r={3.5} fill={ORANGE} stroke="#fff" strokeWidth={1.5} />
              <circle cx={sx} cy={sy} r={4} fill={BLUE} stroke="#fff" strokeWidth={2} />
              <g
                tabIndex={0}
                {...tip(
                  <>
                    <strong>{TRAIT_LABEL[t]}</strong>
                    <br />
                    {TRAIT_HELP[t]}
                    <br />
                    Behaves as <strong>{shown[i]}</strong>, born with <strong>{born[i]}</strong>
                  </>,
                )}
              >
                <circle cx={dotX} cy={ly + (up ? -12 : anchor === 'middle' ? 4 : -4)} r={4.5} fill={LENS_HUE[t]} />
                <text x={textX} y={ly + (up ? -8 : anchor === 'middle' ? 8 : 0)} textAnchor={anchor} className="radar-name">{TRAIT_LABEL[t]}</text>
                <text x={textX} y={ly + (up ? 6 : anchor === 'middle' ? 22 : 14)} textAnchor={anchor} className="radar-value">
                  {shown[i]}
                  {d !== 0 && <tspan className="radar-diff"> ({d > 0 ? '+' : '\u2212'}{Math.abs(d)})</tspan>}
                </text>
              </g>
            </g>
          );
        })}
      </svg>
      <p className="muted small">The number is how they behave; in brackets, how far upbringing and experience have moved them from what they were born with.</p>
    </figure>
  );
}
