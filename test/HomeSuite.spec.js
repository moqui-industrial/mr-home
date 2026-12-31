// The two suites on one server (docs/ui/Qvt-Client.md of mr-moqui, "Suites"; plan/design-core-apps.md §1.4): Bob Jones works at Bob Jones Consulting
// with Fay and lives with Carol and Sam, a child. Whom one reaches in each: HomeComms.spec.js too.
// Run: ./moq test mr-home --spec HomeSuite
const {id, make, rows, system, organization, person, joins, as, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HSU", call, login, signedInAgo})
const REFUSED = "org.moqui.chat.ChatServices.get#RefusedUsers"
const names = userIds => Array.from(userIds || [], userId => String(userId).replace("HSU_", "")).sort().join()
const asked = () => ["CAROL", "FAY", "SAM"].map(id)

// the person's request to a path under /apps, or under another root for the shell's own
function page(name, path, parameters, method = "get", root = null) {
    login(id(name), PASSWORD)
    try {
        return (root ? ec.screen.makeTest().rootScreen(root) : screenTest("apps")).render(path, parameters || {}, method)
    } finally {
        ec.message.clearErrors()
        // the next page is a request of its own
        for (const key of ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"]) ec.user.context.remove(key)
        login("john.doe")
    }
}
const Launcher = () => ec.resource.script("component://mr-home/screen/Shared/Launcher.js")
const app = (name, title, component) => ({name, title, component})

spec({
    setupSpec() {
        system(() => {
            organization("JONES", true)
            organization("WORK", false)
            for (const name of ["BOB", "CAROL", "SAM", "FAY", "HAL"]) person(name, ["BOB", "SAM", "HAL"].includes(name))
            // Hal has the business's apps and HOME's Household, and no app that declares a shell of HOME
            for (const userGroupId of ["BOSS_USERS", "HOME_HOUSEHOLD"]) make("moqui.security.UserGroupMember", {userGroupId, userId: id("HAL"), fromDate: 0})
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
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
            // a topic of BOSS's Commons alone, one of HOME's Household and one that no app registers
            for (const [topic, titleText] of [["DuplicateScan", "work"], ["HouseholdJoined", "home"], ["HsuNews", "news"]]) {
                const notificationMessageId = id(titleText)
                make("moqui.security.user.NotificationMessage", {notificationMessageId, topic, titleText, sentDate: ec.user.nowTimestamp})
                make("moqui.security.user.NotificationMessageUser", {notificationMessageId, userId: id("BOB")})
            }
        })
    }
})

feature("a colleague is reached at work and the family at home, and with no page both", {
    when() {
        const home = JSON.parse(page("BOB", "Household/HomeTest/reach", {ids: asked().join()}).output)
        const people = page("BOB", "Comms/Chat/searchUsers", {term: "HSU"}, "post").output
        const none = as("BOB", REFUSED, {userIdList: asked()}).refusedUserIdList
        return {home, atWork: JSON.parse(people).map(row => row.value).filter(userId => asked().includes(userId)), none}
    },
    then({home, atWork, none}) {
        names(home.refused) == "FAY"
        home.before == id("JONES")
        // the page goes on in its household
        home.after == id("JONES")
        names(atWork) == "FAY"
        names(none) == ""
    }
})

feature("HOME's shell is Today's, with what HOME has and nothing of BOSS's", {
    when: () => JSON.parse(page("BOB", "shellData", {}, "get", "component://webroot/screen/webroot.xml").output),
    then({apps, suites}) {
        const {shell, counts} = suites.home
        shell.trayToday.endsWith("/Today/Panel/Today") == true
        shell.quickCreate.endsWith("/Today/QuickCreate") == true
        const {trayChat, trayDialer, mailScreen, messagesScreen, callsScreen} = shell
        const inComms = [trayChat, trayDialer, mailScreen, messagesScreen, callsScreen].map(path => path.split("/HomeComms/")[1])
        inComms.join() == "Panel/Chat,Panel/Dialer,Inbox,Chat,Calls"
        Object.keys(counts).includes("today") == true
        apps.find(one => one.name === "Today").providers.quickCreate.map(kind => kind.label).join() == "Task,Event,Note,Contact,File"
    }
})

feature("a notification is listed, counted and marked read in the suite whose app it is of", {
    when() {
        const counts = system(() => ec.service.sync().name("org.moqui.ui.ShellServices.get#ShellCounts").parameters({userId: id("BOB")}).call())
        const told = JSON.parse(page("BOB", "Household/HomeTest/told").output)
        const listed = page("BOB", "Commons/Panel/Notifications.qvt").output
        page("BOB", "Commons/Panel/Notifications/markAllRead", {}, "post")
        const unread = () => rows("moqui.security.user.NotificationMessageUser", {userId: id("BOB"), viewedDate: null}).map(row => row.notificationMessageId)
        return {counts, told, listed: [">work<", ">home<", ">news<"].filter(text => listed.replace(/\s*([<>])\s*/g, "$1").includes(text)).join(), left: unread()}
    },
    then({counts, told, listed, left}) {
        counts.counts.notifications == 2
        counts.suites.home.notifications == 2
        Array.from(told.titles).join() == "home,news"
        told.unread == 2
        listed == ">work<,>news<"
        names(left) == "home"
    }
})

feature("a topic is set up where its notifications are listed", {
    when() {
        const media = ["MediaSourceProblem", "MediaFolderStopped", "MediaLibraryManager", "MediaOfferStopped"]
        const help = ["WorkHelpAsked", "WorkHelpAnswered"]
        const topics = (name, app = "Commons") => {
            const out = JSON.parse(page(name, app + "/Settings/Notifications/actions/NotificationsTopics").output)
            const listed = out.notificationsRows.map(row => row.topic)
            return ["ChatterMention", "DuplicateScan", "HouseholdJoined", ...media, ...help].filter(topic => listed.includes(topic)).join()
        }
        const store = app => page("BOB", app + "/Settings/Notifications/storeTopic", {topic: "HouseholdJoined", emailNotifications: "Y", householdPartyId: id("JONES")}, "post")
        const stored = () => rows("moqui.security.user.NotificationTopicUser", {userId: id("BOB"), topic: "HouseholdJoined"}).length
        const work = topics("BOB")
        return {work, home: topics("BOB", "Today"), noShell: topics("HAL"), stored: [(store("Commons"), stored()), (store("Today"), stored())].join()}
    },
    then({work, home, noShell, stored}) {
        work == "ChatterMention,DuplicateScan"
        // of HOME's apps alone
        home == "ChatterMention,HouseholdJoined,MediaSourceProblem,MediaFolderStopped,MediaLibraryManager,MediaOfferStopped,WorkHelpAsked,WorkHelpAnswered"
        // HOME has no shell for him, so BOSS's lists those of the app that he may open
        noShell == "ChatterMention,DuplicateScan,HouseholdJoined"
        stored == "0,1"
    }
})

feature("Preferences offer the apps of both suites to start in", {
    when: () => page("BOB", "Commons/Settings/Preferences"),
    then(out) {
        out.errorMessages.length == 0
        const options = out.output.slice(out.output.indexOf("startApp"))
        ["Commons", "Today", "Household"].filter(name => options.includes(`"${name}"`)).join() == "Commons,Today,Household"
    }
})

feature("a child turns off what their own pages report, as anyone does", {
    when: () =>
        withConf("telemetry/client@level", "error", () => {
            const saved = page("SAM", "Today/Settings/Preferences/saveReports", {level: "off", householdPartyId: id("JONES")}, "post")
            const query = ec.entity.find("moqui.security.UserPreference").condition({userId: id("SAM"), preferenceKey: "telemetry.client.level"})
            return {errors: saved.errorMessages.length, level: system(() => query.one())?.preferenceValue}
        }),
    then({errors, level}) {
        errors == 0
        level == "off"
    }
})

feature("the palette's recent records in HOME are those of its suite, and no other's is looked at", {
    when() {
        system(() => {
            const note = (appName, screenPath, minutes) => make("moqui.screen.UserRecentRecord", {userId: id("BOB"), recordEntityName: "mantle.party.Party",
                recordId: id(appName), appName, screenPath, screenParameters: JSON.stringify({partyId: id(appName)}), title: appName, viewCount: 1,
                lastViewedDate: Number(ec.user.nowTimestamp) - minutes * 60000})
            note("Household", "HomeTest/Record", 60)
            note("Commons", "Contacts", 1)
        })
        const kept = ec.cache.getCache("moqui.home.recent.visible")
        kept.clear()
        const titles = JSON.parse(page("BOB", "Household/HomeTest/recent").output)
        const checked = Array.from(ec.cache.getAllCachesInfo("name", "moqui.home.recent.visible")).map(row => Number(row.size)).join()
        return {titles, checked}
    },
    then({titles, checked}) {
        titles.join() == "Household"
        checked == "1"
    }
})

feature("the App List has a group of HOME's apps, titled Home only beside BOSS's app of that name", {
    when() {
        const arranged = (items, mayNot) => {
            login(mayNot ? id("BOB") : "john.doe", mayNot ? PASSWORD : undefined)
            const suites = [{name: "IronStoneBoss", title: "IronStone BOSS", component: "mr-boss"}]
            Launcher().arrange(items, suites, "/qapps/Household/SetUp")
            login("john.doe")
            return items.map(item => item.title).join() + " | " + suites.map(suite => suite.title).join()
        }
        return {
            both: arranged([app("Commons", "Commons", "mr-boss"), app("HomeCommons", "Commons", "mr-home"), app("HomeComms", "Comms", "mr-home")]),
            home: arranged([app("HomeCommons", "Commons", "mr-home")]),
            // who runs the server and has no app of HOME makes the household here
            runs: arranged([app("Commons", "Commons", "mr-boss")]),
            works: arranged([app("Commons", "Commons", "mr-boss")], true),
            list: page("BOB", "AppList.qvt").output
        }
    },
    then(it) {
        it.both == "Commons,Commons (Home),Comms | Business,Home"
        it.home == "Commons | Business,Home"
        it.runs == "Commons,Set up a household | Business,Home"
        it.works == "Commons | IronStone BOSS"
        it.list.indexOf(">Home<") > 0
        it.list.indexOf(">Home<") < it.list.indexOf(">Business<")
        it.list.includes("Comms (Home)") == true
    }
})
