import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { defenceStrength, raidWeight } from '../../src/content/events';
import { healthChange, leaveChance } from '../../src/sim/demography';
import { generosity } from '../../src/sim/economy';
import {
  adults, authorityIncome, avg, catchChance, eff, flightChance, isAdult, isSlave, obeyChance, policyNurtureTargets, readCombinations, refreshCombinations, societyLinks, tabooHold, type GameState,
} from '../../src/sim';
import type { GameWorld } from '../support/world';
import { withCtx } from './people.steps';

/** Things a strength or danger changes, as numbers a scenario can compare before and after. */
const MEASURES: Record<string, (s: GameState) => number> = {
  'fighting strength': defenceStrength,
  'push on conformity': (s) => policyNurtureTargets(s).conformity,
  'hunting yield': (s) => 1 + eff(s, 'huntYield'),
  'foraging yield': (s) => 1 + eff(s, 'forageYield'),
  craft: (s) => 1 + eff(s, 'craft'),
  generosity: (s) => avg(adults(s).map((p) => generosity(s, p))),
  'hold of a taboo': tabooHold,
  'authority each season': authorityIncome,
  births: (s) => 1 + eff(s, 'birthRate'),
  obedience: (s) => avg(adults(s).map((p) => obeyChance(p, s))),
  'readiness to leave': (s) => avg(adults(s).filter((p) => !isSlave(p)).map((p) => leaveChance(s, p).chance)),
  runaways: (s) => avg(s.people.filter((p) => isSlave(p) && isAdult(p)).map((p) => flightChance(s, { ...p, approval: 10 }))),
  'deadliness of fights': (s) => 0.08 + eff(s, 'lethality'),
  plotting: (s) => 1 + eff(s, 'plots'),
  'chance of catching an offender': catchChance,
  wasting: (s) => -avg(s.people.map((p) => healthChange(s, p))),
  'pull on raiders': (s) => raidWeight({ ...s, quarter: 20 }),
  'work done': (s) => 1 - eff(s, 'slack'),
  violence: (s) => 1 + eff(s, 'violence'),
  spoilage: (s) => 0.35 + eff(s, 'spoilage'),
  'deaths from illness': (s) => 1 - eff(s, 'healing'),
};

const measure = (world: GameWorld, name: string) => {
  assert.ok(MEASURES[name], `no measure called ${name}`);
  return MEASURES[name](world.state);
};

Given('the tribe\'s {string} is noted', function (this: GameWorld, name: string) {
  this.notes[`measure:${name}`] = measure(this, name);
});

Then('the tribe\'s {string} has risen', function (this: GameWorld, name: string) {
  const now = measure(this, name);
  assert.ok(now > this.notes[`measure:${name}`], `was ${this.notes[`measure:${name}`]}, now ${now}`);
});

Then('the tribe\'s {string} has fallen', function (this: GameWorld, name: string) {
  const now = measure(this, name);
  assert.ok(now < this.notes[`measure:${name}`], `was ${this.notes[`measure:${name}`]}, now ${now}`);
});

When('the tribe takes stock', function (this: GameWorld) {
  withCtx(this, (ctx) => {
    ctx.s.facts = ctx.facts = [];
    refreshCombinations(ctx);
  });
  this.seen.push(...this.state.facts);
});

const reading = (world: GameWorld, id: string) => {
  const r = readCombinations(world.state).find((c) => c.def.id === id);
  assert.ok(r, `no combination ${id}`);
  return r;
};
const explain = (world: GameWorld, id: string) => reading(world, id).parts.map((p) => p.text).join('; ');

Then('{string} holds', function (this: GameWorld, id: string) {
  assert.ok(reading(this, id).holds, explain(this, id));
});

Then('{string} does not hold', function (this: GameWorld, id: string) {
  assert.ok(!reading(this, id).holds, explain(this, id));
});

Then('{string} is nearly there', function (this: GameWorld, id: string) {
  assert.ok(reading(this, id).near, explain(this, id));
});

Then('{string} is linked to {string} in the picture of society', function (this: GameWorld, from: string, to: string) {
  assert.ok(societyLinks(this.state).some((l) => l.from === from && l.to === to));
});

Given('everyone in the tribe has health {int}', function (this: GameWorld, v: number) {
  this.edit((s) => {
    for (const p of s.people) p.health = v;
  });
});

Then('a {string} fact about {string} was recorded along the way', function (this: GameWorld, type: string, ref: string) {
  assert.ok(this.seen.some((f) => f.type === type && f.ref === ref));
});
