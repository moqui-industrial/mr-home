// The settings of a household (screen/Household/Settings.xml).
// Run: ./moq test mr-home --spec HouseholdSettings
const {id, change, rows, system, organization, person, joins, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HST", call, login, signedInAgo})
const PROFILE = "mantle.party.HouseholdProfile"

spec({
    setupSpec() {
        system(() => {
            organization("JONES", true)
            person("BOB", true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            change(PROFILE, {organizationPartyId: id("JONES"), pictureLocation: "dbresource://hst/picture.png"})
        })
    }
})

feature("the picture's address changes with the picture, so the page shows a new one at once", {
    when() {
        login(id("BOB"), PASSWORD)
        try {
            const {output, errorMessages} = ec.screen
                .makeTest()
                .rootScreen("component://webroot/screen/webroot.xml")
                .renderMode("qvt")
                .render("apps/Household/Settings", {householdPartyId: id("JONES"), lastStandalone: "true"})
            return {address: (/<img src="([^"]*)"/.exec(String(output)) || [])[1] || "", errors: Array.from(errorMessages).join()}
        } finally {
            ec.message.clearAll()
            login("john.doe")
        }
    },
    then({address, errors}) {
        errors == ""
        address.includes("/Household/Settings/picture?") == true
        address.includes("v=" + Number(rows(PROFILE, {organizationPartyId: id("JONES")})[0].lastUpdatedStamp)) == true
    }
})
