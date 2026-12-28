import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { die } from '../../src/sim/demography';
import { assignRoles } from '../../src/sim/economy';
import { ELDER_AGE, clansBySize, isAdult, isSlave, isSpecialist, openSave, person, practise, type GameState, type Person } from '../../src/sim';
import { deepFreeze, type GameWorld } from '../support/world';
import { withCtx } from './people.steps';

const specialists = (s: GameState) => s.people.filter(isSpecialist);
const workers = (s: GameState) => s.people.filter((p) => isAdult(p) && p.age < ELDER_AGE);
let noted: number[] = [];
let parent = 0;

When('work is shared out', function (this: GameWorld) {
  withCtx(this, (ctx) => assignRoles(ctx));
});

Then('nobody is a specialist', function (this: GameWorld) {
  assert.equal(specialists(this.state).length, 0);
});

Then('someone is a {string}', function (this: GameWorld, role: string) {
  assert.ok(this.state.people.some((p) => p.role === role), `roles: ${[...new Set(this.state.people.map((p) => p.role))].join(', ')}`);
});

Then('nobody is a {string}', function (this: GameWorld, role: string) {
  assert.ok(!this.state.people.some((p) => p.role === role));
});

Then('no more than {int} in every 100 workers are specialists', function (this: GameWorld, n: number) {
  const s = this.state;
  assert.ok(specialists(s).length >= 3);
  assert.ok(specialists(s).length <= (workers(s).length * n) / 100, `${specialists(s).length} of ${workers(s).length}`);
});

Then('exactly {int} people are specialists', function (this: GameWorld, n: number) {
  assert.equal(specialists(this.state).length, n);
});

Then('no slave is a specialist', function (this: GameWorld) {
  assert.ok(specialists(this.state).length > 0);
  assert.ok(!specialists(this.state).some(isSlave));
});

Given('the specialists are noted', function (this: GameWorld) {
  noted = specialists(this.state).map((p) => p.id);
  assert.ok(noted.length > 0);
});

Then('the specialists are the same people', function (this: GameWorld) {
  assert.deepEqual(specialists(this.state).map((p) => p.id), noted);
});

When('the specialists work for {int} season(s)', function (this: GameWorld, n: number) {
  withCtx(this, (ctx) => {
    ctx.s.facts = ctx.facts = [];
    for (let i = 0; i < n; i++) {
      practise(ctx);
      for (const p of ctx.s.people) if (!isAdult(p)) p.age += 1;
    }
  });
  this.seen.push(...this.state.facts);
});

Then('every specialist has a skill of at least {int}', function (this: GameWorld, n: number) {
  assert.ok(specialists(this.state).every((p) => p.skill >= n), specialists(this.state).map((p) => p.skill).join(','));
});

When('every specialist has a skill of {int}', function (this: GameWorld, n: number) {
  this.edit((s) => {
    for (const p of specialists(s)) p.skill = n;
  });
});

Then('every specialist holds wealth', function (this: GameWorld) {
  assert.ok(specialists(this.state).every((p) => p.wealth >= 0.5), specialists(this.state).map((p) => p.wealth).join(','));
});

Given('the materials are noted', function (this: GameWorld) {
  this.notes.materials = this.state.materials;
});

Then('the materials have grown', function (this: GameWorld) {
  assert.ok(this.state.materials > this.notes.materials);
});

const brought = (world: GameWorld) => world.state.facts.find((f) => f.type === 'traders')?.amount ?? 0;

Then('what the traders brought is noted', function (this: GameWorld) {
  this.notes.brought = brought(this);
  assert.ok(this.notes.brought > 0);
});

Then('the traders brought more than was noted', function (this: GameWorld) {
  assert.ok(brought(this) > this.notes.brought * 1.3, `${brought(this)} against ${this.notes.brought}`);
});

