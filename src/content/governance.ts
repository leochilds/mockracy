import type { GovernanceDef, GovernanceId } from '../sim/types';

export const GOVERNANCE: Record<GovernanceId, GovernanceDef> = {
  elder: {
    id: 'elder',
    name: 'The eldest rules',
    summary: 'The oldest living person speaks for the tribe. Authority flows from respect for tradition.',
    strengths: 'Steady authority from a conforming tribe. Few plots. Customs and beliefs are cheap to establish.',
    risk: 'Low authority cap, so change is slow. Each elder\u2019s death unsettles the tribe.',
    authorityCap: 30,
    discounts: { 'Belief and custom': 0.7, 'Family and upbringing': 0.8 },
    baseFear: 8,
    plotFactor: 0.5,
    demand: { who: 'the older heads of the tribe', kept: { approval: 3, authority: 2 }, ignored: { approval: -4, authority: -6, fear: 0, speaker: 0 } },
  },
  leader: {
    id: 'leader',
    name: 'A natural leader',
    summary: 'Someone with the knack for it leads by consent. Authority flows from approval.',
    strengths: 'Flexible. Sharing and outsider policies are cheap. A happy tribe gives a lot of authority.',
    risk: 'Authority dries up when approval falls, and a tribe that stops approving stops following.',
    authorityCap: 40,
    discounts: { 'Sharing and property': 0.7, Outsiders: 0.8 },
    baseFear: 4,
    plotFactor: 1,
    demand: { who: 'the tribe', kept: { approval: 6, authority: 0 }, ignored: { approval: -10, authority: 0, fear: 0, speaker: 0 } },
  },
  strongest: {
    id: 'strongest',
    name: 'The strongest rules',
    summary: 'The most dangerous person in the tribe takes charge. Authority flows from fear.',
    strengths: 'The most authority, and law is cheap to impose.',
    risk: 'Fear fades unless it is maintained, and the bold and aggressive will try to take your place.',
    authorityCap: 50,
    discounts: { Law: 0.7, Belonging: 0.8 },
    baseFear: 34,
    plotFactor: 2.2,
    demand: { who: 'those strong enough to say it to your face', kept: { approval: 4, authority: 0 }, ignored: { approval: -4, authority: 0, fear: -6, speaker: -30 } },
  },
};

export const GOVERNANCE_LIST: GovernanceDef[] = [GOVERNANCE.elder, GOVERNANCE.leader, GOVERNANCE.strongest];
