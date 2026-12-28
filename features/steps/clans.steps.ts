import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { castOut, violenceChance } from '../../src/sim/behaviour';
import { arrivals, bearChild, die, wed } from '../../src/sim/demography';
import { holdFeast } from '../../src/sim/economy';
import { triggerEvent } from '../../src/sim/events';
import { approvalTarget } from '../../src/sim/politics';
import {
  badBlood, clanBlow, clanById, clanMembers, clanPeople, clansBySize, isAdult, isFree, openSave, person, quarrels, stir, tendClans, wrong,
  type Clan, type GameState, type Person,
} from '../../src/sim';
import { deepFreeze, type GameWorld } from '../support/world';
import { withCtx } from './people.steps';

export const FORMS: Record<string, 'elder' | 'leader' | 'strongest'> = { 'the eldest': 'elder', 'a natural leader': 'leader', 'the strongest': 'strongest' };
const nth = (s: GameState, which: string): Clan => clansBySize(s)[which === 'largest' ? 0 : which === 'second largest' ? 1 : clansBySize(s).length - 1];
const top2 = (s: GameState) => clansBySize(s).slice(0, 2).map((c) => c.id) as [number, number];
let pair: [number, number] = [0, 0];
const grownOf = (s: GameState, clan: number, not?: number) => clanMembers(s, clan).filter((p) => p.id !== s.leaderId && p.id !== not).sort((a, b) => a.id - b.id);

/** Grow a tribe the way tribes grow (fed, settled, joined by households from outside) until it becomes a village. */
export function growVillage(world: GameWorld, seed: number, form: 'elder' | 'leader' | 'strongest', at: GameWorld['atVillage']) {
  world.start(seed);
  world.act({ type: 'ChooseGovernance', form });
  withCtx(world, (ctx) => {
    const { s } = ctx;
    s.policies = s.policies.filter((p) => p !== 'roaming').concat(['permanent_settlement', 'crops', 'food_stores', 'fishing', 'seed_saving']);
    while (s.people.length < 110) arrivals(ctx, 1);
    for (const p of s.people) p.approval = 70;
    s.food = 5000;
  });
  world.keepFood = 5000;
  world.atVillage = at;
  for (let i = 0; i < 80 && world.state.era === 'tribe'; i++) world.pass(1);
  assert.equal(world.state.era, 'village', `still a tribe of ${world.state.people.length}`);
  world.keepFood = undefined;
  world.edit((s) => {
    s.food = s.people.length * 3;
  });
  world.seen = world.seen.filter((f) => f.type === 'clans_founded');
}

// A village still under the government it had as a tribe: for what is true of villages however they are governed.
Given(/^a village with seed (\d+) ruled by (the eldest|a natural leader|the strongest)$/, function (this: GameWorld, seed: string, form: string) {
  growVillage(this, Number(seed), FORMS[form], 'keep');
});

Then('there are no clans', function (this: GameWorld) {
  assert.equal(this.state.clans.length, 0);
  assert.ok(this.state.people.every((p) => p.clan == null));
});

Then('there are between {int} and {int} clans', function (this: GameWorld, lo: number, hi: number) {
  assert.ok(this.state.clans.length >= lo && this.state.clans.length <= hi, `${this.state.clans.length} clans`);
});

Then("every member and every member's child belongs to a clan", function (this: GameWorld) {
  const s = this.state;
  const without = s.people.filter((p) => isFree(p) && p.clan == null);
  assert.equal(without.length, 0, `${without.length} of ${s.people.length} have no clan`);
  for (const p of s.people) if (p.clan != null) assert.ok(clanById(s, p.clan));
});

Then('every child living with its mother shares her clan', function (this: GameWorld) {
  const s = this.state;
  let seen = 0;
  for (const p of s.people) {
    const mother = person(s, p.motherId);
    if (isAdult(p) || !mother || !isFree(mother)) continue;
    seen++;
    assert.equal(p.clan, mother.clan, `${p.name} and ${mother.name}`);
  }
  assert.ok(seen > 10);
});

Then('every clan has at least {int} people', function (this: GameWorld, n: number) {
  for (const c of this.state.clans) assert.ok(clanPeople(this.state, c.id).length >= n, `${c.name}: ${clanPeople(this.state, c.id).length}`);
});

Then('every clan is headed by its oldest adult member', function (this: GameWorld) {
  const s = this.state;
  for (const c of s.clans) {
    const oldest = Math.max(...clanMembers(s, c.id).map((p) => p.age));
    assert.equal(person(s, c.headId)?.age, oldest, c.name);
  }
});

