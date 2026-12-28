import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { die } from '../../src/sim/demography';
import { distribute, produce, assignRoles } from '../../src/sim/economy';
import { approvalTarget, policyFeeling } from '../../src/sim/politics';
import { POLICY_BY_ID } from '../../src/content/policies';
import {
  clanMembers, clansBySize, holders, householdOf, isAdult, isFree, isSlave, measureWealth, members, person, standing, tendWealth, totalWealth, winterGifts,
  type GameState, type Person,
} from '../../src/sim';
import type { GameWorld } from '../support/world';
import { withCtx } from './people.steps';

const setPolicy = (s: GameState, id: string) => {
  const group = POLICY_BY_ID[id].group;
  s.policies = s.policies.filter((p) => p !== id && (!group || POLICY_BY_ID[p].group !== group)).concat(id);
};
/** Households of members, as lists of their grown people, in a fixed order. */
function homes(s: GameState): Person[][] {
  const byId = new Map(s.people.map((p) => [p.id, p]));
  const out = new Map<number, Person[]>();
  for (const p of s.people) {
    if (!isAdult(p) || isSlave(p)) continue;
    const h = householdOf(s, p, byId);
    if (!out.has(h)) out.set(h, []);
    out.get(h)!.push(p);
  }
  return [...out.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
}
let rich: number[] = [];
/** The households a scenario has made wealthy. */
export const wealthy = () => rich;
let heirs: number[] = [];
let deadClan = 0;
const runs: Record<string, { grown: number; shared: number }> = {};

Then('nobody holds any wealth', function (this: GameWorld) {
  assert.equal(totalWealth(this.state), 0);
  assert.equal(this.state.wealth.gap, 0);
});

Given('{string} is how food is shared', function (this: GameWorld, id: string) {
  this.edit((s) => setPolicy(s, id));
});

Then('some households hold wealth', function (this: GameWorld) {
  assert.ok(this.state.people.filter((p) => p.wealth > 1).length >= 10, `total ${totalWealth(this.state)}`);
});

Given('everyone follows the law', function (this: GameWorld) {
  this.holdFear = 100;
  this.edit((s) => {
    for (const p of s.people) {
      p.nature.conformity = 98;
      p.nurture.conformity = 0;
      p.fear = 100;
    }
  });
});

When('the wealth of the village is noted', function (this: GameWorld) {
  this.notes.wealth = totalWealth(this.state);
  assert.ok(this.notes.wealth > 20, `only ${this.notes.wealth}`);
});

Given('nobody holds any wealth yet', function (this: GameWorld) {
  this.edit((s) => {
    for (const p of s.people) p.wealth = 0;
    measureWealth(s);
  });
});

Then('the village holds less wealth than was noted', function (this: GameWorld) {
  assert.ok(totalWealth(this.state) < this.notes.wealth * 0.5, `${totalWealth(this.state)} against ${this.notes.wealth}`);
});

Then('every couple holds equal shares of their wealth', function (this: GameWorld) {
  const s = this.state;
  let seen = 0;
  for (const p of s.people) {
    const q = person(s, p.partnerId);
    if (!q || isSlave(p) || isSlave(q)) continue;
    seen++;
    assert.ok(Math.abs(p.wealth - q.wealth) <= 0.11, `${p.name} ${p.wealth}, ${q.name} ${q.wealth}`);
  }
  assert.ok(seen > 20);
});

Then('no slave holds any wealth', function (this: GameWorld) {
  const owned = this.state.people.filter(isSlave);
  assert.ok(owned.length > 0);
  assert.ok(owned.every((p) => p.wealth === 0));
});

Given('one household holds {int} wealth and the rest none', function (this: GameWorld, n: number) {
  this.edit((s) => {
    for (const p of s.people) p.wealth = 0;
    const home = homes(s).find((h) => h.length === 2 && h.every((p) => p.id !== s.leaderId && isFree(p)))!;
    for (const p of home) p.wealth = n / home.length;
    rich = home.map((p) => p.id);
    measureWealth(s);
  });
});

Given('nothing is gathered this season and the common store is empty', function (this: GameWorld) {
  this.edit((s) => {
    s.food = 0;
    for (const p of s.people) p.hunger = 0;
  });
});

When('food is shared out', function (this: GameWorld) {
  withCtx(this, (ctx) => distribute(ctx, { produced: new Map(), total: 0 }));
});

Then('the wealthy household is less hungry than the rest', function (this: GameWorld) {
  const s = this.state;
  const others = s.people.filter((p) => isAdult(p) && !rich.includes(p.id));
  const avgHunger = others.reduce((a, p) => a + p.hunger, 0) / others.length;
  for (const id of rich) assert.ok(person(s, id)!.hunger < avgHunger - 20, `${person(s, id)!.hunger} against ${avgHunger}`);
});

Then('the wealthy household holds less than {int} wealth', function (this: GameWorld, n: number) {
  const held = rich.reduce((a, id) => a + person(this.state, id)!.wealth, 0);
  assert.ok(held < n, `holds ${held}`);
  assert.ok(held > 0);
});

When('wealth is tended for {int} season(s)', function (this: GameWorld, n: number) {
  this.notes.acted = 1;
  withCtx(this, (ctx) => {
    ctx.s.facts = ctx.facts = [];
    for (let i = 0; i < n; i++) tendWealth(ctx);
  });
  this.seen.push(...this.state.facts);
});

Given('every adult holds {int} wealth', function (this: GameWorld, n: number) {
  this.edit((s) => {
    for (const p of holders(s)) p.wealth = n;
  });
});

Given('a tenth of the households hold {int} wealth each and the rest {int}', function (this: GameWorld, much: number, little: number) {
  this.edit((s) => {
    const all = homes(s);
    rich = [];
    all.forEach((home, i) => {
      const top = i % 10 === 0;
      for (const p of home) p.wealth = (top ? much : little) / home.length;
      if (top) rich.push(...home.map((p) => p.id));
    });
    measureWealth(s);
  });
});

const without = (s: GameState): GameState => {
  const flat = structuredClone(s) as GameState;
  flat.wealth = { gap: 0, mean: 0 };
  return flat;
};
const pickPoor = (s: GameState) => members(s).filter((p) => !rich.includes(p.id) && p.id !== s.leaderId).sort((a, b) => standing(s, a) - standing(s, b) || a.id - b.id)[0];
const pickRich = (s: GameState) => members(s).filter((p) => rich.includes(p.id) && p.id !== s.leaderId)[0];

Then('a poor member would approve more if there were no gap', function (this: GameWorld) {
  const p = pickPoor(this.state);
  assert.ok(standing(this.state, p) < -0.5, `standing ${standing(this.state, p)}`);
  // Leaving aside how they feel about policies that take from or give to the rich.
  const policies = (s: GameState) => s.policies.reduce((a, id) => a + policyFeeling(p, id, s), 0);
  const apart = (s: GameState) => approvalTarget(s, p, 0) - policies(s);
  assert.ok(apart(without(this.state)) >= apart(this.state) + 5, `${apart(without(this.state))} against ${apart(this.state)}`);
});

Then('a rich member would approve the same if there were no gap', function (this: GameWorld) {
  const p = pickRich(this.state);
  assert.ok(standing(this.state, p) > 0.5);
  // Apart from how they feel about policies that take from or give to the rich.
  const policies = (s: GameState) => s.policies.reduce((a, id) => a + policyFeeling(p, id, s), 0);
  assert.ok(Math.abs(approvalTarget(without(this.state), p, 0) - policies(without(this.state)) - (approvalTarget(this.state, p, 0) - policies(this.state))) < 0.01);
});

Given('everyone is of one mind by nature', function (this: GameWorld) {
  this.edit((s) => {
    for (const p of s.people) {
      for (const t of Object.keys(p.nature) as (keyof Person['nature'])[]) {
        p.nature[t] = 50;
        p.nurture[t] = 0;
      }
    }
  });
});

Then(/^a rich member likes "([^"]+)" (less|more) than a poor member does$/, function (this: GameWorld, id: string, how: string) {
  const s = this.state;
  const [r, p] = [policyFeeling(pickRich(s), id, s), policyFeeling(pickPoor(s), id, s)];
  assert.ok(how === 'less' ? r < p - 2 : r > p + 2, `rich ${r}, poor ${p}`);
});

