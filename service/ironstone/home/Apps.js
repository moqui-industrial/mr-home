// IronStone HOME's apps and the user groups its services write (plan/design-core-apps.md §1.1; HouseholdAccess.js). The list is code:
// no request, row or setting adds a group to it. An app's file adds its line here with its root, its bundle rows
// (data/HomeSetupData02Bundles.xml) and its group in MoquiConf.xml's household-account-groups. CC0 plus patent grant.
//
// key: the route of the app's root under /apps, which HouseholdMemberApp and the bundles name
// group: the user group whose grant opens the root and nothing else
// everyone: on for whoever was ever in a household, and never switched: the landing page, with their own account and settings
// organizing: what an organizer works with, and so is on for each of them: nobody shuts themself out of the household they organize
// setUp: the service that makes what a household needs for the app, called once for a household, with householdPartyId and
//     authorization disabled, as the app is first on for anyone there, in that transaction. It must be safe to call again.
// leaving: {find, settle}, the app's services for who leaves a household and has something of their own there: the files they
//     share with it, or a private account in its books. find (ironstone.home.PeopleServices.define#LeavingItems) says what there is and what may become of it, and
//     settle (define#LeavingAnswers) does as they chose, or as the app does by itself.
// count: the service that says how many of the app's things count on Today's badge (ironstone.home.TodayServices.define#TodayCount), beside its
//     today-source. It is named here, as a push of the counts has no page and so no shell to find the source in
const APPS = [
    {key: "Today", title: "Today", group: "HOME_USERS", everyone: true},
    {
        key: "HomeCommons",
        title: "Commons",
        group: "HOME_COMMONS",
        leaving: {
            find: "ironstone.home.PeopleServices.find#LeavingFiles",
            settle: "ironstone.home.PeopleServices.settle#LeavingFiles"
        }
    },
    {key: "HomeComms", title: "Comms", group: "HOME_COMMS"},
    {key: "maps", title: "Maps", group: "MAPS_USERS"},
    {
        key: "Media",
        title: "Media",
        group: "HOME_MEDIA",
        leaving: {
            find: "ironstone.home.PeopleServices.find#LeavingMedia",
            settle: "ironstone.home.PeopleServices.settle#LeavingMedia"
        }
    },
    {key: "Chores", title: "Chores", group: "HOME_CHORES", count: "ironstone.home.ChoreTodayServices.count#TodayItems"},
    {
        key: "HomeAndAuto",
        title: "Home & Auto",
        group: "HOME_AND_AUTO",
        setUp: "ironstone.home.HomeAutoServices.setUp#Household",
        count: "ironstone.home.RepairTodayServices.count#TodayItems"
    },
    {key: "HomeLab", title: "Home Lab", group: "HOME_LAB"},
    {key: "Household", title: "Household", group: "HOME_HOUSEHOLD", organizing: true}
]
// What marks an account: somebody from outside, and a child (docs/ai/Guarded-Accounts.md of mr-moqui)
const GUESTS = "HOME_GUESTS"
const CHILDREN = "HOME_CHILDREN"
// Whose members work on this server or run it, also with no relationship to a business (MoquiConf.xml's household-staff-groups): never marked as from
// outside, and not here only at home
const STAFF_GROUPS = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js").staffGroups()
const GROUPS = APPS.map(app => app.group).concat([GUESTS, CHILDREN])

const appOf = key => APPS.find(app => app.key === key) || null
const titleOf = key => ec.l10n.localize(appOf(key)?.title || key)
// Whether an app stays on for somebody, of a row of find#Members
const neededBy = (member, app) => !!app.everyone || (!!app.organizing && member.isOrganizer)
const written = userGroupId => GROUPS.includes(userGroupId)
const watched = userGroupId => written(userGroupId) || STAFF_GROUPS.includes(userGroupId)

;({APPS, GUESTS, CHILDREN, STAFF_GROUPS, GROUPS, appOf, titleOf, neededBy, written, watched})
