// The demo household of john.doe (data/HouseholdDemoData.xml, service/ironstone/home/Demo.js), as the demo data of the test's database made it.
// Run: ./moq test mr-home --spec HouseholdDemo
const [HOME, JOHN] = ["HOME_DEMO_DOE", "EX_JOHN_DOE"]
const rows = (entity, conditions) =>
    Array.from(ec.entity.find(entity).condition(conditions).useCache(false).disableAuthz().list())
const open = list => list.filter(row => row.thruDate == null)
const members = () => rows("mantle.party.HouseholdMember", {organizationPartyId: HOME})
const Household = () => ec.resource.script("component://mr-mantle/service/mantle/party/Household.js")
const load = () => ec.service.sync().name("ironstone.home.DemoServices.load#HouseholdDemo").call()
const WORK = "mantle.work.effort.WorkEffort"

feature("john.doe organizes a household that is set up, with a member and a child who have no account", {
    when() {
        const [profile] = rows("mantle.party.HouseholdProfile", {organizationPartyId: HOME})
        return {
            kinds: members().map(row => row.partyId + " " + row.householdBundleId).sort(),
            organizers: Array.from(Household().organizers(HOME)),
            groups: open(rows("moqui.security.UserGroupMember", {userId: JOHN, byHousehold: "Y"})).map(row => row.userGroupId),
            missing: ["driveId", "calendarId", "contactBookId", "chatRoomId", "wikiSpaceId", "setUpDate"].filter(name => !profile[name]),
            inRoom: rows("moqui.chat.ChatRoomMember", {chatRoomId: profile.chatRoomId}).map(row => row.userId),
            accounts: ["HOME_DEMO_JANE", "HOME_DEMO_SAM"].flatMap(partyId => rows("moqui.security.UserAccount", {partyId}))
        }
    },
    then({kinds, organizers, groups, missing, inRoom, accounts}) {
        kinds == ["EX_JOHN_DOE HOME_ORGANIZER", "HOME_DEMO_JANE HOME_MEMBER", "HOME_DEMO_SAM HOME_CHILD"]
        organizers == [JOHN]
        ["HOME_USERS", "HOME_COMMONS", "HOME_HOUSEHOLD"].filter(group => !groups.includes(group)) == []
        // he works here, so he is nobody from outside
        groups.includes("HOME_GUESTS") == false
        missing == []
        inRoom == [JOHN]
        accounts.length == 0
    }
})

feature("its home has an address, rooms and where the water is turned off, and a chore is for one of its rooms", {
    when() {
        const places = rows("mantle.facility.Facility", {ownerPartyId: HOME})
        const home = places.find(row => !row.parentFacilityId)
        const [link] = open(rows("mantle.facility.FacilityContactMech", {facilityId: home?.facilityId}))
        const [chore] = rows("mantle.work.chore.Chore", {organizationPartyId: HOME, choreName: "Clean the bathroom"})
        return {
            home: [home?.facilityName, home?.timeZone].join(),
            notes: home?.shutOffNotes || "",
            city: link && rows("mantle.party.contact.PostalAddress", {contactMechId: link.contactMechId})[0].city,
            rooms: places.filter(row => row.parentFacilityId === home?.facilityId).map(row => row.facilityName).sort().join(),
            of: places.find(row => row.facilityId === chore.facilityId)?.facilityName
        }
    },
    then({home, notes, city, rooms, of}) {
        home == "Home,America/Chicago"
        notes.startsWith("Water: ") == true
        city == "Springfield"
        rooms == "Bathroom,Bedroom,Garage,Kitchen,Living room,Sam's room,Yard"
        of == "Bathroom"
    }
})

feature("it has a dozen things, some in two boxes, one with a warranty that ends soon and one that was given away, and the oven has a chore", {
    when() {
        const things = rows("mantle.product.asset.Asset", {ownerPartyId: HOME})
        const gone = things.filter(row => row.endReasonEnumId)
        const [oven] = things.filter(row => row.assetName === "Oven")
        const places = rows("mantle.facility.Facility", {ownerPartyId: HOME})
        const boxes = places.flatMap(({facilityId}) => rows("mantle.product.asset.Container", {facilityId}))
        const days = (Date.parse(ec.l10n.format(oven.warrantyThruDate, "yyyy-MM-dd")) - Date.now()) / 86400000
        return {
            had: things.length - gone.length,
            gone: gone.map(row => [row.assetName, row.endReasonEnumId].join()).join("; "),
            boxes: boxes.map(box => [box.serialNumber, things.filter(row => row.containerId === box.containerId).length].join(": ")).sort().join("; "),
            noPlace: things.filter(row => !row.facilityId && !row.endReasonEnumId).map(row => row.assetName).join(),
            endsSoon: days > 20 && days < 60,
            forOven: rows("mantle.work.chore.Chore", {organizationPartyId: HOME, assetId: oven.assetId}).map(row => row.choreName).join()
        }
    },
    then({had, gone, boxes, noPlace, endsSoon, forOven}) {
        had == 13
        gone == "Crib,AerGivenAway"
        boxes == "1: 2; 2: 1"
        noPlace == ""
        endsSoon == true
        forOven == "Clean the oven"
    }
})

