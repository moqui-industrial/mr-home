// Where a record opens for whom (plan/design-core-apps.md §6.1; Mantle's RecordRoutes.js, BOSS's AppPaths.js): Bob Jones works at Bob
// Jones Consulting and lives in the Jones household, and in his mother's; Carol is in the Jones household alone. The page of an
// event and the page of a drive are the test's own until HOME has them.
// Run: ./moq test mr-home --spec HomeLinks
const {id, make, change, rows, system, organization, person, joins, memberId, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HLK", call, login, signedInAgo})
const Access = () => ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const WORK = "mantle.work.effort.WorkEffort"
const MEMBER = "mantle.party.HouseholdMember"
const NOT_THERE = "302 /qapps/Household/HouseholdChoice?why=record"
const sync = (name, parameters) => ec.service.sync().name(name).parameters(parameters).call()

// action() as a request of the person's own
function request(name, action) {
    login(id(name), PASSWORD)
    try {
        return action()
    } finally {
        ec.message.clearErrors()
        for (const key of ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"]) ec.user.context.remove(key)
        login("john.doe")
    }
}
// body() as the person: in a household, as a page of HOME, or with none as a page of BOSS
const inside = (name, home, body) =>
    request(name, () => {
        ec.artifactExecution.push("component://mr-home/screen/Household.xml", "AT_XML_SCREEN", "AUTHZA_ALL", true)
        try {
            return home ? Access().inHousehold(id(home), body) : body()
        } finally {
            ec.artifactExecution.pop()
        }
    })
const recordLink = (name, home, recordEntityName, recordId) =>
    inside(name, home, () => sync("ironstone.commons.PaletteServices.get#RecordLink", {recordEntityName, id: recordId}))
// where a stored link leads the person
const follows = (name, path, parameters) =>
    request(name, () => {
        const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml").renderMode("html")
        const {status, header} = test.render("apps/" + path, parameters, "get")
        return status + " " + header("Location")
    })
const opens = (name, recordEntityName, recordId, from = "Household") => follows(name, from + "/openRecord", {recordEntityName, id: recordId})
const switchOff = (name, home, appKey) =>
    rows("mantle.party.HouseholdMemberApp", {householdMemberId: memberId(name, home), appKey}).forEach(({householdMemberAppId}) =>
        change("mantle.party.HouseholdMemberApp", {householdMemberAppId, thruDate: ec.user.nowTimestamp})
    )
const temporary = {task: "page.task", event: "page.event"}

spec({
    setupSpec() {
        system(() => {
            organization("JONES", true)
            organization("ELDER", true)
            organization("SMITH", true)
            organization("WORK", false)
            for (const name of ["BOB", "CAROL"]) person(name, true)
            person("LEE")
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("BOB", "ELDER", "Member", "MEMBER")
            joins("LEE", "SMITH", "Member", "ORGANIZER")
            make("mantle.party.PartyRelationship", {
                relationshipTypeEnumId: "PrtEmployee",
                fromPartyId: id("BOB"),
                toPartyId: id("WORK"),
                toRoleTypeId: "OrgInternal",
                fromDate: 0
            })
            make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id("BOB"), fromDate: 0})
            for (const [name, home, whose, type] of [
                ["CHORE", "JONES", "BOB", "WetTask"],
                // his own, of no household
                ["GIFT", "BOB", "BOB", "WetTask"],
                ["VISIT", "ELDER", "BOB", "WetTask"],
                ["DINNER", "JONES", "CAROL", "WetEvent"],
                ["JOB", "WORK", "BOB", "WetTask"]
            ]) {
                make(WORK, {workEffortId: id(name), workEffortName: name, workEffortTypeEnumId: type, statusId: "WeInPlanning", ownerPartyId: id(home)})
                make("mantle.work.effort.WorkEffortParty", {workEffortId: id(name), partyId: id(whose), roleTypeId: "Assignee", fromDate: 0})
            }
            for (const [name, routeKey] of Object.entries(temporary))
                make("moqui.maps.MapRoute", {
                    mapRouteId: id(name),
                    routeKey,
                    routeApp: "home",
                    priority: 0,
                    screenLocation: "component://mr-home/screen/Household.xml",
                    urlTemplate: "/qapps/Household/HomeTest?householdPartyId={householdPartyId}&workEffortId={workEffortId}"
                })
        })
    },
    cleanupSpec() {
        system(() => Object.keys(temporary).forEach(name => call("delete#moqui.maps.MapRoute", {mapRouteId: id(name)})))
    }
})

feature("a record links to HOME's page in its household, and to BOSS's for a business", {
    when() {
        return {
            home: recordLink("BOB", "JONES", WORK, id("CHORE")),
            business: recordLink("BOB", null, WORK, id("JOB")),
            // each suite has its own records
            across: [recordLink("BOB", "JONES", WORK, id("JOB")).url, recordLink("BOB", null, WORK, id("CHORE")).url].filter(Boolean),
            // a person of the household has a page of their own there
            carol: recordLink("BOB", "JONES", "mantle.party.Party", id("CAROL")),
            // somebody else's, and nothing at all
            hidden: recordLink("CAROL", "JONES", WORK, id("GIFT")),
            absent: recordLink("CAROL", "JONES", WORK, id("NONE"))
        }
    },
    then(it) {
        it.home.url == "/qapps/Household/HomeTest?householdPartyId=" + id("JONES") + "&workEffortId=" + id("CHORE")
        it.business.url == "/qapps/Commons/Tasks/TaskDetail?workEffortId=" + id("JOB")
        it.across.length == 0
        it.carol.url == "/qapps/Household/People/MemberDetail?householdPartyId=" + id("JONES") + "&householdMemberId=" + memberId("CAROL", "JONES")
        (it.hidden.url ?? null) == null
        JSON.stringify(it.hidden) == JSON.stringify(it.absent)
    }
})

