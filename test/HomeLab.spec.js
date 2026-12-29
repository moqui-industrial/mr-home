// Home Lab (plan/design-core-apps.md §10; service/ironstone/home/HomeLab.js): what a person has of their own devices, what each reads of whether the server
// works, and that its backups and first steps are for who looks after it, which no place in a household gives. Bob Jones organizes the household,
// Carol lives there and looks after the server, Ann, an administrator of the framework, does too, Sam is a child, and Gus a guest.
// Run: ./moq test mr-home --spec HomeLab
const {id, make, rows, system, organization, person, joins, doing, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HLB", call, login, signedInAgo})
const LAB = "ironstone.home.HomeLabServices."
const JOB = "backup_EmbeddedDatabase_daily"
const RUN = "moqui.service.job.ServiceJobRun"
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
            for (const name of ["BOB", "CAROL", "ANN", "SAM", "GUS"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("ANN", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("GUS", "JONES", "Guest", "GUEST")
            make("moqui.security.UserGroupMember", {userGroupId: "HOME_LAB_OPERATORS", userId: id("CAROL"), fromDate: 0})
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
            make("moqui.security.UserGroupMember", {userGroupId: "ADMIN", userId: id("ANN"), fromDate: 0})
            clearRuns()
        })
        forget()
    },
    cleanupSpec() {
        system(clearRuns)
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
        Array.from(never.backup.notIncluded).length == 4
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
        has(wrapped, "Backups are not available to you", "Coverage") == "Backups are not available to you"
        run.includes("not authorized") == true
        asked == "error: Field cannot be empty"
        rows(RUN, {jobName: JOB, userId: id("BOB")}).length == 0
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
