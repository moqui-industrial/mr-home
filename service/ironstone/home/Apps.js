// IronStone HOME's apps and the user groups its services write (plan/design-core-apps.md §1.1; HouseholdAccess.js). The list is code:
// no request, row or setting adds a group to it. An app's file adds its line here with its root, its bundle rows
// (data/HomeSetupData02Bundles.xml) and its group in MoquiConf.xml's household-account-groups. CC0 plus patent grant.
//
// key: the route of the app's root under /apps, which HouseholdMemberApp and the bundles name
// group: the user group whose grant opens the root and nothing else
// everyone: on for whoever was ever in a household, and never switched: the landing page, with their own account and settings
// setUp: the service that makes what a household needs for the app, called once for a household, with householdPartyId and
//     authorization disabled, as the app is first on for anyone there, in that transaction. It must be safe to call again.
const APPS = [
    {key: "Today", title: "Today", group: "HOME_USERS", everyone: true},
    {key: "HomeCommons", title: "Commons", group: "HOME_COMMONS"},
    {key: "HomeComms", title: "Comms", group: "HOME_COMMS"},
    {key: "maps", title: "Maps", group: "MAPS_USERS"},
    {key: "HomeLab", title: "Home Lab", group: "HOME_LAB"},
    {key: "Household", title: "Household", group: "HOME_HOUSEHOLD"}
]
// What marks an account: somebody from outside, and a child (docs/ai/Guarded-Accounts.md of mr-moqui)
const GUESTS = "HOME_GUESTS"
const CHILDREN = "HOME_CHILDREN"
// Whose members work on this server or run it, also with no relationship to a business: never marked as from outside
const STAFF_GROUPS = ["ADMIN", "BOSS_USERS"]
const GROUPS = APPS.map(app => app.group).concat([GUESTS, CHILDREN])

const appOf = key => APPS.find(app => app.key === key) || null
const titleOf = key => ec.l10n.localize(appOf(key)?.title || key)
const written = userGroupId => GROUPS.includes(userGroupId)
const watched = userGroupId => written(userGroupId) || STAFF_GROUPS.includes(userGroupId)

;({APPS, GUESTS, CHILDREN, STAFF_GROUPS, GROUPS, appOf, titleOf, written, watched})
