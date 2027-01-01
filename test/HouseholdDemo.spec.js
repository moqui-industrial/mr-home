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

feature("loaded again, it is the same household, who left stays away, and its tasks are as they were", {
    when() {
        login("john.doe")
        const jane = members().find(row => row.partyId === "HOME_DEMO_JANE")
        const profile = () => JSON.stringify(rows("mantle.party.HouseholdProfile", {organizationPartyId: HOME})[0].getMap())
        const counts = () => [
            members().length,
            rows(WORK, {ownerPartyId: HOME}).length,
            rows("mantle.work.chore.Chore", {organizationPartyId: HOME}).length,
            rows(WORK + "Party", {workEffortId: "HOME_DEMO_DENTIST"}).length,
            rows("mantle.work.calendar.CalendarWorkEffort", {workEffortId: "HOME_DEMO_DINNER"}).length
        ]
        const before = {profile: profile(), counts: counts()}
        const change = (entity, values) => ec.service.sync().name("update#" + entity).parameters(values).disableAuthz().call()
        change("mantle.party.HouseholdMember", {householdMemberId: jane.householdMemberId, thruDate: ec.user.nowTimestamp})
        change(WORK, {workEffortId: "HOME_DEMO_RECYCLING", statusId: "WeComplete"})
        const {organizationPartyId} = load()
        const left = members().filter(row => row.partyId === "HOME_DEMO_JANE" && row.thruDate == null).length
        change("mantle.party.HouseholdMember", {householdMemberId: jane.householdMemberId, thruDate: null})
        return {
            organizationPartyId,
            before,
            after: {profile: profile(), counts: counts()},
            left,
            statusId: rows(WORK, {workEffortId: "HOME_DEMO_RECYCLING"})[0].statusId
        }
    },
    then({organizationPartyId, before, after, left, statusId}) {
        organizationPartyId == HOME
        // its tasks, and the first time of each of its chores
        before.counts == [3, 11, 7, 1, 1]
        after.counts == before.counts
        after.profile == before.profile
        left == 0
        statusId == "WeInPlanning"
    }
})
