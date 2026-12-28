Feature: Specialists
  A village with food to spare can keep people who do not gather: toolmakers, potters, healers
  and traders. They live off what the others bring in, get better with the years, pass their
  craft to their children, and grow wealthy by it.

  Scenario: A tribe has no specialists
    Given a tribe with seed 42 ruled by the eldest
    When 4 quarters pass
    Then nobody is a specialist

  Scenario: Full-time crafts are not a matter for a tribe
    Given a tribe with seed 42 ruled by the eldest
    And the tribe has 60 authority
    When the player enacts "full_time_crafters"
    Then the action is rejected

  Scenario: A village keeps no specialists until it decides to
    Given a village with seed 42 ruled by the eldest
    And the tribe has 3000 food
    When work is shared out
    Then nobody is a specialist

  Scenario: A village with full stores keeps toolmakers, potters and healers
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe has 3000 food
    When work is shared out
    Then someone is a "toolmaker"
    And someone is a "potter"
    And someone is a "healer"
    And no more than 12 in every 100 workers are specialists

  Scenario: An empty store carries no specialists
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe has 0 food
    When work is shared out
    Then nobody is a specialist

  Scenario: A thin store carries only a few
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe has 60 food
    When work is shared out
    Then exactly 2 people are specialists

  Scenario: Only a village that trades has traders
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe has 3000 food
    When work is shared out
    Then nobody is a "trader"
    When the tribe keeps "trade"
    And work is shared out
    Then someone is a "trader"

  Scenario: Slaves are not given a craft
    Given a village with seed 42 ruled by the eldest
    And 30 adults are slaves
    And the tribe keeps "full_time_crafters"
    And the tribe has 3000 food
    When work is shared out
    Then no slave is a specialist

  Scenario: Someone with a craft keeps it from season to season
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe has 3000 food
    And work is shared out
    And the specialists are noted
    When work is shared out
    Then the specialists are the same people

  Scenario: Skill grows with the years
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe has 3000 food
    And work is shared out
    When the specialists work for 8 seasons
    Then every specialist has a skill of at least 15

  Scenario: Toolmakers make every kind of work give more, and fighters stronger
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe's "foraging yield" is noted
    And the tribe's "fighting strength" is noted
    And the tribe has 3000 food
    When work is shared out
    Then the tribe's "foraging yield" has risen
    And the tribe's "fighting strength" has risen

  Scenario: Skilled toolmakers are worth more than new ones
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe has 3000 food
    And work is shared out
    And the tribe's "foraging yield" is noted
    When every specialist has a skill of 80
    And work is shared out
    Then the tribe's "foraging yield" has risen

  Scenario: Potters keep more of the store from spoiling
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe's "spoilage" is noted
    And the tribe has 3000 food
    When work is shared out
    Then the tribe's "spoilage" has fallen

  Scenario: Healers keep the sick alive
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe's "deaths from illness" is noted
    And the tribe has 3000 food
    When work is shared out
    Then the tribe's "deaths from illness" has fallen

  Scenario: Specialists earn wealth by what they make
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe has 3000 food
    And nobody holds any wealth yet
    And work is shared out
    When the specialists work for 4 seasons
    Then every specialist holds wealth

  Scenario: Traders bring in goods, and more on market day
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe keeps "trade"
    And the tribe has 3000 food
    And work is shared out
    And the materials are noted
    When the specialists work for 1 season
    Then the materials have grown
    And what the traders brought is noted
    When the tribe keeps "market_day"
    And the specialists work for 1 season
    Then the traders brought more than was noted

  Scenario: A child learns at a parent's side
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe has 3000 food
    And work is shared out
    And a toolmaker of skill 60 has a child of 12
    When the specialists work for 12 seasons
    Then that child knows the craft of "toolmaker"
    And that child has a skill between 5 and 20

  Scenario: An apprenticed child learns twice as much
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe keeps "apprenticeship"
    And the tribe has 3000 food
    And work is shared out
    And a toolmaker of skill 60 has a child of 12
    When the specialists work for 20 seasons
    Then that child has a skill between 30 and 40

  Scenario: When a place opens, someone raised to the craft takes it
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe has 3000 food
    And work is shared out
    And a toolmaker has a grown child who learned the craft
    When that toolmaker dies
    And work is shared out
    Then that child is a "toolmaker"

  Scenario: Where crafts are kept in the clan, an outsider to the craft's clans does not take it up
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe keeps "crafts_in_clan"
    And the tribe has 3000 food
    And every toolmaker is of the largest clan
    When a toolmaker dies
    And work is shared out
    Then every "toolmaker" is of the largest clan

  Scenario: Too many who do not gather, in a hungry village, is a danger
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe keeps "guards"
    And the tribe has 3000 food
    And work is shared out
    And a third of the workers do not gather
    And everyone in the tribe has hunger 40
    When the tribe takes stock
    Then "idle_mouths" holds

  Scenario: A well-fed village can carry them
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "full_time_crafters"
    And the tribe has 3000 food
    And work is shared out
    And a third of the workers do not gather
    When the tribe takes stock
    Then "idle_mouths" does not hold

  Scenario: An older save opens with nobody skilled
    Given a village with seed 42 ruled by the eldest
    And the game is saved without crafts, as an older version would
    Then nobody is a specialist
    And the player can end the quarter
