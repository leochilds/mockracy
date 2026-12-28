# Mockracy

A society simulation game. The player enacts policies; a population of individually simulated
people changes how it behaves through nature (inherited traits) and nurture (policy, upbringing).

## Conventions
- **Story first.** Every game rule has a Gherkin scenario in `features/` written before the code.
  Run with `npm run stories`. Step definitions are in `features/steps/`.
- **Pure core.** `src/sim` and `src/content` never import React or touch the browser, the clock
  or globals. The only entry point is `step(state, action) -> state` in `src/sim/step.ts`.
  `step` must not modify its input (stories run against frozen states).
- **Randomness is state.** The seed is fixed when the game is created. The generator's position
  is `state.rng`. Never use `Math.random()` in `src/sim` or `src/content`.
- **Playthroughs are logs.** A game is `seed + actions`. `replay(seed, actions)` rebuilds it.
  Bugs are reproduced by exporting a playthrough into `tests/playthroughs/`.
- **Saves hold the game, not only the log.** A rule change makes an old log replay differently, so a save
  (`src/sim/save.ts`) stores the state too, and `openSave` keeps the stored state when a replay disagrees.
  When a field is added to the state, give it a default in `adoptState` so older saves still open.
- **Facts explain outcomes.** Rules push `Fact`s; `state.facts` holds those from the latest
  action. The interface and the stories both read them.
- **Facts carry impact.** A fact's `impact` says what it changed (people, food, authority, approval...).
  Wrap a rule in `measured(ctx, [factType], fn)` to record it.
- **The picture of society is derived.** `src/sim/society.ts` reads situations and links from the same
  numbers the rules use. When a rule changes, change its link there too.
- **Standing.** A person is a member (`free`), a `newcomer` or a `slave`. All count as people. Use `members(s)`
  wherever the tribe's opinion is asked (approval, fear, consent, votes, plots, who can lead); slaves are also
  left out of the tribe's fighting strength. Rules for all three are in `src/sim/bondage.ts`.
- **Enemies.** `state.enmity` is how much the neighbours want to hurt the tribe. Raids read it; raiding,
  paying raiders off, beating them and trading move it. Never write it directly: use `provoke(s, amount, id?)`.
- **Neighbours.** A village knows two or three villages by name (`state.neighbours`, `src/sim/neighbours.ts`), made
  from the seed alone. Each has its own `enmity`, `temper`, `stance` (set with the `SetStance` action) and `kin`
  (clans married into it); `state.enmity` is then the most any of them holds. `raider(s)` is who raids the village,
  `raidTarget(s)` whom it raids. Say which neighbour an event concerns (`data.from`).
- **Combinations.** A strength or danger (`src/content/combinations.ts`) exists only while all its parts hold.
  `state.combinations` lists those that do; it is refreshed at the end of every action, with a 5-point hold so
  they do not flicker. Their `effects` are summed by `eff` along with policies', and their `nurture` shapes
  children. Give each new one a scenario in `features/combinations.feature`, and check how often it appears
  with `npm run balance`.
- **The tribe asks.** `state.demand` is a popular change someone has put to the government (`src/sim/demands.ts`):
  one that at least 60% of members want and that could be made. It is kept by making the change, ignored after
  a year, and dropped if the tribe stops wanting it. Who speaks and what is at stake are data on each form of
  governance (`demand` in `src/content/governance.ts`). Raising one uses no randomness.
- **For and against.** `feelingAboutChange` (`src/sim/policies.ts`): someone who clearly likes or dislikes what a
  change brings (by `DECIDED` or more) is for or against it; appetite for change only sways those with no strong view.
- **Eras.** `state.era` is `tribe` until 150 people (`ERA_POPULATION`), then `village`; a village of 500
  (`TOWN_POPULATION`) ends the game as a town. Nothing resets between eras. Rules and content are written
  about "the tribe": `fact` rewords them for the era, and the interface does the same with `inEra` / `folk`.
  Scripts stop when the tribe becomes a village unless told to go on (`npm run balance -- --town`).
- **Clans.** In a village every member belongs to a clan (`src/sim/clans.ts`): `Person.clan`, `state.clans`,
  and `state.feuds` for bad blood between pairs. Newcomers and slaves have none. A clan's `grievance` is what it
  holds against the government (`wrong` / `soothe`) and lowers its members' approval; bad blood (`stir`) comes
  from blows across clans, disputes and quarrels, and makes their people fight. Size, mood and marriage ties are
  derived. Anything that harms or favours a group of people should say what it does to their clans.
