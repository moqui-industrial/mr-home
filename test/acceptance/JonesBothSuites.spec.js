// The Jones household as it is after its set-up, and Bob Jones Consulting beside it, for the walks of test/acceptance/client: Bob
// organizes the household, works at Bob Jones Consulting with Fay, and lives in his mother's household too; Carol has HOME alone,
// and Sam is a child. All sign in with HomeSpecLib's password.
// Run with a walk: ./moq accept mr-home --spec HomeOnlyWalk
const {id, make, change, system, organization, person, joins, rows, doing} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HHS", call, login, signedInAgo})
const PEOPLE = {BOB: "Bob", CAROL: "Carol", SAM: "Sam", FAY: "Fay"}
const HOMES = {JONES: "Jones Household", ELDER: "Household of Bob's mother"}
spec({
    setupSpec() {
        system(() => {
            for (const [name, organizationName] of Object.entries(HOMES)) {
                organization(name, true)
                change("mantle.party.Organization", {partyId: id(name), organizationName})
            }
            organization("WORK", false)
            change("mantle.party.Organization", {partyId: id("WORK"), organizationName: "Bob Jones Consulting"})
            for (const [name, firstName] of Object.entries(PEOPLE)) {
                person(name, true)
                change("mantle.party.Person", {partyId: id(name), firstName})
                change("moqui.security.UserAccount", {
                    userId: id(name),
                    userFullName: firstName + " Jones",
                    emailAddress: firstName.toLowerCase() + ".jones@example.com"
                })
            }
            // the record of who came by an invitation is the household's
            for (const name of ["CAROL", "SAM"]) change("mantle.party.Party", {partyId: id(name), ownerPartyId: id("JONES")})
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("BOB", "ELDER", "Member", "ORGANIZER")
            for (const name of ["BOB", "FAY"]) {
                make("mantle.party.PartyRelationship", {
                    relationshipTypeEnumId: "PrtEmployee",
                    fromPartyId: id(name),
                    toPartyId: id("WORK"),
                    toRoleTypeId: "OrgInternal",
                    fromDate: 0
                })
                make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id(name), fromDate: 0})
            }
            // work of the business for Bob today, as a project's is
            make("mantle.work.effort.WorkEffort", {
                workEffortId: id("OFFER"),
                workEffortName: "Prepare the offer",
                workEffortTypeEnumId: "WetTask",
                statusId: "WeInPlanning",
                ownerPartyId: id("WORK"),
                estimatedCompletionDate: new Date()
            })
            make("mantle.work.effort.WorkEffortParty", {
                workEffortId: id("OFFER"),
                partyId: id("BOB"),
                roleTypeId: "Assignee",
                fromDate: 0
            })
            // the day's mail of what one was told, which stays in memory (HomeMailTest.xml)
            change("moqui.basic.email.EmailTemplate", {
                emailTemplateId: "NOTIFICATION_DIGEST",
                fromAddress: "home@example.com",
                webHostName: "home.example.com"
            })
        })
        // the drive, calendar, contact book, room and pages of each, as its set-up makes them
        for (const home of Object.keys(HOMES))
            doing("BOB", () => call("mantle.party.HouseholdServices.make#SharedThings", {organizationPartyId: id(home)}))
    }
})
feature("each household has what its people share", {
    expect() {
        Object.keys(HOMES).every(home => {
            const [{driveId, calendarId, chatRoomId}] = rows("mantle.party.HouseholdProfile", {organizationPartyId: id(home)})
            return driveId && calendarId && chatRoomId
        }) == true
    }
})
