import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { EVENT_BY_ID } from '../../src/content/events';
import { arrivals } from '../../src/sim/demography';
import { tabooHold } from '../../src/sim/behaviour';
import { checkEndings, holdVote } from '../../src/sim/endings';
import { leaderKilled } from '../../src/sim/politics';
import { triggerEvent } from '../../src/sim/events';
import { adults, person, TRAITS, type TraitName } from '../../src/sim';
import type { GameWorld } from '../support/world';
import { withCtx } from './people.steps';

Given('a settled tribe keeping herds with a palisade', function (this: GameWorld) {
  this.start(42);
  this.act({ type: 'ChooseGovernance', form: 'elder' });
  this.edit((s) => {
    s.policies = s.policies.filter((p) => p !== 'roaming').concat(['permanent_settlement', 'herds', 'palisade']);
    s.herd = 10;
  });
});

Given('the herd is {int} animals', function (this: GameWorld, n: number) {
  this.edit((s) => {
    s.herd = n;
  });
});

Then('the herd is still {int} animals', function (this: GameWorld, n: number) {
  assert.equal(this.state.herd, n);
});

Given('the population is noted', function (this: GameWorld) {
  this.notes.population = this.state.people.length;
});

Given('approval is held at {int}', function (this: GameWorld, n: number) {
  this.holdApproval = n;
  this.edit((s) => {
    for (const p of s.people) p.approval = n;
  });
});

Given('{string} and {string} are in force', function (this: GameWorld, a: string, b: string) {
  this.edit((s) => {
    s.policies.push(a, b);
  });
});

Given('only {int} people remain', function (this: GameWorld, n: number) {
  this.edit((s) => {
    const keep = new Set(adults(s).slice(0, n).map((p) => p.id));
    s.people = s.people.filter((p) => keep.has(p.id));
    for (const p of s.people) if (p.partnerId != null && !keep.has(p.partnerId)) p.partnerId = null;
    s.leaderId = s.people[0].id;
  });
});

Given('the tribe is a settled village of {int} with full stores', function (this: GameWorld, n: number) {
  withCtx(this, (ctx) => {
    const { s } = ctx;
    s.policies = s.policies.filter((p) => p !== 'roaming').concat(['permanent_settlement', 'crops', 'food_stores', 'fishing', 'seed_saving', 'closed']).filter((p) => p !== 'wary');
    while (s.people.length < n) arrivals(ctx, 1);
    for (const p of s.people) p.approval = 70;
    s.food = 5000;
  });
  this.keepFood = 5000;
});

When('the event {string} occurs', function (this: GameWorld, id: string) {
  withCtx(this, (ctx) => {
    ctx.s.facts = ctx.facts = [];
    triggerEvent(ctx, id);
  });
  this.seen.push(...this.state.facts);
});

When('raiders of strength {int} attack', function (this: GameWorld, strength: number) {
  withCtx(this, (ctx) => triggerEvent(ctx, 'rival_raid', { strength }));
});

When('a challenger comes forward', function (this: GameWorld) {
  withCtx(this, (ctx) => {
    const who = adults(ctx.s).find((p) => p.id !== ctx.s.leaderId && p.partnerId !== ctx.s.leaderId)!;
    triggerEvent(ctx, 'challenger', { who: who.id });
  });
});

When('the player picks option {int}', function (this: GameWorld, n: number) {
  this.act({ type: 'ResolveEvent', choice: n - 1 });
});

When('the assembly votes', function (this: GameWorld) {
  withCtx(this, (ctx) => {
    ctx.s.facts = ctx.facts = [];
    if (holdVote(ctx) < 0.5) ctx.s.ending = { kind: 'voted_out', quarter: ctx.s.quarter, text: 'Voted out.' };
    checkEndings(ctx, false);
  });
});

Then('the herd is fewer than {int} animals', function (this: GameWorld, n: number) {
  assert.ok(this.state.herd < n, `herd is ${this.state.herd}`);
});

Then('the population has grown', function (this: GameWorld) {
  assert.ok(this.state.people.length > this.notes.population);
});

Then('the population has shrunk', function (this: GameWorld) {
  assert.ok(this.state.people.length < this.notes.population);
});

Then('the population is unchanged', function (this: GameWorld) {
  assert.equal(this.state.people.length, this.notes.population);
});

Then('the tribe has {int} materials left', function (this: GameWorld, n: number) {
  assert.equal(this.state.materials, n);
});

Then('the wild game is greater than {int}', function (this: GameWorld, n: number) {
  assert.ok(this.state.game > n, `game is ${this.state.game}`);
});

