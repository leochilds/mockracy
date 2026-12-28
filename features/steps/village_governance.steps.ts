import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { GOVERNANCE } from '../../src/content/governance';
import { approvalTarget, authorityIncome, avgApproval } from '../../src/sim/politics';
import { policyCost } from '../../src/sim/policies';
import { POLICY_BY_ID } from '../../src/content/policies';
import {
  SUCCESSOR, clanById, clanMembers, clanWish, clansBySize, demandStakes, giveLargesse, heirOf, isAdult, isFree, leadersHousehold, measureWealth, members,
  openSave, person, removePeople, welcome, type GameState, type GovernanceId, type Person,
} from '../../src/sim';
import { deepFreeze, type GameWorld } from '../support/world';
import { FORMS, growVillage } from './clans.steps';
import { withCtx } from './people.steps';
import { wealthy } from './wealth.steps';

const VILLAGE_FORMS = ['chief', 'council', 'giver'];
const before = (form: GovernanceId) => (Object.entries(SUCCESSOR).find(([, to]) => to === form)![0]) as 'elder' | 'leader' | 'strongest';
let heirs: number[] = [];

When('{int} quarter(s) pass(es) without choosing', function (this: GameWorld, n: number) {
  this.atVillage = 'wait';
  this.pass(n);
});

Given(/^a tribe that has just become a village, with seed (\d+), ruled by (the eldest|a natural leader|the strongest)$/, function (this: GameWorld, seed: string, form: string) {
  growVillage(this, Number(seed), FORMS[form], 'wait');
  assert.equal(this.state.phase, 'chooseGovernance');
});

// A village under one of its own forms, come to in the most natural way: from the tribe that leads to it.
Given('a village with seed {int} governed by {string}', function (this: GameWorld, seed: number, form: string) {
  growVillage(this, seed, before(form as GovernanceId), 'wait');
  this.act({ type: 'ChooseGovernance', form: form as GovernanceId });
  assert.equal(this.state.governance, form);
  this.seen = [];
});

Then('the village remembers it was ruled by {string}', function (this: GameWorld, form: string) {
  assert.equal(this.state.heritage, form);
});

Then('no event is waiting', function (this: GameWorld) {
  assert.equal(this.state.pendingEvent, null);
});

Then('the village is governed by {string}', function (this: GameWorld, form: string) {
  assert.equal(this.state.governance, form);
});

Given('the game is saved as a village still under its old government, as an older version would', function (this: GameWorld) {
  const old = JSON.parse(JSON.stringify(this.state));
  old.phase = 'playing';
  for (const key of ['heritage', 'rulingClan', 'heirId', 'largesse']) delete old[key];
  const stored = JSON.stringify({ game: 'mockracy', version: 2, seed: this.seed, earlier: 0, base: null, actions: this.actions, state: old });
  this.state = deepFreeze(openSave(stored).state);
});

// ---- Welcome ----

Then('{string} is the most welcome form of governance', function (this: GameWorld, form: string) {
  const ranked = welcome(this.state);
  assert.equal(ranked[0].form, form, JSON.stringify(ranked));
  assert.ok(ranked[0].score > ranked[1].score);
});

const welcomeFor = (s: GameState, form: string) => welcome(s).find((w) => w.form === form)!.score;

Given('the welcome for {string} is noted', function (this: GameWorld, form: string) {
  this.notes.welcome = welcomeFor(this.state, form);
});

Then('the welcome for {string} is greater than was noted', function (this: GameWorld, form: string) {
  assert.ok(welcomeFor(this.state, form) > this.notes.welcome);
});

Then('every clan wants one of the three forms', function (this: GameWorld) {
  const s = this.state;
  assert.ok(s.clans.length >= 4);
  for (const c of s.clans) assert.ok(VILLAGE_FORMS.includes(clanWish(s, c.id)));
  assert.equal(welcome(s).reduce((a, w) => a + w.clans.length, 0), s.clans.length);
});

const leadersClan = (s: GameState) => person(s, s.leaderId)!.clan!;

