import { coolNeighbours, kinClans, provoke, raidTarget } from './neighbours';
import { enslave, keepsSlaves } from './bondage';
import { clanBlow, feudHeat, pickVictim, stir, wrong } from './clans';
import { GAP_WIDE, standing } from './wealth';
import { captives, die, related } from './demography';
import type { GameState, Person } from './types';
import { adults, avg, clamp, eff, expressed, fact, has, isSlave, removePeople, season, years, type Ctx } from './util';

/**
 * The chance that a person follows a law this quarter. Conformity matters most,
 * then fear, then approval of the government. Hunger wears obedience down.
 * What someone thinks of the government is only one part of how they act.
 */
export function obeyChance(p: Person, s?: GameState): number {
  // In a desperate tribe fear buys nothing. Under a trusted government people obey a little more.
  const fear = s && eff(s, 'fearless') ? 0 : p.fear;
  const c = 0.05 + 0.75 * (expressed(p, 'conformity') / 100) + 0.3 * (fear / 100) + 0.15 * (p.approval / 100) - p.hunger / 200 + (s ? eff(s, 'obedience') : 0);
  return clamp(c, 0.05, 0.98);
}

export const obeys = (ctx: Ctx, p: Person) => ctx.rng.chance(obeyChance(p, ctx.s));

/** The chance that an offender is caught. In a lawless tribe nobody wants to be the one who does it. */
export const catchChance = (s: GameState) => clamp(eff(s, 'catchRate'), 0, 0.9) * Math.max(0, 1 - eff(s, 'catchLoss'));

/** The share of adults who can be expected to follow the tribe's laws. */
export function compliance(s: GameState): number {
  const grown = adults(s);
  return grown.length ? avg(grown.map((p) => obeyChance(p, s))) : 1;
}

/**
 * An offender may be caught, if anyone is looking. Returns true if they were exiled.
 * Exile is for killers and for those caught a second time: casting out everyone who throws
 * a punch would empty the tribe.
 */
function punish(ctx: Ctx, p: Person, offence: string, grave = false, caught = false): boolean {
  const { s, rng } = ctx;
  if (p.id === s.leaderId || (!caught && !rng.chance(catchChance(s)))) return false;
  p.fear = clamp(p.fear + 12);
  p.approval = clamp(p.approval - 6);
  p.offences += 1;
  const serious = grave || p.offences >= 2;
  // A slave who kills is killed. There is nowhere further down to send them.
  if (isSlave(p)) {
    if (grave) {
      die(ctx, p, 'execution', `${p.name}, a slave, was put to death for ${offence}.`);
      return true;
    }
  } else if (serious && eff(s, 'bondage')) {
    // Where anyone can be bound, the tribe keeps its offenders and their labour.
    wrong(ctx, p.clan, 5, `${p.name} was made a slave`);
    enslave(ctx, [p], offence, `${p.name} was made a slave for ${offence}.`);
    return false;
  }
  if (has(s, 'exile') && serious) {
    castOut(ctx, p, offence);
    return true;
  }
  fact(ctx, { type: 'punished', who: [p.id], ref: offence, tone: 'neutral', text: `${p.name} was punished for ${offence}.` });
  return false;
}

/** The government sends someone away for good. Their clan remembers it. */
export function castOut(ctx: Ctx, p: Person, offence: string): void {
  fact(ctx, { type: 'exiled', who: [p.id], ref: offence, tone: 'bad', text: `${p.name} was exiled for ${offence}.` });
  // A clan remembers every member cast out, unless its own head did the judging.
  if (!eff(ctx.s, 'ownJudges')) wrong(ctx, p.clan, eff(ctx.s, 'oneCourt') ? 6 : 4, `${p.name} was exiled`);
  removePeople(ctx.s, [p.id]);
}

/** The chance that a person attacks someone this quarter, before any taboo. */
export function violenceChance(s: GameState, p: Person): number {
  const a = expressed(p, 'aggression') / 100;
  // Someone whose clan has a quarrel is quicker to come to blows.
  return (0.003 + a * a * a * 0.09) * (1 + p.hunger / 60) * Math.max(0.2, 1 + eff(s, 'violence')) * Math.max(0.2, 1 - p.fear / 130) * (1 + feudHeat(s, p));
}