Then('every member feels the same about {string}', function (this: GameWorld, id: string) {
  const s = this.state;
  assert.equal(new Set(members(s).map((p) => policyFeeling(p, id, s))).size, 1);
});

Given('the largest clan holds nothing while the rest hold {int} each', function (this: GameWorld, n: number) {
  this.edit((s) => {
    const poor = clansBySize(s)[0].id;
    for (const p of holders(s)) p.wealth = p.clan === poor ? 0 : n;
    measureWealth(s);
  });
});

Then('the largest clan remembers being the poorest', function (this: GameWorld) {
  assert.match(clansBySize(this.state)[0].wrongs[0].text, /poorest/);
});

Given('nobody is cooperative', function (this: GameWorld) {
  this.edit((s) => {
    for (const p of s.people) {
      p.nature.cooperation = 10;
      p.nurture.cooperation = 0;
    }
  });
});

// ---- Inheritance ----

Given('a partnered adult holds {int} wealth', function (this: GameWorld, n: number) {
  this.edit((s) => {
    const p = s.people.find((q) => isAdult(q) && isFree(q) && q.id !== s.leaderId && person(s, q.partnerId) && isFree(person(s, q.partnerId)!))!;
    p.wealth = n;
    this.subject = p.id;
  });
});

Given("the partner's wealth is noted", function (this: GameWorld) {
  const partner = person(this.state, person(this.state, this.subject)!.partnerId)!;
  this.notes.partner = partner.id;
  this.notes.partnerWealth = partner.wealth;
});

