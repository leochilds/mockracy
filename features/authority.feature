Feature: Where authority comes from
  Each form of governance draws its authority from something different in the people.

  Scenario: A natural leader gains authority from approval
    Given a tribe with seed 42 led by a natural leader
    And everyone in the tribe has approval 95
    And the tribe has 0 authority
    When 1 quarter passes
    Then the tribe has more than 6 authority

  Scenario: A natural leader the tribe dislikes gains little
    Given a tribe with seed 42 led by a natural leader
    And everyone in the tribe has approval 5
    And the tribe has 0 authority
    When 1 quarter passes
    Then the tribe has less than 3 authority

  Scenario: The eldest gains authority from a conforming tribe
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Conformity 90
    And the tribe has 0 authority
    When 1 quarter passes
    Then the tribe has more than 5 authority

  Scenario: The eldest gains little from a tribe that goes its own way
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Conformity 10
    And the tribe has 0 authority
    When 1 quarter passes
    Then the tribe has less than 3 authority

  Scenario: The strongest gains authority from fear
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has fear 95
    And the tribe has 0 authority
    When 1 quarter passes
    Then the tribe has more than 8 authority

  Scenario: Fear fades unless it is maintained
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has fear 95
    When 12 quarters pass
    Then average fear is less than 50

  Scenario: Authority cannot exceed the cap for the form of governance
    Given a tribe with seed 42 ruled by the eldest
    When 40 quarters pass
    Then the tribe has at most 30 authority

  Scenario: When the eldest dies, the next oldest takes over and the tribe is unsettled
    Given a tribe with seed 42 ruled by the eldest
    When the leader dies
    And 1 quarter passes
    Then a "succession" fact is recorded
    And the leader is the oldest person

  Scenario: Bold people are harder to frighten
    Given a tribe with seed 42 ruled by the strongest
    And an adult aged 30 with natural Boldness 95
    And an adult aged 30 with natural Boldness 5 called "the timid one"
    When 8 quarters pass
    Then that person's fear is greater than the fear of the person before

  Scenario: The player can see where authority comes from
    Given a tribe with seed 42 ruled by the eldest
    Then authority has a source called "A tribe that follows custom"
    And the sources of authority add up to the authority gained each season

  Scenario: A policy that brings authority is listed as a source
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has grown to 75 people
    And the tribe has 20 authority
    When the player enacts "tribute"
    Then authority has a source called "Tribute to the leader"
    And the sources of authority add up to the authority gained each season

  Scenario: The authority gained in a season is what the sources said
    Given a tribe with seed 42 ruled by the eldest
    And the tribe has 0 authority
    And the authority gained each season is noted
    When 1 quarter passes
    Then the tribe gained about the noted authority
