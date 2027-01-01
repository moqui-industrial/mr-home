// Two relatives are guests of a household for its reunion (plan/design-core-apps.md §4.3, §13.3, §16.3). Bob Jones organizes Jones
// Household, where Carol and the child Sam live. He invites his brother Dan to a chat room, a folder of the household's files, an event and
// a task, until a day, and his sister Dot to the room and the event. Each makes an account by a link and takes part. Everything here has
// the word Reunion in its name, and a guest finds what they were invited to and nothing else: on the pages, in a search, at an address they
// type, and on their phone. Dan's time ends by its last day and Dot's by Bob, and all of it ends with that: nothing of it is back when Dan
// is a guest again.
// To come with its app: a project with its room and folder, which is what a relative is to be invited to first (Projects).
// Each step is a page or an act of a page as that person's browser asks for it, or a request of their phone. Only the first people are made
// here, and the last day is moved to have passed. A phone has whole drives and one's own calendars, so a folder and an event of a guest are
// not on it.
// Run: ./moq accept mr-home --spec GuestReunionWalk
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HGW", call, login, signedInAgo})
const {id, change, rows, system, organization, person, joins} = kit
const {walk, listed, has, dayOf, dayText, theseDays} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const HOME = id("JONES")
const {visit, invitation, adds, newAccount, phone, named, furnish} = walk({...kit, login, logout, call, home: HOME})
const COMMONS = "HomeCommons/"
const CHAT = "HomeComms/Chat/"
const PLANS = "Reunion plans"
const ids = {}
let danPhone

const invites = (firstName, things, untilDay) =>
    adds("BOB", {firstName, lastName: "Jones", householdBundleId: "HOME_GUEST", term: "Reunion", things, untilDay})
// what a person has of the four, each as its page answers it, and what they find; in no household where home is null
const reach = (name, home) =>
    visit(
        name,
        go => ({
            day: dayOf(go.json("Today/Home/day")),
            found: Array.from(go.json("/shellSearch", {text: "Reunion", limit: 10}).groups, ({rows}) =>
                listed(rows, "title")
            ).join(),
            room: !go.json(CHAT + "roomView", {chatRoomId: ids.room}).error,
            folder: !go.json(COMMONS + "Files/folder", {driveId: ids.drive, path: PLANS}).error,
            event: go.page(COMMONS + "Calendar/EventDetail", {workEffortId: ids.event}).includes("Reunion of the Joneses"),
            apps: ["Today", "Chores", "HomeCommons", "HomeComms", "Media", "Household", "HomeLab", "maps"]
                .filter(app => go.page("AppList").includes("/apps/" + app))
                .join()
        }),
        home
    )

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            change("mantle.party.Organization", {partyId: HOME, organizationName: "Jones Household"})
            for (const name of ["BOB", "CAROL", "SAM"]) person(name, true)
            named({BOB: "Bob Jones", CAROL: "Carol Jones", SAM: "Sam Jones"})
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
        })
        furnish("BOB")
    }
})

