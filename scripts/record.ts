// Record scripted games as playthrough files for regression tests:
//   npx tsx scripts/record.ts
import { writeFileSync } from 'node:fs';
import { exportPlaythrough, type GovernanceId } from '../src/sim';
import { play } from './simulate';

const runs: [string, number, GovernanceId, string][] = [
  ['builder-leader', 3, 'leader', 'builder'],
  ['builder-elder', 5, 'elder', 'builder'],
  ['tyrant-leader', 2, 'leader', 'tyrant'],
  ['tyrant-strongest', 4, 'strongest', 'tyrant'],
  ['unmanaged-elder', 1, 'elder', 'none'],
];
for (const [name, seed, form, strategy] of runs) {
  const { state, actions } = play(seed, form, strategy, 200);
  const expected = { ending: state.ending?.kind ?? null, era: state.era, quarter: state.quarter, population: state.people.length, rng: state.rng };
  writeFileSync(`tests/playthroughs/${name}.json`, JSON.stringify({ ...JSON.parse(exportPlaythrough(seed, actions)), expected }) + '\n');
  console.log(name, expected);
}
