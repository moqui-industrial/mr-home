// The demo household of john.doe (DemoServices.xml, data/HouseholdDemoData.xml): made as SetUp.js makes one, over Mantle's Household.js, but by
// fixed ids, so that loading it again finds it. CC0 plus patent grant.
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const household = ec.resource.script("component://mr-mantle/service/mantle/party/Household.js")
const settings = ec.resource.script("component://mr-mantle/service/mantle/party/HouseholdSettings.js")
const zones = ec.resource.script("component://mr-mantle/service/mantle/party/TimeZones.js")
const {one, rows, denied, uncheckedCall} = lib

const JOHN = "EX_JOHN_DOE"
const [HOME, JANE, SAM] = ["HOME_DEMO_DOE", "HOME_DEMO_JANE", "HOME_DEMO_SAM"]
const ZONE = "America/Chicago"
const PROFILE = "mantle.party.HouseholdProfile"
const WORK = "mantle.work.effort.WorkEffort"
const PEOPLE = [
    {partyId: JOHN, memberKindEnumId: "HmkMember", householdBundleId: "HOME_ORGANIZER"},
    {partyId: JANE, firstName: "Jane", memberKindEnumId: "HmkMember", householdBundleId: "HOME_MEMBER"},
    {partyId: SAM, firstName: "Sam", memberKindEnumId: "HmkChild", householdBundleId: "HOME_CHILD"}
]

// As john.doe where nobody is signed in, which is so in a data load
function asDemo(action) {
    if (ec.user.userId && !access.serverAdmin()) denied("PERMISSION_DENIED", "Who runs this server loads its demo data")
    const signsIn = !ec.user.userId
    if (signsIn) ec.user.internalLoginUser("john.doe")
    const were = ec.artifactExecution.disableAuthz()
    try {
        return action()
    } finally {
        if (!were) ec.artifactExecution.enableAuthz()
        if (signsIn) ec.user.logoutUser()
    }
}
const apart = (what, action) => ec.transaction.runRequireNew(null, "Error loading " + what, action)

// ===== the household and its people =====
function makeHousehold() {
    const make = (entity, values) => uncheckedCall("create#mantle.party." + entity, values)
    if (!one(PROFILE, {organizationPartyId: HOME})) {
        make("Party", {partyId: HOME, partyTypeEnumId: "PtyOrganization", ownerPartyId: HOME})
        make("Organization", {partyId: HOME, organizationName: "Doe Family"})
        for (const roleTypeId of ["OrgInternal", "OrgHousehold"]) make("PartyRole", {partyId: HOME, roleTypeId})
        make("HouseholdProfile", {organizationPartyId: HOME})
        settings.writeSettings(HOME, {timeZone: ZONE, unitSystemEnumId: "HusUsCustomary"})
        // before its first person is in it, as their Home & Auto makes the home with it
        settings.writeAddress(HOME, {
            address1: "418 Cedar Lane",
            city: "Springfield",
            stateProvinceGeoId: "USA_IL",
            postalCode: "62704",
            countryGeoId: "USA"
        })
    }
    for (const {partyId, firstName, memberKindEnumId, householdBundleId} of PEOPLE) {
        if (firstName && !one("mantle.party.Party", {partyId})) {
            make("Party", {partyId, partyTypeEnumId: "PtyPerson", ownerPartyId: HOME})
            make("Person", {partyId, firstName, lastName: "Doe"})
        }
        if (!rows("mantle.party.HouseholdMember", {organizationPartyId: HOME, partyId}).length)
            household.join({organizationPartyId: HOME, partyId, memberKindEnumId, householdBundleId})
    }
}

