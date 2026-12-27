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

  Scenario: A saved game opens exactly as it was left
    Given a new game with seed 5
    When the player chooses governance "strongest"
    And 8 quarters pass
    Then saving and opening the game gives an identical state
    And the opened game can be looked back through from the start

  Scenario: A saved game survives a change to the rules
    A save holds the game itself, not only the decisions that led to it. If the rules have
    changed since, replaying the decisions would give a different game, so the saved game wins.
    Given a new game with seed 5
    When the player chooses governance "elder"
    And 6 quarters pass
    And the game is saved, and the rules then change so that replaying it gives 999 food
    Then the opened game has the food it was saved with
    And the opened game can only be looked back through from where it was opened
    And the opened game remembers how many decisions came before

  Scenario: A game opened after the rules changed can be played on and saved again
    Given a new game with seed 5
    When the player chooses governance "elder"
    And 6 quarters pass
    And the game is saved, and the rules then change so that replaying it gives 999 food
    And the opened game is played for 3 quarters and saved again
    Then opening it again gives an identical state
    And the opened game can only be looked back through from where it was opened

  Scenario: A save from before a new part of the game existed is filled in
    Given a new game with seed 5
    When the player chooses governance "elder"
    And 2 quarters pass
    And the game is saved without its strengths and dangers, as an older version would
    Then the opened game can be played on

  Scenario: A playthrough file with only decisions still opens
    Given a new game with seed 5
    When the player chooses governance "leader"
    And 4 quarters pass
    Then opening the exported playthrough as a saved game gives an identical state
