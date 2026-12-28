import { dependants, keepsSlaves, release, restless, slaveStrength } from '../sim/bondage';
import { FEUD, badBlood, clanBlow, clanById, clanMembers, clanPeople, clansBySize, fights, quarrels, soothe, soreClan, stir, wrong } from '../sim/clans';
import { addNewcomer, arrivals, captives, die, wed } from '../sim/demography';
import { neighbour, provoke, raider } from '../sim/neighbours';
import { richerRival } from '../sim/governing';
import { SETTLED, governanceOf, leaderKilled, rightOfChallenge, seizeByStrength, strength, yieldByStrength } from '../sim/politics';
import type { GameState, Person } from '../sim/types';
import { adults, avg, clamp, eff, expressed, fact, has, householdOf, isAdult, isSlave, members, person, removePeople, round1, season, slaves, years, type Ctx } from '../sim/util';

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
/** What it takes from the common store to feed everyone well once. */
const feastCost = (s: GameState) => Math.ceil(s.people.length * 0.3);
/** A neighbour on good enough terms to offer a marriage: the one with least against the village. */
const suitor = (s: GameState) => s.neighbours.filter((n) => n.stance !== 'enemy' && n.enmity < 35).sort((a, b) => a.enmity - b.enmity || a.id - b.id)[0];
/** A neighbour strong and sore enough to demand tribute. */
const bully = (s: GameState) => s.neighbours.filter((n) => n.temper !== 'peaceable' && n.stance !== 'friend' && n.enmity >= 30 && n.strength > s.people.length * 1.2).sort((a, b) => b.enmity - a.enmity || a.id - b.id)[0];
/** Someone from a neighbouring village marries into a clan. */
function marry(ctx: Ctx, from: number, clan: number): void {
  const { s, rng } = ctx;
  const n = neighbour(s, from);
  const c = clanById(s, clan);
  const mate = clanMembers(s, clan).filter((p) => p.partnerId == null && years(p) >= 16 && years(p) < 40).sort((a, b) => a.age - b.age || a.id - b.id)[0];
  const p = addNewcomer(ctx, rng.int(17, 24), mate ? (mate.sex === 'f' ? 'm' : 'f') : rng.chance(0.5) ? 'f' : 'm');
  // Someone who comes by a marriage between villages comes as kin, not as a stranger on trial.
  p.status = 'free';
  p.boundSince = -1;
  p.clan = c ? clan : null;
  if (mate) {
    p.partnerId = mate.id;
    mate.partnerId = p.id;
  }
  if (n && c) n.kin.push(clan);
  provoke(s, -15, from);
  soothe(ctx, clan, 3);
  result(ctx, 'marriage_alliance', `${p.name} came from ${n?.name ?? 'the neighbours'}${mate ? ` to marry ${mate.name}` : ''} and is now of ${c?.name ?? 'the village'}. ${c?.name ?? 'The clan'} have kin at ${n?.name ?? 'that village'} from now on.`, 'good', [p.id]);
}
/** The gift of food that makes amends to a clan about to leave. */
const amendsFood = (s: GameState) => Math.ceil((soreClan(s) ? clanPeople(s, soreClan(s)!.id).length : 0) * 0.5);
/** The choices of an ordinary challenge, which a clan's challenger also offers. */
const CHALLENGE = (): EventChoice[] => EVENT_BY_ID.challenger.choices!;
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
export const nerve = (s: GameState) => avg(hunters(s).map((p) => (expressed(p, 'boldness') + expressed(p, 'cooperation')) / 200)) + eff(s, 'nerve');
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
/**
 * How often raiders come, relative to other events. Enemies come more often, a full store draws
 * them, and so does a tribe that looks too weak to stop them.
 */
export const raidWeight = (s: GameState) =>
  s.quarter < 6 ? 0 : 1.1 + s.enmity / 18 + (s.food > s.people.length ? 0.5 : 0) + (defenceStrength(s) < raidStrength(s) ? 0.9 : 0) + eff(s, 'raidDraw');
/** How strong a raid is before luck: it grows with the tribe, and with how much the neighbours hate it. */
export const raidStrength = (s: GameState) => s.people.length * 0.22 * (0.8 + (raider(s)?.enmity ?? s.enmity) / 120);

