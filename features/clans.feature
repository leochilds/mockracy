Feature: Clans
  In a village, people stand with their kin. The kin groups of the tribe become clans,
  each with a head, a memory of the wrongs done to it, and quarrels with the others.

  Scenario: A tribe has no clans
    Given a tribe with seed 42 ruled by the eldest
    Then there are no clans

  Scenario: The tribe's kin groups become the village's clans
    Given a village with seed 42 ruled by the eldest
    Then there are between 4 and 7 clans
    And every member and every member's child belongs to a clan
    And a "clans_founded" fact was recorded along the way

  Scenario: A mother and her young children are of one clan
    Given a village with seed 42 ruled by the eldest
    Then every child living with its mother shares her clan

  Scenario: No clan is a handful of people
    Given a village with seed 7 ruled by a natural leader
    Then every clan has at least 10 people

  Scenario: A clan is named for its oldest member, who is its head
    Given a village with seed 42 ruled by the eldest
    Then every clan is headed by its oldest adult member
    And every clan is named for the head it was founded under

  Scenario: Newcomers and slaves stand outside the clans
    Given a tribe with seed 42 ruled by the eldest
    And "membership_trial" and "captive_slaves" are in force
    And the tribe has grown to 160 people
    And 3 adults are slaves
    When 1 quarter passes
    Then the era is "village"
    And no newcomer or slave belongs to a clan

  Scenario: A child is born into its mother's clan
    Given a village with seed 42 ruled by the eldest
    When a child is born to a woman of a clan
    Then that child belongs to its mother's clan

  Scenario: When the head of a clan dies, the next oldest speaks for it
    Given a village with seed 42 ruled by the eldest
    And the head of the largest clan is noted
    When that person dies
    And 1 quarter passes
    Then the largest clan has a different head
    And a "clan_head" fact was recorded along the way

  Scenario: Someone without a clan who marries into one joins it
    Given a village with seed 42 ruled by the eldest
    And an unattached adult is partnered with someone of a clan
    When 1 quarter passes
    Then that person belongs to their partner's clan

  Scenario: A clan with nobody left is gone
    Given a village with seed 42 ruled by the eldest
    And everyone of the smallest clan leaves
    When 1 quarter passes
    Then there is one clan fewer than before
    And a "clan_gone" fact was recorded along the way

  Scenario: A village saved before there were clans gets them when it is played on
    Given a village with seed 42 ruled by the eldest
    And the game is saved without clans, as an older version would
    When 1 quarter passes
    Then there are between 4 and 7 clans

  # ---- Bad blood between clans ----

  Scenario: An attack across clans makes bad blood between them
    Given a village with seed 42 ruled by the eldest
    When someone of one clan attacks someone of another
    Then there is bad blood between those two clans

  Scenario: A killing across clans makes much more
    Given a village with seed 42 ruled by the eldest
    When someone of one clan attacks someone of another
    And the bad blood between those two clans is noted as "attack"
    And someone of one clan kills someone of another
    Then the bad blood between those two clans is at least 10 more than "attack"

  Scenario: A fight within a clan is the clan's own business
    Given a village with seed 42 ruled by the eldest
    When someone attacks one of their own clan
    Then there is no bad blood between any clans

  Scenario: Bad blood fades when nothing feeds it
    Given a village with seed 42 ruled by the eldest
    And the bad blood between the two largest clans is 30
    When clans are tended for 8 seasons
    Then the bad blood between the two largest clans is below 25

  Scenario: Bad blood fades twice as fast where a wrong can be paid for
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "restitution"
    And the bad blood between the two largest clans is 60
    When clans are tended for 8 seasons
    Then the bad blood between the two largest clans is below 35

  Scenario: Clans with bad blood come to blows more often
    Given a village with seed 42 ruled by the eldest
    Then someone of a clan is more likely to attack when their clan has a feud than when it has none

  Scenario: A feud is told when it begins
    Given a village with seed 42 ruled by the eldest
    And the bad blood between the two largest clans is 36
    When someone of the largest clan kills someone of the second largest
    Then a "feud_began" fact is recorded

  Scenario: A marriage between two clans cools their bad blood
    Given a village with seed 42 ruled by the eldest
    And the bad blood between the two largest clans is 50
    When a couple forms between the two largest clans
    Then the bad blood between the two largest clans is below 50

  Scenario: The autumn feast cools bad blood and grievance
    Given a village with seed 42 ruled by the eldest
    And the bad blood between the two largest clans is 50
    And the largest clan has a grievance of 50
    When the village holds its autumn feast
    Then the bad blood between the two largest clans is below 46
    And the largest clan has a grievance below 46

  # ---- Grievance against the government ----

  Scenario: A clan remembers a member exiled
    Given a village with seed 42 ruled by the eldest
    When a member of the largest clan is exiled by the government
    Then the largest clan has a grievance above 0
    And the largest clan remembers why

  Scenario: A policy brought in against a clan's wishes is a grievance
    Given a village with seed 42 ruled by the eldest
    And the largest clan is dead against "raiding" while the rest are for it
    And the tribe has 60 authority
    When the player enacts "raiding"
    Then the largest clan has a grievance above 0
    And the second largest clan has a grievance of 0

  Scenario: A clan that goes hungry while others eat holds it against the government
    Given a village with seed 42 ruled by the eldest
    And the largest clan is going hungry while the rest are fed
    When clans are tended for 1 season
    Then the largest clan has a grievance above 0

  Scenario: Grievance fades with time
    Given a village with seed 42 ruled by the eldest
    And the largest clan has a grievance of 40
    When clans are tended for 8 seasons
    Then the largest clan has a grievance below 37

  Scenario: An aggrieved clan thinks less of the government
    Given a village with seed 42 ruled by the eldest
    Then a member of the largest clan would approve less if the clan had a grievance of 60

  Scenario: The leader's own clan thinks better of the government
    Given a village with seed 42 ruled by the eldest
    Then a member of the leader's clan would approve less if someone else's kin led

  Scenario: A clan that becomes aggrieved is told
    Given a village with seed 42 ruled by the eldest
    And the largest clan has a grievance of 38
    When a member of the largest clan is exiled by the government
    Then a "clan_aggrieved" fact is recorded

  # ---- The feud event ----

  Scenario: A feud between clans can come to the government
    Given a village with seed 42 ruled by the eldest
    And the bad blood between the two largest clans is 60
    Then the event "clan_feud" can happen

  Scenario: Without a feud there is nothing to bring
    Given a village with seed 42 ruled by the eldest
    Then the event "clan_feud" cannot happen

  Scenario: Judging between feuding clans ends the feud and leaves the loser aggrieved
    Given a village with seed 42 ruled by the eldest
    And the bad blood between the two largest clans is 60
    And the tribe has 20 authority
    When the event "clan_feud" occurs
    And the player picks option 1
    Then the bad blood between the two largest clans is below 30
    And one of the two largest clans has a grievance above 0

  Scenario: A blood price paid from the common store settles it without a loser
    Given a village with seed 42 ruled by the eldest
    And the bad blood between the two largest clans is 60
    And the tribe has 400 food
    When the event "clan_feud" occurs
    And the player picks option 2
    Then the bad blood between the two largest clans is below 30
    And the largest clan has a grievance of 0
    And the second largest clan has a grievance of 0
    And the food stock is less than 400

  Scenario: Left to settle it themselves, the clans fight
    Given a village with seed 42 ruled by the eldest
    And the bad blood between the two largest clans is 60
    When the event "clan_feud" occurs
    And the player picks option 3
    Then a "violence" fact was recorded along the way

  Scenario: The society picture shows clans at odds
    Given a village with seed 42 ruled by the eldest
    And the bad blood between the two largest clans is 60
    Then the "feuds" situation is above level 50

  Scenario: A marriage can be made to end a feud
    Given a village with seed 42 ruled by the eldest
    And the bad blood between the two largest clans is 60
    And each of the two largest clans has someone free to marry
    When the event "clan_feud" occurs
    And the player picks option 4
    Then the bad blood between the two largest clans is below 30
    And a "paired" fact was recorded along the way

  Scenario: A marriage cannot be made where nobody is free to marry
    Given a village with seed 42 ruled by the eldest
    And the bad blood between the two largest clans is 60
    And nobody in the two largest clans is free to marry
    When the event "clan_feud" occurs
    And the player picks option 4
    Then the action is rejected

  # ---- Disputes ----

  Scenario: Clans dispute what they both use
    Given a village with seed 42 ruled by the eldest
    Then the event "clan_dispute" can happen

  Scenario: A tribe has no clans to dispute anything
    Given a tribe with seed 42 ruled by the eldest
    Then the event "clan_dispute" cannot happen

  Scenario: Ruling for one clan in a dispute aggrieves the other
    Given a village with seed 42 ruled by the eldest
    When the two largest clans dispute something
    And the player picks option 1
    Then the second largest clan has a grievance above 0
    And the largest clan has a grievance of 0
    And there is bad blood between those two clans

  Scenario: Ruling for the other clan aggrieves the first
    Given a village with seed 42 ruled by the eldest
    When the two largest clans dispute something
    And the player picks option 2
    Then the largest clan has a grievance above 0
    And the second largest clan has a grievance of 0

  Scenario: Making them share costs authority and leaves both a little aggrieved
    Given a village with seed 42 ruled by the eldest
    And the tribe has 20 authority
    When the two largest clans dispute something
    And the player picks option 3
    Then the tribe has less than 20 authority
    And the largest clan has a grievance below 5
    And the second largest clan has a grievance below 5
    And the largest clan has a grievance above 0

  Scenario: Staying out of a dispute leaves the clans to make bad blood of it
    Given a village with seed 42 ruled by the eldest
    When the two largest clans dispute something
    And the player picks option 4
    Then the bad blood between those two clans is at least 10 more than "nothing"

  Scenario: A quarrel between two people of different clans draws their clans in
    Given a village with seed 42 ruled by the eldest
    When two people of different clans fall out
    Then there is bad blood between those two clans

  Scenario: Enough people without a clan found one of their own
    Given a village with seed 42 ruled by the eldest
    And 34 members from outside have no clan
    When clans are tended for 1 season
    Then there is one clan more than before
    And every member and every member's child belongs to a clan
    And a "clan_founded" fact is recorded

  Scenario: A few people without a clan stay unattached
    Given a village with seed 42 ruled by the eldest
    And 8 members from outside have no clan
    When clans are tended for 1 season
    Then there are as many clans as before
