// Where a record opens for whom (plan/design-core-apps.md §6.1; Mantle's RecordRoutes.js, BOSS's AppPaths.js): Bob Jones works at Bob
// Jones Consulting and lives in the Jones household, and in his mother's; Carol is in the Jones household alone, and Tara works with Bob
// and is in no household. The page of an event is the test's own until HOME has one.
// Run: ./moq test mr-home --spec HomeLinks
const {id, make, change, rows, system, organization, person, joins, memberId, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HLK", call, login, signedInAgo})
const Access = () => ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const WORK = "mantle.work.effort.WorkEffort"
const MEMBER = "mantle.party.HouseholdMember"
const NOT_THERE = "302 /qapps/Today/HouseholdChoice?why=record"
const NO_LINK = "302 /qapps/Commons/Notifications"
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
const opens = (name, recordEntityName, recordId, from = "Today") => follows(name, from + "/openRecord", {recordEntityName, id: recordId})
const switchOff = (name, home, appKey) =>
    rows("mantle.party.HouseholdMemberApp", {householdMemberId: memberId(name, home), appKey}).forEach(({householdMemberAppId}) =>
        change("mantle.party.HouseholdMemberApp", {householdMemberAppId, thruDate: ec.user.nowTimestamp})
    )
const temporary = {event: "page.event"}

spec({
    setupSpec() {
        system(() => {
            organization("JONES", true)
            organization("ELDER", true)
            organization("SMITH", true)
            organization("WORK", false)
            make("mantle.work.calendar.Calendar", {calendarId: id("JONES"), calendarName: "Jones", ownerPartyId: id("JONES")})
            change("mantle.party.HouseholdProfile", {organizationPartyId: id("JONES"), calendarId: id("JONES")})
            for (const name of ["BOB", "CAROL", "TARA"]) person(name, true)
            person("LEE")
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("BOB", "ELDER", "Member", "MEMBER")
            joins("LEE", "SMITH", "Member", "ORGANIZER")
            for (const name of ["BOB", "TARA"]) {
                make("mantle.party.PartyRelationship", {
                    relationshipTypeEnumId: "PrtEmployee",
                    fromPartyId: id(name),
                    toPartyId: id("WORK"),
                    toRoleTypeId: "OrgInternal",
                    fromDate: 0
                })
                make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id(name), fromDate: 0})
            }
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
        it.home.url == "/qapps/HomeCommons/Tasks/TaskDetail?householdPartyId=" + id("JONES") + "&workEffortId=" + id("CHORE")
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
        it.elder == "302 /qapps/HomeCommons/Tasks/TaskDetail?householdPartyId=" + id("ELDER") + "&workEffortId=" + id("VISIT")
        it.fromBoss == "302 /qapps/HomeCommons/Tasks/TaskDetail?householdPartyId=" + id("JONES") + "&workEffortId=" + id("CHORE")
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

// the links of the notices a person has of a topic, each as the tray, the mail and the push have it
const links = (name, topic) =>
    rows("moqui.security.user.NotificationMessageUser", {userId: id(name)})
        .map(row => [row, rows("moqui.security.user.NotificationMessage", {notificationMessageId: row.notificationMessageId})[0]])
        .filter(([, message]) => message.topic === topic)
        .map(([row, message]) => row.linkText || message.linkText)
const byRecord = (app, recordId) => "/apps/" + app + "/openRecord?recordEntityName=" + WORK + "&id=" + recordId
// an event of the organizer's own that the other is invited to, on a calendar when it is given
const event = (name, organizer, invited, calendar) =>
    system(() => {
        const at = hours => new Date(Date.now() + 86400000 * 3 + 3600000 * hours)
        make(WORK, {
            workEffortId: id(name),
            workEffortName: name,
            workEffortTypeEnumId: "WetEvent",
            statusId: "WeInPlanning",
            ownerPartyId: id(organizer),
            estimatedStartDate: at(0),
            estimatedCompletionDate: at(1)
        })
        for (const [who, statusId] of [
            [organizer, "WeptAssigned"],
            [invited, "WeptOffered"]
        ])
            make("mantle.work.effort.WorkEffortParty", {workEffortId: id(name), partyId: id(who), roleTypeId: "Assignee", statusId, fromDate: 0})
        if (calendar) make("mantle.work.calendar.CalendarWorkEffort", {calendarId: id(calendar), workEffortId: id(name)})
    })

feature("the link of a notice is one that who gets it may open, whichever suite it was sent from", {
    when() {
        event("LUNCH", "BOB", "CAROL", "JONES")
        event("MEETING", "TARA", "BOB")
        const errors = [
            inside("BOB", null, () => {
                const start = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10)
                ec.resource
                    .script("component://mr-boss/service/ironstone/commons/CalendarPlaces.js")
                    .commons.move({workEffortId: id("LUNCH"), start: start + " 12:00", end: start + " 13:00", notify: "Y"})
                return ec.message.getErrorsString()
            }),
            inside("BOB", "JONES", () => {
                sync("ironstone.commons.CalendarServices.respond#Invitation", {workEffortId: id("MEETING"), response: "accept"})
                return ec.message.getErrorsString()
            })
        ]
        return {
            errors: errors.filter(Boolean).join(),
            carol: links("CAROL", "EventInvitation"),
            carolOpens: opens("CAROL", WORK, id("LUNCH")),
            tara: links("TARA", "EventInvitationResponse"),
            taraOpens: opens("TARA", WORK, id("MEETING"), "Commons")
        }
    },
    then(it) {
        it.errors == ""
        it.carol.join() == byRecord("Today", id("LUNCH"))
        it.carolOpens == "302 /qapps/Household/HomeTest?householdPartyId=" + id("JONES") + "&workEffortId=" + id("LUNCH")
        it.tara.join() == byRecord("Commons", id("MEETING"))
        it.taraOpens == "302 /qapps/Commons/Calendar/EventDetail?workEffortId=" + id("MEETING")
    }
})

feature("the notice of a question for help, and of its answer, opens the record in the household it was asked in", {
    when() {
        const ask = topic =>
            inside("BOB", "JONES", () =>
                ec
                    .makeNotificationMessage()
                    .topic(topic)
                    .userIds([id("CAROL")])
                    .message({organizationPartyId: id("JONES"), recordEntityName: WORK, recordId: id("CHORE"), helpKindEnumId: "WhkHelp"})
                    .send()
            )
        return {
            links: ["WorkHelpAsked", "WorkHelpAnswered"].map(topic => (ask(topic), links("CAROL", topic).join())),
            opened: follows("CAROL", "Today/openRecord", {householdPartyId: id("JONES"), recordEntityName: WORK, id: id("CHORE")})
        }
    },
    then({links, opened}) {
        const link = "/apps/Today/openRecord?householdPartyId=" + id("JONES") + "&recordEntityName=" + WORK + "&id=" + id("CHORE")
        links.join() == [link, link].join()
        opened == "302 /qapps/HomeCommons/Tasks/TaskDetail?householdPartyId=" + id("JONES") + "&workEffortId=" + id("CHORE")
    }
})

feature("a file shared from HOME out of one's own drive opens in BOSS's Files, by the tray and by its link", {
    when() {
        const FILES = "org.moqui.resource.FileServices."
        const shared = inside("CAROL", "JONES", () => {
            const {driveId} = sync(FILES + "ensure#PersonalDrive", {})
            sync(FILES + "save#Text", {driveId, path: "Recipe.txt", text: "Soup"})
            sync("ironstone.commons.DriveServices.share#Item", {driveId, path: "Recipe.txt", shareWith: "user:" + id("BOB"), permissionEnumId: "RspView"})
            return {driveId, errors: ec.message.getErrorsString()}
        })
        const record = {recordEntityName: "moqui.resource.ResourceDrive", id: shared.driveId, view: "shared", file: "Recipe.txt"}
        const linkText = links("BOB", "FileShare")[0]
        const tray = inside("BOB", null, () =>
            sync("ironstone.commons.CommonsServices.decorate#Notifications", {notificationList: [{topic: "FileShare", linkText}]})
        )
        return {
            errors: shared.errors || "",
            driveId: shared.driveId,
            linkText,
            tray: tray.rows[0].openUrl,
            link: follows("BOB", "Commons/openRecord", record),
            notShared: follows("TARA", "Commons/openRecord", record)
        }
    },
    then({errors, driveId, linkText, tray, link, notShared}) {
        errors == ""
        linkText == "/apps/Commons/openRecord?recordEntityName=moqui.resource.ResourceDrive&id=" + driveId + "&view=shared&file=Recipe.txt"
        tray == "/qapps/Commons/Files?drive=" + driveId + "&view=shared&file=Recipe.txt"
        link == "302 /qapps/Commons/Files?drive=" + driveId + "&file=Recipe.txt&view=shared"
        notShared == NO_LINK
    }
})

feature("a link keeps what it says of the page, and one that cannot be asked about ends as one to nothing", {
    when() {
        const start = "2027-06-14T15:00:00"
        const record = {recordEntityName: WORK, id: id("JOB"), instanceStart: start}
        return {
            kept: ["Commons", "Today"].map(app => follows("BOB", app + "/openRecord", record)),
            refused: ["Commons", "Today"].map(app => opens("BOB", WORK, "<b", app))
        }
    },
    then({kept, refused}) {
        kept.every(url => url === "302 /qapps/Commons/Tasks/TaskDetail?workEffortId=" + id("JOB") + "&instanceStart=2027-06-14T15%3A00%3A00") == true
        refused.join() == [NO_LINK, NOT_THERE].join()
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
        links("BOB", "EventInvitation").includes(byRecord("Commons", made.workEffortId)) == true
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

feature("each route of HOME says the household, but for those that ask the record", {
    when() {
        return {routes: rows("moqui.maps.MapRoute", {routeApp: "home"})}
    },
    then({routes}) {
        routes.length > 20
        routes.filter(row => !row.urlTemplate.includes("householdPartyId={householdPartyId}")).map(row => row.routeKey).sort().join() == "assetDetail,eventDetail,facilityDetail,page.open,partyDetail"
    }
})
