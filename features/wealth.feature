Feature: Wealth and property
  In a village, what a household does not eat or give away it keeps. Some households come to
  hold a great deal and others nothing, and what a person owns shapes what they want.

  Scenario: Nobody in a tribe holds wealth
    Given a tribe with seed 42 ruled by the eldest
    When 8 quarters pass
    Then nobody holds any wealth

  Scenario: Households in a village keep what they do not eat or give away
    Given a village with seed 42 ruled by the eldest
    And "family_stores" is how food is shared
    And the village farms
    When 6 quarters pass
    Then some households hold wealth

  Scenario: Under the communal pot there is little to keep
    Given a village with seed 42 ruled by the eldest
    And "family_stores" is how food is shared
    And the village farms
    And everyone follows the law
    When 6 quarters pass
    And the wealth of the village is noted
    And "communal_pot" is how food is shared
    And nobody holds any wealth yet
    And 6 quarters pass
    Then the village holds less wealth than was noted

  Scenario: A couple hold what they have together
    Given a village with seed 42 ruled by the eldest
    And "family_stores" is how food is shared
    And the village farms
    When 6 quarters pass
    Then every couple holds equal shares of their wealth

  Scenario: Slaves own nothing
    Given a village with seed 42 ruled by the eldest
    And "family_stores" is how food is shared
    And 3 adults are slaves
    When 4 quarters pass
    Then no slave holds any wealth

  Scenario: A household with something put by does not go hungry in a bad season
    Given a village with seed 42 ruled by the eldest
    And one household holds 40 wealth and the rest none
    And nothing is gathered this season and the common store is empty
    When food is shared out
    Then the wealthy household is less hungry than the rest
    And the wealthy household holds less than 40 wealth

  Scenario: What is put by wastes slowly
    Given a village with seed 42 ruled by the eldest
    And one household holds 40 wealth and the rest none
    When wealth is tended for 4 seasons
    Then the wealthy household holds less than 40 wealth

  # ---- Rich and poor ----

  Scenario: Where everyone holds the same there is no gap
    Given a village with seed 42 ruled by the eldest
    And every adult holds 10 wealth
    When wealth is tended for 1 season
    Then the "gap" situation is below level 10

  Scenario: Where a few hold nearly everything the gap is wide
    Given a village with seed 42 ruled by the eldest
    And a tenth of the households hold 60 wealth each and the rest 1
    When wealth is tended for 1 season
    Then the "gap" situation is above level 60

  Scenario: The poor think less of a government that lets a few hold everything
    Given a village with seed 42 ruled by the eldest
    And a tenth of the households hold 60 wealth each and the rest 1
    When wealth is tended for 1 season
    Then a poor member would approve more if there were no gap
    And a rich member would approve the same if there were no gap

  Scenario: The rich are against the communal pot and the poor are for it
    Given a village with seed 42 ruled by the eldest
    And everyone is of one mind by nature
    And a tenth of the households hold 60 wealth each and the rest 1
    When wealth is tended for 1 season
    Then a rich member likes "communal_pot" less than a poor member does
    And a rich member likes "household_land" more than a poor member does

  Scenario: Without wealth, what people own does not divide them
    Given a tribe with seed 42 ruled by the eldest
    And everyone is of one mind by nature
    Then every member feels the same about "communal_pot"

  Scenario: The poorest clan holds it against the government
    Given a village with seed 42 ruled by the eldest
    And the largest clan holds nothing while the rest hold 30 each
    When wealth is tended for 4 seasons
    Then the largest clan has a grievance above 0
    And the largest clan remembers being the poorest

  Scenario: The poor steal from the rich where the gap is wide
    Given a village with seed 42 ruled by the eldest
    And a tenth of the households hold 60 wealth each and the rest 1
    And nobody is cooperative
    When 12 quarters pass
    Then a "theft" fact about "wealth" was recorded along the way

  # ---- Inheritance ----

  Scenario: A widow or widower keeps what the couple held
    Given a village with seed 42 ruled by the eldest
    And a partnered adult holds 20 wealth
    And the partner's wealth is noted
    When that person dies
    Then the partner holds 20 more wealth than was noted

  Scenario: By default what the dead held is split among their children
    Given a village with seed 42 ruled by the eldest
    And a lone parent of several grown children holds 30 wealth
    When that person dies
    Then each of their grown children holds an equal share of 30 wealth
    And an "inherited" fact is recorded

  Scenario: Where the eldest inherits, one child takes it all
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "inherit_eldest"
    And a lone parent of several grown children holds 30 wealth
    When that person dies
    Then their eldest child holds 30 wealth and the others none

  Scenario: Where the clan inherits, it is spread among the clan
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "inherit_clan"
    And a lone parent of several grown children holds 30 wealth
    When that person dies
    Then the dead person's clan holds 30 more wealth between them

  Scenario: Where the village inherits, it goes to the common store
    Given a village with seed 42 ruled by the eldest
    And the tribe keeps "inherit_village"
    And a lone parent of several grown children holds 30 wealth
    And the food stock is noted
    When that person dies
    Then the food stock has grown by 30
    And their grown children hold nothing

  Scenario: Only one way of inheriting is in force at a time
    Given a village with seed 42 ruled by the eldest
    And the tribe has 60 authority
    When the player enacts "inherit_eldest"
    Then "inherit_eldest" is in force
    And "inherit_children" is not in force

  # ---- Land ----

  Scenario: Land and inheritance are matters for a village
    Given a tribe with seed 42 ruled by the eldest
    And the tribe has 60 authority
    When the player enacts "household_land"
    Then the action is rejected

  Scenario: A village starts with its land held in common
    Given a village with seed 42 ruled by the eldest
    Then "common_land" is in force
    And "inherit_children" is in force

  Scenario: Households that hold their own land grow more and hand over less
    Given a village with seed 42 ruled by the eldest
    And the village farms
    And everyone follows the law
    When a season's food is gathered and shared under "common_land"
    And a season's food is gathered and shared under "household_land"
    Then more was grown under "household_land" than under "common_land"
    And less of it was handed over under "household_land" than under "common_land"

  Scenario: Where clans hold the land, what is kept back is the clan's
    Given a village with seed 42 ruled by the eldest
    And the village farms
    And the tribe keeps "clan_land"
    And nobody holds any wealth yet
    And only the largest clan farms
    When 2 quarters pass
    Then households of the largest clan that do not farm hold wealth

  # ---- Levy and gifts ----

  Scenario: A levy takes from those who hold most for the common store
    Given a village with seed 42 ruled by the eldest
    And a tenth of the households hold 60 wealth each and the rest 1
    And the tribe keeps "store_levy"
    And the food stock is noted
    When wealth is tended for 1 season
    Then the richest household holds less than 60 wealth
    And the poorest households still hold 1 wealth
    And the food stock has grown

  Scenario: Winter gifts go from the common store to those with least
    Given a village with seed 42 ruled by the eldest
    And a tenth of the households hold 60 wealth each and the rest 1
    And the tribe keeps "winter_gifts"
    And the tribe has 2000 food
    When the winter gifts are given
    Then the poorest households hold more than 1 wealth
    And the food stock is less than 2000
    And a "gifts" fact is recorded

  Scenario: The wealth shading has something to show
    Given a village with seed 42 ruled by the eldest
    And a tenth of the households hold 60 wealth each and the rest 1
    When wealth is tended for 1 season
    Then the richest member stands above the poorest in wealth
