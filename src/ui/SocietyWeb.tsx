import { useMemo, useState } from 'react';
import { COMBINATION_BY_ID } from '../content/combinations';
import { POLICY_BY_ID } from '../content/policies';
import { folk, inEra, TRAITS, adults, avg, avgApproval, avgFear, combinationLinks, expressed, policyFeelings, situations, societyLinks, visibleCombinations, type CombinationReading, type GameState, type Situation, type SocietyLink, type TraitName } from '../sim';
import { LENS_HUE, type Lens } from './colours';
import { TRAIT_HELP, TRAIT_LABEL } from './text';

const RAISES = '#257de0';
const LOWERS = '#f47230';
const W = 800;
const NODE_W = 196;
const COL_X = [0, 282, 564];
const ARC_ROOM = 40;

interface Node {
  id: string;
  label: string;
  /** 0-100, shown as a bar. Policies have none. */
  value?: number;
  hue?: string;
  note?: string;
  /** A strength or danger: its second line, and how it is drawn. */
  tag?: string;
  tone?: 'good' | 'bad';
  near?: boolean;
  x: number;
  y: number;
  h: number;
}

export function nodeLabel(id: string, sits: Situation[]): string {
  const [kind, key] = id.split(':');
  if (kind === 'policy') return POLICY_BY_ID[key]?.name ?? key;
  if (kind === 'trait') return TRAIT_LABEL[key as TraitName];
  if (kind === 'feeling') return key === 'approval' ? 'Approval' : 'Fear';
  if (kind === 'combination') return COMBINATION_BY_ID[key]?.name ?? key;
  return sits.find((s) => s.id === key)?.name ?? key;
}

function column(ids: Omit<Node, 'x' | 'y' | 'h'>[], x: number, height: number, h: number): Node[] {
  const gap = ids.length > 1 ? (height - ids.length * h) / (ids.length - 1) : 0;
  const top = ids.length > 1 ? 0 : (height - h) / 2;
  return ids.map((n, i) => ({ ...n, x, y: top + i * (h + Math.min(gap, 18)) + (gap > 18 ? ((gap - 18) * (ids.length - 1)) / 2 : 0), h }));
}

interface Props {
  state: GameState;
  selected: string | null;
  onSelect(id: string | null): void;
}

/** The words that go with a strength or danger's colour, so colour is never the only signal. */
export const combinationTag = (c: CombinationReading) =>
  c.def.tone === 'good' ? (c.holds ? '\u25B2 Strength' : '\u25B2 Strength within reach') : c.holds ? '\u25BC Danger' : '\u25BC Danger close';

/** Every link to draw: the society's own, and those of strengths and dangers that are close but do not hold yet. */
export function pictureLinks(state: GameState): SocietyLink[] {
  return [...societyLinks(state), ...visibleCombinations(state).filter((c) => c.near).flatMap((c) => combinationLinks(c.def))];
}

/**
 * The society at a glance. Policy mostly reaches situations through people, so the picture reads
 * left to right: the ways of the tribe, what its people are like, and the situations it is in.
 */
