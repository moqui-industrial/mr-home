// What every root of HOME does before its screens (plan/design-core-apps.md §3.4): the household of the page, HOME's mode for the
// request, and a plain page where there is nothing to open. A root is these few lines, with appRoot the root's own route:
//
//     <parameter name="householdPartyId" required-on-write="households.length &gt; 0"/>
//     <always-actions>
//         <set field="appRoot" value="Household"/>
//         <script>ec.resource.script('component://mr-home/screen/Shared/HouseholdRoot.js').settle(appRoot)</script>
//     </always-actions>
//     <subscreens ...>
//         <subscreens-item name="HouseholdChoice" location="component://mr-home/screen/Shared/HouseholdChoice.xml" menu-include="false"/>
//
// householdPartyId is a page parameter of the framework (docs/ui/Qvt-Client.md of mr-moqui): links, forms and requests of the page have
// it, and a write that names none, or one that is not the user's any more, is refused. A form that chooses another household
// names its field otherwise (toHouseholdPartyId). CC0 plus patent grant.

const Apps = () => ec.resource.script("component://mr-home/service/ironstone/home/Apps.js")
const offText = (appKey, householdName) =>
    ec.resource.expand("${appTitle} is not turned on for you in ${householdName}. An organizer can turn it on.", "", {
        appTitle: Apps().titleOf(appKey),
        householdName
    })

// What a page reads by a name of its own; the rest of the answer is in the map householdContext. A name put beside the page's parameters takes the place
// of what a form or link sent by that name (timeZone of an account's form, the householdMemberId of whom a page is about).
const NAMES = ["householdPartyId", "householdName", "households", "experience", "capabilities", "notice"]

// settle(appKey, {withoutHousehold, withNone, withOff}): the answer of get#HouseholdContext in the context, beside the app's mountPolicy (MountPolicy.js). A screen of the root is sent to its
// HouseholdChoice where get#HouseholdContext has a notice, but for the screens directly under it that withoutHousehold names,
// which need no household and work for a person in none. With withNone every screen of the root works for a person in none, and with
// withOff where the app is off for them in the household in use. A transition of any other is refused where the app is off here, in the words
// the page has: the person may hold the root's group by another household. An account with no time zone takes the household's (HouseholdContext.js).
function settle(appKey, {withoutHousehold = [], withNone = false, withOff = false} = {}) {
    const found = ec.service
        .sync()
        .name("ironstone.home.ContextServices.get#HouseholdContext")
        .parameters({householdPartyId: ec.context.get("householdPartyId"), appKey})
        .call()
    // each name, a null one too: the page's own value may not stay where the household is not theirs
    ec.context.putAll(Object.fromEntries(NAMES.map(name => [name, found[name] ?? null])))
    ec.context.put("householdContext", found)
    // what the root's mounted screens leave out, and HOME's words for them; also where the household is not theirs
    const {policyFor} = ec.resource.script("component://mr-home/screen/Shared/MountPolicy.js")
    ec.context.put("mountPolicy", policyFor(appKey, found.capabilities))
    if (found.householdPartyId)
        ec.resource.script("component://mr-home/service/ironstone/home/HouseholdContext.js").takeTimeZone()
    if (!found.notice || (withNone && found.notice === "none") || (withOff && found.notice === "appOff")) return
    // the screen asked for beneath this root; none for a request that is not of this root's path (menu data)
    const {fullPathNameList, preTransitionPathNameList} = sri.getScreenUrlInfo()
    const path = Array.from(preTransitionPathNameList)
    const root = path.indexOf(appKey)
    if (root < 0 || ["HouseholdChoice", ...withoutHousehold].includes(path[root + 1])) return
    if (fullPathNameList.length > path.length) {
        const asked = fullPathNameList[fullPathNameList.length - 1]
        // an error of the always-actions refuses the transition: neither its service nor its actions run. Not the framework's
        // "actions", which the shell asks for a screen's data before it asks for the screen, and so is sent on, nor openRecord, whose
        // record may be of another household than the one in use
        if (found.notice === "appOff" && !["actions", "openRecord"].includes(asked))
            ec.message.addError(offText(appKey, found.householdName))
        return
    }
    const kept = found.notice === "appOff" ? {householdPartyId: found.householdPartyId} : {}
    if (found.notice === "unavailable") kept.why = "unavailable"
    sri.sendRedirectAndStopRender(sri.buildUrl("HouseholdChoice").addParameters(kept).getUrlWithParams())
}

;({settle, offText})
