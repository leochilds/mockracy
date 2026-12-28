// Core data types. Everything here is plain JSON-serialisable data.

export const TRAITS = [
  'aggression',
  'cooperation',
  'industry',
  'curiosity',
  'conformity',
  'boldness',
] as const;
export type TraitName = (typeof TRAITS)[number];
export type Traits = Record<TraitName, number>;

export type Sex = 'f' | 'm';
export type Standing = 'free' | 'newcomer' | 'slave';
export type Role = 'child' | 'forage' | 'hunt' | 'fish' | 'farm' | 'herd' | 'craft' | 'guard' | 'elder' | 'toolmaker' | 'potter' | 'healer' | 'trader';
/** A tribe is ruled by the eldest, a natural leader or the strongest; a village by the chief's line, a council of clan heads, or the giver of feasts. */
export type GovernanceId = 'elder' | 'leader' | 'strongest' | 'chief' | 'council' | 'giver';
export type Era = 'tribe' | 'village';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];

export interface Person {
  id: number;
  name: string;
  sex: Sex;
  /** Age in quarters. */
  age: number;
  motherId: number | null;
  fatherId: number | null;
  partnerId: number | null;
  /** Inherited. Never changes after birth. */
  nature: Traits;
  /** Offset from nature, shaped by policy and experience. */
  nurture: Traits;
  approval: number;
  fear: number;
  health: number;
  hunger: number;
  role: Role;
  /** The specialist's craft they have learned, by practising it or at a parent's side; and how good they are at it, 0 to 100. */
  craft: 'toolmaker' | 'potter' | 'healer' | 'trader' | null;
  skill: number;
  lastBirthQuarter: number;
  /** True if the person joined from outside the tribe. */
  outsider: boolean;
  /** Times this person has been caught breaking the peace. */
  offences: number;
  /**
   * A person's standing. A member ('free') has a say. A newcomer joined freely and lives as the
   * members do, but has no say until the tribe admits them. A slave belongs to the tribe: fed and
   * put to work, with no say, and not trusted with a weapon. All three count as people.
   */
  status: Standing;
  /** The quarter this person became a slave or arrived as a newcomer, or -1. */
  boundSince: number;
  /** Goods and stored food this person holds. Nobody holds any until the tribe is a village. */
  wealth: number;
  /** The clan this person belongs to, once the tribe is a village. Newcomers and slaves have none. */
  clan: number | null;
}

/** A kin group that stands together in a village. Its size, mood and ties are read from its people. */
export type Stance = 'friend' | 'wary' | 'enemy';

/** A neighbouring village, known by name once the tribe is a village itself. */
export interface Neighbour {
  id: number;
  name: string;
  temper: 'peaceable' | 'proud' | 'warlike';
  /** How many people it has. */
  strength: number;
  /** What it holds against the village, 0 to 100. */
  enmity: number;
  /** How the village has decided to treat it. */
  stance: Stance;
  /** The clans with kin there: one entry for each marriage. */
  kin: number[];
}

export interface Clan {
  id: number;
  name: string;
  /** The name of the person it was founded under. */
  founder: string;
  /** Who speaks for it: its oldest grown member. */
  headId: number | null;
  /** Its memory of being wronged by the government, 0 to 100. */
  grievance: number;
  /** What it holds against the government, most recent first. */
  wrongs: { text: string; quarter: number }[];
  /** Seasons in a row it has been aggrieved. After two years it leaves, or backs someone against the government. */
  sore: number;
}

export type EndingKind = 'deposed' | 'voted_out' | 'coup' | 'uprising' | 'assassinated' | 'slave_revolt' | 'overrun' | 'dissolved' | 'era_complete';

export interface Ending {
  kind: EndingKind;
  quarter: number;
  text: string;
}

export interface QuarterSummary {
  quarter: number;
  population: number;
  food: number;
  approval: number;
  fear: number;
  fed: number;
  production: number;
  authority: number;
  traits: Traits;
}

export interface PendingEvent {
  id: string;
  /** Free-form numbers and ids the event needs to resolve itself. */
  data: Record<string, number>;
}

