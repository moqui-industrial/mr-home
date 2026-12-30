// Home Lab (plan/design-core-apps.md §10; service/ironstone/home/HomeLab.js): what a person has of their own devices, what each reads of whether the server
// works, and that its backups and first steps are for who looks after it, which no place in a household gives. Bob Jones organizes the household,
// Carol lives there and looks after the server, Ann, an administrator of the framework, does too, Sam is a child, and Gus a guest. Ned looks after
// the server from outside, and Gil is a guest who does; Ada is an administrator who is in no household.
// Run: ./moq test mr-home --spec HomeLab
const {id, make, rows, system, organization, person, joins, doing, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HLB", call, login, signedInAgo})
const LAB = "ironstone.home.HomeLabServices."
const JOB = "backup_EmbeddedDatabase_daily"
const RUN = "moqui.service.job.ServiceJobRun"
const CHECK = "moqui.server.ReadinessProvider"
const PASSWORDS = "moqui.security.UserAppPassword"
const KEYS = ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"]

// a request of the person's to a page under /apps, in the household
function page(name, path, {post = null, mode = "html"} = {}) {
    login(id(name), PASSWORD)
    signedInAgo(0)
    try {
        const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml")
        if (!post) test.renderMode(mode)
        if (mode === "qvt") test.withStaticData()
        const {output, errorMessages} = test.render(
            "apps/" + path,
            {householdPartyId: id("JONES"), ...(post || {lastStandalone: mode === "qvt" ? "true" : "-2"})},
            post ? "post" : "get"
        )
        return errorMessages.length ? "error: " + errorMessages.join(" | ") : String(output || "")
    } catch (error) {
        return "error: " + error.message
    } finally {
        ec.message.clearAll()
        for (const key of KEYS) ec.user.context.remove(key)
        login("john.doe")
    }
}
// a service of Home Lab as the person, on its page in the household
const lab = (name, service, parameters = {}) =>
    doing(
        name,
        () => {
            ec.service
                .sync()
                .name("ironstone.home.ContextServices.get#HouseholdContext")
                .parameters({householdPartyId: id("JONES"), appKey: "HomeLab"})
                .call()
            return ec.service.sync().name(LAB + service).parameters(parameters).call()
        },
        0,
        "HomeLab"
    )
const forget = () => ec.cache.getCache("moqui.admin.service.status").clear()
const clearRuns = () => ec.entity.find(RUN).condition({jobName: JOB}).disableAuthz().deleteAll()
let seq = 0
function backupRan(hoursAgo, fields) {
    const startTime = Date.now() - hoursAgo * 3600000
    system(() => make(RUN, {jobRunId: id("R" + ++seq), jobName: JOB, startTime, endTime: startTime + 2000, hasError: "N", ...fields}))
    forget()
}
const written = {results: JSON.stringify({archivePath: "/var/moqui/backup/moqui-20261110T020000Z-d.dump", bytesWritten: 4096, skipped: "N"})}
const passwordsOf = name =>
    rows(PASSWORDS, {userId: id(name)})
        .filter(row => row.revokedDate == null)
        .map(row => row.name + ":" + row.scope)
        .sort()
        .join()
const has = (text, ...parts) => parts.filter(part => text.includes(part)).join()

spec({
    setupSpec() {
        system(() => {
            organization("JONES", true)
            for (const name of ["BOB", "CAROL", "ANN", "SAM", "GUS", "NED", "GIL", "ADA"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("ANN", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            for (const name of ["GUS", "GIL"]) joins(name, "JONES", "Guest", "GUEST")
            for (const name of ["CAROL", "NED", "GIL"])
                make("moqui.security.UserGroupMember", {userGroupId: "HOME_LAB_OPERATORS", userId: id(name), fromDate: 0})
            // Bob Jones Consulting, whose calendar Bob has at work
            organization("WORK", false)
            make("mantle.party.PartyRelationship", {
                relationshipTypeEnumId: "PrtEmployee",
                fromPartyId: id("BOB"),
                fromRoleTypeId: "Employee",
                toPartyId: id("WORK"),
                toRoleTypeId: "OrgInternal",
                fromDate: 0
            })
            make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id("BOB"), fromDate: 0})
            make("mantle.work.calendar.Calendar", {calendarId: id("WORKCAL"), calendarName: "HLB Consulting", ownerPartyId: id("WORK")})
            make("mantle.work.calendar.CalendarShare", {calendarId: id("WORKCAL"), userId: id("BOB"), permissionEnumId: "CalpEdit", fromDate: 0})
            // the framework's Maps, with no household's profile of it
            make("moqui.security.UserGroupMember", {userGroupId: "MAPS_USERS", userId: id("NED"), fromDate: 0})
            for (const name of ["ANN", "ADA"]) make("moqui.security.UserGroupMember", {userGroupId: "ADMIN", userId: id(name), fromDate: 0})
            // a check of a business's app, which fails at each run
            make(CHECK, {
                providerKey: id("SHOP"),
                version: 1,
                ownerApp: "Shop",
                title: "HLB shop",
                serviceName: "org.moqui.admin.ReadinessServices.check#InstanceSetup",
                requiredPermission: "ADMIN_OVERVIEW_VIEW"
            })
            // whose name is a phone number's to a chat app, from before such a name was refused
            const wasDisabled = ec.artifactExecution.disableEntityEca()
            try {
                make("moqui.security.UserAccount", {userId: id("NUMBER"), username: "+18015550147"})
            } finally {
                if (!wasDisabled) ec.artifactExecution.enableEntityEca()
            }
            clearRuns()
        })
        forget()
    },
    cleanupSpec() {
        system(() => {
            clearRuns()
            for (const [entity, key] of [[CHECK, {providerKey: id("SHOP")}], ["moqui.security.UserAccount", {userId: id("NUMBER")}]])
                ec.entity.find(entity).condition(key).disableAuthz().deleteAll()
        })
        forget()
    }
})

feature("everybody reads whether it works; an organizer the last backup too, and who looks after the server why", {
    when() {
        backupRan(3, written)
        const read = name => {
            const {lines, isOperator, error} = lab(name, "get#ServiceStatus")
            const line = key => Array.from(lines || []).find(row => row.serviceKey === key) || {}
            return {
                error,
                isOperator,
                states: Array.from(lines || [], row => row.serviceKey + ":" + row.state).join(),
                last: line("backup").lastText,
                backup: line("backup").stateText,
                mailReasons: Array.from(line("mailOut").reasons || []).length,
                backupReasons: Array.from(line("backup").reasons || []).length,
                syncAsks: line("sync").asksFor,
                places: Array.from(lines || []).filter(row => row.place).length
            }
        }
        return {bob: read("BOB"), carol: read("CAROL"), ann: read("ANN"), sam: read("SAM"), gus: page("GUS", "HomeLab/Status")}
    },
    then({bob, carol, ann, sam, gus}) {
        // the job is paused: one good backup is not one that works
        sam.backup == "Not working"
        sam.states == carol.states
        sam.states == bob.states
        sam.last == ""
        sam.isOperator == false
        sam.mailReasons + sam.backupReasons == 0
        sam.syncAsks == false
        bob.last.startsWith("Last backup: ") == true
        bob.isOperator == false
        bob.mailReasons + bob.backupReasons == 0
        carol.last == bob.last
        carol.isOperator == true
        carol.backupReasons > 0
        // the protocols are for an administrator, whom an operator is told to ask
        carol.syncAsks == true
        carol.places == 0
        ann.syncAsks == false
        ann.places > 0
        gus.startsWith("error") == true
    }
})

feature("a reason is of what is not in order, and of the line's own protocol; what needs attention is of the server and of no business", {
    when() {
        const reasons = () => {
            const {lines} = lab("ANN", "get#ServiceStatus")
            return Object.fromEntries(Array.from(lines, row => [row.serviceKey, Array.from(row.reasons).join()]))
        }
        const {attention, checksFailure} = lab("ANN", "get#Server")
        return {
            quiet: reasons(),
            chat: withConf("xmpp-server@enabled", "true", reasons),
            attention: Array.from(attention, row => row.title),
            checksFailure
        }
    },
    then({quiet, chat, attention, checksFailure}) {
        [quiet.sync, quiet.comms].join() == ","
        chat.sync == ""
        chat.comms.includes("which XMPP reads as a phone number") == true
        attention.length > 0
        attention.includes("HLB shop") == false
        checksFailure == null
    }
})

feature("the server's page answers who looks after it alone, and says what is not in a backup", {
    when() {
        system(clearRuns)
        forget()
        const denied = ["BOB", "SAM"].map(name => lab(name, "get#Server").error)
        const never = lab("CAROL", "get#Server")
        backupRan(5, written)
        backupRan(2, {hasError: "Y", errors: "moqui: pg_dump exited with status 1"})
        return {
            denied,
            never,
            ann: lab("ANN", "get#Server"),
            bob: page("BOB", "HomeLab/Server"),
            carol: page("CAROL", "HomeLab/Server"),
            wrapped: page("BOB", "HomeLab/Backups"),
            run: page("BOB", "HomeLab/Server/runBackup", {post: {reason: "HLB"}}),
            // whoever may is asked for the reason
            asked: page("CAROL", "HomeLab/Server/runBackup", {post: {operationKey: "HLB-1"}})
        }
    },
    then({denied, never, ann, bob, carol, wrapped, run, asked}) {
        denied.every(error => error.includes("PERMISSION_DENIED")) == true
        never.backup.isWrong == true
        never.backup.text.includes("paused") == true
        never.canRun == true
        Array.from(never.backup.notIncluded).length == 5
        Array.from(never.backup.notIncluded).some(row => row.title === "Git repositories on disk") == true
        Array.from(never.steps, step => (step.isDone ? 1 : 0)).join("").endsWith("00") == true
        Array.from(never.systemList).length == 0
        never.backup.jobPlace == null
        Array.from(ann.systemList, row => row.link).every(link => link.startsWith("/apps/system/")) == true
        Array.from(ann.systemList).length == 4
        ann.backup.jobPlace.link.startsWith("/apps/system/") == true
        has(bob, "This page is for who looks after the server", "field-encryption key") == "This page is for who looks after the server"
        has(carol, "Error rendering", "Exception in render") == ""
        has(carol, "paused until somebody turns it on", "The .env file", "Nobody has tried here") ==
            "paused until somebody turns it on,The .env file,Nobody has tried here"
        has(carol, "/var/moqui", "pg_dump") == ""
        // the app's menu has its pages, and not the parts of one
        has(carol, "Is it working?", "Device Parts") == "Is it working?"
        has(wrapped, "Backups are not available to you", "Coverage") == "Backups are not available to you"
        run.includes("not authorized") == true
        asked == "error: Field cannot be empty"
        rows(RUN, {jobName: JOB, userId: id("BOB")}).length == 0
    }
})

feature("who looks after the server from outside every household has Home Lab and nothing of a household", {
    when() {
        const read = name => ["HomeLab", "HomeLab/Status", "HomeLab/Server", "HomeLab/Storage"].map(path => page(name, path))
        const apps = name => page(name, "AppList", {mode: "qvt"})
        // with files of Ned's own, which have no page here
        doing("NED", () => ec.service.sync().name("org.moqui.resource.FileServices.get#UserDrives").call(), 0, "HomeLab")
        const ned = read("NED")
        return {
            ned,
            made: page("NED", "HomeLab/Sync/createAppPassword", {post: {householdPartyId: "", name: "Ned's phone", scope: "carddav"}}),
            kept: passwordsOf("NED"),
            ticked: lab("NED", "store#FirstStep", {stepKey: "keysKept", isDone: false}).error,
            others: ["Today", "HomeCommons", "Household"].map(path => page("NED", path).startsWith("error")).join(),
            apps: has(apps("NED"), "Home Lab", "Set up a household", "/Today", "/HomeCommons", "profileId=HOME"),
            gil: read("GIL").map(text => has(text, "My devices", "Signing in and pages", "Not in the backup", "not turned on", "What is on it", "for everyone in the household together")),
            ada: read("ADA").map(text => text.startsWith("error")).join(),
            adas: has(apps("ADA"), "Home Lab", "Set up a household")
        }
    },
    then({ned, made, kept, ticked, others, apps, gil, ada, adas}) {
        ned[0].includes("My apps and devices") == true
        ned[0].includes("Browsers, password and second step") == false
        ned[1].includes("Signing in and pages") == true
        ned[2].includes("Not in the backup") == true
        has(ned[3], "What is on it", "for everyone in the household together") == "What is on it"
        ned[3].includes("My files") == true
        ned.some(text => /JONES|\/Commons\/|Error rendering|Exception in render/.test(text)) == false
        made.startsWith("error") == false
        kept == "Ned's phone:carddav"
        ticked == null
        others == "true,true,true"
        apps == "Home Lab"
        gil[0].includes("not turned on") == false
        gil[1].includes("Signing in and pages") == true
        gil[2].includes("Not in the backup") == true
        gil[3] == "My devices,What is on it"
        // who runs the server and lives nowhere here still has no page of HOME but the one that makes a household
        ada == "true,true,true,true"
        adas == "Set up a household"
    }
})

feature("a first step that nobody but a person knows is ticked by who looks after the server, for all who do", {
    when() {
        const step = () => Array.from(lab("CAROL", "get#Server").steps).find(row => row.stepKey === "twoKnow")
        const denied = lab("BOB", "store#FirstStep", {stepKey: "twoKnow", isDone: true}).error
        const before = step()
        lab("CAROL", "store#FirstStep", {stepKey: "twoKnow", isDone: true})
        const ticked = step()
        const own = lab("CAROL", "store#FirstStep", {stepKey: "backup", isDone: true}).error
        lab("CAROL", "store#FirstStep", {stepKey: "twoKnow", isDone: false})
        return {denied, before, ticked, own, after: step()}
    },
    then({denied, before, ticked, own, after}) {
        denied.includes("PERMISSION_DENIED") == true
        before.isDone == false
        ticked.isDone == true
        ticked.note.includes("today at") == true
        own.includes("STEP_UNAVAILABLE") == true
        after.isDone == false
    }
})

feature("a backup that failed and a disk short of room are on the day of who looks after the server; a backup never turned on is not", {
    when() {
        const titles = (name, about) => {
            const {items, error} = lab(name, "get#TodayItems", {householdPartyId: id("JONES")})
            return (
                error ||
                Array.from(items, item => item.title)
                    .filter(title => title.includes(about))
                    .join()
            )
        }
        system(clearRuns)
        forget()
        const never = titles("CAROL", "backup")
        backupRan(2, {hasError: "Y", errors: "moqui: pg_dump exited with status 1"})
        // any disk is short of room where the conf calls it so
        const room = withConf("resource-watch@disk-warning", "0.01", () => [titles("CAROL", "disk"), titles("BOB", "disk")])
        return {never, room, carol: titles("CAROL", "backup"), bob: titles("BOB", "backup")}
    },
    then({never, room, carol, bob}) {
        never == ""
        carol == "The last backup did not go well"
        bob == ""
        /^The server's disk is nearly full: [\d.]+ GB left$/.test(room[0]) == true
        room[1] == ""
    }
})

feature("a password for a phone says what it opens, is for contacts alone when that is asked, and never for SFTP", {
    when() {
        const ask = (name, scope) => page("SAM", "HomeLab/Sync/createAppPassword", {post: {name, scope}})
        const made = [ask("Phone", "dav"), ask("Address book", "carddav")]
        const refused = ask("Files", "ssh")
        return {made, refused, sync: page("SAM", "HomeLab/Sync", {mode: "qvt"}), kept: passwordsOf("SAM"), bobs: page("BOB", "HomeLab/Sync")}
    },
    then({made, refused, sync, kept, bobs}) {
        made.some(text => text.startsWith("error")) == false
        refused.includes("not offered here") == true
        kept == "Address book:carddav,Phone:dav"
        has(sync, "of work too", "Contacts alone") == "of work too,Contacts alone"
        // what a device gets is listed whole, also what Bob has at work
        has(bobs, "HLB Consulting", "from home and from work alike") == "HLB Consulting,from home and from work alike"
    }
})

feature("a person has their own devices on the page, and ends no one else's", {
    when() {
        const devices = lab("SAM", "get#Devices")
        const own = Array.from(devices.deviceList || [])
        const phone = own.find(row => row.name === "Phone") || {}
        const carols = lab("CAROL", "get#Devices")
        lab("CAROL", "end#Device", {appPasswordId: phone.appPasswordId})
        const after = passwordsOf("SAM")
        lab("SAM", "end#Device", {appPasswordId: phone.appPasswordId})
        return {devices, own, carols, after, ended: passwordsOf("SAM"), page: page("SAM", "HomeLab/Devices")}
    },
    then({devices, own, carols, after, ended, page}) {
        devices.deviceKind == "computer"
        own.map(row => row.name).sort().join() == "Address book,Phone"
        Array.from(carols.deviceList).length == 0
        after == "Address book:carddav,Phone:dav"
        ended == "Address book:carddav"
        has(page, "Error rendering", "Exception in render") == ""
        has(page, "Address book", "My apps and devices") == "Address book,My apps and devices"
    }
})
