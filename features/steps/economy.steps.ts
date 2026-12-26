import assert from 'node:assert/strict';
import { Given, Then } from '@cucumber/cucumber';
import { SEASONS, person } from '../../src/sim';
import type { GameWorld } from '../support/world';

Given('the food stock is {int}', function (this: GameWorld, n: number) {
  this.edit((s) => {
    s.food = n;
  });
});

Given('the tribe has {int} materials', function (this: GameWorld, n: number) {
  this.edit((s) => {
    s.materials = n;
  });
});

Given('the tribe has {int} authority', function (this: GameWorld, n: number) {
  this.edit((s) => {
    s.authority = n;
  });
});

Then('the food stock is at most the population', function (this: GameWorld) {
  assert.ok(this.state.food <= this.state.people.length, `food ${this.state.food}, people ${this.state.people.length}`);
});

Then('the food stock is less than {int}', function (this: GameWorld, n: number) {
  assert.ok(this.state.food < n, `food is ${this.state.food}`);
});

Then('the food stock is greater than {int}', function (this: GameWorld, n: number) {
  assert.ok(this.state.food > n, `food is ${this.state.food}`);
});

Then('more food was gathered in {word} than in {word}', function (this: GameWorld, a: string, b: string) {
  // A history entry for quarter q records what was gathered during quarter q - 1.
  const gathered = (name: string) => this.state.history.filter((h) => h.quarter > 0 && SEASONS[(h.quarter - 1) % 4] === name).pop()!.production;
  assert.ok(gathered(a) > gathered(b), `${a} ${gathered(a)}, ${b} ${gathered(b)}`);
});

Then('the wild game is less than {int}', function (this: GameWorld, n: number) {
  assert.ok(this.state.game < n, `game is ${this.state.game}`);
});

Then("that person's role is {string}", function (this: GameWorld, role: string) {
  assert.equal(person(this.state, this.subject)!.role, role);
});

Then("that person's hunger is greater than {int}", function (this: GameWorld, n: number) {
  const h = person(this.state, this.subject)!.hunger;
  assert.ok(h > n, `hunger is ${h}`);
});

Then("that person's hunger is less than {int}", function (this: GameWorld, n: number) {
  const h = person(this.state, this.subject)!.hunger;
  assert.ok(h < n, `hunger is ${h}`);
});

Given('the wild game is {int}', function (this: GameWorld, n: number) {
  this.edit((s) => {
    s.game = n;
  });
});

const shared = (world: GameWorld) => world.state.facts.find((f) => f.type === 'shared')!.amount!;

Then('less than {int}% of the food gathered was shared with the tribe', function (this: GameWorld, n: number) {
  assert.ok(shared(this) < n, `${shared(this)}% shared`);
});

Then('more than {int}% of the food gathered was shared with the tribe', function (this: GameWorld, n: number) {
  assert.ok(shared(this) > n, `${shared(this)}% shared`);
});

Given('the tribe has {int} food', function (this: GameWorld, n: number) {
  this.edit((s) => {
    s.food = n;
  });
});
