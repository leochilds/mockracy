// Step through a stored playthrough.
//   npm run replay -- file.json              one line per action
//   npm run replay -- file.json --at 40      everything that happened at action 40
//   npm run replay -- file.json --diff 40 41 what changed in the state between two points
import { readFileSync } from 'node:fs';
import { importPlaythrough, replay, type GameState } from '../src/sim';

const [file, ...rest] = process.argv.slice(2);
if (!file) {
  console.error('Usage: npm run replay -- <playthrough.json> [--at N] [--diff A B]');
  process.exit(1);
}
const p = importPlaythrough(readFileSync(file, 'utf8'));
const states = replay(p.seed, p.actions);
const line = (s: GameState) => `q${s.quarter} ${s.phase} pop ${s.people.length} food ${Math.round(s.food)} authority ${s.authority} fed ${s.lastFed}`;

function diff(a: unknown, b: unknown, path: string, out: string[]): void {
  if (JSON.stringify(a) === JSON.stringify(b)) return;
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diff((a as never)[k], (b as never)[k], `${path}.${k}`, out);
  } else if (Array.isArray(a) && Array.isArray(b) && path.endsWith('people')) {
    const byId = (list: { id: number }[]) => new Map(list.map((x) => [x.id, x]));
    const [ma, mb] = [byId(a), byId(b)];
    for (const id of new Set([...ma.keys(), ...mb.keys()])) diff(ma.get(id), mb.get(id), `${path}[${id}]`, out);
  } else {
    const show = (v: unknown) => (v === undefined ? '(none)' : JSON.stringify(v)?.slice(0, 80));
    out.push(`${path}: ${show(a)} -> ${show(b)}`);
  }
}

const at = rest.indexOf('--at');
const d = rest.indexOf('--diff');
if (at >= 0) {
  const i = Number(rest[at + 1]);
  console.log(`Action ${i}: ${JSON.stringify(p.actions[i - 1])}`);
  console.log(line(states[i]));
  for (const f of states[i].facts) console.log(`  [${f.type}] ${f.text}`);
} else if (d >= 0) {
  const out: string[] = [];
  const { history: _h1, facts: _f1, ...a } = states[Number(rest[d + 1])];
  const { history: _h2, facts: _f2, ...b } = states[Number(rest[d + 2])];
  diff(a, b, 'state', out);
  console.log(out.join('\n'));
} else {
  console.log(`Seed ${p.seed}, ${p.actions.length} actions`);
  states.forEach((s, i) => {
    if (i === 0) return console.log(`  0 (start) ${line(s)}`);
    const a = p.actions[i - 1];
    const label = a.type === 'EndQuarter' ? 'EndQuarter' : JSON.stringify(a);
    console.log(`${String(i).padStart(3)} ${label} | ${line(s)}${s.ending ? ` | ENDED: ${s.ending.kind}` : ''}`);
  });
}