Then('every clan is named for the head it was founded under', function (this: GameWorld) {
  for (const c of this.state.clans) assert.ok(c.name.startsWith(c.founder), c.name);
  assert.equal(new Set(this.state.clans.map((c) => c.name)).size, this.state.clans.length);
});

Given('{int} adults are slaves', function (this: GameWorld, n: number) {
  this.edit((s) => {
    for (const p of s.people.filter((q) => isAdult(q) && q.id !== s.leaderId && q.partnerId == null).slice(0, n)) {
      p.status = 'slave';
      p.boundSince = s.quarter;
      p.fear = 90;
    }
  });
});

Then('no newcomer or slave belongs to a clan', function (this: GameWorld) {
  const outside = this.state.people.filter((p) => !isFree(p));
  assert.ok(outside.some((p) => p.status === 'slave'), 'no slaves to check');
  assert.ok(outside.some((p) => p.status === 'newcomer'), 'no newcomers to check');
  assert.ok(outside.every((p) => p.clan == null));
});

When('a child is born to a woman of a clan', function (this: GameWorld) {
  withCtx(this, (ctx) => {
    const { s } = ctx;
    const mother = s.people.find((p) => p.sex === 'f' && p.clan != null && isAdult(p) && person(s, p.partnerId) && person(s, p.partnerId)!.clan !== p.clan) ?? s.people.find((p) => p.sex === 'f' && p.clan != null && person(s, p.partnerId))!;
    this.subject = bearChild(ctx, mother, person(s, mother.partnerId)!).id;
  });
});

Then("that child belongs to its mother's clan", function (this: GameWorld) {
  const child = person(this.state, this.subject)!;
  assert.ok(child.clan != null);
  assert.equal(child.clan, person(this.state, child.motherId)!.clan);
});

Given('the head of the largest clan is noted', function (this: GameWorld) {
  this.subject = nth(this.state, 'largest').headId!;
  this.notes.clan = nth(this.state, 'largest').id;
});

When('that person dies', function (this: GameWorld) {
  withCtx(this, (ctx) => die(ctx, person(ctx.s, this.subject)!, 'old age'));
});

Then('the largest clan has a different head', function (this: GameWorld) {
  const c = clanById(this.state, this.notes.clan)!;
  assert.ok(c.headId != null && c.headId !== this.subject);
  assert.ok(person(this.state, c.headId));
});

Given('an unattached adult is partnered with someone of a clan', function (this: GameWorld) {
  withCtx(this, (ctx) => {
    const { s } = ctx;
    const single = s.people.find((p) => p.clan != null && isAdult(p) && isFree(p) && p.partnerId == null && p.sex === 'f')!;
    const [stranger] = arrivals(ctx, 1).filter((p) => isAdult(p));
    const m = stranger;
    if (m.partnerId != null) {
      const old = person(s, m.partnerId)!;
      old.partnerId = null;
    }
    m.status = 'free';
    m.clan = null;
    m.partnerId = single.id;
    single.partnerId = m.id;
    this.subject = m.id;
  });
});

Then("that person belongs to their partner's clan", function (this: GameWorld) {
  const p = person(this.state, this.subject)!;
  assert.ok(p.clan != null);
  assert.equal(p.clan, person(this.state, p.partnerId)!.clan);
});

Given('everyone of the smallest clan leaves', function (this: GameWorld) {
  this.notes.clans = this.state.clans.length;
  this.edit((s) => {
    const gone = nth(s, 'smallest').id;
    const ids = new Set(s.people.filter((p) => p.clan === gone && p.id !== s.leaderId).map((p) => p.id));
    for (const p of s.people) if (p.clan === gone && !ids.has(p.id)) p.clan = clansBySize(s)[0].id;
    s.people = s.people.filter((p) => !ids.has(p.id));
    for (const p of s.people) if (p.partnerId != null && ids.has(p.partnerId)) p.partnerId = null;
  });
});

Then('there is one clan fewer than before', function (this: GameWorld) {
  assert.equal(this.state.clans.length, this.notes.clans - 1);
});

let stored = '';
Given('the game is saved without clans, as an older version would', function (this: GameWorld) {
  const old = JSON.parse(JSON.stringify(this.state));
  delete old.clans;
  delete old.feuds;
  for (const p of old.people) delete p.clan;
  stored = JSON.stringify({ game: 'mockracy', version: 2, seed: this.seed, earlier: 0, base: null, actions: this.actions, state: old });
  this.state = deepFreeze(openSave(stored).state);
  assert.equal(this.state.clans.length, 0);
});

// ---- Bad blood ----

function blow(world: GameWorld, a: Person, b: Person, killed: boolean) {
  withCtx(world, (ctx) => {
    ctx.s.facts = ctx.facts = [];
    clanBlow(ctx, person(ctx.s, a.id)!, person(ctx.s, b.id)!, killed);
  });
  world.seen.push(...world.state.facts);
}

