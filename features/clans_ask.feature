Feature: Clans ask, and clans act
  In a village a clan wants things of its own. It asks through its head, remembers whether it
  was heard, and if it is aggrieved for long enough it leaves or backs someone against you.

  # ---- A clan asks ----

  Scenario: A clan asks for what its own people want, even when the village does not
    Given a village with seed 42 ruled by the eldest
    And only the largest clan is fierce
    When the village is next asked for something
    Then the largest clan is asking for a change of its own
    And the head of the largest clan speaks for it
    And a "demand_raised" fact is recorded

  Scenario: A handful of kin is not enough to ask as a clan
    Given a village with seed 42 ruled by the eldest
    And only the largest clan is fierce
    And only 4 grown members of the largest clan remain
    When the village is next asked for something
    Then no clan is asking for anything

  Scenario: Doing what a clan asked settles it
    Given a village with seed 42 ruled by the eldest
    And only the largest clan is fierce
    And the largest clan has a grievance of 20
    And the village is next asked for something
    And the tribe has 60 authority
    When the player does what was asked
    Then the largest clan has a grievance below 15
    And a "demand_kept" fact is recorded
    And the tribe is not asking for anything

  Scenario: A clan that is not answered holds it against the government
    Given a village with seed 42 ruled by the eldest
    And only the largest clan is fierce
    And the village is next asked for something
    When a year passes with the ask unanswered
    Then the largest clan has a grievance above 10
    And the largest clan remembers that it was not answered
    And a "demand_ignored" fact was recorded along the way

  Scenario: A clan that stops wanting it lets the matter drop
    Given a village with seed 42 ruled by the eldest
    And only the largest clan is fierce
    And the village is next asked for something
    When everyone is of one mind by nature
    And the asks are looked at again
    Then the tribe is not asking for anything
    And the largest clan has a grievance of 0

  Scenario: After a clan has asked, the village as a whole is heard next
    Given a village with seed 42 ruled by the eldest
    And only the largest clan is fierce
    And the village is next asked for something
    And the tribe has 60 authority
    And the player does what was asked
    When the village is next asked for something
    Then no clan is asking for anything

  # ---- A clan that stays aggrieved ----

  Scenario: A clan counts the seasons it has been aggrieved
    Given a village with seed 42 ruled by the eldest
    And the largest clan has a grievance of 80
    When clans are tended for 3 seasons
    Then the largest clan has been aggrieved for 3 seasons

  Scenario: A clan that lets its grievance rest stops counting
    Given a village with seed 42 ruled by the eldest
    And the largest clan has a grievance of 80
    And clans are tended for 3 seasons
    When the largest clan lets its grievance rest
    And clans are tended for 1 season
    Then the largest clan has been aggrieved for 0 seasons

  Scenario: A clan aggrieved for less than two years does nothing yet
    Given a village with seed 42 ruled by the eldest
    And the largest clan has a grievance of 80
    When clans are tended for 5 seasons
    Then the event "clan_leaves" cannot happen
    And the event "clan_challenger" cannot happen

  Scenario: A cautious clan aggrieved for two years threatens to leave
    Given a village with seed 42 ruled by the eldest
    And the people of the largest clan are timid
    And the largest clan has held a grievance for 8 seasons
    Then the event "clan_leaves" can happen
    And the event "clan_challenger" cannot happen

  Scenario: A bold clan aggrieved for two years backs a challenger
    Given a village with seed 42 ruled by the eldest
    And the people of the largest clan are bold
    And the largest clan has held a grievance for 8 seasons
    Then the event "clan_challenger" can happen
    And the event "clan_leaves" cannot happen

  Scenario: Under a council even a bold clan leaves rather than fights
    Given a village with seed 42 governed by "council"
    And the people of the largest clan are bold
    And the largest clan has held a grievance for 8 seasons
    Then the event "clan_leaves" can happen
    And the event "clan_challenger" cannot happen

  Scenario: A clan let go takes all its people with it
    Given a village with seed 42 ruled by the eldest
    And the people of the largest clan are timid
    And the largest clan has held a grievance for 8 seasons
    And the number of clans is noted
    And the population is noted
    When the event "clan_leaves" occurs
    And the player picks option 2
    And clans are tended for 1 season
    Then there is one clan fewer than before
    And the population has fallen by at least 20
    And a "left" fact about "clan" was recorded along the way

  Scenario: Amends cost authority and food, and the clan stays
    Given a village with seed 42 ruled by the eldest
    And the people of the largest clan are timid
    And the largest clan has held a grievance for 8 seasons
    And the tribe has 60 authority
    And the population is noted
    When the event "clan_leaves" occurs
    And the player picks option 1
    Then the largest clan has a grievance below 60
    And the tribe has less than 60 authority
    And the population is as noted
    And the largest clan has been aggrieved for 0 seasons

  Scenario: A challenger with a clan behind them is one of that clan
    Given a village with seed 42 ruled by the eldest
    And the people of the largest clan are bold
    And the largest clan has held a grievance for 8 seasons
    When the event "clan_challenger" occurs
    Then the challenger is of the largest clan

  Scenario: Giving the clan what it is owed ends the challenge
    Given a village with seed 42 ruled by the eldest
    And the people of the largest clan are bold
    And the largest clan has held a grievance for 8 seasons
    And the tribe has 60 authority
    When the event "clan_challenger" occurs
    And the player picks option 2
    Then the largest clan has a grievance below 60
    And the game has not ended

  # ---- Clan policies ----

  Scenario: The ways of clans are not a matter for a tribe
    Given a tribe with seed 42 ruled by the eldest
    And the tribe has 60 authority
    When the player enacts "descent_father"
    Then the action is rejected

  Scenario: A village counts descent through the mother unless it decides otherwise
    Given a village with seed 42 ruled by the eldest
    Then "descent_mother" is in force

  Scenario: Where descent is through the father, a child is of its father's clan
    Given a village with seed 42 ruled by the eldest
    And "descent_father" is how descent is counted
    When a child is born to parents of different clans
    Then that child belongs to its father's clan

  Scenario: Where people must marry out, every new couple joins two clans
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "marry_out"
    And 30 couples of the clans are parted
    And the couples are noted
    When 8 quarters pass
    Then every new couple within the clans is between two clans

  Scenario: Where people marry within the clan, new couples mostly stay inside it
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "marry_within"
    And 30 couples of the clans are parted
    And the couples are noted
    When 8 quarters pass
    Then most new couples within the clans are inside one clan

  Scenario: Where clans adopt, people without kin are taken in rather than founding a clan
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "clans_adopt"
    And 35 members from outside have no clan
    And the number of clans is noted
    When clans are tended for 1 season
    Then there are as many clans as before
    And every member belongs to a clan

  Scenario: A blood price between clans takes the heat out of a killing
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "blood_price_clans"
    And every adult holds 10 wealth
    When someone of the largest clan kills someone of the second largest
    Then the bad blood between the two largest clans is below 10
    And the largest clan holds less wealth than the second largest
    And a "blood_price" fact is recorded

  Scenario: Without a blood price a killing is a deep matter
    Given a village with seed 42 ruled by the eldest
    When someone of the largest clan kills someone of the second largest
    Then there is bad blood between those two clans
    And the bad blood between the two largest clans is above 10

  Scenario: Where clan heads judge their own, an exile is not held against the government
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "heads_judge"
    When a member of the largest clan is exiled by the government
    Then the largest clan has a grievance of 0

  Scenario: One court for all gives the government standing
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "one_court"
    Then authority has a source called "One court for all"

  Scenario: The feast of all clans cools what lies between them
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "feast_of_clans"
    And the bad blood between the two largest clans is 50
    And the largest clan has a grievance of 30
    And the tribe has 2000 food
    When the village holds its feast of all clans
    Then the bad blood between the two largest clans is below 42
    And the largest clan has a grievance below 30
    And the tribe has less than 2000 food

  Scenario: Privileges for the ruling clan need a ruling clan
    Given a village with seed 42 governed by "council"
    And the tribe has 60 authority
    When the player enacts "ruling_clan_privilege"
    Then the action is rejected

  Scenario: Privileges please the ruling clan and wear on the others
    Given a village with seed 42 governed by "chief"
    And the tribe keeps "ruling_clan_privilege"
    And everyone is of one mind by nature
    When clans are tended for 4 seasons
    Then a clan other than the ruling clan has a grievance above 3
    And a member of the ruling clan likes "ruling_clan_privilege" more than a member of another clan

  Scenario: Children fostered in other families make quarrels between clans cool faster
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "fosterage"
    And the bad blood between the two largest clans is 30
    When clans are tended for 3 seasons
    Then the bad blood between the two largest clans is below 22
