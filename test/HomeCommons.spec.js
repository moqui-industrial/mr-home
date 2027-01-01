// HOME's Commons at its real address, HomeCommons (plan/design-core-apps.md §6): BOSS's Tasks, Notes, Knowledge and Contacts in a household's
// request. Bob Jones is in both suites and organizes the Jones household; Carol lives there, Sam is a child of it, Nan has no sign-in and Gus is
// a guest; Pat moves out at the end, and Lee is of another household. What the services refuse by themselves is in the specs of mr-mantle.
// Run: ./moq test mr-home --spec HomeCommons
const {id, make, rows, system, organization, person, joins, doing, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HCO", call, login, signedInAgo})
const Access = () => ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const WORK = "mantle.work.effort.WorkEffort"
const TASKS = "mantle.work.TaskServices."
const COMMONS = "ironstone.commons."
const HOME = id("JONES")
// what the pages of a household never have: an address of BOSS's own apps
const BOSS_PATH = /\/q?apps\/(Commons|Comms|Projects|Sales|People)\b/
const KEYS = ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"]
const ids = {}

// a request of the person's to a page of HomeCommons, in their household
function page(name, path, parameters = {}, mode = null, method = null) {
    login(id(name), PASSWORD)
    try {
        const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml")
        if (mode) test.renderMode(mode)
        const householdPartyId = name === "LEE" ? id("SMITH") : HOME
        const {output, errorMessages} = test.render("apps/" + (path.startsWith("Household/") ? "" : "HomeCommons/") + path, {...(mode ? {lastStandalone: "true"} : {}), householdPartyId, ...parameters}, method)
        ec.message.clearErrors()
        return errorMessages.length ? "error: " + errorMessages.join(" | ") : String(output || "")
    } finally {
        ec.message.clearErrors()
        for (const key of KEYS) ec.user.context.remove(key)
        login("john.doe")
    }
}
const json = (name, path, parameters, method = null) => JSON.parse(page(name, path, parameters, null, method) || "{}")
// a service as one of them, called by a page of HomeCommons
const run = (name, service, parameters, home = name === "LEE" ? "SMITH" : "JONES") =>
    doing(
        name,
        () => {
            if (!Access().enterHousehold(id(home))) throw new Error(name + " is not in the household")
            return ec.service.sync().name(service).parameters(parameters).call()
        },
        0,
        "HomeCommons"
    )
// and as BOSS's Commons calls it, in their business
const atWork = (name, service, parameters) =>
    doing(name, () => {
        ec.artifactExecution.push("component://mr-boss/screen/Commons.xml", "AT_XML_SCREEN", "AUTHZA_VIEW", true)
        try {
            return ec.service.sync().name(service).parameters(parameters).call()
        } finally {
            ec.artifactExecution.pop()
        }
    })
// those of the texts that the page has
const has = (text, ...parts) => parts.filter(part => text.includes(part)).join()
const named = list => Array.from(list || [], row => row.workEffortName).sort().join()

spec({
    setupSpec() {
        system(() => {
            organization("JONES", true)
            organization("SMITH", true)
            for (const name of ["BOB", "CAROL", "SAM", "GUS", "LEE", "PAT"]) person(name, true)
            make("mantle.party.Party", {partyId: id("NAN"), partyTypeEnumId: "PtyPerson"})
            make("mantle.party.Person", {partyId: id("NAN"), firstName: "NAN", lastName: "Jones"})
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("NAN", "JONES", "Child", "CHILD")
            joins("GUS", "JONES", "Guest", "GUEST")
            joins("LEE", "SMITH", "Member", "ORGANIZER")
            make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id("BOB"), fromDate: 0})
        })
        // the household's pages, contacts and the rest
        const {isComplete, error} = run("BOB", "mantle.party.HouseholdServices.make#SharedThings", {organizationPartyId: HOME})
        if (!isComplete) throw new Error(error || "The household's things were not made")
    }
})