Then('the partner holds {int} more wealth than was noted', function (this: GameWorld, n: number) {
  assert.equal(person(this.state, this.notes.partner)!.wealth, this.notes.partnerWealth + n);
});

Given('a lone parent of several grown children holds {int} wealth', function (this: GameWorld, n: number) {
  this.edit((s) => {
    for (const p of s.people) p.wealth = 0;
    // Someone old with a clan, on their own, whose only children are two grown members of that clan.
    const parent = s.people.filter((p) => isFree(p) && isAdult(p) && p.clan != null && p.id !== s.leaderId).sort((x, y) => y.age - x.age || x.id - y.id)[0];
    const partner = person(s, parent.partnerId);
    if (partner) partner.partnerId = null;
    parent.partnerId = null;
    parent.age = Math.max(parent.age, 70 * 4);
    parent.wealth = n;
    s.people = s.people.filter((c) => c.motherId !== parent.id && c.fatherId !== parent.id);
    const grown = s.people.filter((c) => c.clan === parent.clan && isAdult(c) && isFree(c) && c.id !== parent.id && c.id !== s.leaderId && c.partnerId == null && c.age < 40 * 4).slice(0, 2);
    assert.equal(grown.length, 2, 'not enough people to be the children');
    for (const c of grown) c[parent.sex === 'f' ? 'motherId' : 'fatherId'] = parent.id;
    heirs = grown.sort((x, y) => y.age - x.age || x.id - y.id).map((c) => c.id);
    deadClan = parent.clan!;
    this.subject = parent.id;
    this.notes.clanWealth = clanMembers(s, deadClan).filter((p) => p.id !== parent.id).reduce((a, p) => a + p.wealth, 0);
  });
});

Then('each of their grown children holds an equal share of {int} wealth', function (this: GameWorld, n: number) {
  for (const id of heirs) assert.ok(Math.abs(person(this.state, id)!.wealth - n / heirs.length) < 0.11, `${person(this.state, id)!.wealth}`);
});

Then('their eldest child holds {int} wealth and the others none', function (this: GameWorld, n: number) {
  assert.equal(person(this.state, heirs[0])!.wealth, n);
  for (const id of heirs.slice(1)) assert.equal(person(this.state, id)!.wealth, 0);
});

Then("the dead person's clan holds {int} more wealth between them", function (this: GameWorld, n: number) {
  const now = clanMembers(this.state, deadClan).reduce((a, p) => a + p.wealth, 0);
  assert.ok(Math.abs(now - this.notes.clanWealth - n) < 1, `${now} against ${this.notes.clanWealth}`);
  assert.ok(heirs.every((id) => person(this.state, id)!.wealth < n / 2));
});

Then('the food stock has grown by {int}', function (this: GameWorld, n: number) {
  assert.equal(Math.round(this.state.food - this.notes.food), n);
});

Then('the food stock has grown', function (this: GameWorld) {
  assert.ok(this.state.food > this.notes.food);
});