Then("the leader's clan wants {string}", function (this: GameWorld, form: string) {
  assert.equal(clanWish(this.state, leadersClan(this.state)), form);
});

Then('every clan that wanted otherwise has a grievance', function (this: GameWorld) {
  const then = this.past[this.past.length - 1].state;
  const others = then.clans.filter((c) => clanWish(then, c.id) !== this.state.governance);
  assert.ok(others.length > 0, 'every clan wanted it');
  for (const c of others) assert.ok(clanById(this.state, c.id)!.grievance >= 8, `${c.name}: ${clanById(this.state, c.id)!.grievance}`);
});

Then("the leader's clan has no grievance", function (this: GameWorld) {
  assert.equal(clanById(this.state, leadersClan(this.state))!.grievance, 0);
});

Given('average approval is noted', function (this: GameWorld) {
  this.notes.approval = avgApproval(this.state);
});

Then('average approval has risen', function (this: GameWorld) {
  assert.ok(avgApproval(this.state) > this.notes.approval + 1, `${avgApproval(this.state)} against ${this.notes.approval}`);
});

// ---- The chief's line ----

Then("the ruling clan is the leader's clan", function (this: GameWorld) {
  assert.notEqual(this.state.rulingClan, null);
  assert.equal(this.state.rulingClan, leadersClan(this.state));
});

/** Cut the leader off from every relation they have, so a scenario can give them exactly the kin it wants. */
function alone(s: GameState): Person {
  const leader = person(s, s.leaderId)!;
  for (const p of s.people) {
    if (p.motherId === leader.id) p.motherId = null;
    if (p.fatherId === leader.id) p.fatherId = null;
  }
  leader.motherId = null;
  leader.fatherId = null;
  return leader;
}

Given('the leader has two grown children', function (this: GameWorld) {
  this.edit((s) => {
    const leader = alone(s);
    leader.age = Math.max(leader.age, 65 * 4);
    const grown = clanMembers(s, s.rulingClan!).filter((p) => p.id !== leader.id && p.id !== leader.partnerId && p.age < 40 * 4 && p.age !== undefined).slice(0, 2);
    assert.equal(grown.length, 2);
    grown[1].age = grown[0].age + 8;
    for (const c of grown) c[leader.sex === 'f' ? 'motherId' : 'fatherId'] = leader.id;
    heirs = [...grown].sort((a, b) => b.age - a.age).map((c) => c.id);
    s.heirId = heirOf(s)?.id ?? null;
    this.notes.rulingClan = s.rulingClan!;
  });
  assert.equal(this.state.heirId, heirs[0]);
});

Given('the leader has no close kin', function (this: GameWorld) {
  this.edit((s) => {
    alone(s);
    s.heirId = heirOf(s)?.id ?? null;
    this.notes.rulingClan = s.rulingClan!;
  });
  assert.equal(this.state.heirId, null);
});

Then("the leader is the dead leader's eldest child", function (this: GameWorld) {
  assert.equal(this.state.leaderId, heirs[0]);
});

Then('the ruling clan is unchanged', function (this: GameWorld) {
  assert.equal(this.state.rulingClan, this.notes.rulingClan);
});

Then('the leader is of the ruling clan', function (this: GameWorld) {
  assert.equal(this.state.rulingClan, this.notes.rulingClan);
  assert.equal(person(this.state, this.state.leaderId)!.clan, this.state.rulingClan);
});

Then('a clan other than the ruling clan has a grievance', function (this: GameWorld) {
  const s = this.state;
  assert.ok(s.clans.some((c) => c.id !== s.rulingClan && c.grievance >= 8 && /chief/.test(c.wrongs[0]?.text ?? '')), JSON.stringify(s.clans.map((c) => [c.grievance, c.wrongs[0]?.text])));
});

When('half of the ruling clan leaves', function (this: GameWorld) {
  this.edit((s) => {
    const kin = clanMembers(s, s.rulingClan!).filter((p) => p.id !== s.leaderId);
    removePeople(s, kin.slice(0, Math.ceil(kin.length / 2)).map((p) => p.id));
  });
});

