import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { bearChild } from '../../src/sim/demography';
import { demands } from '../../src/sim/demands';
import { holdClanFeast } from '../../src/sim/economy';
import { policyFeeling } from '../../src/sim/politics';
import {
  clanById, clanMembers, clansBySize, isAdult, isFree, measureWealth, members, person, removePeople, type GameState, type Person,
} from '../../src/sim';
import type { GameWorld } from '../support/world';
import { withCtx } from './people.steps';

const largest = (s: GameState) => clansBySize(s)[0];
const flat = (p: Person) => {
  for (const t of Object.keys(p.nature) as (keyof Person['nature'])[]) {
    p.nature[t] = 50;
    p.nurture[t] = 0;
  }
};

// One clan fierce and everyone else mild and alike: what the fierce want, only they want.
Given('only the largest clan is fierce', function (this: GameWorld) {
  this.edit((s) => {
    const id = largest(s).id;
    this.notes.clan = id;
    for (const p of s.people) {
      flat(p);
      const fierce = p.clan === id;
      Object.assign(p.nature, { aggression: fierce ? 92 : 8, boldness: fierce ? 92 : 8, cooperation: fierce ? 8 : 92 });
    }
  });
});

function look(world: GameWorld) {
  withCtx(world, (ctx) => {
    ctx.s.facts = ctx.facts = [];
    demands(ctx);
  });
  world.seen.push(...world.state.facts);
}

When('the village is next asked for something', function (this: GameWorld) {
  this.edit((s) => {
    s.demand = null;
    s.demandRest = s.quarter;
  });
  look(this);
});

When('the asks are looked at again', function (this: GameWorld) {
  look(this);
});

Then('the largest clan is asking for a change of its own', function (this: GameWorld) {
  const d = this.state.demand;
  assert.ok(d, 'nothing is being asked');
  assert.equal(d.clan, this.notes.clan);
});

Then('the head of the largest clan speaks for it', function (this: GameWorld) {
  assert.equal(this.state.demand!.by, clanById(this.state, this.notes.clan)!.headId);
});

Then('no clan is asking for anything', function (this: GameWorld) {
  assert.equal(this.state.demand?.clan ?? null, null, JSON.stringify(this.state.demand));
});

Given('only {int} grown members of the largest clan remain', function (this: GameWorld, n: number) {
  this.edit((s) => {
    const kin = clanMembers(s, this.notes.clan).filter((p) => p.id !== s.leaderId);
    removePeople(s, kin.slice(n).map((p) => p.id));
  });
});

When('the player does what was asked', function (this: GameWorld) {
  const d = this.state.demand!;
  this.act({ type: d.kind === 'enact' ? 'EnactPolicy' : 'RepealPolicy', id: d.policy });
  assert.ok(!this.state.facts.some((f) => f.type === 'rejected'), this.state.facts.map((f) => f.text).join(' '));
});

When('a year passes with the ask unanswered', function (this: GameWorld) {
  for (let i = 0; i < 5 && this.state.demand; i++) {
    this.edit((s) => void (s.quarter += 1));
    look(this);
  }
});

// ---- Patience ----

Then('the largest clan has been aggrieved for {int} season(s)', function (this: GameWorld, n: number) {
  assert.equal(largest(this.state).sore, n);
});

Given('the largest clan has held a grievance for {int} seasons', function (this: GameWorld, n: number) {
  this.edit((s) => {
    const c = largest(s);
    c.grievance = 80;
    c.sore = n;
    c.wrongs = [{ text: 'an old wrong', quarter: s.quarter - n }];
    this.notes.clan = c.id;
    this.notes.clans = s.clans.length;
  });
});

Given(/^the people of the largest clan are (timid|bold)$/, function (this: GameWorld, how: string) {
  this.edit((s) => {
    for (const p of s.people.filter((q) => q.clan === largest(s).id)) {
      Object.assign(p.nature, { boldness: how === 'bold' ? 85 : 20, aggression: how === 'bold' ? 80 : 20 });
      Object.assign(p.nurture, { boldness: 0, aggression: 0 });
    }
  });
});

Given('the number of clans is noted', function (this: GameWorld) {
  this.notes.clans = this.state.clans.length;
});

Then('the population has fallen by at least {int}', function (this: GameWorld, n: number) {
  assert.ok(this.state.people.length <= this.notes.population - n, `${this.state.people.length} from ${this.notes.population}`);
});

Then('the population is as noted', function (this: GameWorld) {
  assert.equal(this.state.people.length, this.notes.population);
});

Then('the challenger is of the largest clan', function (this: GameWorld) {
  const e = this.state.pendingEvent!;
  assert.equal(e.id, 'clan_challenger');
  assert.equal(person(this.state, e.data.who)!.clan, this.notes.clan);
});

// ---- Clan policies ----

Given('{string} is how descent is counted', function (this: GameWorld, id: string) {
  this.edit((s) => {
    s.policies = s.policies.filter((p) => p !== 'descent_mother' && p !== 'descent_father').concat(id);
  });
});

When('a child is born to parents of different clans', function (this: GameWorld) {
  withCtx(this, (ctx) => {
    const { s } = ctx;
    const mother = s.people.find((p) => p.sex === 'f' && p.clan != null && isAdult(p) && person(s, p.partnerId)?.clan != null)!;
    const father = person(s, mother.partnerId)!;
    if (father.clan === mother.clan) father.clan = s.clans.find((c) => c.id !== mother.clan)!.id;
    this.notes.father = mother.partnerId!;
    this.subject = bearChild(ctx, mother, person(s, mother.partnerId)!).id;
  });
});

