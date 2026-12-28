import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { consent, members, openSave, person, popularChanges, saveGame, TERM } from '../../src/sim';
import type { GameWorld } from '../support/world';
import { setOpened } from './save.steps';

function ask(world: GameWorld, policy: string, kind: 'enact' | 'repeal') {
  world.edit((s) => {
    const by = members(s).find((p) => p.id !== s.leaderId)!.id;
    s.demand = { policy, kind, by, since: s.quarter, due: s.quarter + TERM };
  });
}

Given('the tribe has asked for {string} to be enacted', function (this: GameWorld, id: string) {
  ask(this, id, 'enact');
});

Given('the tribe has asked for {string} to be abandoned', function (this: GameWorld, id: string) {
  ask(this, id, 'repeal');
});

Then('the tribe is asking for a change', function (this: GameWorld) {
  assert.ok(this.state.demand, 'nothing is being asked');
});

Then('the tribe is not asking for anything', function (this: GameWorld) {
  assert.equal(this.state.demand, null);
});

Then('most members want what is asked', function (this: GameWorld) {
  const d = this.state.demand!;
  const c = consent(this.state, d.policy, d.kind);
  assert.ok(c.for > c.adults / 2, `${c.for} of ${c.adults}`);
});

const among = (world: GameWorld, kind: string, id: string) => popularChanges(world.state).some((c) => c.policy === id && c.kind === kind);

Then('enacting {string} is among the changes the tribe might ask for', function (this: GameWorld, id: string) {
  assert.ok(among(this, 'enact', id), popularChanges(this.state).map((c) => `${c.kind} ${c.policy}`).join(', '));
});

Then('enacting {string} is not among the changes the tribe might ask for', function (this: GameWorld, id: string) {
  assert.ok(!among(this, 'enact', id));
});

Then('abandoning {string} is among the changes the tribe might ask for', function (this: GameWorld, id: string) {
  assert.ok(among(this, 'repeal', id), popularChanges(this.state).map((c) => `${c.kind} ${c.policy}`).join(', '));
});

Then('abandoning {string} is not among the changes the tribe might ask for', function (this: GameWorld, id: string) {
  assert.ok(!among(this, 'repeal', id));
});

Then('the one who asked thinks less of the government than anyone', function (this: GameWorld) {
  const f = this.seen.find((x) => x.type === 'demand_ignored')!;
  const speaker = person(this.state, f.who![0])!;
  const lowest = Math.min(...members(this.state).map((p) => p.approval));
  assert.equal(speaker.approval, lowest);
});

When('the game is saved without what the tribe asks, as an older version would', function (this: GameWorld) {
  const text = JSON.parse(saveGame({ seed: this.seed, earlier: 0, base: null, actions: this.actions, state: this.state }));
  delete text.state.demand;
  delete text.state.demandRest;
  delete text.state.refused;
  setOpened(openSave(JSON.stringify(text)));
});
