// How the typical game goes for each form of governance:
//   npx tsx scripts/balance.ts [--games 60] [--quarters 240] [--form strongest]
import type { GovernanceId } from '../src/sim';
import { STYLES, playAs, type Played, type TribeForm } from './players';

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const games = Number(arg('games', '60'));
/** `--town`: carry on through the village era instead of stopping when the tribe becomes one. */
const toTown = process.argv.includes('--town');
const quarters = Number(arg('quarters', toTown ? '600' : '240'));
const forms = arg('form', 'elder,leader,strongest').split(',') as TribeForm[];
/** `--village chief`: the form every village takes, instead of leaving it to the player. */
const village = (process.argv.includes('--village') ? arg('village', '') : undefined) as GovernanceId | undefined;
const q = (v: number[], f: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * f))];

export function ledger(g: Played) {
  const out: Record<string, number> = {};
  const add = (k: string, n = 1) => (out[k] = (out[k] ?? 0) + n);
  for (const { fact: f } of g.log) {
    if (f.type === 'birth') add('born');
    if (f.type === 'joined') add('joined', f.who?.length ?? 1);
    if (f.type === 'death') add(`died:${f.ref}`);
    if (f.type === 'left') add(`left:${f.ref}`, f.who?.length ?? 1);
    if (f.type === 'exiled') add(`exiled:${f.ref}`, f.who?.length ?? 1);
    if (f.type === 'succession') add(`succession:${f.ref ?? 'natural'}`);
    if (f.type === 'captured' || f.type === 'escaped' || f.type === 'taken' || f.type === 'freed' || f.type === 'admitted') add(f.type, f.who?.length ?? 1);
    if (f.type === 'enslaved') add(`enslaved:${f.ref}`, f.who?.length ?? 1);
    if (f.type === 'event' && f.ref === 'rival_raid') add('raids');
    if (f.type === 'event' && f.ref === 'slave_revolt') add('risings');
    if (f.type === 'event' && (f.ref === 'clan_leaves' || f.ref === 'clan_challenger' || f.ref === 'rival_giver')) add(`event:${f.ref}`);
    if (f.type === 'demand_raised' && /speaks? for .*kin/.test(f.text)) add('clan asks');
    if (f.type === 'blood_price') add('blood prices');
    if (f.type === 'event' && ['marriage_alliance', 'tribute_demand', 'neighbour_help', 'refugees'].includes(f.ref ?? '')) add(`event:${f.ref}`);
    if (f.type === 'event_result' && f.ref === 'rival_raid') add(f.tone === 'good' ? 'raids won' : f.tone === 'bad' ? 'raids lost' : 'raids bought off or fled');
  }
  return out;
}