// ===== its tasks and events =====
// Written as values and by the system (load), as a load again puts back a status that no change of status gives a person
function store(entity, values) {
    const value = ec.entity.makeValue(entity)
    for (const [field, fieldValue] of Object.entries(values)) value.set(field, fieldValue)
    value.createOrUpdate()
}
const NONE = {
    estimatedStartDate: null,
    estimatedCompletionDate: null,
    allDayStart: null,
    allDayEnd: null,
    actualCompletionDate: null
}
function storeWork(workEffortId, values) {
    store(WORK, {
        workEffortId,
        statusId: "WeInPlanning",
        resolutionEnumId: "WerUnresolved",
        priority: 5,
        timeUomId: "TF_hr",
        ...NONE,
        ...values
    })
}
function storeTask({id, name, due, partyId}) {
    storeWork(id, {
        workEffortTypeEnumId: "WetTask",
        purposeEnumId: "WepTask",
        workEffortName: name,
        ownerPartyId: HOME,
        organizationPartyId: HOME,
        estimatedCompletionDate: due
    })
    if (partyId && !rows(WORK + "Party", {workEffortId: id, partyId}).length)
        uncheckedCall("create#" + WORK + "Party", {
            workEffortId: id,
            partyId,
            roleTypeId: "Assignee",
            fromDate: ec.user.nowTimestamp,
            statusId: "WeptAssigned"
        })
}
// John's, in the household's calendar, where everybody there sees it
function storeEvent({id, name, calendarId, ...times}) {
    storeWork(id, {workEffortTypeEnumId: "WetEvent", workEffortName: name, ownerPartyId: JOHN, ...times})
    if (!one("mantle.work.calendar.CalendarWorkEffort", {calendarId, workEffortId: id}))
        uncheckedCall("create#mantle.work.calendar.CalendarWorkEffort", {
            calendarId,
            workEffortId: id,
            addedDate: ec.user.nowTimestamp
        })
}
// each by itself: one that fails is named, and the others stay
function each(items, action) {
    for (const item of items)
        try {
            apart(item.id, () => {
                action(item)
                if (ec.message.hasError()) throw lib.errorsError()
            })
        } catch (error) {
            ec.message.clearErrors()
            ec.logger.error("Demo household: " + item.id + " was not stored: " + (error?.message || error))
        }
}
function storeWorkOfDay(calendarId) {
    const today = zones.dayIn(ec.user.nowTimestamp, ZONE)
    const day = days => new Date(Date.parse(today + "T00:00:00Z") + 86400000 * days).toISOString().slice(0, 10)
    const at = (days, time) => ec.l10n.parseTimestamp(day(days) + " " + time + ":00", "yyyy-MM-dd HH:mm:ss", null, ZONE)
    // the Saturday after today
    const saturday = 6 - new Date(today + "T00:00:00Z").getUTCDay() || 7
    const tasks = [
        {id: "HOME_DEMO_RECYCLING", name: "Take out the recycling", due: at(0, "20:00")},
        {id: "HOME_DEMO_DENTIST", name: "Book the dentist for Sam", due: at(1, "17:00"), partyId: JOHN},
        {id: "HOME_DEMO_LIBRARY", name: "Return the library books", due: at(2, "17:00"), partyId: SAM},
        {id: "HOME_DEMO_TAP", name: "Fix the kitchen tap", due: at(-1, "17:00"), partyId: JANE}
    ]
    const timed = (days, from, thru) => ({estimatedStartDate: at(days, from), estimatedCompletionDate: at(days, thru)})
    const events = [
        {id: "HOME_DEMO_DINNER", name: "Family dinner", ...timed(0, "18:00", "19:30")},
        {id: "HOME_DEMO_SOCCER", name: "Sam's soccer practice", ...timed(1, "16:00", "17:00")},
        {id: "HOME_DEMO_LAKE", name: "Weekend at the lake", allDayStart: day(saturday), allDayEnd: day(saturday + 1)}
    ]
    each(tasks, storeTask)
    if (calendarId) each(events, event => storeEvent({...event, calendarId}))
    else ec.logger.error("Demo household: it has no calendar, so its events were not stored")
}

