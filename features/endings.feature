Feature: How a government ends
  The player is the government, whatever form it takes. Leaders die and are replaced;
  the game ends only when the government itself falls, or the era is complete.

  Scenario: A leader's death does not end the game
    Given a tribe with seed 42 led by a natural leader
    When the leader dies
    And 1 quarter passes
    Then the phase is not "ended"

  Scenario: A natural leader the tribe has stopped following is deposed
    Given a tribe with seed 42 led by a natural leader
    And approval is held at 5
    When 8 quarters pass
    Then the game has ended with "deposed"

  Scenario: The strongest cannot be deposed by disapproval alone
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Aggression 10
    And approval is held at 5
    When 8 quarters pass
    Then the game has not ended with "deposed"

  Scenario: A challenger with the tribe behind them takes over
    Given a tribe with seed 42 led by a natural leader
    And everyone in the tribe has approval 0
    When a challenger comes forward
    And the player picks option 1
    Then the game has ended with "coup"

  Scenario: A challenger fails when the tribe stands with its leader
    Given a tribe with seed 42 led by a natural leader
    And everyone in the tribe has approval 100
    When a challenger comes forward
    And the player picks option 1
    Then the phase is "playing"

  Scenario: Driving a challenger out costs authority and people
    Given a tribe with seed 42 led by a natural leader
    And the tribe has 10 authority
    And the population is noted
    When a challenger comes forward
    And the player picks option 2
    Then the tribe has 4 authority left
    And the population has shrunk

  Scenario: Aggressive, bold, unhappy people plot
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Aggression 90
    And everyone in the tribe has natural Boldness 90
    And approval is held at 5
    When 12 quarters pass
    Then an "event" fact about "challenger" or "assassin" was recorded along the way

  Scenario: Under the strongest, a challenger who wins the fight becomes the leader
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Aggression 95
    And everyone in the tribe has natural Boldness 95
    And the leader has natural Aggression 5
    And the leader has natural Boldness 5
    And the leader is noted
    When a challenger comes forward
    And the player picks option 1
    Then the phase is "playing"
    And the tribe has a different leader
    And the old leader is dead
    And a "succession" fact is recorded

  Scenario: Under the strongest, a challenger who loses the fight is cowed
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Aggression 5
    And everyone in the tribe has natural Boldness 5
    And the leader has natural Aggression 95
    And the leader has natural Boldness 95
    And the leader is noted
    When a challenger comes forward
    And the player picks option 1
    Then the phase is "playing"
    And the tribe has the same leader

  Scenario: Taking power by strength costs the government its stored authority
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has 20 authority
    And the leader is noted
    When an assassin kills the leader
    Then the tribe has 10 authority left

  Scenario: Under the strongest, a killer in the night becomes the leader
    Given a tribe with seed 42 ruled by the strongest
    And the leader is noted
    When an assassin kills the leader
    Then the phase is "playing"
    And the tribe has a different leader
    And a "succession" fact is recorded

  Scenario: Under the eldest, killing the leader ends the government
    Given a tribe with seed 42 ruled by the eldest
    When an assassin kills the leader
    Then the game has ended with "assassinated"

  Scenario: The rule of strength ends when the tribe neither fears nor approves
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Aggression 10
    And approval is held at 5
    And fear is held at 5
    When 8 quarters pass
    Then the game has ended with "uprising"

  Scenario: A contented tribe does not plot
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Aggression 90
    And everyone in the tribe has natural Boldness 90
    And approval is held at 95
    When 12 quarters pass
    Then no "event" fact about "challenger" was recorded along the way

  Scenario: An assembly that disapproves votes the government out
    Given a tribe with seed 42 led by a natural leader
    And "council" and "assembly" are in force
    And everyone in the tribe has approval 5
    When the assembly votes
    Then the game has ended with "voted_out"

  Scenario: An assembly that approves keeps the government
    Given a tribe with seed 42 led by a natural leader
    And "council" and "assembly" are in force
    And everyone in the tribe has approval 95
    When the assembly votes
    Then the phase is "playing"
    And a "vote" fact is recorded

  Scenario: Too few people is no longer a tribe
    Given a tribe with seed 42 ruled by the eldest
    And only 6 people remain
    When 1 quarter passes
    Then the game has ended with "dissolved"

  Scenario: The era is complete once the tribe has outgrown itself
    Given a tribe with seed 42 ruled by the eldest
    And the tribe is a settled village of 160 with full stores
    When 1 quarter passes
    Then the game has ended with "era_complete"

  Scenario: A large tribe need not be settled or well fed to move on
    Given a tribe with seed 42 ruled by the eldest
    And the tribe has grown to 180 people
    And the tribe has 0 food
    When 1 quarter passes
    Then the game has ended with "era_complete"
    And "permanent_settlement" is not in force

  Scenario: A small tribe stays in the first era however well it lives
    Given a tribe with seed 42 ruled by the eldest
    And the tribe is a settled village of 100 with full stores
    When 6 quarters pass
    Then the game has not ended with "era_complete"

  Scenario: Nothing can be done once the game has ended
    Given a tribe with seed 42 ruled by the eldest
    And only 6 people remain
    When 1 quarter passes
    And the player ends the quarter
    Then the action is rejected
