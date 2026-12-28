Feature: Strengths and dangers
  Some situations exist only while two or three other things are true at once. A strength rewards
  a player for holding competing pulls in balance. A danger is what happens when problems meet.
  They are read from the same numbers the picture of society shows, and they push back on it.

  Scenario: Fierce people who work together make disciplined warriors
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Aggression 65
    And everyone in the tribe has natural Cooperation 65
    And the tribe's "fighting strength" is noted
    When the tribe takes stock
    Then "disciplined_warriors" holds
    And the tribe's "fighting strength" has risen
    And a "combination_formed" fact is recorded

  Scenario: Fierceness alone does not make disciplined warriors
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Aggression 65
    And everyone in the tribe has natural Cooperation 40
    When the tribe takes stock
    Then "disciplined_warriors" does not hold

  Scenario: A strength survives a small slip and breaks on a large one
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Aggression 65
    And everyone in the tribe has natural Cooperation 65
    And the tribe takes stock
    When everyone in the tribe has natural Cooperation 57
    And the tribe takes stock
    Then "disciplined_warriors" holds
    When everyone in the tribe has natural Cooperation 54
    And the tribe takes stock
    Then "disciplined_warriors" does not hold
    And a "combination_broken" fact is recorded

  Scenario: A tribe that slips to just under the mark does not form a strength it never had
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Aggression 65
    And everyone in the tribe has natural Cooperation 57
    When the tribe takes stock
    Then "disciplined_warriors" does not hold
    And "disciplined_warriors" is nearly there

  Scenario: Strengths and dangers are settled as each season ends
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Aggression 65
    And everyone in the tribe has natural Cooperation 65
    When the player ends the quarter
    Then "disciplined_warriors" holds

  Scenario: Disciplined warriors raise children who keep their place
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Aggression 65
    And everyone in the tribe has natural Cooperation 65
    And the tribe's "push on conformity" is noted
    When the tribe takes stock
    Then the tribe's "push on conformity" has risen

  Scenario: A strength appears in the picture of society with what makes it and what it feeds
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Aggression 65
    And everyone in the tribe has natural Cooperation 65
    When the tribe takes stock
    Then "trait:aggression" is linked to "combination:disciplined_warriors" in the picture of society
    And "combination:disciplined_warriors" is linked to "situation:raids" in the picture of society

  Scenario Outline: Two traits held high together make a strength
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural <one> 65
    And everyone in the tribe has natural <other> 65
    And the tribe's "<measure>" is noted
    When the tribe takes stock
    Then "<strength>" holds
    And the tribe's "<measure>" has risen

    Examples:
      | one       | other       | strength    | measure        |
      | Boldness  | Cooperation | great_hunts | hunting yield  |
      | Curiosity | Industry    | makers      | foraging yield |
      | Curiosity | Industry    | makers      | craft          |

  Scenario: One people keep a taboo working in a larger tribe
    Given a tribe with seed 42 ruled by the eldest
    And the tribe has grown to 90 people
    And everyone in the tribe has natural Cooperation 70
    And everyone in the tribe has natural Conformity 70
    And the tribe's "hold of a taboo" is noted
    And the tribe's "generosity" is noted
    When the tribe takes stock
    Then "one_people" holds
    And the tribe's "hold of a taboo" has risen
    And the tribe's "generosity" has risen

  Scenario: A government that is approved of and not feared is trusted
    Given a tribe with seed 42 led by a natural leader
    And everyone in the tribe has approval 80
    And everyone in the tribe has fear 5
    And the tribe's "authority each season" is noted
    When the tribe takes stock
    Then "trusted_rule" holds
    And the tribe's "authority each season" has risen

  Scenario: A feared government is not trusted, however well liked
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has approval 80
    And everyone in the tribe has fear 60
    When the tribe takes stock
    Then "trusted_rule" does not hold

  Scenario: Curious, bold people who approve of the government accept change
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Curiosity 65
    And everyone in the tribe has natural Boldness 65
    And everyone in the tribe has approval 60
    And the cost of enacting "crops" is noted
    When the tribe takes stock
    Then "open_minds" holds
    And enacting "crops" costs less than was noted

  Scenario: A fed, healthy tribe with food put by is thriving
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has hunger 0
    And the tribe has 60 food
    And the tribe's "births" is noted
    When the tribe takes stock
    Then "thriving" holds
    And the tribe's "births" has risen

  Scenario: Fear stops working on the starving
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has fear 70
    And everyone in the tribe has hunger 60
    And the tribe's "obedience" is noted
    And the tribe's "readiness to leave" is noted
    When the tribe takes stock
    Then "desperation" holds
    And the tribe's "obedience" has fallen
    And the tribe's "readiness to leave" has risen

  Scenario: Desperate slaves are not held by fear
    Given a tribe with seed 42 ruled by the strongest
    And "captive_slaves" replaces "no_slaves"
    And 6 captives are brought in
    And everyone in the tribe has fear 70
    And everyone in the tribe has hunger 60
    And the tribe's "runaways" is noted
    When the tribe takes stock
    Then the tribe's "runaways" has risen

  Scenario: Fierce, bold people with no loyalty to each other are a danger
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Aggression 65
    And everyone in the tribe has natural Boldness 65
    And everyone in the tribe has natural Cooperation 35
    And the tribe's "deadliness of fights" is noted
    And the tribe's "plotting" is noted
    When the tribe takes stock
    Then "warriors_without_cause" holds
    And "disciplined_warriors" does not hold
    And the tribe's "deadliness of fights" has risen
    And the tribe's "plotting" has risen

  Scenario: Where fights are common and families look to their own, killings are avenged
    Given a tribe with seed 1 ruled by the eldest
    And everyone in the tribe has natural Aggression 95
    And everyone in the tribe has natural Cooperation 20
    When the tribe takes stock
    Then "blood_feuds" holds
    When 16 quarters pass
    Then a "violence" fact about "revenge" was recorded along the way

  Scenario: A peaceful tribe has no blood feuds
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Aggression 20
    And everyone in the tribe has natural Cooperation 20
    When 8 quarters pass
    Then no "violence" fact about "revenge" was recorded along the way

  Scenario: When laws are ignored and fights are common, nobody enforces anything
    Given a tribe with seed 42 ruled by the eldest
    And "violence_taboo" and "guards" are in force
    And everyone in the tribe has natural Conformity 5
    And everyone in the tribe has natural Aggression 90
    And everyone in the tribe has fear 0
    And the tribe's "chance of catching an offender" is noted
    And the tribe's "authority each season" is noted
    When the tribe takes stock
    Then "lawlessness" holds
    And the tribe's "chance of catching an offender" has fallen
    And the tribe's "authority each season" has fallen

  Scenario: A bold, unhappy tribe that is not afraid is ripe for a rising
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Boldness 65
    And everyone in the tribe has approval 10
    And everyone in the tribe has fear 5
    And the tribe's "plotting" is noted
    When the tribe takes stock
    Then "ripe_for_rising" holds
    And the tribe's "plotting" has risen

  Scenario: The same unhappy tribe, frightened, is not ripe for a rising
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Boldness 65
    And everyone in the tribe has approval 10
    And everyone in the tribe has fear 70
    When the tribe takes stock
    Then "ripe_for_rising" does not hold

  Scenario: Hunger and sickness together are worse than either
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has hunger 60
    And everyone in the tribe has health 45
    And the tribe's "wasting" is noted
    When the tribe takes stock
    Then "famine_fever" holds
    And the tribe's "wasting" has risen

  Scenario: A tribe that follows custom and asks no questions resists change
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Conformity 70
    And everyone in the tribe has natural Curiosity 30
    And the tribe takes stock
    And the cost of enacting "crops" is noted
    When everyone in the tribe has natural Curiosity 50
    And the tribe takes stock
    Then "set_in_its_ways" does not hold
    And enacting "crops" costs less than was noted

  Scenario: Hated by its neighbours and unable to defend itself, a tribe is besieged
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Aggression 5
    And everyone in the tribe has natural Boldness 5
    And the neighbours' enmity is 80
    And the tribe's "pull on raiders" is noted
    When the tribe takes stock
    Then "besieged" holds
    And the tribe's "pull on raiders" has risen

  Scenario: Where everything goes into one pot and few like work, people slack
    Given a tribe with seed 42 ruled by the eldest
    And "communal_pot" and "food_stores" are in force
    And everyone in the tribe has natural Industry 30
    And the tribe's "work done" is noted
    When the tribe takes stock
    Then "idle_at_the_pot" holds
    And the tribe's "work done" has fallen

  Scenario: Hard workers do not slack at the pot
    Given a tribe with seed 42 ruled by the eldest
    And "communal_pot" and "food_stores" are in force
    And everyone in the tribe has natural Industry 60
    When the tribe takes stock
    Then "idle_at_the_pot" does not hold

  Scenario: Slaves who can count their masters are harder to hold
    Given a tribe with seed 42 ruled by the eldest
    And "captive_slaves" replaces "no_slaves"
    And 14 captives are brought in
    And everyone in the tribe has fear 30
    And the tribe's "runaways" is noted
    When the tribe takes stock
    Then "masters_outnumbered" holds
    And the tribe's "runaways" has risen

  Scenario: A danger that is close can be seen coming
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has fear 43
    And everyone in the tribe has hunger 60
    When the tribe takes stock
    Then "desperation" does not hold
    And "desperation" is nearly there

  Scenario: Clans tied to each other by marriage, with nothing against the government, are bound together
    Given a village with seed 42 ruled by the eldest
    And half of all couples are between two clans
    And the bad blood between the two largest clans is 30
    When the tribe takes stock
    Then "bound_by_marriage" holds
    When clans are tended for 2 seasons
    Then the bad blood between the two largest clans is below 24

  Scenario: Marriage ties do not bind clans that hold a grievance
    Given a village with seed 42 ruled by the eldest
    And half of all couples are between two clans
    And the largest clan has a grievance of 60
    When the tribe takes stock
    Then "bound_by_marriage" does not hold

  Scenario: One clan with most of the people and most of the wealth stands above the rest
    Given a village with seed 42 ruled by the eldest
    And the largest clan is half the village
    And the largest clan holds 20 wealth each while the rest hold 1
    When the tribe takes stock
    Then "one_clan_above" holds
    And "combination:one_clan_above" is linked to "situation:grievance" in the picture of society

  Scenario: A large clan that is no richer than the rest is only large
    Given a village with seed 42 ruled by the eldest
    And the largest clan is half the village
    And every adult holds 5 wealth
    When the tribe takes stock
    Then "one_clan_above" does not hold

  Scenario: Feuding clans that also hate the government are at each other's throats
    Given a village with seed 42 ruled by the eldest
    And the bad blood between the two largest clans is 70
    And the largest clan has a grievance of 60
    And the tribe's "violence" is noted
    When the tribe takes stock
    Then "clans_at_throats" holds
    And the tribe's "violence" has risen

  Scenario: A game with strengths and dangers still replays exactly
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Aggression 65
    And everyone in the tribe has natural Cooperation 65
    When 6 quarters pass
    Then the earlier states are unchanged
