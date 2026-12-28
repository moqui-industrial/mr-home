// What HOME leaves out of the screens it mounts from IronStone BOSS and from the framework's Comms, and its words in them
// (screen/Shared/MountPolicy.js; docs/ui/Qvt-Client.md of mr-moqui, "Parts and words of a mounted screen"). BOSS's screens are under a
// root of the test with the policy of an app of HOME, as john.doe on BOSS's demo data; each is rendered once here. Bob Jones is in
// both suites, for what BOSS adds to Chat.
// Run: ./moq test mr-home --spec HomeMounts
const {id, make, system, organization, person, joins, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HMO", call, login, signedInAgo})
const Policy = () => ec.resource.script("component://mr-home/screen/Shared/MountPolicy.js")
const Mount = () => ec.resource.script("component://framework/service/org/moqui/ui/ScreenMount.js")
const TEST_ROOT = "component://mr-home/test/screen/HomeMountTest.xml"
const COMMONS = "component://mr-boss/screen/Commons.xml"

function answer(root, path, parameters, mode) {
    const test = ec.screen.makeTest().rootScreen(root)
    if (mode) test.renderMode(mode)
    const {output, errorMessages} = test.render(path, {...(mode ? {lastStandalone: "true"} : {}), ...parameters}, null)
    ec.message.clearErrors()
    if (errorMessages.length) throw new Error(path + ": " + errorMessages.join(" | "))
    return String(output || "")
}
const json = (root, path, parameters) => JSON.parse(answer(root, path, parameters))
// the text of a page as a person reads it
const textOf = (path, parameters) =>
    answer(TEST_ROOT, path, parameters, "html")
        .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, " ")
