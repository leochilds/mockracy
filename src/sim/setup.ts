import { FIRST_DEMAND } from './demands';
import { makeName } from '../content/names';
import { POLICIES } from '../content/policies';
import { openRng, seedToState, type Rng } from './rng';
import { inherit } from './traits';
import { TRAITS, type GameState, type Person, type Sex, type Traits } from './types';
import { ADULT_AGE, clamp, tribeTraits, zeroTraits } from './util';

export function blankPerson(id: number, sex: Sex, age: number, nature: Traits, name: string): Person {
  return {
    id, name, sex, age,
    motherId: null, fatherId: null, partnerId: null,
    nature, nurture: zeroTraits(),
    approval: 55, fear: 8, health: 90, hunger: 0,
    role: age >= ADULT_AGE ? 'forage' : 'child',
    lastBirthQuarter: -99, outsider: false, offences: 0, status: 'free', boundSince: -1, wealth: 0, clan: null, craft: null, skill: 0,
  };
}

/** A nature drawn from the wider world, shifted by a tribe's temperament. */
export function randomNature(rng: Rng, bias: Traits): Traits {
  const out = zeroTraits();
  for (const t of TRAITS) out[t] = clamp(Math.round(50 + bias[t] + rng.normal() * 12), 2, 98);
  return out;
}

export function summarise(s: GameState) {
  const n = Math.max(1, s.people.length);
  return {
    quarter: s.quarter,
    population: s.people.length,
    food: Math.round(s.food),
    approval: Math.round(s.people.reduce((a, p) => a + p.approval, 0) / n),
    fear: Math.round(s.people.reduce((a, p) => a + p.fear, 0) / n),
    fed: s.lastFed,
    production: s.lastProduction,
    authority: Math.round(s.authority * 10) / 10,
    traits: tribeTraits(s),
  };
}

/** A new game is fully determined by its seed. */
export function newGame(seed: number): GameState {
  const rng = openRng(seedToState(seed));
  const temperament = zeroTraits();
  for (const t of TRAITS) temperament[t] = Math.round(clamp(rng.normal() * 9, -18, 18));

  const people: Person[] = [];
  let nextId = 1;
  const add = (sex: Sex, ageYears: number, nature: Traits) => {
    const p = blankPerson(nextId++, sex, ageYears * 4 + rng.int(0, 3), nature, makeName(sex, rng.pick));
    p.health = rng.int(80, 100);
    people.push(p);
    return p;
  };

  // Seven families, a few unattached adults and a few elders: about 30 people.
  for (let i = 0; i < 7; i++) {
    const mother = add('f', rng.int(19, 36), randomNature(rng, temperament));
    const father = add('m', rng.int(20, 40), randomNature(rng, temperament));
    mother.partnerId = father.id;
    father.partnerId = mother.id;
    const maxKids = Math.min(3, Math.floor((mother.age / 4 - 16) / 3));
    const kids = rng.int(Math.min(1, maxKids), Math.max(0, maxKids));
    for (let k = 0; k < kids; k++) {
      const child = add(rng.pick(['f', 'm'] as const), rng.int(0, Math.max(0, Math.min(13, Math.floor(mother.age / 4) - 17))), inherit(mother.nature, father.nature, rng));
      child.motherId = mother.id;
      child.fatherId = father.id;
    }
  }
  for (let i = 0; i < 4; i++) add(i % 2 ? 'f' : 'm', rng.int(16, 24), randomNature(rng, temperament));
  for (let i = 0; i < 3; i++) add(i % 2 ? 'm' : 'f', rng.int(52, 64), randomNature(rng, temperament));

  const s: GameState = {
    version: 1, seed, rng: 0,
    quarter: 0, era: 'tribe', phase: 'chooseGovernance', governance: null, heritage: null, neighbours: [], crafts: { tools: 0, pots: 0, healing: 0, trade: 0 }, askedByClan: false, rulingClan: null, heirId: null, largesse: 0, leaderId: null,
    people, nextId,
    food: Math.round(people.length * 1.2), materials: 10, herd: 0, game: 70, enmity: 15, authority: 6,
    policies: POLICIES.filter((p) => p.initial && !p.requires?.era).map((p) => p.id),
    clans: [], feuds: {}, wealth: { gap: 0, mean: 0 },
    combinations: [],
    pendingEvent: null,
    demand: null, demandRest: FIRST_DEMAND, refused: {},
    temperament, baseline: zeroTraits(),
    lowApprovalStreak: 0, challengeRest: 0, lastVoteQuarter: 0,
    lastFed: 1, lastProduction: 0, lastConsumption: 0,
    ending: null, history: [], facts: [],
  };
  s.baseline = tribeTraits(s);
  s.history.push(summarise(s));
  s.rng = rng.state;
  return s;
}
