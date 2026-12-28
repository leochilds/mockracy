Feature: Governing a village
  When the tribe becomes a village it must decide again how it is governed: by the chief's
  line, by a council of the heads of its clans, or by whoever gives the most. How the tribe
  was ruled, and what its people are like, decide how welcome each would be.

  # ---- The choice ----

  Scenario: A tribe that becomes a village must choose how it is governed
    Given a tribe with seed 42 ruled by the eldest
    And the tribe is a settled village of 160 with full stores
    When 1 quarter passes without choosing
    Then the era is "village"
    And the phase is "chooseGovernance"
    And the village remembers it was ruled by "elder"

  Scenario: Nothing else can be done until the village has chosen
    Given a tribe that has just become a village, with seed 42, ruled by the eldest
    When the player ends the quarter
    Then the action is rejected

  Scenario: No event waits behind the choice
    Given a tribe that has just become a village, with seed 42, ruled by the eldest
    Then no event is waiting

  Scenario: A village cannot choose a tribe's form of governance
    Given a tribe that has just become a village, with seed 42, ruled by the eldest
    When the player chooses governance "strongest"
    Then the action is rejected

  Scenario: A tribe cannot choose a village's form of governance
    Given a new game with seed 42
    When the player chooses governance "council"
    Then the action is rejected

  Scenario Outline: Choosing a form puts the village back in play
    Given a tribe that has just become a village, with seed 42, ruled by the eldest
    When the player chooses governance "<form>"
    Then the phase is "playing"
    And the village is governed by "<form>"
    And the player can end the quarter

    Examples:
      | form    |
      | chief   |
      | council |
      | giver   |

  Scenario: A village saved before it had to choose is asked when it is opened
    Given a tribe that has just become a village, with seed 42, ruled by the eldest
    And the game is saved as a village still under its old government, as an older version would
    Then the phase is "chooseGovernance"
    And the village remembers it was ruled by "elder"

  # ---- Shaped by era one ----

  Scenario Outline: How the tribe was ruled decides what is most welcome
    Given a tribe that has just become a village, with seed 42, ruled by <ruler>
    And everyone is of one mind by nature
    Then "<form>" is the most welcome form of governance

    Examples:
      | ruler            | form    |
      | the eldest       | council |
      | a natural leader | giver   |
      | the strongest    | chief   |

  Scenario: A tribe that already kept a council leans further towards one
    Given a tribe that has just become a village, with seed 42, ruled by the strongest
    And everyone is of one mind by nature
    And the welcome for "council" is noted
    And the tribe keeps "council"
    Then the welcome for "council" is greater than was noted

  Scenario: Each clan has a form it would rather have
    Given a tribe that has just become a village, with seed 42, ruled by the eldest
    Then every clan wants one of the three forms

  Scenario: The leader's own clan would rather the leader's line ruled
    Given a tribe that has just become a village, with seed 42, ruled by the eldest
    And everyone is of one mind by nature
    Then the leader's clan wants "chief"

  Scenario: Choosing what a clan did not want is held against the government
    Given a tribe that has just become a village, with seed 42, ruled by the eldest
    And everyone is of one mind by nature
    When the player chooses governance "chief"
    Then every clan that wanted otherwise has a grievance
    And the leader's clan has no grievance

  Scenario: Choosing what most clans wanted is welcomed
    Given a tribe that has just become a village, with seed 42, ruled by the eldest
    And everyone is of one mind by nature
    And average approval is noted
    When the player chooses governance "council"
    Then average approval has risen

  # ---- The chief's line ----

  Scenario: Under the chief's line the leader stays and their clan rules
    Given a tribe that has just become a village, with seed 42, ruled by the strongest
    And the leader is noted
    When the player chooses governance "chief"
    Then the tribe has the same leader
    And the ruling clan is the leader's clan

  Scenario: A chief is followed by their eldest grown child
    Given a village with seed 42 governed by "chief"
    And the leader has two grown children
    When the leader dies
    And 1 quarter passes
    Then the leader is the dead leader's eldest child
    And the ruling clan is unchanged

  Scenario: A chief with no close kin in their clan is followed by its oldest, and the others dispute it
    Given a village with seed 42 governed by "chief"
    And the leader has no close kin
    When the leader dies
    And 1 quarter passes
    Then the leader is of the ruling clan
    And a clan other than the ruling clan has a grievance

  Scenario: The chief's authority grows with the ruling clan
    Given a village with seed 42 governed by "chief"
    And the authority gained each season is noted
    When half of the ruling clan leaves
    Then less authority is gained each season than was noted

  Scenario: Those outside the ruling clan think less of the chief's line than those inside it
    Given a village with seed 42 governed by "chief"
    And everyone is of one mind by nature
    Then a member of the ruling clan is drifting towards more approval than a member of another clan

  # ---- The council of clan heads ----

  Scenario: Under the council a clan head speaks for the village
    Given a tribe that has just become a village, with seed 42, ruled by the eldest
    When the player chooses governance "council"
    Then the leader is the head of a clan

  Scenario: The council's authority comes from clans that are content
    Given a village with seed 42 governed by "council"
    And the authority gained each season is noted
    When the largest clan has a grievance of 60
    Then less authority is gained each season than was noted

  Scenario: Under the council a change costs by clans for and against, not by heads counted
    Given a village with seed 42 governed by "council"
    And the largest clan is dead against "raiding" while the rest are for it
    And the cost of enacting "raiding" is noted
    When a few members of the largest clan change their minds, but not most
    Then enacting "raiding" costs what was noted

  Scenario: Under the council an aggrieved clan is against whatever is proposed
    Given a village with seed 42 governed by "council"
    And everyone is of one mind by nature
    And the cost of enacting "storytelling" is noted
    When the largest clan has a grievance of 60
    Then enacting "storytelling" costs more than was noted

  Scenario: Under another form an aggrieved clan does not change the price
    Given a village with seed 42 governed by "chief"
    And everyone is of one mind by nature
    And the cost of enacting "storytelling" is noted
    When the largest clan has a grievance of 60
    Then enacting "storytelling" costs what was noted

  # ---- The giver of feasts ----

  Scenario: Under the giver the richest member leads
    Given a tribe that has just become a village, with seed 42, ruled by a natural leader
    And one household holds 40 wealth and the rest none
    When the player chooses governance "giver"
    Then the leader is of the wealthy household

  Scenario: The giver gives from their own household each season
    Given a village with seed 42 governed by "giver"
    And the leader's household holds 200 wealth
    When 1 quarter passes
    Then the leader's household holds less than 200 wealth
    And a "largesse" fact was recorded along the way

  Scenario: A giver with plenty to give has authority; one with nothing has little
    Given a village with seed 42 governed by "giver"
    And the leader's household holds 200 wealth
    When the gifts of 4 seasons are given
    And the authority gained each season is noted
    And the leader's household holds 0 wealth
    And the gifts of 4 seasons are given
    Then less authority is gained each season than was noted

  Scenario: People think better of a giver who gives
    Given a village with seed 42 governed by "giver"
    Then a member would approve more of a giver who gave fully than of one who gave nothing

  Scenario: People bring gifts to the giver
    Given a village with seed 42 governed by "giver"
    And the village farms
    And the leader's household holds 0 wealth
    When 2 quarters pass
    Then the leader's household holds more than 0 wealth

  Scenario: A richer rival can out-give a giver who has run short
    Given a village with seed 42 governed by "giver"
    And the leader's household holds 0 wealth
    And another member holds 80 wealth
    When the gifts of 2 seasons are given
    Then the event "rival_giver" can happen

  Scenario: A giver who gives freely has no rival
    Given a village with seed 42 governed by "giver"
    And the leader's household holds 200 wealth
    And another member holds 80 wealth
    When the gifts of 2 seasons are given
    Then the event "rival_giver" cannot happen

  Scenario: Stepping aside for a richer rival changes the leader, not the government
    Given a village with seed 42 governed by "giver"
    And the leader's household holds 0 wealth
    And another member holds 80 wealth
    And the leader is noted
    When the gifts of 2 seasons are given
    And the event "rival_giver" occurs
    And the player picks option 2
    Then the tribe has a different leader
    And the game has not ended

  # ---- Losing power ----

  Scenario Outline: A village government that loses its people's approval falls
    Given a village with seed 42 governed by "<form>"
    And approval is held at 5
    When 12 quarters pass
    Then the game has ended with "deposed" or "coup"

    Examples:
      | form    |
      | chief   |
      | council |
      | giver   |

  Scenario: The village asks through whoever has standing under its government
    Given a village with seed 42 governed by "council"
    Then what is at stake when the village asks is set for "council"
