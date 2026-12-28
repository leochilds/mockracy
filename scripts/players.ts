// Player models: how someone might plausibly play each form of governance. They read the same
// picture of society the interface shows, favour the policies their form makes natural, and are
// not optimal. Used to find the typical game, not the best one.
import { EVENT_BY_ID, defenceStrength, support } from '../src/content/events';
import { GOVERNANCE } from '../src/content/governance';
import { POLICIES, POLICY_BY_ID } from '../src/content/policies';
import { stanceBlocker, avgApproval, clansAgainst, enactBlocker, repealBlocker, newGame, person, strength, policyLinks, situations, step, welcome, type Action, type Fact, type GameState, type GovernanceId } from '../src/sim';

/** A small generator for the player's own whims, separate from the game's. */
function whim(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Style {
  /** How drawn this player is to each category of policy. */
  affinity: Record<string, number>;
  /** Policies this player would not consider. */
  never: string[];
  /** Policies this player reaches for early. */
  favourites: string[];
  /** Preferred answers to events, in order. */
  events: Record<string, number[]>;
}

export type TribeForm = 'elder' | 'leader' | 'strongest';
export const STYLES: Record<TribeForm, Style> = {
  // Tradition: custom, belief and upbringing first; cautious with outsiders and with force.
  elder: {
    affinity: { Subsistence: 2, Settlement: 1.5, 'Sharing and property': 1, Law: 1, 'Family and upbringing': 2, 'Belief and custom': 3, Outsiders: 0.7, Belonging: 1.5, Governance: 2, Crafts: 1.5 },
    never: ['raiding', 'tribute', 'blood_feud', 'warrior_training', 'exile', 'captive_slaves', 'bondage_wide', 'free_birth', 'earned_freedom', 'slaves_eat_last'],
    favourites: ['storytelling', 'ancestor_veneration', 'elders_teach', 'rites_of_passage'],
    events: { challenger: [2, 1, 0], family_feud: [2, 1, 0], strangers_ask: [1, 0], predator_stalks: [1, 0], wolves_at_herd: [1, 0], great_herd: [1], drought: [1, 0] },
  },
  // Consent: does what people want, shares, welcomes strangers.
  leader: {
    affinity: { Subsistence: 2, Settlement: 1.5, 'Sharing and property': 2.5, Law: 1, 'Family and upbringing': 1, 'Belief and custom': 1.5, Outsiders: 2, Belonging: 0.6, Governance: 2, Crafts: 2 },
    never: ['raiding', 'tribute', 'blood_feud', 'exile', 'closed', 'members_by_birth', 'captive_slaves', 'bondage_wide', 'free_birth', 'earned_freedom', 'slaves_eat_last'],
    favourites: ['storytelling', 'hunters_share', 'welcome', 'feasts'],
    events: { challenger: [2, 0, 1], family_feud: [2, 1, 0], strangers_ask: [0], predator_stalks: [1, 0], wolves_at_herd: [1, 0], great_herd: [0], drought: [1, 0] },
  },
  // Force: guards, judgement, tribute and warriors first; takes what it wants.
  strongest: {
    affinity: { Subsistence: 2, Settlement: 1.5, 'Sharing and property': 1.5, Law: 3, 'Family and upbringing': 1.5, 'Belief and custom': 0.7, Outsiders: 1.5, Belonging: 2, Governance: 0.5, Crafts: 1 },
    never: ['restitution', 'communal_pot', 'assembly', 'welcome', 'trade', 'joiners_are_members'],
    favourites: ['guards', 'chiefs_judgement', 'tribute', 'warrior_training', 'raiding', 'captive_slaves', 'right_of_challenge'],
    events: { challenger: [0, 1], family_feud: [0, 1], strangers_ask: [2, 1], slave_revolt: [0], predator_stalks: [0], wolves_at_herd: [0], great_herd: [0], rival_raid: [0], drought: [0] },
  },
};

const SETTLEMENT_ORDER = ['roaming', 'seasonal_camps', 'permanent_settlement'];

/** Would this player consider enacting this now, leaving authority aside? */
function considers(s: GameState, style: Style, id: string): boolean {
  const def = POLICY_BY_ID[id];
  if (s.policies.includes(id) || style.never.includes(id) || def.initial) return false;
  if (def.group === 'settlement') {
    const now = SETTLEMENT_ORDER.findIndex((x) => s.policies.includes(x));
    if (SETTLEMENT_ORDER.indexOf(id) <= now) return false;
  } else if (def.group) {
    // A choice once made is kept, unless the picture shows it feeding something that has got out of hand and this would not.
    const kept = POLICIES.find((p) => p.group === def.group && !p.initial && s.policies.includes(p.id));
    if (kept && !(feeds(s, kept.id) && !feeds(s, id))) return false;
  }
  const blocker = enactBlocker(s, id);
  return !blocker || (blocker.startsWith('Needs') && blocker.includes('authority'));
}

/** Does the picture of society show this policy feeding a situation that is nearly as bad as it gets? */
function feeds(s: GameState, id: string): boolean {
  const levels = new Map(situations(s).map((x) => [`situation:${x.id}`, x.level]));
  return policyLinks(s, id).some((l) => l.sign > 0 && (levels.get(l.to) ?? 0) >= 85);
}

/** How much this player wants a policy: their leanings, plus what the picture of society is telling them. */
function want(s: GameState, style: Style, id: string): number {
  const def = POLICY_BY_ID[id];
  const levels = new Map(situations(s).map((x) => [`situation:${x.id}`, x.level]));
  let need = 0;
  for (const l of policyLinks(s, id)) {
    const level = levels.get(l.to);
    if (level == null) continue;
    need += l.sign < 0 ? level / 30 : -level / 45;
  }
  // Anyone can see that the tribe grows faster when strangers may join it.
  if (def.effects?.immigration != null) need += (def.effects.immigration - 1) * 0.5;
  const favourite = style.favourites.includes(id) ? 2.5 : 1;
  // The panel warns when a whole clan is against a change. Most players heed it most of the time; the forceful less so.
  const crossed = s.clans.length && clansAgainst(s, id, 'enact').length ? (style === STYLES.strongest ? 0.5 : 0.15) : 1;
  return Math.max(0.05, (style.affinity[def.category] ?? 1) * favourite * (1 + need)) * crossed;
}

export interface Played {
  state: GameState;
  actions: Action[];
  /** Every fact of the game, with the quarter it happened in. */
  log: { quarter: number; fact: Fact }[];
}

/**
 * Play one game as this form's typical player. `mind` seeds the player's own choices. When the tribe becomes a
 * village the player takes `village` if given; otherwise usually the form most welcome, sometimes one of the others.
 */
export function playAs(seed: number, form: TribeForm, mind: number, maxQuarters: number, on = false, style: Style = STYLES[form], village?: GovernanceId): Played {
  const roll = whim(mind * 7919 + seed);
  let s = newGame(seed);
  const actions: Action[] = [];
  const log: Played['log'] = [];
  const act = (a: Action) => {
    actions.push(a);
    s = step(s, a);
    for (const fact of s.facts) log.push({ quarter: s.quarter, fact });
  };
  act({ type: 'ChooseGovernance', form });
  let target: string | null = null;
  const dropped = new Set<string>();
  while (s.phase !== 'ended' && s.quarter < maxQuarters && (on || s.era === 'tribe')) {
    if (s.phase === 'chooseGovernance') {
      const ranked = welcome(s).map((w) => w.form);
      const r = roll();
      act({ type: 'ChooseGovernance', form: village ?? (r < 0.7 ? ranked[0] : r < 0.85 ? ranked[1] : ranked[2]) });
      continue;
    }
    if (s.phase === 'event') {
      const e = s.pendingEvent!;
      const choices = EVENT_BY_ID[e.id].choices!;
      let order = style.events[e.id] ?? [0];
      // The numbers are on the screen: nobody fights a battle they can see is hopeless. The strongest needs less persuading to fight.
      // Disputes between clans: most players split the difference most of the time, and otherwise pick a side.
      if (e.id === 'clan_dispute') {
        const r = roll();
        order = form === 'strongest' ? (r < 0.7 ? [0] : [3]) : r < 0.5 ? [2, 0] : r < 0.75 ? [0] : r < 0.9 ? [1] : [3];
      }
      // A clan out of patience: the peaceable make amends where they can, the strong let them go or face them.
      if (e.id === 'clan_leaves') order = form === 'strongest' ? [1] : [0, 2, 1];
      // The share standing with the leader is on the screen: even the strong do not face a clan's challenger when most would not back them.
      if (e.id === 'clan_challenger') order = form === 'strongest' && (GOVERNANCE[s.governance!].byStrength ? avgApproval(s) >= 50 : support(s) >= 0.88) ? [0] : form === 'strongest' ? [1, 2, 0] : [1, 0];
      // Neighbours: the forceful refuse tribute and decline nothing that binds a neighbour; the rest pay and take people in.
      if (e.id === 'tribute_demand') order = form === 'strongest' ? [1] : defenceStrength(s) >= s.people.length * 0.3 && roll() < 0.4 ? [1] : [0];
      if (e.id === 'marriage_alliance') order = roll() < 0.5 ? [0] : [1];
      if (e.id === 'refugees') order = form === 'elder' ? [1, 0] : [0];
      if (e.id === 'neighbour_help') order = form === 'strongest' ? [0] : [1, 0];
      // In a village the fight is not to the death but for the crowd, and the share standing with the leader is on the screen: the strong face a challenger only when most do.
      if (e.id === 'challenger' && form === 'strongest' && !GOVERNANCE[s.governance!].byStrength) order = support(s) >= 0.8 ? [0, 1] : [1, 0];
      // Both strengths are on the screen: a leader well behind stands down unhurt, and otherwise meets the challenge.
      if (e.id === 'ring') order = strength(person(s, e.data.who)!) - strength(person(s, s.leaderId)!) > 20 ? [1] : [0];
      if (e.id === 'clan_feud') order = form === 'elder' ? [1, 0, 2] : form === 'leader' ? [3, 1, 0, 2] : [0, 2];
      if (e.id === 'rival_raid') order = defenceStrength(s) >= e.data.strength * (form === 'strongest' ? 0.85 : 1.2) ? [0] : [2, 1, 0];
      act({ type: 'ResolveEvent', choice: order.find((i) => choices[i] && !choices[i].blocked?.(s)) ?? choices.findIndex((c) => !c.blocked?.(s)) });
      continue;
    }
    // Most players give the tribe what it asks for when they can pay, unless it goes against the grain of how they rule.
    const d = s.demand;
    if (d && !style.never.includes(d.policy) && !(d.kind === 'repeal' && style.favourites.includes(d.policy)) && roll() < 0.6) {
      if (!(d.kind === 'enact' ? enactBlocker(s, d.policy) : repealBlocker(s, d.policy))) {
        act({ type: d.kind === 'enact' ? 'EnactPolicy' : 'RepealPolicy', id: d.policy });
        // Having given way, they do not bring it straight back.
        if (d.kind === 'repeal') dropped.add(d.policy);
        if (target && !considers(s, style, target)) target = null;
      }
    }
    // Decide what to work towards, then enact it once it can be afforded. Sometimes the player just waits.
    for (let n = 0; n < 2; n++) {
      if (target && !considers(s, style, target)) target = null;
      if (!target) {
        const options = POLICIES.filter((p) => !dropped.has(p.id) && considers(s, style, p.id));
        const weights = options.map((p) => want(s, style, p.id));
        let pick = roll() * weights.reduce((a, b) => a + b, 0);
        target = options.find((_, i) => (pick -= weights[i]) <= 0)?.id ?? null;
      }
      if (!target || enactBlocker(s, target) || roll() < 0.15) break;
      act({ type: 'EnactPolicy', id: target });
      target = null;
    }
    // Now and then a player looks at the neighbours: the peaceable make a friend of whoever will have them, the forceful name an enemy to raid.
    if (s.neighbours.length && s.phase === 'playing' && s.authority >= 15 && roll() < 0.06) {
      const calm = [...s.neighbours].sort((a, b) => a.enmity - b.enmity)[0];
      const sore = [...s.neighbours].sort((a, b) => b.enmity - a.enmity)[0];
      if (form !== 'strongest' && calm.stance === 'wary' && !stanceBlocker(s, calm.id, 'friend')) act({ type: 'SetStance', neighbour: calm.id, stance: 'friend' });
      else if (form === 'strongest' && s.policies.includes('raiding') && sore.stance === 'wary' && !s.neighbours.some((n) => n.stance === 'enemy')) act({ type: 'SetStance', neighbour: sore.id, stance: 'enemy' });
    }
    act({ type: 'EndQuarter' });
  }
  return { state: s, actions, log };
}
