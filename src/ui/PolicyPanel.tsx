import { useState } from 'react';
import { CATEGORIES, POLICIES, POLICY_BY_ID } from '../content/policies';
import { GOVERNANCE } from '../content/governance';
import { AGGRIEVED, CROSSED, clanById, clanConsent, clansAgainst, folk, inEra, DECIDED, baseCost, compliance, consent, feelingAboutChange, members, preference, enactBlocker, policyCost, policyLinks, repealBlocker, repealCost, situations, type GameState, type PolicyDef, type Situation } from '../sim';
import { nodeLabel } from './SocietyWeb';
import type { GameApi } from './store';
import { policyNotes } from './text';

/** What the player is choosing between, for each set of policies where only one can be in force. */
const GROUP_NAME: Record<string, string> = {
  settlement: 'Where the people live',
  sharing: 'How food is shared',
  justice: 'How wrongs are settled',
  outsiders: 'How strangers are met',
  membership: 'How strangers become members',
  land: 'Who holds the land',
  descent: 'How descent is counted',
  marriage: 'Whom people may marry',
  courts: 'Who judges',
  craft_access: 'Who may take up a craft',
  inheritance: 'Who inherits',
  slavery: 'Who can be owned',
};

/** Who wants a change, who does not, and what that does to its price. */
function ConsentBar({ state, def, kind }: { state: GameState; def: PolicyDef; kind: 'enact' | 'repeal' }) {
  const c = consent(state, def.id, kind);
  const usual = kind === 'enact' ? baseCost(state, def) : Math.max(1, Math.round(baseCost(state, def) / 3));
  const cost = kind === 'enact' ? policyCost(state, def) : repealCost(state, def);
  const pct = (v: number) => (c.adults ? (v / c.adults) * 100 : 0);
  // Members with no strong view of their own, who took a side from their appetite for change.
  const swayed = members(state).filter((p) => Math.abs(preference(state, p, def.id, kind)) < DECIDED && Math.abs(feelingAboutChange(state, p, def.id, kind)) > 0.5).length;
  const replaces = kind === 'enact' && !!def.group && state.policies.some((id) => POLICY_BY_ID[id].group === def.group && POLICY_BY_ID[id].approval);
  const crossed = clansAgainst(state, def.id, kind);
  const heads = c.clans ? `The heads of the clans decide it, each as their clan would have them: ${c.clans.for} of ${c.clans.of} clans are for and ${c.clans.against} against${state.clans.some((x) => x.grievance >= AGGRIEVED) ? ' (a clan with a grievance is against whatever is put to it)' : ''}. ` : '';
  const effect = heads + (cost < usual ? `That makes it cheaper: ${cost} authority, not ${usual}.` : cost > usual ? `That makes it dearer: ${cost} authority, not ${usual}.` : `It costs the usual ${cost} authority.`);
  return (
    <div className="consent">
      <div className="consent-bar" role="img" aria-label={`${c.for} of ${c.adults} members for, ${c.against} against, ${c.silenced} against but silent`}>
        <div className="consent-for" style={{ width: `${pct(c.for)}%` }} />
        <div className="consent-rest" />
        <div className="consent-silenced" style={{ width: `${pct(c.silenced)}%` }} />
        <div className="consent-against" style={{ width: `${pct(c.against)}%` }} />
      </div>
      <p className="small">
        <strong>{c.for}</strong> of {c.adults} adult members want this {kind === 'enact' ? 'change' : 'gone'} and <strong>{c.against}</strong> are against.{c.silenced > 0 && ` ${c.silenced} more are against but too afraid to say so.`} {effect}
      </p>
      {crossed.length > 0 && (
        <p className="small clan-warning">
          <strong>Against it as a clan:</strong>{' '}
          {crossed.map((id) => `${clanById(state, id)!.name} (${clanConsent(state, id, def.id, kind).against} of ${clanConsent(state, id, def.id, kind).members} members against)`).join(', ')}. Doing this adds {CROSSED} to {crossed.length === 1 ? 'its' : 'each one’s'} grievance against you.
        </p>
      )}
      <p className="small muted">
        Those who like or dislike what it would bring say so. The {c.adults - c.for - c.against - c.silenced} with no strong view are not counted either way{swayed > 0 ? `; ${swayed} more had none and came down on one side out of curiosity, custom or hunger` : ''}.{replaces && ' It is judged against what it would replace, not on its own.'}
      </p>
    </div>
  );
}

interface DetailProps {
  state: GameState;
  def: PolicyDef;
  game: GameApi;
  sits: Situation[];
  onTrace(id: string): void;
}

