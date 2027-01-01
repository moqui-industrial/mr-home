// The apps a person may open, as the App List shows them (screen-extend/webroot/screen/webroot/apps/AppList.xml): HOME's in a group of
// their own, and BOSS's then called Business. CC0 plus patent grant.

const HOME = "mr-home"
const BOSS = "mr-boss"
const TOOLS = "tools"
const SET_UP = "component://mr-home/screen/Household/SetUp.xml"
// Home Lab alone is what somebody has who looks after the server and is of no household
const isOfHousehold = items => items.some(item => item.component === HOME && item.name !== "HomeLab")

// Maps in HOME's group for who is of a household and has Maps, opened with HOME's map profile (data/HomeSetupData07MapProfile.xml); mapsUrl:
// its map. Beside it stays the framework's own, as the business's, for who has an app of a business too
function addMaps(items, mapsUrl) {
    const at = items.findIndex(item => item.name === "maps" && item.component === TOOLS)
    if (at < 0 || !isOfHousehold(items)) return
    const ours = {...items[at], name: "HomeMaps", component: HOME, url: mapsUrl + "?profileId=HOME&routeApp=home"}
    if (items.some(item => item.component === BOSS)) items.push(ours)
    else items[at] = ours
}

// items: the entries of the menu under /apps, changed in place; suites: the App List's appSuites; setUpUrl: the page where who runs the server
// makes a household, offered to one who is of none; mapsUrl: the framework's map
function arrange(items, suites, setUpUrl, mapsUrl) {
    addMaps(items, mapsUrl)
    const mine = items.filter(item => item.component === HOME)
    const title = item => String(ec.resource.expand(item.title, "") || item.name)
    // HOME's Commons beside BOSS's says whose it is; its own pages have its bare name
    const others = new Set(items.filter(item => item.component !== HOME).map(title))
    for (const item of mine) if (others.has(title(item))) item.title = ec.resource.expand("${title} (Home)", "", {title: title(item)})
    // by a grant of their own: the App List's reaches every screen
    const setsUp = !isOfHousehold(items) && ec.artifactExecution.isPermittedOwn(SET_UP, "AT_XML_SCREEN", "view")
    if (!mine.length && !setsUp) return
    if (setsUp)
        items.push({
            name: "HouseholdSetUp",
            title: ec.l10n.localize("Set up a household"),
            component: HOME,
            url: setUpUrl,
            image: "sym_o_add_home",
            imageType: "icon"
        })
    suites.push({name: "IronStoneHome", title: ec.l10n.localize("Home"), component: HOME, order: 5})
    const business = suites.find(suite => suite.component === BOSS)
    if (business) business.title = "Business"
}

;({arrange})