feature("a stored link opens a household's record in HOME and a business's in BOSS, from either", {
    when() {
        return {
            // Bob was in the Jones household last
            elder: (inside("BOB", "JONES", () => ({})), opens("BOB", WORK, id("VISIT"))),
            fromBoss: opens("BOB", WORK, id("CHORE"), "Commons"),
            business: opens("BOB", WORK, id("JOB")),
            member: opens("CAROL", MEMBER, memberId("BOB", "JONES"))
        }
    },
    then(it) {
        it.elder == "302 /qapps/Household/HomeTest?householdPartyId=" + id("ELDER") + "&workEffortId=" + id("VISIT")
        it.fromBoss == "302 /qapps/Household/HomeTest?householdPartyId=" + id("JONES") + "&workEffortId=" + id("CHORE")
        it.business == "302 /qapps/Commons/Tasks/TaskDetail?workEffortId=" + id("JOB")
        it.member == "302 /qapps/Household/People/MemberDetail?householdPartyId=" + id("JONES") + "&householdMemberId=" + memberId("BOB", "JONES")
    }
})

feature("a link to what is not a person's reads the same as one to nothing", {
    when() {
        const urls = [[WORK, id("NONE")], [WORK, id("JOB")], [WORK, id("GIFT")], [WORK, id("VISIT")], [MEMBER, id("NONE")], [MEMBER, memberId("LEE", "SMITH")]]
            .map(([entity, recordId]) => opens("CAROL", entity, recordId))
        return {urls}
    },
    then({urls}) {
        urls.length == 6
        urls.every(url => url === NOT_THERE) == true
    }
})

feature("a notice sent of a household's event has the record, and what the services answer has no page of BOSS", {
    when() {
        const start = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)
        return inside("CAROL", "JONES", () => {
            const made = sync("ironstone.commons.CalendarServices.create#QuickEvent", {
                workEffortName: "HLK Dinner",
                start: start + " 18:00",
                end: start + " 19:00",
                attendeePartyIds: [id("BOB")]
            })
            const answers = [
                made,
                sync("ironstone.commons.CalendarServices.search#CalendarEvents", {text: "HLK"}),
                sync("ironstone.commons.PaletteServices.search#People", {text: "HLK"})
            ]
            return {made, text: JSON.stringify(answers), errors: ec.message.getErrorsString()}
        })
    },
    then({made, text, errors}) {
        (errors || "") == ""
        const told = rows("moqui.security.user.NotificationMessageUser", {userId: id("BOB")})
            .map(row => rows("moqui.security.user.NotificationMessage", {notificationMessageId: row.notificationMessageId})[0]?.linkText)
        told.includes("/apps/Household/openRecord?recordEntityName=" + WORK + "&id=" + made.workEffortId) == true
        made.url.startsWith("/qapps/Household/HomeTest?") == true
        /\/q?apps\/(Commons|Comms)\b/.test(text) == false
    }
})

feature("a route is a link only to a page that is there, of HOME, that the person's own grants open", {
    when() {
        const make1 = (name, values) =>
            make("moqui.maps.MapRoute", {
                mapRouteId: id(name),
                routeKey: "page.hlk" + name,
                routeApp: "home",
                screenLocation: "component://mr-home/screen/Household.xml",
                urlTemplate: "/qapps/Household/People?householdPartyId={householdPartyId}",
                ...values
            })
        const names = ["Open", "Gone", "Other", "Shut"]
        system(() => {
            make1("Open", {})
            make1("Gone", {urlTemplate: "/qapps/Household/NotBuilt?householdPartyId={householdPartyId}"})
            make1("Other", {routeApp: "boss"})
            make1("Shut", {screenLocation: "component://mr-boss/screen/Commons.xml"})
        })
        const routes = () => ec.resource.script("component://mr-mantle/service/mantle/record/RecordRoutes.js")
        try {
            return {
                given: inside("CAROL", "JONES", () => ({names: names.filter(name => routes().page("page.hlk" + name))})),
                // off for Bob in one household of his two, whose other one keeps the root open to him
                on: inside("BOB", "ELDER", () => ({page: routes().page("page.hlkOpen")})),
                off: (system(() => switchOff("BOB", "ELDER", "Household")), inside("BOB", "ELDER", () => ({page: routes().page("page.hlkOpen")})))
            }
        } finally {
            system(() => names.forEach(name => call("delete#moqui.maps.MapRoute", {mapRouteId: id(name)})))
        }
    },
    then({given, on, off}) {
        given.names.join() == "Open"
        on.page.url.includes(id("ELDER")) == true
        off.page == null
    }
})

feature("each route of HOME says the household, but for the one that asks the record", {
    when() {
        return {routes: rows("moqui.maps.MapRoute", {routeApp: "home"})}
    },
    then({routes}) {
        routes.length > 20
        routes.filter(row => !row.urlTemplate.includes("householdPartyId={householdPartyId}")).map(row => row.routeKey).join() == "page.open"
    }
})