// ===== its home =====
// The home is there from Home & Auto's set-up. Its rooms are made once: where somebody has changed them they stay as they are
function storePlaces() {
    const PLACES = "mantle.facility.PlaceServices."
    const [home, ...others] = rows("mantle.facility.Facility", {ownerPartyId: HOME})
    if (!home || others.length) return
    const {facilityId} = home
    const room = (placeName, kindEnumId = "FcTpRoom") => ({placeName, kindEnumId})
    const placeList = [
        ...["Kitchen", "Bathroom", "Living room", "Bedroom", "Sam's room"].map(name => room(name)),
        room("Garage", "FcTpGarage"),
        room("Yard", "FcTpYard")
    ]
    access.inHousehold(HOME, () => {
        uncheckedCall(PLACES + "add#Places", {parentFacilityId: facilityId, placeList})
        const {place} = uncheckedCall(PLACES + "get#Place", {facilityId})
        uncheckedCall(PLACES + "store#Place", {
            facilityId,
            expectedRevision: place.revision,
            shutOffNotes:
                "Water: the red tap under the kitchen sink.\nPower: the grey box in the garage, the big switch at the top.\nGas: the yellow lever beside the meter, outside by the back door."
        })
    })
}
const placeIdOf = facilityName => rows("mantle.facility.Facility", {ownerPartyId: HOME, facilityName})[0]?.facilityId || null

// ===== its belongings =====
// Made once, with their boxes, all or none: a household that has any keeps what it has. No photos: whoever tries the app takes their own
const BELONGINGS = "mantle.product.BelongingServices."
const ASSET = "mantle.product.asset.Asset"
const thingIdOf = assetName => rows(ASSET, {ownerPartyId: HOME, assetName})[0]?.assetId || null
function storeBelongings() {
    if (rows(ASSET, {ownerPartyId: HOME}).length) return
    const today = zones.dayIn(ec.user.nowTimestamp, ZONE)
    const day = days => new Date(Date.parse(today + "T00:00:00Z") + 86400000 * days).toISOString().slice(0, 10)
    const inPlace = name => ({facilityId: placeIdOf(name)})
    access.inHousehold(HOME, () => {
        const make = (noun, values) => uncheckedCall(BELONGINGS + "store#" + noun, {organizationPartyId: HOME, ...values})
        const thing = (assetName, kind, where, more = {}) =>
            make("Belonging", {assetName, classEnumId: kind && "AsCls" + kind, ...where, ...more}).assetId
        const box = (boxName, name) => ({containerId: make("Box", {boxName, ...inPlace(name)}).containerId})
        const winter = box("Winter clothes", "Garage")
        const camping = box("Camping", "Garage")
        const price = acquireCost => ({acquireCost, acquireCostUomId: "USD"})
        const bought = (offset, acquiredFromName) => ({acquiredDate: day(offset), acquiredFromName})
        thing("Oven", "Appliance", inPlace("Kitchen"), {
            ...{manufacturerName: "Hearthside", modelName: "HS 60", serialNumber: "HS60-118204", ...price("749.00")},
            ...bought(-700, "Springfield Appliances"),
            // it ends soon, so that the start page of Home & Auto has one
            warrantyThruDate: day(30)
        })
        thing("Fridge", "Appliance", inPlace("Kitchen"), {
            ...{manufacturerName: "Northcold", modelName: "NC 320", warrantyThruDate: day(900), ...price("899.00")},
            ...bought(-195, "Springfield Appliances")
        })
        thing("Dining chairs", "Furniture", inPlace("Living room"), {itemCount: 6})
        thing("Television", "Electronics", inPlace("Living room"), {manufacturerName: "Clearview", serialNumber: "CV-77120"})
        thing("Guitar", "Instrument", inPlace("Bedroom"), {whosePartyId: JANE, comments: "The spare strings are in its case."})
        thing("Sam's bicycle", "Bicycle", inPlace("Garage"), {
            whosePartyId: SAM,
            manufacturerName: "Trailby",
            ...bought(-240, "Cedar Cycles")
        })
        const mower = thing("Lawn mower", "Tool", inPlace("Garage"), {
            ...{manufacturerName: "Greenfield", modelName: "GF 40", comments: "Put it away dry."},
            ...bought(-400, "Cedar Hardware")
        })
        thing("Battery of the mower", null, inPlace("Garage"), {parentAssetId: mower})
        thing("Ladder", "Tool", inPlace("Garage"))
        thing("Ski jackets", "Clothing", winter, {itemCount: 3})
        thing("Snow boots", "Clothing", winter)
        thing("Tent", "Sports", camping, {comments: "For four. One pole is mended with tape."})
        const crib = thing("Crib", "Furniture", inPlace("Bedroom"), {whosePartyId: SAM})
        uncheckedCall(BELONGINGS + "retire#Belonging", {
            ...{organizationPartyId: HOME, assetId: crib, endReasonEnumId: "AerGivenAway"},
            ...{endedDate: day(-20), endedToName: "The neighbors"}
        })
    })
}