/**
 * How much of a respectful person's violence a taboo holds back. A taboo works through everyone
 * knowing everyone; past about 60 people it thins out, and a large society needs more than custom.
 */
export function tabooHold(s: GameState): number {
  return 0.9 * Math.min(1, (60 + eff(s, 'tabooReach')) / Math.max(1, s.people.length));
}

/** What one season's raiding adds to the neighbours' enmity. */
export const RAID_ENMITY = 5;

/**
 * The neighbours forgive slowly. Left alone, their enmity settles at a wary distance; trade
 * settles it lower still.
 */
export function coolEnmity(s: GameState): void {
  if (s.neighbours.length) return coolNeighbours(s);
  const rest = has(s, 'trade') ? 5 : 15;
  s.enmity = Math.round((s.enmity + (rest - s.enmity) * (has(s, 'trade') ? 0.12 : 0.06)) * 10) / 10;
}

/**
 * In a tribe given to blood feuds, a killing is a debt. One of the dead person's kin may come for
 * the killer. Returns true if the killer died of it.
 */
function avenge(ctx: Ctx, killer: Person, victim: Person): boolean {
  const { s, rng } = ctx;
  const chance = eff(s, 'revenge');
  if (chance <= 0 || !rng.chance(chance)) return false;
  const kin = adults(s).filter((q) => q.id !== killer.id && years(q) <= 60 && (q.partnerId === victim.id || victim.partnerId === q.id || related(q, victim)));
  if (!kin.length) return false;
  const avenger = rng.pick(kin);
  if (rng.chance(0.35)) {
    fact(ctx, { type: 'violence', who: [avenger.id, killer.id], ref: 'revenge', tone: 'bad', text: `${avenger.name} killed ${killer.name} to avenge ${victim.name}.` });
    die(ctx, killer, 'violence', `${killer.name} was killed in a blood feud, aged ${years(killer)}.`);
    return true;
  }
  killer.health = clamp(killer.health - 25);
  fact(ctx, { type: 'violence', who: [avenger.id, killer.id], ref: 'revenge', tone: 'bad', text: `${avenger.name} attacked ${killer.name} to avenge ${victim.name}.` });
  return false;
}

/** Where a few hold nearly everything, those with nothing help themselves. */
function stealFromRich(ctx: Ctx): void {
  const { s, rng } = ctx;
  if (s.wealth.gap < GAP_WIDE) return;
  const grown = adults(s).filter((p) => !isSlave(p));
  const rich = grown.filter((p) => standing(s, p) >= 0.8 && p.wealth >= 3);
  if (!rich.length) return;
  for (const p of grown) {
    if (!s.people.includes(p) || standing(s, p) > -0.5 || expressed(p, 'cooperation') >= 45 || !rng.chance(0.02 * (s.wealth.gap / 50))) continue;
    const victim = rng.pick(rich);
    if (victim.id === p.id || victim.id === p.partnerId) continue;
    const taken = Math.min(victim.wealth, rng.int(2, 5));
    victim.wealth = Math.round((victim.wealth - taken) * 10) / 10;
    p.wealth = Math.round((p.wealth + taken) * 10) / 10;
    fact(ctx, { type: 'theft', ref: 'wealth', who: [p.id, victim.id], amount: taken, tone: 'bad', text: `${p.name} stole from ${victim.name}\u2019s household.` });
    if (p.id === s.leaderId || !rng.chance(catchChance(s))) continue;
    if (eff(s, 'repay')) {
      const back = Math.min(p.wealth, taken * 2);
      p.wealth = Math.round((p.wealth - back) * 10) / 10;
      victim.wealth = Math.round((victim.wealth + back) * 10) / 10;
      p.offences += 1;
      fact(ctx, { type: 'punished', who: [p.id], ref: 'theft', tone: 'neutral', text: `${p.name} was caught and made to repay ${victim.name} ${back >= taken * 2 ? 'double' : 'what they could'}.` });
      continue;
    }
    // Caught and punished: between two clans that is one more thing between them.
    if (p.clan != null && victim.clan != null && p.clan !== victim.clan) stir(ctx, p.clan, victim.clan, 3);
    punish(ctx, p, 'theft', false, true);
  }
}

