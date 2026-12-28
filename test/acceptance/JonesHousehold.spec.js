// The Jones household for the walks of test/acceptance/client: Bob organizes it, Carol is a member, Dan a guest. The people sign in with
// HomeSpecLib's password. A walk adds whom it is about.
// Run with a walk: ./moq accept mr-home --spec ChildAccountWalk
const {id, change, system, organization, person, joins, rows} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HHW", call, login, signedInAgo})
spec({
    setupSpec() {
        system(() => {
            organization("JONES", true)
            change("mantle.party.Organization", {partyId: id("JONES"), organizationName: "Jones Household"})
            for (const [name, firstName] of [["BOB", "Bob"], ["CAROL", "Carol"], ["DAN", "Dan"]]) {
                person(name, true)
                change("mantle.party.Person", {partyId: id(name), firstName})
                change("moqui.security.UserAccount", {userId: id(name), userFullName: firstName + " Jones"})
            }
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("DAN", "JONES", "Guest", "GUEST")
        })
    }
})
feature("the household is there, with who organizes it", {
    expect() {
        rows("mantle.party.HouseholdMember", {organizationPartyId: id("JONES")}).length == 3
    }
})