/**
 * Something most members want, put to the government by someone with standing. It is kept by
 * making the change, and ignored if the season it falls due arrives first.
 */
export interface Demand {
  policy: string;
  kind: 'enact' | 'repeal';
  /** Who put it to the government, if they are still here. */
  by: number | null;
  /** The quarter it was raised, and the quarter it falls due. */
  since: number;
  due: number;
  /** The clan that asks, when it is one clan's wish and not the village's. */
  clan?: number | null;
}

export interface GameState {
  version: 1;
  seed: number;
  /** Position of the random number generator. Part of the state, so play is replayable. */
  rng: number;
  /** Quarters elapsed. Quarter 0 is the first spring. */
  quarter: number;
  /** A tribe until it outgrows itself, then a village. */
  era: Era;
  phase: 'chooseGovernance' | 'playing' | 'event' | 'ended';
  governance: GovernanceId | null;
  /** How the tribe was ruled before it became a village. */
  heritage: GovernanceId | null;
  /** The villages around this one. A tribe knows only "the neighbours": `enmity`. In a village `enmity` is the most any of these holds. */
  neighbours: Neighbour[];
  /** What the village's specialists amount to for every hundred people, measured when work is shared out. */
  crafts: { tools: number; pots: number; healing: number; trade: number };
  /** Whether the last thing asked of the government was asked by a clan: the village as a whole is heard next. */
  askedByClan: boolean;
  /** Under the chief's line, the clan that rules. */
  rulingClan: number | null;
  /** Under the chief's line, who follows the chief: their nearest grown kin in the ruling clan, if any. */
  heirId: number | null;
  /** Under the giver of feasts, how fully the giver gave last season, 0 to 1. */
  largesse: number;
  leaderId: number | null;
  people: Person[];
  nextId: number;
  food: number;
  materials: number;
  herd: number;
  /** Wild game nearby, 0 to 100. Hunting depletes it. */
  game: number;
  /** How much the neighbouring tribes want to hurt this one, 0 to 100. Raiding them raises it; beating them off lowers it. */
  enmity: number;
  authority: number;
  /** Ids of active policies. */
  policies: string[];
  /** The clans of a village. Empty while it is a tribe. */
  clans: Clan[];
  /** Bad blood between pairs of clans, as `lowerId:higherId`, 0 to 100. */
  feuds: Record<string, number>;
  /** How wealth is spread, measured each season: the gap (0 to 100) and what a grown person holds on average. */
  wealth: { gap: number; mean: number };
  /** Ids of the strengths and dangers that hold right now. Refreshed after every action. */
  combinations: string[];
  pendingEvent: PendingEvent | null;
  /** What the tribe is asking the government for, if anything. */
  demand: Demand | null;
  /** No new demand is raised before this quarter. */
  demandRest: number;
  /** Changes the government let lapse, as `kind:policy`, with the quarter. They are not asked for again for a while. */
  refused: Record<string, number>;
  /** Bias applied to the founders' natures: this tribe's inborn personality. */
  temperament: Traits;
  /** Average expressed traits at the start, for the "then and now" comparison. */
  baseline: Traits;
  lowApprovalStreak: number;
  /** Under a right of challenge, nobody challenges the leader before this quarter. */
  challengeRest: number;
  lastVoteQuarter: number;
  /** Share of people fed last quarter, 0 to 1. */
  lastFed: number;
  lastProduction: number;
  lastConsumption: number;
  ending: Ending | null;
  history: QuarterSummary[];
  /** What happened as a result of the most recent action. */
  facts: Fact[];
}

export type Action =
  | { type: 'ChooseGovernance'; form: GovernanceId }
  | { type: 'EnactPolicy'; id: string }
  | { type: 'RepealPolicy'; id: string }
  | { type: 'ResolveEvent'; choice: number }
  | { type: 'SetStance'; neighbour: number; stance: Stance }
  | { type: 'EndQuarter' };

/** A fact explains one thing that happened. Tests and the report both read these. */
export interface Fact {
  type: string;
  text: string;
  /** People involved. */
  who?: number[];
  /** Policy, event or cause id. */
  ref?: string;
  amount?: number;
  tone?: 'good' | 'bad' | 'neutral';
  /** What this changed for the tribe as a whole. Only the measures that moved are present. */
  impact?: Impact;
}

