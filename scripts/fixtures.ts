// Saved games the browser tests open: npx tsx scripts/fixtures.ts
// A saved game holds its state, so these stay as they are when the rules change. Run this again
// only when a fixture needs something the old one lacks.
import { writeFileSync } from 'node:fs';
import { newGame, saveGame, step, type GameState } from '../src/sim';
import { playAs } from './players';

const SEED = 20;
const game = playAs(SEED, 'leader', 1, 600, true);
let s = newGame(SEED);
let first: { s: GameState; n: number } | null = null;
let asked: { s: GameState; n: number } | null = null;
let large: { s: GameState; n: number } | null = null;
let asking: { s: GameState; n: number } | null = null;
function b0(): GameState {
  if (!large) throw new Error('This game never became a large village.');
  return (large as { s: GameState }).s;
}
game.actions.forEach((a, i) => {
  s = step(s, a);
  if (!asked && s.era === 'village' && s.phase === 'chooseGovernance') asked = { s, n: i + 1 };
  if (!first && s.era === 'village' && s.phase === 'playing') first = { s, n: i + 1 };
  if (!asking && s.demand?.clan != null && s.phase === 'playing' && s.demand.due - s.quarter >= 3) asking = { s, n: i + 1 };
  if (!large && s.people.length >= 440 && s.phase === 'playing') large = { s, n: i + 1 };
});
// A village that keeps specialists: the large one, with the policy in force and two seasons played.
let crafty = step({ ...b0(), policies: [...b0().policies.filter((x) => x !== 'full_time_crafters'), 'full_time_crafters', 'trade'].filter((x, i, l) => l.indexOf(x) === i), food: 3000 }, { type: 'EndQuarter' });
for (let i = 0; i < 12 && crafty.phase !== 'playing'; i++) crafty = crafty.phase === 'event' ? step(crafty, { type: 'ResolveEvent', choice: 0 }) : crafty;
crafty = step({ ...crafty, food: 3000 }, { type: 'EndQuarter' });
for (let i = 0; i < 12 && crafty.phase === 'event'; i++) crafty = step(crafty, { type: 'ResolveEvent', choice: 0 });
if (crafty.phase !== 'playing' || !crafty.people.some((p) => p.role === 'toolmaker')) throw new Error('The village with specialists did not come out as expected.');
writeFileSync('tests/fixtures/village-crafts.json', saveGame({ seed: SEED, earlier: 0, base: crafty, actions: [], state: crafty }));
if (!asking) throw new Error('No clan ever asked for anything in this game.');
const c = asking as { s: GameState; n: number };
writeFileSync('tests/fixtures/clan-asks.json', saveGame({ seed: SEED, earlier: c.n, base: c.s, actions: [], state: c.s }));
if (!first || !large || !asked) throw new Error('This game never became a large village.');
const a = asked as { s: GameState; n: number };
const chosen = first as { s: GameState; n: number };
const b = large as { s: GameState; n: number };

// A tribe on the point of choosing how its village will be governed, and the same village a season after.
writeFileSync('tests/fixtures/village-choice.json', saveGame({ seed: SEED, earlier: a.n, base: a.s, actions: [], state: a.s }));
writeFileSync('tests/fixtures/village-new.json', saveGame({ seed: SEED, earlier: chosen.n, base: chosen.s, actions: [], state: chosen.s }));
writeFileSync('tests/fixtures/village-large.json', saveGame({ seed: SEED, earlier: b.n, base: b.s, actions: [], state: b.s }));

// What a version of the game from before villages stored when a tribe reached 150: no era, and the game over.
const old = JSON.parse(JSON.stringify(a.s));
for (const key of ['era', 'heritage', 'rulingClan', 'heirId', 'largesse', 'clans', 'feuds', 'wealth']) delete old[key];
for (const p of old.people) {
  delete p.clan;
  delete p.wealth;
}
old.phase = 'ended';
old.ending = { kind: 'era_complete', quarter: old.quarter, text: 'The tribe has become a village: too many for everyone to know everyone, or for custom alone to hold them together. A new era begins.' };
writeFileSync('tests/fixtures/finished-under-old-rules.json', JSON.stringify({ game: 'mockracy', version: 2, seed: SEED, earlier: a.n, base: old, actions: [], state: old }));
console.log(`village at season ${a.s.quarter} with ${a.s.people.length}; large at season ${b.s.quarter} with ${b.s.people.length}`);
