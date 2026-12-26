import assert from 'node:assert/strict';
import { Given, Then } from '@cucumber/cucumber';
import { PEOPLE_LINKS, policyLinks, situations, societyLinks } from '../../src/sim';
import type { GameWorld } from '../support/world';

const situation = (world: GameWorld, id: string) => {
  const found = situations(world.state).find((x) => x.id === id);
  assert.ok(found, `no situation ${id}`);
  return found;
};

Given('everyone in the tribe has hunger {int}', function (this: GameWorld, v: number) {
  this.edit((s) => {
    for (const p of s.people) p.hunger = v;
  });
});

Then('the {string} situation is at level {int}', function (this: GameWorld, id: string, v: number) {
  assert.equal(situation(this, id).level, v);
});

Then('the {string} situation is above level {int}', function (this: GameWorld, id: string, v: number) {
  assert.ok(situation(this, id).level > v, `level ${situation(this, id).level}`);
});

Then('the {string} situation is below level {int}', function (this: GameWorld, id: string, v: number) {
  assert.ok(situation(this, id).level < v, `level ${situation(this, id).level}`);
});

Then('the {string} situation involves everyone', function (this: GameWorld, id: string) {
  assert.equal(situation(this, id).people.length, this.state.people.length);
});

Then('the {string} situation involves at least {int} people', function (this: GameWorld, id: string, count: number) {
  assert.ok(situation(this, id).people.length >= count, `involves ${situation(this, id).people.length}`);
});

Then('{string} is linked to {string} as {word} it', function (this: GameWorld, from: string, to: string, how: string) {
  const links = from.includes(':') ? PEOPLE_LINKS.filter((l) => l.from === from) : policyLinks(this.state, from);
  const link = links.find((l) => l.to === to);
  assert.ok(link, `${from} has links to: ${links.map((l) => l.to).join(', ')}`);
  assert.equal(link.sign, how === 'raising' ? 1 : -1);
});

Then('the picture of society has no links from {string}', function (this: GameWorld, id: string) {
  assert.equal(societyLinks(this.state).filter((l) => l.from === `policy:${id}`).length, 0);
});

Then('the picture of society has links from {string}', function (this: GameWorld, id: string) {
  assert.ok(societyLinks(this.state).some((l) => l.from === `policy:${id}`));
});

Then('nobody was exiled for a first offence short of killing', function (this: GameWorld) {
  const caught = new Set<number>();
  for (const f of this.seen) {
    if (f.type === 'punished') caught.add(f.who![0]);
    if (f.type === 'exiled' && f.ref === 'violence') assert.ok(caught.has(f.who![0]), `${f.text} (first offence)`);
  }
});