When(/^someone of one clan (attacks|kills) someone of another$/, function (this: GameWorld, what: string) {
  const s = this.state;
  pair = top2(s);
  blow(this, grownOf(s, pair[0])[0], grownOf(s, pair[1])[0], what === 'kills');
});

When('someone of the largest clan kills someone of the second largest', function (this: GameWorld) {
  const s = this.state;
  pair = top2(s);
  blow(this, grownOf(s, pair[0])[0], grownOf(s, pair[1])[0], true);
});

When('someone attacks one of their own clan', function (this: GameWorld) {
  const s = this.state;
  const [a, b] = grownOf(s, top2(s)[0]);
  blow(this, a, b, false);
});

Then('there is bad blood between those two clans', function (this: GameWorld) {
  assert.ok(badBlood(this.state, pair[0], pair[1]) > 0);
});

When('the bad blood between those two clans is noted as {string}', function (this: GameWorld, name: string) {
  this.notes[name] = badBlood(this.state, pair[0], pair[1]);
});

Then('the bad blood between those two clans is at least {int} more than {string}', function (this: GameWorld, n: number, name: string) {
  assert.ok(badBlood(this.state, pair[0], pair[1]) >= this.notes[name] + n, `${badBlood(this.state, pair[0], pair[1])} against ${this.notes[name]}`);
});

Then('there is no bad blood between any clans', function (this: GameWorld) {
  assert.equal(quarrels(this.state).length, 0);
});

Given('the bad blood between the two largest clans is {int}', function (this: GameWorld, n: number) {
  pair = top2(this.state);
  withCtx(this, (ctx) => {
    ctx.s.feuds = {};
    stir(ctx, pair[0], pair[1], n);
  });
});

Then('the bad blood between the two largest clans is below {int}', function (this: GameWorld, n: number) {
  assert.ok(badBlood(this.state, pair[0], pair[1]) < n, `bad blood ${badBlood(this.state, pair[0], pair[1])}`);
});

Then('someone of a clan is more likely to attack when their clan has a feud than when it has none', function (this: GameWorld) {
  const s = structuredClone(this.state) as GameState;
  const [a, b] = top2(s);
  const p = grownOf(s, a)[0];
  const calm = violenceChance(s, p);
  s.feuds[a < b ? `${a}:${b}` : `${b}:${a}`] = 60;
  assert.ok(violenceChance(s, p) > calm * 1.25);
});

When('a couple forms between the two largest clans', function (this: GameWorld) {
  withCtx(this, (ctx) => {
    const [a, b] = [grownOf(ctx.s, pair[0])[0], grownOf(ctx.s, pair[1])[0]];
    wed(ctx, a, b);
  });
});

Given('the tribe keeps {string}', function (this: GameWorld, id: string) {
  this.edit((s) => {
    if (!s.policies.includes(id)) s.policies.push(id);
    s.food = s.people.length * 6;
  });
  this.keepFood = this.state.food;
});

// ---- Grievance ----

const WHICH = /^the (largest|second largest|smallest) clan has a grievance (of|above|below) (\d+)$/;
Given(WHICH, function (this: GameWorld, which: string, how: string, n: string) {
  const c = nth(this.state, which);
  const value = Number(n);
  if (how === 'above') return assert.ok(c.grievance > value, `${c.name}: ${c.grievance}`);
  if (how === 'below') return assert.ok(c.grievance < value, `${c.name}: ${c.grievance}`);
  if (this.notes.acted) return assert.equal(c.grievance, value, c.name);
  withCtx(this, (ctx) => {
    const clan = clanById(ctx.s, c.id)!;
    clan.grievance = 0;
    clan.wrongs = [];
    wrong(ctx, clan.id, value, 'an old wrong');
    ctx.s.facts.length = 0;
  });
});

Then('one of the two largest clans has a grievance above {int}', function (this: GameWorld, n: number) {
  assert.ok(clansBySize(this.state).slice(0, 2).some((c) => c.grievance > n));
});

When('a member of the largest clan is exiled by the government', function (this: GameWorld) {
  this.notes.acted = 1;
  withCtx(this, (ctx) => {
    ctx.s.facts = ctx.facts = [];
    castOut(ctx, grownOf(ctx.s, nth(ctx.s, 'largest').id)[0], 'violence');
  });
  this.seen.push(...this.state.facts);
});

Then('the largest clan remembers why', function (this: GameWorld) {
  assert.match(nth(this.state, 'largest').wrongs[0].text, /was exiled/);
});