Then("that child belongs to its father's clan", function (this: GameWorld) {
  const child = person(this.state, this.subject)!;
  assert.equal(child.clan, person(this.state, this.notes.father)!.clan);
});

let couples = new Set<string>();
const pairsOf = (s: GameState) => s.people.filter((p) => p.sex === 'f' && p.partnerId != null && p.clan != null && person(s, p.partnerId)?.clan != null).map((p) => [p, person(s, p.partnerId)!] as const);

Given('the couples are noted', function (this: GameWorld) {
  couples = new Set(pairsOf(this.state).map(([w, m]) => `${w.id}:${m.id}`));
});

Given('{int} couples of the clans are parted', function (this: GameWorld, n: number) {
  this.edit((s) => {
    for (const [w, m] of pairsOf(s).filter(([a, b]) => a.age < 40 * 4 && b.age < 45 * 4 && a.id !== s.leaderId && b.id !== s.leaderId).slice(0, n)) {
      w.partnerId = null;
      m.partnerId = null;
    }
  });
});

const fresh = (s: GameState) => pairsOf(s).filter(([w, m]) => !couples.has(`${w.id}:${m.id}`));

Then('every new couple within the clans is between two clans', function (this: GameWorld) {
  const made = fresh(this.state);
  assert.ok(made.length >= 3, `only ${made.length} new couples`);
  assert.ok(made.every(([w, m]) => w.clan !== m.clan));
});

Then('most new couples within the clans are inside one clan', function (this: GameWorld) {
  const made = fresh(this.state);
  assert.ok(made.length >= 3, `only ${made.length} new couples`);
  const inside = made.filter(([w, m]) => w.clan === m.clan).length;
  assert.ok(inside > made.length * 0.5, `${inside} of ${made.length}`);
});

Then('every member belongs to a clan', function (this: GameWorld) {
  const out = members(this.state).filter((p) => p.clan == null);
  assert.equal(out.length, 0, `${out.length} without a clan`);
});

const wealthOf = (s: GameState, clan: number) => clanMembers(s, clan).reduce((a, p) => a + p.wealth, 0) / clanMembers(s, clan).length;

Then('the largest clan holds less wealth than the second largest', function (this: GameWorld) {
  const [a, b] = clansBySize(this.state);
  assert.ok(wealthOf(this.state, a.id) < wealthOf(this.state, b.id), `${wealthOf(this.state, a.id)} against ${wealthOf(this.state, b.id)}`);
});

Then('the bad blood between the two largest clans is above {int}', function (this: GameWorld, n: number) {
  const [a, b] = clansBySize(this.state);
  const level = this.state.feuds[`${Math.min(a.id, b.id)}:${Math.max(a.id, b.id)}`] ?? 0;
  assert.ok(level > n, `bad blood ${level}`);
});

When('the village holds its feast of all clans', function (this: GameWorld) {
  withCtx(this, (ctx) => {
    ctx.s.facts = ctx.facts = [];
    holdClanFeast(ctx);
  });
  this.seen.push(...this.state.facts);
});

Then('the tribe has less than {int} food', function (this: GameWorld, n: number) {
  assert.ok(this.state.food < n);
});

Then('a clan other than the ruling clan has a grievance above {int}', function (this: GameWorld, n: number) {
  const s = this.state;
  assert.ok(s.clans.filter((c) => c.id !== s.rulingClan).every((c) => c.grievance > n), JSON.stringify(s.clans.map((c) => c.grievance)));
});

Then('a member of the ruling clan likes {string} more than a member of another clan', function (this: GameWorld, id: string) {
  const s = this.state;
  const inside = members(s).find((p) => p.clan === s.rulingClan)!;
  const outside = members(s).find((p) => p.clan != null && p.clan !== s.rulingClan)!;
  assert.ok(policyFeeling(inside, id, s) > policyFeeling(outside, id, s) + 5);
});

// ---- For the strengths and dangers of clans ----

Given('half of all couples are between two clans', function (this: GameWorld) {
  this.edit((s) => {
    const ids = s.clans.map((c) => c.id);
    pairsOf(s).forEach(([w, m], i) => {
      // Every couple is put inside one clan, then every other one across two.
      w.clan = m.clan;
      if (i % 2 === 0) w.clan = ids[(ids.indexOf(m.clan!) + 1) % ids.length];
    });
  });
});

Given('the largest clan is half the village', function (this: GameWorld) {
  this.edit((s) => {
    const top = largest(s).id;
    const all = s.people.filter((p) => p.clan != null && isFree(p));
    const others = all.filter((p) => p.clan !== top && !s.clans.some((c) => c.headId === p.id) && p.id !== s.leaderId);
    let inTop = all.length - all.filter((p) => p.clan !== top).length;
    for (const p of others) {
      if (inTop >= all.length / 2) break;
      p.clan = top;
      inTop++;
    }
  });
});

Given('the largest clan holds {int} wealth each while the rest hold {int}', function (this: GameWorld, much: number, little: number) {
  this.edit((s) => {
    const top = largest(s).id;
    for (const p of s.people) if (isAdult(p) && isFree(p)) p.wealth = p.clan === top ? much : little;
    measureWealth(s);
  });
});

Then('the largest clan remembers that it was not answered', function (this: GameWorld) {
  assert.match(clanById(this.state, this.notes.clan)!.wrongs[0].text, /not answered/);
});

When('the largest clan lets its grievance rest', function (this: GameWorld) {
  this.edit((s) => {
    largest(s).grievance = 5;
  });
});
