// What HOME leaves out of the screens it mounts from IronStone BOSS and from the framework's Comms, and its words in them
// (screen/Shared/MountPolicy.js; docs/ui/Qvt-Client.md of mr-moqui, "Parts and words of a mounted screen"). BOSS's screens are under a
// root of the test with the policy of an app of HOME, as john.doe on BOSS's demo data; each is rendered once in a mode here. Bob Jones is in
// both suites, for what BOSS adds to Chat, and has a household.
// Run: ./moq test mr-home --spec HomeMounts
const {id, make, opens, system, organization, person, joins, doing: under, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HMO", call, login, signedInAgo})
const Policy = () => ec.resource.script("component://mr-home/screen/Shared/MountPolicy.js")
const Mount = () => ec.resource.script("component://framework/service/org/moqui/ui/ScreenMount.js")
const TEST_ROOT = "component://mr-home/test/screen/HomeMountTest.xml"
const COMMONS = "component://mr-boss/screen/Commons.xml"
const TASK = "mantle.work.effort.WorkEffort"
// a task of john.doe's on the record of a contact
let taskId

function answer(root, path, parameters, mode, method = null) {
    const test = ec.screen.makeTest().rootScreen(root)
    if (mode) test.renderMode(mode)
    const {output, errorMessages} = test.render(path, {...(mode ? {lastStandalone: "true"} : {}), ...parameters}, method)
    ec.message.clearErrors()
    if (errorMessages.length) throw new Error(path + ": " + errorMessages.join(" | "))
    return String(output || "")
}
const json = (root, path, parameters) => JSON.parse(answer(root, path, parameters))
const posted = (path, parameters) => JSON.parse(answer(TEST_ROOT, path, parameters, null, "post") || "{}")
// the text of a page as a person reads it
const plain = html =>
    html
        .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, " ")
