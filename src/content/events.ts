import { arrivals, die } from '../sim/demography';
import { leaderKilled, seizeByStrength } from '../sim/politics';
import type { GameState, Person } from '../sim/types';
import { adults, avg, clamp, eff, expressed, fact, has, householdOf, person, removePeople, round1, season, years, type Ctx } from '../sim/util';

export interface EventChoice {
  label: string;
  detail: string;
  /** Why the choice cannot be taken, or null. */
  blocked?(s: GameState): string | null;
  apply(ctx: Ctx, data: Record<string, number>): void;
}

export interface EventDef {
  id: string;
  title: string;
  kind: 'nature' | 'animals' | 'people' | 'power';
  text(s: GameState, data: Record<string, number>): string;
  /** How likely the event is, given the state of the tribe. Zero means it cannot happen. */
  weight(s: GameState): number;
  /** Values fixed when the event is raised (who is involved, how strong the raiders are). */
  setup?(ctx: Ctx): Record<string, number>;
  /** If this returns text, the tribe's preparations dealt with it and nothing else happens. */
  averted?(s: GameState): string | null;
  /** Events with no choices just happen. */
  auto?(ctx: Ctx, data: Record<string, number>): void;
  choices?: EventChoice[];
}

// ---- helpers ----
const result = (ctx: Ctx, ref: string, text: string, tone: 'good' | 'bad' | 'neutral' = 'neutral', who?: number[]) =>
  fact(ctx, { type: 'event_result', ref, text, tone, who });

const mood = (s: GameState, delta: number, who: Person[] = s.people) => {
  for (const p of who) p.approval = clamp(p.approval + delta);
};
const dread = (s: GameState, delta: number) => {
  for (const p of s.people) p.fear = clamp(p.fear + delta);
};
const hunters = (s: GameState) => {
  const h = s.people.filter((p) => p.role === 'hunt' || p.role === 'guard');
  return h.length ? h : adults(s).filter((p) => years(p) < 55);
};
/** How well the tribe's hunters face danger together: boldness and cooperation, 0 to 1. */
export const nerve = (s: GameState) => avg(hunters(s).map((p) => (expressed(p, 'boldness') + expressed(p, 'cooperation')) / 200));
const hurt = (ctx: Ctx, p: Person, amount: number) => {
  p.health = clamp(p.health - amount);
};
const loseFood = (s: GameState, share: number) => {
  const lost = round1(s.food * share);
  s.food = round1(s.food - lost);
  return Math.round(lost);
};
const loseHerd = (s: GameState, share: number) => {
  const lost = Math.min(s.herd, Math.max(1, Math.round(s.herd * share)));
  s.herd = round1(s.herd - lost);
  return lost;
};
/** How much fight the tribe can put up. Its people's real traits decide this. */
export function defenceStrength(s: GameState): number {
  let total = eff(s, 'defence');
  for (const p of adults(s)) {
    if (years(p) > 55) continue;
    const spirit = (expressed(p, 'aggression') + expressed(p, 'boldness')) / 200;
    total += spirit * (p.role === 'guard' ? 2 : p.role === 'hunt' ? 1.3 : 0.6) * (0.5 + p.health / 200);
  }
  return round1(total);
}
const BEASTS = ['A bear', 'A great cat', 'A wolf pack'];
const upcoming = (s: GameState) => season(s);