- **Governing a village.** Becoming a village sets `phase: 'chooseGovernance'` again; `ChooseGovernance` then takes
  one of `VILLAGE_GOVERNANCE` (`chief`, `council`, `giver`; rules in `src/sim/governing.ts`). The tribe's form is kept
  as `state.heritage`. `welcome(s)` says how welcome each form is and which clans want it. What differs between
  forms is data on `GovernanceDef` where it can be (`temper`, `loses`, `succession`, `byStrength`, `demand`).
  `state.rulingClan` / `heirId` belong to the chief's line, `state.largesse` to the giver. In stories,
  "a village ... ruled by the eldest" keeps the tribe's form (for rules true of any village) and
  "a village ... governed by "council"" chooses one.
- **Clans ask and act.** A demand with `clan` set is one clan's wish (60% of its own members, most of the village
  not): keeping it soothes the clan, ignoring it is a wrong. Clan and village asks take turns (`state.askedByClan`).
  `Clan.sore` counts seasons at `AGGRIEVED` or more; at `PATIENCE` the events `clan_leaves` / `clan_challenger`
  can fire (`fights` decides which). Use `resent` (stops at `RESENTMENT`) for grievance that comes from how things
  stand, `wrong` for something done to a clan. Policies of category "Clans" are village-only.
- **Specialists.** In a village with `full_time_crafters`, `placeSpecialists` (`src/sim/crafts.ts`) fills places for
  toolmaker, potter, healer and trader before other work is chosen, with no randomness: as many as the stores carry.
  `Person.craft` / `skill` are what someone has learned; `state.crafts` is what the specialists amount to per hundred
  people, measured when work is shared out, and `eff` adds what they give (`GIVEN` in `util.ts`).
- **Challenge.** Under the strongest, `right_of_challenge` lets the strongest member, if stronger than the leader by `EDGE`
  (`strength`), step forward each spring (the `ring` event, raised by `challenge` with no randomness; `state.challengeRest`).
  A leader who loses or stands down lives (`yieldByStrength`: a fifth of stored authority, not half). The price: with it
  in force a successful assassination ends the game (`leaderKilled`). Without it, whoever kills the leader rules.
- **Ids are unique.** A policy, event or combination with an id already in use silently replaces the other; a unit test checks.
- **Wealth.** In a village a grown person who is not a slave holds `wealth` (`src/sim/wealth.ts`): what their
  household neither ate nor gave away. `state.wealth` (`gap`, a Gini coefficient 0 to 100, and `mean`) is measured
  each season; `standing(s, p)` is where someone stands against the average, and is zero for everyone while the gap
  is small. A policy's `approval.byWealth` is added for the rich and taken from the poor, so pass the state to
  `policyFeeling`. Savings feed a household only after the common store has given what it can.
- **Policies of an era.** `requires.era` hides a policy from a tribe; `villageWays` puts a village's defaults in force.
- **Rules for a crowd.** A rule that counts heads (plotters, raiders, the sick) was tuned for 30 to 150 people. In a village
  ask whether it should go by share instead (`plotChance` in `src/sim/events.ts` does, past `CROWD` members), and keep
  the tribe's arithmetic unchanged so era-one playthroughs replay.
- **Auto-players read the screen.** `scripts/players.ts` should only use what a player can see (support shown on an
  event, situation levels, clan warnings). When a balance run looks wrong, check first whether the simulated player is
  ignoring something the interface shows.
- **Content is data.** Policies, governance forms and events live in `src/content`.
- Each turn is one quarter. Ages are stored in quarters.

## Commands
`npm run check` (types, stories, unit tests) · `npm run e2e` (Playwright) · `npm run dev` ·
`npm run sim -- --seeds 50` (balance report) · `npm run replay -- <file>` ·
`npm run balance` (typical game per form; `-- --town` plays on to a town, `--village chief` fixes the village's form) ·
`npm run walkthroughs` (rewrite `docs/walkthroughs/`: one per tribe form, and `village-*.md` for the village each most
often becomes; takes several minutes; do this after any rule change, or the stored walkthrough tests fail)

## Workflow
Feature branches, merged to `main` without review. `main` deploys to GitHub Pages.