const textOf = (path, parameters) => plain(answer(TEST_ROOT, path, parameters, "html"))
// those of the texts that the page has
const has = (text, ...parts) => parts.filter(part => text.includes(part)).join()
// something done as a person, and their own request to a path of the server
function doing(name, body) {
    login(id(name), PASSWORD)
    try {
        return body()
    } finally {
        for (const key of ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"]) ec.user.context.remove(key)
        login("john.doe")
    }
}
const as = (name, path) => doing(name, () => json("component://webroot/screen/webroot.xml", path))

spec({
    setupSpec() {
        system(() => {
            for (const artifactGroupId of ["BOSS_COMMONS", "HOME_COMMONS"]) opens(artifactGroupId, TEST_ROOT)
            // the test's Comms root in place of HOME's own, which opens by this group
            opens("HOME_COMMS", "component://mr-home/test/screen/HomeCommsTest.xml")
            organization("JONES", true)
            for (const name of ["BOB", "CAROL"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id("BOB"), fromDate: 0})
            taskId = call("ironstone.commons.TaskServices.quickAdd#Task", {workEffortName: "HMO Buy milk"}).workEffortId
            make(TASK + "Record", {workEffortId: taskId, recordEntityName: "mantle.party.Party", recordId: "ORG_ACME_BA"})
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
        // the words of the statuses are taken by the status of a row, and those of the records that a search finds by their document
        const unknown = [...names].filter(name => !asked.has(name) && !/^(We|Mantle)[A-Z]/.test(name))
        const has = (entity, conditions) => !!ec.entity.find(entity).condition(conditions).disableAuthz().one()
        const missing = [...names].filter(
            name =>
                (/^We[A-Z]/.test(name) && !has("moqui.basic.StatusItem", {statusId: name})) ||
                (/^Mantle[A-Z]/.test(name) && !has("moqui.entity.document.DataDocument", {dataDocumentId: name}))
        )
        // a longer text is never translated (MAX_ORIGINAL of crates/moqui-core/src/l10n.rs)
        const long = policies.flatMap(({words}) => Object.keys(words).filter(name => words[name].length > 255))
        return {size: names.size, unknown, missing, long}
    },
    then({size, unknown, missing, long}) {
        size > 25
        unknown == []
        missing == []
        long == []
    }
})

feature("Tasks and a task: HOME's words for the statuses, and nothing of projects, requests and time", {
    when() {
        const list = answer(TEST_ROOT, "Tasks/List", {}, "tui")
        // one of a project, that serves a request: BOSS's Commons has both on its page
        const workEffortId = "IRON-7"
        const {factGroups, records} = system(() => call("ironstone.projects.WorkItemServices.get#WorkItemPage", {workEffortId, appRoot: "Commons"}))
        const project = Array.from(factGroups).flatMap(({facts}) => Array.from(facts)).find(({field}) => field === "project")
        const request = Array.from(records).find(({recordEntityName}) => recordEntityName === "mantle.request.Request")
        return {list, task: answer(TEST_ROOT, "Tasks/TaskDetail", {workEffortId}, "qvt"), project: project.text, request: request.recordId}
    },
    then({list, task, project, request}) {
        has(list, "To do", "WeInPlanning,WeApproved") == "To do,WeInPlanning,WeApproved"
        has(list, "Move to project", "Linked record id", "Est / rem", "In Planning") == ""
        has(task, "Working on it") == "Working on it"
        project.length > 3
        request == "BOSS_DEMO_PREQ_IRON1"
        has(task, "Log time", "Start timer", project, request) == ""
    }
})

feature("Commons' tasks of the household: a sub-task is the household's from the start, and who made a task deletes it", {
    when() {
        const {enterHousehold} = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
        const run = (name, service, parameters) =>
            under(name, () => {
                if (!enterHousehold(id("JONES"))) throw new Error(name + " is not in the household")
                return ec.service.sync().name(service).parameters(parameters).call()
            })
        const commons = "ironstone.commons.TaskServices."
        const {workEffortId} = run("BOB", "mantle.work.TaskServices.create#SimpleTask", {workEffortName: "HMO Tidy up", ownerPartyId: id("JONES")})
        const {subTaskId} = run("CAROL", commons + "add#SubTask", {workEffortId, workEffortName: "HMO Books"})
        const row = ec.entity.find(TASK).condition("workEffortId", subTaskId).disableAuthz().one()
        const [listed] = Array.from(run("CAROL", commons + "decorate#TaskRows", {taskList: [ec.entity.find(TASK).condition({workEffortId}).disableAuthz().one()]}).rowList)
        return {
            owner: row.ownerPartyId,
            canUpdate: listed.canUpdate,
            deleted: [run("CAROL", commons + "delete#OwnTask", {workEffortId: subTaskId}), run("CAROL", commons + "delete#OwnTask", {workEffortId})].map(({error}) => error ?? "")
        }
    },
    then({owner, canUpdate, deleted}) {
        owner == id("JONES")
        canUpdate == true
        deleted[0] == ""
        deleted[1].includes("Only who made the task, or an organizer, deletes it")
    }
})

feature("a task moved to another status: the message, the history, its card and a contact's tasks have HOME's words", {
    when() {
        const {messageInfos} = posted("Tasks/List/moveTaskStatus", {workEffortId: taskId, toStatusId: "WeInProgress"})
        const {entryList} = json(TEST_ROOT, "Chatter/timeline", {recordEntity: TASK, recordId: taskId, kinds: "changes"})
        const card = root => json(root, "Chatter/recordCard", {recordEntity: TASK, recordId: taskId}).status.label
        const edit = ec.resource.script("component://mr-boss/service/ironstone/projects/WorkItemEdit.js")
        const row = {field: "status", label: "Status", value: "WeComplete", valueText: "Complete", changedByName: "Bob Jones", changedDate: ec.user.nowTimestamp}
        return {
            moved: messageInfos[0].message,
            changes: entryList.map(({changesHtml}) => changesHtml).join(" "),
            cards: [TEST_ROOT, COMMONS].map(card),
            conflict: edit.notSavedText(edit.inWords([row], () => "Done")),
            contact: answer(TEST_ROOT, "Contacts/ContactDetail", {partyId: "ORG_ACME_BA", tab: "tasks"}, "tui")
        }
    },
    then({moved, changes, cards, conflict, contact}) {
        moved == "HMO Buy milk: Working on it"
        has(changes, "To do → Working on it", "In Planning") == "To do → Working on it"
        cards == ["Working on it", "In Progress"]
        conflict.includes("Status (Bob Jones set Done at ")
        has(contact, "HMO Buy milk", "Working on it", "In Progress") == "HMO Buy milk,Working on it"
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
        has(newDrive, "New drive") == "New drive"
        has(newDrive, "Add mirror", "Records", "Storage", "More options") == ""
    }
})

feature("a file in a terminal and Make a page: the links stay in the app, and a page goes to the notes or to the space it was opened from", {
    when() {
        const driveId = system(() => call("org.moqui.resource.FileServices.ensure#PersonalDrive", {})).driveId
        posted("Files/saveText", {driveId, path: "", name: "hmo shopping.txt", text: "Milk"})
        const spaces = wikiSpaceId => /"name":"wikiSpaceId".*?"options":(\[.*?\])/.exec(answer(TEST_ROOT, "PageImport", {wikiSpaceId}, "tui"))
        const file = answer(TEST_ROOT, "FilesTui", {drive: driveId, file: "hmo shopping.txt"}, "tui")
        return {
            file,
            links: Array.from(file.matchAll(/"text":"(Back to the folder|Download)","url":"([^?"]*)/g), ([, text, url]) => text + " " + url),
            spaces: [null, "BOSSKB"].map(from => JSON.parse(spaces(from)[1]).map(({value}) => value).join())
        }
    },
    then({file, links, spaces}) {
        has(file, "Milk") == "Milk"
        links == ["Back to the folder /Files", "Download /Files/download"]
        spaces == ["NOTES_EX_JOHN_DOE", "NOTES_EX_JOHN_DOE,BOSSKB"]
    }
})

feature("Contact books in a household: it is the one organization, and a shared book is its own", {
    when() {
        return doing("BOB", () => {
            const householdPartyId = id("JONES")
            const page = answer(TEST_ROOT, "Settings/ContactBooks", {householdPartyId}, "html")
            // what the form posts
            const [, ownerPartyId] = /name="ownerPartyId"[^>]*value="([^"]*)"/.exec(page) || []
            answer(TEST_ROOT, "Settings/ContactBooks/createBook", {householdPartyId, contactBookName: "HMO Family", visibilityEnumId: "CbvShared", ownerPartyId}, null, "post")
            const book = ec.entity.find("mantle.party.contact.ContactBook").condition("contactBookName", "HMO Family").disableAuthz().one()
            return {page: plain(page), owner: book?.organizationPartyId}
        })
    },
    then({page, owner}) {
        has(page, "Household JONES HMO", "Organization") == "Household JONES HMO"
        owner == id("JONES")
    }
})

