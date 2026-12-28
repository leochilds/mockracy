import { useState } from 'react';
import { TRAITS, avg, tribeTraits, type GameState, type QuarterSummary } from '../sim';
import { TRAIT_HELP, TRAIT_LABEL, when } from './text';
import { useTip } from './Tip';

const BLUE = '#257de0';
const ORANGE = '#f47230';

/**
 * For each trait: how the tribe behaves now (bar), what its people were born with (dot),
 * and how the founders behaved (tick). The gap between bar and dot is nurture.
 */
export function TraitChart({ state }: { state: GameState }) {
  const tip = useTip();
  const now = tribeTraits(state);
  const W = 300;
  return (
    <figure className="chart">
      <figcaption>
        <h3>What the {state.era === 'village' ? 'village' : 'tribe'} is like</h3>
        <p>How people behave, against what they were born with. The gap between the two is what upbringing and policy have done.</p>
      </figcaption>
      <div className="chart-legend">
        <span><span className="key key-bar" style={{ background: BLUE }} /> Behaviour now</span>
        <span><span className="key key-dot" style={{ background: ORANGE }} /> Born with</span>
        <span><span className="key key-tick" /> Founders</span>
      </div>
      <div className="traits">
        {TRAITS.map((t) => {
          const nature = Math.round(avg(state.people.map((p) => p.nature[t])) * 10) / 10;
          const base = state.baseline[t];
          const diff = Math.round((now[t] - nature) * 10) / 10;
          return (
            <div
              className="trait-row"
              key={t}
              tabIndex={0}
              {...tip(
                <>
                  <strong>{TRAIT_LABEL[t]}</strong>
                  <br />
                  {TRAIT_HELP[t]}
                  <br />
                  Behaviour now: <strong>{now[t]}</strong>
                  <br />
                  Born with: <strong>{nature}</strong>
                  <br />
                  Founders: <strong>{base}</strong>
                </>,
              )}
            >
              <span className="trait-name">{TRAIT_LABEL[t]}</span>
              <svg viewBox={`0 0 ${W} 22`} className="trait-svg" role="img" aria-label={`${TRAIT_LABEL[t]}: behaviour ${now[t]}, born with ${nature}, founders ${base}`}>
                <line x1={W / 2} x2={W / 2} y1={0} y2={22} stroke="#e7e7e7" />
                <line x1={0} x2={W} y1={21.5} y2={21.5} stroke="#c2c2c2" />
                <path d={`M0 6 H${Math.max(4, (now[t] / 100) * W - 4)} a4 4 0 0 1 4 4 v2 a4 4 0 0 1 -4 4 H0 Z`} fill={BLUE} />
                <line x1={(base / 100) * W} x2={(base / 100) * W} y1={1} y2={21} stroke="#191919" strokeWidth={2} />
                <circle cx={(nature / 100) * W} cy={11} r={5} fill={ORANGE} stroke="#fff" strokeWidth={2} />
              </svg>
              <span className="trait-value">
                {now[t]}
                <small>{diff === 0 ? ' as born' : ` ${diff > 0 ? '+' : '\u2212'}${Math.abs(diff)} nurture`}</small>
              </span>
            </div>
          );
        })}
      </div>
    </figure>
  );
}

type Measure = 'population' | 'food' | 'approval' | 'fear';
const MEASURES: { id: Measure; label: string }[] = [
  { id: 'population', label: 'Population' },
  { id: 'food', label: 'Food stored' },
  { id: 'approval', label: 'Approval' },
  { id: 'fear', label: 'Fear' },
];

/** One measure over the life of the tribe. One axis; switch measure rather than overlay. */
export function HistoryChart({ history }: { history: QuarterSummary[] }) {
  const [measure, setMeasure] = useState<Measure>('population');
  const [hover, setHover] = useState<number | null>(null);
  const W = 560;
  const H = 190;
  const pad = { l: 36, r: 46, t: 12, b: 24 };
  const values = history.map((h) => h[measure]);
  const top = measure === 'approval' || measure === 'fear' ? 100 : Math.max(10, Math.ceil(Math.max(...values) / 10) * 10);
  const n = Math.max(1, history.length - 1);
  const x = (i: number) => pad.l + (i / n) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / top) * (H - pad.t - pad.b);
  const path = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const last = history.length - 1;
  const shown = hover ?? last;
  const label = MEASURES.find((m) => m.id === measure)!.label;
  const yearStep = Math.max(1, Math.ceil(history.length / 4 / 6));

  return (
    <figure className="chart">
      <figcaption>
        <h3>Over time</h3>
      </figcaption>
      <div className="seg" role="group" aria-label="Measure">
        {MEASURES.map((m) => (
          <button key={m.id} type="button" className={m.id === measure ? 'on' : ''} aria-pressed={m.id === measure} onClick={() => setMeasure(m.id)}>
            {m.label}
          </button>
        ))}
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="history-svg"
        role="img"
        aria-label={`${label} over time, now ${values[last]}`}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          setHover(Math.max(0, Math.min(last, Math.round(((px - pad.l) / (W - pad.l - pad.r)) * n))));
        }}
      >
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={pad.l} x2={W - pad.r} y1={y(top * f)} y2={y(top * f)} stroke={f === 0 ? '#c2c2c2' : '#e7e7e7'} />
            <text x={pad.l - 6} y={y(top * f) + 4} textAnchor="end" className="axis">{Math.round(top * f)}</text>
          </g>
        ))}
        {history.map((h, i) =>
          h.quarter % (4 * yearStep) === 0 ? (
            <text key={i} x={x(i)} y={H - 6} textAnchor="middle" className="axis">Yr {h.quarter / 4 + 1}</text>
          ) : null,
        )}
        <path d={path} fill="none" stroke={BLUE} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="#c2c2c2" />}
        <circle cx={x(shown)} cy={y(values[shown])} r={4.5} fill={BLUE} stroke="#fff" strokeWidth={2} />
        <text x={Math.min(W - 4, x(shown) + 8)} y={Math.max(12, y(values[shown]) - 8)} className="point-label" textAnchor={x(shown) > W - 90 ? 'end' : 'start'} dx={x(shown) > W - 90 ? -16 : 0}>
          {values[shown]}
        </text>
      </svg>
      <p className="chart-note">
        {label}: <strong>{values[shown]}</strong> at the start of {when(history[shown].quarter).toLowerCase()}
      </p>
    </figure>
  );
}
