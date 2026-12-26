Feature: People behave according to their traits
  What the tribe is like decides what the tribe does, whatever the leader would prefer.

  Scenario: An aggressive tribe fights among itself
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Aggression 90
    When 12 quarters pass
    Then at least 8 "violence" facts were recorded along the way

  Scenario: A gentle tribe rarely fights
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Aggression 10
    When 12 quarters pass
    Then fewer than 3 "violence" facts were recorded along the way

  Scenario: A selfish tribe keeps its food at home
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Cooperation 5
    When 1 quarter passes
    Then less than 25% of the food gathered was shared with the tribe

  Scenario: A generous tribe shares most of its food
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Cooperation 95
    When 1 quarter passes
    Then more than 60% of the food gathered was shared with the tribe

  Scenario: A sharing law raises what a selfish but obedient tribe shares
    Given a tribe with seed 42 ruled by the eldest
    And the tribe has 20 authority
    And everyone in the tribe has natural Cooperation 5
    And everyone in the tribe has natural Conformity 95
    When the player enacts "communal_pot"
    And 1 quarter passes
    Then more than 60% of the food gathered was shared with the tribe

  Scenario: The same law does little in a selfish tribe that ignores laws
    Given a tribe with seed 42 ruled by the eldest
    And the tribe has 20 authority
    And everyone in the tribe has natural Cooperation 5
    And everyone in the tribe has natural Conformity 5
    When the player enacts "communal_pot"
    And 1 quarter passes
    Then less than 40% of the food gathered was shared with the tribe

  Scenario: Children who grow up around violence become more aggressive
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Aggression 90
    And a child aged 2 with natural Aggression 30
    When 24 quarters pass
    Then that person's natural Aggression is still 30
    And that person's expressed Aggression is greater than 33
