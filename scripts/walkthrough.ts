// Write a walkthrough for each form of governance: npm run walkthroughs
// Plays many games as that form's typical player, picks the most ordinary one that reaches a
// village, and writes it out season by season, with the playthrough file beside it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { EVENT_BY_ID } from '../src/content/events';
import { GOVERNANCE } from '../src/content/governance';
import { POLICY_BY_ID } from '../src/content/policies';
import { STANCE_COST, welcome, avgApproval, avgFear, consent, exportPlaythrough, policyCost, policyLinks, replay, situations, type GameState, type GovernanceId } from '../src/sim';
import { playAs, type Played, type TribeForm } from './players';

const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const median = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];
const spread = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  return Math.max(1, s[Math.floor(s.length * 0.75)] - s[Math.floor(s.length * 0.25)]);
};

/** The numbers a game is judged ordinary by. */
function profile(g: Played): number[] {
  const pop = (n: number) => g.state.history[Math.min(n, g.state.history.length - 1)].population;
  const count = (type: string) => g.log.filter((x) => x.fact.type === type).length;
  return [g.state.quarter, pop(20), pop(40), g.actions.filter((a) => a.type === 'EnactPolicy').length, count('death'), count('joined'), g.actions.filter((a) => a.type === 'ResolveEvent').length];
}

/** Why a player looking at the picture of society would do this now. */
function reason(s: GameState, id: string): string {
  const sits = situations(s);
  const eased = policyLinks(s, id)
    .filter((l) => l.sign < 0 && l.to.startsWith('situation:'))
    .map((l) => sits.find((x) => `situation:${x.id}` === l.to)!)
    .filter((x) => x && x.level >= 12)
    .sort((a, b) => b.level - a.level)[0];
  if (eased) return `${eased.name} is at ${eased.level}, and this lowers it.`;
  const def = POLICY_BY_ID[id];
  const shaped = Object.entries(def.nurture ?? {}).filter(([, v]) => v);
  if (def.effects?.authority) return `It brings in ${def.effects.authority} authority every season.`;
  if ((def.effects?.immigration ?? 1) > 1) return 'More strangers join, which is the fastest way to grow.';
  if (def.fear) return `It keeps the ${s.era} afraid, which is where this government gets its authority.`;
  if (shaped.length) return `It shapes how children grow up: ${shaped.map(([t, v]) => `${v! > 0 ? 'more' : 'less'} ${t}`).join(', ')}.`;
  return def.description;
}

/** The village form a tribe of each kind most often turns into, which is the one its village walkthrough follows. */
const NATURAL: Record<TribeForm, GovernanceId> = { elder: 'council', leader: 'giver', strongest: 'chief' };
const VILLAGE_GAMES = 24;