/** How much fight the tribe can put up. Its people's real traits decide this. */
export function defenceStrength(s: GameState): number {
  let total = 0;
  for (const p of adults(s)) {
    // Slaves are not armed, and would not fight for the tribe if they were.
    if (years(p) > 55 || isSlave(p)) continue;
    const spirit = (expressed(p, 'aggression') + expressed(p, 'boldness')) / 200;
    total += spirit * (p.role === 'guard' ? 2 : p.role === 'hunt' ? 1.3 : 0.6) * (0.5 + p.health / 200);
  }
  // Fighters who hold together are worth more than their number.
  return round1(eff(s, 'defence') + total * (1 + eff(s, 'drill')));
}
/** What two clans can both lay claim to. */
const DISPUTED = ['the best fishing water', 'the grazing by the river', 'the fields nearest the houses', 'the old hunting ground', 'the spring', 'the right to the first cut of the harvest'];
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
    // More people living close together means more sickness, up to the size of a large tribe: past that it is no likelier, only wider.
    weight: (s) => Math.max(0.1, 1 + eff(s, 'sickness')) * (Math.min(s.people.length, 150) / 50),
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
    text: (s, d) => {
      const own = defenceStrength(s);
      const odds = own >= d.strength * 1.2 ? 'The tribe should be able to see them off.' : own >= d.strength * 0.8 ? 'It could go either way.' : own >= d.strength * 0.5 ? 'The tribe is outmatched: a fight would probably be lost.' : 'The tribe is badly outmatched: a fight could be the end of it.';
      return `A band of about ${d.strength * 2} raiders${neighbour(s, d.from) ? ` from ${neighbour(s, d.from)!.name}` : ''} has come for the tribe's food. The tribe's own strength is ${Math.round(own)} against their ${d.strength}. ${odds}`;
    },
    weight: raidWeight,
    setup: (ctx) => ({ strength: Math.max(3, Math.round(raidStrength(ctx.s) * (0.7 + ctx.rng.next() * 0.8))), from: raider(ctx.s)?.id ?? 0 }),
    choices: [
      {
        label: 'Stand and fight', detail: 'The outcome depends on how many fighters the tribe has, and what they are made of.',
        apply(ctx, d) {
          const { s, rng } = ctx;
          const ratio = (defenceStrength(s) / d.strength) * (0.8 + rng.next() * 0.4);
          const fighters = rng.shuffle(adults(s).filter((p) => years(p) < 55 && p.id !== s.leaderId && !isSlave(p)));
          if (ratio >= 1) {
            for (const p of fighters.slice(0, 2)) hurt(ctx, p, 25);
            mood(s, 5);
            // Beaten raiders think twice about coming back.
            provoke(s, -12, d.from);
            if (keepsSlaves(s)) {
              const group = captives(ctx, rng.int(1, 2));
              fact(ctx, { type: 'captured', ref: 'rival_raid', who: group.map((q) => q.id), amount: group.length, tone: 'neutral', text: `${group.length} of the raiders ${group.length === 1 ? 'was' : 'were'} taken alive and kept as ${group.length === 1 ? 'a slave' : 'slaves'}.` });
            }
            return result(ctx, 'rival_raid', 'The raiders were driven off. The tribe is proud, and the neighbours will remember it.', 'good');
          }
          // Disciplined fighters fall back in order, and lose fewer doing it.
          const dead = fighters.slice(0, ratio < 0.35 ? Math.ceil(fighters.length * 0.4) : Math.max(1, (ratio < 0.6 ? rng.int(2, 4) : rng.int(1, 3)) - eff(s, 'fewerLosses')));
          const lost = loseFood(s, 0.6);
          if (s.herd) loseHerd(s, 0.4);
          for (const p of dead) die(ctx, p, 'violence', `${p.name} was killed by raiders.`);
          mood(s, -6);
          if (ratio < 0.35) {
            s.ending = { kind: 'overrun', quarter: s.quarter, text: 'The raiders broke the tribe. The survivors were scattered or taken, and your government ended with them.' };
            return result(ctx, 'rival_raid', 'The tribe was no match for the raiders. It was overrun.', 'bad');
          }
          // Raiders take people as well as food: the young, and those who cannot fight them off.
          const prey = rng.shuffle(s.people.filter((p) => p.id !== s.leaderId && (years(p) < 30 && (p.sex === 'f' || !isAdult(p)))));
          const taken = prey.slice(0, rng.int(0, 2));
          if (taken.length) {
            fact(ctx, { type: 'taken', ref: 'rival_raid', who: taken.map((p) => p.id), amount: taken.length, tone: 'bad', text: `The raiders carried off ${taken.map((p) => p.name).join(' and ')}.` });
            removePeople(s, taken.map((p) => p.id));
          }
          provoke(s, 3, d.from);
          result(ctx, 'rival_raid', `The tribe was beaten. ${dead.length} died${taken.length ? `, ${taken.length} ${taken.length === 1 ? 'was' : 'were'} carried off` : ''} and the raiders took ${lost} food.`, 'bad', dead.map((p) => p.id));
        },
      },
      {
        label: 'Give them what they want', detail: 'Lose 40% of the food. Nobody dies. Nobody is proud, and the raiders learn that it works.',
        apply(ctx, d) {
          const lost = loseFood(ctx.s, 0.4);
          mood(ctx.s, -4);
          provoke(ctx.s, 6, d.from);
          result(ctx, 'rival_raid', `The raiders left with ${lost} food. They will be back.`, 'neutral');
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
  // ---------------- Neighbours by name (a village's) ----------------
  {
    id: 'marriage_alliance', title: 'A marriage is offered', kind: 'people',
    text: (s, d) => `${neighbour(s, d.from)?.name ?? 'A neighbour'} offers one of its young people in marriage, to bind the two villages. Whichever clan takes them in will have kin there from then on: it will not want that village raided, and that village will think better of yours.`,
    weight: (s) => (suitor(s) && s.clans.length >= 2 ? 1.2 : 0),
    setup: (ctx) => ({ from: suitor(ctx.s)!.id, big: clansBySize(ctx.s)[0].id, small: clansBySize(ctx.s)[ctx.s.clans.length - 1].id }),
    choices: [
      { label: 'Accept, into the largest clan', detail: 'The strongest clan gains kin abroad. The neighbour has 15 less against you.', apply: (ctx, d) => marry(ctx, d.from, d.big) },
      { label: 'Accept, into the smallest clan', detail: 'The weakest clan gains kin abroad, and a little standing. The neighbour has 15 less against you.', apply: (ctx, d) => marry(ctx, d.from, d.small) },
      {
        label: 'Decline', detail: 'They are slighted, a little.',
        apply(ctx, d) {
          provoke(ctx.s, 5, d.from);
          result(ctx, 'marriage_alliance', `The offer from ${neighbour(ctx.s, d.from)?.name ?? 'the neighbours'} was declined. They took it as a slight.`, 'neutral');
        },
      },
    ],
  },
  {
    id: 'tribute_demand', title: 'A neighbour demands tribute', kind: 'people',
    text: (s, d) => `${neighbour(s, d.from)?.name ?? 'A neighbour'} is ${neighbour(s, d.from)?.strength ?? 'many'} strong to your ${s.people.length}, and says a quarter of what is in your store is the price of being left alone.`,
    weight: (s) => (bully(s) ? 1 : 0),
    setup: (ctx) => ({ from: bully(ctx.s)!.id }),
    choices: [
      {
        label: 'Pay', detail: 'Lose a quarter of the food stored. They have 10 less against you. Nobody is proud of it.',
        apply(ctx, d) {
          const lost = loseFood(ctx.s, 0.25);
          mood(ctx.s, -3);
          provoke(ctx.s, -10, d.from);
          result(ctx, 'tribute_demand', `${neighbour(ctx.s, d.from)?.name ?? 'The neighbours'} were paid ${lost} food and went home.`, 'neutral');
        },
      },
      {
        label: 'Refuse', detail: 'They have 15 more against you, and their raiders will come. The bold think better of you.',
        apply(ctx, d) {
          provoke(ctx.s, 15, d.from);
          mood(ctx.s, 3, ctx.s.people.filter((p) => expressed(p, 'boldness') >= 55));
          result(ctx, 'tribute_demand', `${neighbour(ctx.s, d.from)?.name ?? 'The neighbours'} were sent away with nothing. They will be back, and not to ask.`, 'neutral');
        },
      },
    ],
  },
  {
    id: 'neighbour_help', title: 'A neighbour asks for help', kind: 'people',
    text: (s, d) => `${neighbour(s, d.from)?.name ?? 'A neighbour'} is at odds with ${neighbour(s, d.foe)?.name ?? 'another village'} and asks your village to stand with it.`,
    weight: (s) => (s.neighbours.length >= 2 ? 0.8 : 0),
    setup: (ctx) => {
      const byEnmity = [...ctx.s.neighbours].sort((a, b) => a.enmity - b.enmity || a.id - b.id);
      return { from: byEnmity[0].id, foe: byEnmity[byEnmity.length - 1].id };
    },
    choices: [
      {
        label: 'Stand with them', detail: 'They have 20 less against you. The other village has 15 more. It costs a little food.',
        apply(ctx, d) {
          loseFood(ctx.s, 0.05);
          provoke(ctx.s, -20, d.from);
          provoke(ctx.s, 15, d.foe);
          result(ctx, 'neighbour_help', `The village stood with ${neighbour(ctx.s, d.from)?.name}. ${neighbour(ctx.s, d.foe)?.name} will remember whose side it took.`, 'neutral');
        },
      },
      {
        label: 'Stay out of it', detail: 'Those who asked have 6 more against you.',
        apply(ctx, d) {
          provoke(ctx.s, 6, d.from);
          result(ctx, 'neighbour_help', `The village stayed out of it. ${neighbour(ctx.s, d.from)?.name} had hoped for better.`, 'neutral');
        },
      },
    ],
  },
  {
    id: 'refugees', title: 'A neighbour\u2019s bad year', kind: 'people',
    text: (s, d) => `The harvest failed at ${neighbour(s, d.from)?.name ?? 'a neighbouring village'}. A few of its families are at the edge of your fields, asking to be fed and taken in.`,
    weight: (s) => (s.neighbours.length && !has(s, 'closed') ? 0.8 : 0),
    setup: (ctx) => ({ from: ctx.s.neighbours[ctx.s.quarter % ctx.s.neighbours.length].id }),
    choices: [
      {
        label: 'Take them in', detail: 'More hands and other natures, on whatever terms you set for strangers. Their village has 8 less against you.',
        apply(ctx, d) {
          const group = arrivals(ctx, 3);
          provoke(ctx.s, -8, d.from);
          result(ctx, 'refugees', `${group.length} people from ${neighbour(ctx.s, d.from)?.name ?? 'the neighbours'} were taken in. Their village will not forget it.`, 'good', group.map((p) => p.id));
        },
      },
      {
        label: 'Send them home', detail: 'Their village has 4 more against you.',
        apply(ctx, d) {
          provoke(ctx.s, 4, d.from);
          result(ctx, 'refugees', `The families from ${neighbour(ctx.s, d.from)?.name ?? 'the neighbours'} were sent home hungry.`, 'neutral');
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
          // Those who value conformity mind less when the strangers will have to earn their say.
          const ease = eff(ctx.s, 'trial') || eff(ctx.s, 'bornOnly') ? 0.5 : 1;
          for (const p of ctx.s.people) if (!p.outsider) p.approval = clamp(p.approval - Math.max(0, (expressed(p, 'conformity') - 50) / 6) * ease);
          result(ctx, 'strangers_ask', `${group.length} strangers joined the tribe.`, 'good', group.map((p) => p.id));
        },
      },
      {
        label: 'Send them on', detail: 'Nothing changes.',
        apply(ctx) {
          result(ctx, 'strangers_ask', 'The strangers were sent on their way.', 'neutral');
        },
      },
      {
        label: 'Take them as slaves', detail: 'They came for shelter. The tribe gains hands that have no say. The cooperative will be ashamed, and word will travel.',
        blocked: (s) => (keepsSlaves(s) ? null : 'The tribe does not keep slaves.'),
        apply(ctx) {
          const { s } = ctx;
          const group = captives(ctx, ctx.rng.int(4, 6));
          for (const p of members(s)) p.approval = clamp(p.approval - Math.max(0, (expressed(p, 'cooperation') - 50) / 5));
          provoke(s, 6);
          fact(ctx, { type: 'captured', ref: 'strangers_ask', who: group.map((p) => p.id), amount: group.length, tone: 'neutral', text: `${group.length} strangers who asked for shelter were seized.` });
          result(ctx, 'strangers_ask', `The strangers were seized and made slaves.`, 'neutral', group.map((p) => p.id));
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
      // In a village a quarrel between two people is a quarrel between their kin.
      if (a.clan != null && b.clan != null) stir(ctx, a.clan, b.clan, 6);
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
            clanBlow(ctx, winner, loser, true);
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
  {
    id: 'clan_dispute', title: 'A dispute between clans', kind: 'people',
    text: (s, d) => `${clanById(s, d.a)?.name ?? 'One clan'} and ${clanById(s, d.b)?.name ?? 'another'} both claim ${DISPUTED[d.over] ?? DISPUTED[0]}. Each says it has always been theirs, and each has come to you to say so.`,
    // The more people share the same ground, the more there is to quarrel over.
    weight: (s) => (s.clans.length >= 2 ? 3 + s.people.length / 150 : 0),
    setup(ctx) {
      const [a, b] = ctx.rng.shuffle(ctx.s.clans).slice(0, 2).sort((x, y) => clanMembers(ctx.s, y.id).length - clanMembers(ctx.s, x.id).length || x.id - y.id);
      return { a: a.id, b: b.id, over: ctx.rng.int(0, DISPUTED.length - 1) };
    },
    choices: [0, 1].map((side): EventChoice => ({
      label: side === 0 ? 'Rule for the larger clan' : 'Rule for the smaller clan',
      detail: 'The clan you rule against will hold it against you, and against the winners.',
      apply(ctx, d) {
        const [won, lost] = side === 0 ? [clanById(ctx.s, d.a), clanById(ctx.s, d.b)] : [clanById(ctx.s, d.b), clanById(ctx.s, d.a)];
        if (!won || !lost) return result(ctx, 'clan_dispute', 'The matter was dropped.', 'neutral');
        wrong(ctx, lost.id, 12, `you gave ${DISPUTED[d.over]} to ${won.name}`);
        soothe(ctx, won.id, 5);
        stir(ctx, won.id, lost.id, 6);
        result(ctx, 'clan_dispute', `You ruled for ${won.name}. ${lost.name} will not forget it.`, 'neutral');
      },
    })).concat([
      {
        label: 'Make them share it', detail: 'Costs 3 authority. Neither clan gets what it wanted: both hold it against you a little, and neither can say you took the other\u2019s side.',
        blocked: (s) => (s.authority < 3 ? 'Needs 3 authority.' : null),
        apply(ctx, d) {
          ctx.s.authority = round1(ctx.s.authority - 3);
          stir(ctx, d.a, d.b, 2);
          for (const id of [d.a, d.b]) wrong(ctx, id, 3, `you made them share ${DISPUTED[d.over]}`);
          result(ctx, 'clan_dispute', 'You made them share it. Nobody is pleased, and nobody has lost.', 'neutral');
        },
      },
      {
        label: 'Stay out of it', detail: 'It costs you nothing. The clans will make bad blood of it between themselves.',
        apply(ctx, d) {
          stir(ctx, d.a, d.b, 14);
          result(ctx, 'clan_dispute', 'You left it to them. They have not settled it, and they are not speaking.', 'bad');
        },
      },
    ]),
  },
  {
    id: 'clan_feud', title: 'A feud between clans', kind: 'people',
    text: (s, d) => {
      const [a, b] = [clanById(s, d.a), clanById(s, d.b)];
      return `${a?.name ?? 'One clan'} and ${b?.name ?? 'another'} have a feud that will not rest (bad blood ${Math.round(badBlood(s, d.a, d.b))} of 100). Their heads have come to you, each expecting you to see it their way.`;
    },
    weight: (s) => {
      const worst = quarrels(s)[0];
      return worst && worst.level >= FEUD ? 1 + worst.level / 40 : 0;
    },
    setup(ctx) {
      const worst = quarrels(ctx.s)[0];
      // The larger clan is named first; a judgement goes against the smaller.
      const [a, b] = clanMembers(ctx.s, worst.a.id).length >= clanMembers(ctx.s, worst.b.id).length ? [worst.a, worst.b] : [worst.b, worst.a];
      return { a: a.id, b: b.id };
    },
    choices: [
      {
        label: 'Judge between them', detail: 'Costs 4 authority. The feud ends, and the clan you rule against will hold it against you.',
        blocked: (s) => (s.authority < 4 ? 'Needs 4 authority.' : null),
        apply(ctx, d) {
          const { s } = ctx;
          s.authority = round1(s.authority - 4);
          const [a, b] = [clanById(s, d.a), clanById(s, d.b)];
          stir(ctx, d.a, d.b, -45);
          if (a && b) wrong(ctx, b.id, 12, `you ruled against them in their feud with ${a.name}`);
          dread(s, 1);
          result(ctx, 'clan_feud', `You ruled for ${a?.name ?? 'one clan'} and against ${b?.name ?? 'the other'}. The feud is over, and the losers will remember who ended it.`, 'neutral');
        },
      },
      {
        label: 'Pay the blood price from the common store', detail: 'Costs food. Both clans are paid for their dead and hurt, and neither has lost.',
        blocked: (s) => (s.food < s.people.length * 0.4 ? 'Not enough food in store to pay both clans.' : null),
        apply(ctx, d) {
          const { s } = ctx;
          const price = Math.round(s.people.length * 0.2);
          s.food = round1(s.food - price);
          stir(ctx, d.a, d.b, -40);
          result(ctx, 'clan_feud', `Both clans were paid from the common store, ${price} food in all. Honour is satisfied.`, 'good');
        },
      },
      {
        label: 'Let them settle it', detail: 'It costs you nothing. They will fight, and it may end there or grow.',
        apply(ctx, d) {
          const { s, rng } = ctx;
          const side = (id: number) => rng.shuffle(clanMembers(s, id).filter((p) => years(p) < 55 && p.id !== s.leaderId)).slice(0, 4);
          const [as, bs] = [side(d.a), side(d.b)];
          let dead = 0;
          for (const p of [...as, ...bs]) {
            if (rng.chance(0.15 + eff(s, 'lethality'))) {
              die(ctx, p, 'violence', `${p.name} was killed in the fighting between the clans.`);
              dead++;
            } else hurt(ctx, p, 20);
          }
          fact(ctx, { type: 'violence', who: [...as, ...bs].map((p) => p.id), ref: 'clan_feud', tone: 'bad', text: `${as.length + bs.length} people of the two clans fought it out.` });
          // Blood sometimes ends a feud and sometimes feeds it.
          const spent = dead === 0 || rng.chance(0.4);
          stir(ctx, d.a, d.b, spent ? -25 : 12);
          mood(s, -2);
          result(ctx, 'clan_feud', `The clans fought. ${dead ? `${dead} died` : 'Nobody died'}, and ${spent ? 'both sides seem to have had enough' : 'neither side will let it lie'}.`, dead ? 'bad' : 'neutral');
        },
      },
      {
        label: 'Bind them with a marriage', detail: 'Two unmarried people, one from each clan, are joined. Kin do not feud as readily.',
        blocked: (s) => (betrothed(s) ? null : 'Neither clan has anyone free to marry into the other.'),
        apply(ctx, d) {
          const { s } = ctx;
          const pair = betrothed(s, d.a, d.b);
          if (!pair) return result(ctx, 'clan_feud', 'No match could be made.', 'neutral');
          const [w, m] = pair;
          w.partnerId = m.id;
          m.partnerId = w.id;
          fact(ctx, { type: 'paired', who: [w.id, m.id], text: `${w.name} and ${m.name} were joined to end the feud between their clans.`, tone: 'good' });
          wed(ctx, w, m);
          stir(ctx, d.a, d.b, -30);
          result(ctx, 'clan_feud', `${w.name} and ${m.name} were joined, and their clans are kin now.`, 'good', [w.id, m.id]);
        },
      },
    ],
  },

  // ---------------- A clan out of patience ----------------
  {
    id: 'clan_leaves', title: 'A clan threatens to leave', kind: 'power',
    text: (s, d) => {
      const c = clanById(s, d.clan);
      return `${c?.name ?? 'A clan'} have held a grievance against your government for ${Math.floor((c?.sore ?? 0) / 4)} years${c?.wrongs[0] ? `: ${c.wrongs[0].text}` : ''}. Their head says they will take their ${clanPeople(s, d.clan).length} people and go unless something is done.`;
    },
    weight: (s) => {
      const c = soreClan(s);
      return c && !fights(s, c.id) ? 12 : 0;
    },
    setup: (ctx) => ({ clan: soreClan(ctx.s)!.id }),
    choices: [
      {
        label: 'Make amends', detail: 'Costs 8 authority and a gift of food from the common store, half a season\u2019s for each of them. Their grievance falls by 30 and they stay.',
        blocked: (s) => (s.authority < 8 ? 'Needs 8 authority.' : s.food < amendsFood(s) ? `Needs ${amendsFood(s)} food in the common store.` : null),
        apply(ctx, d) {
          const { s } = ctx;
          const c = clanById(s, d.clan);
          s.authority = round1(s.authority - 8);
          s.food = round1(s.food - Math.min(s.food, clanPeople(s, d.clan).length * 0.5));
          soothe(ctx, d.clan, 30);
          if (c) c.sore = 0;
          return result(ctx, 'clan_leaves', `${c?.name ?? 'The clan'} were given what they were owed, in front of everyone, and have stayed.`, 'good');
        },
      },
      {
        label: 'Let them go', detail: 'Every one of them leaves, with what they hold. Those who stay think a little less of you.',
        apply(ctx, d) {
          const { s } = ctx;
          const c = clanById(s, d.clan);
          const going = clanPeople(s, d.clan).filter((p) => p.id !== s.leaderId);
          fact(ctx, { type: 'left', who: going.map((p) => p.id), ref: 'clan', tone: 'bad', text: `${c?.name ?? 'A clan'} left the tribe: ${going.length} people, gone to live by themselves.` });
          removePeople(s, going.map((p) => p.id));
          mood(s, -3);
        },
      },
      {
        label: 'Ask them to wait', detail: 'Costs 3 authority. Their grievance falls a little and they give you another year.',
        blocked: (s) => (s.authority < 3 ? 'Needs 3 authority.' : null),
        apply(ctx, d) {
          const { s } = ctx;
          const c = clanById(s, d.clan);
          s.authority = round1(s.authority - 3);
          soothe(ctx, d.clan, 8);
          if (c) c.sore = Math.min(c.sore, 4);
          return result(ctx, 'clan_leaves', `${c?.name ?? 'The clan'} agreed to wait another year.`, 'neutral');
        },
      },
    ],
  },
  {
    id: 'clan_challenger', title: 'A clan backs a challenger', kind: 'power',
    text: (s, d) => {
      const c = clanById(s, d.clan);
      return `${c?.name ?? 'A clan'} have held a grievance against your government for ${Math.floor((c?.sore ?? 0) / 4)} years${c?.wrongs[0] ? `: ${c.wrongs[0].text}` : ''}. Now ${person(s, d.who)?.name ?? 'one of them'} says they should lead, and the whole clan stands behind them. ${Math.round(support(s) * 100)}% of adults stand with you.`;
    },
    weight: (s) => {
      const c = soreClan(s);
      return c && fights(s, c.id) && clanMembers(s, c.id).some((p) => p.id !== s.leaderId) ? 12 : 0;
    },
    setup: (ctx) => {
      const { s } = ctx;
      const c = soreClan(s)!;
      const bold = (p: Person) => expressed(p, 'boldness') + expressed(p, 'aggression');
      const who = clanMembers(s, c.id).filter((p) => p.id !== s.leaderId).reduce((a, b) => (bold(b) > bold(a) ? b : a));
      return { clan: c.id, who: who.id };
    },
    choices: [
      {
        label: 'Face them before the tribe', detail: 'Where the strongest rules, this is a fight to the death, and the winner rules; under a right of challenge the loser lives. Otherwise the tribe decides by who it stands behind.',
        apply(ctx, d) {
          const c = clanById(ctx.s, d.clan);
          if (c) c.sore = 0;
          CHALLENGE()[0].apply(ctx, d);
          // A challenger faced down in front of everyone gives the other clans something to think about for a year.
          if (!ctx.s.ending && person(ctx.s, d.who)) for (const other of ctx.s.clans) other.sore = Math.min(other.sore, 4);
        },
      },
      {
        label: 'Give the clan what it is owed', detail: 'Costs 10 authority. Their grievance falls by 30 and the challenge is withdrawn.',
        blocked: (s) => (s.authority < 10 ? 'Needs 10 authority.' : null),
        apply(ctx, d) {
          const { s } = ctx;
          const c = clanById(s, d.clan);
          s.authority = round1(s.authority - 10);
          soothe(ctx, d.clan, 30);
          if (c) c.sore = 0;
          const rival = person(s, d.who);
          if (rival) rival.approval = clamp(rival.approval + 15);
          return result(ctx, 'clan_challenger', `${c?.name ?? 'The clan'} were given what they were owed, and ${rival?.name ?? 'the challenger'} stood down.`, 'good', rival ? [rival.id] : []);
        },
      },
      {
        label: 'Have the challenger driven out', detail: 'Costs 6 authority. Their household goes with them, and their clan will not forget it.',
        blocked: (s) => (s.authority < 6 ? 'Needs 6 authority.' : null),
        apply(ctx, d) {
          const c = clanById(ctx.s, d.clan);
          const name = person(ctx.s, d.who)?.name ?? 'their challenger';
          CHALLENGE()[1].apply(ctx, d);
          wrong(ctx, d.clan, 10, `${name} was driven out for speaking for them`);
          if (c) c.sore = 0;
        },
      },
    ],
  },

  // ---------------- Power ----------------
  {
    id: 'rival_giver', title: 'A more open hand', kind: 'power',
    text: (s, d) => {
      const rival = person(s, d.who);
      return `${rival?.name ?? 'Someone'} holds more than the leader does now, and has begun feeding people at their own door. Your household has given ${Math.round(s.largesse * 100)}% of what was looked for of late. People are saying the tribe should eat at ${rival?.name ?? 'their'}'s table.`;
    },
    weight: (s) => (richerRival(s) ? 6 : 0),
    setup: (ctx) => ({ who: richerRival(ctx.s)!.id }),
    choices: [
      {
        label: 'Answer with a feast from the common store', detail: 'Costs food from the common store: enough for everyone to eat well once. Everyone eats at your table, and the talk stops for now.',
        blocked: (s) => (s.food < feastCost(s) ? `Needs ${feastCost(s)} food in the common store.` : null),
        apply(ctx, d) {
          const { s } = ctx;
          s.food = round1(s.food - feastCost(s));
          s.largesse = Math.max(s.largesse, 0.8);
          mood(s, 3);
          const rival = person(s, d.who);
          return result(ctx, 'rival_giver', `The common store fed everyone in the leader's name${rival ? `, and ${rival.name} was among the guests` : ''}. It bought a season or two.`, 'good', rival ? [rival.id] : []);
        },
      },
      {
        label: 'Step aside for them', detail: 'They lead in the same way, with more to give. The government goes on; a third of your stored authority does not.',
        apply(ctx, d) {
          const { s } = ctx;
          const rival = person(s, d.who);
          if (!rival) return result(ctx, 'rival_giver', 'It came to nothing.', 'neutral');
          s.leaderId = rival.id;
          s.authority = round1(s.authority * (2 / 3));
          s.largesse = 0.5;
          s.lowApprovalStreak = 0;
          mood(s, 2);
          fact(ctx, { type: 'succession', who: [rival.id], ref: 'out_given', tone: 'neutral', text: `${rival.name} now leads, having more to give. The old leader's household eats at their table like everyone else.` });
        },
      },
      {
        label: 'Refuse, and give nothing more', detail: 'You keep your place and lose face: people think less of you, and 5 authority goes with it.',
        apply(ctx, d) {
          const { s } = ctx;
          mood(s, -5);
          s.authority = round1(Math.max(0, s.authority - 5));
          const rival = person(s, d.who);
          if (rival) rival.approval = clamp(rival.approval - 20);
          return result(ctx, 'rival_giver', `The leader kept their place and gave nothing. ${rival?.name ?? 'The rival'} goes on feeding people at their own door.`, 'bad', rival ? [rival.id] : []);
        },
      },
    ],
  },

  {
    id: 'challenger', title: 'A challenger', kind: 'power',
    text: (s, d) => `${person(s, d.who)?.name ?? 'Someone'} says the tribe is badly led and that they should lead it. ${Math.round(support(s) * 100)}% of adults stand with you.`,
    weight: () => 0, // raised by plots, never drawn at random
    choices: [
      {
        label: 'Face them before the tribe', detail: 'Where the strongest rules, this is a fight to the death, and the winner rules; under a right of challenge the loser lives. Otherwise the tribe decides by who it stands behind.',
        apply(ctx, d) {
          const { s, rng } = ctx;
          const rival = person(s, d.who);
          const leader = person(s, s.leaderId);
          if (!rival || !leader) return result(ctx, 'challenger', 'The challenge came to nothing.', 'neutral');
          // Where the tribe has agreed how a leader is challenged, even a malcontent is met that way.
          if (rightOfChallenge(s)) return ringFight(ctx, rival);
          let win: boolean;
          if (governanceOf(s)?.byStrength) {
            const power = (p: Person) => expressed(p, 'aggression') + expressed(p, 'boldness') + p.health / 2 + rng.int(0, 60);
            win = power(leader) >= power(rival);
          } else {
            win = rng.chance(0.15 + support(s) * 0.85);
          }
          if (win) {
            dread(s, governanceOf(s)?.byStrength ? 10 : 3);
            mood(s, 3);
            rival.approval = clamp(rival.approval + 20);
            rival.fear = clamp(rival.fear + 30);
            return result(ctx, 'challenger', `${rival.name} was faced down in front of everyone and has gone quiet.`, 'good', [rival.id]);
          }
          if (governanceOf(s)?.byStrength) {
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
    id: 'ring', title: 'A challenge before the tribe', kind: 'power',
    text: (s, d) => {
      const rival = person(s, d.who);
      const leader = person(s, s.leaderId);
      if (!rival || !leader) return 'Someone means to challenge the leader.';
      return `${rival.name} claims the right of challenge: they say they are the stronger, and will show it in front of everyone. Their strength is ${Math.round(strength(rival))} against the leader's ${Math.round(strength(leader))}; luck on the day is worth up to ${RING_LUCK}. Whoever wins, your government goes on.`;
    },
    weight: () => 0, // raised each spring under a right of challenge, never drawn at random
    choices: [
      {
        label: 'Meet them', detail: 'The stronger usually wins. If the leader loses they stand down and live, and a fifth of your stored authority goes with them. If they win, nobody challenges for two years.',
        apply(ctx, d) {
          const rival = person(ctx.s, d.who);
          if (!rival || !person(ctx.s, ctx.s.leaderId)) return result(ctx, 'ring', 'The challenge came to nothing.', 'neutral');
          ringFight(ctx, rival);
        },
      },
      {
        label: 'Stand down', detail: 'The leader gives way without a fight and nobody is hurt. A fifth of your stored authority goes with them.',
        apply(ctx, d) {
          const rival = person(ctx.s, d.who);
          if (!rival) return result(ctx, 'ring', 'The challenge came to nothing.', 'neutral');
          yieldByStrength(ctx, rival, false);
        },
      },
      {
        label: 'Refuse the challenge', detail: 'Costs 8 authority. A leader who rules by strength and will not show it is feared less, and the challenger will not forgive it. They can ask again next spring.',
        blocked: (s) => (s.authority < 8 ? 'Needs 8 authority.' : null),
        apply(ctx, d) {
          const { s } = ctx;
          s.authority = round1(s.authority - 8);
          dread(s, -8);
          const rival = person(s, d.who);
          if (rival) rival.approval = clamp(rival.approval - 30);
          result(ctx, 'ring', `The leader would not meet ${rival?.name ?? 'the challenger'}. Everyone saw it.`, 'bad', rival ? [rival.id] : undefined);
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
  {
    id: 'slave_revolt', title: 'The slaves rise', kind: 'power',
    text: (s) => `${restless(s).length} of the tribe's slaves have had enough, and the rest are watching. The tribe could muster a strength of ${Math.round(defenceStrength(s))} against their ${Math.round(slaveStrength(s))}.`,
    // Slaves rise when enough of them are neither frightened nor reconciled, and the more so the more they are against the free.
    weight: (s) => {
      const angry = restless(s).length;
      // Slaves who outnumber their masters need fewer among them to be ready.
      const bold = eff(s, 'unrest');
      return angry >= (bold ? 2 : 3) ? (0.5 + (6 * angry) / Math.max(1, members(s).length)) * (1 + bold) : 0;
    },
    choices: [
      {
        label: 'Put it down', detail: 'The tribe fights its own slaves. If it wins, they will be too afraid to try again for a long time.',
        apply(ctx) {
          const { s, rng } = ctx;
          const ratio = (defenceStrength(s) / Math.max(0.5, slaveStrength(s))) * (0.8 + rng.next() * 0.4);
          const risen = rng.shuffle(restless(s));
          if (ratio >= 1) {
            const dead = risen.slice(0, rng.int(1, 3));
            for (const p of dead) die(ctx, p, 'violence', `${p.name}, a slave, was killed when the rising was put down.`);
            for (const p of slaves(s)) p.fear = clamp(p.fear + 30);
            return result(ctx, 'slave_revolt', `The rising was put down. ${dead.length} of the slaves died, and the rest have been shown what happens.`, 'neutral', dead.map((p) => p.id));
          }
          const fighters = rng.shuffle(members(s).filter((p) => years(p) < 55 && p.id !== s.leaderId));
          for (const p of fighters.slice(0, rng.int(1, 3))) die(ctx, p, 'violence', `${p.name} was killed in the slaves' rising.`);
          if (ratio < 0.5 && slaves(s).filter(isAdult).length > members(s).length) {
            s.ending = { kind: 'slave_revolt', quarter: s.quarter, text: 'The slaves outnumbered those who owned them, and were no longer afraid. They rose, and the tribe that had held them was theirs by morning. Your government is over.' };
            return result(ctx, 'slave_revolt', 'The tribe could not hold the people it had taken.', 'bad');
          }
          const gone = [...risen, ...dependants(s, risen)];
          const lost = loseFood(s, 0.3);
          fact(ctx, { type: 'escaped', who: gone.map((p) => p.id), amount: gone.length, tone: 'bad', text: `${gone.length} slaves broke out and were gone.` });
          removePeople(s, gone.map((p) => p.id));
          mood(s, -6);
          result(ctx, 'slave_revolt', `The tribe could not put the rising down. The slaves who rose broke out, taking ${lost} food with them.`, 'bad');
        },
      },
      {
        label: 'Offer them a place in the tribe', detail: 'Those who rose become members. Those who own them, and those who like things as they are, will not forgive it quickly.',
        apply(ctx) {
          const { s } = ctx;
          const risen = restless(s);
          for (const p of members(s)) p.approval = clamp(p.approval - 3 - Math.max(0, (expressed(p, 'conformity') - 50) / 6));
          release(ctx, [...risen, ...dependants(s, risen)], 'revolt', `${risen.length} slaves who rose were taken in as members of the tribe.`);
          result(ctx, 'slave_revolt', 'The rising ended without blood. The slaves who rose are members now.', 'neutral');
        },
      },
      {
        label: 'Let them go', detail: 'Those who rose leave with their children. The tribe is smaller, and nobody dies.',
        apply(ctx) {
          const { s } = ctx;
          const risen = restless(s);
          const gone = [...risen, ...dependants(s, risen)];
          fact(ctx, { type: 'escaped', who: gone.map((p) => p.id), amount: gone.length, tone: 'bad', text: `${gone.length} slaves were allowed to walk away.` });
          removePeople(s, gone.map((p) => p.id));
          mood(s, -2);
          result(ctx, 'slave_revolt', 'The slaves who rose were let go.', 'neutral');
        },
      },
    ],
  },
];

/** What luck is worth on the day of a challenge before the tribe: much less than in a brawl. */
export const RING_LUCK = 20;

/** A fight under the right of challenge. Nobody dies of it, and the tribe accepts whoever wins. */
function ringFight(ctx: Ctx, rival: Person): void {
  const { s, rng } = ctx;
  const leader = person(s, s.leaderId)!;
  const on = (p: Person) => strength(p) + rng.int(0, RING_LUCK);
  if (on(leader) >= on(rival)) {
    dread(s, 6);
    rival.approval = clamp(rival.approval + 20);
    rival.fear = clamp(rival.fear + 30);
    rival.health = clamp(rival.health - 30);
    s.challengeRest = s.quarter + SETTLED;
    return result(ctx, 'ring', `The leader beat ${rival.name} in front of everyone. Nobody will challenge for two years.`, 'good', [rival.id]);
  }
  yieldByStrength(ctx, rival, true);
}

/** Two unmarried people, one from each of two feuding clans, who could be joined. With no clans named, the worst feud's. */
function betrothed(s: GameState, a?: number, b?: number): [Person, Person] | null {
  if (a == null || b == null) {
    const worst = s.pendingEvent?.id === 'clan_feud' ? { a: { id: s.pendingEvent.data.a }, b: { id: s.pendingEvent.data.b } } : quarrels(s)[0];
    if (!worst) return null;
    [a, b] = [worst.a.id, worst.b.id];
  }
  const single = (id: number, sex: 'f' | 'm') => clanMembers(s, id).filter((p) => p.sex === sex && p.partnerId == null && years(p) >= 16 && years(p) < 50).sort((x, y) => x.age - y.age || x.id - y.id);
  for (const [x, y] of [[a, b], [b, a]]) {
    const w = single(x, 'f')[0];
    const m = single(y, 'm').find((q) => w && Math.abs(q.age - w.age) <= 80);
    if (w && m) return [w, m];
  }
  return null;
}

/** The share of adults who would stand with the government: those who approve, and those too afraid not to. */
export function support(s: GameState): number {
  const grown = members(s).filter((p) => p.id !== s.leaderId);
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
