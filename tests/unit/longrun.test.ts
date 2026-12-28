import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { play } from '../../scripts/simulate';
import { TRAITS, avg, expressed, finalState, importPlaythrough, newGame, step, type GameState, type GovernanceId } from '../../src/sim';

function assertSane(s: GameState): void {
  const ids = new Set(s.people.map((p) => p.id));
  expect(ids.size).toBe(s.people.length);
  for (const p of s.people) {
    for (const t of TRAITS) {
      expect(p.nature[t]).toBeGreaterThanOrEqual(0);
      expect(p.nature[t]).toBeLessThanOrEqual(100);
      expect(Number.isFinite(p.nurture[t])).toBe(true);
    }
    for (const v of [p.approval, p.fear, p.health, p.hunger]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
    }
    if (p.partnerId != null) expect(s.people.find((q) => q.id === p.partnerId)?.partnerId).toBe(p.id);
  }
  for (const v of [s.food, s.materials, s.herd, s.game, s.authority]) {
    expect(Number.isFinite(v)).toBe(true);
    expect(v).toBeGreaterThanOrEqual(0);
  }
  if (s.phase !== 'ended') expect(ids.has(s.leaderId!)).toBe(true);
}

describe('long runs', () => {
  const forms: GovernanceId[] = ['elder', 'leader', 'strongest'];
  for (const strategy of ['none', 'builder', 'tyrant']) {
    it(`stays sane over 120 quarters with the ${strategy} strategy`, () => {
      for (const form of forms) for (let seed = 1; seed <= 5; seed++) assertSane(play(seed, form, strategy, 120).state);
    });
  }

  it('a village stays sane all the way to a town', () => {
    let towns = 0;
    for (const form of forms) for (let seed = 1; seed <= 3; seed++) {
      const { state } = play(seed, form, 'builder', 600, true);
      assertSane(state);
      if (state.era === 'village') expect(state.people.length).toBeLessThanOrEqual(520);
      if (state.ending?.kind === 'era_complete') towns++;
    }
    expect(towns).toBeGreaterThan(0);
  }, 120_000);

  it('an unmanaged tribe neither explodes nor always dies out', () => {
    const pops = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => play(seed, 'elder', 'none', 80).state.people.length);
    expect(Math.max(...pops)).toBeLessThan(120);
    expect(pops.filter((p) => p >= 20).length).toBeGreaterThan(4);
  });

  it('the era can be completed, and the government can fall', () => {
    const endings = new Set<string>();
    for (let seed = 1; seed <= 6; seed++) {
      for (const strategy of ['builder', 'none']) {
        const { state } = play(seed, 'leader', strategy, 240);
        endings.add(state.ending?.kind ?? (state.era === 'village' ? 'village' : 'ongoing'));
      }
    }
    expect(endings.has('village')).toBe(true);
    expect(endings.has('coup') || endings.has('deposed')).toBe(true);
  });

  it('under the strongest, leaders are overthrown without the government ending', () => {
    let handovers = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { state, actions } = play(seed, 'strongest', 'tyrant', 160);
      expect(['coup', 'assassinated']).not.toContain(state.ending?.kind);
      let s = newGame(seed);
      for (const a of actions) {
        s = step(s, a);
        handovers += s.facts.filter((f) => f.type === 'succession' && f.ref === 'strength').length;
      }
    }
    expect(handovers).toBeGreaterThan(0);
  });
});

describe('nurture against a control tribe', () => {
  it('warrior training raises expressed aggression without touching anyone\'s nature', () => {
    const run = (train: boolean) => {
      let s = step(newGame(11), { type: 'ChooseGovernance', form: 'strongest' });
      const founders = new Map(s.people.map((p) => [p.id, { ...p.nature }]));
      s = { ...s, authority: 30 };
      // Put in force directly: a tribe this small could not yet enact it.
      if (train) s = { ...s, policies: [...s.policies, 'warrior_training'] };
      for (let i = 0; i < 60 && s.phase !== 'ended'; i++) {
        s = step(s, { type: 'EndQuarter' });
        while (s.phase === 'event') s = step(s, { type: 'ResolveEvent', choice: 1 });
      }
      for (const p of s.people) if (founders.has(p.id)) expect(p.nature).toEqual(founders.get(p.id));
      const young = s.people.filter((p) => p.age < 25 * 4);
      return avg(young.map((p) => expressed(p, 'aggression') - p.nature.aggression));
    };
    expect(run(true)).toBeGreaterThan(run(false) + 8);
  });
});

describe('stored playthroughs', () => {
  for (const file of readdirSync('tests/playthroughs').filter((f) => f.endsWith('.json'))) {
    it(`${file} replays to the same result`, () => {
      const text = readFileSync(`tests/playthroughs/${file}`, 'utf8');
      const p = importPlaythrough(text);
      const expected = JSON.parse(text).expected;
      const s = finalState(p.seed, p.actions);
      expect({ ending: s.ending?.kind ?? null, era: s.era, quarter: s.quarter, population: s.people.length, rng: s.rng }).toEqual(expected);
    });
  }
});

describe('content', () => {
  it('gives every policy, event and combination an id of its own', async () => {
    const { POLICIES } = await import('../../src/content/policies');
    const { EVENTS } = await import('../../src/content/events');
    const { COMBINATIONS } = await import('../../src/content/combinations');
    for (const list of [POLICIES, EVENTS, COMBINATIONS]) {
      const ids = list.map((x: { id: string }) => x.id);
      expect(ids.filter((id: string, i: number) => ids.indexOf(id) !== i)).toEqual([]);
    }
  });
});
