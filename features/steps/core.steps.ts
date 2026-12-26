import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { exportPlaythrough, finalState, importPlaythrough, isAdult, newGame, person, type GovernanceId } from '../../src/sim';
import type { GameWorld } from '../support/world';

Given('a new game with seed {int}', function (this: GameWorld, seed: number) {
  this.start(seed);
});

Given('another new game with seed {int}', function (this: GameWorld, seed: number) {
  this.other = newGame(seed);
});

Given('a tribe with seed {int} ruled by the {word}', function (this: GameWorld, seed: number, form: string) {
  this.start(seed);
  this.act({ type: 'ChooseGovernance', form: (form === 'eldest' ? 'elder' : form) as GovernanceId });
});

Given('a tribe with seed {int} led by a natural leader', function (this: GameWorld, seed: number) {
  this.start(seed);
  this.act({ type: 'ChooseGovernance', form: 'leader' });
});

When('the player chooses governance {string}', function (this: GameWorld, form: string) {
  this.act({ type: 'ChooseGovernance', form: form as GovernanceId });
});

When('the player ends the quarter', function (this: GameWorld) {
  this.act({ type: 'EndQuarter' });
});

When('{int} quarter(s) pass(es)', function (this: GameWorld, n: number) {
  this.pass(n);
});

Then('the two games are identical', function (this: GameWorld) {
  assert.deepEqual(this.state, this.other);
});

Then('the two games are different', function (this: GameWorld) {
  assert.notDeepEqual(this.state.people, this.other!.people);
});

Then('replaying the recorded actions on seed {int} gives an identical state', function (this: GameWorld, seed: number) {
  assert.deepEqual(finalState(seed, this.actions), this.state);
});

Then('exporting and importing the playthrough gives an identical state', function (this: GameWorld) {
  const p = importPlaythrough(exportPlaythrough(this.seed, this.actions));
  assert.deepEqual(finalState(p.seed, p.actions), this.state);
});

Then('the earlier states are unchanged', function (this: GameWorld) {
  for (const { state, json } of this.past) assert.equal(JSON.stringify(state), json);
});

Then('the population is between {int} and {int}', function (this: GameWorld, lo: number, hi: number) {
  const n = this.state.people.length;
  assert.ok(n >= lo && n <= hi, `population is ${n}`);
});

Then('the phase is {string}', function (this: GameWorld, phase: string) {
  assert.equal(this.state.phase, phase);
});

Then('the quarter is {int}', function (this: GameWorld, q: number) {
  assert.equal(this.state.quarter, q);
});

Then('the action is rejected', function (this: GameWorld) {
  assert.ok(this.state.facts.some((f) => f.type === 'rejected'), 'expected a rejection');
});

Then('the action is accepted', function (this: GameWorld) {
  assert.ok(!this.state.facts.some((f) => f.type === 'rejected'), this.state.facts.find((f) => f.type === 'rejected')?.text);
});

Then('the leader is the oldest person', function (this: GameWorld) {
  const oldest = Math.max(...this.state.people.map((p) => p.age));
  assert.equal(person(this.state, this.state.leaderId)!.age, oldest);
});

Then('the leader is an adult', function (this: GameWorld) {
  assert.ok(isAdult(person(this.state, this.state.leaderId)!));
});

Then("everyone's fear is at least {int}", function (this: GameWorld, n: number) {
  assert.ok(this.state.people.every((p) => p.fear >= n));
});

Then('at least {int} {string} fact(s) was/were recorded along the way', function (this: GameWorld, n: number, type: string) {
  const count = this.seen.filter((f) => f.type === type).length;
  assert.ok(count >= n, `found ${count}`);
});

Then('a {string} fact was recorded along the way', function (this: GameWorld, type: string) {
  assert.ok(this.seen.some((f) => f.type === type), `facts: ${[...new Set(this.seen.map((f) => f.type))].join(', ')}`);
});

Then('no {string} fact was recorded along the way', function (this: GameWorld, type: string) {
  assert.ok(!this.seen.some((f) => f.type === type));
});

Then('a/an {string} fact is recorded', function (this: GameWorld, type: string) {
  assert.ok(this.state.facts.some((f) => f.type === type), `facts: ${this.state.facts.map((f) => f.type).join(', ')}`);
});

Then('no {string} fact is recorded', function (this: GameWorld, type: string) {
  assert.ok(!this.state.facts.some((f) => f.type === type));
});

Then('fewer than {int} {string} facts were recorded along the way', function (this: GameWorld, n: number, type: string) {
  const count = this.seen.filter((f) => f.type === type).length;
  assert.ok(count < n, `found ${count}`);
});

function impactOf(world: GameWorld, type: string, key: string): number {
  const f = world.state.facts.find((x) => x.type === type);
  assert.ok(f, `no ${type} fact among: ${world.state.facts.map((x) => x.type).join(', ')}`);
  return (f.impact as Record<string, number> | undefined)?.[key] ?? 0;
}

Given('the food stock is noted', function (this: GameWorld) {
  this.notes.food = this.state.food;
});

Then('the {string} fact has an impact of {int} on {word}', function (this: GameWorld, type: string, n: number, key: string) {
  assert.equal(impactOf(this, type, key), n);
});

Then('the {string} fact has a negative impact on {word}', function (this: GameWorld, type: string, key: string) {
  assert.ok(impactOf(this, type, key) < 0, `impact is ${impactOf(this, type, key)}`);
});

Then("the {string} fact's impact on food matches the change in the food stock", function (this: GameWorld, type: string) {
  const f = this.seen.filter((x) => x.type === type).pop()!;
  const others = this.seen.filter((x) => x !== f).reduce((a, x) => a + (x.impact?.food ?? 0), 0);
  const change = this.state.food - this.notes.food;
  assert.ok(Math.abs((f.impact?.food ?? 0) + others - change) <= 1.5, `impact ${f.impact?.food}, others ${others}, change ${change}`);
});