feature("the household gets ready: what its guests are to have, and beside it much that they are not", {
    when() {
        const errors = []
        const done = out => (out.error && errors.push(out.error), out)
        visit("BOB", go => {
            const post = (path, values) => done(go.post(path, values))
            post("Household/Settings/saveAddress", {
                address1: "12 Reunion Lane",
                city: "Provo",
                stateProvinceGeoId: "USA_UT",
                postalCode: "84604",
                countryGeoId: "USA"
            })
            const {driveList} = go.json(COMMONS + "Files/filesData")
            const driveId = (ids.drive = Array.from(driveList).find(row => row.driveName === "Household files").driveId)
            for (const [name, file, text] of [
                [PLANS, "Reunion program.txt", "Lunch at noon"],
                ["Taxes", "Reunion costs.txt", "Too much"]
            ]) {
                post(COMMONS + "Files/newFolder", {driveId, path: "", name})
                post(COMMONS + "Files/saveText", {driveId, path: name, name: file, text})
            }
            const {calendarList} = go.json(COMMONS + "Calendar/calendarSetup")
            const {calendarId} = Array.from(calendarList).find(row => row.group === "household")
            const event = title => post(COMMONS + "QuickCreate/createEvent", {title, ...theseDays, calendarId}).workEffortId
            const task = title =>
                post(COMMONS + "QuickCreate/createTask", {title, audience: "household", dueDate: dayText(1)}).workEffortId
            const room = roomName =>
                post(CHAT + "createRoom", {roomTypeEnumId: "private", roomName, memberUserIds: id("CAROL")}).chatRoomId
            Object.assign(ids, {
                calendar: calendarId,
                event: event("Reunion of the Joneses"),
                surprise: event("Reunion surprise for Dan"),
                chairs: task("Reunion chairs"),
                cake: task("Reunion cake"),
                contact: post(COMMONS + "QuickCreate/createContact", {contactName: "Reunion Catering", forHousehold: "Y"})
                    .partyId,
                room: room("Reunion talk"),
                secrets: room("Reunion secrets")
            })
            post(CHAT + "send", {chatRoomId: ids.secrets, body: "<p>Not a word of the reunion surprise to Dan</p>"})
            post(CHAT + "send", {chatRoomId: ids.room, body: "<p>Who brings the tent?</p>"})
        })
        visit("CAROL", go => {
            const rules = {title: "Reunion rules", pageText: "# Reunion rules"}
            const {wikiPageId} = done(go.post(COMMONS + "Notes/createNote", rules))
            ids.page = done(go.post(COMMONS + "Notes/shareNote", {wikiPageId, toPageName: rules.title})).wikiPageId
        })
        // the search index follows on another thread
        system(() => void ec.factory.waitWorkerPoolEmpty(600))
        return {errors, missing: Object.keys(ids).filter(key => !ids[key]), carol: reach("CAROL", HOME)}
    },
    then({errors, missing, carol}) {
        errors == []
        missing == []
        // so that what a guest does not find is there to be found
        ;["cake", "surprise", "Catering", "rules", "costs", "secrets"].filter(word => !carol.found.includes(word)) == []
    }
})

feature("Bob invites Dan until a day, and Dot; each reads what to, makes an account by the link and is in", {
    when() {
        const dan = invites(
            "Dan",
            ["Chat room: Reunion talk", "Folder: Reunion", "Event: Reunion of", "Task: Reunion chairs"],
            dayText(3)
        )
        const dot = invites("Dot", ["Chat room: Reunion talk", "Event: Reunion of"], "")
        const read = invitation(dan.token)
        return {
            review: dan.review,
            read,
            errors: newAccount(dan.token, "DAN") + newAccount(dot.token, "DOT"),
            again: invitation(dan.token),
            people: visit("CAROL", go => go.page("Household/People/List"))
        }
    },
    then({review, read, errors, again, people}) {
        const four = ["Chat room: Reunion talk", "Folder: Reunion plans", "Event: Reunion of the Joneses", "Task: Reunion chairs"]
        has(review, ...four, "They are a guest until", "surprise") == [...four, "They are a guest until"].join()
        const invited = "Bob Jones invites Dan Jones to Jones Household, as a guest."
        has(read, invited, ...four, "You are a guest until", "surprise") == [invited, ...four, "You are a guest until"].join()
        errors == ""
        // a link works once, and then says nothing of what it was for
        has(again, "This invitation is no longer valid", "Reunion", "Jones") == "This invitation is no longer valid"
        has(people, "Dan Jones", "Dot Jones", "Invited by Bob Jones, until ") ==
            "Dan Jones,Dot Jones,Invited by Bob Jones, until "
    }
})

