Feature: Laws ask, people decide
  A law only works as far as people follow it. Whether they follow it depends on
  conformity and fear far more than on what they think of the government.

  Scenario: A tribe that approves of its leader can still ignore the law
    Given a tribe with seed 42 led by a natural leader
    And the tribe has 30 authority
    And everyone in the tribe has natural Conformity 5
    And everyone in the tribe has natural Cooperation 10
    And everyone in the tribe has approval 95
    When the player enacts "communal_pot"
    And 1 quarter passes
    Then more than 5 people defied "communal_pot"

  Scenario: A conforming tribe follows the law
    Given a tribe with seed 42 led by a natural leader
    And the tribe has 30 authority
    And everyone in the tribe has natural Conformity 95
    And everyone in the tribe has natural Cooperation 10
    When the player enacts "communal_pot"
    And 1 quarter passes
    Then fewer than 6 people defied "communal_pot"

  Scenario: Fear makes people obey
    Given a tribe with seed 42 ruled by the strongest
    And an adult aged 30 with natural Conformity 30
    Then that person is more likely to obey with fear 90 than with fear 10

  Scenario: Hunger wears obedience down
    Given a tribe with seed 42 ruled by the strongest
    And an adult aged 30 with natural Conformity 50
    Then that person is less likely to obey with hunger 80 than with hunger 0

  Scenario: A taboo on violence calms a tribe that respects taboos
    Given a tribe with seed 42 ruled by the eldest
    And the tribe has 20 authority
    And everyone in the tribe has natural Aggression 85
    And everyone in the tribe has natural Conformity 95
    When the player enacts "violence_taboo"
    And 12 quarters pass
    Then fewer than 6 "violence" facts were recorded along the way

  Scenario: The same taboo does little in a tribe that ignores taboos
    Given a tribe with seed 42 ruled by the eldest
    And the tribe has 20 authority
    And everyone in the tribe has natural Aggression 85
    And everyone in the tribe has natural Conformity 5
    When the player enacts "violence_taboo"
    And 12 quarters pass
    Then at least 6 "violence" facts were recorded along the way

  Scenario: Exile removes offenders from the tribe
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has grown to 75 people
    And the tribe has 40 authority
    And everyone in the tribe has natural Aggression 90
    When the player enacts "guards"
    And the player enacts "chiefs_judgement"
    And the player enacts "exile"
    And 24 quarters pass
    Then an "exiled" fact was recorded along the way
    And nobody was exiled for a first offence short of killing

  Scenario: Frightened people keep their hands to themselves
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Aggression 80
    And everyone in the tribe has fear 0
    Then the "violence" situation is above level 60
    When everyone in the tribe has fear 90
    Then the "violence" situation is below level 40

  Scenario: A taboo holds a small tribe where everyone knows everyone
    Given a tribe with seed 42 ruled by the eldest
    Then a taboo would hold back 90% of the violence of those who respect it

  Scenario: A taboo weakens as the tribe outgrows it
    Given a tribe with seed 42 ruled by the eldest
    And the tribe has grown to 180 people
    Then a taboo would hold back 30% of the violence of those who respect it