feature("a task is made for the household or for oneself, and is on the lists of who sees it", {
    when() {
        const add = (name, workEffortName, audience) => json(name, "Tasks/List/quickAdd", {workEffortName, audience}, "post")
        const quick = (name, parameters) => json(name, "QuickCreate/createTask", parameters, "post")
        const made = quick("BOB", {title: "HCO Fix the gate", audience: "household", assignToPartyId: id("NAN")})
        quick("CAROL", {title: "HCO Water plants", audience: "household"})
        quick("CAROL", {title: "HCO Gift for Bob", audience: "mine"})
        ids.gate = made.workEffortId
        const list = (name, key) => run(name, COMMONS + "TaskServices.find#TaskRows", {list: key})
        return {
            made,
            lists: ["mine", "private", "household", "anyone"].map(key => named(list("CAROL", key).rowList)),
            guest: Object.keys(list("GUS", "household").counts || {}).join(),
            guests: named(list("GUS", "mine").rowList),
            lee: named(list("LEE", "household").rowList),
            assignees: ["CAROL", "GUS"].map(name => Array.from(run(name, COMMONS + "TaskServices.search#Assignees", {}).optionList || [], row => row.label).join()),
            tui: page("CAROL", "Tasks/List", {list: "household"}, "tui")
        }
    },
    then({made, lists, guest, guests, lee, assignees, tui}) {
        made.messageInfos[0].link == "/qapps/HomeCommons/Tasks/TaskDetail?householdPartyId=" + HOME + "&workEffortId=" + made.workEffortId
        lists == ["HCO Gift for Bob", "HCO Gift for Bob", "HCO Fix the gate,HCO Water plants", "HCO Water plants"]
        guest == "mine,private,done"
        guests == ""
        lee == ""
        assignees == ["CAROL Jones,BOB Jones,NAN Jones,SAM Jones", "GUS Jones"]
        has(tui, "HCO Fix the gate", "NAN Jones", "Everyone in JONES HCO sees it", "Anyone can do these") == "HCO Fix the gate,NAN Jones,Everyone in JONES HCO sees it,Anyone can do these"
        has(tui, "Move to project", "Purpose") == ""
        BOSS_PATH.test(tui) == false
    }
})

feature("a task's page in HOME: who sees it, by its name and never its id, and somebody of the household to give it to", {
    when() {
        const detail = (name, workEffortId, more = {}, mode = "qvt") => page(name, "Tasks/TaskDetail", {workEffortId, ...more}, mode)
        const gate = detail("CAROL", ids.gate)
        const [own] = rows(WORK, {workEffortName: "HCO Gift for Bob"})
        // somebody else's, another household's and none are one answer
        const hidden = [["SAM", own.workEffortId], ["LEE", ids.gate], ["LEE", "HCO_NONE"]].map(([name, taskId]) => detail(name, taskId, {}, "tui"))
        page("CAROL", "Tasks/TaskDetail/changeStatus", {workEffortId: ids.gate, toStatusId: "WeInProgress"}, null, "post")
        const status = () => rows(WORK, {workEffortId: ids.gate})[0].statusId
        const working = status()
        const undoing = detail("CAROL", ids.gate, {canUndo: "Y"}, "tui")
        page("CAROL", "Tasks/TaskDetail/undoStatus", {workEffortId: ids.gate}, null, "post")
        const search = workEffortId => json("CAROL", "Tasks/TaskDetail/assigneeSearch", {workEffortId, term: ""})
        return {
            gate,
            undoing,
            statuses: [working, status()],
            own: detail("CAROL", own.workEffortId, {}, "tui"),
            search: [ids.gate, own.workEffortId].map(taskId => Array.from(search(taskId), row => row.label).join()),
            hidden
        }
    },
    then({gate, undoing, statuses, own, search, hidden}) {
        has(gate, "HCO Fix the gate", "Everyone in JONES HCO sees it", "NAN Jones") == "HCO Fix the gate,Everyone in JONES HCO sees it,NAN Jones"
        has(gate, "Log time", "Start timer", "Convert to request", "Move to project", ">" + ids.gate + "<", "to " + ids.gate) == ""
        BOSS_PATH.test(gate) == false
        statuses == ["WeInProgress", "WeInPlanning"]
        has(undoing, "Undo") == "Undo"
        has(own, "Only you see it") == "Only you see it"
        search == ["CAROL Jones,BOB Jones,GUS Jones,NAN Jones,SAM Jones", "CAROL Jones"]
        hidden.map(text => has(text, "This task is not available to you", "HCO Gift", "HCO Fix")) == Array(3).fill("This task is not available to you")
    }
})

