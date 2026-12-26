import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { arrivals, bearChild } from '../../src/sim/demography';
import { openRng } from '../../src/sim/rng';
import { blankPerson } from '../../src/sim/setup';
import { avg, expressed, isAdult, person, years, zeroTraits, type Ctx, type GameState, type Person, type TraitName } from '../../src/sim';
import type { GameWorld } from '../support/world';

export const trait = (name: string) => name.toLowerCase() as TraitName;

/** Run a rule directly on a copy of the state, for scenarios about a single rule. */
export function withCtx(world: GameWorld, run: (ctx: Ctx) => void) {
  world.edit((s: GameState) => {
    const ctx: Ctx = { s, rng: openRng(s.rng), facts: s.facts };
    run(ctx);
    s.rng = ctx.rng.state;
  });
}

function firstCouple(s: GameState): [Person, Person] {
  const w = s.people.find((p) => p.sex === 'f' && p.partnerId != null && years(p) < 35 && p.id !== s.leaderId)!;
  return [w, s.people.find((p) => p.id === w.partnerId)!];
}

function addSubject(this: GameWorld, age: number, t: string, value: number) {
  this.notes.previous = this.subject;
  this.edit((s) => {
    const nature = zeroTraits();
    for (const k of Object.keys(nature) as TraitName[]) nature[k] = 50;
    nature[trait(t)] = value;
    const p = blankPerson(s.nextId++, 'f', age * 4, nature, 'Subject');
    s.people.push(p);
    this.subject = p.id;
  });
}

Given('a(n) child/adult/elder aged {int} with natural {word} {int}', addSubject);
Given('a(n) child/adult/elder aged {int} with natural {word} {int} called {string}', function (this: GameWorld, age: number, t: string, value: number, _name: string) {
  addSubject.call(this, age, t, value);
});

Given("that person's parents both have natural {word} {int}", function (this: GameWorld, t: string, value: number) {
  this.edit((s) => {
    const [w, m] = firstCouple(s);
    w.nature[trait(t)] = value;
    m.nature[trait(t)] = value;
    const p = person(s, this.subject)!;
    p.motherId = w.id;
    p.fatherId = m.id;
  });
});

Given('a couple who both have natural {word} {int}', function (this: GameWorld, t: string, value: number) {
  this.edit((s) => {
    const [w, m] = firstCouple(s);
    w.nature[trait(t)] = value;
    m.nature[trait(t)] = value;
    this.notes.mother = w.id;
    this.notes.father = m.id;
  });
});

Given('everyone in the tribe has natural {word} {int}', function (this: GameWorld, t: string, value: number) {
  this.edit((s) => {
    for (const p of s.people) p.nature[trait(t)] = value;
  });
});

Given('everyone in the tribe has approval {int}', function (this: GameWorld, value: number) {
  this.edit((s) => {
    for (const p of s.people) p.approval = value;
  });
});

Given('everyone in the tribe has fear {int}', function (this: GameWorld, value: number) {
  this.edit((s) => {
    for (const p of s.people) p.fear = value;
  });
});

const born: Record<string, number[]> = {};

When('they have {int} children', function (this: GameWorld, n: number) {
  const ids: number[] = [];
  withCtx(this, (ctx) => {
    for (let i = 0; i < n; i++) ids.push(bearChild(ctx, person(ctx.s, this.notes.mother)!, person(ctx.s, this.notes.father)!).id);
  });
  born.children = ids;
});

When('{int} strangers arrive', function (this: GameWorld, n: number) {
  const ids: number[] = [];
  withCtx(this, (ctx) => {
    while (ids.length < n) ids.push(...arrivals(ctx, 1).map((p) => p.id));
  });
  born.strangers = ids;
});

const group = (world: GameWorld, key: string) => born[key].map((id) => person(world.state, id)!);

Then("the children's average natural {word} is greater than {int}", function (this: GameWorld, t: string, value: number) {
  const mean = avg(group(this, 'children').map((p) => p.nature[trait(t)]));
  assert.ok(mean > value, `average is ${mean}`);
});

Then('the children do not all have the same natural {word}', function (this: GameWorld, t: string) {
  assert.ok(new Set(group(this, 'children').map((p) => p.nature[trait(t)])).size > 1);
});

Then("the strangers' average natural {word} is less than {int}", function (this: GameWorld, t: string, value: number) {
  const mean = avg(group(this, 'strangers').map((p) => p.nature[trait(t)]));
  assert.ok(mean < value, `average is ${mean}`);
});

Then("that person's natural {word} is still {int}", function (this: GameWorld, t: string, value: number) {
  assert.equal(person(this.state, this.subject)!.nature[trait(t)], value);
});

Then("that person's expressed {word} is greater than {int}", function (this: GameWorld, t: string, value: number) {
  const v = expressed(person(this.state, this.subject)!, trait(t));
  assert.ok(v > value, `expressed is ${v}`);
});

Then("that person's expressed {word} is less than {int}", function (this: GameWorld, t: string, value: number) {
  const v = expressed(person(this.state, this.subject)!, trait(t));
  assert.ok(v < value, `expressed is ${v}`);
});

Then('that person is {int} years old', function (this: GameWorld, n: number) {
  assert.equal(years(person(this.state, this.subject)!), n);
});

Then('that person is an adult', function (this: GameWorld) {
  assert.ok(isAdult(person(this.state, this.subject)!));
});

Then('that person is no longer in the tribe', function (this: GameWorld) {
  assert.equal(person(this.state, this.subject), undefined);
});

Then('that person is still in the tribe', function (this: GameWorld) {
  assert.ok(person(this.state, this.subject));
});

Then('the children are slaves', function (this: GameWorld) {
  assert.ok(group(this, 'children').every((p) => p.status === 'slave'));
});

Then('the children are free', function (this: GameWorld) {
  assert.ok(group(this, 'children').every((p) => p.status === 'free'));
});

Then('the strangers are members', function (this: GameWorld) {
  assert.ok(group(this, 'strangers').every((p) => p.status === 'free'));
});

Then('the strangers are newcomers', function (this: GameWorld) {
  assert.ok(group(this, 'strangers').every((p) => p.status === 'newcomer'));
});
