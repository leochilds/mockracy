Feature: Eras
  A tribe that outgrows itself becomes a village, and the game goes on. A village that
  reaches 500 people has become a town, which is as far as the game goes for now.

  Scenario: A new game begins as a tribe
    Given a tribe with seed 42 ruled by the eldest
    Then the era is "tribe"

  Scenario: A tribe of 150 becomes a village and the game goes on
    Given a tribe with seed 42 ruled by the eldest
    And the tribe is a settled village of 160 with full stores
    When 1 quarter passes
    Then the era is "village"
    And the game has not ended
    And an "era_begins" fact was recorded along the way
    And the player can end the quarter

  Scenario: A large tribe need not be settled or well fed to become a village
    Given a tribe with seed 42 ruled by the eldest
    And the tribe has grown to 180 people
    And the tribe has 0 food
    When 1 quarter passes
    Then the era is "village"
    And "permanent_settlement" is not in force

  Scenario: A small tribe stays a tribe however well it lives
    Given a tribe with seed 42 ruled by the eldest
    And the tribe is a settled village of 100 with full stores
    When 6 quarters pass
    Then the era is "tribe"

  Scenario: The change of era is told once
    Given a tribe with seed 42 ruled by the eldest
    And the tribe is a settled village of 160 with full stores
    When 3 quarters pass
    Then exactly 1 "era_begins" fact has been recorded

  Scenario: A village that shrinks is still a village
    Given a tribe with seed 42 ruled by the eldest
    And the tribe is a settled village of 160 with full stores
    When 1 quarter passes
    And only 120 people remain
    And 1 quarter passes
    Then the era is "village"

  Scenario: The tribe's ways and its leader carry over until the village has chosen its government
    Given a tribe with seed 42 ruled by the eldest
    And the tribe is a settled village of 160 with full stores
    And the leader is noted
    When 1 quarter passes without choosing
    Then the tribe has the same leader
    And "permanent_settlement" is in force

  Scenario: A village of 500 has become a town
    Given a tribe with seed 42 ruled by the eldest
    And the tribe is a settled village of 160 with full stores
    When 1 quarter passes
    And the tribe has grown to 510 people
    And 1 quarter passes
    Then the game has ended with "era_complete"

  Scenario: A village of 400 is not yet a town
    Given a tribe with seed 42 ruled by the eldest
    And the tribe is a settled village of 160 with full stores
    When 1 quarter passes
    And the tribe has grown to 400 people
    And 1 quarter passes
    Then the game has not ended with "era_complete"

  Scenario: A village can still lose its government
    Given a tribe with seed 42 ruled by the eldest
    And the tribe is a settled village of 160 with full stores
    When 1 quarter passes
    And approval is held at 5
    And 10 quarters pass
    Then the game has ended with "deposed" or "coup"

  Scenario: A game that ended as a village under the old rules can be carried on
    Given a tribe with seed 42 ruled by the eldest
    And the tribe is a settled village of 160 with full stores
    And the game was saved when reaching 150 people still ended it
    When the saved game is opened
    Then the era is "village"
    And the game has not ended
    And the phase is "chooseGovernance"
    And there are between 4 and 7 clans
    When the player chooses governance "council"
    Then the player can end the quarter

  Scenario: A game lost under the old rules stays lost
    Given a tribe with seed 42 ruled by the eldest
    And only 6 people remain
    When 1 quarter passes
    And the game is saved and opened again
    Then the game has ended with "dissolved"

  Scenario: Sickness is no likelier in a village of 400 than in a tribe of 150
    Given a tribe with seed 42 ruled by the eldest
    And the tribe has grown to 150 people
    And the likelihood of "sickness" is noted
    When the tribe has grown to 400 people
    Then the likelihood of "sickness" is as noted

  Scenario: In a village a handful of plotters is lost in the crowd
    Given a village with seed 42 ruled by the eldest
    When 4 members are aggressive, bold and unhappy
    Then the chance of a move against the leader this season is under 8%

  Scenario: In a tribe the same handful is a real threat
    Given a tribe with seed 42 ruled by the eldest
    When 4 members are aggressive, bold and unhappy
    Then the chance of a move against the leader this season is over 7%

  Scenario: A village with many plotters is still in danger
    Given a village with seed 42 ruled by the eldest
    When 25 members are aggressive, bold and unhappy
    Then the chance of a move against the leader this season is over 15%