export const IMPACT_KEYS = ['people', 'food', 'materials', 'herd', 'authority', 'approval', 'fear'] as const;
export type ImpactKey = (typeof IMPACT_KEYS)[number];
export type Impact = Partial<Record<ImpactKey, number>>;

export interface Playthrough {
  game: 'mockracy';
  version: 1;
  seed: number;
  actions: Action[];
}

export interface PolicyDef {
  id: string;
  name: string;
  category: string;
  description: string;
  cost: number;
  /** Materials spent when enacted. */
  materialCost?: number;
  /** Only one policy in an exclusive group can be active. Enacting one replaces the other. */
  group?: string;
  /** Active at the start of the game and free. */
  initial?: boolean;
  requires?: {
    minPop?: number;
    /** Only exists from this era on. */
    era?: Era;
    /** Only under one of these forms of governance. */
    governance?: GovernanceId[];
    /** All of these must be active. */
    policies?: string[];
    /** At least one of these must be active. */
    anyOf?: string[];
  };
  /** A law asks people to behave a certain way. People can defy it. */
  law?: boolean;
  /** Long-run push on nurtured traits, in trait points. */
  nurture?: Partial<Traits>;
  /** How people feel about the policy: a base, plus a weight per trait (applied to trait minus 50, over 50), plus a weight by wealth. */
  approval?: { base?: number; byTrait?: Partial<Traits>; /** Added for the richest, taken from the poorest, where there is a gap between them. */ byWealth?: number; /** Added for the ruling clan's people, taken from everyone else's. */ byRulingClan?: number };
  /** Added to the fear people settle at. */
  fear?: number;
  /** Numeric modifiers read by the simulation. */
  effects?: Record<string, number>;
}

export interface GovernanceDef {
  id: GovernanceId;
  /** The era it belongs to. */
  era: Era;
  name: string;
  summary: string;
  strengths: string;
  risk: string;
  authorityCap: number;
  /** Cost multiplier per policy category. */
  discounts: Record<string, number>;
  baseFear: number;
  plotFactor: number;
  /** What people make of being ruled this way before anything else is counted: a base, and a weight per trait (on trait minus 50). */
  temper: { base: number; byTrait: Partial<Traits> };
  /** Power is lost when approval stays below `approval` (and, where given, fear below `fear`) for `patience` seasons. */
  loses: { approval: number; fear?: number; patience: number };
  /** Whoever kills or beats the leader becomes the leader, and the government goes on. */
  byStrength?: boolean;
  /** What a change of leader costs: approval and fear lost by everyone. */
  succession: { approval: number; fear: number; how: string; after?: string };
  /** When the tribe asks for something: who speaks, and what doing it or ignoring it changes. */
  demand: {
    /** On whose behalf the speaker asks, to finish "speaks for ...". */
    who: string;
    kept: { approval: number; authority: number };
    /** `speaker` is the further change in what the one who asked thinks of the government. */
    ignored: { approval: number; authority: number; fear: number; speaker: number };
  };
}

/** One of the things a combination needs: a part of the picture of society at or past a threshold. */
export interface CombinationPart {
  /** `trait:<name>`, `feeling:approval|fear`, `situation:<id>`, `policy:<id>` or `measure:<id>`. Each reads 0 to 100. */
  node: string;
  min?: number;
  max?: number;
}

/**
 * A strength or a danger: a special situation that exists only while all of its parts hold.
 * It acts through `effects` (read by `eff`, like a policy's) and through `nurture`.
 */
export interface CombinationDef {
  id: string;
  name: string;
  tone: 'good' | 'bad';
  parts: CombinationPart[];
  /** What it is. */
  text: string;
  /** What it does, for the player. */
  does: string;
  effects?: Record<string, number>;
  nurture?: Partial<Traits>;
  /** What it pushes on in the picture of society. */
  feeds: { to: string; sign: 1 | -1; weight: number; why: string }[];
}
