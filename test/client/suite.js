// HOME's client specs run against a server with the people and households of the server specs named here. CC0.
suite([], {
    server: {
        components: ["mr-home"],
        specs: ["HouseholdContext", "JoinHousehold", "HomeToday", "HomeShared", "HomeChores", "HomeChoreToday", "HomeAddBelongings"]
    }
})