export const EVENTS: EventDef[] = [
  // ---------------- Nature ----------------
  {
    id: 'harsh_winter', title: 'A harsh winter', kind: 'nature',
    text: () => 'The cold has come early and hard.',
    weight: (s) => (upcoming(s) === 'winter' ? 3 : 0),
    auto(ctx) {
      const { s } = ctx;
      const lost = loseFood(s, has(s, 'food_stores') ? 0.1 : 0.3);
      const toll = has(s, 'shelters') ? 3 : 9;
      for (const p of s.people) hurt(ctx, p, toll);
      result(ctx, 'harsh_winter', `An early, bitter winter. ${lost} food was lost to frost${has(s, 'shelters') ? ', but the shelters kept people well' : ' and people are weakened by the cold'}.`, 'bad');
    },
  },
  {
    id: 'bounty', title: 'A season of plenty', kind: 'nature',
    text: () => 'The land is generous this season.',
    weight: (s) => (upcoming(s) === 'summer' || upcoming(s) === 'autumn' ? 1.5 : 0),
    auto(ctx) {
      const gain = Math.round(ctx.s.people.length * 0.5);
      ctx.s.food = round1(ctx.s.food + gain);
      mood(ctx.s, 2);
      result(ctx, 'bounty', `Fruit and roots are everywhere. The tribe gathered ${gain} extra food.`, 'good');
    },
  },
  {
    id: 'drought', title: 'Drought', kind: 'nature',
    text: () => 'The rains have failed. Streams are low and the game has moved away.',
    weight: (s) => (upcoming(s) === 'summer' ? 1.2 : 0),
    choices: [
      {
        label: 'Ration what there is', detail: 'Everyone goes a little hungry. Nobody likes it.',
        apply(ctx) {
          const { s } = ctx;
          s.game = clamp(s.game - 12);
          for (const p of s.people) p.hunger = clamp(p.hunger + 10);
          mood(s, -4);
          result(ctx, 'drought', 'The tribe tightened its belts through the dry months.', 'neutral');
        },
      },
      {
        label: 'Move to better ground', detail: 'Leave half the tribe\u2019s materials behind and escape the worst.',
        blocked: (s) => (has(s, 'permanent_settlement') ? 'A settled tribe cannot move.' : null),
        apply(ctx) {
          ctx.s.materials = round1(ctx.s.materials * 0.5);
          result(ctx, 'drought', 'The tribe walked until it found water.', 'neutral');
        },
      },
      {
        label: 'Send everyone further afield', detail: 'More food, but some will be hurt in unfamiliar country.',
        apply(ctx) {
          const { s, rng } = ctx;
          s.game = clamp(s.game - 12);
          s.food = round1(s.food + s.people.length * 0.3);
          const unlucky = rng.shuffle(adults(s)).slice(0, 2);
          for (const p of unlucky) hurt(ctx, p, 25);
          result(ctx, 'drought', `Foragers ranged far. ${unlucky.map((p) => p.name).join(' and ')} came back hurt.`, 'neutral', unlucky.map((p) => p.id));
        },
      },
    ],
  },
  {
    id: 'sickness', title: 'Sickness in the camp', kind: 'nature',
    text: () => 'A coughing fever is passing from one family to the next.',
    weight: (s) => Math.max(0.1, 1 + eff(s, 'sickness')) * (s.people.length / 50),
    choices: [
      {
        label: 'Keep the sick apart', detail: 'Fewer fall ill. Families resent being separated.',
        apply: (ctx) => sicken(ctx, 0.05, -5, 'The sick were kept apart'),
      },
      {
        label: 'Tend them together', detail: 'More fall ill, but the tribe draws closer.',
        apply: (ctx) => sicken(ctx, 0.14, 3, 'The tribe nursed its sick together'),
      },
    ],
  },

  // ---------------- Wild animals ----------------
  {
    id: 'wolves_at_herd', title: 'Wolves at the herd', kind: 'animals',
    text: (s) => `Wolves have found the tribe's ${Math.round(s.herd)} animals and come back every night.`,
    weight: (s) => (s.herd >= 4 ? 2 : 0),
    averted: (s) => (has(s, 'palisade') ? 'Wolves circled the settlement, but the palisade kept them from the herd.' : null),
    choices: [
      {
        label: 'Hunt the wolves', detail: 'Bold hunters who work together can end the threat. Others will be mauled.',
        apply(ctx) {
          const { s, rng } = ctx;
          if (rng.chance(0.25 + nerve(s) * 0.8)) {
            s.materials = round1(s.materials + 8);
            mood(s, 3);
            result(ctx, 'wolves_at_herd', 'The hunters tracked the pack and killed it. No animals were lost, and there are pelts to show for it.', 'good');
          } else {
            const lost = loseHerd(s, 0.2);
            const victim = rng.pick(hunters(s));
            hurt(ctx, victim, 35);
            result(ctx, 'wolves_at_herd', `The hunt fell apart. ${victim.name} was mauled and the wolves took ${lost} animals.`, 'bad', [victim.id]);
          }
        },
      },
      {
        label: 'Post watchers through the nights', detail: 'Costs 2 authority. A few animals may still be taken.',
        blocked: (s) => (s.authority < 2 ? 'Needs 2 authority.' : null),
        apply(ctx) {
          ctx.s.authority = round1(ctx.s.authority - 2);
          const lost = loseHerd(ctx.s, 0.05);
          result(ctx, 'wolves_at_herd', `Watchers kept most of the herd safe. ${lost} ${lost === 1 ? 'animal was' : 'animals were'} lost.`, 'neutral');
        },
      },
      {
        label: 'Do nothing', detail: 'The wolves will take what they want.',
        apply(ctx) {
          const lost = loseHerd(ctx.s, 0.3);
          mood(ctx.s, -3);
          result(ctx, 'wolves_at_herd', `The wolves took ${lost} animals before moving on.`, 'bad');
        },
      },
    ],
  },
  {
    id: 'predator_stalks', title: 'A predator near the camp', kind: 'animals',
    text: (_s, d) => `${BEASTS[d.kind]} has been seen near where the children play.`,
    weight: (s) => 1.4 * (has(s, 'roaming') ? 1.3 : 1),
    setup: (ctx) => ({ kind: ctx.rng.int(0, 2) }),
    averted: (s) => (has(s, 'palisade') ? 'A predator prowled outside the palisade for days, found no way in, and left.' : null),
    choices: [
      {
        label: 'Send a hunting party', detail: 'Success brings meat, hide and pride. Failure can cost a life.',
        apply(ctx, d) {
          const { s, rng } = ctx;
          const party = hunters(s);
          if (rng.chance(0.2 + nerve(s) * 0.8 + eff(s, 'huntSafety') * 0.3)) {
            s.food = round1(s.food + 12);
            s.materials = round1(s.materials + 10);
            mood(s, 4);
            result(ctx, 'predator_stalks', `${BEASTS[d.kind]} is dead. The hunters came home with meat and hide.`, 'good');
          } else {
            const victim = rng.pick(party);
            mood(s, -3);
            result(ctx, 'predator_stalks', `The hunters lost their nerve and scattered. ${victim.name} did not come back.`, 'bad', [victim.id]);
            die(ctx, victim, 'wild animal', `${victim.name} was killed by ${BEASTS[d.kind].toLowerCase()}.`);
          }
        },
      },
      {
        label: 'Keep fires burning all night', detail: 'Uses 12 materials. The animal will stay away.',
        blocked: (s) => (s.materials < 12 ? 'Needs 12 materials.' : null),
        apply(ctx) {
          ctx.s.materials = round1(ctx.s.materials - 12);
          result(ctx, 'predator_stalks', 'The fires burned for weeks. The animal kept its distance and moved on.', 'neutral');
        },
      },
      {
        label: 'Carry on and hope', detail: 'It may lose interest. It may not.',
        apply(ctx, d) {
          const { s, rng } = ctx;
          if (rng.chance(0.5)) return result(ctx, 'predator_stalks', 'The animal was not seen again.', 'neutral');
          const young = s.people.filter((p) => years(p) < 12);
          const victim = rng.pick(young.length ? young : s.people.filter((p) => p.id !== s.leaderId));
          mood(s, -7);
          result(ctx, 'predator_stalks', `${BEASTS[d.kind]} took ${victim.name}. The tribe blames its leader.`, 'bad', [victim.id]);
          die(ctx, victim, 'wild animal', `${victim.name} was taken by ${BEASTS[d.kind].toLowerCase()}, aged ${years(victim)}.`);
        },
      },
    ],
  },
  {
    id: 'great_herd', title: 'A great herd passes', kind: 'animals',
    text: () => 'A herd too large to count is crossing the valley. It will be gone in days.',
    weight: (s) => (upcoming(s) === 'spring' || upcoming(s) === 'autumn' ? 1.4 : 0),
    choices: [
      {
        label: 'Everyone joins the hunt', detail: 'A huge haul if the tribe is bold and works together. People will be trampled.',
        apply(ctx) {
          const { s, rng } = ctx;
          const gain = Math.round(s.people.length * 1.2 * (0.4 + nerve(s)));
          s.food = round1(s.food + gain);
          const injured = adults(s).filter(() => rng.chance(0.05));
          for (const p of injured) hurt(ctx, p, 30);
          result(ctx, 'great_herd', `The whole tribe drove the herd and took ${gain} food.${injured.length ? ` ${injured.length} were hurt in the crush.` : ''}${has(s, 'food_stores') ? '' : ' Without stores, much of it will spoil.'}`, 'good', injured.map((p) => p.id));
        },
      },
      {
        label: 'Send only the hunters', detail: 'A smaller, safer haul.',
        apply(ctx) {
          const gain = Math.round(hunters(ctx.s).length * 3);
          ctx.s.food = round1(ctx.s.food + gain);
          result(ctx, 'great_herd', `The hunters took ${gain} food from the edge of the herd.`, 'good');
        },
      },
      {
        label: 'Let them pass', detail: 'Some will stay, and hunting will be better for years.',
        apply(ctx) {
          ctx.s.game = clamp(ctx.s.game + 18);
          result(ctx, 'great_herd', 'The herd passed unharmed. Stragglers settled nearby.', 'neutral');
        },
      },
    ],
  },
  {
    id: 'beast_mauls', title: 'A hunt goes wrong', kind: 'animals',
    text: () => 'A wounded animal turned on the hunters.',
    weight: (s) => (s.people.some((p) => p.role === 'hunt') ? 1 - eff(s, 'huntSafety') : 0),
    auto(ctx) {
      const { s, rng } = ctx;
      const victim = rng.pick(s.people.filter((p) => p.role === 'hunt'));
      if (rng.chance(0.3)) {
        result(ctx, 'beast_mauls', `A wounded boar turned on the hunters and killed ${victim.name}.`, 'bad', [victim.id]);
        die(ctx, victim, 'wild animal', `${victim.name} was killed by a wounded boar.`);
      } else {
        hurt(ctx, victim, 40);
        result(ctx, 'beast_mauls', `A wounded boar turned on the hunters. ${victim.name} was badly gored.`, 'bad', [victim.id]);
      }
    },
  },
  {
    id: 'pests_in_stores', title: 'Vermin in the food', kind: 'animals',
    text: () => 'Rats and insects have got into the food.',
    weight: (s) => (s.food > s.people.length * 0.6 ? 1.4 : 0),
    auto(ctx) {
      const lost = loseFood(ctx.s, has(ctx.s, 'food_stores') ? 0.1 : 0.3);
      result(ctx, 'pests_in_stores', `Vermin got into the food and spoiled ${lost} of it.${has(ctx.s, 'food_stores') ? ' Proper stores kept the damage small.' : ''}`, 'bad');
    },
  },
  {
    id: 'boar_in_crops', title: 'Boar in the fields', kind: 'animals',
    text: () => 'Wild boar are rooting up the fields at night.',
    weight: (s) => (has(s, 'crops') && (upcoming(s) === 'summer' || upcoming(s) === 'autumn') ? 1.6 : 0),
    averted: (s) => (has(s, 'palisade') && has(s, 'guards') ? 'Boar came for the fields, and the guards drove them off.' : null),
    choices: [
      {
        label: 'Guard the fields day and night', detail: 'The crop is saved. Everyone is exhausted and irritable.',
        apply(ctx) {
          mood(ctx.s, -3);
          result(ctx, 'boar_in_crops', 'The tribe took turns in the fields and saved the crop.', 'neutral');
        },
      },
      {
        label: 'Set traps', detail: 'Meat if the trappers are bold enough to finish the job. Otherwise lost crops and injuries.',
        apply(ctx) {
          const { s, rng } = ctx;
          if (rng.chance(0.3 + nerve(s) * 0.7)) {
            s.food = round1(s.food + 15);
            result(ctx, 'boar_in_crops', 'The traps worked. The fields are safe and there is boar to eat.', 'good');
          } else {
            const lost = loseFood(s, 0.2);
            const victim = rng.pick(hunters(s));
            hurt(ctx, victim, 30);
            result(ctx, 'boar_in_crops', `A trapped boar broke loose and gored ${victim.name}. The rest ate ${lost} food's worth of crops.`, 'bad', [victim.id]);
          }
        },
      },
      {
        label: 'Let them eat', detail: 'Lose a quarter of the food.',
        apply(ctx) {
          const lost = loseFood(ctx.s, 0.25);
          result(ctx, 'boar_in_crops', `The boar ate their fill: ${lost} food lost.`, 'bad');
        },
      },
    ],
  },
  {
    id: 'game_scarce', title: 'The game is scarce', kind: 'animals',
    text: () => 'Hunters come back with nothing.',
    weight: (s) => (s.game < 30 ? 2 : 0),
    auto(ctx) {
      mood(ctx.s, -3, ctx.s.people.filter((p) => p.role === 'hunt'));
      result(ctx, 'game_scarce', 'The tribe has hunted the land nearly empty. Hunters return with little, and grumble.', 'bad');
    },
  },

  // ---------------- People ----------------
  {
    id: 'rival_raid', title: 'Raiders', kind: 'people',
    text: (s, d) => `A band of about ${d.strength * 2} raiders has come for the tribe's food. The tribe's own strength is ${Math.round(defenceStrength(s))} against their ${d.strength}.`,
    weight: (s) => (s.quarter < 6 ? 0 : 0.5 + (s.food > s.people.length ? 0.5 : 0) + eff(s, 'raiding') * 1.5),
    setup: (ctx) => ({ strength: Math.max(3, Math.round(ctx.s.people.length * 0.22 * (0.7 + ctx.rng.next() * 0.8))) }),
    choices: [
      {
        label: 'Stand and fight', detail: 'The outcome depends on how many fighters the tribe has, and what they are made of.',
        apply(ctx, d) {
          const { s, rng } = ctx;
          const ratio = (defenceStrength(s) / d.strength) * (0.8 + rng.next() * 0.4);
          const fighters = rng.shuffle(adults(s).filter((p) => years(p) < 55 && p.id !== s.leaderId));
          if (ratio >= 1) {
            for (const p of fighters.slice(0, 2)) hurt(ctx, p, 25);
            mood(s, 5);
            return result(ctx, 'rival_raid', 'The raiders were driven off. The tribe is proud.', 'good');
          }
          const dead = fighters.slice(0, ratio < 0.45 ? Math.ceil(fighters.length * 0.4) : rng.int(1, 3));
          const lost = loseFood(s, 0.6);
          if (s.herd) loseHerd(s, 0.4);
          for (const p of dead) die(ctx, p, 'violence', `${p.name} was killed by raiders.`);
          mood(s, -6);
          if (ratio < 0.45) {
            s.ending = { kind: 'overrun', quarter: s.quarter, text: 'The raiders broke the tribe. The survivors were scattered or taken, and your government ended with them.' };
            return result(ctx, 'rival_raid', 'The tribe was no match for the raiders. It was overrun.', 'bad');
          }
          result(ctx, 'rival_raid', `The tribe was beaten. ${dead.length} died and the raiders carried off ${lost} food.`, 'bad', dead.map((p) => p.id));
        },
      },
      {
        label: 'Give them what they want', detail: 'Lose 40% of the food. Nobody dies. Nobody is proud.',
        apply(ctx) {
          const lost = loseFood(ctx.s, 0.4);
          mood(ctx.s, -4);
          result(ctx, 'rival_raid', `The raiders left with ${lost} food.`, 'neutral');
        },
      },
      {
        label: 'Slip away', detail: 'Abandon half the tribe\u2019s materials and vanish.',
        blocked: (s) => (has(s, 'roaming') ? null : 'Only a roaming tribe can simply leave.'),
        apply(ctx) {
          ctx.s.materials = round1(ctx.s.materials * 0.5);
          loseFood(ctx.s, 0.15);
          result(ctx, 'rival_raid', 'The tribe was gone before the raiders arrived.', 'neutral');
        },
      },
    ],
  },
  {
    id: 'strangers_ask', title: 'Strangers ask to join', kind: 'people',
    text: () => 'A few families from a broken tribe ask to be taken in. They are not like you.',
    weight: (s) => (has(s, 'closed') ? 0 : 1),
    choices: [
      {
        label: 'Take them in', detail: 'More hands, and other natures. Those who value conformity will object.',
        apply(ctx) {
          const group = arrivals(ctx, 3);
          for (const p of ctx.s.people) if (!p.outsider) p.approval = clamp(p.approval - Math.max(0, (expressed(p, 'conformity') - 50) / 6));
          result(ctx, 'strangers_ask', `${group.length} strangers joined the tribe.`, 'good', group.map((p) => p.id));
        },
      },
      {
        label: 'Send them on', detail: 'Nothing changes.',
        apply(ctx) {
          result(ctx, 'strangers_ask', 'The strangers were sent on their way.', 'neutral');
        },
      },
    ],
  },
  {
    id: 'family_feud', title: 'A feud between families', kind: 'people',
    text: (s, d) => `${person(s, d.a)?.name ?? 'Someone'} and ${person(s, d.b)?.name ?? 'someone'} have fallen out, and their families are taking sides.`,
    weight: (s) => (adults(s).length >= 8 ? 0.5 + avg(adults(s).map((p) => expressed(p, 'aggression'))) / 100 : 0),
    setup(ctx) {
      const pool = ctx.rng.shuffle(adults(ctx.s).filter((p) => p.id !== ctx.s.leaderId && years(p) < 55));
      const a = pool[0];
      const b = pool.find((p) => p.id !== a.id && p.id !== a.partnerId) ?? pool[1];
      return { a: a.id, b: b.id };
    },
    choices: [
      {
        label: 'Let them settle it', detail: 'It costs you nothing. It may cost them a great deal.',
        apply(ctx, d) {
          const { s, rng } = ctx;
          const a = person(s, d.a);
          const b = person(s, d.b);
          if (!a || !b) return result(ctx, 'family_feud', 'The quarrel faded.', 'neutral');
          const [winner, loser] = expressed(a, 'aggression') + rng.int(0, 30) > expressed(b, 'aggression') + rng.int(0, 30) ? [a, b] : [b, a];
          if (rng.chance(0.2 + eff(s, 'lethality'))) {
            result(ctx, 'family_feud', `${winner.name} killed ${loser.name}.`, 'bad', [winner.id, loser.id]);
            die(ctx, loser, 'violence', `${loser.name} was killed in a feud.`);
            mood(s, -3);
          } else {
            hurt(ctx, loser, 30);
            result(ctx, 'family_feud', `${winner.name} beat ${loser.name} badly. The matter is closed, for now.`, 'neutral', [winner.id, loser.id]);
          }
        },
      },
      {
        label: 'Judge between them', detail: 'Costs 3 authority. One side will hate you for it.',
        blocked: (s) => (s.authority < 3 ? 'Needs 3 authority.' : null),
        apply(ctx, d) {
          const { s } = ctx;
          s.authority = round1(s.authority - 3);
          const loser = person(s, d.b);
          if (loser) {
            const byId = new Map(s.people.map((p) => [p.id, p]));
            const home = householdOf(s, loser, byId);
            mood(s, -15, s.people.filter((p) => householdOf(s, p, byId) === home));
          }
          dread(s, 2);
          result(ctx, 'family_feud', `You ruled against ${loser?.name ?? 'one side'}. The peace holds.`, 'neutral');
        },
      },
      {
        label: 'Hold a feast to mend it', detail: 'Costs food. Everyone feels better.',
        blocked: (s) => (s.food < s.people.length * 0.4 ? 'Not enough food for a feast.' : null),
        apply(ctx) {
          ctx.s.food = round1(ctx.s.food - ctx.s.people.length * 0.3);
          mood(ctx.s, 3);
          result(ctx, 'family_feud', 'Over shared meat, the quarrel was forgotten.', 'good');
        },
      },
    ],
  },

  // ---------------- Power ----------------
  {
    id: 'challenger', title: 'A challenger', kind: 'power',
    text: (s, d) => `${person(s, d.who)?.name ?? 'Someone'} says the tribe is badly led and that they should lead it. ${Math.round(support(s) * 100)}% of adults stand with you.`,
    weight: () => 0, // raised by plots, never drawn at random
    choices: [
      {
        label: 'Face them before the tribe', detail: 'Under the strongest, this is a fight to the death, and the winner rules. Otherwise the tribe decides by who it stands behind.',
        apply(ctx, d) {
          const { s, rng } = ctx;
          const rival = person(s, d.who);
          const leader = person(s, s.leaderId);
          if (!rival || !leader) return result(ctx, 'challenger', 'The challenge came to nothing.', 'neutral');
          let win: boolean;
          if (s.governance === 'strongest') {
            const power = (p: Person) => expressed(p, 'aggression') + expressed(p, 'boldness') + p.health / 2 + rng.int(0, 60);
            win = power(leader) >= power(rival);
          } else {
            win = rng.chance(0.15 + support(s) * 0.85);
          }
          if (win) {
            dread(s, s.governance === 'strongest' ? 10 : 3);
            mood(s, 3);
            rival.approval = clamp(rival.approval + 20);
            rival.fear = clamp(rival.fear + 30);
            return result(ctx, 'challenger', `${rival.name} was faced down in front of everyone and has gone quiet.`, 'good', [rival.id]);
          }
          if (s.governance === 'strongest') {
            result(ctx, 'challenger', `${rival.name} beat the leader in front of everyone.`, 'bad', [rival.id]);
            return seizeByStrength(ctx, rival, `was killed by ${rival.name} in the fight for the tribe`);
          }
          s.ending = { kind: 'coup', quarter: s.quarter, text: `${rival.name} took control of the tribe and set aside the way it was ruled. Your government is over.` };
          result(ctx, 'challenger', `${rival.name} won. The tribe has a new master.`, 'bad', [rival.id]);
        },
      },
      {
        label: 'Have them driven out', detail: 'Costs 6 authority. Their household goes with them, and people will remember.',
        blocked: (s) => (s.authority < 6 ? 'Needs 6 authority.' : null),
        apply(ctx, d) {
          const { s } = ctx;
          s.authority = round1(s.authority - 6);
          const rival = person(s, d.who);
          if (rival) {
            const byId = new Map(s.people.map((p) => [p.id, p]));
            const home = householdOf(s, rival, byId);
            const group = s.people.filter((p) => householdOf(s, p, byId) === home && p.id !== s.leaderId);
            removePeople(s, group.map((p) => p.id));
            fact(ctx, { type: 'exiled', who: group.map((p) => p.id), ref: 'challenge', tone: 'bad', text: `${rival.name}${group.length > 1 ? ` and ${group.length - 1} of their household were` : ' was'} driven out.` });
          }
          mood(s, -4);
          dread(s, 6);
          result(ctx, 'challenger', 'The challenger is gone.', 'neutral');
        },
      },
      {
        label: 'Buy them off', detail: 'Costs 3 authority and some food. They will be loyal for a while.',
        blocked: (s) => (s.authority < 3 || s.food < 8 ? 'Needs 3 authority and 8 food.' : null),
        apply(ctx, d) {
          const { s } = ctx;
          s.authority = round1(s.authority - 3);
          s.food = round1(s.food - 8);
          const rival = person(s, d.who);
          if (rival) rival.approval = clamp(rival.approval + 35);
          result(ctx, 'challenger', `${rival?.name ?? 'The challenger'} accepted gifts and a place of honour.`, 'neutral');
        },
      },
    ],
  },
  {
    id: 'assassin', title: 'A knife in the dark', kind: 'power',
    text: () => 'Someone too afraid to challenge the leader openly has decided to act in secret.',
    weight: () => 0,
    auto(ctx, d) {
      const { s, rng } = ctx;
      const killer = person(s, d.who);
      if (!killer) return;
      if (rng.chance(has(s, 'guards') ? 0.1 : 0.28)) {
        result(ctx, 'assassin', `${killer.name} killed the leader in the night.`, 'bad', [killer.id]);
        return leaderKilled(ctx, killer);
      }
      dread(s, 8);
      result(ctx, 'assassin', `${killer.name} tried to kill the leader in the night${has(s, 'guards') ? ' and was caught by the guards' : ' and failed'}. They did not survive the morning.`, 'bad', [killer.id]);
      die(ctx, killer, 'violence', `${killer.name} was put to death for trying to kill the leader.`);
    },
  },
];

/** The share of adults who would stand with the government: those who approve, and those too afraid not to. */
export function support(s: GameState): number {
  const grown = adults(s).filter((p) => p.id !== s.leaderId);
  if (!grown.length) return 1;
  return grown.filter((p) => p.approval >= 50 || p.fear >= 55).length / grown.length;
}

function sicken(ctx: Ctx, share: number, moodChange: number, lead: string): void {
  const { s, rng } = ctx;
  const count = Math.max(1, Math.round(s.people.length * share));
  const sick = rng.shuffle(s.people).slice(0, count);
  let dead = 0;
  for (const p of sick) {
    hurt(ctx, p, 35);
    if (p.health < 25 && rng.chance(0.5) && p.id !== s.leaderId) {
      die(ctx, p, 'illness');
      dead++;
    }
  }
  mood(s, moodChange);
  result(ctx, 'sickness', `${lead}. ${count} fell ill${dead ? ` and ${dead} died` : ''}.`, dead ? 'bad' : 'neutral', sick.map((p) => p.id));
}

export const EVENT_BY_ID: Record<string, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
