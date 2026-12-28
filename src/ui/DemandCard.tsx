import { POLICIES, POLICY_BY_ID } from '../content/policies';
import { folk, inEra, consent, demandStakes, enactBlocker, person, policyCost, repealBlocker, repealCost, type GameState } from '../sim';
import type { GameApi } from './store';
import { when } from './text';

const signed = (v: number) => `${v > 0 ? '+' : '\u2212'}${Math.abs(v)}`;

/** What a set of changes amounts to, in words: "approval +6 among members". */
function stakesText(x: { approval: number; authority: number; fear?: number; speaker?: number }, speaker: string | null, who: 'members' | 'supporters'): string {
  const parts: string[] = [];
  if (x.approval) parts.push(`approval ${signed(x.approval)} among ${who === 'members' ? 'members' : 'those who want it'}`);
  if (x.authority) parts.push(`authority ${signed(x.authority)}`);
  if (x.fear) parts.push(`fear ${signed(x.fear)} for everyone`);
  if (x.speaker && speaker) parts.push(`${speaker} turns against you (approval ${signed(x.speaker)})`);
  const text = parts.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Something most of the tribe wants, put to the player with a season to do it by. */
export function DemandCard({ state, game, onSelect }: { state: GameState; game: GameApi; onSelect(id: number): void }) {
  const d = state.demand;
  const stakes = demandStakes(state);
  if (!d || !stakes || state.phase === 'ended') return null;
  const def = POLICY_BY_ID[d.policy];
  const speaker = person(state, d.by);
  const c = consent(state, d.policy, d.kind);
  const enacting = d.kind === 'enact';
  const old = enacting && def.group ? POLICIES.find((p) => p.group === def.group && state.policies.includes(p.id)) : undefined;
  const cost = enacting ? policyCost(state, def) : repealCost(state, def);
  const blocker = enacting ? enactBlocker(state, d.policy) : repealBlocker(state, d.policy);
  const left = d.due - state.quarter;
  const ask = !enacting ? <>an end to <strong>{def.name}</strong></> : old ? <><strong>{def.name}</strong> in place of {old.name.toLowerCase()}</> : <><strong>{def.name}</strong></>;
  const label = !enacting ? `Abandon for ${cost} authority` : old ? `Make the change for ${cost} authority` : `Enact for ${cost} authority`;
  return (
    <div className="card demand" aria-label={`The ${folk(state)} asks`}>
      <div className="row-between">
        <h2>The {folk(state)} asks</h2>
        <span className="demand-due">{left <= 1 ? 'This is the last season' : `${left} seasons left`}</span>
      </div>
      <p>
        {speaker ? (
          <>
            <button type="button" className="link" onClick={() => onSelect(speaker.id)}>{speaker.name}</button> speaks for {stakes.who}
          </>
        ) : (
          `The ${folk(state)} speaks`
        )}
        : they want {ask}. <strong>{c.for}</strong> of {c.adults} adult members want it and {c.against} are against.
      </p>
      <p className="small muted">{inEra(state, def.description)}</p>
      <dl className="stakes">
        <div className="stake stake-good">
          <dt>If you do it</dt>
          <dd>{stakesText(stakes.kept, null, 'members')}.</dd>
        </div>
        <div className="stake stake-bad">
          <dt>If you have not by {when(d.due).toLowerCase()}</dt>
          <dd>{stakesText(stakes.ignored, speaker?.name ?? null, 'supporters')}. They will not ask again for some years.</dd>
        </div>
      </dl>
      <button type="button" className="btn btn-primary" disabled={!game.live || state.phase !== 'playing' || !!blocker} onClick={() => game.act({ type: enacting ? 'EnactPolicy' : 'RepealPolicy', id: d.policy })}>
        {label}
      </button>
      {blocker && <p className="blocker">{blocker}</p>}
    </div>
  );
}