Then('the game has ended with {string}', function (this: GameWorld, kind: string) {
  assert.equal(this.state.ending?.kind, kind, `phase ${this.state.phase}, quarter ${this.state.quarter}`);
  assert.equal(this.state.phase, 'ended');
});

Then('the game has ended with {string} or {string}', function (this: GameWorld, a: string, b: string) {
  assert.ok([a, b].includes(this.state.ending?.kind ?? ''), `ending: ${this.state.ending?.kind}`);
});

Then('the game has not ended with {string}', function (this: GameWorld, kind: string) {
  assert.notEqual(this.state.ending?.kind, kind);
});

Then('the phase is not {string}', function (this: GameWorld, phase: string) {
  assert.notEqual(this.state.phase, phase);
});

Then('the event {string} cannot happen', function (this: GameWorld, id: string) {
  assert.equal(EVENT_BY_ID[id].weight(this.state), 0);
});

Then('the event {string} can happen', function (this: GameWorld, id: string) {
  assert.ok(EVENT_BY_ID[id].weight(this.state) > 0);
});

Then('no {string} fact about {string} was recorded along the way', function (this: GameWorld, type: string, ref: string) {
  assert.ok(!this.seen.some((f) => f.type === type && f.ref === ref));
});

Given('fear is held at {int}', function (this: GameWorld, n: number) {
  this.holdFear = n;
  this.edit((s) => {
    for (const p of s.people) p.fear = n;
  });
});

Given('the leader has natural {word} {int}', function (this: GameWorld, t: string, value: number) {
  const trait = t.toLowerCase() as TraitName;
  assert.ok(TRAITS.includes(trait));
  this.edit((s) => {
    const leader = person(s, s.leaderId)!;
    leader.nature[trait] = value;
    leader.nurture[trait] = 0;
  });
});

Given('the leader is noted', function (this: GameWorld) {
  this.notes.leader = this.state.leaderId!;
});

Given('the tribe has grown to {int} people', function (this: GameWorld, n: number) {
  withCtx(this, (ctx) => {
    while (ctx.s.people.length < n) arrivals(ctx, 1);
  });
});

When('an assassin kills the leader', function (this: GameWorld) {
  withCtx(this, (ctx) => {
    ctx.s.facts = ctx.facts = [];
    const killer = adults(ctx.s).find((p) => p.id !== ctx.s.leaderId && p.partnerId !== ctx.s.leaderId)!;
    leaderKilled(ctx, killer);
    checkEndings(ctx, false);
  });
  this.seen.push(...this.state.facts);
});

Then('the tribe has a different leader', function (this: GameWorld) {
  assert.notEqual(this.state.leaderId, this.notes.leader);
  assert.ok(person(this.state, this.state.leaderId));
});

Then('the tribe has the same leader', function (this: GameWorld) {
  assert.equal(this.state.leaderId, this.notes.leader);
});

Then('the old leader is dead', function (this: GameWorld) {
  assert.equal(person(this.state, this.notes.leader), undefined);
});

Then('an {string} fact about {string} or {string} was recorded along the way', function (this: GameWorld, type: string, a: string, b: string) {
  assert.ok(this.seen.some((f) => f.type === type && (f.ref === a || f.ref === b)));
});

Then('a taboo would hold back {int}% of the violence of those who respect it', function (this: GameWorld, pct: number) {
  assert.equal(Math.round(tabooHold(this.state) * 100), pct);
});

Given('the tribe has the right of challenge', function (this: GameWorld) {
  this.edit((s) => {
    s.policies.push('right_of_challenge');
  });
});

Given('the next season is spring', function (this: GameWorld) {
  this.edit((s) => {
    s.quarter = 3;
  });
});

When('a rival steps into the ring', function (this: GameWorld) {
  withCtx(this, (ctx) => {
    const who = adults(ctx.s).find((p) => p.id !== ctx.s.leaderId && p.partnerId !== ctx.s.leaderId)!;
    triggerEvent(ctx, 'ring', { who: who.id });
  });
});

Then('the event {string} is waiting', function (this: GameWorld, id: string) {
  assert.equal(this.state.pendingEvent?.id, id);
});

Then('the event {string} is not waiting', function (this: GameWorld, id: string) {
  assert.notEqual(this.state.pendingEvent?.id, id);
});

Then('the old leader is still in the tribe', function (this: GameWorld) {
  assert.ok(person(this.state, this.notes.leader));
});

Then('no challenge can come for {int} quarters', function (this: GameWorld, n: number) {
  assert.equal(this.state.challengeRest - this.state.quarter, n);
});