// those of the texts that the page has
const has = (text, ...parts) => parts.filter(part => text.includes(part)).join()
// a person's own request to a path of the server
function as(name, path) {
    login(id(name), PASSWORD)
    try {
        return json("component://webroot/screen/webroot.xml", path)
    } finally {
        for (const key of ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"]) ec.user.context.remove(key)
        login("john.doe")
    }
}

spec({
    setupSpec() {
        system(() => {
            const screen = {artifactTypeEnumId: "AT_XML_SCREEN", inheritAuthz: "Y"}
            make("moqui.security.ArtifactGroupMember", {...screen, artifactGroupId: "BOSS_COMMONS", artifactName: TEST_ROOT})
            // the test's Comms root in place of HOME's own, which opens by this group
            const artifactName = "component://mr-home/test/screen/HomeCommsTest.xml"
            make("moqui.security.ArtifactGroupMember", {...screen, artifactGroupId: "HOME_COMMS", artifactName})
            organization("JONES", true)
            for (const name of ["BOB", "CAROL"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id("BOB"), fromDate: 0})
        })
    }
})

feature("a policy hides and renames; what is not a map of a root's is none", {
    when() {
        const had = ec.context.mountPolicy
        const states = [null, "hide", {hide: "taskTime"}, {hide: ["taskTime", ""], words: {WeComplete: "Done", WeOnHold: " "}}].map(policy => {
            ec.context.put("mountPolicy", policy)
            const {mounted, hide, words} = Mount().state()
            return [mounted, Object.keys(hide).join(), JSON.stringify(words)].join(" ")
        })
        const rows = [{statusId: "WeComplete", text: "Complete"}, {statusId: "WeOnHold", text: "On hold"}]
        const named = Array.from(Mount().named(rows, "statusId", "text"), row => row.text).join()
        ec.context.put("mountPolicy", had ?? null)
        return {states, named}
    },
    then({states, named}) {
        states[0] == "false  {}"
        states[1] == "false  {}"
        states[3] == 'true taskTime {"WeComplete":"Done"}'
        named == "Done,On hold"
    }
})

feature("every part and word of HOME's policy is asked for by a screen", {
    when() {
        const texts = []
        const read = place => {
            if (place.isDirectory()) for (const entry of place.getDirectoryEntries()) read(entry)
            else if (/\.(xml|qvue)$/.test(place.getFileName())) texts.push(place.getText())
        }
        for (const place of [
            "mr-boss/screen/Commons",
            "mr-boss/screen/Shared",
            "mr-boss/template",
            "mr-boss/screen-extend/basic-comms",
            "basic-comms/screen"
        ])
            read(ec.resource.getLocationReference("component://" + place))
        const asked = new Set()
        for (const text of texts) {
            for (const [, name] of text.matchAll(/\b(?:hide|words)\.(\w+)/g)) asked.add(name)
            for (const [, name] of text.matchAll(/\bword\(\s*'(\w+)'/g)) asked.add(name)
            for (const [, names] of text.matchAll(/const \{([\w, ]+)\} = [^\n]*\bhide\n/g)) for (const name of names.split(", ")) asked.add(name)
        }
        const policies = Policy().apps.map(app => Policy().policyOf(app))
        const names = new Set(policies.flatMap(({hide, words}) => [...hide, ...Object.keys(words)]))
        // the words of the statuses are taken by the status of a row
        const unknown = [...names].filter(name => !asked.has(name) && !/^We[A-Z]/.test(name))
        const statuses = [...names].filter(name => /^We[A-Z]/.test(name))
        const missing = statuses.filter(statusId => !ec.entity.find("moqui.basic.StatusItem").condition({statusId}).disableAuthz().one())
        return {size: names.size, unknown, missing}
    },
    then({size, unknown, missing}) {
        size > 25
        unknown == []
        missing == []
    }
})

feature("Tasks and a task: HOME's words for the statuses, and nothing of projects, requests and time", {
    when() {
        const list = answer(TEST_ROOT, "Tasks/List", {}, "tui")
        return {list, task: textOf("Tasks/TaskDetail", {workEffortId: "BOSS_DEMO_TASK"})}
    },
    then({list, task}) {
        has(list, "To do", "WeInPlanning,WeApproved") == "To do,WeInPlanning,WeApproved"
        has(list, "Move to project", "Linked record id", "Est / rem", "In Planning") == ""
        has(task, "To do") == "To do"
        has(task, "Log time", "Start timer", "Project", "Request") == ""
    }
})

feature("Contacts and a contact: no directory, no duplicates, no requests or consent", {
    when() {
        return {list: textOf("Contacts", {find: "Y"}), contact: answer(TEST_ROOT, "Contacts/ContactDetail", {partyId: "ORG_ACME_BA"}, "qvt")}
    },
    then({list, contact}) {
        has(list, "My contacts") == "My contacts"
        has(list, "Directory", "Find duplicates") == ""
        has(contact, "Overview", "Bob") == "Overview,Bob"
        has(contact, "Requests", "Consent", "Link to a directory") == ""
    }
})

feature("Files, Pages and the calendar tell their pages what to leave out, and BOSS's own root leaves nothing out", {
    when() {
        const both = (path, read) => [TEST_ROOT, COMMONS].map(root => read(json(root, path, {mountPolicy: "{hide: ['fileRecords']}"})))
        return {
            drives: both("Files/filesData", ({driveList, recordsDriveId}) => driveList.some(drive => drive.isRecords) + " " + !!recordsDriveId),
            pages: both("Knowledge/setup", ({hide}) => !!hide.pageReview && !!hide.pageSpaces),
            rooms: both("Calendar/calendarSetup", ({hide}) => !!hide.calendarRooms),
            newDrive: textOf("Files/Drives")
        }
    },
    then({drives, pages, rooms, newDrive}) {
        drives == ["false false", "true true"]
        pages == [true, false]
        rooms == [true, false]
        has(newDrive, "More options") == "More options"
        has(newDrive, "Add mirror", "Records") == ""
    }
})

feature("Settings: the household as text, and no reply of its own for the people of an organization", {
    when() {
        return {
            books: textOf("Settings/ContactBooks"),
            sync: textOf("Settings/Sync", {mountedApp: "HomeLab"}),
            away: textOf("CommsSettings/OutOfOffice", {mountedApp: "HomeComms"})
        }
    },
    then({books, sync, away}) {
        has(books, "Household", "Organization") == "Household"
        sync.indexOf("Android") < sync.indexOf("Mac")
        has(sync, "SFTP") == ""
        has(away, "Everyone who writes") == "Everyone who writes"
        has(away, "inside the organization") == ""
    }
})

feature("what BOSS adds to a message in Chat for its own work shows in BOSS's Comms, and not in HOME's", {
    when() {
        const names = (name, path) => as(name, "extItems/" + path).actions.map(action => action.name)
        const {hide, words} = as("BOB", "apps/HomeComms/Chat/chatData").mount
        const home = names("BOB", "apps/HomeComms/Chat")
        // Carol has HOME alone, so what BOSS withholds from its own people by a deny is not withheld from her
        const carol = names("CAROL", "apps/HomeComms/Chat")
        return {home, carol, work: names("BOB", "apps/Comms/Chat"), publicRooms: hide.publicRooms, chatStart: words.chatStart}
    },
    then({home, carol, work, publicRooms, chatStart}) {
        home.includes("boss.createTask")
        home.includes("boss.createRequest") == false
        carol.includes("maintenance.reportProblem") == false
        work.includes("boss.createRequest")
        publicRooms == true
        chatStart.startsWith("Message somebody") == true
    }
})
