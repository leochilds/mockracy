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
let large: { s: GameState; n: number } | null = null;
game.actions.forEach((a, i) => {
  s = step(s, a);
  if (!first && s.era === 'village' && s.phase === 'playing') first = { s, n: i + 1 };
  if (!large && s.people.length >= 440 && s.phase === 'playing') large = { s, n: i + 1 };
});
if (!first || !large) throw new Error('This game never became a large village.');
const a = first as { s: GameState; n: number };
const b = large as { s: GameState; n: number };

writeFileSync('tests/fixtures/village-large.json', saveGame({ seed: SEED, earlier: b.n, base: b.s, actions: [], state: b.s }));

// What a version of the game from before villages stored when a tribe reached 150: no era, and the game over.
const old = JSON.parse(JSON.stringify(a.s));
delete old.era;
old.phase = 'ended';
old.ending = { kind: 'era_complete', quarter: old.quarter, text: 'The tribe has become a village: too many for everyone to know everyone, or for custom alone to hold them together. A new era begins.' };
writeFileSync('tests/fixtures/finished-under-old-rules.json', JSON.stringify({ game: 'mockracy', version: 2, seed: SEED, earlier: a.n, base: old, actions: [], state: old }));
console.log(`village at season ${a.s.quarter} with ${a.s.people.length}; large at season ${b.s.quarter} with ${b.s.people.length}`);