feature("the household's task: a copy and a sub-task stay the household's, and who has it reads and writes its comments, a guest too", {
    when() {
        const post = (name, path, parameters) => json(name, path, parameters, "post")
        // for the guest, as nobody else is asked
        run("BOB", "mantle.work.WorkEffortServices.add#WorkEffortParty", {workEffortId: ids.gate, partyId: id("GUS"), roleTypeId: "Assignee"})
        const record = {recordEntity: WORK, recordId: ids.gate}
        const wrote = ["CAROL", "GUS"].map(name => post(name, "Chatter/logNote", {...record, body: "<p>From " + name + "</p>"}).messageInfos?.[0].type)
        const reads = name => {
            const text = page(name, "Chatter/timeline", {...record, kinds: "notes"})
            return has(text, "From CAROL", "From GUS", "Common")
        }
        const copied = json("CAROL", "Tasks/TaskDetail/Copy/copyItem", {workEffortId: ids.gate, title: "HCO Fix the door", copyParts: "people"}, "post")
        const [copy] = rows(WORK, {workEffortName: "HCO Fix the door"})
        const {subTaskId} = run("SAM", COMMONS + "TaskServices.add#SubTask", {workEffortId: ids.gate, workEffortName: "HCO Buy hinges"})
        return {
            wrote,
            reads: ["BOB", "GUS", "LEE"].map(reads),
            copied: JSON.stringify(copied),
            copy: copy && [copy.ownerPartyId, copy.organizationPartyId],
            copyPeople: copy && rows(WORK + "Party", {workEffortId: copy.workEffortId, roleTypeId: "Assignee"}).map(row => row.partyId).sort(),
            subTask: rows(WORK, {workEffortId: subTaskId})[0].ownerPartyId,
            mayCopy: ["CAROL", "GUS"].map(name => run(name, "ironstone.projects.WorkItemServices.get#WorkItemPage", {workEffortId: ids.gate, appRoot: "HomeCommons"}).may.copy)
        }
    },
    then({wrote, reads, copied, copy, copyPeople, subTask, mayCopy}) {
        wrote == ["success", "success"]
        reads == ["From CAROL,From GUS", "From CAROL,From GUS", ""]
        copied.includes(ids.gate) == false
        copy == [HOME, HOME]
        copyPeople == [id("GUS"), id("NAN")]
        subTask == HOME
        mayCopy == [true, false]
    }
})

feature("a household's task is deleted by who made it or an organizer, and one refused says it by its name", {
    when() {
        const remove = name => run(name, COMMONS + "TaskServices.delete#OwnTask", {workEffortId: ids.gate})
        const bulk = run("GUS", COMMONS + "TaskServices.bulk#Tasks", {action: "complete", workEffortIds: rows(WORK, {workEffortName: "HCO Water plants"})[0].workEffortId})
        const dialog = page("BOB", "Tasks/TaskDetail/Delete", {workEffortId: ids.gate}, "tui")
        return {
            sam: remove("SAM").error,
            bulk: bulk.message || bulk.error,
            dialog,
            convert: run("BOB", COMMONS + "TaskServices.convert#TaskToRequest", {workEffortId: ids.gate}).error,
            needs: page("BOB", "Tasks/TaskDetail", {workEffortId: ids.gate, peek: "true"}, "tui")
        }
    },
    then({sam, bulk, dialog, convert, needs}) {
        has(sam, "Only who made the task, or an organizer, deletes it") == "Only who made the task, or an organizer, deletes it"
        bulk.includes(rows(WORK, {workEffortName: "HCO Water plants"})[0].workEffortId) == false
        has(dialog, "HCO Fix the gate", ids.gate + " has") == "HCO Fix the gate"
        convert.includes("A household has no requests") == true
        has(needs, "HCO Fix the gate") == "HCO Fix the gate"
    }
})

