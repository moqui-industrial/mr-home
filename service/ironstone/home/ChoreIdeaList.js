// HOME's own ideas for chores and care of the season (HA-IDEAS, plan/design-home-auto.md §4.8, §15): a list, and nothing that acts on it (ChoreIdeas.js does). The words are
// English and are translated as every text of a page is (ec.l10n.localize), so each is at most 255 characters. An idea is
//
//   [key, name, schedule, instructions, note]
//
// key: stays as it is, whatever the words become. schedule: one of those below, in the terms of mantle.work.ChoreServices.store#Chore. note: what an adult does where a child has
// it; no idea asks for a look. What is done in one part of the year alone says so by growing, and then begins in it. Instructions say what is safe: one cleaner at a time and never two together, nothing hot, nothing under power, no ladder without a second person.
// CC0 plus patent grant.

// on certain days; one that is no use a day later moves on (moves), and a time of the day only where the day has one
const on = (rrule, more = {}) => ({scheduleEnumId: "ChsDays", rrule, ...more})
const daily = more => on("FREQ=DAILY", more)
const weekly = (day, more) => on("FREQ=WEEKLY;BYDAY=" + day, more)
const moves = {passedEnumId: "ChpMovesOn"}
// so many days, weeks or months after it was last done; first: in how many days the first one is due, so that ten that are added at once are not all due today
const after = (intervalQuantity, unit, first) => ({
    scheduleEnumId: "ChsAfterDone",
    intervalQuantity,
    intervalUomId: {days: "TF_day", weeks: "TF_wk", months: "TF_mon"}[unit],
    first
})
const whenever = {scheduleEnumId: "ChsWhenever"}
// once a year, on this day where spring begins in March, and half a year later where it begins in September
const yearly = (month, day) => on("FREQ=YEARLY", {month, day})

// the part of the year in which a garden grows: from this day to that one where spring begins in March, and half a year later where it begins in September
const growing = (schedule, from, thru) => ({...schedule, within: {from, thru}})