export function SocietyWeb({ state, selected, onSelect }: Props) {
  const [hover, setHover] = useState<string | null>(null);
  const sits = useMemo(() => situations(state), [state]);
  const links = useMemo(() => pictureLinks(state), [state]);

  const { nodes, height } = useMemo(() => {
    const grown = adults(state);
    const policies = state.policies.map((id) => ({ id: `policy:${id}`, label: POLICY_BY_ID[id].name }));
    const people = [
      ...TRAITS.map((t) => ({ id: `trait:${t}`, label: TRAIT_LABEL[t], value: avg(grown.map((p) => expressed(p, t))), hue: LENS_HUE[t] })),
      { id: 'feeling:approval', label: 'Approval', value: avgApproval(state), hue: LENS_HUE.approval },
      { id: 'feeling:fear', label: 'Fear', value: avgFear(state), hue: LENS_HUE.fear },
    ];
    const situationNodes = sits.map((s) => ({ id: `situation:${s.id}`, label: s.name, value: s.level, note: s.people.length ? `${s.people.length}` : undefined }));
    // Strengths and dangers head the situations: they are situations too, of a special kind.
    const special = visibleCombinations(state).map((c) => ({ id: `combination:${c.def.id}`, label: c.def.name, tag: combinationTag(c), tone: c.def.tone, near: c.near }));
    const third = [...special, ...situationNodes];
    const height = Math.max(policies.length * 30 - 4, 9 * 46 - 8, third.length * 42 - 4);
    const all = [...column(policies, COL_X[0], height, 26), ...column(people, COL_X[1], height, 38), ...column(third, COL_X[2], height, 38)];
    return { nodes: new Map(all.map((n) => [n.id, n])), height };
  }, [state, sits]);

  const active = hover ?? selected;
  const touching = (l: SocietyLink) => l.from === active || l.to === active;
  const lit = new Set<string>(active ? [active] : []);
  if (active) for (const l of links) if (touching(l)) lit.add(l.from).add(l.to);

  const path = (l: SocietyLink): string | null => {
    const a = nodes.get(l.from);
    const b = nodes.get(l.to);
    if (!a || !b) return null;
    const ay = a.y + a.h / 2;
    const by = b.y + b.h / 2;
    if (a.x === b.x) {
      // Situations feeding each other: an arc down the outside edge.
      const x = a.x + NODE_W;
      const out = Math.min(ARC_ROOM - 4, 12 + Math.abs(by - ay) / 12);
      return `M${x} ${ay} C${x + out} ${ay} ${x + out} ${by} ${x} ${by}`;
    }
    // A strength or danger pushing back on what people are like runs right to left.
    const x1 = a.x < b.x ? a.x + NODE_W : a.x;
    const x2 = a.x < b.x ? b.x : b.x + NODE_W;
    const mid = (x1 + x2) / 2;
    return `M${x1} ${ay} C${mid} ${ay} ${mid} ${by} ${x2} ${by}`;
  };

  const sorted = [...links].sort((a, b) => Number(touching(a)) - Number(touching(b)));
  return (
    <div className="web">
      <div className="chart-legend">
        <span><span className="key key-line" style={{ borderColor: RAISES, borderTopStyle: 'solid' }} /> Raises</span>
        <span><span className="key key-line" style={{ borderColor: LOWERS }} /> Lowers</span>
        <span><span className="key key-box web-key-good" /> Strength</span>
        <span><span className="key key-box web-key-bad" /> Danger</span>
        <span className="muted">Strengths and dangers exist only while everything that makes them holds; a dashed outline means one is close. Thicker lines are stronger. Point at anything to trace its links; select it to see who is involved.</span>
      </div>
      <div className="web-scroll">
        <svg viewBox={`-2 -26 ${W + ARC_ROOM} ${height + 30}`} role="group" aria-label="How policies, people and situations are linked">
          {[`The ways of the ${folk(state)}`, 'What its people are like', 'The situations it is in'].map((title, i) => (
            <text key={title} x={COL_X[i]} y={-10} className="web-title">{title}</text>
          ))}
          <g fill="none">
            {sorted.map((l) => {
              const d = path(l);
              if (!d) return null;
              const on = active ? touching(l) : false;
              return (
                <path
                  key={`${l.from}>${l.to}>${l.why}`}
                  d={d}
                  stroke={l.sign > 0 ? RAISES : LOWERS}
                  strokeWidth={0.75 + l.weight * 0.9}
                  strokeDasharray={l.sign > 0 ? undefined : '6 4'}
                  strokeLinecap="round"
                  opacity={active ? (on ? 1 : 0.06) : 0.32}
                />
              );
            })}
          </g>
          {[...nodes.values()].map((n) => {
            const kind = n.id.split(':')[0];
            const dim = active != null && !lit.has(n.id);
            return (
              <g
                key={n.id}
                className={`web-node web-${kind}${n.tone ? ` web-${n.tone}` : ''}${n.near ? ' web-near' : ''}${n.id === selected ? ' web-selected' : ''}`}
                transform={`translate(${n.x} ${n.y})`}
                opacity={dim ? 0.3 : 1}
                tabIndex={0}
                role="button"
                aria-pressed={n.id === selected}
                aria-label={`${n.label}${n.value != null ? `, ${Math.round(n.value)} of 100` : ''}${n.tag ? `, ${n.tag.slice(2)}` : ''}`}
                onMouseEnter={() => setHover(n.id)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(n.id)}
                onBlur={() => setHover(null)}
                onClick={() => onSelect(n.id === selected ? null : n.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(n.id === selected ? null : n.id);
                  }
                }}
              >
                <rect width={NODE_W} height={n.h} rx={kind === 'policy' ? 13 : 8} />
                {n.hue && <circle cx={13} cy={13} r={5} fill={n.hue} />}
                <text x={n.hue ? 24 : 12} y={kind === 'policy' ? 17.5 : 17} className="web-label">{n.label}</text>
                {n.tag && <text x={12} y={31} className="web-tag">{n.tag}</text>}
                {n.value != null && (
                  <>
                    <text x={NODE_W - 10} y={17} textAnchor="end" className="web-value">{Math.round(n.value)}</text>
                    <rect className="web-track" x={12} y={25} width={NODE_W - 24} height={5} rx={2.5} />
                    {n.value >= 1 && <rect className="web-bar" x={12} y={25} width={Math.max(5, ((NODE_W - 24) * n.value) / 100)} height={5} rx={2.5} />}
                  </>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

const how = (l: SocietyLink) => (l.sign > 0 ? 'raises' : 'lowers');

function LinkList({ title, links, side, sits, onSelect }: { title: string; links: SocietyLink[]; side: 'from' | 'to'; sits: Situation[]; onSelect(id: string): void }) {
  if (!links.length) return null;
  return (
    <div>
      <h4>{title}</h4>
      <ul className="link-list">
        {links.map((l) => (
          <li key={`${l.from}>${l.to}>${l.why}`}>
            <span className={`dir dir-${l.sign > 0 ? 'up' : 'down'}`}>{l.sign > 0 ? 'Raises' : 'Lowers'}</span>
            <span>
              <button type="button" className="link" onClick={() => onSelect(l[side])}>{nodeLabel(l[side], sits)}</button>
              {'. '}
              {l.why}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What the selected part of the picture is, what pushes on it, and what it pushes on. */
export function SocietyDetail({ state, selected, onSelect }: { state: GameState; selected: string; onSelect(id: string | null): void }) {
  const sits = situations(state);
  const links = pictureLinks(state).map((l) => ({ ...l, why: inEra(state, l.why) }));
  const [kind, key] = selected.split(':');
  const special = kind === 'combination' ? visibleCombinations(state).find((c) => c.def.id === key) : undefined;
  const incoming = links.filter((l) => l.to === selected);
  const outgoing = links.filter((l) => l.from === selected);
  let text = '';
  let showing = '';
  if (kind === 'situation') {
    const s = sits.find((x) => x.id === key);
    text = s?.text ?? '';
    showing = s?.people.length ? 'The people involved are picked out among the people below.' : '';
  } else if (kind === 'trait') {
    text = TRAIT_HELP[key as TraitName];
    showing = 'The people below are shaded by it.';
  } else if (kind === 'feeling') {
    text = key === 'approval' ? 'What adults think of your government. It is not the same as how they behave.' : 'How afraid adults are of your government. Frightened people obey, and do not challenge openly.';
    showing = 'The people below are shaded by it.';
  } else if (kind === 'combination') {
    text = special ? `${special.def.text} ${special.holds ? special.def.does : `If it comes about: ${special.def.does}`}` : '';
  } else {
    const f = policyFeelings(state, key);
    text = `${POLICY_BY_ID[key]?.description ?? ''} ${f.like} adults like it and ${f.dislike} dislike it.`;
    showing = 'The people below are shaded by how each person feels about it.';
  }
  return (
    <div className="web-detail" aria-live="polite" data-era={state.era}>
      <div className="row-between">
        <h3>
          {nodeLabel(selected, sits)}
          {special && <span className={`tone-tag tone-${special.def.tone}`}>{combinationTag(special).slice(2)}</span>}
        </h3>
        <button type="button" className="btn btn-quiet" onClick={() => onSelect(null)}>Close</button>
      </div>
      <p>
        {inEra(state, text)} <span className="muted">{showing}</span>
      </p>
      {special && (
        <div>
          <h4>{special.holds ? 'It lasts while all of this is true' : 'It comes about when all of this is true'}</h4>
          <ul className="parts">
            {special.parts.map((p) => (
              <li key={p.part.node} className={p.met ? 'part-met' : 'part-unmet'}>
                <span aria-hidden="true">{p.met ? '\u2713' : '\u2022'}</span> {p.text}.{p.met ? '' : ' Not yet.'}
              </li>
            ))}
          </ul>
          {special.holds && <p className="muted small">Once formed, it survives a slip of up to 5 points.</p>}
        </div>
      )}
      <div className="web-detail-cols">
        <LinkList title={special ? 'What it is made of' : 'What pushes on it'} links={incoming} side="from" sits={sits} onSelect={onSelect} />
        <LinkList title="What it pushes on" links={outgoing} side="to" sits={sits} onSelect={onSelect} />
      </div>
      {kind === 'situation' && incoming.length > 0 && <p className="muted small">"{how(incoming[0]) === 'raises' ? 'Raises' : 'Lowers'}" describes the direction of the push, not how hard it is pushing right now: that depends on the people.</p>}
    </div>
  );
}

/** What the tribe field should show for a selected part of the picture. */
export function lensFor(selected: string | null): Lens | null {
  if (!selected) return null;
  const [kind, key] = selected.split(':');
  if (kind === 'trait') return key as Lens;
  if (kind === 'feeling') return key as Lens;
  if (selected === 'situation:hunger') return 'hunger';
  return null;
}