function PolicyDetail({ state, def, game, sits, onTrace }: DetailProps) {
  const canAct = game.live && state.phase === 'playing';
  const active = state.policies.includes(def.id);
  const fixed = active && !!def.group && !!def.initial;
  const blocker = active ? repealBlocker(state, def.id) : enactBlocker(state, def.id);
  const cost = active ? repealCost(state, def) : policyCost(state, def);
  const replacing = !active && def.group ? POLICIES.find((p) => p.group === def.group && state.policies.includes(p.id)) : undefined;
  return (
    <div className="policy-body">
      <p>{inEra(state, def.description)}</p>
      <ul className="notes">
        {policyNotes(def).map((n) => inEra(state, n)).map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      <ul className="link-list" aria-label={active ? 'What it pushes on' : 'What it would push on'}>
        {policyLinks(state, def.id).map((l) => (
          <li key={`${l.to}>${l.why}`}>
            <span className={`dir dir-${l.sign > 0 ? 'up' : 'down'}`}>{l.sign > 0 ? 'Raises' : 'Lowers'}</span>
            <span>
              <strong>{nodeLabel(l.to, sits)}.</strong> {inEra(state, l.why)}
            </span>
          </li>
        ))}
      </ul>
      {active && <button type="button" className="link" onClick={() => onTrace(def.id)}>Show it in the picture of society</button>}
      {!fixed && <ConsentBar state={state} def={def} kind={active ? 'repeal' : 'enact'} />}
      {active ? (
        !fixed && (
          <button type="button" className="btn" disabled={!canAct || !!blocker} onClick={() => game.act({ type: 'RepealPolicy', id: def.id })}>
            Abandon for {cost} authority
          </button>
        )
      ) : (
        <button type="button" className="btn btn-primary" disabled={!canAct || !!blocker} onClick={() => game.act({ type: 'EnactPolicy', id: def.id })}>
          {replacing ? `Change from ${replacing.name.toLowerCase()} for ${cost} authority` : `Enact for ${cost} authority`}
        </button>
      )}
      {blocker && !fixed && <p className="blocker">{blocker}</p>}
      {fixed && <p className="muted small">This is how things stand unless you choose otherwise. Pick another option to change it.</p>}
    </div>
  );
}

export function PolicyPanel({ state, game, onTrace }: { state: GameState; game: GameApi; onTrace(id: string): void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [category, setCategory] = useState<string>('Subsistence');
  const sits = situations(state);
  const obey = Math.round(compliance(state) * 100);
  const discounts = state.governance ? GOVERNANCE[state.governance].discounts : {};
  const detail = { state, game, sits, onTrace };
  const asked = (id: string) => state.demand?.policy === id;

  // Policies that exclude each other are one choice with several options.
  const rows: { key: string; options: PolicyDef[] }[] = [];
  // What only a village decides is not shown to a tribe.
  for (const def of POLICIES.filter((p) => p.category === category && (!p.requires?.era || p.requires.era === state.era))) {
    const row = def.group ? rows.find((r) => r.key === def.group) : undefined;
    if (row) row.options.push(def);
    else rows.push({ key: def.group ?? def.id, options: [def] });
  }

  return (
    <section className="card policies" aria-label="Policies">
      <h2>Policies</h2>
      <p className="muted small">
        {state.governance === 'council' ? 'Under the council a change costs less authority the more clans want it, and more the more are against.' : `A change costs less authority the more members of the ${folk(state)} want it, and more the more are against.`} Newcomers and slaves are not asked. About {obey}% of adults currently follow the {folk(state)}'s laws, whatever they think of them.
      </p>
      <div className="cats" role="tablist" aria-label="Policy categories">
        {CATEGORIES.filter((c) => POLICIES.some((p) => p.category === c && (!p.requires?.era || p.requires.era === state.era))).map((c) => {
          const active = POLICIES.filter((p) => p.category === c && state.policies.includes(p.id)).length;
          return (
            <button key={c} type="button" role="tab" aria-selected={c === category} className={c === category ? 'on' : ''} onClick={() => setCategory(c)}>
              {c}
              {active > 0 && <span className="count">{active}</span>}
              {state.demand && POLICY_BY_ID[state.demand.policy].category === c && <span className="asked-dot" aria-label={state.demand.clan != null ? 'A clan asks for something here' : `The ${folk(state)} asks for something here`} />}
            </button>
          );
        })}
      </div>
      {discounts[category] && <p className="muted small">Your form of governance makes these cheaper.</p>}
      <ul className="policy-list">
        {rows.map(({ key, options }) => {
          if (options.length > 1) {
            const shown = options.find((o) => o.id === open);
            return (
              <li key={key} className="policy policy-choice" data-group={key}>
                <div className="choice-line">
                  <span className="policy-name">{GROUP_NAME[key] ?? key}</span>
                  <div className="options" role="group" aria-label={GROUP_NAME[key] ?? key}>
                    {options.map((o) => {
                      const active = state.policies.includes(o.id);
                      return (
                        <button
                          key={o.id}
                          type="button"
                          data-policy={o.id}
                          className={`option${active ? ' option-on' : ''}${o.id === open ? ' option-open' : ''}`}
                          aria-expanded={o.id === open}
                          onClick={() => setOpen(o.id === open ? null : o.id)}
                        >
                          <span className="option-name">{o.name}{asked(o.id) && <span className="asked-tag">The {folk(state)} asks</span>}</span>
                          <span className="option-state">{active ? 'In force' : `${policyCost(state, o)} authority${o.materialCost ? `, ${o.materialCost} materials` : ''}`}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                {shown && <PolicyDetail def={shown} {...detail} />}
              </li>
            );
          }
          const def = options[0];
          const active = state.policies.includes(def.id);
          const expanded = open === def.id;
          return (
            <li key={key} className={`policy${active ? ' policy-on' : ''}`} data-policy={def.id}>
              <button type="button" className="policy-head" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : def.id)}>
                <span className="policy-name">{def.name}{asked(def.id) && <span className="asked-tag">The {folk(state)} asks</span>}</span>
                <span className="policy-state">{active ? 'In force' : `${policyCost(state, def)} authority${def.materialCost ? `, ${def.materialCost} materials` : ''}`}</span>
              </button>
              {expanded && <PolicyDetail def={def} {...detail} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
