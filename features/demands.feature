Feature: The tribe asks for what it wants
  Now and then someone with standing puts a change to the government: enact this, abandon that,
  or change one way of living for another. It is only ever something most members already want.
  The government has a year to do it. Doing it is rewarded; letting the year pass has a price,
  and who asks and what the price is depend on how the tribe is ruled.

  Scenario: A change most members want is asked for
    Given a tribe with seed 42 led by a natural leader
    And everyone in the tribe has natural Curiosity 90
    And everyone in the tribe has natural Conformity 10
    When 7 quarters pass
    Then the tribe is asking for a change
    And most members want what is asked
    And a "demand_raised" fact was recorded along the way

  Scenario: Nothing is asked in the first year
    Given a tribe with seed 42 led by a natural leader
    And everyone in the tribe has natural Curiosity 90
    And everyone in the tribe has natural Conformity 10
    When 4 quarters pass
    Then the tribe is not asking for anything

  Scenario: What only a few want is not asked for
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Curiosity 10
    And everyone in the tribe has natural Conformity 90
    Then enacting "fishing" is not among the changes the tribe might ask for

  Scenario: A change that cannot be made is not asked for
    Given a tribe with seed 42 led by a natural leader
    And everyone in the tribe has natural Curiosity 90
    And everyone in the tribe has natural Conformity 10
    Then enacting "fishing" is among the changes the tribe might ask for
    And enacting "seed_saving" is not among the changes the tribe might ask for
    And abandoning "wary" is not among the changes the tribe might ask for

  Scenario: The tribe can ask for something to be abandoned
    Given a tribe with seed 42 ruled by the strongest
    And "tribute" and "storytelling" are in force
    And everyone in the tribe has fear 0
    Then abandoning "tribute" is among the changes the tribe might ask for
    And abandoning "storytelling" is not among the changes the tribe might ask for

  Scenario: Doing what was asked is rewarded
    Given a tribe with seed 42 led by a natural leader
    And the tribe has asked for "fishing" to be enacted
    And the tribe has 30 authority
    When the player enacts "fishing"
    Then a "demand_kept" fact is recorded
    And the "demand_kept" fact has an impact of 6 on approval
    And the tribe is not asking for anything

  Scenario: What was asked to go can go any way
    Given a tribe with seed 42 led by a natural leader
    And "communal_pot" and "storytelling" are in force
    And the tribe has asked for "communal_pot" to be abandoned
    And the tribe has 30 authority
    When the player enacts "family_stores"
    Then a "demand_kept" fact is recorded

  Scenario: A leader who does not listen loses the tribe's good opinion
    Given a tribe with seed 42 led by a natural leader
    And everyone in the tribe has natural Curiosity 90
    And everyone in the tribe has natural Conformity 10
    And the tribe has asked for "fishing" to be enacted
    When 4 quarters pass
    Then a "demand_ignored" fact was recorded along the way
    And the "demand_ignored" fact has a negative impact on approval
    And the tribe is not asking for anything

  Scenario: The tribe waits a year, not less
    Given a tribe with seed 42 led by a natural leader
    And everyone in the tribe has natural Curiosity 90
    And everyone in the tribe has natural Conformity 10
    And the tribe has asked for "fishing" to be enacted
    When 3 quarters pass
    Then no "demand_ignored" fact was recorded along the way
    And the tribe is asking for a change

  Scenario: An eldest who does not listen loses standing
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Curiosity 90
    And everyone in the tribe has natural Conformity 10
    And the tribe has asked for "fishing" to be enacted
    When 4 quarters pass
    Then the "demand_ignored" fact has a negative impact on authority

  Scenario: A strong ruler who does not listen looks less frightening, and makes an enemy
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Curiosity 90
    And everyone in the tribe has natural Conformity 10
    And the tribe has asked for "fishing" to be enacted
    When 4 quarters pass
    Then the "demand_ignored" fact has a negative impact on fear
    And the one who asked thinks less of the government than anyone

  Scenario: If the tribe changes its mind, the matter is dropped
    Given a tribe with seed 42 led by a natural leader
    And the tribe has asked for "fishing" to be enacted
    And everyone in the tribe has natural Curiosity 10
    And everyone in the tribe has natural Conformity 90
    And the tribe has 400 food
    When the player ends the quarter
    Then a "demand_lapsed" fact was recorded along the way
    And no "demand_ignored" fact was recorded along the way
    And the tribe is not asking for anything

  Scenario: Having been heard, the tribe is quiet for a while
    Given a tribe with seed 42 led by a natural leader
    And everyone in the tribe has natural Curiosity 90
    And everyone in the tribe has natural Conformity 10
    And the tribe has asked for "fishing" to be enacted
    And the tribe has 30 authority
    When the player enacts "fishing"
    And 4 quarters pass
    Then no "demand_raised" fact was recorded along the way

  Scenario: What was refused is not asked for again straight away
    Given a tribe with seed 42 led by a natural leader
    And everyone in the tribe has natural Curiosity 90
    And everyone in the tribe has natural Conformity 10
    And the tribe has asked for "fishing" to be enacted
    When 4 quarters pass
    Then enacting "fishing" is not among the changes the tribe might ask for

  Scenario: A game saved before the tribe could ask still opens
    Given a tribe with seed 42 led by a natural leader
    When 3 quarters pass
    And the game is saved without what the tribe asks, as an older version would
    Then the opened game can be played on
