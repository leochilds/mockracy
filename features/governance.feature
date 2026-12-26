Feature: Choosing a form of governance
  The first decision of the game decides who holds power.

  Scenario: A new tribe is small and has no government
    Given a new game with seed 42
    Then the population is between 25 and 40
    And the phase is "chooseGovernance"

  Scenario: The quarter cannot end before governance is chosen
    Given a new game with seed 42
    When the player ends the quarter
    Then the action is rejected
    And the quarter is 0

  Scenario: Under the eldest, the oldest person leads
    Given a new game with seed 42
    When the player chooses governance "elder"
    Then the leader is the oldest person
    And the phase is "playing"

  Scenario: Under the strongest, an aggressive and bold adult leads
    Given a new game with seed 42
    When the player chooses governance "strongest"
    Then the leader is an adult
    And everyone's fear is at least 30

  Scenario: Governance can only be chosen once
    Given a new game with seed 42
    When the player chooses governance "elder"
    And the player chooses governance "strongest"
    Then the action is rejected