Then('their grown children hold nothing', function (this: GameWorld) {
  for (const id of heirs) assert.equal(person(this.state, id)!.wealth, 0);
});

// ---- Land ----

Given('the village farms', function (this: GameWorld) {
  this.edit((s) => {
    for (const id of ['crops', 'herds', 'permanent_settlement']) if (!s.policies.includes(id)) setPolicy(s, id);
    while (s.quarter % 4 !== 2) s.quarter++; // autumn: the harvest
  });
});

When("a season's food is gathered and shared under {string}", function (this: GameWorld, id: string) {
  const s = structuredClone(this.state) as GameState;
  setPolicy(s, id);
  s.facts = [];
  for (const p of s.people) p.wealth = 0;
  const world = { edit: (run: (x: GameState) => void) => run(s) } as unknown as GameWorld;
  withCtx(world, (ctx) => {
    assignRoles(ctx);
    const harvest = produce(ctx);
    const farmed = s.people.filter((p) => p.role === 'farm').reduce((a, p) => a + (harvest.produced.get(p.id) ?? 0), 0);
    distribute(ctx, harvest);
    runs[id] = { grown: farmed, shared: s.facts.find((f) => f.type === 'shared')!.amount! };
  });
});

Then('more was grown under {string} than under {string}', function (this: GameWorld, a: string, b: string) {
  assert.ok(runs[a].grown > runs[b].grown * 1.1, `${runs[a].grown} against ${runs[b].grown}`);
});

Then('less of it was handed over under {string} than under {string}', function (this: GameWorld, a: string, b: string) {
  assert.ok(runs[a].shared < runs[b].shared, `${runs[a].shared}% against ${runs[b].shared}%`);
});

Given('only the largest clan farms', function (this: GameWorld) {
  // Farm work goes to the hard-working; make the largest clan the only hard workers.
  this.edit((s) => {
    const id = clansBySize(s)[0].id;
    this.notes.clan = id;
    for (const p of s.people) {
      p.nature.industry = p.clan === id ? 95 : 20;
      p.nurture.industry = 0;
    }
    while (s.quarter % 4 !== 1) s.quarter++;
  });
});

Then('households of the largest clan that do not farm hold wealth', function (this: GameWorld) {
  const s = this.state;
  const idle = clanMembers(s, this.notes.clan).filter((p) => p.role !== 'farm' && p.role !== 'herd' && person(s, p.partnerId)?.role !== 'farm' && person(s, p.partnerId)?.role !== 'herd');
  assert.ok(idle.length > 0, 'everyone in the clan farms');
  assert.ok(idle.filter((p) => p.wealth > 0).length >= idle.length * 0.5, `${idle.filter((p) => p.wealth > 0).length} of ${idle.length}`);
});

// ---- Levy and gifts ----

const poorest = (s: GameState) => holders(s).filter((p) => !rich.includes(p.id) && isFree(p));

Then('the richest household holds less than {int} wealth', function (this: GameWorld, n: number) {
  const s = this.state;
  const home = homes(s).find((h) => h.some((p) => rich.includes(p.id)))!;
  assert.ok(home.reduce((a, p) => a + p.wealth, 0) < n * 0.97 - 1);
});

Then('the poorest households still hold {int} wealth', function (this: GameWorld, n: number) {
  const s = this.state;
  for (const home of homes(s).filter((h) => !h.some((p) => rich.includes(p.id)))) {
    const held = home.reduce((a, p) => a + p.wealth, 0);
    assert.ok(held >= n * 0.9 && held <= n, `${held}`);
  }
});

When('the winter gifts are given', function (this: GameWorld) {
  withCtx(this, (ctx) => {
    ctx.s.facts = ctx.facts = [];
    winterGifts(ctx);
  });
  this.seen.push(...this.state.facts);
});

Then('the poorest households hold more than {int} wealth', function (this: GameWorld, n: number) {
  const s = this.state;
  const lifted = poorest(s).filter((p) => p.wealth > n);
  assert.ok(lifted.length >= holders(s).length / 5, `${lifted.length} lifted`);
});

Then('the richest member stands above the poorest in wealth', function (this: GameWorld) {
  const s = this.state;
  assert.ok(standing(s, pickRich(s)) > 0.8);
  assert.ok(standing(s, pickPoor(s)) < 0);
});
