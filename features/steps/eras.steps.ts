import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { EVENT_BY_ID } from '../../src/content/events';
import { openSave, saveGame } from '../../src/sim';
import { deepFreeze, type GameWorld } from '../support/world';

let stored = '';

Then('the era is {string}', function (this: GameWorld, era: string) {
  assert.equal(this.state.era, era);
});

Then('the game has not ended', function (this: GameWorld) {
  assert.equal(this.state.ending, null);
  assert.notEqual(this.state.phase, 'ended');
});

Then('the player can end the quarter', function (this: GameWorld) {
  while (this.state.phase === 'event') this.act({ type: 'ResolveEvent', choice: 0 });
  const before = this.state.quarter;
  this.act({ type: 'EndQuarter' });
  assert.ok(!this.state.facts.some((f) => f.type === 'rejected'), this.state.facts.map((f) => f.text).join(' '));
  assert.equal(this.state.quarter, before + 1);
});

Then('exactly {int} {string} fact(s) has/have been recorded', function (this: GameWorld, n: number, type: string) {
  assert.equal(this.seen.filter((f) => f.type === type).length, n);
});

Given('the game was saved when reaching 150 people still ended it', function (this: GameWorld) {
  // What an older version stored: no era, and the game over.
  const old = JSON.parse(JSON.stringify(this.state));
  delete old.era;
  old.phase = 'ended';
  old.ending = { kind: 'era_complete', quarter: old.quarter, text: 'The tribe has become a village. A new era begins.' };
  stored = JSON.stringify({ game: 'mockracy', version: 2, seed: this.seed, earlier: 0, base: null, actions: this.actions, state: old });
});

When('the saved game is opened', function (this: GameWorld) {
  this.state = deepFreeze(openSave(stored).state);
});

When('the game is saved and opened again', function (this: GameWorld) {
  this.state = deepFreeze(openSave(saveGame({ seed: this.seed, earlier: 0, base: null, actions: this.actions, state: this.state })).state);
});

Given('the likelihood of {string} is noted', function (this: GameWorld, id: string) {
  this.notes[`weight:${id}`] = EVENT_BY_ID[id].weight(this.state);
});

Then('the likelihood of {string} is as noted', function (this: GameWorld, id: string) {
  assert.equal(EVENT_BY_ID[id].weight(this.state), this.notes[`weight:${id}`]);
});