// The family's car, which John drives, with what its odometer read, its fuel and two papers, one of which ends within a month. Once, while it is not
// there; the bicycle is with the belongings
const CAR = "Family car"
function storeCar() {
    if (rows(ASSET, {ownerPartyId: HOME, assetName: CAR}).length) return
    const today = zones.dayIn(ec.user.nowTimestamp, ZONE)
    const day = days => lib.addDays(today, days)
    access.inHousehold(HOME, () => {
        const ask = (name, values) => uncheckedCall(BELONGINGS + name, {organizationPartyId: HOME, ...values})
        const {assetId} = ask("store#Belonging", {
            ...{assetName: CAR, classEnumId: "AsClsPassengerVeh", facilityId: placeIdOf("Garage"), operatorPartyId: JOHN},
            ...{
                manufacturerName: "Halden",
                modelName: "Tourer",
                modelYear: "2021",
                licensePlate: "DEMO 418",
                vin: "DEMO0000000000418"
            },
            ...{acquiredDate: day(-900), acquiredFromName: "Springfield Motors", meterUomId: "LEN_mi"}
        })
        ask("record#AssetReading", {assetId, meterValue: 41180, readingDay: day(-75)})
        for (const [days, quantity, meterValue, isFull] of [
            [-60, "11.2", 41480, "Y"],
            [-41, "10.8", 41790, "Y"],
            [-30, "5", null, "N"],
            [-20, "6.1", 42110, "Y"],
            [-6, "11", 42420, "Y"]
        ])
            ask("store#AssetEnergyEntry", {
                ...{assetId, entryDay: day(days), energyTypeEnumId: "AenGasoline", quantity, quantityUomId: "VLIQ_galUS", isFull},
                ...(meterValue ? {meterValue} : {})
            })
        ask("record#AssetReading", {assetId, meterValue: 42505, readingDay: day(-1)})
        const paper = (kind, registrationNumber, from, thru) =>
            ask("store#AssetPaper", {
                ...{assetId, registrationTypeEnumId: "Art" + kind, registrationNumber},
                ...{fromDay: day(from), thruDay: day(thru)}
            })
        paper("Registration", "IL-DEMO-418", -343, 22)
        paper("Insurance", "HC-2044-118", -160, 205)
    })
}

