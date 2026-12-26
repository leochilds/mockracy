Feature: Food follows the seasons and the land
  Each quarter is a season. The tribe eats what it gathers and what it managed to keep.

  Scenario: Summer is richer than winter
    Given a tribe with seed 42 ruled by the eldest
    When 4 quarters pass
    Then more food was gathered in summer than in winter

  Scenario: A roaming tribe cannot carry a large store
    Given a tribe with seed 42 ruled by the eldest
    And the food stock is 500
    When 1 quarter passes
    Then the food stock is at most the population

  Scenario: Hunting thins out the game
    Given a tribe with seed 42 ruled by the eldest
    And the wild game is 100
    When 12 quarters pass
    Then the wild game is less than 90

  Scenario: Children do not do adult work
    Given a tribe with seed 42 ruled by the eldest
    And a child aged 6 with natural Industry 50
    When 1 quarter passes
    Then that person's role is "child"

  Scenario: The old do lighter work
    Given a tribe with seed 42 ruled by the eldest
    And an elder aged 60 with natural Industry 50
    When 1 quarter passes
    Then that person's role is "elder"

  Scenario: The land can only feed so many foragers
    Given a tribe with seed 42 ruled by the eldest
    When 200 quarters pass
    Then the population is between 15 and 95
    And a "hunger" fact was recorded along the way
