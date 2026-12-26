Feature: Enemies
  At this size the things most likely to break a tribe come from outside it: other
  tribes and the wild. How much the neighbours want to hurt the tribe is a number the
  government moves by what it does to them.

  Scenario: Raiding the neighbours makes enemies
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has grown to 60 people
    And the enmity of the neighbours is noted
    And "raiding" and "feasts" are in force
    When 8 quarters pass
    Then the enmity of the neighbours has risen

  Scenario: Enmity fades if it is left alone
    Given a tribe with seed 42 ruled by the eldest
    And the neighbours' enmity is 80
    When 4 quarters pass
    Then the neighbours' enmity is less than 80

  Scenario: Enemies raid more often
    Given a tribe with seed 42 ruled by the eldest
    And 8 quarters pass
    And the neighbours' enmity is 10
    And the likelihood of a raid is noted
    When the neighbours' enmity is 80
    Then a raid is more likely than was noted

  Scenario: Enemies come in greater strength
    Given a tribe with seed 42 ruled by the eldest
    Then raiders come stronger at enmity 80 than at enmity 10

  Scenario: Driving raiders off teaches them to stay away
    Given a tribe with seed 42 ruled by the strongest
    And the neighbours' enmity is 60
    When raiders of strength 1 attack
    And the player picks option 1
    Then the neighbours' enmity is less than 60

  Scenario: Paying raiders off invites them back
    Given a tribe with seed 42 ruled by the eldest
    And the neighbours' enmity is 40
    When raiders of strength 30 attack
    And the player picks option 2
    Then the neighbours' enmity is greater than 40

  Scenario: Trade makes friends of neighbours
    Given a tribe with seed 42 led by a natural leader
    And the neighbours' enmity is 40
    Then after 12 quiet seasons the neighbours' enmity is lower with "trade" than without

  Scenario: Raiders who are beaten off can be kept
    Given a tribe with seed 42 ruled by the strongest
    And "captive_slaves" and "feasts" are in force
    When raiders of strength 1 attack
    And the player picks option 1
    Then the tribe has at least 1 slave

  Scenario: Raiders who win carry people off
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Aggression 30
    And the population is noted
    When raiders of strength 9 attack
    And the player picks option 1
    Then the population has shrunk

  Scenario: The picture of society shows the enemies the tribe has made
    Given a tribe with seed 42 ruled by the eldest
    And the neighbours' enmity is 70
    Then the "enemies" situation is at level 70
    And "situation:enemies" is linked to "situation:raids" as raising it