// ===== its chores =====
// Made by the chores' own service, as john.doe in the household, so that each has its first time; one that is there by its name stays as it is
function storeChores() {
    const today = zones.dayIn(ec.user.nowTimestamp, ZONE)
    const on = (rrule, more = {}) => ({scheduleEnumId: "ChsDays", rrule, firstDueDate: today, ...more})
    const after = (intervalQuantity, intervalUomId) => ({
        scheduleEnumId: "ChsAfterDone",
        intervalQuantity,
        intervalUomId,
        firstDueDate: today
    })
    const of = (...partyIdList) => ({
        assignmentEnumId: partyIdList.length > 1 ? "ChaTurns" : partyIdList.length ? "ChaOne" : "ChaAnyone",
        partyIdList
    })
    const chores = [
        {
            choreName: "Clean the bathroom",
            ...of(JOHN, JANE),
            ...on("FREQ=WEEKLY;BYDAY=SA"),
            instructions: "Sink, toilet and shower, and the floor last.",
            facilityId: placeIdOf("Bathroom")
        },
        {choreName: "Feed the cat", ...of(SAM), ...on("FREQ=DAILY")},
        {choreName: "Put the bins out", ...of(), ...on("FREQ=WEEKLY;BYDAY=TU", {passedEnumId: "ChpMovesOn"})},
        {
            choreName: "Clean the oven",
            ...of(SAM),
            ...after(3, "TF_mon"),
            helpNote: "An adult helps with the oven.",
            assetId: thingIdOf("Oven")
        },
        {choreName: "Water the plants", ...of(JOHN), ...after(5, "TF_day")},
        {
            choreName: "Clean the gutters",
            ...of(JANE),
            ...on("FREQ=YEARLY"),
            lookRequired: true,
            lookReason: "The ladder: have somebody check that it is steady."
        },
        {choreName: "Sort the toys", ...of(), scheduleEnumId: "ChsWhenever"}
    ].map(chore => ({id: "the chore " + chore.choreName, chore}))
    each(chores, ({chore}) => {
        const {choreName} = chore
        if (rows("mantle.work.chore.Chore", {organizationPartyId: HOME, choreName}).length) return
        access.inHousehold(HOME, () =>
            uncheckedCall("mantle.work.ChoreServices.store#Chore", {organizationPartyId: HOME, ...chore})
        )
    })
}

// ===== its repairs =====
// By the presses of the pages, as john.doe in the household, so that each has its history: one that nobody has taken, one that waits for a part and one that is done. Once, while there is none
const REPAIRS = "ironstone.home.RepairServices."
function storeRepairs() {
    if (rows("mantle.request.Request", {organizationPartyId: HOME, requestTypeEnumId: "RqtMaintenance"}).length) return
    const press = (name, values) => uncheckedCall(REPAIRS + name, {organizationPartyId: HOME, ...values})
    const report = (summary, values) => press("report#Problem", {summary, ...values})
    // each press by the revision that the one before it left
    const after = ({requestId, revision}, name, values = {}) => press(name, {requestId, expectedRevision: revision, ...values})
    access.inHousehold(HOME, () => {
        report("The tap drips", {facilityId: placeIdOf("Kitchen"), details: "It is worse when the water is hot."})
        const tire = after(report("The back tire is flat", {assetId: thingIdOf("Sam's bicycle")}), "take#Repair")
        after(after(tire, "start#Repair"), "wait#ForSomething", {holdReasonEnumId: "MhrParts", note: "A new tube, 24 inches."})
        const mower = after(report("It does not start", {assetId: thingIdOf("Lawn mower")}), "take#Repair")
        after(after(mower, "start#Repair"), "finish#Repair", {outcomeEnumId: "MoutRepaired", note: "It has a new spark plug."})
    })
}

function load() {
    if (one("moqui.security.UserAccount", {userId: JOHN})?.partyId !== JOHN) {
        ec.logger.warn("The demo household needs john.doe with the party EX_JOHN_DOE (mr-mantle's demo data); nothing loaded")
        return {}
    }
    return asDemo(() => {
        apart("the demo household", () => {
            makeHousehold()
            if (ec.message.hasError()) throw lib.errorsError()
        })
        // in transactions of its own, which need the household committed
        uncheckedCall("mantle.party.HouseholdServices.start#SharedThings", {organizationPartyId: HOME, userId: JOHN})
        const {calendarId} = one(PROFILE, {organizationPartyId: HOME})
        ec.artifactExecution.runAsSystem(() => storeWorkOfDay(calendarId))
        each([{id: "its rooms"}], storePlaces)
        each([{id: "its belongings"}], storeBelongings)
        each([{id: "its car"}], storeCar)
        storeChores()
        each([{id: "its repairs"}], storeRepairs)
        return {organizationPartyId: HOME}
    })
}

;({load})
