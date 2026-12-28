// Headless balance runs: npm run sim -- --seeds 50 --quarters 160 --form leader --strategy none
import { newGame, step, tribeTraits, welcome, type Action, type GameState, type GovernanceId } from '../src/sim';
import { STRATEGIES } from './strategies';

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const seeds = Number(arg('seeds', '20'));
const quarters = Number(arg('quarters', '160'));
const forms = (arg('form', 'elder,leader,strongest').split(',') as GovernanceId[]);
const strategies = arg('strategy', Object.keys(STRATEGIES).join(',')).split(',');
const verbose = process.argv.includes('--verbose');

/** Plays the first era only, unless `on` is set: then it carries on through the village. */
export function play(seed: number, form: GovernanceId, strategy: string, maxQuarters: number, on = false): { state: GameState; actions: Action[] } {
  let s = newGame(seed);
  const actions: Action[] = [];
  const act = (a: Action) => {
    actions.push(a);
    s = step(s, a);
  };
  act({ type: 'ChooseGovernance', form });
  while (s.phase !== 'ended' && s.quarter < maxQuarters && (on || s.era === 'tribe')) {
    if (s.phase === 'chooseGovernance') {
      act({ type: 'ChooseGovernance', form: welcome(s)[0].form });
      continue;
    }
    if (s.phase === 'event') {
      act({ type: 'ResolveEvent', choice: STRATEGIES[strategy].event?.(s) ?? 0 });
      continue;
    }
    for (const a of STRATEGIES[strategy].policies(s)) act(a);
    act({ type: 'EndQuarter' });
    if (verbose && s.quarter % 8 === 0) {
      const h = s.history[s.history.length - 1];
      console.log(`  q${s.quarter} pop ${h.population} food ${h.food} fed ${h.fed} appr ${h.approval} fear ${h.fear} auth ${h.authority} game ${s.game} [${s.policies.join(' ')}]`);
    }
  }
  return { state: s, actions };
}

const isMain = process.argv[1]?.endsWith('simulate.ts');
if (isMain) {
  for (const strategy of strategies) {
    for (const form of forms) {
      const outcomes: Record<string, number> = {};
      const pops: number[] = [];
      const lengths: number[] = [];
      for (let seed = 1; seed <= seeds; seed++) {
        if (verbose) console.log(`seed ${seed} ${form} ${strategy}`);
        const { state } = play(seed, form, strategy, quarters);
        const k = state.ending?.kind ?? (state.era === 'village' ? 'village' : 'ongoing');
        outcomes[k] = (outcomes[k] ?? 0) + 1;
        pops.push(state.people.length);
        lengths.push(state.quarter);
        if (verbose) console.log(`  -> ${k} at q${state.quarter}, pop ${state.people.length}`, tribeTraits(state));
      }
      pops.sort((a, b) => a - b);
      const mean = (v: number[]) => Math.round(v.reduce((a, b) => a + b, 0) / v.length);
      console.log(`${strategy.padEnd(10)} ${form.padEnd(10)} pop min ${pops[0]} median ${pops[pops.length >> 1]} max ${pops[pops.length - 1]} | avg quarters ${mean(lengths)} | ${JSON.stringify(outcomes)}`);
    }
  }
}