Then('less authority is gained each season than was noted', function (this: GameWorld) {
  assert.ok(authorityIncome(this.state) < this.notes.income, `${authorityIncome(this.state)} against ${this.notes.income}`);
});

Then('a member of the ruling clan is drifting towards more approval than a member of another clan', function (this: GameWorld) {
  const s = structuredClone(this.state) as GameState;
  for (const p of s.people) p.hunger = 0;
  for (const c of s.clans) c.grievance = 0;
  s.wealth = { gap: 0, mean: 0 };
  const grown = members(s).filter((p) => p.id !== s.leaderId);
  const inside = grown.find((p) => p.clan === s.rulingClan)!;
  const outside = grown.find((p) => p.clan != null && p.clan !== s.rulingClan)!;
  assert.ok(approvalTarget(s, inside, 0) >= approvalTarget(s, outside, 0) + 5, `${approvalTarget(s, inside, 0)} against ${approvalTarget(s, outside, 0)}`);
});

// ---- The council ----

Then('the leader is the head of a clan', function (this: GameWorld) {
  assert.ok(this.state.clans.some((c) => c.headId === this.state.leaderId));
});

When('a few members of the largest clan change their minds, but not most', function (this: GameWorld) {
  this.edit((s) => {
    for (const p of clanMembers(s, clansBySize(s)[0].id).slice(0, 3)) {
      Object.assign(p.nature, { aggression: 90, boldness: 90, cooperation: 10 });
    }
  });
});

Then('enacting {string} costs what was noted', function (this: GameWorld, id: string) {
  assert.equal(policyCost(this.state, POLICY_BY_ID[id]), this.notes.cost);
});

// ---- The giver ----

Then('the leader is of the wealthy household', function (this: GameWorld) {
  assert.ok(wealthy().includes(this.state.leaderId!), `leader ${this.state.leaderId}, wealthy ${wealthy()}`);
});

const held = (s: GameState) => leadersHousehold(s).reduce((a, p) => a + p.wealth, 0);

Given("the leader's household holds {int} wealth", function (this: GameWorld, n: number) {
  this.edit((s) => {
    const home = leadersHousehold(s);
    for (const p of home) p.wealth = n / home.length;
    measureWealth(s);
  });
});

Then("the leader's household holds less than {int} wealth", function (this: GameWorld, n: number) {
  assert.ok(held(this.state) < n - 1, `holds ${held(this.state)}`);
});

Then("the leader's household holds more than {int} wealth", function (this: GameWorld, n: number) {
  assert.ok(held(this.state) > n, `holds ${held(this.state)}`);
});

When('the gifts of {int} season(s) are given', function (this: GameWorld, n: number) {
  withCtx(this, (ctx) => {
    ctx.s.facts = ctx.facts = [];
    for (let i = 0; i < n; i++) giveLargesse(ctx);
  });
  this.seen.push(...this.state.facts);
});

Then('a member would approve more of a giver who gave fully than of one who gave nothing', function (this: GameWorld) {
  const p = members(this.state).find((q) => q.id !== this.state.leaderId)!;
  const at = (largesse: number) => approvalTarget({ ...this.state, largesse }, p, 0);
  assert.ok(at(1) >= at(0) + 8, `${at(1)} against ${at(0)}`);
});

Given('another member holds {int} wealth', function (this: GameWorld, n: number) {
  this.edit((s) => {
    const home = new Set(leadersHousehold(s).map((p) => p.id));
    const other = members(s).find((p) => !home.has(p.id) && isAdult(p) && isFree(p) && p.partnerId == null) ?? members(s).find((p) => !home.has(p.id))!;
    other.wealth = n;
    measureWealth(s);
  });
});

Then('what is at stake when the village asks is set for {string}', function (this: GameWorld, form: string) {
  assert.deepEqual(demandStakes(this.state), GOVERNANCE[form as GovernanceId].demand);
});
