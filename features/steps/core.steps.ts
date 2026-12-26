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
  this.act({ type: 'ChooseGovernance', form: form as GovernanceId });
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