if (process.argv[1]?.endsWith('balance.ts')) {
  for (const form of forms) {
    const all: Played[] = [];
    for (let i = 0; i < games; i++) all.push(playAs(1 + (i % 20), form, 1 + Math.floor(i / 20), quarters, toTown, STYLES[form], village));
    const outcomes: Record<string, number> = {};
    for (const g of all) { const k = g.state.ending?.kind ?? (!toTown && g.state.era === 'village' ? 'village' : 'ongoing'); outcomes[k] = (outcomes[k] ?? 0) + 1; }
    const won = all.filter((g) => (toTown ? g.state.ending?.kind === 'era_complete' : g.state.era === 'village')).map((g) => g.state.quarter);
    const totals: Record<string, number> = {};
    for (const g of all) for (const [k, v] of Object.entries(ledger(g))) totals[k] = (totals[k] ?? 0) + v / games;
    const at = (n: number) => q(all.map((g) => g.state.history[Math.min(n, g.state.history.length - 1)].population), 0.5);
    console.log(`\n${form}: ${JSON.stringify(outcomes)}`);
    if (won.length) console.log(`  completed in seasons: quartile ${q(won, 0.25)}, median ${q(won, 0.5)}, quartile ${q(won, 0.75)}`);
    const lastEnact = all.map((g) => { let qq = 0, last = 0; for (const a of g.actions) { if (a.type === 'EndQuarter') qq++; if (a.type === 'EnactPolicy') last = qq; } return last / Math.max(1, g.state.quarter); });
    console.log(`  last policy enacted at ${Math.round(q(lastEnact, 0.5) * 100)}% of the way through the game (median)`);
    const owned = all.map((g) => g.state.people.filter((p) => p.status === 'slave').length);
    console.log(`  slaves at the end: median ${q(owned, 0.5)}, most ${Math.max(...owned)}; enmity at the end: median ${q(all.map((g) => g.state.enmity), 0.5)}`);
    console.log(`  median population at season 20/40/80/120/200/300/400: ${[20, 40, 80, 120, 200, 300, 400].map(at).join(" / ")}`);
    if (toTown) {
      const by: Record<string, Record<string, number>> = {};
      for (const g of all.filter((x) => x.state.era === 'village' && x.state.heritage)) {
        const k = g.state.governance!;
        by[k] ??= {};
        const o = g.state.ending?.kind ?? 'ongoing';
        by[k][o] = (by[k][o] ?? 0) + 1;
      }
      console.log(`  village governments: ${Object.entries(by).map(([k, v]) => `${k} ${JSON.stringify(v)}`).join('; ')}`);
    }
    if (toTown) { const v = all.filter((g) => g.state.era === 'village'); const st: Record<string, number> = {}; for (const g of v) for (const n of g.state.neighbours) st[n.stance] = (st[n.stance] ?? 0) + 1; console.log(`  neighbours at the end: ${JSON.stringify(st)}; clans with kin abroad: median ${q(v.map((g) => new Set(g.state.neighbours.flatMap((n) => n.kin)).size), 0.5)}`); const sp = v.map((g) => g.state.people.filter((p) => ['toolmaker', 'potter', 'healer', 'trader'].includes(p.role)).length); console.log(`  specialists at the end: median ${q(sp, 0.5)}, most ${Math.max(0, ...sp)}; villages keeping them: ${v.filter((g) => g.state.policies.includes('full_time_crafters')).length}/${v.length}; wealth gap at the end: median ${q(v.map((g) => g.state.wealth.gap), 0.5)}`); }
    if (toTown) { const v = all.filter((g) => g.state.era === "village"); console.log(`  became a village: ${v.length}/${games}; of those: ${JSON.stringify(v.reduce((o: Record<string, number>, g) => { const k = g.state.ending?.kind ?? "ongoing"; o[k] = (o[k] ?? 0) + 1; return o; }, {}))}`); }
    // Strengths and dangers: how many games each appeared in, and for what share of those games it held.
    const special: Record<string, { games: number; share: number }> = {};
    for (const g of all) {
      const held: Record<string, number> = {};
      const since: Record<string, number> = {};
      for (const { quarter, fact: f } of g.log) {
        if (f.type === 'combination_formed') since[f.ref!] = quarter;
        if (f.type === 'combination_broken' && since[f.ref!] != null) {
          held[f.ref!] = (held[f.ref!] ?? 0) + quarter - since[f.ref!];
          delete since[f.ref!];
        }
      }
      for (const [id, from] of Object.entries(since)) held[id] = (held[id] ?? 0) + g.state.quarter - from;
      for (const [id, n] of Object.entries(held)) {
        special[id] ??= { games: 0, share: 0 };
        special[id].games++;
        special[id].share += n / Math.max(1, g.state.quarter);
      }
    }
    console.log(`  strengths and dangers (games seen in, share of those games held): ${Object.entries(special).sort((a, b) => b[1].games - a[1].games).map(([k, v]) => `${k} ${v.games}/${games} ${Math.round((v.share / v.games) * 100)}%`).join(', ') || 'none'}`);
    const asked: Record<string, number> = {};
    const tally: Record<string, number> = {};
    for (const g of all) for (const { fact: f } of g.log) {
      if (f.type.startsWith('demand_')) tally[f.type] = (tally[f.type] ?? 0) + 1 / games;
      if (f.type === 'demand_raised') asked[f.ref!] = (asked[f.ref!] ?? 0) + 1;
    }
    console.log(`  the tribe asks, per game: ${Object.entries(tally).map(([k, v]) => `${k.slice(7)} ${v.toFixed(1)}`).join(', ') || 'never'}; most asked for: ${Object.entries(asked).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${v}`).join(', ')}`);
    if (toTown) {
      const clanFacts: Record<string, number> = {};
      for (const g of all) for (const { fact: f } of g.log) if (['feud_began', 'feud_ended', 'clan_aggrieved', 'clan_settled', 'clan_gone', 'clan_joined', 'clan_head'].includes(f.type) || (f.type === 'event' && f.ref === 'clan_feud')) clanFacts[f.type === 'event' ? 'feud brought to you' : f.type] = (clanFacts[f.type === 'event' ? 'feud brought to you' : f.type] ?? 0) + 1 / games;
      const v = all.filter((g) => g.state.clans.length);
      console.log(`  clans at the end: median ${q(v.map((g) => g.state.clans.length), 0.5)}; worst grievance at the end: median ${q(v.map((g) => Math.max(0, ...g.state.clans.map((c) => c.grievance))), 0.5)}; per game: ${Object.entries(clanFacts).map(([k, n]) => `${k} ${n.toFixed(1)}`).join(', ')}`);
    }
    console.log(`  per game: ${Object.entries(totals).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')}`);
  }
}