feature("Mail: no requests, no mailboxes or accounts of several people, and nothing on the records of customers", {
    when() {
        const inbox = [
            [TEST_ROOT, "CommsInbox"],
            ["component://mr-boss/screen/Comms.xml", "Inbox"]
        ].map(([root, name]) => json(root, name + "/Mail/inboxData", {mountedApp: "HomeComms"}))
        const emailAccountId = system(() => call("org.moqui.mail.EmailClientServices.create#EmailAccount", {
            accountKindEnumId: "EakExternal", emailAddress: "john.hmo@example.com", storeHost: "imap.example.com", smtpHost: "smtp.example.com"
        }).emailAccountId)
        const step = name => textOf("CommsSettings/MailAccounts/Add/" + name, {mountedApp: "HomeComms", emailAccountId})
        return {
            inbox: inbox.map(({mailboxesAvailable, recordsAvailable, hide}) => [mailboxesAvailable, recordsAvailable, !!hide?.mailRequests]),
            address: step("Address"),
            options: step("Options")
        }
    },
    then({inbox, address, options}) {
        inbox == [[false, true, true], [true, true, false]]
        has(address, "Just mine", "Shared") == "Just mine"
        has(options, "Personal: my own address", "Shared", "Put mail on") == "Personal: my own address"
    }
})

feature("Settings: no SFTP, and no reply of its own for the people of an organization", {
    when() {
        return {
            sync: textOf("Settings/Sync", {mountedApp: "HomeLab"}),
            away: textOf("CommsSettings/OutOfOffice", {mountedApp: "HomeComms"})
        }
    },
    then({sync, away}) {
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
