Feature: The state of society
  The player needs to see what is going on: which situations the tribe is in, who is caught
  up in them, and how policy reaches them. Policy mostly works through people, so links run
  from policies to people's traits and feelings, and from those to situations.

  Scenario: Hungry people make a hunger situation
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has hunger 60
    Then the "hunger" situation is at level 100
    And the "hunger" situation involves everyone

  Scenario: A fed tribe has no hunger situation to speak of
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has hunger 0
    Then the "hunger" situation is at level 0

  Scenario: An aggressive tribe is more violent than a gentle one
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Aggression 90
    Then the "violence" situation is above level 60
    When everyone in the tribe has natural Aggression 10
    Then the "violence" situation is below level 10

  Scenario: The plotting situation names the people who might move against the government
    Given a tribe with seed 42 ruled by the strongest
    And everyone in the tribe has natural Aggression 90
    And everyone in the tribe has natural Boldness 90
    And everyone in the tribe has approval 5
    Then the "plots" situation is above level 50
    And the "plots" situation involves at least 5 people

  Scenario: A policy that shapes upbringing is linked to the trait it shapes
    Given a tribe with seed 42 ruled by the strongest
    Then "warrior_training" is linked to "trait:aggression" as raising it
    And "violence_taboo" is linked to "trait:aggression" as lowering it

  Scenario: A policy's link to approval depends on who the people are
    Given a tribe with seed 42 ruled by the eldest
    And everyone in the tribe has natural Boldness 95
    Then "crops" is linked to "feeling:approval" as lowering it
    When everyone in the tribe has natural Boldness 5
    Then "crops" is linked to "feeling:approval" as raising it

  Scenario: Policies that feed the tribe are linked to hunger
    Given a tribe with seed 42 ruled by the eldest
    Then "foraging_bands" is linked to "situation:hunger" as lowering it

  Scenario: People's traits are linked to the situations they drive
    Given a tribe with seed 42 ruled by the eldest
    Then "trait:aggression" is linked to "situation:violence" as raising it
    And "trait:conformity" is linked to "situation:defiance" as lowering it
    And "situation:hunger" is linked to "situation:violence" as raising it

  Scenario: Only policies in force appear in the picture of society
    Given a tribe with seed 42 ruled by the eldest
    Then the picture of society has no links from "warrior_training"
    When "warrior_training" and "guards" are in force
    Then the picture of society has links from "warrior_training"
