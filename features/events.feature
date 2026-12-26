Feature: Events test what the tribe has become
  Events come from the world. How they turn out depends on the tribe's preparations
  and on what its people are really like.

  Scenario: An event with choices stops the game until the player decides
    Given a tribe with seed 42 ruled by the eldest
    When the event "strangers_ask" occurs
    Then the phase is "event"
    When the player ends the quarter
    Then the action is rejected

  Scenario: Taking strangers in grows the tribe
    Given a tribe with seed 42 ruled by the eldest
    And the population is noted
    When the event "strangers_ask" occurs
    And the player picks option 1
    Then the phase is "playing"
    And the population has grown

  Scenario: A blocked option cannot be chosen
    Given a tribe with seed 42 ruled by the eldest
    And the tribe has 0 materials
    When the event "predator_stalks" occurs
    And the player picks option 2
    Then the action is rejected
    And the phase is "event"

  Scenario: A harsh winter destroys food
    Given a tribe with seed 42 ruled by the eldest
    And the food stock is 100
    When the event "harsh_winter" occurs
    Then the food stock is less than 80
    And the phase is "playing"

  Scenario: A sickness leaves people weakened
    Given a tribe with seed 42 ruled by the eldest
    When the event "sickness" occurs
    And the player picks option 2
    Then an "event_result" fact is recorded

  Scenario: Raiders overrun a tribe that cannot fight
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Aggression 2
    And everyone in the tribe has natural Boldness 2
    When raiders of strength 40 attack
    And the player picks option 1
    Then the game has ended with "overrun"

  Scenario: A tribe of fighters drives raiders off
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Aggression 95
    And everyone in the tribe has natural Boldness 95
    When raiders of strength 3 attack
    And the player picks option 1
    Then the phase is "playing"
    And average approval is greater than 55

  Scenario: Paying raiders off costs food, not lives
    Given a tribe with seed 42 ruled by the eldest
    And the food stock is 100
    And the population is noted
    When raiders of strength 40 attack
    And the player picks option 2
    Then the food stock is less than 70
    And the population is unchanged
