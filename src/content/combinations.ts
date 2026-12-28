import type { CombinationDef } from '../sim/types';

/**
 * Strengths and dangers: special situations that exist only while two or three other things are
 * true at once. A strength rewards holding competing pulls in balance; a danger is what happens
 * when problems meet. Thresholds are read from the same numbers the picture of society shows.
 */
export const COMBINATIONS: CombinationDef[] = [
  // ---------------- Strengths ----------------
  {
    id: 'disciplined_warriors', name: 'Disciplined warriors', tone: 'good',
    parts: [{ node: 'trait:aggression', min: 60 }, { node: 'trait:cooperation', min: 60 }],
    text: 'The tribe is fierce and works together, so its fighters hold a line instead of brawling.',
    does: 'The tribe fights 30% stronger, loses fewer when it is beaten, and its raiding parties bring back more.',
    effects: { drill: 0.3, raidLoot: 0.25, fewerLosses: 1 },
    nurture: { conformity: 4 },
    feeds: [
      { to: 'situation:raids', sign: -1, weight: 3, why: 'Fighters who hold together are worth more than their number.' },
      { to: 'trait:conformity', sign: 1, weight: 1, why: 'Children who grow up among drilled fighters learn to keep their place in the line.' },
    ],
  },
  {
    id: 'great_hunts', name: 'Great hunts', tone: 'good',
    parts: [{ node: 'trait:boldness', min: 60 }, { node: 'trait:cooperation', min: 60 }],
    text: 'Bold people who trust each other take on game that no lone hunter would face.',
    does: 'Hunters bring back 20% more and are hurt less often, and the tribe faces wild animals with more nerve. The game is hunted out faster.',
    effects: { huntYield: 0.2, huntSafety: 0.3, nerve: 0.1, gameToll: 0.2 },
    feeds: [
      { to: 'situation:hunger', sign: -1, weight: 2, why: 'Hunters bring back more.' },
      { to: 'situation:game', sign: 1, weight: 1, why: 'Better hunters empty the land sooner.' },
    ],
  },
  {
    id: 'makers', name: 'Makers', tone: 'good',
    parts: [{ node: 'trait:curiosity', min: 60 }, { node: 'trait:industry', min: 60 }],
    text: 'Curious people who also work hard do not just wonder how a thing could be done better: they make it.',
    does: 'Half as many materials again, and better tools: foraging and fields give 10% more.',
    effects: { forageYield: 0.1, cropYield: 0.1, craft: 0.5 },
    nurture: { curiosity: 3 },
    feeds: [
      { to: 'situation:hunger', sign: -1, weight: 1, why: 'Better tools bring in more food.' },
      { to: 'trait:curiosity', sign: 1, weight: 1, why: 'Children who grow up among makers ask how things work.' },
    ],
  },
  {
    id: 'one_people', name: 'One people', tone: 'good',
    parts: [{ node: 'trait:cooperation', min: 65 }, { node: 'trait:conformity', min: 65 }],
    text: 'People who help each other and keep to the same customs think of the tribe as one household.',
    does: 'People give more of what they have, fights are fewer, and a taboo on violence keeps its hold in a tribe of up to 100, not 60.',
    effects: { generosity: 0.1, tabooReach: 40, violence: -0.15 },
    feeds: [
      { to: 'situation:violence', sign: -1, weight: 2, why: 'People who see the tribe as one household settle quarrels sooner.' },
      { to: 'situation:hunger', sign: -1, weight: 1, why: 'More of what is gathered reaches those who have none.' },
    ],
  },
  {
    id: 'trusted_rule', name: 'Trusted rule', tone: 'good',
    parts: [{ node: 'feeling:approval', min: 75 }, { node: 'feeling:fear', max: 20 }],
    text: 'The tribe approves of its government and is not afraid of it. What it is asked to do, it does willingly.',
    does: 'One more authority each season, strangers come more often, laws are kept a little better and plots find fewer listeners.',
    effects: { authorityGain: 1, renown: 0.4, plots: -0.3, obedience: 0.05 },
    feeds: [
      { to: 'situation:plots', sign: -1, weight: 2, why: 'Nobody listens to a plotter under a government they trust.' },
      { to: 'situation:defiance', sign: -1, weight: 1, why: 'People keep the laws of a government they trust.' },
    ],
  },
  {
    id: 'open_minds', name: 'Open minds', tone: 'good',
    parts: [{ node: 'trait:curiosity', min: 60 }, { node: 'trait:boldness', min: 60 }, { node: 'feeling:approval', min: 50 }],
    text: 'Curious, bold people who think well of their government will try what it proposes.',
    does: 'Changing a policy costs 15% less, and adults take to new ways half as fast again. If approval falls, the same boldness turns against you.',
    effects: { reform: -0.15, adultLearning: 0.5 },
    feeds: [],
  },
  {
    id: 'thriving', name: 'Thriving', tone: 'good',
    parts: [{ node: 'situation:hunger', max: 6 }, { node: 'situation:sickness', max: 15 }, { node: 'measure:stores', min: 75 }],
    text: 'Nobody is hungry, few are ill and there is food put by for a season and a half. People expect next year to be good.',
    does: 'More children are born, and people think better of the government.',
    effects: { birthRate: 0.15, content: 3 },
    feeds: [
      { to: 'feeling:approval', sign: 1, weight: 1, why: 'People credit the government for good years.' },
      { to: 'situation:discontent', sign: -1, weight: 1, why: 'It is hard to be angry on a full stomach in good health.' },
    ],
  },

  // ---------------- Dangers ----------------
  {
    id: 'desperation', name: 'Desperation', tone: 'bad',
    parts: [{ node: 'feeling:fear', min: 50 }, { node: 'situation:hunger', min: 40 }],
    text: 'A frightened tribe that is also starving has nothing left to lose. Fear stops working.',
    does: 'Fear no longer buys obedience and no longer holds slaves. Households leave twice as readily.',
    effects: { fearless: 1, exodus: 1, content: -3 },
    feeds: [
      { to: 'situation:defiance', sign: 1, weight: 3, why: 'The starving are not kept in line by fear.' },
      { to: 'situation:bondage', sign: 1, weight: 3, why: 'Starving slaves stop fearing what can be done to them.' },
      { to: 'situation:discontent', sign: 1, weight: 1, why: 'People hate a government that frightens them and cannot feed them.' },
    ],
  },
  {
    id: 'warriors_without_cause', name: 'Warriors without a cause', tone: 'bad',
    parts: [{ node: 'trait:aggression', min: 60 }, { node: 'trait:boldness', min: 60 }, { node: 'trait:cooperation', max: 45 }],
    text: 'Fierce, bold people with no loyalty to each other turn on whoever is nearest, and on whoever leads.',
    does: 'Fights are more frequent and deadlier, and those who would move against the leader act half as often again.',
    effects: { lethality: 0.06, plots: 0.5, violence: 0.15 },
    feeds: [
      { to: 'situation:violence', sign: 1, weight: 2, why: 'Fighters with nobody to fight for fight each other.' },
      { to: 'situation:plots', sign: 1, weight: 2, why: 'Every one of them thinks they should lead.' },
    ],
  },
  {
    id: 'blood_feuds', name: 'Blood feuds', tone: 'bad',
    parts: [{ node: 'situation:violence', min: 40 }, { node: 'trait:cooperation', max: 40 }],
    text: 'Where fights are common and families look only to their own, a killing is a debt the dead person\u2019s kin collect.',
    does: 'Half of all killings are answered by the victim\u2019s family. Children grow up fiercer and less willing to help outsiders.',
    effects: { revenge: 0.5, violence: 0.15 },
    nurture: { aggression: 4, cooperation: -4 },
    feeds: [
      { to: 'situation:violence', sign: 1, weight: 3, why: 'Every killing calls for another.' },
      { to: 'trait:aggression', sign: 1, weight: 1, why: 'Children are raised to settle the family\u2019s scores.' },
      { to: 'trait:cooperation', sign: -1, weight: 1, why: 'Children are raised to trust only their own.' },
    ],
  },
  {
    id: 'lawlessness', name: 'Lawlessness', tone: 'bad',
    parts: [{ node: 'situation:defiance', min: 50 }, { node: 'situation:violence', min: 30 }],
    text: 'When most people ignore the law and fights are common, nobody is willing to be the one who enforces it.',
    does: 'Offenders are caught half as often, you gain one less authority each season, and people stop fearing the government.',
    effects: { catchLoss: 0.5, authorityGain: -1, fearShift: -4, content: -2 },
    feeds: [
      { to: 'feeling:fear', sign: -1, weight: 1, why: 'Nobody fears a government that cannot enforce its own laws.' },
      { to: 'situation:discontent', sign: 1, weight: 1, why: 'People think less of a government that cannot keep order.' },
    ],
  },
  {
    id: 'ripe_for_rising', name: 'Ripe for a rising', tone: 'bad',
    parts: [{ node: 'situation:discontent', min: 50 }, { node: 'trait:boldness', min: 60 }, { node: 'feeling:fear', max: 35 }],
    text: 'Half the tribe is against the government, its people are bold, and they are not afraid.',
    does: 'Those who would move against the leader act twice as often, and discontent spreads.',
    effects: { plots: 1, content: -3 },
    feeds: [
      { to: 'situation:plots', sign: 1, weight: 3, why: 'A plotter who knows the tribe is with them does not wait.' },
      { to: 'situation:discontent', sign: 1, weight: 1, why: 'People say aloud what they used to keep to themselves.' },
    ],
  },
  {
    id: 'famine_fever', name: 'Famine fever', tone: 'bad',
    parts: [{ node: 'situation:hunger', min: 40 }, { node: 'situation:sickness', min: 40 }],
    text: 'Hunger and sickness feed each other: the starving fall ill, and the ill cannot gather food.',
    does: 'The hungry and the sick weaken faster, and the weak die half as often again.',
    effects: { fever: 1 },
    feeds: [
      { to: 'situation:sickness', sign: 1, weight: 3, why: 'Illness runs through people too weak to fight it.' },
      { to: 'situation:hunger', sign: 1, weight: 2, why: 'The sick gather little.' },
    ],
  },
  {
    id: 'set_in_its_ways', name: 'Set in its ways', tone: 'bad',
    parts: [{ node: 'trait:conformity', min: 65 }, { node: 'trait:curiosity', max: 40 }],
    text: 'A tribe that follows custom and asks no questions does things the way they have always been done.',
    does: 'Changing a policy costs 20% more, and few people take up making things.',
    effects: { reform: 0.2, craftPull: -0.4 },
    feeds: [],
  },
  {
    id: 'besieged', name: 'Besieged', tone: 'bad',
    parts: [{ node: 'situation:raids', min: 60 }, { node: 'situation:enemies', min: 50 }],
    text: 'The neighbours hate the tribe and know it cannot defend itself.',
    does: 'Raiders come more often, strangers stay away, and the tribe lives in fear and blames its government.',
    effects: { raidDraw: 0.8, renown: -0.5, fearShift: 5, content: -3 },
    feeds: [
      { to: 'feeling:fear', sign: 1, weight: 1, why: 'People who expect raiders live afraid.' },
      { to: 'situation:discontent', sign: 1, weight: 1, why: 'People blame the government for leaving them open.' },
    ],
  },
  {
    id: 'idle_at_the_pot', name: 'Idle at the pot', tone: 'bad',
    parts: [{ node: 'policy:communal_pot', min: 50 }, { node: 'trait:industry', max: 40 }],
    text: 'Where everything goes into one pot and few people like work, many decide that others can fill it.',
    does: 'Members bring in 10% less.',
    effects: { slack: 0.1 },
    feeds: [{ to: 'situation:hunger', sign: 1, weight: 2, why: 'People work less when others will feed them.' }],
  },
  {
    id: 'masters_outnumbered', name: 'Masters outnumbered', tone: 'bad',
    parts: [{ node: 'measure:slaves', min: 50 }, { node: 'feeling:fear', max: 50 }],
    text: 'There is a grown slave for every two members, and the government is not much feared. The slaves can count.',
    does: 'Slaves run twice as readily, and rise together with fewer of them restless.',
    effects: { unrest: 1 },
    feeds: [{ to: 'situation:bondage', sign: 1, weight: 3, why: 'Slaves who can see how few hold them are harder to hold.' }],
  },
  // ---------------- Between the clans of a village ----------------
  {
    id: 'bound_by_marriage', name: 'Bound by marriage', tone: 'good',
    parts: [{ node: 'measure:ties', min: 35 }, { node: 'situation:grievance', max: 25 }],
    text: 'So many couples join two clans that everyone has kin on the other side of any quarrel.',
    does: 'Bad blood between clans cools twice as fast, and people think a little better of a village that holds together.',
    effects: { kinship: 2, content: 2 },
    nurture: { cooperation: 2 },
    feeds: [
      { to: 'situation:feuds', sign: -1, weight: 3, why: 'Nobody wants a feud with their own in-laws.' },
      { to: 'situation:discontent', sign: -1, weight: 1, why: 'A village that holds together is credited to its government.' },
    ],
  },
  {
    id: 'one_clan_above', name: 'One clan above the rest', tone: 'bad',
    parts: [{ node: 'measure:topclan', min: 40 }, { node: 'measure:topclan_wealth', min: 60 }],
    text: 'One clan has both the numbers and most of what the village holds. The others know it.',
    does: 'Every other clan\u2019s grievance grows by 1 each season, and plots are half again as likely.',
    effects: { resentment: 1, plots: 0.5 },
    feeds: [
      { to: 'situation:grievance', sign: 1, weight: 3, why: 'The other clans hold it against whoever lets one clan stand over them.' },
      { to: 'situation:plots', sign: 1, weight: 2, why: 'Those shut out look for another way in.' },
    ],
  },
  {
    id: 'clans_at_throats', name: 'Clans at each other\u2019s throats', tone: 'bad',
    parts: [{ node: 'situation:feuds', min: 60 }, { node: 'situation:grievance', min: 50 }],
    text: 'A feud between clans, and a clan that no longer looks to the government to settle anything.',
    does: 'A quarter more violence, fights are deadlier, and everyone thinks less of a government that cannot keep the peace.',
    effects: { violence: 0.25, lethality: 0.03, content: -3 },
    feeds: [
      { to: 'situation:violence', sign: 1, weight: 3, why: 'Nobody waits for a judgement they do not expect to be fair.' },
      { to: 'situation:discontent', sign: 1, weight: 2, why: 'A government that cannot keep the peace is blamed for the fighting.' },
    ],
  },
  {
    id: 'idle_mouths', name: 'Too many mouths that do not gather', tone: 'bad',
    parts: [{ node: 'measure:idle', min: 30 }, { node: 'situation:hunger', min: 20 }],
    text: 'A third of those who could work make, guard, heal or trade, and there is not enough to eat.',
    does: 'Those who gather resent feeding those who do not: people think less of the government and hand over less.',
    effects: { content: -4, generosity: -0.08 },
    feeds: [
      { to: 'situation:discontent', sign: 1, weight: 2, why: 'Hungry people count who is not in the fields.' },
      { to: 'situation:hunger', sign: 1, weight: 1, why: 'Those who gather hand over less.' },
    ],
  },
];

export const COMBINATION_BY_ID: Record<string, CombinationDef> = Object.fromEntries(COMBINATIONS.map((c) => [c.id, c]));