const GROUPS = [
    {
        title: "Kitchen",
        ideas: [
            [
                "dishes",
                "Wash the dishes",
                daily(moves),
                "Wash them, or fill the machine and start it. Wipe the table and the sink at the end."
            ],
            ["dishwasher", "Empty the dishwasher", whenever, "Let it cool first. Take the knives out one by one, by the handle."],
            [
                "kitchenWaste",
                "Take out the kitchen waste",
                after(2, "days", 1),
                "Tie the bag, take it out and put a new one in. Wash the bin when it smells."
            ],
            [
                "stove",
                "Wipe the stove and the counters",
                after(3, "days", 1),
                "Wait until the stove is cold. Warm water with a little dish soap is enough.",
                "An adult makes sure that the stove is off."
            ],
            [
                "fridge",
                "Clean the fridge",
                after(2, "months", 6),
                "Take out one shelf at a time, throw away what has gone bad, and wipe it with warm water and a little dish soap."
            ],
            [
                "freezer",
                "Defrost the freezer",
                whenever,
                "Pull its plug, keep the food in a cool box and lay towels in front. Let the ice melt by itself: a knife breaks the wall of it, and a hair dryer and water do not go together."
            ],
            [
                "oven",
                "Clean the oven",
                after(3, "months", 10),
                "Switch it off and let it get cold. Take the crumbs out first, then wash it with warm soapy water.",
                "An adult helps with the oven."
            ],
            [
                "kettle",
                "Descale the kettle and the coffee maker",
                after(2, "months", 4),
                "Use one descaler, as its label says, and nothing else with it. Then boil fresh water twice and pour it away.",
                "An adult pours the hot water."
            ],
            [
                "pantry",
                "Look through the pantry",
                after(3, "months", 12),
                "Put what has to be eaten soon in front. Throw away what has gone bad, and write down what is missing."
            ]
        ]
    },
    {
        title: "Bathroom",
        ideas: [
            [
                "bathroom",
                "Clean the bathroom",
                weekly("SA"),
                "The sink and the shower first, the floor last, with the window open. Use one cleaner at a time, and never mix two."
            ],
            [
                "toilet",
                "Clean the toilet",
                weekly("WE"),
                "Leave the cleaner in for a few minutes, brush and flush. Never put two cleaners in: together they can give off a poisonous gas.",
                "An adult puts the cleaner in."
            ],
            [
                "towels",
                "Change the towels",
                weekly("MO"),
                "Hang up fresh ones for everybody, and put the used ones in the laundry."
            ],
            [
                "drains",
                "Clear the drains of hair",
                after(1, "months", 5),
                "Lift the strainer and take the hair out by hand or with a hook. Rinse with warm water. It needs no drain cleaner."
            ],
            [
                "showerHead",
                "Descale the shower head",
                after(3, "months", 9),
                "Lay it in warm water with a little vinegar for an hour and rinse it well. Use no other cleaner with the vinegar."
            ],
            [
                "showerCurtain",
                "Wash the shower curtain and the bath mat",
                after(2, "months", 13),
                "Wash them as their labels say, and hang them up wet to dry."
            ]
        ]
    },
    {
        title: "Laundry",
        ideas: [
            [
                "washing",
                "Do the laundry",
                after(3, "days", 2),
                "Empty the pockets, sort light from dark, and look at the labels. Hang it up as soon as it is done. Where it goes into a dryer, take the lint out of the filter after every load."
            ],
            [
                "folding",
                "Fold the laundry and put it away",
                whenever,
                "Make a pile for each person. Everybody can put their own away."
            ],
            [
                "beds",
                "Change the bed linen",
                after(2, "weeks", 3),
                "Take off the covers and the sheet, let the mattress air for an hour, and put fresh ones on."
            ],
            [
                "kitchenCloths",
                "Wash the kitchen cloths",
                weekly("FR"),
                "Wash the cloths and the tea towels hot, and let them dry all through."
            ],
            [
                "ironing",
                "Do the ironing",
                after(1, "weeks", 6),
                "Begin with what needs the least heat. Never leave the iron alone while it is hot, and let it cool where nobody can touch it.",
                "An adult is there while the iron is hot."
            ],
            [
                "lintFilter",
                "Clean the duct of the dryer and the slot of its filter",
                after(1, "months", 4),
                "Pull the plug. Take the lint out of the slot, the duct and its opening outside with the vacuum cleaner. The filter itself is emptied after every load, and not once a month: lint burns easily.",
                "An adult does this, and leaves a gas dryer where it stands."
            ],
            [
                "washingMachine",
                "Clean the washing machine",
                after(2, "months", 11),
                "Wipe the rubber of the door and rinse the drawer. Then let it run hot once with nothing in it."
            ]
        ]
    },
    {
        title: "Living room and bedrooms",
        ideas: [
            ["makeBed", "Make the bed", daily(moves), "Shake out the cover and let some air in first."],
            [
                "tidy",
                "Tidy the living room",
                weekly("FR"),
                "Put things back where they live, and what has no place in one basket."
            ],
            [
                "vacuum",
                "Vacuum the floors",
                weekly("TH"),
                "Pick up what is small first. Empty the vacuum cleaner when it gets weak."
            ],
            [
                "mop",
                "Mop the floors",
                after(2, "weeks", 5),
                "Vacuum first. Wring the mop out well, begin at the far wall, and say that the floor is wet."
            ],
            ["dust", "Dust the shelves", after(2, "weeks", 7), "From the top down, with a cloth that is a little damp."],
            [
                "houseplants",
                "Water the houseplants",
                after(5, "days", 2),
                "Feel the soil first: most like it to dry a little between two waterings."
            ],
            [
                "smokeAlarms",
                "Test the smoke alarms",
                after(1, "months", 3),
                "Press the button on each until it sounds. Where it does not, change the battery the same day, or the alarm where that does not help.",
                "An adult reaches those on the ceiling."
            ],
            [
                "gasAlarm",
                "Test the carbon monoxide alarms",
                after(1, "months", 3),
                "Press the button on each until it sounds, and look on its back when it has to be replaced. Its manual says where in the home it belongs. If one sounds by itself, go outside and call for help.",
                "An adult does this."
            ]
        ]
    },
    {
        title: "Outside##Chore",
        ideas: [
            [
                "bins",
                "Put the bins out",
                weekly("MO", moves),
                "In the evening before they are collected. Change the day to that of your street."
            ],
            [
                "recycling",
                "Take out the recycling",
                weekly("TU", moves),
                "Rinse what held food, and fold the boxes flat. Change the day to that of your street."
            ],
            [
                "lawn",
                "Mow the lawn",
                growing(after(1, "weeks", 4), [4, 1], [10, 31]),
                "Pick up sticks and stones first, wear closed shoes, and keep children and pets away. Never reach under a mower that can start. Pause it for the winter.",
                "An adult uses the mower."
            ],
            [
                "waterGarden",
                "Water the garden",
                growing(after(2, "days", 1), [5, 1], [9, 30]),
                "Early in the morning or in the evening, at the roots and not over the leaves. Not when it rained."
            ],
            [
                "weeds",
                "Weed the beds",
                growing(after(2, "weeks", 6), [4, 1], [10, 31]),
                "It is easiest after rain, with the root. Wear gloves."
            ],
            ["path", "Sweep the path and the steps", after(2, "weeks", 8), "Leaves and moss are slippery when they are wet."]
        ]
    },
    {
        title: "Pets",
        ideas: [
            [
                "feedMorning",
                "Feed the pets in the morning",
                daily({...moves, dueTime: "07:30"}),
                "Fresh water too. Tell the others when you have done it, or they are fed twice."
            ],
            [
                "feedEvening",
                "Feed the pets in the evening",
                daily({...moves, dueTime: "18:00"}),
                "Wash the bowl first. How much they get is best written on the box."
            ],
            [
                "walkDog",
                "Walk the dog",
                daily({...moves, dueTime: "17:00"}),
                "Take bags along, and water when it is hot.",
                "An adult comes along when the dog is stronger than you."
            ],
            [
                "litterBox",
                "Clean the litter box",
                daily(moves),
                "Scoop it out every day and change all of it once a week. Wash your hands after it.",
                "Not for somebody who is pregnant."
            ],
            [
                "cage",
                "Clean the cage",
                weekly("SU"),
                "Put the animal somewhere safe first. Use warm water alone, as many cleaners are poison for small animals, let it dry, and wash your hands after it."
            ],
            [
                "fishTank",
                "Change part of the water of the fish tank",
                after(2, "weeks", 3),
                "Pull the plugs of the heater and the pump first. Take out about a quarter of the water, and fill up with water that is as warm and is treated for fish. Wash nothing out: what lives in the filter and the gravel keeps the water clean.",
                "An adult sees to the plugs."
            ],
            ["brushPet", "Brush the dog or the cat", weekly("WE"), "Go with the fur, and look for ticks and sore places."]
        ]
    },
    {
        title: "Car",
        ideas: [
            [
                "tires",
                "Check the tires",
                after(1, "months", 9),
                "While they are cold. The right pressure is on a sticker by the driver's door or in the manual. Look at the tread too."
            ],
            [
                "carInside",
                "Tidy the inside of the car",
                after(2, "weeks", 6),
                "Take out the trash, shake out the mats, and wipe the windows inside."
            ],
            ["washCar", "Wash the car", after(1, "months", 12), "In the shade, from the top down, where the water may run off."],
            [
                "washerFluid",
                "Fill up the washer fluid",
                after(2, "months", 10),
                "With fluid for car windows, one that does not freeze in winter. Keep it away from children and pets: it is poisonous.",
                "An adult does this."
            ],
            [
                "carLights",
                "Check the lights of the car",
                after(2, "months", 14),
                "The car stands with the engine off. One person sits inside and switches them on, another walks around: front, back, brakes and turn signals."
            ],
            [
                "bicycles",
                "Look after the bicycles",
                after(2, "months", 8),
                "Pump up the tires, try both brakes, and wipe and oil the chain. Try it again before the first ride."
            ]
        ]
    },
    {
        title: "Spring",
        season: true,
        ideas: [
            [
                "gardenReady",
                "Get the garden ready",
                yearly(3, 21),
                "Cut back what died in the winter, loosen the soil, and put compost on the beds."
            ],
            [
                "roofLook",
                "Look at the roof and the gutters after the winter",
                yearly(3, 28),
                "From the ground, with binoculars if you have some. Look for loose tiles and gutters that hang, and have them mended."
            ],
            [
                "behindFurniture",
                "Clean behind the furniture",
                yearly(4, 4),
                "One room at a time. Two people move what is heavy, and nobody pulls at a shelf that is fixed to the wall."
            ],
            [
                "windowsOutside",
                "Clean the windows",
                yearly(4, 11),
                "Outside from the ground, with a long handle. Do not lean out of an upper window: have those done."
            ],
            [
                "winterClothesAway",
                "Put the winter clothes away",
                yearly(4, 18),
                "Wash them first, as moths go for worn wool, and give away what fits nobody."
            ],
            [
                "airConditioner",
                "Look after the filter of the air conditioner",
                yearly(5, 5),
                "Turn off its power first. Wash the filter or put in a new one, as its manual says: not every filter can be washed. One that was washed goes back when it is dry."
            ]
        ]
    },
    {
        title: "Autumn",
        season: true,
        ideas: [
            [
                "heatingCheck",
                "Have the heating checked",
                yearly(9, 8),
                "Ask for a date early, before everybody else does. Have the chimney looked at too, if you burn anything."
            ],
            [
                "radiators",
                "Let the air out of the radiators",
                yearly(10, 2),
                "While the heating is off and they are cold. Hold a cloth under the valve, and close it as soon as water comes."
            ],
            [
                "winterClothes",
                "Get the winter clothes out",
                yearly(10, 9),
                "Try on boots and coats in time, and write down what is too small."
            ],
            [
                "leaves",
                "Rake the leaves",
                yearly(10, 24),
                "Leave a heap in a corner: hedgehogs and insects spend the winter in it."
            ],
            [
                "outsideTaps",
                "Turn off the water outside",
                yearly(11, 1),
                "Close the valve inside, open the tap outside so that it runs empty, and bring the hose in."
            ],
            [
                "gutters",
                "Clean the gutters",
                yearly(11, 14),
                "When the leaves are down, on a dry day and never alone: one person holds the ladder. Have it done where the roof is high.",
                "An adult does this, and another holds the ladder."
            ]
        ]
    }
]
;({GROUPS})
