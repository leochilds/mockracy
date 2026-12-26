Feature: Wild animals
  The tribe shares the land with animals that are food, danger, or both.

  Scenario: A palisade keeps wolves out of the herd
    Given a settled tribe keeping herds with a palisade
    And the herd is 20 animals
    When the event "wolves_at_herd" occurs
    Then an "event_averted" fact is recorded
    And the herd is still 20 animals

  Scenario: Ignoring wolves costs animals
    Given a tribe with seed 42 ruled by the eldest
    And the herd is 20 animals
    When the event "wolves_at_herd" occurs
    And the player picks option 3
    Then the herd is fewer than 20 animals

  Scenario: Bold hunters who work together kill the wolves
    Given a tribe with seed 42 ruled by the eldest
    And the herd is 20 animals
    And everyone in the tribe has natural Boldness 98
    And everyone in the tribe has natural Cooperation 98
    When the event "wolves_at_herd" occurs
    And the player picks option 1
    Then the herd is still 20 animals

  Scenario: Timid hunters who do not work together are mauled
    Given a tribe with seed 42 ruled by the eldest
    And the herd is 20 animals
    And everyone in the tribe has natural Boldness 2
    And everyone in the tribe has natural Cooperation 2
    When the event "wolves_at_herd" occurs
    And the player picks option 1
    Then the herd is fewer than 20 animals

  Scenario: Fires keep a predator away at the cost of materials
    Given a tribe with seed 42 ruled by the eldest
    And the tribe has 20 materials
    And the population is noted
    When the event "predator_stalks" occurs
    And the player picks option 2
    Then the tribe has 8 materials left
    And the population is unchanged

  Scenario: A bold tribe gains from a great herd
    Given a tribe with seed 42 ruled by the eldest
    And the food stock is 0
    And everyone in the tribe has natural Boldness 90
    When the event "great_herd" occurs
    And the player picks option 1
    Then the food stock is greater than 30

  Scenario: Letting the great herd pass leaves more game
    Given a tribe with seed 42 ruled by the eldest
    And the wild game is 40
    When the event "great_herd" occurs
    And the player picks option 3
    Then the wild game is greater than 50

  Scenario: Vermin spoil less when there are proper stores
    Given a settled tribe keeping herds with a palisade
    And the tribe has 30 authority
    And the food stock is 100
    When the player enacts "food_stores"
    And the event "pests_in_stores" occurs
    Then the food stock is greater than 85

  Scenario: Vermin spoil much more without stores
    Given a tribe with seed 42 ruled by the eldest
    And the food stock is 100
    When the event "pests_in_stores" occurs
    Then the food stock is less than 75

  Scenario: Boar only trouble a tribe that farms
    Given a tribe with seed 42 ruled by the eldest
    Then the event "boar_in_crops" cannot happen

  Scenario: Wolves only trouble a tribe with a herd
    Given a tribe with seed 42 ruled by the eldest
    Then the event "wolves_at_herd" cannot happen

  Scenario: Over-hunting is noticed
    Given a tribe with seed 42 ruled by the eldest
    And the wild game is 10
    Then the event "game_scarce" can happen