function withChild(s: GameState, age: number, skill: number | null): Person {
  const maker = s.people.find((p) => p.role === 'toolmaker')!;
  if (skill != null) maker.skill = skill;
  // Someone of the right age, with no craft and no other parent at a craft, becomes their child.
  const child = s.people.find((p) => Math.abs(p.age - age * 4) <= 8 && !isSpecialist(p) && !isSlave(p) && p.id !== maker.partnerId && p.id !== s.leaderId && !s.clans.some((c) => c.headId === p.id))!;
  assert.ok(child, 'nobody of that age');
  child.age = age * 4;
  child.motherId = maker.sex === 'f' ? maker.id : null;
  child.fatherId = maker.sex === 'm' ? maker.id : null;
  child.craft = null;
  child.skill = 0;
  parent = maker.id;
  return child;
}

Given('a toolmaker of skill {int} has a child of {int}', function (this: GameWorld, skill: number, age: number) {
  this.edit((s) => {
    this.subject = withChild(s, age, skill).id;
  });
});

Then('that child knows the craft of {string}', function (this: GameWorld, craft: string) {
  assert.equal(person(this.state, this.subject)!.craft, craft);
});

Then('that child has a skill between {int} and {int}', function (this: GameWorld, lo: number, hi: number) {
  const v = person(this.state, this.subject)!.skill;
  assert.ok(v >= lo && v <= hi, `skill ${v}`);
});

Given('a toolmaker has a grown child who learned the craft', function (this: GameWorld) {
  this.edit((s) => {
    const child = withChild(s, 22, 70);
    child.craft = 'toolmaker';
    child.skill = 20;
    child.role = 'forage';
    this.subject = child.id;
  });
});

When('that toolmaker dies', function (this: GameWorld) {
  withCtx(this, (ctx) => die(ctx, person(ctx.s, parent)!, 'illness'));
});

Then('that child is a {string}', function (this: GameWorld, role: string) {
  assert.equal(person(this.state, this.subject)!.role, role);
});

Given('every toolmaker is of the largest clan', function (this: GameWorld) {
  // Work is shared out with only the largest clan able to take the craft, then with everyone.
  const top = clansBySize(this.state)[0].id;
  this.notes.clan = top;
  this.edit((s) => {
    for (const p of s.people) if (p.clan !== top) p.status = p.status === 'free' ? 'newcomer' : p.status;
  });
  withCtx(this, (ctx) => assignRoles(ctx));
  this.edit((s) => {
    for (const p of s.people) if (p.status === 'newcomer' && p.clan != null) p.status = 'free';
    // The others are better suited by nature, so only custom keeps them out.
    for (const p of s.people) if (p.clan !== top) Object.assign(p.nature, { curiosity: 95, industry: 95 });
  });
  assert.ok(this.state.people.some((p) => p.role === 'toolmaker'));
  assert.ok(this.state.people.filter((p) => p.role === 'toolmaker').every((p) => p.clan === top));
});

When('a toolmaker dies', function (this: GameWorld) {
  withCtx(this, (ctx) => die(ctx, ctx.s.people.find((p) => p.role === 'toolmaker')!, 'illness'));
});

Then('every {string} is of the largest clan', function (this: GameWorld, role: string) {
  const at = this.state.people.filter((p) => p.role === role);
  assert.ok(at.length > 0);
  assert.ok(at.every((p) => p.clan === this.notes.clan));
});

Given('a third of the workers do not gather', function (this: GameWorld) {
  this.edit((s) => {
    const all = workers(s);
    let idle = all.filter((p) => isSpecialist(p) || p.role === 'guard' || p.role === 'craft').length;
    for (const p of all) {
      if (idle >= all.length * 0.36) break;
      if (isSpecialist(p) || p.role === 'guard' || p.role === 'craft') continue;
      p.role = 'craft';
      idle++;
    }
  });
});

Given('the game is saved without crafts, as an older version would', function (this: GameWorld) {
  const old = JSON.parse(JSON.stringify(this.state));
  delete old.crafts;
  for (const p of old.people) {
    delete p.craft;
    delete p.skill;
  }
  const stored = JSON.stringify({ game: 'mockracy', version: 2, seed: this.seed, earlier: 0, base: null, actions: this.actions, state: old });
  this.state = deepFreeze(openSave(stored).state);
});