function write(form: TribeForm, village?: GovernanceId): void {
  const GAMES = village ? VILLAGE_GAMES : 100;
  const LIMIT = village ? 420 : 240;
  const name = village ? `village-${village}` : form;
  const all: Played[] = [];
  for (let i = 0; i < GAMES; i++) all.push(playAs(1 + (i % 20), form, 1 + Math.floor(i / 20), LIMIT, !!village, undefined, village));
  const done = all.filter((g) => (village ? g.state.ending?.kind === 'era_complete' : g.state.era === 'village'));
  const outcomes: Record<string, number> = {};
  for (const g of all) { const k = g.state.ending?.kind === 'era_complete' ? 'town' : g.state.ending?.kind ?? (g.state.era === 'village' && !village ? 'village' : 'ongoing'); outcomes[k] = (outcomes[k] ?? 0) + 1; }
  const profiles = done.map(profile);
  const mid = profiles[0].map((_, k) => median(profiles.map((p) => p[k])));
  const width = profiles[0].map((_, k) => spread(profiles.map((p) => p[k])));
  const distance = (p: number[]) => p.reduce((a, v, k) => a + Math.abs(v - mid[k]) / width[k], 0);
  const game = done[profiles.map(distance).reduce((best, d, i, arr) => (d < arr[best] ? i : best), 0)];
  const seed = game.actions.length ? all.indexOf(game) % 20 + 1 : 1;
  const states = replay(seed, game.actions);
  const lengths = done.map((g) => g.state.quarter);
  const gov = GOVERNANCE[form];

  const out: string[] = [];
  const vgov = village ? GOVERNANCE[village] : null;
  const goal = village ? 'town' : 'village';
  out.push(`# Walkthrough: ${vgov ? `${vgov.name.toLowerCase()} (a village grown from "${gov.name.toLowerCase()}")` : gov.name.toLowerCase()}`, '');
  out.push(`This is the most ordinary of ${GAMES} simulated games under this form of governance, not the fastest. The simulated player favours the policies this form makes natural, reads the picture of society, and makes no attempt to be efficient.`, '');
  out.push(`- **Tribe number:** ${seed}`);
  if (village) out.push(`- **The village:** it became one in season ${states.find((x) => x.era === 'village')!.quarter} and chose **${vgov!.name}**.`);
  out.push(`- **This game:** a ${goal} in ${game.state.quarter} seasons (${Math.floor(game.state.quarter / 4)} years), ending with ${game.state.people.length} people.`);
  out.push(`- **All ${GAMES} games:** ${done.length} reached a ${goal}, typically in ${median(lengths)} seasons (half of them between ${[...lengths].sort((a, b) => a - b)[Math.floor(lengths.length * 0.25)]} and ${[...lengths].sort((a, b) => a - b)[Math.floor(lengths.length * 0.75)]}).${Object.entries(outcomes).filter(([k]) => k !== goal).map(([k, v]) => (k === 'ongoing' ? ` ${v} had still not got there after ${LIMIT} seasons.` : ` ${v} ended as "${k.replace('_', ' ')}".`)).join('')}`);
  out.push('', '## How to follow it', '');
  out.push(`1. Start a new game, enter tribe number **${seed}**, and choose **${gov.name}**.`);
  if (village) out.push(`   When the tribe becomes a village, choose **${vgov!.name}**. From then on the neighbours panel is where a neighbour is named a friend or an enemy.`);
  out.push('2. Do exactly what each season lists, in order, then end the season. If a season is not listed, just end it.');
  out.push('3. The game is deterministic: the same tribe number and the same decisions always give the same result. If anything differs from what is written here, a decision was missed.');
  out.push(`4. To skip ahead or check your place, open "Replay and saved games" in the game and load \`${name}.json\` from this folder.`, '');
  out.push('## The game, year by year', '');

  let year = -1;
  let quiet: number[] = [];
  let lines: string[] = [];
  const flush = (upTo: number) => {
    if (year < 0) return;
    const s = states.filter((x) => x.quarter === Math.min((year + 1) * 4, game.state.quarter)).pop()!;
    const owned = s.people.filter((p) => p.status === 'slave').length;
    const waiting = s.people.filter((p) => p.status === 'newcomer').length;
    const summary = `${s.people.length} people${owned ? ` (${owned} of them slaves)` : ''}${waiting ? ` (${waiting} of them newcomers without a say)` : ''}, ${Math.round(s.food)} food stored, approval ${Math.round(avgApproval(s))}, fear ${Math.round(avgFear(s))}, ${s.authority} authority`;
    if (!lines.length) {
      quiet.push(year + 1);
    } else {
      if (quiet.length) out.push(`**Year${quiet.length > 1 ? `s ${quiet[0]} to ${quiet[quiet.length - 1]}` : ` ${quiet[0]}`}:** nothing to decide. End each season.`, '');
      quiet = [];
      out.push(`### Year ${year + 1}`, '', ...lines, '', `At the end of the year: ${summary}.`, '');
    }
    lines = [];
    void upTo;
  };

  game.actions.forEach((a, i) => {
    const before = states[i];
    const after = states[i + 1];
    if (a.type === 'ChooseGovernance' && i === 0) return;
    if (a.type === 'ChooseGovernance') {
      flush(Math.floor(before.quarter / 4));
      year = Math.floor(before.quarter / 4);
      const w = welcome(before).find((x) => x.form === a.form);
      lines.push(`- **The tribe has become a village of ${before.people.length}. Choose ${GOVERNANCE[a.form].name}.** ${w ? `${w.clans.length} of ${before.clans.length} clans wanted it.` : ''} ${after.facts.filter((f) => ['governance_chosen', 'succession', 'overruled'].includes(f.type)).map((f) => f.text).join(' ')}`.trim());
      return;
    }
    if (a.type === 'SetStance') {
      const n = before.neighbours.find((x) => x.id === a.neighbour)!;
      lines.push(`- **${SEASONS[before.quarter % 4]}: in the neighbours panel, set ${n.name} to "${a.stance}"** for ${STANCE_COST} authority. They hold ${Math.round(n.enmity)} of 100 against the village.`);
    }
    const y = Math.floor(before.quarter / 4);
    // An event raised at the turn of a year is answered in the year it happened in.
    const eventYear = a.type === 'ResolveEvent' ? Math.floor(Math.max(0, before.quarter - 1) / 4) : y;
    if (eventYear !== year && a.type !== 'ResolveEvent') {
      flush(y);
      year = y;
    } else if (year < 0) year = y;
    const when = SEASONS[before.quarter % 4];
    if (a.type === 'EnactPolicy') {
      const def = POLICY_BY_ID[a.id];
      const c = consent(before, a.id);
      const replaced = after.facts.find((f) => f.type === 'policy_replaced');
      lines.push(`- **${when}: ${replaced ? 'change to' : 'enact'} ${def.name}** (${def.category}) for ${policyCost(before, def)} authority. ${c.for} of ${c.adults} members want it, ${c.against} ${c.against === 1 ? 'is' : 'are'} against${c.silenced ? `, ${c.silenced} more ${c.silenced === 1 ? 'is' : 'are'} too afraid to object` : ''}. ${reason(before, a.id)}`);
    }
    if (a.type === 'ResolveEvent') {
      const e = before.pendingEvent!;
      const def = EVENT_BY_ID[e.id];
      const result = after.facts.filter((f) => f.type === 'event_result' || f.type === 'succession' || f.type === 'ending').map((f) => f.text).join(' ');
      lines.push(`- **${SEASONS[(before.quarter + 3) % 4]}, when the season ends: ${def.title}.** Choose option ${a.choice + 1}, "${def.choices![a.choice].label}". ${result}`);
    }
    if (a.type === 'EndQuarter') {
      const notable = after.facts.filter((f) => ['succession', 'warning', 'vote'].includes(f.type) || (f.type === 'event_result' && !after.pendingEvent) || f.type === 'event_averted');
      for (const f of notable) lines.push(`- ${when}, after ending the season: ${f.text}`);
    }
  });
  flush(year + 1);
  if (quiet.length) out.push(`**Year${quiet.length > 1 ? `s ${quiet[0]} to ${quiet[quiet.length - 1]}` : ` ${quiet[0]}`}:** nothing to decide. End each season.`, '');
  out.push('## How it ends', '', village ? `${game.state.ending!.text}` : `${states[states.length - 1].facts.find((f) => f.type === 'era_begins')!.text} The game goes on from here as a village.`, '');
  if (village) out.push(`Clans at the end: ${game.state.clans.map((c) => `${c.name} (grievance ${Math.round(c.grievance)})`).join(', ')}. Neighbours: ${game.state.neighbours.map((n) => `${n.name}, ${n.stance}, holding ${Math.round(n.enmity)}`).join('; ')}.`, '');
  out.push(`Ways of the ${goal === 'town' ? 'village' : 'tribe'} at the end: ${game.state.policies.map((id) => POLICY_BY_ID[id].name).join(', ')}.`, '');

  mkdirSync('docs/walkthroughs', { recursive: true });
  writeFileSync(`docs/walkthroughs/${name}.md`, out.join('\n'));
  const file = exportPlaythrough(seed, game.actions);
  writeFileSync(`docs/walkthroughs/${name}.json`, file + '\n');
  const expected = { ending: village ? 'era_complete' : null, era: 'village', quarter: game.state.quarter, population: game.state.people.length, rng: game.state.rng };
  writeFileSync(`tests/playthroughs/walkthrough-${name}.json`, JSON.stringify({ ...JSON.parse(file), expected }) + '\n');
  console.log(`${name}: tribe ${seed}, ${game.state.quarter} seasons; ${done.length}/${GAMES} reached a ${goal}, median ${median(lengths)}`, outcomes);
}

for (const form of ['elder', 'leader', 'strongest'] as TribeForm[]) write(form);
for (const form of ['elder', 'leader', 'strongest'] as TribeForm[]) write(form, NATURAL[form]);
