Feature: People are shaped by nature and nurture
  Nature is inherited and fixed. Nurture is what life adds on top.
  People behave according to the two combined.

  Scenario: Children inherit their parents' nature
    Given a tribe with seed 42 ruled by the eldest
    And a couple who both have natural Aggression 90
    When they have 20 children
    Then the children's average natural Aggression is greater than 75

  Scenario: Nature varies between siblings
    Given a tribe with seed 42 ruled by the eldest
    And a couple who both have natural Curiosity 50
    When they have 20 children
    Then the children do not all have the same natural Curiosity

  Scenario: Children take after how their parents behave, without their nature changing
    Given a tribe with seed 42 ruled by the eldest
    And a child aged 3 with natural Aggression 40
    And that person's parents both have natural Aggression 90
    When 30 quarters pass
    Then that person's natural Aggression is still 40
    And that person's expressed Aggression is greater than 44

  Scenario: Adults are barely changed by nurture
    Given a tribe with seed 42 ruled by the eldest
    And an adult aged 30 with natural Aggression 40
    And that person's parents both have natural Aggression 90
    When 30 quarters pass
    Then that person's expressed Aggression is less than 44

  Scenario: Everyone ages one quarter each turn
    Given a tribe with seed 42 ruled by the eldest
    And a child aged 5 with natural Boldness 50
    When 4 quarters pass
    Then that person is 6 years old

  Scenario: Children come of age at fifteen
    Given a tribe with seed 42 ruled by the eldest
    And a child aged 14 with natural Boldness 50
    When 5 quarters pass
    Then that person is an adult
    And a "came_of_age" fact was recorded along the way

  Scenario: Nobody lives forever
    Given a tribe with seed 42 ruled by the eldest
    And an elder aged 95 with natural Boldness 50
    When 40 quarters pass
    Then that person is no longer in the tribe

  Scenario: A fed tribe has children
    Given a tribe with seed 42 ruled by the eldest
    When 20 quarters pass
    Then at least 3 "birth" facts were recorded along the way

  Scenario: Unattached adults pair up
    Given a tribe with seed 42 ruled by the eldest
    When 20 quarters pass
    Then at least 1 "paired" fact was recorded along the way

  Scenario: Newcomers do not share the tribe's temperament
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Conformity 90
    When 30 strangers arrive
    Then the strangers' average natural Conformity is less than 60
