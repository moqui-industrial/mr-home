// The household a page of HOME is of (plan/design-core-apps.md §3.4; ContextServices.xml). A request only chooses among the households
// the signed-in person is in now: one that is not theirs gives none and the page asks, and never another in its place. The
// request is then in that household's mode, or in HOME with none, for the rest of it (Mantle's Access.js enterHousehold). What
// is answered here shows and hides; every service checks for itself. CC0 plus patent grant.
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const {text} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const {find, one, active, denied} = lib
// the person's own preference: the household they last chose
const LAST = "home.household"
const EXPERIENCES = {HmkMember: "standard", HmkChild: "child", HmkGuest: "guest"}

const current = (entity, conditions) => Array.from(find(entity, conditions).useCache(false).list()).filter(row => active(row))
const appsOf = ({householdMemberId}) => current("mantle.party.HouseholdMemberApp", {householdMemberId}).map(row => row.appKey)
const mine = () => households.membershipsOf(ec.user.userAccount?.partyId)

// The one of the person's places in households that a page is of: the household asked for, else the one they last chose, else their only one, else
// null. One asked for that is not theirs gives null.
function placeFor(asked, found = mine()) {
    const choose = id => found.find(row => row.organizationPartyId === id)
    return (asked ? choose(asked) : choose(text(ec.user.getPreference(LAST))) || (found.length === 1 ? found[0] : null)) || null
}

// get#HouseholdContext. notice says why a page has no more to show than a choice or a plain line: "none" (in no household), "choose"
// (in several, none chosen), "unavailable" (the one asked for is not theirs), "appOff" (appKey is off for them there); null when
// the page goes on.
function getContext({householdPartyId, appKey}) {
    const asked = text(householdPartyId)
    const found = mine()
    let member = placeFor(asked, found)
    // read again as it is entered, past the cache: who left meanwhile is in none
    if (!member || !access.enterHousehold(member.organizationPartyId)) {
        member = null
        access.enterHousehold(null)
    }
    const list = found
        .map(row => ({
            householdPartyId: row.organizationPartyId,
            name: lib.partyName(row.organizationPartyId),
            experience: EXPERIENCES[row.memberKindEnumId],
            appOn: !appKey || appsOf(row).includes(appKey)
        }))
        .sort((a, b) => a.name.localeCompare(b.name))
    const id = member?.organizationPartyId || null
    const profile = id ? one("mantle.party.HouseholdProfile", {organizationPartyId: id}) : null
    const apps = member ? appsOf(member).sort() : []
    const appOn = !!member && (!appKey || apps.includes(appKey))
    const account = ec.user.userAccount
    return {
        householdPartyId: id,
        householdName: list.find(row => row.householdPartyId === id)?.name || null,
        hasPicture: !!profile?.pictureLocation,
        households: list,
        householdMemberId: member?.householdMemberId || null,
        experience: member ? EXPERIENCES[member.memberKindEnumId] : null,
        capabilities: id
            ? current("mantle.party.OrganizationPermission", {organizationPartyId: id, userId: ec.user.userId})
                  .map(row => row.userPermissionId)
                  .filter(permission => !ec.user.isPermissionWithheld(permission))
                  .sort()
            : [],
        apps,
        appOn,
        notice: !list.length ? "none" : member ? (appOn ? null : "appOff") : asked ? "unavailable" : "choose",
        timeZone: account?.timeZone || profile?.timeZone || ec.user.defaultTimeZone,
        locale: account?.locale || profile?.locale || ec.user.defaultLocale,
        unitSystemEnumId: profile?.unitSystemEnumId || "HusMetric",
        currencyUomId: ec.user.currencyUomId || null
    }
}
// enter#Provider: the household the page has already settled goes before the one its request names, as a page that settled on none
// keeps the one it was asked for. The app that everybody has answers with none too, in HOME with no household, and whatever is listed as on: it says whom
// one may reach (Comms.js), and an app that does not answer refuses everyone
function enterForProvider({appName, householdPartyId}) {
    const {notice} = getContext({householdPartyId: access.household() || householdPartyId, appKey: appName})
    const {appOf} = ec.resource.script("component://mr-home/service/ironstone/home/Apps.js")
    return !notice || (!!appOf(appName)?.everyone && notice !== "unavailable")
}
// An account that nobody has set a time zone on takes that of the household in use, once, and keeps it as its own: days, reminders and the
// calendar are then the home's and not the server's. The person changes it on the page about them.
function takeTimeZone() {
    if (ec.user.userAccount?.timeZone) return
    const {timeZone} = one("mantle.party.HouseholdProfile", {organizationPartyId: access.household()}) || {}
    if (timeZone) ec.user.setTimeZone(timeZone)
}
// set#Household: what the person chooses to open from now on where a page names none
function setHousehold({householdPartyId}) {
    const id = text(householdPartyId)
    if (!mine().some(row => row.organizationPartyId === id)) denied("RECORD_UNAVAILABLE", "That is not available")
    ec.user.setPreference(LAST, id)
}

;({getContext, appsOf, placeFor, enterForProvider, takeTimeZone, setHousehold})
