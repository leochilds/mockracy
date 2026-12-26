Feature: Playthroughs can be replayed exactly
  A game is a seed plus the player's actions. Nothing else goes in.

  Scenario: The same seed gives the same tribe
    Given a new game with seed 7
    And another new game with seed 7
    Then the two games are identical

  Scenario: Different seeds give tribes with different temperaments
    Given a new game with seed 7
    And another new game with seed 8
    Then the two games are different

  Scenario: The same actions on the same seed give the same result
    Given a new game with seed 42
    When the player chooses governance "elder"
    And 12 quarters pass
    Then replaying the recorded actions on seed 42 gives an identical state

  Scenario: A step never changes the state it was given
    Given a new game with seed 42
    When the player chooses governance "leader"
    Then the earlier states are unchanged

  Scenario: An exported playthrough survives a round trip
    Given a new game with seed 5
    When the player chooses governance "strongest"
    And 8 quarters pass
    Then exporting and importing the playthrough gives an identical state