feature("Notes are one's own, a child's too, and shared by a copy; the household's pages are its members' and no other space is there", {
    when() {
        const KNOWLEDGE = COMMONS + "KnowledgeServices."
        // a space of the business that everybody on the server may read
        const pages = Array.from(ec.entity.find("moqui.resource.wiki.WikiPage").condition("wikiSpaceId", "BOSSKB").disableAuthz().list())
        const {wikiPageId: noteId} = json("SAM", "Notes/createNote", {title: "HCO Secret plan", pageText: "# HCO Secret plan"}, "post")
        // the organizer, by its address
        const organizer = ["Notes/note", "Knowledge/page"].map(path => page("BOB", path, {wikiPageId: noteId}))
        const workPage = system(() => {
            call("org.moqui.resource.WikiServices.create#WikiSpace", {wikiSpaceId: "HCOW", description: "HCO work"})
            return call("org.moqui.resource.WikiServices.update#WikiPage", {wikiSpaceId: "HCOW", pageName: "Plan", pageText: "Plan"}).wikiPageId
        })
        const setups = ["BOB", "SAM", "GUS"].map(name => json(name, "Knowledge/setup"))
        const shared = json("SAM", "Notes/shareNote", {wikiPageId: noteId, toPageName: "HCO Plan"}, "post")
        const read = name => json(name, "Knowledge/page", {wikiPageId: shared.wikiPageId}).page
        return {
            organizer: organizer.map(text => has(text, "HCO Secret") + has(text, "error")),
            spaces: setups.map(({spaceList}) => (spaceList || []).map(space => space.description).join()),
            shared,
            mine: rows("moqui.resource.wiki.WikiPage", {wikiPageId: noteId})[0].wikiSpaceId,
            carol: read("CAROL"),
            others: ["GUS", "LEE"].map(name => page(name, "Knowledge/page", {wikiPageId: shared.wikiPageId}).includes("HCO Plan")),
            business: pages.length > 0 && page("BOB", "Knowledge/page", {wikiPageId: pages[0].wikiPageId}).startsWith("error"),
            refused: [
                run("BOB", KNOWLEDGE + "publish#Version", {wikiPageId: shared.wikiPageId}),
                run("BOB", KNOWLEDGE + "request#Review", {wikiPageId: shared.wikiPageId}),
                run("BOB", KNOWLEDGE + "create#Space", {wikiSpaceId: "HCOX", description: "HCO"}),
                run("BOB", "org.moqui.resource.WikiServices.update#WikiPage", {wikiSpaceId: "BOSSKB", pageName: "HCO Page", pageText: "Text"}),
                run("BOB", KNOWLEDGE + "move#Page", {wikiPageId: shared.wikiPageId, toWikiSpaceId: "BOSSKB"})
            ].map(({error}) => !!error),
            // what may be done with a page of the business that Bob changes at work
            may: (({canView, canUpdate, canDelete}) => [canView, canUpdate, canDelete])(
                run("BOB", "org.moqui.resource.WikiServices.get#WikiPageAccess", {wikiPageId: workPage})
            ),
            spaceList: Array.from(run("BOB", KNOWLEDGE + "get#SpaceList", {}).spaceList).length,
            tui: page("CAROL", "KnowledgeTui", {wikiPageId: shared.wikiPageId}, "tui"),
            notesTui: page("SAM", "NotesTui", {wikiPageId: noteId}, "tui"),
            importing: page("SAM", "PageImport", {}, "tui")
        }
    },
    then({organizer, spaces, shared, mine, carol, others, business, refused, may, spaceList, tui, notesTui, importing}) {
        organizer == ["error", "error"]
        spaces == ["Household pages", "Household pages", ""]
        shared.messageInfos[0].link == "/qapps/HomeCommons/Knowledge?householdPartyId=" + HOME + "&wikiPageId=" + shared.wikiPageId
        mine == "NOTES_" + id("SAM")
        [carol.title, carol.canUpdate] == ["HCO Secret plan", true]
        others == [false, false]
        business == true
        refused == [true, true, true, true, true]
        may == [false, false, false]
        spaceList == 0
        has(tui, "HCO Secret plan", "Publish", "Ask for a review") == "HCO Secret plan"
        has(notesTui, "HCO Secret plan", "Share with the household") == "HCO Secret plan,Share with the household"
        has(importing, "My notes (only you, and who runs this server)", "administrators") == "My notes (only you, and who runs this server)"
        BOSS_PATH.test(tui + notesTui + importing + JSON.stringify(carol)) == false
    }
})

