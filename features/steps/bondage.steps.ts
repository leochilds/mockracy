import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { EVENT_BY_ID, defenceStrength, raidStrength, raidWeight } from '../../src/content/events';
import { POLICY_BY_ID } from '../../src/content/policies';
import { coolEnmity } from '../../src/sim/behaviour';
import { captives, migration } from '../../src/sim/demography';
import { avg, isAdult, isNewcomer, isSlave, person, policyCost, trialChance, type GameState } from '../../src/sim';
import type { GameWorld } from '../support/world';
import { withCtx } from './people.steps';

const count = (s: GameState, status: string) => s.people.filter((p) => p.status === status).length;

When('{int} captive(s) is/are brought in', function (this: GameWorld, n: number) {
  withCtx(this, (ctx) => {
    captives(ctx, n);
  });
});

Then('the tribe has {int} slave(s)', function (this: GameWorld, n: number) {
  assert.equal(count(this.state, 'slave'), n);
});
Then('the tribe has at least {int} slave(s)', function (this: GameWorld, n: number) {
  assert.ok(count(this.state, 'slave') >= n, `has ${count(this.state, 'slave')}`);
});
Then('the tribe has {int} newcomer(s)', function (this: GameWorld, n: number) {
  assert.equal(count(this.state, 'newcomer'), n);
});

Then('the authority cost of enacting {string} is unchanged', function (this: GameWorld, id: string) {
  assert.equal(policyCost(this.state, POLICY_BY_ID[id]), this.notes.cost);
});

Given('the strength of the tribe is noted', function (this: GameWorld) {
  this.notes.strength = defenceStrength(this.state);
});
Then('the strength of the tribe is unchanged', function (this: GameWorld) {
  assert.equal(defenceStrength(this.state), this.notes.strength);
});
Then('the strength of the tribe has grown', function (this: GameWorld) {
  assert.ok(defenceStrength(this.state) > this.notes.strength);
});

Then('every slave handed over everything they gathered', function (this: GameWorld) {
  const f = this.seen.find((x) => x.type === 'slave_labour');
  assert.ok(f, 'no slave labour was recorded');
  const working = this.state.people.filter((p) => isSlave(p) && isAdult(p));
  assert.ok(working.length > 0 && working.every((p) => f.who!.includes(p.id)));
});

Then('slaves are hungrier than free people', function (this: GameWorld) {
  const owned = avg(this.state.people.filter(isSlave).map((p) => p.hunger));
  const free = avg(this.state.people.filter((p) => !isSlave(p)).map((p) => p.hunger));
  assert.ok(owned > free, `slaves ${owned}, free ${free}`);
});

function couple(world: GameWorld, status: 'slave' | 'newcomer') {
  world.edit((s) => {
    const w = s.people.find((p) => p.sex === 'f' && p.partnerId != null && p.id !== s.leaderId && p.partnerId !== s.leaderId)!;
    const m = person(s, w.partnerId)!;
    w.status = m.status = status;
    w.boundSince = m.boundSince = s.quarter;
    world.notes.mother = w.id;
    world.notes.father = m.id;
  });
}
Given('a slave couple', function (this: GameWorld) {
  couple(this, 'slave');
});
Given('a newcomer couple', function (this: GameWorld) {
  couple(this, 'newcomer');
});

Given('{string} replaces {string}', function (this: GameWorld, a: string, b: string) {
  this.edit((s) => {
    s.policies = s.policies.filter((p) => p !== b).concat(a);
  });
});

Then('the person before is likelier to pass the trial than that person', function (this: GameWorld) {
  assert.ok(trialChance(person(this.state, this.notes.previous)!) > trialChance(person(this.state, this.subject)!));
});

Then('strangers are less likely to come under {string} than under {string}', function (this: GameWorld, a: string, b: string) {
  // Count arrivals over the same seasons under each rule.
  const joined = (policy: string) => {
    let total = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      this.start(seed);
      this.act({ type: 'ChooseGovernance', form: 'leader' });
      this.edit((s) => {
        s.policies = s.policies.filter((p) => p !== 'joiners_are_members' && p !== 'wary').concat(policy, 'welcome');
      });
      this.keepFood = 200;
      this.seen = [];
      this.pass(40);
      total += this.seen.filter((f) => f.type === 'joined').reduce((n, f) => n + (f.who?.length ?? 0), 0);
    }
    return total;
  };
  const under = joined(a);
  const open = joined(b);
  assert.ok(under < open, `${under} under ${a}, ${open} under ${b}`);
});

// ---- Enemies ----

Given('the enmity of the neighbours is noted', function (this: GameWorld) {
  this.notes.enmity = this.state.enmity;
});
Then('the enmity of the neighbours has risen', function (this: GameWorld) {
  assert.ok(this.state.enmity > this.notes.enmity, `was ${this.notes.enmity}, is ${this.state.enmity}`);
});
Given("the neighbours' enmity is {int}", function (this: GameWorld, n: number) {
  this.edit((s) => {
    s.enmity = n;
  });
});
Then("the neighbours' enmity is less than {int}", function (this: GameWorld, n: number) {
  assert.ok(this.state.enmity < n, `is ${this.state.enmity}`);
});
Then("the neighbours' enmity is greater than {int}", function (this: GameWorld, n: number) {
  assert.ok(this.state.enmity > n, `is ${this.state.enmity}`);
});
Given('the likelihood of a raid is noted', function (this: GameWorld) {
  this.notes.raid = raidWeight(this.state);
});
Then('a raid is more likely than was noted', function (this: GameWorld) {
  assert.ok(EVENT_BY_ID.rival_raid.weight(this.state) > this.notes.raid);
});
Then('raiders come stronger at enmity {int} than at enmity {int}', function (this: GameWorld, a: number, b: number) {
  assert.ok(raidStrength({ ...this.state, enmity: a }) > raidStrength({ ...this.state, enmity: b }));
});

When('hungry households decide whether to stay', function (this: GameWorld) {
  withCtx(this, (ctx) => {
    ctx.s.facts = ctx.facts = [];
    for (let i = 0; i < 4; i++) migration(ctx);
  });
  this.seen.push(...this.state.facts);
});

Then("after {int} quiet seasons the neighbours' enmity is lower with {string} than without", function (this: GameWorld, n: number, id: string) {
  const settle = (policies: string[]) => {
    const s = structuredClone(this.state);
    s.policies = policies;
    for (let i = 0; i < n; i++) coolEnmity(s);
    return s.enmity;
  };
  const without = settle(this.state.policies);
  const withIt = settle([...this.state.policies, id]);
  assert.ok(withIt < without && without < this.state.enmity, `with ${withIt}, without ${without}`);
});
