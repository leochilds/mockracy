Feature: Slaves
  A tribe can grow by taking people. Slaves are people of the tribe: they must be fed and
  governed, and they count towards its size. They are not members: nobody asks what they
  think, and they do not fight for the tribe. Who can be owned, and how the owned become
  free, is policy.

  Scenario: Nobody is owned unless the tribe decides otherwise
    Given a new game with seed 42
    Then "no_slaves" is in force
    And the tribe has 0 slaves

  Scenario: A raiding tribe that keeps captives grows by them
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has grown to 60 people
    And "raiding" and "captive_slaves" are in force
    When 12 quarters pass
    Then a "captured" fact was recorded along the way
    And the tribe has at least 1 slave

  Scenario: A raiding tribe that does not keep captives takes nobody
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has grown to 60 people
    And "raiding" and "feasts" are in force
    When 12 quarters pass
    Then no "captured" fact was recorded along the way

  Scenario: Slaves count as people
    Given a tribe with seed 42 ruled by the strongest
    And the population is noted
    When 5 captives are brought in
    Then the population has grown
    And the tribe has at least 5 slaves

  Scenario: Slaves have no say in what a change costs
    Given a tribe with seed 42 led by a natural leader
    And the cost of enacting "feasts" is noted
    When 20 captives are brought in
    Then the authority cost of enacting "feasts" is unchanged

  Scenario: Slaves do not fight for the tribe
    Given a tribe with seed 42 ruled by the strongest
    And the strength of the tribe is noted
    When 20 captives are brought in
    Then the strength of the tribe is unchanged

  Scenario: What slaves gather goes to the tribe
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Cooperation 5
    And 10 captives are brought in
    When 1 quarter passes
    Then every slave handed over everything they gathered

  Scenario: When slaves eat last, they go hungry first
    Given a tribe with seed 42 ruled by the strongest
    And 10 captives are brought in
    And "captive_slaves" and "slaves_eat_last" are in force
    And everyone in the tribe has natural Cooperation 5
    And the wild game is 5
    And the food stock is 0
    When 2 quarters pass
    Then slaves are hungrier than free people

  Scenario: Frightened slaves stay
    Given a tribe with seed 42 ruled by the strongest
    And 12 captives are brought in
    And fear is held at 95
    When 12 quarters pass
    Then no "escaped" fact was recorded along the way

  Scenario: Slaves who are not afraid run
    Given a tribe with seed 42 ruled by the eldest
    And 12 captives are brought in
    And fear is held at 5
    When 16 quarters pass
    Then an "escaped" fact was recorded along the way

  Scenario: The children of slaves are slaves
    Given a tribe with seed 42 ruled by the strongest
    And "captive_slaves" and "feasts" are in force
    And a slave couple
    When they have 3 children
    Then the children are slaves

  Scenario: The children of slaves can be born free
    Given a tribe with seed 42 ruled by the strongest
    And "captive_slaves" and "free_birth" are in force
    And a slave couple
    When they have 3 children
    Then the children are free

  Scenario: Slaves can earn a place in the tribe
    Given a tribe with seed 42 ruled by the strongest
    And "captive_slaves" and "earned_freedom" are in force
    And 6 captives are brought in
    And fear is held at 95
    When 24 quarters pass
    Then a "freed" fact was recorded along the way

  Scenario: Without that custom, bondage is for life
    Given a tribe with seed 42 ruled by the strongest
    And "captive_slaves" and "feasts" are in force
    And 6 captives are brought in
    And fear is held at 95
    When 24 quarters pass
    Then no "freed" fact was recorded along the way

  Scenario: Deciding that no one is owned frees every slave
    Given a tribe with seed 42 ruled by the strongest
    And "captive_slaves" replaces "no_slaves"
    And 6 captives are brought in
    And the tribe has 50 authority
    When the player enacts "no_slaves"
    Then the tribe has 0 slaves
    And a "freed" fact is recorded

  Scenario: Members of the tribe can be made slaves for their offences
    Given a tribe with seed 7 ruled by the strongest
    And the tribe has grown to 60 people
    And everyone in the tribe has natural Aggression 85
    And "bondage_wide" and "guards" are in force
    And "chiefs_judgement" and "feasts" are in force
    When 16 quarters pass
    Then an "enslaved" fact about "a killing" or "violence" was recorded along the way

  Scenario: The starving can bind themselves instead of leaving
    Given a tribe with seed 42 ruled by the strongest
    And "bondage_wide" and "feasts" are in force
    And everyone in the tribe has hunger 90
    When hungry households decide whether to stay
    Then an "enslaved" fact about "hunger" or "debt" was recorded along the way

  Scenario: Slaves who are neither afraid nor content rise
    Given a tribe with seed 42 ruled by the eldest
    And 14 captives are brought in
    And fear is held at 5
    Then the event "slave_revolt" can happen

  Scenario: A tribe with no slaves fears no rising
    Given a tribe with seed 42 ruled by the eldest
    Then the event "slave_revolt" cannot happen

  Scenario: A rising of slaves who outnumber the tribe can end the government
    Given a tribe with seed 42 ruled by the eldest
    And 60 captives are brought in
    And everyone in the tribe has natural Aggression 5
    And everyone in the tribe has natural Boldness 5
    When the event "slave_revolt" occurs
    And the player picks option 1
    Then the game has ended with "slave_revolt"

  Scenario: Strangers who ask to join can be taken instead
    Given a tribe with seed 42 ruled by the strongest
    And "captive_slaves" and "feasts" are in force
    When the event "strangers_ask" occurs
    And the player picks option 3
    Then the tribe has at least 2 slaves

  Scenario: The picture of society shows restless slaves
    Given a tribe with seed 42 ruled by the eldest
    And 10 captives are brought in
    And everyone in the tribe has fear 5
    Then the "bondage" situation is above level 50
    And the "bondage" situation involves at least 5 people
