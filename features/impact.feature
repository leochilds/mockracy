Feature: Every fact says what it changed
  The report explains outcomes, so a fact carries its impact on the tribe as a whole:
  people, food, materials, herd, authority, and the average approval and fear of adults.

  Scenario: The season's food fact carries the change in the food store
    Given a tribe with seed 42 ruled by the eldest
    And the food stock is noted
    When 1 quarter passes
    Then the "food" fact's impact on food matches the change in the food stock

  Scenario: A death takes one from the head count
    Given a tribe with seed 42 led by a natural leader
    When the leader dies
    Then the "death" fact has an impact of -1 on people

  Scenario: Enacting a policy shows the authority it cost
    Given a tribe with seed 42 ruled by the eldest
    And the tribe has 10 authority
    When the player enacts "storytelling"
    Then the "policy_enacted" fact has a negative impact on authority

  Scenario: An event's outcome shows what it cost the tribe
    Given a tribe with seed 42 led by a natural leader
    And the tribe has 10 authority
    When a challenger comes forward
    And the player picks option 2
    Then the "event_result" fact has an impact of -6 on authority
    And the "event_result" fact has a negative impact on people

  Scenario: A seizure of power shows the authority lost
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has 20 authority
    When an assassin kills the leader
    Then the "succession" fact has an impact of -10 on authority
