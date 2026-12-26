import { die } from './demography';
import type { GameState, Person } from './types';
import { adults, avg, clamp, eff, expressed, fact, has, removePeople, season, years, type Ctx } from './util';

/**
 * The chance that a person follows a law this quarter. Conformity matters most,
 * then fear, then approval of the government. Hunger wears obedience down.
 * What someone thinks of the government is only one part of how they act.
 */
export function obeyChance(p: Person): number {
  const c = 0.05 + 0.75 * (expressed(p, 'conformity') / 100) + 0.3 * (p.fear / 100) + 0.15 * (p.approval / 100) - p.hunger / 200;
  return clamp(c, 0.05, 0.98);
}

export const obeys = (ctx: Ctx, p: Person) => ctx.rng.chance(obeyChance(p));

/** The share of adults who can be expected to follow the tribe's laws. */
export function compliance(s: GameState): number {
  const grown = adults(s);
  return grown.length ? avg(grown.map(obeyChance)) : 1;
}

/**
 * An offender may be caught, if anyone is looking. Returns true if they were exiled.
 * Exile is for killers and for those caught a second time: casting out everyone who throws
 * a punch would empty the tribe.
 */
function punish(ctx: Ctx, p: Person, offence: string, grave = false): boolean {
  const { s, rng } = ctx;
  if (p.id === s.leaderId || !rng.chance(clamp(eff(s, 'catchRate'), 0, 0.9))) return false;
  p.fear = clamp(p.fear + 12);
  p.approval = clamp(p.approval - 6);
  p.offences += 1;
  if (has(s, 'exile') && (grave || p.offences >= 2)) {
    fact(ctx, { type: 'exiled', who: [p.id], ref: offence, tone: 'bad', text: `${p.name} was exiled for ${offence}.` });
    removePeople(s, [p.id]);
    return true;
  }
  fact(ctx, { type: 'punished', who: [p.id], ref: offence, tone: 'neutral', text: `${p.name} was punished for ${offence}.` });
  return false;
}

/** The chance that a person attacks someone this quarter, before any taboo. */
export function violenceChance(s: GameState, p: Person): number {
  const a = expressed(p, 'aggression') / 100;
  return (0.003 + a * a * a * 0.09) * (1 + p.hunger / 60) * Math.max(0.2, 1 + eff(s, 'violence')) * Math.max(0.2, 1 - p.fear / 130);
}

/**
 * How much of a respectful person's violence a taboo holds back. A taboo works through everyone
 * knowing everyone; past about 60 people it thins out, and a large society needs more than custom.
 */
export function tabooHold(s: GameState): number {
  return 0.9 * Math.min(1, 60 / Math.max(1, s.people.length));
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
    const victim = rng.pick(others);
    incidents++;
    let killed = false;
    if (rng.chance(0.08 + eff(s, 'lethality'))) {
      killed = true;
      fact(ctx, { type: 'violence', who: [p.id, victim.id], ref: 'killing', tone: 'bad', text: `${p.name} killed ${victim.name} in a fight.` });
      die(ctx, victim, 'violence', `${victim.name} died of their wounds, aged ${years(victim)}.`);
      if (victim.id === s.leaderId) continue;
    } else {
      victim.health = clamp(victim.health - 25);
      victim.approval = clamp(victim.approval - 4);
      fact(ctx, { type: 'violence', who: [p.id, victim.id], ref: 'fight', tone: 'bad', text: `${p.name} attacked ${victim.name}.` });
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

  if (has(s, 'raiding') && (season(s) === 'summer' || season(s) === 'autumn')) {
    const party = s.people.filter((p) => p.role === 'hunt' || p.role === 'guard');
    if (party.length >= 3) {
      const nerve = avg(party.map((p) => expressed(p, 'boldness'))) / 50;
      const loot = Math.round(party.length * 1.4 * nerve);
      s.food += loot;
      fact(ctx, { type: 'raid_out', ref: 'raiding', amount: loot, impact: { food: loot }, tone: 'neutral', text: `A raiding party of ${party.length} brought back ${loot} food from the neighbours.` });
      for (const p of party) if (rng.chance(0.01)) die(ctx, p, 'violence', `${p.name} was killed on a raid.`);
    }
  }
  return incidents / Math.max(1, adults(s).length);
}