feature("Dan has it on his day, says that he comes, reads the folder and adds to it, and writes in the room; Carol reads him", {
    when() {
        const dan = visit("DAN", go => {
            const {calendarList} = go.json(COMMONS + "Calendar/calendarSetup")
            const calendars = {calendarIds: listed(calendarList, "calendarId"), start: dayText(-2), end: dayText(3)}
            const events = go.json(COMMONS + "Calendar/calendarEvents", calendars).eventList
            const folder = {driveId: ids.drive, path: PLANS}
            const shared = listed(go.json(COMMONS + "Files/rows", {view: "shared"}).fileList, "name")
            const before = listed(go.json(COMMONS + "Files/folder", folder).fileList, "name")
            const errors = [
                go.post(COMMONS + "Calendar/EventDetail/respond", {workEffortId: ids.event, response: "accept"}),
                go.post(COMMONS + "Files/saveText", {...folder, name: "Dan brings.txt", text: "The tent"}),
                go.post(CHAT + "send", {chatRoomId: ids.room, body: "<p>I bring the tent</p>"})
            ].map(out => out.error || "")
            return {
                events: listed(events, "title"),
                shared,
                before,
                errors: errors.join(""),
                rooms: listed(go.json(CHAT + "rooms").roomList, "roomName"),
                talk: JSON.stringify(go.json(CHAT + "timeline", {chatRoomId: ids.room}))
            }
        })
        const carol = visit("CAROL", go => ({
            talk: JSON.stringify(go.json(CHAT + "timeline", {chatRoomId: ids.room})),
            files: listed(go.json(COMMONS + "Files/folder", {driveId: ids.drive, path: PLANS}).fileList, "name"),
            event: go.page(COMMONS + "Calendar/EventDetail", {workEffortId: ids.event, tab: "attendees"})
        }))
        return {dan, carol, reached: reach("DAN", HOME)}
    },
    then({dan, carol, reached}) {
        dan.errors == ""
        dan.events == "Reunion of the Joneses"
        dan.shared == "Reunion plans"
        dan.before == "Reunion program.txt"
        dan.rooms == "Reunion talk"
        dan.talk.includes("Who brings the tent?") == true
        carol.talk.includes("I bring the tent") == true
        carol.files == "Dan brings.txt,Reunion program.txt"
        has(carol.event, "Dan Jones", "Accepted") == "Dan Jones,Accepted"
        reached.day == "events: Reunion of the Joneses"
        ;[reached.room, reached.folder, reached.event].join() == "true,true,true"
        // and of all that has the word in its name his search finds only his
        reached.found == "Reunion chairs,Reunion of the Joneses,Reunion talk"
        reached.apps == "Today,HomeCommons,HomeComms"
    }
})

feature("whatever address Dan types, the rest of the household is not there for him, nor its people but those in the room", {
    when() {
        return visit("DAN", go => {
            const files = (transition, path) => go.json(COMMONS + "Files/" + transition, {driveId: ids.drive, path})
            const people = {
                atEvent: go.json(COMMONS + "Calendar/searchPeople", {term: "Jones"}),
                atFile: go.json(COMMONS + "Files/shareTargets", {term: "Jones"}),
                inChat: go.post(CHAT + "searchUsers", {term: "Jones"})
            }
            return {
                // the other apps of HOME, and those of the business
                closed: [
                    "Chores",
                    "Media",
                    "Household",
                    "Household/People/List",
                    "Household/Settings",
                    "HomeLab",
                    "Commons",
                    "Comms",
                    "Projects"
                ].map(path => go.page(path)),
                refused: [
                    files("folder", ""),
                    files("folder", "Taxes"),
                    files("text", "Taxes/Reunion costs.txt"),
                    go.json(CHAT + "roomView", {chatRoomId: ids.secrets}),
                    go.post(CHAT + "send", {chatRoomId: ids.secrets, body: "<p>What surprise?</p>"}),
                    go.json(COMMONS + "Knowledge/page", {wikiPageId: ids.page})
                ].map(({error}) => error || "answered"),
                pages: [
                    go.page(COMMONS + "Calendar/EventDetail", {workEffortId: ids.surprise}),
                    go.page(COMMONS + "Tasks/TaskDetail", {workEffortId: ids.cake}),
                    go.page(COMMONS + "Contacts/ContactDetail", {partyId: ids.contact}),
                    go.page(COMMONS + "Contacts/ContactDetail", {partyId: id("SAM")}),
                    go.page(COMMONS + "LocalMap", {
                        adapterKey: "party",
                        recordKey: JSON.stringify({partyId: HOME}),
                        addressPurpose: "PostalPrimary"
                    })
                ],
                people: Object.values(people).map(found => listed(found, "label").replace(/ \[\w+\]/g, "")),
                said: listed(go.json(CHAT + "search", {searchText: "reunion"}).eventList, "snippet")
            }
        })
    },
    then({closed, refused, pages, people, said}) {
        closed.filter(text => !/^error: .*not authorized for AT_/.test(text)) == []
        refused ==
            [
                "Folder not found",
                "Folder not found",
                "File not found",
                ...Array(2).fill(`Chat room ${ids.secrets} not found`),
                "Page not found"
            ]
        pages.filter(text => !/not available/.test(text) || /surprise|cake|Catering|Sam Jones|Reunion Lane/.test(text)) == []
        people == ["Dan Jones", "", "Bob Jones,Carol Jones,Dot Jones"]
        // by the name of their room
        said == "I bring the tent,Who brings the tent?"
    }
})

