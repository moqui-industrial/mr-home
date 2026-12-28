// The household of a page in the browser (screen/Shared/HouseholdRoot.js): Carol last chose a household where the app is off for her,
// is asked which to open, and is then in the other's page, on her own App List. The people are HouseholdContext.spec.js's.
// Run: moqui test-client mr-home --serve --spec HouseholdPage
let page

spec({
    setupSpec() {
        needsFixtures("Carol Jones in two households")
        page = browser.newPage({user: "HHC_CAROL", password: "Lantern-quartz-41!", reducedMotion: "reduce", timeout: 30})
        // the shell asks for the photo and the calls of apps she has none of
        page.allowProblems(/userPhoto|activeCalls/)
        page.goto("/qapps/Household")
    },
    cleanupSpec() {
        page.close()
    }
})

feature("the app asks which household to open where it is off in the one last chosen, and opens the one chosen", {
    when() {
        const shows = text => page.waitFor(text => document.body.innerText.includes(text), {arg: text})
        const said = shows("Household is not turned on for you in SMITH HHC")
        const asked = page.evaluate(() => location.pathname)
        page.evaluate(() => {
            const all = Array.from(document.querySelectorAll("button, a"))
            all.find(each => each.innerText.includes("JONES HHC")).click()
            return true
        })
        return {said, asked, people: shows("BOB Jones"), address: page.evaluate(() => location.pathname + location.search)}
    },
    then({said, asked, people, address}) {
        said == true
        asked == "/qapps/Household/HouseholdChoice"
        people == true
        address == "/qapps/Household?householdPartyId=HHC_JONES"
        // one of HOME's apps she may open, by her groups alone
        page.evaluate(() => moqui.webrootVue.shellApps.filter(app => app.name === "Household").length) == 1
    }
})