Given('the largest clan is dead against {string} while the rest are for it', function (this: GameWorld, _id: string) {
  // Raiding is liked by the aggressive and bold and disliked by the cooperative.
  this.edit((s) => {
    const against = nth(s, 'largest').id;
    for (const p of s.people) {
      const no = p.clan === against;
      Object.assign(p.nature, { aggression: no ? 5 : 90, boldness: no ? 5 : 90, cooperation: no ? 95 : 10 });
      Object.assign(p.nurture, { aggression: 0, boldness: 0, cooperation: 0 });
    }
  });
});

Given('the largest clan is going hungry while the rest are fed', function (this: GameWorld) {
  this.edit((s) => {
    const id = nth(s, 'largest').id;
    for (const p of s.people) p.hunger = p.clan === id ? 50 : 0;
  });
});

When('clans are tended for {int} season(s)', function (this: GameWorld, n: number) {
  this.notes.acted = 1;
  withCtx(this, (ctx) => {
    for (let i = 0; i < n; i++) tendClans(ctx);
  });
});

When('the village holds its autumn feast', function (this: GameWorld) {
  this.notes.acted = 1;
  withCtx(this, (ctx) => holdFeast(ctx));
});

Then('a member of the largest clan would approve less if the clan had a grievance of {int}', function (this: GameWorld, n: number) {
  const s = structuredClone(this.state) as GameState;
  const c = nth(s, 'largest');
  const p = grownOf(s, c.id)[0];
  const calm = approvalTarget(s, p, 0);
  c.grievance = n;
  assert.ok(approvalTarget(s, p, 0) <= calm - 10, `${approvalTarget(s, p, 0)} against ${calm}`);
});

Then("a member of the leader's clan would approve less if someone else's kin led", function (this: GameWorld) {
  const s = structuredClone(this.state) as GameState;
  const leader = person(s, s.leaderId)!;
  assert.ok(leader.clan != null);
  const p = grownOf(s, leader.clan!)[0];
  const now = approvalTarget(s, p, 0);
  s.leaderId = s.people.find((q) => q.clan != null && q.clan !== leader.clan && isAdult(q))!.id;
  assert.ok(approvalTarget(s, p, 0) < now);
});

Given('each of the two largest clans has someone free to marry', function (this: GameWorld) {
  this.edit((s) => {
    const free = (clan: number, sex: 'f' | 'm') => {
      const p = s.people.find((q) => q.clan === clan && q.sex === sex && isAdult(q) && q.id !== s.leaderId && q.age < 30 * 4)!;
      const old = person(s, p.partnerId);
      if (old) old.partnerId = null;
      p.partnerId = null;
    };
    free(pair[0], 'f');
    free(pair[1], 'm');
  });
});

Given('nobody in the two largest clans is free to marry', function (this: GameWorld) {
  this.edit((s) => {
    for (const p of s.people) if (pair.includes(p.clan ?? -1) && isAdult(p) && p.partnerId == null) p.age = 70 * 4;
  });
});

When('the two largest clans dispute something', function (this: GameWorld) {
  pair = top2(this.state);
  this.notes.nothing = badBlood(this.state, pair[0], pair[1]);
  this.notes.acted = 1;
  withCtx(this, (ctx) => triggerEvent(ctx, 'clan_dispute', { a: pair[0], b: pair[1], over: 0 }));
});

When('two people of different clans fall out', function (this: GameWorld) {
  // The event picks its own pair; try until it picks two people of different clans.
  for (let i = 0; i < 20; i++) {
    withCtx(this, (ctx) => {
      ctx.s.feuds = {};
      ctx.s.pendingEvent = null;
      ctx.s.phase = 'playing';
      triggerEvent(ctx, 'family_feud');
    });
    const d = this.state.pendingEvent!.data;
    const [a, b] = [person(this.state, d.a)!, person(this.state, d.b)!];
    if (a.clan != null && b.clan != null && a.clan !== b.clan) {
      pair = [a.clan, b.clan];
      return;
    }
  }
  assert.fail('no quarrel across clans came up');
});

Given('{int} members from outside have no clan', function (this: GameWorld, n: number) {
  this.notes.clans = this.state.clans.length;
  withCtx(this, (ctx) => {
    const added: Person[] = [];
    while (added.length < n) added.push(...arrivals(ctx, 1));
    for (const p of added) {
      p.status = 'free';
      p.clan = null;
    }
    ctx.s.facts.length = 0;
  });
});

Then('there is one clan more than before', function (this: GameWorld) {
  assert.equal(this.state.clans.length, this.notes.clans + 1);
});

Then('there are as many clans as before', function (this: GameWorld) {
  assert.equal(this.state.clans.length, this.notes.clans);
});