feature("a guest, who keeps no notes or files here, is told so by the pages and offered none", {
    when() {
        const notes = json("GUS", "Notes/notes")
        const tui = (path, parameters = {}) => page("GUS", path, parameters, "tui")
        // a drive of their own from before, which takes nothing new
        const drive = {driveId: id("GUS_DRIVE"), driveName: "Old", driveKindEnumId: "RdkPersonal", ownerUserId: id("GUS"), rootLocation: "dbresource://hco/gus"}
        system(() => make("moqui.resource.ResourceDrive", drive))
        return {
            notes: [notes.canCreate, notes.noteList, notes.errors],
            list: tui("NotesTui"),
            forms: [tui("QuickCreate", {kind: "note"}), tui("QuickCreate", {kind: "file"}), tui("PageImport")],
            offers: ["GUS", "SAM"].map(name => run(name, "ironstone.home.TodayServices.get#NoteOffer", {}).offer),
            made: rows("moqui.resource.wiki.WikiSpace", {wikiSpaceId: "NOTES_" + id("GUS")}).length
        }
    },
    then({notes, list, forms, offers, made}) {
        notes == [false, [], undefined]
        const NO = "Your account keeps no new notes on this server."
        has(list, NO, "Create note") == NO
        has(forms[0], NO, "submit") == NO
        has(forms[1], "There is no place here where you may put a file.", "submit") == "There is no place here where you may put a file."
        has(forms[2], "There is no place here where you may add a page.", "submit") == "There is no place here where you may add a page."
        offers == [false, true]
        made == 0
    }
})

