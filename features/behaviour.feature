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

  Scenario: In a selfish tribe, those without a family go hungry
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Cooperation 5
    And a child aged 6 with natural Cooperation 5
    And the food stock is 0
    When 4 quarters pass
    Then that person's hunger is greater than 10

  Scenario: In a generous tribe, those without a family are fed
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Cooperation 95
    And a child aged 6 with natural Cooperation 95
    And the food stock is 0
    When 4 quarters pass
    Then that person's hunger is less than 5

  Scenario: Children who grow up around violence become more aggressive
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Aggression 90
    And a child aged 2 with natural Aggression 30
    When 24 quarters pass
    Then that person's natural Aggression is still 30
    And that person's expressed Aggression is greater than 33