feature("Dan's phone, with a password he makes for it, has his own things and the task, and nothing else of the household", {
    when() {
        danPhone = phone("DAN", COMMONS + "Settings/Sync")
        const taxes = "Household files/Taxes/Reunion costs.txt"
        return {
            files: danPhone.files(),
            calendars: danPhone.calendars(),
            books: danPhone.books(),
            tasks: danPhone.entries("tasks"),
            typed: [
                danPhone.files("Household files"),
                danPhone.read(taxes),
                danPhone.write(taxes, "Less"),
                danPhone.entries(ids.calendar)
            ]
        }
    },
    then({files, calendars, books, tasks, typed}) {
        // an account from outside has no drive of its own (mr-moqui docs/security/Attack-Surface-Files.md)
        files == ""
        calendars == "Dan Jones,Tasks"
        books == "My Contacts"
        tasks == "Reunion chairs"
        typed.join() == "404,404,404,404"
    }
})

feature("Dan's last day passes: he is a guest no more, and all he was invited to ends, on his phone too; Dot stays", {
    when() {
        // as the job runs it, every quarter of an hour and with nobody signed in
        const ended = () => {
            logout()
            try {
                return ec.service.sync().name("mantle.party.HouseholdServices.end#PastGuests").call().endedCount
            } finally {
                login("john.doe")
            }
        }
        const before = ended()
        const {partyId} = rows("moqui.security.UserAccount", {username: id("DAN")})[0]
        const [{householdMemberId}] = rows("mantle.party.HouseholdMember", {organizationPartyId: HOME, partyId})
        system(() => change("mantle.party.HouseholdMember", {householdMemberId, untilDate: Date.now() - 1000}))
        return {
            count: [before, ended()].join(),
            // with the address of the household still in his browser
            dan: reach("DAN", HOME),
            told: visit("DAN", go => go.page("Today/Panel/Notifications") + go.page("Today/Notifications"), null),
            phone: [danPhone.files(), danPhone.calendars(), danPhone.entries("tasks")],
            dot: reach("DOT", HOME),
            carol: visit("CAROL", go => ({
                files: listed(go.json(COMMONS + "Files/folder", {driveId: ids.drive, path: PLANS}).fileList, "name"),
                talk: JSON.stringify(go.json(CHAT + "timeline", {chatRoomId: ids.room})),
                people: go.page("Household/People/List")
            }))
        }
    },
    then({count, dan, told, phone, dot, carol}) {
        count == "0,1"
        dan == {day: "", found: "", room: false, folder: false, event: false, apps: "Today"}
        told.includes("Your time as a guest of Jones Household is over") == true
        phone == ["", "Dan Jones,Tasks", ""]
        ;[dot.room, dot.event, dot.folder].join() == "true,true,false"
        dot.day == "events: Reunion of the Joneses"
        // what he did there stays, with his name
        carol.files == "Dan brings.txt,Reunion program.txt"
        has(carol.talk, "I bring the tent", "Dan Jones") == "I bring the tent,Dan Jones"
        has(carol.people, "Dan Jones", "Dot Jones") == "Dot Jones"
    }
})

feature("Bob ends Dot's place and says why, which she reads; the room and the event are over for her too", {
    when() {
        const {partyId} = rows("moqui.security.UserAccount", {username: id("DOT")})[0]
        const [{householdMemberId}] = rows("mantle.party.HouseholdMember", {organizationPartyId: HOME, partyId})
        const {error} = visit("BOB", go =>
            go.post("Household/People/MemberDetail/endPlace", {householdMemberId, endReason: "The reunion was lovely"})
        )
        return {
            error,
            dot: reach("DOT", HOME),
            told: visit("DOT", go => go.page("Today/Panel/Notifications") + go.page("Today/Notifications"), null),
            carol: reach("CAROL", HOME)
        }
    },
    then({error, dot, told, carol}) {
        !error
        dot == {day: "", found: "", room: false, folder: false, event: false, apps: "Today"}
        told.includes("The reunion was lovely") == true
        // it goes on for the household
        ;[carol.room, carol.folder, carol.event].join() == "true,true,true"
    }
})

feature("Bob invites Dan once more, to help with the cake: the pages are open to him again, and nothing of the last time is", {
    when() {
        const {token} = invites("Dan", ["Task: Reunion cake"], dayText(3))
        return {joined: invitation(token, "DAN", "join"), dan: reach("DAN", HOME), files: danPhone.files()}
    },
    then({joined, dan, files}) {
        joined == ""
        dan == {day: "", found: "Reunion cake", room: false, folder: false, event: false, apps: "Today,HomeCommons,HomeComms"}
        files == ""
    }
})