feature("Contacts: the household's people with what they share, the contacts it shares, and one's own that nobody else sees", {
    when() {
        const CONTACTS = COMMONS + "ContactServices."
        // Carol lets the household see her phone and email, Bob does not
        run("CAROL", "mantle.party.HouseholdServices.store#MemberSharing", {organizationPartyId: HOME, showsContact: "Y"})
        const own = json("BOB", "QuickCreate/createContact", {contactName: "HCO Mother", phone: "801 555 0101", emailAddress: "mother@example.com"}, "post")
        const doctor = json("CAROL", "QuickCreate/createContact", {contactName: "HCO Doctor", phone: "801 555 0102", forHousehold: "Y"}, "post")
        const list = (name, parameters = {}) =>
            Array.from(run(name, CONTACTS + "find#ContactRows", parameters).rowList)
                .map(row => row.name)
                .filter(name => /^HCO/.test(name))
                .sort()
        const people = name => Array.from(run(name, CONTACTS + "find#ContactRows", {scope: "household"}).rowList, row => row.name).sort().join()
        const shared = run("BOB", CONTACTS + "find#ContactRows", {}).scopeOptions.map(({text}) => text)
        const read = (name, partyId) => run(name, CONTACTS + "get#ContactRecord", {partyId}).record
        const change = (name, partyId, organizationName) => !run(name, CONTACTS + "update#Contact", {partyId, comments: "HCO"}).error
        const lists = {bob: list("BOB"), carol: list("CAROL"), household: people("BOB"), mine: list("CAROL", {scope: "mine"}), found: list("BOB", {text: "0102"})}
        const changes = [change("SAM", doctor.partyId), change("BOB", id("CAROL")), change("CAROL", own.partyId)]
        const carol = run("BOB", CONTACTS + "find#ContactRows", {scope: "household"}).rowList.find(row => row.partyId === id("CAROL"))
        const bob = run("CAROL", CONTACTS + "find#ContactRows", {scope: "household"}).rowList.find(row => row.partyId === id("BOB"))
        const member = page("BOB", "Contacts/ContactDetail", {partyId: id("CAROL")}, "tui")
        const doctors = page("BOB", "Contacts/ContactDetail", {partyId: doctor.partyId}, "tui")
        const contacts = page("BOB", "Contacts/List", {}, "tui")
        // shared once, however often it is asked for
        for (const again of [1, 2]) page("BOB", "Contacts/List/contactShare", {partyId: own.partyId}, null, "post")
        const related = run("BOB", CONTACTS + "add#ContactRelationship", {partyId: own.partyId, otherPartyId: id("BOB"), relationshipTypeEnumId: "PrtFriend", relationshipName: "Mum"})
        const relations = Array.from(run("BOB", CONTACTS + "get#ContactRecord", {partyId: own.partyId}).relationshipList).map(row => row.relationshipName)
        return {
            own,
            doctor,
            shared,
            lists,
            changes,
            carol,
            bob,
            member,
            doctors,
            contacts,
            after: list("CAROL"),
            related,
            relations,
            others: [read("CAROL", own.partyId), read("LEE", doctor.partyId), read("GUS", doctor.partyId)].map(record => record?.name || null),
            // the search finds HCO within a word too, as in another spec's names
            atWork: Array.from(atWork("BOB", CONTACTS + "find#ContactRows", {text: "HCO"}).rowList)
                .map(row => row.name)
                .filter(name => name.startsWith("HCO ")),
            refused: [
                run("BOB", COMMONS + "QuickCreateServices.create#Contact", {contactName: "HCO Directory", contactBookId: "DIRECTORY"}),
                run("BOB", CONTACTS + "store#ContactInfo", {partyId: id("CAROL"), kind: "email", emailAddress: "other@example.com"}),
                run("LEE", CONTACTS + "set#ContactBooks", {partyId: doctor.partyId, contactBookId: "HCO"}),
                run("BOB", "mantle.party.ContactBookServices.delete#Contact", {partyId: id("CAROL")})
            ].map(({error}) => error),
            deleted: run("SAM", "mantle.party.ContactBookServices.delete#Contact", {partyId: doctor.partyId})
        }
    },
    then({own, doctor, shared, lists, changes, carol, bob, member, doctors, contacts, after, related, relations, others, atWork, refused, deleted}) {
        own.messageInfos[0].link == "/qapps/HomeCommons/Contacts/ContactDetail?householdPartyId=" + HOME + "&partyId=" + own.partyId
        shared == ["All contacts", "Household", "Household contacts", "My contacts"]
        lists.bob == ["HCO Doctor", "HCO Mother"]
        lists.carol == ["HCO Doctor"]
        lists.household == "BOB Jones,CAROL Jones,GUS Jones,NAN Jones,SAM Jones"
        lists.mine == ["HCO Doctor"]
        lists.found == ["HCO Doctor"]
        // the shared one a child changes too; a member's page is theirs, and one's own nobody else's
        changes == [true, false, false]
        [carol.subtitle, bob.subtitle, bob.emailAddress, bob.phone] == ["Member", "Member", null, null]
        has(member, "CAROL Jones", "as far as they share them", "ContactTab_tasks", "ContactTab_requests", "ContactTab_consent", "Link to a directory party") ==
            "CAROL Jones,as far as they share them,ContactTab_tasks"
        has(doctors, "HCO Doctor", "Everyone in the household sees this contact.", id("BOB"), "Merge with") == "HCO Doctor,Everyone in the household sees this contact.,Merge with"
        has(contacts, "HCO Mother", "Find duplicates", "Directory", "Household contacts") == "HCO Mother,Household contacts"
        BOSS_PATH.test(member + doctors + contacts) == false
        after == ["HCO Doctor", "HCO Mother"]
        !related.error
        relations == ["Mum"]
        others == [null, null, null]
        atWork == ["HCO Mother"]
        refused.every(Boolean)
        refused.some(text => text.includes(id("CAROL"))) == false
        deleted.removed == true
    }
})

