import { setWorldConstructor, World } from '@cucumber/cucumber';
import { defenceStrength } from '../../src/content/events';
import { newGame, step, welcome, type Action, type Fact, type GameState } from '../../src/sim';

/** Recursively freeze, so any attempt to modify a past state throws. */
export function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o as object)) deepFreeze(v);
  }
  return o;
}

export class GameWorld extends World {
  state!: GameState;
  other?: GameState;
  seed = 0;
  actions: Action[] = [];
  past: { state: GameState; json: string }[] = [];
  /** The person a scenario is talking about ("that person"). */
  subject = 0;
  /** Named values a scenario wants to compare later. */
  notes: Record<string, number> = {};
  /** Every fact since the scenario began. */
  seen: Fact[] = [];
  /** Scenario controls: pin approval or food at a value between quarters. */
  holdApproval?: number;
  holdFear?: number;
  keepFood?: number;
  /** What happens when a tribe becomes a village mid-scenario: by default it takes the most welcome form. */
  atVillage: 'choose' | 'wait' | 'keep' = 'choose';

  start(seed: number) {
    this.seed = seed;
    this.actions = [];
    this.past = [];
    this.state = deepFreeze(newGame(seed));
  }

  /** Replace the state directly, for scenarios that set up a particular situation. */
  edit(change: (s: GameState) => void) {
    const s = structuredClone(this.state);
    change(s);
    this.state = deepFreeze(s);
  }

  act(action: Action) {
    this.past.push({ state: this.state, json: JSON.stringify(this.state) });
    this.actions.push(action);
    this.state = deepFreeze(step(this.state, action));
    this.seen.push(...this.state.facts);
  }

  /**
   * End quarters, taking the first option of any event that comes up. The exception is a raid the
   * tribe can see it would lose: it pays the raiders off, as anyone reading the numbers would.
   */
  pass(quarters: number) {
    for (let i = 0; i < quarters; i++) {
      if (this.state.phase === 'ended') return;
      if (this.holdApproval != null || this.holdFear != null || this.keepFood != null) {
        this.edit((s) => {
          if (this.holdApproval != null) for (const p of s.people) p.approval = this.holdApproval;
          if (this.holdFear != null) for (const p of s.people) p.fear = this.holdFear;
          if (this.keepFood != null) s.food = this.keepFood;
        });
      }
      if (this.state.phase === 'chooseGovernance') return;
      this.act({ type: 'EndQuarter' });
      if ((this.state.phase as string) === 'chooseGovernance' && this.state.era === 'village') {
        if (this.atVillage === 'wait') return;
        // 'keep' is for scenarios about villages as such: the old government simply carries on.
        if (this.atVillage === 'keep') this.edit((s) => void (s.phase = 'playing'));
        else this.act({ type: 'ChooseGovernance', form: welcome(this.state)[0].form });
      }
      while (this.state.phase === 'event') {
        const e = this.state.pendingEvent!;
        const hopeless = e.id === 'rival_raid' && defenceStrength(this.state) < e.data.strength;
        this.act({ type: 'ResolveEvent', choice: hopeless ? 1 : 0 });
      }
    }
  }
}

setWorldConstructor(GameWorld);
