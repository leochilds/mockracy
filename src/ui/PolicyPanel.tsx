import { useState } from 'react';
import { CATEGORIES, POLICIES } from '../content/policies';
import { GOVERNANCE } from '../content/governance';
import { compliance, enactBlocker, policyCost, policyLinks, repealBlocker, repealCost, situations, type GameState } from '../sim';
import { nodeLabel } from './SocietyWeb';
import type { GameApi } from './store';
import { policyNotes } from './text';

export function PolicyPanel({ state, game, onTrace }: { state: GameState; game: GameApi; onTrace(id: string): void }) {
  const sits = situations(state);
  const [open, setOpen] = useState<string | null>(null);
  const [category, setCategory] = useState<string>('Subsistence');
  const canAct = game.live && state.phase === 'playing';
  const obey = Math.round(compliance(state) * 100);
  const discounts = state.governance ? GOVERNANCE[state.governance].discounts : {};

  return (
    <section className="card policies" aria-label="Policies">
      <h2>Policies</h2>
      <p className="muted small">Enacting a policy spends authority. About {obey}% of adults currently follow the tribe's laws.</p>
      <div className="cats" role="tablist" aria-label="Policy categories">
        {CATEGORIES.map((c) => {
          const active = POLICIES.filter((p) => p.category === c && state.policies.includes(p.id)).length;
          return (
            <button key={c} type="button" role="tab" aria-selected={c === category} className={c === category ? 'on' : ''} onClick={() => setCategory(c)}>
              {c}
              {active > 0 && <span className="count">{active}</span>}
            </button>
          );
        })}
      </div>
      {discounts[category] && <p className="muted small">Your form of governance makes these cheaper.</p>}
      <ul className="policy-list">
        {POLICIES.filter((p) => p.category === category).map((def) => {
          const active = state.policies.includes(def.id);
          const blocker = active ? repealBlocker(state, def.id) : enactBlocker(state, def.id);
          const cost = active ? repealCost(state, def) : policyCost(state, def);
          const expanded = open === def.id;
          return (
            <li key={def.id} className={`policy${active ? ' policy-on' : ''}`} data-policy={def.id}>
              <button type="button" className="policy-head" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : def.id)}>
                <span className="policy-name">{def.name}</span>
                <span className="policy-state">{active ? 'In force' : `${policyCost(state, def)} authority${def.materialCost ? `, ${def.materialCost} materials` : ''}`}</span>
              </button>
              {expanded && (
                <div className="policy-body">
                  <p>{def.description}</p>
                  <ul className="notes">
                    {policyNotes(def).map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                  <ul className="link-list" aria-label={active ? 'What it pushes on' : 'What it would push on'}>
                    {policyLinks(state, def.id).map((l) => (
                      <li key={`${l.to}>${l.why}`}>
                        <span className={`dir dir-${l.sign > 0 ? 'up' : 'down'}`}>{l.sign > 0 ? 'Raises' : 'Lowers'}</span>
                        <span>
                          <strong>{nodeLabel(l.to, sits)}.</strong> {l.why}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {active && <button type="button" className="link" onClick={() => onTrace(def.id)}>Show it in the picture of society</button>}
                  {active ? (
                    !(def.group && def.initial) && (
                      <button type="button" className="btn" disabled={!canAct || !!blocker} onClick={() => game.act({ type: 'RepealPolicy', id: def.id })}>
                        Abandon for {cost} authority
                      </button>
                    )
                  ) : (
                    <button type="button" className="btn btn-primary" disabled={!canAct || !!blocker} onClick={() => game.act({ type: 'EnactPolicy', id: def.id })}>
                      Enact for {cost} authority
                    </button>
                  )}
                  {blocker && !(active && def.group && def.initial) && <p className="blocker">{blocker}</p>}
                  {active && def.group && def.initial && <p className="muted small">This is the tribe's default. Enact an alternative to replace it.</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