feature("a contact's notes, messages and files are its household's or its owner's, and a person's page has what they share alone", {
    when() {
        const CONTACTS = COMMONS + "ContactServices."
        const TIMELINE = "mantle.party.CommunicationServices.get#RecordTimeline"
        const {partyId: plumber} = json("CAROL", "QuickCreate/createContact", {contactName: "HCO Pipes", forHousehold: "Y"}, "post")
        const {partyId: dentist} = json("CAROL", "QuickCreate/createContact", {contactName: "HCO Dentist"}, "post")
        // mail is filed on every party that has its addresses, and a colleague writes on a contact, as Carol is one at work too
        system(() => {
            make("mantle.party.PartyRole", {partyId: id("CAROL"), roleTypeId: "Contact"})
            const mail = (name, fromPartyId, toPartyId) =>
                make("mantle.party.communication.CommunicationEvent", {communicationEventId: id(name), communicationEventTypeId: "Email", statusId: "CeSent",
                    subject: "HCO " + name, fromPartyId, toPartyId, entryDate: ec.user.nowTimestamp})
            mail("QUOTE", plumber, id("CAROL"))
            mail("ORDER", id("CAROL"), id("PAT"))
            ec.resource.script("component://mr-mantle/service/mantle/record/RecordNotes.js").create("mantle.party.Party", id("CAROL"), {body: "HCO Colleague"})
            const start = Date.now() + 86400000
            const event = (name, more) =>
                make(WORK, {workEffortId: id(name), workEffortTypeEnumId: "WetEvent", workEffortName: "HCO " + name, statusId: "WeApproved", ownerPartyId: id("SAM"),
                    estimatedStartDate: start, estimatedCompletionDate: start + 3600000, ...more})
            event("SECRET", {})
            event("GAME", {})
            make(WORK + "Party", {workEffortId: id("GAME"), partyId: id("BOB"), roleTypeId: "Attendee", fromDate: 0})
        })
        run("CAROL", CONTACTS + "store#ContactNote", {partyId: plumber, noteText: "HCO Rings twice"})
        const record = (name, partyId) => run(name, CONTACTS + "get#ContactRecord", {partyId})
        const notes = (name, partyId) => Array.from(record(name, partyId).noteList || [], note => note.noteText).join()
        const mails = name =>
            Array.from(run(name, TIMELINE, {recordEntityName: "mantle.party.Party", recordId: plumber, kinds: "messages"}).entryList, entry => entry.title).join()
        const ofPerson = {recordEntityName: "mantle.party.Party", recordId: id("CAROL")}
        const tabs = partyId => has(page("BOB", "Contacts/ContactDetail", {partyId}, "tui"), "ContactTab_activity", "ContactTab_files", "ContactTab_calendar")
        return {
            notes: [notes("BOB", plumber), notes("BOB", id("CAROL")), notes("CAROL", id("CAROL"))],
            mails: ["CAROL", "BOB"].map(mails),
            person: [
                run("BOB", TIMELINE, ofPerson),
                run("BOB", "ironstone.shared.ChatterServices.log#Note", {...ofPerson, body: "HCO At home"}),
                run("CAROL", "ironstone.shared.RecordFilesServices.get#RecordFiles", ofPerson)
            ].map(({error, visible}) => error || visible === false),
            colleague: Array.from(atWork("BOB", CONTACTS + "get#ContactRecord", {partyId: id("CAROL")}).noteList || [], note => note.noteText).join(),
            calendar: Array.from(run("BOB", CONTACTS + "get#ContactActivity", {partyId: id("SAM"), tab: "calendar"}).eventList, event => event.title).join(),
            tabs: [plumber, id("CAROL")].map(tabs),
            // one's own stays one's own, and what is shared stays in the household's book
            pair: run("CAROL", CONTACTS + "get#ComparePair", {partyId: dentist, otherPartyId: plumber}),
            leaves: run("SAM", CONTACTS + "set#ContactBooks", {partyId: plumber, contactBookId: rows("mantle.party.HouseholdProfile", {organizationPartyId: HOME})[0].contactBookId, remove: true}).error,
            gone: run("CAROL", CONTACTS + "get#ComparePair", {partyId: dentist, otherPartyId: "HCO_NONE"}).error,
            plumber
        }
    },
    then({notes, mails, person, colleague, calendar, tabs, pair, leaves, gone, plumber}) {
        notes == ["HCO Rings twice", "", ""]
        mails == ["HCO QUOTE", ""]
        person.every(Boolean)
        colleague == "HCO Colleague"
        calendar == "HCO GAME"
        tabs == ["ContactTab_activity,ContactTab_files,ContactTab_calendar", "ContactTab_calendar"]
        [pair.canMerge, pair.reason] == [false, "What you wrote about your own contact stays yours: share a copy of it with the household instead"]
        leaves == "A contact that the household shares stays in its book: delete it instead"
        has(gone, "This contact is not available", "HCO_NONE") == "This contact is not available"
    }
})

