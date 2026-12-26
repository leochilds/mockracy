Feature: Who belongs
  A tribe can be open to strangers without giving them a say. How a stranger becomes a
  member is policy: at once, by proving themselves, or never.

  Scenario: By default whoever joins is a member
    Given a tribe with seed 42 led by a natural leader
    When 4 strangers arrive
    Then the strangers are members

  Scenario: Where strangers must prove themselves, they arrive as newcomers
    Given a tribe with seed 42 led by a natural leader
    And "membership_trial" replaces "joiners_are_members"
    When 4 strangers arrive
    Then the strangers are newcomers

  Scenario: Newcomers have no say in what a change costs
    Given a tribe with seed 42 led by a natural leader
    And "membership_trial" replaces "joiners_are_members"
    And the cost of enacting "feasts" is noted
    When 30 strangers arrive
    Then the authority cost of enacting "feasts" is unchanged

  Scenario: Newcomers fight for the tribe they live in
    Given a tribe with seed 42 led by a natural leader
    And "membership_trial" replaces "joiners_are_members"
    And the strength of the tribe is noted
    When 20 strangers arrive
    Then the strength of the tribe has grown

  Scenario: Newcomers who pass the trial become members
    Given a tribe with seed 42 led by a natural leader
    And "membership_trial" replaces "joiners_are_members"
    And 12 strangers arrive
    When 20 quarters pass
    Then an "admitted" fact about "trial" or "trial" was recorded along the way

  Scenario: Nobody faces the trial before two years have passed
    Given a tribe with seed 42 led by a natural leader
    And "membership_trial" replaces "joiners_are_members"
    And "closed" replaces "wary"
    And 12 strangers arrive
    When 6 quarters pass
    Then no "admitted" fact was recorded along the way

  Scenario: The bold and hard-working are likelier to pass
    Given a tribe with seed 42 led by a natural leader
    And an adult aged 25 with natural Boldness 90
    And an adult aged 25 with natural Boldness 10
    Then the person before is likelier to pass the trial than that person

  Scenario: Where only the born belong, strangers are never admitted
    Given a tribe with seed 42 led by a natural leader
    And "members_by_birth" replaces "joiners_are_members"
    And "closed" replaces "wary"
    And 12 strangers arrive
    When 24 quarters pass
    Then no "admitted" fact was recorded along the way

  Scenario: The children of newcomers, born here, are members
    Given a tribe with seed 42 led by a natural leader
    And "members_by_birth" replaces "joiners_are_members"
    And a newcomer couple
    When they have 2 children
    Then the children are free

  Scenario: Going back to open membership admits everyone waiting
    Given a tribe with seed 42 led by a natural leader
    And "membership_trial" replaces "joiners_are_members"
    And 6 strangers arrive
    And the tribe has 40 authority
    When the player enacts "joiners_are_members"
    And 1 quarter passes
    Then the tribe has 0 newcomers

  Scenario: Fewer strangers come to a tribe that makes them wait
    Given a tribe with seed 42 led by a natural leader
    Then strangers are less likely to come under "membership_trial" than under "joiners_are_members"
