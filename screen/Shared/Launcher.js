// The apps a person may open, as the App List shows them (screen-extend/webroot/screen/webroot/apps/AppList.xml): HOME's in a group of
// their own, and BOSS's then called Business. CC0 plus patent grant.

const HOME = "mr-home"
const BOSS = "mr-boss"
// HOME's Commons is registered as "Commons (Home)", for a list that has BOSS's Commons too
const SUFFIX = / \(Home\)$/

const SET_UP = "component://mr-home/screen/Household/SetUp.xml"

// items: the entries of the menu under /apps, changed in place; suites: the App List's appSuites; setUpUrl: the page where who runs the server
// makes a household, offered to one who has no app of HOME
function arrange(items, suites, setUpUrl) {
    const mine = items.filter(item => item.component === HOME)
    const title = item => String(ec.resource.expand(item.title, "") || item.name)
    const others = new Set(items.filter(item => item.component !== HOME).map(title))
    for (const item of mine) {
        const bare = title(item).replace(SUFFIX, "")
        if (!others.has(bare)) item.title = bare
    }
    if (!mine.length) {
        // by a grant of their own: the App List's reaches every screen
        if (!ec.artifactExecution.isPermittedOwn(SET_UP, "AT_XML_SCREEN", "view")) return
        items.push({
            name: "HouseholdSetUp",
            title: ec.l10n.localize("Set up a household"),
            component: HOME,
            url: setUpUrl,
            image: "sym_o_add_home",
            imageType: "icon"
        })
    }
    suites.push({name: "IronStoneHome", title: ec.l10n.localize("Home"), component: HOME, order: 5})
    const business = suites.find(suite => suite.component === BOSS)
    if (business) business.title = "Business"
}

;({arrange})
