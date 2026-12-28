import { useEffect, useRef } from 'react';
import { IMPACT_KEYS, gauge, type Fact, type GameState, type Impact, type ImpactKey } from '../sim';
import type { Turn } from './store';
import { when } from './text';

const MARK: Record<string, string> = { good: '\u25B2', bad: '\u25BC', neutral: '\u2022' };
const HIDDEN = new Set(['came_of_age', 'event_choice', 'event']);

export const IMPACT_LABEL: Record<ImpactKey, string> = {
  people: 'People',
  food: 'Food',
  materials: 'Materials',
  herd: 'Herd',
  authority: 'Authority',
  approval: 'Approval',
  fear: 'Fear',
};

const GROUPS: { title: string; types: string[] }[] = [
  { title: 'Events', types: ['event_result', 'event_averted'] },
  { title: 'Strengths and dangers', types: ['combination_formed', 'combination_broken'] },
  { title: 'What the people ask', types: ['demand_raised', 'demand_kept', 'demand_ignored', 'demand_lapsed'] },
  { title: 'Clans', types: ['clans_founded', 'clan_founded', 'feud_began', 'feud_ended', 'clan_aggrieved', 'clan_settled', 'clan_head', 'clan_joined', 'clan_gone', 'blood_price'] },
  { title: 'Power', types: ['era_begins', 'governance_chosen', 'ending', 'warning', 'succession', 'vote'] },
  { title: 'Food and work', types: ['food', 'shared', 'slave_labour', 'hunger', 'feast', 'trade', 'raid_out', 'injury'] },
  { title: 'Neighbours', types: ['stance'] },
  { title: 'Wealth', types: ['traders', 'largesse', 'levy', 'gifts', 'inherited'] },
  { title: 'Law and order', types: ['violence', 'theft', 'defiance', 'punished', 'exiled'] },
  { title: 'Who belongs', types: ['captured', 'taken', 'enslaved', 'escaped', 'freed', 'admitted', 'trial_failed'] },
  { title: 'Families', types: ['birth', 'death', 'paired', 'joined', 'left'] },
];

const signed = (v: number) => `${v > 0 ? '+' : '\u2212'}${Math.abs(v)}`;

export function ImpactChips({ impact }: { impact?: Impact }) {
  if (!impact) return null;
  return (
    <span className="chips">
      {IMPACT_KEYS.filter((k) => impact[k]).map((k) => (
        <span className="chip" key={k}>
          {IMPACT_LABEL[k]} <strong>{signed(impact[k]!)}</strong>
        </span>
      ))}
    </span>
  );
}

export function FactList({ facts, onSelect }: { facts: Fact[]; onSelect(id: number): void }) {
  return (
    <ul className="report">
      {facts.map((f, i) => (
        <li key={i} className={`fact fact-${f.tone ?? 'neutral'}`}>
          <span className="fact-mark" aria-label={f.tone === 'good' ? 'Good news' : f.tone === 'bad' ? 'Bad news' : 'News'}>{MARK[f.tone ?? 'neutral']}</span>
          <span>
            {f.text}
            {f.who?.length === 1 && (
              <>
                {' '}
                <button type="button" className="link" onClick={() => onSelect(f.who![0])}>Who?</button>
              </>
            )}
          </span>
          <ImpactChips impact={f.impact} />
        </li>
      ))}
    </ul>
  );
}

interface Props {
  state: GameState;
  turn: Turn;
  onClose(): void;
  onSelect(id: number): void;
}

/** The season just ended, in full: what changed overall, then each thing that happened and what it did. */
export function ReportModal({ state, turn, onClose, onSelect }: Props) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const now = gauge(state);
  const shown = turn.facts.filter((f) => !HIDDEN.has(f.type));
  const grouped = GROUPS.map((g) => ({ ...g, facts: shown.filter((f) => g.types.includes(f.type)) }));
  const known = new Set(GROUPS.flatMap((g) => g.types));
  const other = shown.filter((f) => !known.has(f.type));
  if (other.length) grouped.push({ title: 'Other', types: [], facts: other });

  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card modal modal-report" role="dialog" aria-modal="true" aria-labelledby="report-title">
        <div className="row-between">
          <h2 id="report-title">What happened in {when(Math.max(0, state.quarter - 1)).toLowerCase()}</h2>
          <button type="button" className="btn btn-primary" ref={close} onClick={onClose}>Carry on</button>
        </div>
        <table className="totals">
          <caption>Over the whole season</caption>
          <thead>
            <tr>
              {IMPACT_KEYS.map((k) => (
                <th key={k} scope="col">{IMPACT_LABEL[k]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              {IMPACT_KEYS.map((k) => {
                const d = k === 'authority' ? Math.round((now[k] - turn.before[k]) * 10) / 10 : Math.round(now[k]) - Math.round(turn.before[k]);
                return (
                  <td key={k}>
                    <span className="totals-now">{k === 'authority' ? now[k] : Math.round(now[k])}</span>
                    <span className="totals-change">{d === 0 ? 'no change' : signed(d)}</span>
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
        <div className="report-groups">
          {grouped
            .filter((g) => g.facts.length)
            .map((g) => (
              <section key={g.title}>
                <h3>{g.title}</h3>
                <FactList facts={g.facts} onSelect={(id) => (onSelect(id), onClose())} />
              </section>
            ))}
          {!shown.length && <p className="muted">A quiet season. Nothing of note happened.</p>}
        </div>
      </div>
    </div>
  );
}
