Feature: The right of challenge
  Where the strongest rules, the tribe can agree that strength is shown in the open. Each spring
  whoever is strong enough may challenge the leader before everyone. A leader who loses stands
  down and lives, and the tribe loses little by the change. The price is that a killing in the
  night is no longer a way to rule: it ends the rule of the strongest altogether.

  Scenario: Only the strongest can grant a right of challenge
    Given a tribe with seed 42 led by a natural leader
    And the tribe has grown to 40 people
    And the tribe has 50 authority
    When the player enacts "right_of_challenge"
    Then the action is rejected

  Scenario: The strongest can grant a right of challenge
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has grown to 40 people
    And the tribe has 50 authority
    When the player enacts "right_of_challenge"
    Then the action is accepted

  Scenario: In spring someone stronger than the leader steps forward
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has the right of challenge
    And everyone in the tribe has natural Aggression 95
    And everyone in the tribe has natural Boldness 95
    And the leader has natural Aggression 5
    And the leader has natural Boldness 5
    And the next season is spring
    When the player ends the quarter
    Then the event "ring" is waiting

  Scenario: Nobody steps forward without the right of challenge
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Aggression 95
    And everyone in the tribe has natural Boldness 95
    And the leader has natural Aggression 5
    And the leader has natural Boldness 5
    And the next season is spring
    When the player ends the quarter
    Then the event "ring" is not waiting

  Scenario: Nobody steps forward while the leader is far the strongest
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has the right of challenge
    And everyone in the tribe has natural Aggression 5
    And everyone in the tribe has natural Boldness 5
    And the leader has natural Aggression 95
    And the leader has natural Boldness 95
    And the next season is spring
    When the player ends the quarter
    Then the event "ring" is not waiting

  Scenario: Nobody steps forward outside spring
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has the right of challenge
    And everyone in the tribe has natural Aggression 95
    And everyone in the tribe has natural Boldness 95
    And the leader has natural Aggression 5
    And the leader has natural Boldness 5
    When the player ends the quarter
    Then the event "ring" is not waiting

  Scenario: A leader beaten before the tribe stands down and lives
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has the right of challenge
    And everyone in the tribe has natural Aggression 95
    And everyone in the tribe has natural Boldness 95
    And the leader has natural Aggression 5
    And the leader has natural Boldness 5
    And the tribe has 20 authority
    And the leader is noted
    And the population is noted
    When a rival steps into the ring
    And the player picks option 1
    Then the phase is "playing"
    And the tribe has a different leader
    And the old leader is still in the tribe
    And the population is unchanged
    And the tribe has 16 authority left
    And a "succession" fact is recorded

  Scenario: A leader who wins in the ring is left alone for two years
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has the right of challenge
    And everyone in the tribe has natural Aggression 5
    And everyone in the tribe has natural Boldness 5
    And the leader has natural Aggression 95
    And the leader has natural Boldness 95
    And the tribe has 20 authority
    And the leader is noted
    When a rival steps into the ring
    And the player picks option 1
    Then the tribe has the same leader
    And the tribe has 20 authority left
    And no challenge can come for 8 quarters

  Scenario: A leader can step aside without a fight
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has the right of challenge
    And the tribe has 20 authority
    And the leader is noted
    When a rival steps into the ring
    And the player picks option 2
    Then the tribe has a different leader
    And the old leader is still in the tribe
    And the tribe has 16 authority left

  Scenario: Refusing a challenge costs authority and fear
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has the right of challenge
    And the tribe has 20 authority
    And everyone in the tribe has fear 50
    And the leader is noted
    When a rival steps into the ring
    And the player picks option 3
    Then the tribe has the same leader
    And the tribe has 12 authority left
    And average fear is less than 50

  Scenario: Under the right of challenge a plotter who is faced fights by its rules
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has the right of challenge
    And everyone in the tribe has natural Aggression 95
    And everyone in the tribe has natural Boldness 95
    And the leader has natural Aggression 5
    And the leader has natural Boldness 5
    And the leader is noted
    When a challenger comes forward
    And the player picks option 1
    Then the tribe has a different leader
    And the old leader is still in the tribe

  Scenario: Under the right of challenge a killer in the night ends the rule of the strongest
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has the right of challenge
    When an assassin kills the leader
    Then the game has ended with "assassinated"
