import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { conspirators, members, clanById, clansBySize, coolNeighbours, foundNeighbours, openSave, raidTarget, restOf, syncEnmity, type GameState, type Neighbour, type Stance } from '../../src/sim';
import { plotChance } from '../../src/sim/events';
import { deepFreeze, type GameWorld } from '../support/world';
import { FORMS, growVillage } from './clans.steps';

const pick = (s: GameState, which: string): Neighbour => (which === 'first' ? s.neighbours[0] : s.neighbours[s.neighbours.length - 1]);
let noted = '';
let before: number[] = [];
const snap = (world: GameWorld) => (before = world.state.neighbours.map((n) => n.enmity));

Then('the tribe knows no neighbours by name', function (this: GameWorld) {
  assert.equal(this.state.neighbours.length, 0);
});

Then('the village knows between {int} and {int} neighbours by name', function (this: GameWorld, lo: number, hi: number) {
  const n = this.state.neighbours.length;
  assert.ok(n >= lo && n <= hi, `${n} neighbours`);
});

Then('every neighbour has a name, a temper and a strength of its own', function (this: GameWorld) {
  const all = this.state.neighbours;
  assert.equal(new Set(all.map((n) => n.name)).size, all.length);
  for (const n of all) {
    assert.ok(['peaceable', 'proud', 'warlike'].includes(n.temper));
    assert.ok(n.strength >= 100);
    assert.equal(n.stance, 'wary');
  }
});

const describe = (s: GameState) => s.neighbours.map((n) => `${n.name}:${n.temper}:${n.strength}`).join(',');

Given('the neighbours are noted', function (this: GameWorld) {
  noted = describe(this.state);
});

When(/^a village with seed (\d+) ruled by (the eldest|a natural leader|the strongest) is founded again$/, function (this: GameWorld, seed: string, form: string) {
  growVillage(this, Number(seed), FORMS[form], 'keep');
});

Then('the neighbours are the same villages', function (this: GameWorld) {
  assert.equal(describe(this.state), noted);
});

Then('the neighbour with most against the village has an enmity between {int} and {int}', function (this: GameWorld, lo: number, hi: number) {
  const top = Math.max(...this.state.neighbours.map((n) => n.enmity));
  assert.ok(top >= lo && top <= hi, `${top}`);
});

Then('the neighbours do not all have the same enmity', function (this: GameWorld) {
  assert.ok(new Set(this.state.neighbours.map((n) => n.enmity)).size > 1);
});

Given(/^the (first|last) neighbour has an enmity of (\d+)$/, function (this: GameWorld, which: string, n: string) {
  if (this.notes.neighboursActed) return assert.equal(Math.round(pick(this.state, which).enmity), Number(n));
  this.edit((s) => {
    pick(s, which).enmity = Number(n);
    syncEnmity(s);
  });
  snap(this);
});

Given('every neighbour has an enmity of {int}', function (this: GameWorld, n: number) {
  this.edit((s) => {
    for (const x of s.neighbours) x.enmity = n;
    syncEnmity(s);
  });
  snap(this);
});

Then(/^the (first|last) neighbour has an enmity (above|below) (\d+)$/, function (this: GameWorld, which: string, how: string, n: string) {
  const v = pick(this.state, which).enmity;
  assert.ok(how === 'above' ? v > Number(n) : v < Number(n), `${v}`);
});

Then('exactly one neighbour has an enmity above {int}', function (this: GameWorld, n: number) {
  assert.equal(this.state.neighbours.filter((x) => x.enmity > n).length, 1, JSON.stringify(this.state.neighbours.map((x) => x.enmity)));
});

Then('one neighbour has an enmity below {int}', function (this: GameWorld, n: number) {
  assert.ok(this.state.neighbours.some((x) => x.enmity < n));
});

Given('the game is saved without neighbours, as an older version would', function (this: GameWorld) {
  const old = JSON.parse(JSON.stringify(this.state));
  delete old.neighbours;
  const stored = JSON.stringify({ game: 'mockracy', version: 2, seed: this.seed, earlier: 0, base: null, actions: this.actions, state: old });
  this.state = deepFreeze(openSave(stored).state);
});

Given('it is summer', function (this: GameWorld) {
  this.edit((s) => {
    while (s.quarter % 4 !== 1) s.quarter++;
  });
});

Given(/^the (first|last) neighbour is named (?:a|an) (friend|enemy)$/, function (this: GameWorld, which: string, stance: string) {
  this.edit((s) => {
    pick(s, which).stance = stance as Stance;
  });
});

Then(/^the village's raids would fall on the (first|last) neighbour$/, function (this: GameWorld, which: string) {
  assert.equal(raidTarget(this.state)!.id, pick(this.state, which).id);
});

When('the neighbours are left alone for {int} seasons', function (this: GameWorld, n: number) {
  this.edit((s) => {
    s.neighbours[0].temper = 'warlike';
    s.neighbours[1].temper = 'peaceable';
    for (let i = 0; i < n; i++) coolNeighbours(s);
  });
});