feature("its car, which John drives, has readings, fuel and two papers, one of which ends within a month", {
    when() {
        const [{assetId, classEnumId}] = rows("mantle.product.asset.Asset", {ownerPartyId: HOME, assetName: "Family car"})
        const of = entity => rows("mantle.product.maintenance." + entity, {assetId})
        const {calendarDateText} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
        const days = of("AssetRegistration").map(row => (Date.parse(calendarDateText(row.thruDay)) - Date.now()) / 86400000)
        return {
            classEnumId,
            counts: [of("AssetMeter").length, of("AssetEnergyEntry").length, days.length],
            soon: days.filter(each => each > 0 && each < 30).length,
            driver: rows("mantle.product.asset.AssetPartyAssignment", {assetId, roleTypeId: "Operator"}).map(row => row.partyId).join()
        }
    },
    then({classEnumId, counts, soon, driver}) {
        classEnumId == "AsClsPassengerVeh"
        counts == [6, 5, 2]
        soon == 1
        driver == JOHN
    }
})

feature("something is broken in it: one that nobody has taken, one that waits for a part and one that is done", {
    when() {
        const requests = rows("mantle.request.Request", {organizationPartyId: HOME, requestTypeEnumId: "RqtMaintenance"})
        const stateOf = requestId => {
            const [link] = rows("mantle.request.RequestWorkEffort", {requestId})
            return link ? rows(WORK, {workEffortId: link.workEffortId})[0].statusId : "nobody"
        }
        return {repairs: requests.map(({requestId, requestName}) => requestName + ": " + stateOf(requestId)).sort()}
    },
    then({repairs}) {
        repairs == ["It does not start: WeClosed", "The back tire is flat: WeOnHold", "The tap drips: nobody"]
    }
})

feature("loaded again, it is the same household, who left stays away, and its tasks are as they were", {
    when() {
        login("john.doe")
        const jane = members().find(row => row.partyId === "HOME_DEMO_JANE")
        const profile = () => JSON.stringify(rows("mantle.party.HouseholdProfile", {organizationPartyId: HOME})[0].getMap())
        const tasks = () => rows(WORK, {ownerPartyId: HOME}).map(row => row.workEffortId)
        // a chore counts once, however many times the job that goes on with chores has made of it
        const choreOf = workEffortId => rows("mantle.work.chore.ChoreOccurrence", {workEffortId})[0]?.choreId
        const counts = () => [
            members().length,
            new Set(tasks().map(workEffortId => choreOf(workEffortId) || workEffortId)).size,
            rows("mantle.work.chore.Chore", {organizationPartyId: HOME}).length,
            rows(WORK + "Party", {workEffortId: "HOME_DEMO_DENTIST"}).length,
            rows("mantle.work.calendar.CalendarWorkEffort", {workEffortId: "HOME_DEMO_DINNER"}).length,
            rows("mantle.facility.Facility", {ownerPartyId: HOME}).length,
            rows("mantle.product.asset.Asset", {ownerPartyId: HOME}).length
        ]
        const before = {profile: profile(), counts: counts(), tasks: tasks().sort()}
        const change = (entity, values) => ec.service.sync().name("update#" + entity).parameters(values).disableAuthz().call()
        change("mantle.party.HouseholdMember", {householdMemberId: jane.householdMemberId, thruDate: ec.user.nowTimestamp})
        change(WORK, {workEffortId: "HOME_DEMO_RECYCLING", statusId: "WeComplete"})
        const {organizationPartyId} = load()
        const left = members().filter(row => row.partyId === "HOME_DEMO_JANE" && row.thruDate == null).length
        change("mantle.party.HouseholdMember", {householdMemberId: jane.householdMemberId, thruDate: null})
        return {
            organizationPartyId,
            before,
            after: {profile: profile(), counts: counts(), tasks: tasks().sort()},
            left,
            statusId: rows(WORK, {workEffortId: "HOME_DEMO_RECYCLING"})[0].statusId
        }
    },
    then({organizationPartyId, before, after, left, statusId}) {
        organizationPartyId == HOME
        // its tasks with its repairs, its chores, its places and its belongings
        before.counts == [3, 13, 7, 1, 1, 8, 14]
        after.counts == before.counts
        after.tasks == before.tasks
        after.profile == before.profile
        left == 0
        statusId == "WeInPlanning"
    }
})
