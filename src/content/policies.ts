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
    approval: { byWealth: -6, byTrait: { cooperation: 8, industry: -5, aggression: -3 } },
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
    approval: { byWealth: 4, byTrait: { industry: 6, cooperation: -6 } },
  },
  {
    id: 'tribute', name: 'Tribute to the leader', category: 'Sharing and property', law: true,
    description: 'A tenth of all food goes to the leader, who uses it to reward loyalty. More authority, less goodwill.',
    cost: 9, requires: { minPop: 40 },
    effects: { tribute: 0.1, authority: 1.5 }, fear: 3, approval: { base: -6 },
  },

  // Land and inheritance: who holds what, once there is something to hold. Matters for a village.
  {
    id: 'common_land', name: 'Land held in common', category: 'Sharing and property', group: 'land', initial: true,
    description: 'The fields and the herds belong to everyone. Nobody grows rich on them, and nobody tends them as their own.',
    cost: 10, requires: { era: 'village' },
    approval: { byWealth: -3, byTrait: { cooperation: 3 } },
  },
  {
    id: 'clan_land', name: 'Each clan holds its land', category: 'Sharing and property', group: 'land',
    description: 'Fields and herds belong to the clans. Each keeps back part of what it grows and shares it among its own. Clans with good land and many hands pull ahead of the others.',
    cost: 12, requires: { era: 'village' },
    effects: { cropYield: 0.1, landKeep: 0.25, clanLand: 1 }, nurture: { conformity: 3 },
    approval: { byTrait: { conformity: 3, curiosity: -2 } },
  },
  {
    id: 'household_land', name: 'Each household holds its land', category: 'Sharing and property', group: 'land',
    description: 'Every household works its own fields and keeps much of what they give. People work hardest for themselves, and the gap between rich and poor grows fastest.',
    cost: 14, requires: { era: 'village' },
    effects: { cropYield: 0.2, landKeep: 0.45 }, nurture: { industry: 6, cooperation: -6 },
    approval: { byWealth: 6, byTrait: { industry: 5, cooperation: -5 } },
  },
  {
    id: 'inherit_children', name: 'Children inherit equally', category: 'Sharing and property', group: 'inheritance', initial: true,
    description: 'What the dead held is split among their children. Wealth thins out with every generation.',
    cost: 8, requires: { era: 'village' },
  },
  {
    id: 'inherit_eldest', name: 'The eldest inherits', category: 'Sharing and property', group: 'inheritance',
    description: 'One child takes everything. Wealth stays whole and gathers in a few hands; younger children start with nothing.',
    cost: 8, requires: { era: 'village' },
    approval: { byWealth: 3, byTrait: { conformity: 3, cooperation: -2 } },
  },
  {
    id: 'inherit_clan', name: 'The clan inherits', category: 'Sharing and property', group: 'inheritance',
    description: 'What the dead held is shared out among their clan. Evens things out within a clan, not between clans.',
    cost: 8, requires: { era: 'village' },
    approval: { byWealth: -2, byTrait: { conformity: 4 } },
  },
  {
    id: 'inherit_village', name: 'The village inherits', category: 'Sharing and property', group: 'inheritance',
    description: 'What the dead held goes to the common store. Nobody is born rich, and nobody can provide for their children.',
    cost: 12, requires: { era: 'village' },
    approval: { base: -2, byWealth: -8, byTrait: { cooperation: 4 } },
  },
  {
    id: 'store_levy', name: 'Levy on full stores', category: 'Sharing and property',
    description: 'Each season a tenth of what a household holds beyond the ordinary is taken for the common store. Those who hold most pay, and resent it.',
    cost: 12, requires: { era: 'village' },
    effects: { levy: 0.1, authority: 0.5 }, approval: { base: -1, byWealth: -7 },
  },
  {
    id: 'winter_gifts', name: 'Winter gifts to those with least', category: 'Sharing and property',
    description: 'Every winter the common store gives food to the quarter of people who hold least. Costs food, narrows the gap.',
    cost: 8, requires: { era: 'village' },
    effects: { gifts: 1 }, approval: { base: 2, byWealth: -3, byTrait: { cooperation: 4 } },
  },
  {
    id: 'theft_repaid', name: 'Thieves repay double', category: 'Sharing and property',
    description: 'Someone caught stealing from another household pays back twice what they took, and the matter ends there. Without it a thief is punished, and a theft across clans makes bad blood.',
    cost: 6, requires: { era: 'village' },
    effects: { repay: 1 }, approval: { base: 1, byWealth: 2 },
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
    description: 'Children spend years in another family\u2019s care. Orphans are fed, and children take after the tribe more than their parents. In a village it ties clans together, and their quarrels cool faster.',
    cost: 8, requires: { minPop: 50 },
    effects: { fosterage: 1, kinship: 1 }, nurture: { cooperation: 8 }, approval: { base: -2 },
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

  // ---- Belonging ----
  {
    id: 'joiners_are_members', name: 'Whoever joins is one of us', category: 'Belonging', group: 'membership', initial: true,
    description: 'A stranger who is let in is a member of the tribe from that day, with the same say as anyone.',
    cost: 5,
  },
  {
    id: 'membership_trial', name: 'Trial for newcomers', category: 'Belonging', group: 'membership',
    description: 'Those who join live with the tribe as newcomers, with no say. After two years without offence they face a trial each spring; the bold and hard-working pass it and become members.',
    cost: 9, requires: { minPop: 35 },
    effects: { trial: 1 }, nurture: { conformity: 3, boldness: 3 },
    approval: { byTrait: { conformity: 6, curiosity: -3 } },
  },
  {
    id: 'members_by_birth', name: 'Only those born here belong', category: 'Belonging', group: 'membership',
    description: 'Strangers may live with the tribe but never have a say in it. Their children, born here, are members.',
    cost: 9, requires: { minPop: 35 },
    effects: { bornOnly: 1 }, nurture: { conformity: 5, curiosity: -3 },
    approval: { byTrait: { conformity: 8, curiosity: -5, cooperation: -3 } },
  },
  {
    id: 'no_slaves', name: 'No one is owned', category: 'Belonging', group: 'slavery', initial: true,
    description: 'Nobody in the tribe belongs to anyone else. Returning to this frees every slave.',
    cost: 8,
  },
  {
    id: 'captive_slaves', name: 'Captives are kept as slaves', category: 'Belonging', group: 'slavery',
    description: 'People taken on raids, and raiders beaten off, are kept and put to work. They must be fed and held; they have no say and do not fight. Everything they gather is the tribe\u2019s.',
    cost: 10, requires: { minPop: 35 },
    effects: { captives: 1 }, fear: 2, nurture: { aggression: 4, cooperation: -4 },
    approval: { base: -1, byTrait: { aggression: 5, cooperation: -6 } },
  },
  {
    id: 'bondage_wide', name: 'Anyone can be made a slave', category: 'Belonging', group: 'slavery',
    description: 'Captives are kept, and so are the tribe\u2019s own: killers and repeat offenders are made slaves instead of being cast out, and a starving household may bind itself to the tribe to be fed.',
    cost: 14, requires: { minPop: 50 },
    effects: { captives: 1, bondage: 1 }, fear: 6, nurture: { aggression: 4, cooperation: -6, conformity: 4 },
    approval: { base: -4, byTrait: { aggression: 4, cooperation: -8, conformity: 3 } },
  },
  {
    id: 'free_birth', name: 'Children of slaves are born free', category: 'Belonging',
    description: 'Nobody is born a slave. A slave\u2019s child is a member of the tribe from birth.',
    cost: 8, requires: { anyOf: ['captive_slaves', 'bondage_wide'] },
    effects: { freeBirth: 1 },
    approval: { byTrait: { cooperation: 4, aggression: -3 } },
  },
  {
    id: 'earned_freedom', name: 'Slaves can earn a place', category: 'Belonging',
    description: 'A slave who serves five years without offence is taken in as a member, with their young children. Slaves with something to hope for are easier to hold.',
    cost: 9, requires: { anyOf: ['captive_slaves', 'bondage_wide'] },
    effects: { manumit: 1 },
    approval: { byTrait: { cooperation: 4, conformity: -4 } },
  },
  {
    id: 'slaves_eat_last', name: 'Slaves eat last', category: 'Belonging',
    description: 'When food is short, members are fed first and slaves get what is left. Hungry slaves work worse, run, and rise.',
    cost: 6, requires: { anyOf: ['captive_slaves', 'bondage_wide'] },
    effects: { slavesLast: 1 },
    approval: { base: 2, byTrait: { cooperation: -5, aggression: 3 } },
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
  {
    id: 'right_of_challenge', name: 'Right of challenge', category: 'Governance',
    description: 'Each spring anyone strong enough may challenge the leader before the tribe. A leader who loses stands down and lives, and little authority is lost. Fewer plot, but a successful killing in the night then ends your government: it shows the agreement to be worth nothing.',
    cost: 12, requires: { minPop: 35, governance: ['strongest'] },
    effects: { ring: 1, plots: -0.3 }, nurture: { boldness: 4, aggression: 3 },
    approval: { base: 2, byTrait: { boldness: 4, aggression: 3, cooperation: -3 } },
  },

  // ---------------- Clans (a village's matter) ----------------
  {
    id: 'descent_mother', name: 'Descent through the mother', category: 'Clans', group: 'descent', initial: true,
    description: 'A child is of its mother\u2019s clan. A man\u2019s heirs within his clan are his sisters\u2019 children, not his own.',
    cost: 0, requires: { era: 'village' },
  },
  {
    id: 'descent_father', name: 'Descent through the father', category: 'Clans', group: 'descent',
    description: 'A child is of its father\u2019s clan. A chief\u2019s own children are of the ruling clan and can follow them. Those already born stay where they are.',
    cost: 10, requires: { era: 'village' },
    approval: { byTrait: { conformity: -2, boldness: 2 } },
    effects: { paternal: 1 },
  },
  {
    id: 'marry_any', name: 'Marry as they choose', category: 'Clans', group: 'marriage', initial: true,
    description: 'People take partners within their clan or outside it, as it falls out.',
    cost: 0, requires: { era: 'village' },
  },
  {
    id: 'marry_out', name: 'Marry outside the clan', category: 'Clans', group: 'marriage',
    description: 'Nobody may take a partner from their own clan. Every marriage ties two clans together; some people wait longer for a partner.',
    cost: 8, requires: { era: 'village' },
    approval: { byTrait: { curiosity: 2, conformity: -2 } },
    effects: { marryOut: 1 },
  },
  {
    id: 'marry_within', name: 'Marry within the clan', category: 'Clans', group: 'marriage',
    description: 'People take partners from their own clan where they can. What a clan holds stays in it, and the clans grow apart.',
    cost: 8, requires: { era: 'village' },
    approval: { byTrait: { conformity: 3, curiosity: -3 }, byWealth: 2 },
    effects: { marryIn: 1 },
  },
  {
    id: 'clans_adopt', name: 'Clans adopt the kinless', category: 'Clans',
    description: 'A member with no kin here is taken in by the smallest clan, their children with them, instead of standing outside the clans.',
    cost: 8, requires: { era: 'village' },
    approval: { base: 1, byTrait: { cooperation: 3, conformity: -2 } },
    effects: { adopt: 1 }, nurture: { cooperation: 2 },
  },
  {
    id: 'blood_price_clans', name: 'Blood price between clans', category: 'Clans',
    description: 'When someone of one clan kills someone of another, the killer\u2019s clan pays the victim\u2019s from what it holds, and the matter is mostly closed.',
    cost: 9, requires: { era: 'village' },
    approval: { base: 1, byTrait: { cooperation: 3, aggression: -3 } },
    effects: { bloodPrice: 1 },
  },
  {
    id: 'heads_judge', name: 'Clan heads judge their own', category: 'Clans', group: 'courts',
    description: 'Each head deals with their own people. No clan holds a punishment against you, and people fear your government less.',
    cost: 7, requires: { era: 'village' },
    approval: { byTrait: { conformity: 3 } }, fear: -3,
    effects: { ownJudges: 1 },
  },
  {
    id: 'one_court', name: 'One court for all', category: 'Clans', group: 'courts',
    description: 'Whatever their clan, people answer to the same court. It gives your government standing, and a clan takes each exile of its own harder.',
    cost: 12, requires: { era: 'village', anyOf: ['restitution', 'chiefs_judgement'] },
    approval: { byTrait: { conformity: -2, cooperation: 2 } }, fear: 3,
    effects: { authority: 1, oneCourt: 1, catchRate: 0.1 },
  },
  {
    id: 'feast_of_clans', name: 'Feast of all clans', category: 'Clans',
    description: 'Each spring, if the stores allow, every clan sits at one table. It eases bad blood between clans and what they hold against you.',
    cost: 8, requires: { era: 'village' },
    approval: { base: 2, byTrait: { cooperation: 2 } },
  },
  {
    id: 'ruling_clan_privilege', name: 'Privileges for the ruling clan', category: 'Clans',
    description: 'The chief\u2019s kin take the best places, the first share and the last word. They stand behind you; every other clan keeps count.',
    cost: 6, requires: { era: 'village', governance: ['chief'] },
    approval: { byRulingClan: 6 },
    effects: { authority: 1.5, privilege: 1 },
  },

  // ---------------- Crafts (a village's matter) ----------------
  {
    id: 'full_time_crafters', name: 'Keep specialists', category: 'Crafts',
    description: 'Some people stop gathering and do one thing well: toolmakers, potters, healers, and traders where the village trades. The village keeps as many as its stores can feed, up to about one worker in eight.',
    cost: 10, requires: { era: 'village', policies: ['food_stores'] },
    approval: { byTrait: { curiosity: 3, conformity: -2 } },
    effects: { specialists: 1 }, nurture: { curiosity: 2 },
  },
  {
    id: 'apprenticeship', name: 'Apprenticeship', category: 'Crafts',
    description: 'A child is bound to a parent\u2019s craft from the age of ten and learns twice as much of it. Skill is kept across generations; children grow up more industrious and less curious.',
    cost: 7, requires: { era: 'village', policies: ['full_time_crafters'] },
    approval: { byTrait: { conformity: 3, curiosity: -2 } },
    effects: { apprentice: 1 }, nurture: { industry: 4, curiosity: -2 },
  },
  {
    id: 'market_day', name: 'Market day', category: 'Crafts',
    description: 'A day each season when the neighbours come to trade. Traders bring back half as much again, every specialist earns more, and people enjoy it.',
    cost: 8, requires: { era: 'village', policies: ['full_time_crafters', 'trade'] },
    approval: { base: 2, byTrait: { curiosity: 2 }, byWealth: 1 },
    effects: { market: 0.5, content: 1 },
  },
  {
    id: 'crafts_open', name: 'Crafts open to anyone', category: 'Crafts', group: 'craft_access', initial: true,
    description: 'A place at a craft goes to whoever was raised to it or is best suited, whatever their clan.',
    cost: 0, requires: { era: 'village' },
  },
  {
    id: 'crafts_in_clan', name: 'Crafts kept in the clan', category: 'Crafts', group: 'craft_access',
    description: 'Only kin of those who practise a craft may take it up. Clans that hold a craft like it and grow rich by it; a craft can die out with a clan.',
    cost: 6, requires: { era: 'village', policies: ['full_time_crafters'] },
    approval: { byTrait: { conformity: 3, curiosity: -3 }, byWealth: 3 },
    effects: { craftsInClan: 1 },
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
  'Belonging',
  'Clans',
  'Crafts',
  'Governance',
];
