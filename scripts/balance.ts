// How the typical game goes for each form of governance:
//   npx tsx scripts/balance.ts [--games 60] [--quarters 240] [--form strongest]
import type { GovernanceId } from '../src/sim';
import { playAs, type Played } from './players';

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const games = Number(arg('games', '60'));
const quarters = Number(arg('quarters', '240'));
const forms = arg('form', 'elder,leader,strongest').split(',') as GovernanceId[];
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
  }
  return out;
}

if (process.argv[1]?.endsWith('balance.ts')) {
  for (const form of forms) {
    const all: Played[] = [];
    for (let i = 0; i < games; i++) all.push(playAs(1 + (i % 20), form, 1 + Math.floor(i / 20), quarters));
    const outcomes: Record<string, number> = {};
    for (const g of all) outcomes[g.state.ending?.kind ?? 'ongoing'] = (outcomes[g.state.ending?.kind ?? 'ongoing'] ?? 0) + 1;
    const won = all.filter((g) => g.state.ending?.kind === 'era_complete').map((g) => g.state.quarter);
    const totals: Record<string, number> = {};
    for (const g of all) for (const [k, v] of Object.entries(ledger(g))) totals[k] = (totals[k] ?? 0) + v / games;
    const at = (n: number) => q(all.map((g) => g.state.history[Math.min(n, g.state.history.length - 1)].population), 0.5);
    console.log(`\n${form}: ${JSON.stringify(outcomes)}`);
    if (won.length) console.log(`  completed in seasons: quartile ${q(won, 0.25)}, median ${q(won, 0.5)}, quartile ${q(won, 0.75)}`);
    const lastEnact = all.map((g) => { let qq = 0, last = 0; for (const a of g.actions) { if (a.type === 'EndQuarter') qq++; if (a.type === 'EnactPolicy') last = qq; } return last / Math.max(1, g.state.quarter); });
    console.log(`  last policy enacted at ${Math.round(q(lastEnact, 0.5) * 100)}% of the way through the game (median)`);
    console.log(`  median population at season 20/40/80/120: ${at(20)} / ${at(40)} / ${at(80)} / ${at(120)}`);
    console.log(`  per game: ${Object.entries(totals).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')}`);
  }
}
