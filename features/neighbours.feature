Feature: Named neighbours
  A tribe has "the neighbours". A village knows them by name: two or three other villages,
  each with a temper of its own, each remembering separately what was done to it. Clans come
  to have kin among them, and raiding or befriending one is no longer everyone's business alike.

  Scenario: A tribe's neighbours have no names
    Given a tribe with seed 42 ruled by the eldest
    Then the tribe knows no neighbours by name

  Scenario: A village knows two or three neighbours by name
    Given a village with seed 42 ruled by the eldest
    Then the village knows between 2 and 3 neighbours by name
    And every neighbour has a name, a temper and a strength of its own

  Scenario: The same tribe always has the same neighbours
    Given a village with seed 42 ruled by the eldest
    And the neighbours are noted
    When a village with seed 42 ruled by the strongest is founded again
    Then the neighbours are the same villages

  Scenario: What the neighbours held against the tribe is shared out among them
    Given a tribe with seed 42 ruled by the eldest
    And the tribe is a settled village of 160 with full stores
    And the neighbours' enmity is 60
    When 1 quarter passes without choosing
    Then the neighbour with most against the village has an enmity between 50 and 62
    And the neighbours do not all have the same enmity

  Scenario: The village's enmity is that of the neighbour with most against it
    Given a village with seed 42 ruled by the eldest
    When the first neighbour has an enmity of 70
    Then the neighbours' enmity is greater than 65

  Scenario: An older save of a village is given its neighbours
    Given a village with seed 42 ruled by the eldest
    And the game is saved without neighbours, as an older version would
    Then the village knows between 2 and 3 neighbours by name

  # ---- Each remembers separately ----

  Scenario: Raiding falls on one neighbour, and only that one remembers it
    Given a village with seed 42 ruled by the eldest
    And every neighbour has an enmity of 20
    And the tribe keeps "raiding"
    And it is summer
    When 1 quarter passes
    Then exactly one neighbour has an enmity above 22

  Scenario: A village raids its enemies first
    Given a village with seed 42 ruled by the eldest
    And every neighbour has an enmity of 20
    And the last neighbour is named an enemy
    Then the village's raids would fall on the last neighbour

  Scenario: Left alone, each neighbour cools towards where its temper rests
    Given a village with seed 42 ruled by the eldest
    And every neighbour has an enmity of 60
    When the neighbours are left alone for 40 seasons
    Then a warlike neighbour has more against the village than a peaceable one would

  Scenario: Raiders come from the neighbour with most against the village
    Given a village with seed 42 ruled by the eldest
    And every neighbour has an enmity of 10
    And the first neighbour has an enmity of 80
    When the event "rival_raid" occurs
    Then the raiders come from the first neighbour

  Scenario: Beating raiders cools the neighbour that sent them, and no other
    Given a village with seed 42 ruled by the eldest
    And every neighbour has an enmity of 30
    And the first neighbour has an enmity of 80
    And the tribe can beat any raid
    When the event "rival_raid" occurs
    And the player picks option 1
    Then the first neighbour has an enmity below 80
    And the last neighbour has an enmity of 30

  Scenario: A friend does not raid
    Given a village with seed 42 ruled by the eldest
    And every neighbour has an enmity of 10
    And the first neighbour has an enmity of 30
    And the first neighbour is named a friend
    When the event "rival_raid" occurs
    Then the raiders do not come from the first neighbour

  # ---- Stances ----

  Scenario: Naming a neighbour a friend costs authority and settles them
    Given a village with seed 42 ruled by the eldest
    And every neighbour has an enmity of 30
    And the tribe has 20 authority
    When the player names the first neighbour a "friend"
    Then the first neighbour is a "friend"
    And the tribe has less than 20 authority
    And the first neighbour has an enmity below 30
    And a "stance" fact is recorded

  Scenario: A neighbour with too much against the village will not be called a friend
    Given a village with seed 42 ruled by the eldest
    And the first neighbour has an enmity of 70
    And the tribe has 20 authority
    When the player names the first neighbour a "friend"
    Then the action is rejected

  Scenario: Naming an enemy angers them, and a clan with kin there
    Given a village with seed 42 ruled by the eldest
    And every neighbour has an enmity of 30
    And the largest clan has kin among the first neighbour
    And the tribe has 20 authority
    When the player names the first neighbour an "enemy"
    Then the first neighbour has an enmity above 30
    And the largest clan has a grievance above 0

  Scenario: A tribe has no neighbours to take a stance towards
    Given a tribe with seed 42 ruled by the eldest
    And the tribe has 20 authority
    When the player names the first neighbour a "friend"
    Then the action is rejected

  Scenario: A friend settles lower than a wary neighbour, an enemy higher
    Given a village with seed 42 ruled by the eldest
    Then a neighbour named a friend would settle lower than a wary one, and an enemy higher

  # ---- Kin abroad ----

  Scenario: A marriage alliance brings someone in and gives a clan kin abroad
    Given a village with seed 42 ruled by the eldest
    And every neighbour has an enmity of 20
    And the population is noted
    When the event "marriage_alliance" occurs
    And the player picks option 1
    Then the population has grown
    And a clan has kin among a neighbour
    And that neighbour has an enmity below 20

  Scenario: No marriage is offered by a neighbour with much against the village
    Given a village with seed 42 ruled by the eldest
    And every neighbour has an enmity of 70
    Then the event "marriage_alliance" cannot happen

  Scenario: A clan with kin among those the village raids holds it against the government
    Given a village with seed 42 ruled by the eldest
    And every neighbour has an enmity of 20
    And the first neighbour has an enmity of 40
    And the largest clan has kin among the first neighbour
    And the tribe keeps "raiding"
    And it is summer
    When 1 quarter passes
    Then the largest clan has a grievance above 0

  Scenario: Kin abroad make a neighbour settle lower
    Given a village with seed 42 ruled by the eldest
    Then a neighbour where a clan has kin would settle lower than one where none has

  # ---- What neighbours ask ----

  Scenario: A stronger, warlike neighbour may demand tribute
    Given a village with seed 42 ruled by the eldest
    And the first neighbour is warlike, 600 strong, with an enmity of 50
    Then the event "tribute_demand" can happen

  Scenario: Paying tribute costs food and buys quiet
    Given a village with seed 42 ruled by the eldest
    And the first neighbour is warlike, 600 strong, with an enmity of 50
    And the tribe has 1000 food
    When the event "tribute_demand" occurs
    And the player picks option 1
    Then the tribe has less than 1000 food
    And the first neighbour has an enmity below 50

  Scenario: Refusing tribute makes an enemy
    Given a village with seed 42 ruled by the eldest
    And the first neighbour is warlike, 600 strong, with an enmity of 50
    When the event "tribute_demand" occurs
    And the player picks option 2
    Then the first neighbour has an enmity above 60

  Scenario: Helping one neighbour against another makes a friend and an enemy
    Given a village with seed 42 ruled by the eldest
    And every neighbour has an enmity of 30
    When the event "neighbour_help" occurs
    And the player picks option 1
    Then one neighbour has less against the village than before and another has more

  Scenario: Refugees from a neighbour's bad year can be taken in
    Given a village with seed 42 ruled by the eldest
    And every neighbour has an enmity of 30
    And the population is noted
    When the event "refugees" occurs
    And the player picks option 1
    Then the population has grown
    And one neighbour has an enmity below 30

  Scenario: Traders need a neighbour who will deal with the village
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe keeps "trade"
    And the tribe has 3000 food
    And every neighbour has an enmity of 90
    When work is shared out
    Then nobody is a "trader"
