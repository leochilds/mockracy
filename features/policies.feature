Feature: Policies cost authority and have conditions
  Authority is the government's political capital.

  Scenario: Enacting a policy spends authority
    Given a tribe with seed 42 led by a natural leader
    And the tribe has 10 authority
    And the cost of enacting "storytelling" is noted
    When the player enacts "storytelling"
    Then the action is accepted
    And "storytelling" is in force
    And the authority spent is what was noted

  Scenario: A policy cannot be enacted without enough authority
    Given a tribe with seed 42 led by a natural leader
    And the tribe has 0 authority
    When the player enacts "storytelling"
    Then the action is rejected
    And "storytelling" is not in force

  Scenario: Each form of governance finds some policies cheaper
    Given a tribe with seed 42 ruled by the eldest
    Then "storytelling" would cost an indifferent tribe 5 authority
    Given a tribe with seed 42 ruled by the strongest
    Then "storytelling" would cost an indifferent tribe 6 authority

  Scenario: Crops cannot be planted by a roaming tribe
    Given a tribe with seed 42 led by a natural leader
    And the tribe has grown to 75 people
    And the tribe has 30 authority
    When the player enacts "crops"
    Then the action is rejected

  Scenario: Crops can be planted once the tribe keeps seasonal camps
    Given a tribe with seed 42 led by a natural leader
    And the tribe has grown to 75 people
    And the tribe has 30 authority
    When the player enacts "seasonal_camps"
    And the player enacts "crops"
    Then the action is accepted
    And "crops" is in force

  Scenario: Settlement choices replace one another
    Given a tribe with seed 42 led by a natural leader
    And the tribe has 30 authority
    When the player enacts "seasonal_camps"
    Then "seasonal_camps" is in force
    And "roaming" is not in force

  Scenario: The tribe cannot go back to roaming while it depends on its fields
    Given a tribe with seed 42 led by a natural leader
    And the tribe has grown to 75 people
    And the tribe has 30 authority
    When the player enacts "seasonal_camps"
    And the player enacts "crops"
    And the player enacts "roaming"
    Then the action is rejected
    And "crops" is in force

  Scenario: Some policies need a larger tribe
    Given a tribe with seed 42 led by a natural leader
    And the tribe has 30 authority
    When the player enacts "council"
    Then the action is rejected

  Scenario: Building needs materials
    Given a tribe with seed 42 led by a natural leader
    And the tribe has grown to 75 people
    And the tribe has 30 authority
    And the tribe has 5 materials
    When the player enacts "seasonal_camps"
    And the player enacts "shelters"
    Then the action is rejected

  Scenario: Repealing a policy costs a little authority
    Given a tribe with seed 42 led by a natural leader
    And the tribe has 10 authority
    When the player enacts "storytelling"
    And the cost of abandoning "storytelling" is noted
    And the player repeals "storytelling"
    Then "storytelling" is not in force
    And the authority spent is what was noted

  Scenario: A policy costs authority once and nothing after
    Given a tribe with seed 42 ruled by the eldest
    And the tribe has 20 authority
    And the authority gained each season is noted
    When the player enacts "organised_hunts"
    Then the authority gained each season is unchanged

  Scenario: Children raised under warrior training grow up more aggressive
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has grown to 75 people
    And the tribe has 30 authority
    And a child aged 5 with natural Aggression 40
    When the player enacts "warrior_training"
    And 40 quarters pass
    Then that person's natural Aggression is still 40
    And that person's expressed Aggression is greater than 50

  Scenario: The same policy barely changes someone already grown
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has grown to 75 people
    And the tribe has 30 authority
    And an adult aged 30 with natural Aggression 40
    When the player enacts "warrior_training"
    And 40 quarters pass
    Then that person's expressed Aggression is less than 50
