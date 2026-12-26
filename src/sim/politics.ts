import { GOVERNANCE } from '../content/governance';
import type { GameState, GovernanceId, Person } from './types';
import { adults, expressed, years } from './util';

/** Who holds power under a given form of governance. */
export function pickLeader(s: GameState, form: GovernanceId): Person | undefined {
  const grown = adults(s);
  if (!grown.length) return undefined;
  const best = (score: (p: Person) => number) => grown.reduce((a, b) => (score(b) > score(a) ? b : a));
  if (form === 'elder') return best((p) => p.age);
  const prime = (p: Person) => (years(p) >= 18 && years(p) <= 50 ? 0 : -40);
  if (form === 'leader') return best((p) => expressed(p, 'cooperation') + expressed(p, 'boldness') + expressed(p, 'curiosity') + prime(p));
  return best((p) => expressed(p, 'aggression') + expressed(p, 'boldness') + p.health / 2 + prime(p) + (p.sex === 'm' ? 5 : 0));
}

export const governanceOf = (s: GameState) => (s.governance ? GOVERNANCE[s.governance] : null);