Then('a warlike neighbour has more against the village than a peaceable one would', function (this: GameWorld) {
  const [a, b] = this.state.neighbours;
  assert.ok(a.enmity > b.enmity + 8, `${a.enmity} against ${b.enmity}`);
  assert.ok(a.enmity < 45);
});

Then(/^the raiders (come|do not come) from the first neighbour$/, function (this: GameWorld, how: string) {
  const e = this.state.pendingEvent!;
  assert.equal(e.id, 'rival_raid');
  assert.equal(e.data.from === this.state.neighbours[0].id, how === 'come');
  if (how === 'come') assert.match(this.state.facts.map((f) => f.text).join(' ') + JSON.stringify(e), new RegExp(String(e.data.from)));
});

Given('the tribe can beat any raid', function (this: GameWorld) {
  this.edit((s) => {
    for (const p of s.people) {
      Object.assign(p.nature, { aggression: 95, boldness: 95, cooperation: 90 });
      p.health = 100;
    }
  });
  this.notes.neighboursActed = 1;
});

When(/^the player names the first neighbour (?:a|an) "(friend|wary|enemy)"$/, function (this: GameWorld, stance: string) {
  this.act({ type: 'SetStance', neighbour: this.state.neighbours[0]?.id ?? 1, stance: stance as Stance });
});

Then('the first neighbour is a {string}', function (this: GameWorld, stance: string) {
  assert.equal(this.state.neighbours[0].stance, stance);
});

Given('the largest clan has kin among the first neighbour', function (this: GameWorld) {
  this.edit((s) => {
    s.neighbours[0].kin.push(clansBySize(s)[0].id);
  });
});

const restAs = (s: GameState, change: (n: Neighbour) => void) => {
  const copy = structuredClone(s) as GameState;
  change(copy.neighbours[0]);
  return restOf(copy, copy.neighbours[0]);
};

Then('a neighbour named a friend would settle lower than a wary one, and an enemy higher', function (this: GameWorld) {
  const s = this.state;
  const wary = restAs(s, (n) => void (n.temper = 'proud'));
  assert.ok(restAs(s, (n) => void ((n.temper = 'proud'), (n.stance = 'friend'))) < wary);
  assert.ok(restAs(s, (n) => void ((n.temper = 'proud'), (n.stance = 'enemy'))) > wary + 20);
});

Then('a neighbour where a clan has kin would settle lower than one where none has', function (this: GameWorld) {
  const s = this.state;
  const clan = clansBySize(s)[0].id;
  assert.ok(restAs(s, (n) => void ((n.temper = 'warlike'), n.kin.push(clan, clan))) < restAs(s, (n) => void (n.temper = 'warlike')));
});

Then('a clan has kin among a neighbour', function (this: GameWorld) {
  const n = this.state.neighbours.find((x) => x.kin.length > 0);
  assert.ok(n, 'no clan has kin abroad');
  assert.ok(clanById(this.state, n.kin[0]));
  this.notes.neighbour = n.id;
});

Then('that neighbour has an enmity below {int}', function (this: GameWorld, v: number) {
  assert.ok(this.state.neighbours.find((x) => x.id === this.notes.neighbour)!.enmity < v);
});

Given('the first neighbour is warlike, {int} strong, with an enmity of {int}', function (this: GameWorld, strength: number, enmity: number) {
  this.edit((s) => {
    Object.assign(s.neighbours[0], { temper: 'warlike', strength, enmity });
    for (const n of s.neighbours.slice(1)) n.enmity = 10;
    syncEnmity(s);
  });
});

Then('one neighbour has less against the village than before and another has more', function (this: GameWorld) {
  const now = this.state.neighbours.map((n) => n.enmity);
  assert.ok(now.some((v, i) => v < before[i]), `${now} from ${before}`);
  assert.ok(now.some((v, i) => v > before[i]), `${now} from ${before}`);
});

export { foundNeighbours };

When('{int} members are aggressive, bold and unhappy', function (this: GameWorld, n: number) {
  this.edit((s) => {
    const all = members(s).filter((p) => p.id !== s.leaderId);
    for (const p of all) p.approval = 70;
    for (const p of all.slice(0, n)) {
      Object.assign(p.nature, { aggression: 95, boldness: 95 });
      Object.assign(p.nurture, { aggression: 0, boldness: 0 });
      p.approval = 5;
      p.fear = 0;
    }
    for (const p of all.slice(n)) p.approval = 70;
  });
  assert.ok(conspirators(this.state).length >= n);
});

Then(/^the chance of a move against the leader this season is (under|over) (\d+)%$/, function (this: GameWorld, how: string, n: string) {
  const c = plotChance(this.state) * 100;
  assert.ok(how === 'under' ? c < Number(n) : c > Number(n), `${c}% with ${conspirators(this.state).length} plotters among ${members(this.state).length}`);
});