/** Fights and theft. Returns violent incidents per adult, which children learn from. */
export function conflict(ctx: Ctx): number {
  const { s, rng } = ctx;
  let incidents = 0;
  const taboo = has(s, 'violence_taboo');
  for (const p of adults(s)) {
    if (!s.people.includes(p) || years(p) > 60) continue;
    let chance = violenceChance(s, p);
    if (taboo && obeys(ctx, p)) chance *= 1 - tabooHold(s);
    if (!rng.chance(chance)) continue;
    const others = adults(s).filter((q) => q.id !== p.id);
    if (!others.length) break;
    const victim = s.clans.length ? pickVictim(ctx, p, others) : rng.pick(others);
    incidents++;
    let killed = false;
    if (rng.chance(0.08 + eff(s, 'lethality'))) {
      killed = true;
      fact(ctx, { type: 'violence', who: [p.id, victim.id], ref: 'killing', tone: 'bad', text: `${p.name} killed ${victim.name} in a fight.` });
      die(ctx, victim, 'violence', `${victim.name} died of their wounds, aged ${years(victim)}.`);
      clanBlow(ctx, p, victim, true);
      if (victim.id === s.leaderId) continue;
      if (avenge(ctx, p, victim)) continue;
    } else {
      victim.health = clamp(victim.health - 25);
      victim.approval = clamp(victim.approval - 4);
      fact(ctx, { type: 'violence', who: [p.id, victim.id], ref: 'fight', tone: 'bad', text: `${p.name} attacked ${victim.name}.` });
      clanBlow(ctx, p, victim, false);
    }
    if (taboo || has(s, 'restitution') || has(s, 'chiefs_judgement')) punish(ctx, p, killed ? 'a killing' : 'violence', killed);
  }

  for (const p of adults(s)) {
    if (p.hunger <= 35 || expressed(p, 'cooperation') >= 45 || s.food < 1 || !rng.chance(0.15)) continue;
    s.food -= 1;
    p.hunger = clamp(p.hunger - 15);
    fact(ctx, { type: 'theft', who: [p.id], tone: 'bad', impact: { food: -1 }, text: `${p.name} stole from the tribe's food.` });
    punish(ctx, p, 'theft');
  }

  if (s.era === 'village') stealFromRich(ctx);

  if (has(s, 'raiding') && (season(s) === 'summer' || season(s) === 'autumn')) {
    const party = s.people.filter((p) => p.role === 'hunt' || p.role === 'guard');
    if (party.length >= 3) {
      const nerve = avg(party.map((p) => expressed(p, 'boldness'))) / 50;
      const loot = Math.round(party.length * 1.4 * nerve * (1 + eff(s, 'raidLoot')));
      s.food += loot;
      const prey = raidTarget(s);
      fact(ctx, { type: 'raid_out', ref: 'raiding', amount: loot, impact: { food: loot }, tone: 'neutral', text: `A raiding party of ${party.length} brought back ${loot} food from ${prey ? prey.name : 'the neighbours'}.` });
      // A clan does not thank the government for raiding its in-laws.
      if (prey) for (const clan of kinClans(s, prey)) wrong(ctx, clan, 3, `you raid their kin at ${prey.name}`);
      for (const p of party) if (rng.chance(0.01)) die(ctx, p, 'violence', `${p.name} was killed on a raid.`);
      provoke(s, RAID_ENMITY, prey?.id);
      if (keepsSlaves(s)) {
        // Each handful of raiders has a chance of bringing someone back. The neighbours only have so many to lose.
        let taken = 0;
        for (let i = 0; i < Math.floor(party.length / 4); i++) if (rng.chance(0.45 * nerve)) taken++;
        taken = Math.min(taken, 4);
        if (taken) {
          const group = captives(ctx, taken);
          provoke(s, 2 * taken, prey?.id);
          fact(ctx, { type: 'captured', ref: 'raiding', who: group.map((q) => q.id), amount: group.length, tone: 'neutral', text: `The raiding party brought back ${group.length} ${group.length === 1 ? 'captive' : 'captives'} to be slaves.` });
        }
      }
    }
  }
  return incidents / Math.max(1, adults(s).length);
}
