Feature: Change costs what the tribe makes it cost
  The authority a change costs depends on how many adults want it. People judge a change by
  what they think of it and by their appetite for change itself, not by whether it would be
  good for them. So some good changes are easy and others have to be forced through.

  Scenario: A tribe that welcomes new things makes change cheap
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Curiosity 90
    And everyone in the tribe has natural Conformity 10
    Then enacting "fishing" costs less than 5 authority
    And all adults are for enacting "fishing"

  Scenario: A tribe bound by custom makes the same change dear
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Curiosity 10
    And everyone in the tribe has natural Conformity 90
    Then enacting "fishing" costs more than 5 authority
    And all adults are against enacting "fishing"

  Scenario: Hungry people will try anything
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Curiosity 10
    And everyone in the tribe has natural Conformity 90
    And the cost of enacting "fishing" is noted
    When everyone in the tribe has hunger 90
    Then enacting "fishing" costs less than was noted

  Scenario: Bold people do not want to settle, whatever it would do for them
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Boldness 5
    And the cost of enacting "seasonal_camps" is noted
    When everyone in the tribe has natural Boldness 95
    Then enacting "seasonal_camps" costs more than was noted

  Scenario: A replacement is judged against what it replaces, so those who resent the old way want the new one more
    Given a tribe with seed 1 ruled by the strongest
    And the adults for enacting "family_stores" are counted
    When "communal_pot" and "storytelling" are in force
    Then more adults are for enacting "family_stores" than were counted

  Scenario: Abandoning a policy people like costs more than abandoning one they hate
    Given a tribe with seed 42 ruled by the strongest
    And "tribute" and "storytelling" are in force
    Then abandoning "storytelling" costs more than abandoning "tribute"

  Scenario: The price paid is the price shown
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has grown to 75 people
    And the tribe has 30 authority
    And the cost of enacting "guards" is noted
    When the player enacts "guards"
    Then the authority spent is what was noted

  Scenario: People who are afraid enough keep their objections to themselves
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has fear 0
    And the cost of enacting "tribute" is noted
    When everyone in the tribe has fear 80
    Then enacting "tribute" costs less than was noted
    And nobody is openly against enacting "tribute"

  Scenario: Appetite for change does not win over someone who dislikes what is proposed
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has grown to 75 people
    And everyone in the tribe has fear 0
    And everyone in the tribe has natural Curiosity 90
    And everyone in the tribe has natural Conformity 10
    Then all adults are against enacting "exile"
    And as many members are against enacting "exile" as dislike it

  Scenario: Nor does custom turn anyone against what they like
    Given a tribe with seed 42 ruled by the strongest
    And the tribe has grown to 75 people
    And everyone in the tribe has natural Curiosity 10
    And everyone in the tribe has natural Conformity 90
    Then all adults are for enacting "restitution"
