import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { obeyChance } from '../../src/sim/behaviour';
import { die } from '../../src/sim/demography';
import { authorityIncome, authoritySources, avg, person } from '../../src/sim';
import type { GameWorld } from '../support/world';
import { withCtx } from './people.steps';

When('the player enacts {string}', function (this: GameWorld, id: string) {
  this.act({ type: 'EnactPolicy', id });
});

When('the player repeals {string}', function (this: GameWorld, id: string) {
  this.act({ type: 'RepealPolicy', id });
});

When('the leader dies', function (this: GameWorld) {
  withCtx(this, (ctx) => die(ctx, person(ctx.s, ctx.s.leaderId)!, 'old age'));
});

Then('{string} is in force', function (this: GameWorld, id: string) {
  assert.ok(this.state.policies.includes(id), `in force: ${this.state.policies.join(', ')}`);
});

Then('{string} is not in force', function (this: GameWorld, id: string) {
  assert.ok(!this.state.policies.includes(id));
});

Then('the tribe has {int} authority left', function (this: GameWorld, n: number) {
  assert.equal(this.state.authority, n);
});

Then('the tribe has more than {int} authority', function (this: GameWorld, n: number) {
  assert.ok(this.state.authority > n, `authority is ${this.state.authority}`);
});

Then('the tribe has less than {int} authority', function (this: GameWorld, n: number) {
  assert.ok(this.state.authority < n, `authority is ${this.state.authority}`);
});

Then('the tribe has at most {int} authority', function (this: GameWorld, n: number) {
  assert.ok(this.state.authority <= n, `authority is ${this.state.authority}`);
});

Then('average fear is less than {int}', function (this: GameWorld, n: number) {
  const v = avg(this.state.people.map((p) => p.fear));
  assert.ok(v < n, `average fear is ${v}`);
});

Then('average approval is less than {int}', function (this: GameWorld, n: number) {
  const v = avg(this.state.people.map((p) => p.approval));
  assert.ok(v < n, `average approval is ${v}`);
});

Then('average approval is greater than {int}', function (this: GameWorld, n: number) {
  const v = avg(this.state.people.map((p) => p.approval));
  assert.ok(v > n, `average approval is ${v}`);
});

const defied = (world: GameWorld, law: string) => world.state.facts.filter((f) => f.type === 'defiance' && f.ref === law).reduce((a, f) => a + (f.amount ?? 0), 0);

Then('more than {int} people defied {string}', function (this: GameWorld, n: number, law: string) {
  assert.ok(defied(this, law) > n, `${defied(this, law)} defied`);
});

Then('fewer than {int} people defied {string}', function (this: GameWorld, n: number, law: string) {
  assert.ok(defied(this, law) < n, `${defied(this, law)} defied`);
});

Then('that person is more likely to obey with fear {int} than with fear {int}', function (this: GameWorld, a: number, b: number) {
  const p = person(this.state, this.subject)!;
  assert.ok(obeyChance({ ...p, fear: a }) > obeyChance({ ...p, fear: b }));
});

Then('that person is less likely to obey with hunger {int} than with hunger {int}', function (this: GameWorld, a: number, b: number) {
  const p = person(this.state, this.subject)!;
  assert.ok(obeyChance({ ...p, hunger: a }) < obeyChance({ ...p, hunger: b }));
});

Then("that person's fear is greater than the fear of the person before", function (this: GameWorld) {
  const timid = person(this.state, this.subject)!;
  const bold = person(this.state, this.notes.previous)!;
  assert.ok(timid.fear > bold.fear, `timid ${timid.fear}, bold ${bold.fear}`);
});

Then('an {string} fact was recorded along the way', function (this: GameWorld, type: string) {
  assert.ok(this.seen.some((f) => f.type === type), `facts: ${[...new Set(this.seen.map((f) => f.type))].join(', ')}`);
});

Given('the authority gained each season is noted', function (this: GameWorld) {
  this.notes.income = authorityIncome(this.state);
});

Then('the authority gained each season is unchanged', function (this: GameWorld) {
  assert.equal(authorityIncome(this.state), this.notes.income);
});

Then('authority has a source called {string}', function (this: GameWorld, label: string) {
  const labels = authoritySources(this.state).map((x) => x.label);
  assert.ok(labels.includes(label), `sources: ${labels.join(', ')}`);
});

Then('the sources of authority add up to the authority gained each season', function (this: GameWorld) {
  const sum = authoritySources(this.state).reduce((a, x) => a + x.amount, 0);
  assert.ok(Math.abs(sum - authorityIncome(this.state)) < 0.051);
});

Then('the tribe gained about the noted authority', function (this: GameWorld) {
  assert.ok(Math.abs(this.state.authority - this.notes.income) <= 0.5, `has ${this.state.authority}, expected about ${this.notes.income}`);
});