feature("a file of contacts goes into one's own book or the household's, as a job too", {
    when() {
        const CONTACTS = COMMONS + "ContactServices."
        const book = rows("mantle.party.HouseholdProfile", {organizationPartyId: HOME})[0].contactBookId
        // Carol has one of them among her own already, which is no reason to leave it out of the household's
        json("CAROL", "QuickCreate/createContact", {contactName: "HCO Roofer Imported"}, "post")
        const imports = (name, importId, contactBookId, background, company) => {
            const folder = "dbresource://ironstone/ContactImport/" + id(name) + "/" + importId
            const text = "First Name,Last Name,E-mail Address,Company\r\nHCO " + importId + ",Imported," + importId + "@example.com," + (company || "") + "\r\n"
            const draft = {importId, fileExt: "csv", fileKind: "csv", presetId: "outlook", rowCount: 1, status: "options", options: {contactBookId, duplicatePolicy: "skip"}}
            system(() => {
                ec.resource.getLocationReference(folder + "/source.csv").putText(text)
                ec.resource.getLocationReference(folder + "/draft.json").putText(JSON.stringify(draft))
            })
            return run(name, CONTACTS + "run#Import", {importId, background}).error || ""
        }
        const errors = [imports("CAROL", "Plumber", book, true), imports("CAROL", "Friend", null, false), imports("GUS", "Neighbor", book, false), imports("CAROL", "Roofer", book, false, "HCO Roofs Imported")]
        ec.factory.waitWorkerPoolEmpty(600)
        const names = name => Array.from(run(name, CONTACTS + "find#ContactRows", {text: "Imported"}).rowList, row => row.name).sort()
        return {errors, carol: names("CAROL"), bob: names("BOB"), gus: names("GUS")}
    },
    then({errors, carol, bob, gus}) {
        [errors[0], errors[1], errors[3]] == ["", "", ""]
        errors[2].length > 0
        carol == ["HCO Friend Imported", "HCO Plumber Imported", "HCO Roofer Imported", "HCO Roofer Imported", "HCO Roofs Imported"]
        // the company of a shared contact is the household's too
        bob == ["HCO Plumber Imported", "HCO Roofer Imported", "HCO Roofs Imported"]
        gus == []
    }
})

feature("a task whose person moved out is under Needs someone, and is given to somebody else on its page", {
    when() {
        system(() => joins("PAT", "JONES", "Member", "MEMBER"))
        const {workEffortId} = json("BOB", "QuickCreate/createTask", {title: "HCO Oil the lock", audience: "household", assignToPartyId: id("PAT")}, "post")
        const [{householdMemberId}] = rows("mantle.party.HouseholdMember", {partyId: id("PAT")})
        const {error} = run("BOB", "mantle.party.HouseholdServices.end#Member", {organizationPartyId: HOME, householdMemberId, endReason: "Moved out"})
        const people = () => page("BOB", "Household/People/List", {}, "qvt")
        const before = people()
        page("BOB", "Tasks/TaskDetail/changePerson", {workEffortId, partyId: id("CAROL"), roleTypeId: "Assignee"}, null, "post")
        const mine = run("CAROL", COMMONS + "TaskServices.find#TaskRows", {list: "mine"}).rowList
        return {workEffortId, error, before, after: people(), mine: named(mine)}
    },
    then({workEffortId, error, before, after, mine}) {
        !error
        has(before, "Needs someone", "HCO Oil the lock", "/qapps/HomeCommons/Tasks/TaskDetail?", "workEffortId=" + workEffortId).split(",").length == 4
        has(after, "Needs someone") == ""
        mine.includes("HCO Oil the lock") == true
    }
})
