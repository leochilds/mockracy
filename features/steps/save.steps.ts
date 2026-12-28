import assert from 'node:assert/strict';
import { Then, When } from '@cucumber/cucumber';
import { exportPlaythrough, openSave, replayFrom, saveGame, startOf, step, type GameState, type OpenedGame } from '../../src/sim';
import type { GameWorld } from '../support/world';

let opened: OpenedGame;
let expected: GameState;

/** For steps elsewhere that open a save of their own. */
export const setOpened = (o: OpenedGame) => (opened = o);

const save = (world: GameWorld) => saveGame({ seed: world.seed, earlier: 0, base: null, actions: world.actions, state: world.state });

Then('saving and opening the game gives an identical state', function (this: GameWorld) {
  opened = openSave(save(this));
  assert.deepEqual(opened.state, this.state);
});

Then('the opened game can be looked back through from the start', function (this: GameWorld) {
  assert.equal(opened.rulesChanged, false);
  assert.equal(opened.base, null);
  assert.equal(opened.actions.length, this.actions.length);
});

When('the game is saved, and the rules then change so that replaying it gives {int} food', function (this: GameWorld, food: number) {
  // The same as a rule change seen from the save's side: what is stored no longer matches a replay.
  const text = JSON.parse(save(this));
  expected = { ...structuredClone(this.state), food: this.state.food + 1 };
  text.state = expected;
  assert.notEqual(expected.food, food);
  opened = openSave(JSON.stringify(text));
});

Then('the opened game has the food it was saved with', function () {
  assert.equal(opened.state.food, expected.food);
});

Then('the opened game can only be looked back through from where it was opened', function () {
  assert.ok(opened.base);
  assert.deepEqual(replayFrom(startOf(opened), opened.actions).at(-1), opened.state);
});

Then('the opened game remembers how many decisions came before', function (this: GameWorld) {
  assert.equal(opened.earlier, this.actions.length);
  assert.equal(opened.actions.length, 0);
  assert.equal(opened.rulesChanged, true);
});

When('the opened game is played for {int} quarters and saved again', function (this: GameWorld, n: number) {
  let s = opened.state;
  const actions = [...opened.actions];
  for (let i = 0; i < n && s.phase !== 'ended'; i++) {
    s = step(s, { type: 'EndQuarter' });
    actions.push({ type: 'EndQuarter' });
    while (s.phase === 'event') {
      s = step(s, { type: 'ResolveEvent', choice: 1 });
      actions.push({ type: 'ResolveEvent', choice: 1 });
    }
  }
  expected = JSON.parse(JSON.stringify(s));
  opened = openSave(saveGame({ ...opened, actions, state: s }));
});

Then('opening it again gives an identical state', function () {
  assert.deepEqual(JSON.parse(JSON.stringify(opened.state)), expected);
  assert.equal(opened.rulesChanged, false);
});

When('the game is saved without its strengths and dangers, as an older version would', function (this: GameWorld) {
  const text = JSON.parse(save(this));
  delete text.state.combinations;
  for (const p of text.state.people) delete p.status;
  opened = openSave(JSON.stringify(text));
});

Then('the opened game can be played on', function () {
  const next = step(opened.state, { type: 'EndQuarter' });
  assert.ok(next.quarter === opened.state.quarter + 1);
  assert.ok(next.people.every((p) => p.status));
});

Then('opening the exported playthrough as a saved game gives an identical state', function (this: GameWorld) {
  const o = openSave(exportPlaythrough(this.seed, this.actions));
  assert.deepEqual(o.state, this.state);
  assert.equal(o.rulesChanged, false);
});
