import type { PolicyDef } from '../sim/types';

// Era 1 policies. This is data: the simulation reads `effects`, `nurture`, `approval`
// and `fear` generically, so new policies rarely need new code.

const SETTLED = ['seasonal_camps', 'permanent_settlement'];

export const POLICIES: PolicyDef[] = [
  // ---- Subsistence ----
  {
    id: 'foraging_bands', name: 'Foraging bands', category: 'Subsistence',
    description: 'Foragers go out in organised groups and cover more ground.',
    cost: 6,
    effects: { forageYield: 0.15 }, nurture: { cooperation: 4 },
  },
  {
    id: 'organised_hunts', name: 'Organised hunts', category: 'Subsistence',
    description: 'Hunters plan drives and ambushes together. More meat, fewer accidents.',
    cost: 9,
    effects: { huntYield: 0.3, huntSafety: 0.5 }, nurture: { cooperation: 5, boldness: 5 },
  },
  {
    id: 'fishing', name: 'Fishing', category: 'Subsistence',
    description: 'Some of the tribe fish the rivers. A steady food source in every season.',
    cost: 8,
    effects: { fishing: 1 },
  },
  {
    id: 'crops', name: 'Plant crops', category: 'Subsistence',
    description: 'Clear ground and plant. Nothing until late summer, then a large autumn harvest.',
    cost: 15, requires: { minPop: 45, anyOf: SETTLED },
    effects: { crops: 1 }, nurture: { industry: 8, conformity: 3 },
    approval: { byTrait: { boldness: -4, industry: 4 } },
  },
  {
    id: 'herds', name: 'Keep herds', category: 'Subsistence',
    description: 'Tame and keep animals. The herd grows slowly and feeds the tribe all year, and attracts predators.',
    cost: 14, requires: { minPop: 35 },
    effects: { herds: 1 }, nurture: { industry: 4 },
    approval: { byTrait: { boldness: -3, industry: 3 } },
  },
  {
    id: 'food_stores', name: 'Food stores', category: 'Subsistence',
    description: 'Dry, smoke and store food. Far less spoils between seasons.',
    cost: 10, requires: { minPop: 40, anyOf: SETTLED },
    effects: { spoilage: -0.25 }, nurture: { industry: 3 },
    approval: { byTrait: { industry: 3, cooperation: -3 } },
  },
  {
    id: 'seed_saving', name: 'Seed saving', category: 'Subsistence',
    description: 'Keep the best seed for next year. Harvests improve.',
    cost: 9, requires: { minPop: 60, policies: ['crops', 'food_stores'] },
    effects: { cropYield: 0.3 }, nurture: { industry: 3, curiosity: 3 },
  },

  // ---- Settlement ----
  {
    id: 'roaming', name: 'Roaming', category: 'Settlement', group: 'settlement', initial: true,
    description: 'The tribe follows the game and the seasons. Good foraging and hunting, but little can be kept.',
    cost: 4,
    effects: { forageYield: 0.1, huntYield: 0.15, roaming: 1, sickness: -0.2 },
    nurture: { boldness: 3 },
  },
  {
    id: 'seasonal_camps', name: 'Seasonal camps', category: 'Settlement', group: 'settlement',
    description: 'The tribe returns to the same few camps each year. Allows stores and some planting.',
    cost: 12,
    effects: { camps: 1, cropYield: -0.3 },
    approval: { byTrait: { boldness: -3 } },
  },
  {
    id: 'permanent_settlement', name: 'Permanent settlement', category: 'Settlement', group: 'settlement',
    description: 'The tribe stays in one place. Full harvests and proper building, but the land nearby is picked over and sickness spreads.',
    cost: 21, requires: { minPop: 60 },
    effects: { settled: 1, forageYield: -0.15, huntYield: -0.15, sickness: 0.3 },
    nurture: { conformity: 4, boldness: -3 },
    approval: { byTrait: { boldness: -6, industry: 4 } },
  },
  {
    id: 'shelters', name: 'Build shelters', category: 'Settlement',
    description: 'Solid huts against the cold. Fewer deaths in winter and more children survive.',
    cost: 10, materialCost: 30, requires: { minPop: 50, anyOf: SETTLED },
    effects: { shelter: 1 }, approval: { base: 3 },
  },
  {
    id: 'palisade', name: 'Palisade', category: 'Settlement',
    description: 'A wall of stakes around the settlement. Keeps out raiders and predators.',
    cost: 14, materialCost: 60, requires: { minPop: 70, policies: ['permanent_settlement'] },
    effects: { palisade: 1, defence: 12 }, approval: { base: 2 },
  },
  {
    id: 'well_waste', name: 'Well and waste rules', category: 'Settlement', law: true,
    description: 'Clean water is kept apart from waste. Much less sickness, if people follow the rules.',
    cost: 9, requires: { minPop: 70, policies: ['permanent_settlement'] },
    effects: { sickness: -0.45 }, nurture: { conformity: 3 },
    approval: { byTrait: { conformity: 4, boldness: -4 } },
  },

  // ---- Sharing and property ----
  {
    id: 'communal_pot', name: 'Communal pot', category: 'Sharing and property', group: 'sharing', law: true,
    description: 'All food goes to the tribe and is shared equally. Nobody starves alone, but hard workers gain nothing.',
    cost: 10,
    effects: { share: 1 }, nurture: { cooperation: 10, industry: -5 },
    approval: { byTrait: { cooperation: 8, industry: -5, aggression: -3 } },
  },
  {
    id: 'hunters_share', name: 'First share to the provider', category: 'Sharing and property', group: 'sharing', law: true,
    description: 'Whoever brings food in keeps the first share. The rest goes to the tribe.',
    cost: 8,
    effects: { share: 0.6 }, nurture: { boldness: 4, industry: 3 },
    approval: { byTrait: { industry: 3, boldness: 3, cooperation: -3 } },
  },
  {
    id: 'family_stores', name: 'Family stores', category: 'Sharing and property', group: 'sharing', law: true,
    description: 'Each family keeps what it produces and gives a little to the tribe. Rewards effort, leaves the weak exposed.',
    cost: 8,
    effects: { share: 0.25 }, nurture: { industry: 8, cooperation: -8 },
    approval: { byTrait: { industry: 6, cooperation: -6 } },
  },
  {
    id: 'tribute', name: 'Tribute to the leader', category: 'Sharing and property', law: true,
    description: 'A tenth of all food goes to the leader, who uses it to reward loyalty. More authority, less goodwill.',
    cost: 9, requires: { minPop: 40 },
    effects: { tribute: 0.1, authority: 1.5 }, fear: 3, approval: { base: -6 },
  },

  // ---- Law ----
  {
    id: 'violence_taboo', name: 'Taboo on violence', category: 'Law', law: true,
    description: 'Striking another member of the tribe is forbidden. Those who respect the taboo rarely fight.',
    cost: 9,
    effects: { taboo: 1 }, nurture: { aggression: -10 },
    approval: { byTrait: { aggression: -8, cooperation: 4 } },
  },
  {
    id: 'blood_feud', name: 'Blood feud', category: 'Law', group: 'justice',
    description: 'Wrongs are answered by the wronged family. Costs nothing to run and breeds fighters.',
    cost: 4,
    effects: { violence: 0.35, lethality: 0.1 }, fear: 4, nurture: { aggression: 8, boldness: 4 },
    approval: { byTrait: { aggression: 6, cooperation: -6 } },
  },
  {
    id: 'restitution', name: 'Restitution', category: 'Law', group: 'justice',
    description: 'Offenders repay those they wronged. Slowly teaches people to settle things peacefully.',
    cost: 9, requires: { minPop: 40 },
    effects: { violence: -0.15, catchRate: 0.15 }, nurture: { cooperation: 6, aggression: -4 },
    approval: { base: 3 },
  },
  {
    id: 'chiefs_judgement', name: 'Leader\u2019s judgement', category: 'Law', group: 'justice',
    description: 'The leader hears every dispute and punishes as they see fit. Effective, and frightening.',
    cost: 10, requires: { minPop: 40 },
    effects: { violence: -0.2, catchRate: 0.3 }, fear: 10, nurture: { conformity: 8 },
    approval: { byTrait: { conformity: 5, boldness: -6 } },
  },
  {
    id: 'exile', name: 'Exile for offenders', category: 'Law',
    description: 'Killers, and anyone caught breaking the peace a second time, are cast out, along with their natures.',
    cost: 9, requires: { minPop: 50 },
    effects: { exile: 1 }, fear: 6, approval: { base: -2 },
  },
  {
    id: 'guards', name: 'Guards', category: 'Law',
    description: 'Some adults stop gathering food and keep watch instead: over the camp, and over the tribe.',
    cost: 12, requires: { minPop: 45 },
    effects: { guardShare: 0.08, catchRate: 0.3, defence: 4 }, fear: 8,
    approval: { byTrait: { boldness: -4, conformity: 3 } },
  },

  // ---- Family and upbringing ----
  {
    id: 'pair_bonding', name: 'Pair bonding customs', category: 'Family and upbringing', law: true,
    description: 'Couples are joined before the tribe and expected to stay together. More stable families, more children.',
    cost: 8,
    effects: { pairRate: 0.5, birthRate: 0.1 }, nurture: { conformity: 4, aggression: -3 },
    approval: { byTrait: { conformity: 5, boldness: -4 } },
  },
  {
    id: 'elders_teach', name: 'Elders teach the young', category: 'Family and upbringing',
    description: 'The old pass on what they know. Children are shaped faster by the tribe\u2019s customs.',
    cost: 9, requires: { minPop: 35 },
    effects: { teach: 0.5 }, nurture: { curiosity: 6, conformity: 6 },
    approval: { byTrait: { conformity: 4, curiosity: -3 } },
  },
  {
    id: 'warrior_training', name: 'Warrior training', category: 'Family and upbringing',
    description: 'The young are trained to fight. A stronger tribe, and a more violent one.',
    cost: 10, requires: { minPop: 50 },
    effects: { defence: 8 }, nurture: { aggression: 20, boldness: 12, cooperation: -4 },
    approval: { byTrait: { aggression: 6, cooperation: -4 } },
  },
  {
    id: 'fosterage', name: 'Fosterage between families', category: 'Family and upbringing',
    description: 'Children spend years in another family\u2019s care. Orphans are fed, and children take after the tribe more than their parents.',
    cost: 8, requires: { minPop: 50 },
    effects: { fosterage: 1 }, nurture: { cooperation: 8 }, approval: { base: -2 },
  },

  // ---- Belief and custom ----
  {
    id: 'storytelling', name: 'Storytelling nights', category: 'Belief and custom',
    description: 'The tribe gathers to tell its stories. People like it, and children grow up asking questions.',
    cost: 6,
    nurture: { curiosity: 8, cooperation: 3 }, approval: { base: 3 },
  },
  {
    id: 'rites_of_passage', name: 'Rites of passage', category: 'Belief and custom',
    description: 'The young must prove themselves to be counted as adults.',
    cost: 9, requires: { minPop: 40 },
    nurture: { boldness: 8, conformity: 8 }, approval: { byTrait: { conformity: 5 } },
  },
  {
    id: 'ancestor_veneration', name: 'Ancestor veneration', category: 'Belief and custom',
    description: 'The dead watch over the tribe and expect its customs to be kept. Obedience rises; new ideas are distrusted.',
    cost: 10, requires: { minPop: 35 },
    nurture: { conformity: 14, curiosity: -6 },
    approval: { byTrait: { conformity: 8, curiosity: -5 } },
  },
  {
    id: 'feasts', name: 'Seasonal feasts', category: 'Belief and custom',
    description: 'Each autumn the tribe feasts if it can afford to. Costs food, buys goodwill.',
    cost: 8,
    effects: { feast: 1 }, nurture: { cooperation: 5 },
  },

  // ---- Outsiders ----
  {
    id: 'wary', name: 'Wary of strangers', category: 'Outsiders', group: 'outsiders', initial: true,
    description: 'Strangers are watched, and sometimes allowed to stay.',
    cost: 4,
    effects: { immigration: 1 },
  },
  {
    id: 'welcome', name: 'Welcome strangers', category: 'Outsiders', group: 'outsiders',
    description: 'Anyone willing to work may join. The tribe grows faster, and newcomers bring their own natures.',
    cost: 8,
    effects: { immigration: 3, sickness: 0.1 }, nurture: { curiosity: 6 },
    approval: { byTrait: { conformity: -8, curiosity: 5 } },
  },
  {
    id: 'closed', name: 'Closed tribe', category: 'Outsiders', group: 'outsiders',
    description: 'Nobody from outside may join.',
    cost: 6,
    effects: { immigration: 0, sickness: -0.1 }, nurture: { conformity: 6, curiosity: -6 },
    approval: { byTrait: { conformity: 5, curiosity: -5 } },
  },
  {
    id: 'trade', name: 'Trade with neighbours', category: 'Outsiders',
    description: 'Exchange what the tribe has for what it lacks. Brings materials, ideas and the occasional illness.',
    cost: 10, requires: { minPop: 45, anyOf: ['wary', 'welcome'] },
    effects: { trade: 1, sickness: 0.1 }, nurture: { curiosity: 6 },
    approval: { byTrait: { curiosity: 4, conformity: -4 } },
  },
  {
    id: 'raiding', name: 'Raid the neighbours', category: 'Outsiders',
    description: 'Take what others have gathered. Food and glory for the bold, and enemies who remember.',
    cost: 12, requires: { minPop: 35 },
    effects: { raiding: 1 }, nurture: { aggression: 12, boldness: 6 },
    approval: { byTrait: { aggression: 8, cooperation: -8 } },
  },

  // ---- Governance ----
  {
    id: 'council', name: 'Council of elders', category: 'Governance',
    description: 'The heads of the oldest families advise the leader. More authority, fewer plots.',
    cost: 18, requires: { minPop: 60 },
    effects: { authority: 1, authorityCap: 5, plots: -0.3 }, approval: { base: 5 },
  },
  {
    id: 'assembly', name: 'Tribal assembly', category: 'Governance',
    description: 'Every adult has a voice. Much more authority, but every two years the tribe votes on whether you keep it.',
    cost: 22, requires: { minPop: 100, policies: ['council'] },
    effects: { authority: 1.5, authorityCap: 10, plots: -0.3, vote: 1 }, approval: { base: 8 },
  },
];

export const POLICY_BY_ID: Record<string, PolicyDef> = Object.fromEntries(POLICIES.map((p) => [p.id, p]));

export const CATEGORIES = [
  'Subsistence',
  'Settlement',
  'Sharing and property',
  'Law',
  'Family and upbringing',
  'Belief and custom',
  'Outsiders',
  'Governance',
];
