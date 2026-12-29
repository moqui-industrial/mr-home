// A child who lives in two households with one account (plan/design-core-apps.md §4.1, §4.3, §4.4, §16.3). Bob and Carol Jones have Sam
// with them, whose account their household's invitation made. Lee Smith, with whom and with Mia Sam lives the other half of the week,
// invites him too. Bob agrees, and Sam is in both, with one account, one phone and one calendar of his own that nobody else reads in
// either. What the Joneses have has the word Amber in its name and what the Smiths have the word Cobalt: neither finds the other's things
// or people. One household at a time helps Sam sign in.
// Each step is a page or an act of a page as that person's browser asks for it, or a request of their phone. Only the adults and Mia are
// made here.
// Run: ./moq accept mr-home --spec TwoHouseholdsWalk
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HTW", call, login, signedInAgo})
const {id, change, rows, system, organization, person, joins} = kit
const {walk, listed, has, dayOf, dayText, theseDays} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const [JONES, SMITH] = [id("JONES"), id("SMITH")]
const {visit, invitation, adds, newAccount, phone, named, furnish} = walk({...kit, login, logout, call, home: JONES})
const COMMONS = "HomeCommons/"
const CHAT = "HomeComms/Chat/"
const homes = {Amber: JONES, Cobalt: SMITH}
const homeOf = name => (["LEE", "MIA"].includes(name) ? SMITH : JONES)
const child = {firstName: "Sam", lastName: "Jones", householdBundleId: "HOME_CHILD"}
// what each household has, by its word, and what is Sam's own
const things = {}
const own = {}

const samsPartyId = () => rows("moqui.security.UserAccount", {username: id("SAM")})[0].partyId
const placeIn = organizationPartyId =>
    rows("mantle.party.HouseholdMember", {organizationPartyId, partyId: samsPartyId()}).find(row => !row.thruDate)
        ?.householdMemberId
// Sam's page in People, for somebody of a household; with an act, what that does there first: {error, page}
const samsPage = (name, act = null, values = {}) =>
    visit(
        name,
        go => {
            const householdMemberId = placeIn(homeOf(name))
            const path = "Household/People/MemberDetail"
            const {error} = act ? go.post(path + "/" + act, {householdMemberId, ...values}) : {}
            return {error: error || "", page: go.page(path, {householdMemberId})}
        },
        homeOf(name)
    )
const code = ({page}) => /\d{4} \d{4} \d{4} \d{4}/.test(page)
// everything that the search of the header finds
const search = (go, text) =>
    Array.from(go.json("/shellSearch", {text, limit: 20}).groups, ({rows}) => listed(rows, "title"))
        .filter(Boolean)
        .join()
const kinds = word => [" Plumbing", " dinner", " dishes", " rules", " list.txt"].map(kind => word + kind)

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            for (const [name, organizationName] of [
                ["JONES", "Jones Household"],
                ["SMITH", "Smith Household"]
            ]) {
                organization(name, true)
                change("mantle.party.Organization", {partyId: id(name), organizationName})
            }
            for (const name of ["BOB", "CAROL", "LEE", "MIA"]) person(name, true)
            named({BOB: "Bob Jones", CAROL: "Carol Jones", LEE: "Lee Smith", MIA: "Mia Smith"})
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("LEE", "SMITH", "Member", "ORGANIZER")
            joins("MIA", "SMITH", "Child", "CHILD")
        })
        furnish("BOB", JONES)
        furnish("LEE", SMITH)
    }
})

feature("each household has its things, and Sam an account by the Joneses, with a calendar, a note and a task of his own", {
    when() {
        const {token} = adds("BOB", child)
        const errors = [newAccount(token, "SAM")]
        const done = out => (out.error && errors.push(out.error), out)
        for (const [name, word] of [
            ["BOB", "Amber"],
            ["LEE", "Cobalt"]
        ])
            visit(
                name,
                go => {
                    const post = (path, values) => done(go.post(path, values))
                    const {calendarList} = go.json(COMMONS + "Calendar/calendarSetup")
                    const {calendarId} = Array.from(calendarList).find(row => row.group === "household")
                    const {driveList} = go.json(COMMONS + "Files/filesData")
                    const {driveId} = Array.from(driveList).find(row => row.driveName === "Household files")
                    const {chatRoomId} = Array.from(go.json(CHAT + "rooms").roomList).find(row => row.roomName === "Household")
                    const task = {title: word + " dishes", audience: "household", dueDate: dayText(0)}
                    const pageText = "# " + word + " rules"
                    const {wikiPageId} = post(COMMONS + "Notes/createNote", {title: word + " rules", pageText})
                    post(COMMONS + "QuickCreate/createContact", {contactName: word + " Plumbing", forHousehold: "Y"})
                    post(COMMONS + "Files/saveText", {driveId, path: "", name: word + " list.txt", text: word})
                    post(CHAT + "send", {chatRoomId, body: "<p>" + word + " and good morning</p>"})
                    things[word] = {
                        calendarId,
                        driveId,
                        chatRoomId,
                        event: post(COMMONS + "QuickCreate/createEvent", {title: word + " dinner", ...theseDays, calendarId})
                            .workEffortId,
                        task: post(COMMONS + "QuickCreate/createTask", task).workEffortId,
                        page: post(COMMONS + "Notes/shareNote", {wikiPageId, toPageName: word + " rules"}).wikiPageId
                    }
                },
                homes[word]
            )
        visit("SAM", go => {
            own.calendarId = go.json(COMMONS + "Calendar/calendarSetup").defaultCalendarId
            const match = {title: "Match on the lake", ...theseDays, calendarId: own.calendarId}
            own.event = done(go.post(COMMONS + "QuickCreate/createEvent", match)).workEffortId
            own.page = done(go.post(COMMONS + "Notes/createNote", {title: "Lake diary", pageText: "# Lake diary"})).wikiPageId
            done(go.post("Today/Home/add", {title: "Feed the lake ducks"}))
        })
        // the search index follows on another thread
        system(() => void ec.factory.waitWorkerPoolEmpty(600))
        return {errors: errors.filter(Boolean)}
    },
    then({errors}) {
        errors == []
        Object.values({...things.Amber, ...things.Cobalt, ...own}).every(Boolean) == true
    }
})

feature("Lee invites Sam too: Sam reads that the Joneses are asked first, Bob alone is asked, and Sam is in once he agrees", {
    when() {
        const {token} = adds("LEE", child, SMITH)
        const read = invitation(token, "SAM")
        const joined = invitation(token, "SAM", "join")
        const after = invitation(token, "SAM")
        const [{householdInvitationId}] = rows("mantle.party.HouseholdInvitation", {organizationPartyId: SMITH})
        const day = name => visit(name, go => dayOf(go.json("Today/Home/day")))
        const answer = name =>
            visit(name, go => go.post("Household/Invitations/answer", {householdInvitationId, agree: "Y"}).error || "")
        const lees = () => visit("LEE", go => go.page("Household/Invitations") + go.page("Household/People/List"), SMITH)
        return {
            read,
            joined,
            after,
            waiting: visit("SAM", go => go.json("Today/Home/day").notice, SMITH),
            lee: lees(),
            days: [day("BOB"), day("CAROL")],
            asked: visit("BOB", go => go.page("Household/Invitations")),
            answered: [answer("CAROL"), !!placeIn(SMITH), answer("BOB"), !!placeIn(SMITH)],
            left: day("BOB"),
            people: lees()
        }
    },
    then({read, joined, after, waiting, lee, days, asked, answered, left, people}) {
        const asks = "Somebody who organizes Jones Household has to agree before you are in Smith Household."
        read.includes("Lee Smith invites Sam Jones to Smith Household, as a child.") == true
        read.includes("You are signed in as Sam Jones. " + asks) == true
        joined == ""
        after.includes("Jones Household is asked first") == true
        waiting == "unavailable"
        // who invites is not told which household that is, nor sees Sam among the people before
        has(lee, "Waits for their other household", "Jones Household", "Bob Jones") == "Waits for their other household"
        days[0].startsWith("waiting: Smith Household invites Sam Jones. Do you agree? | ") == true
        days[1].includes("Smith") == false
        asked.includes(
            "Lee Smith invites Sam Jones to Smith Household. This household helps Sam Jones sign in, so it is asked first."
        ) == true
        answered[0].includes("PERMISSION_DENIED") == true
        answered.slice(1).join() == "false,,true"
        left.includes("waiting") == false
        has(people, "Sam Jones", "Waits for their other household") == "Sam Jones"
    }
})

feature("Sam has one account, whose day, search and people are of the household he opened, beside his own in both", {
    when() {
        const at = word =>
            visit(
                "SAM",
                go => {
                    const other = things[word === "Amber" ? "Cobalt" : "Amber"]
                    const {calendarList, defaultCalendarId} = go.json(COMMONS + "Calendar/calendarSetup")
                    const people = go.page("Household/People/List")
                    return {
                        day: dayOf(go.json("Today/Home/day")),
                        found: search(go, word),
                        others: search(go, word === "Amber" ? "Cobalt" : "Amber"),
                        own: search(go, "lake"),
                        calendar: defaultCalendarId,
                        // the other household's calendar is his too, and says whose it is
                        calendars: Array.from(calendarList, row => row.group + " " + row.ownerName).join(),
                        people: has(people, "Bob Jones", "Carol Jones", "Lee Smith", "Mia Smith"),
                        tasks: [things[word].task, other.task].map(workEffortId =>
                            has(go.page(COMMONS + "Tasks/TaskDetail", {workEffortId}), "dishes", "not available to you")
                        ),
                        page: go.json(COMMONS + "Knowledge/page", {wikiPageId: other.page}).error
                    }
                },
                homes[word]
            )
        const household = visit("SAM", go => go.json("Today/Home/day"), null)
        return {
            accounts: rows("moqui.security.UserAccount", {partyId: samsPartyId()}).length,
            jones: at("Amber"),
            smith: at("Cobalt"),
            household
        }
    },
    then({accounts, jones, smith, household}) {
        accounts == 1
        jones.day == "today: Feed the lake ducks | anyone: Amber dishes | events: Amber dinner,Match on the lake"
        smith.day == "today: Feed the lake ducks | anyone: Cobalt dishes | events: Cobalt dinner,Match on the lake"
        kinds("Amber").filter(title => !jones.found.includes(title)) == []
        kinds("Cobalt").filter(title => !smith.found.includes(title)) == []
        jones.others + smith.others == ""
        ;["Match on the lake", "Lake diary", "Feed the lake ducks"].filter(
            title => ![jones, smith].every(({own}) => own.includes(title))
        ) == []
        ;[jones.calendar, smith.calendar].join() == [own.calendarId, own.calendarId].join()
        jones.calendars == "mine Sam Jones,household Jones Household,shared Smith Household"
        smith.calendars == "mine Sam Jones,shared Jones Household,household Smith Household"
        jones.people == "Bob Jones,Carol Jones"
        smith.people == "Lee Smith,Mia Smith"
        ;[...jones.tasks, ...smith.tasks].join() == "dishes,not available to you,dishes,not available to you"
        ;[jones.page, smith.page].join() == "Page not found,Page not found"
        // with none chosen he is asked which to open
        ;[household.notice, household.hasSeveral].join() == "choose,true"
    }
})

feature("his one phone has his own calendar, and what both households share", {
    when() {
        const {calendars, files, entries} = phone("SAM", "HomeLab/Sync")
        return {
            calendars: calendars(),
            files: files().replace(/ \(\d+\)/g, ""),
            entries: [own.calendarId, things.Amber.calendarId, things.Cobalt.calendarId, "tasks"].map(entries).join()
        }
    },
    then({calendars, files, entries}) {
        calendars == "Household (Jones Household),Household (Smith Household),Sam Jones,Tasks"
        files == "Household files,Household files,My files"
        entries == "Match on the lake,Amber dinner,Cobalt dinner,Feed the lake ducks"
    }
})

feature("neither household finds the other's records or people, nor what is Sam's own", {
    when() {
        const asks = (name, other, strangers) => {
            const its = things[other]
            const at = visit(
                name,
                go => ({
                    found: [other, "lake", ...strangers].map(text => search(go, text)).join(""),
                    offered: strangers
                        .flatMap(term => [
                            go.json(COMMONS + "Calendar/searchPeople", {term}),
                            go.post(CHAT + "searchUsers", {term})
                        ])
                        .flatMap(list => Array.from(list, row => row.label))
                        .join(),
                    events: [its.event, own.event].map(workEffortId =>
                        go.page(COMMONS + "Calendar/EventDetail", {workEffortId}).includes("This event is not available")
                    ),
                    refused: [
                        go.json(COMMONS + "Knowledge/page", {wikiPageId: its.page}),
                        go.json(COMMONS + "Knowledge/page", {wikiPageId: own.page}),
                        go.json(COMMONS + "Files/folder", {driveId: its.driveId, path: ""}),
                        go.json(CHAT + "roomView", {chatRoomId: its.chatRoomId})
                    ].map(({error}) => error?.replace(/\d+ /, "") || "answered"),
                    sam: go.page("Household/People/List").includes("Sam Jones") && search(go, "Sam").includes("Sam Jones")
                }),
                homeOf(name)
            )
            // and with the other household in the address
            const there = visit(name, go => go.json("Today/Home/day").notice, homes[other])
            return {...at, events: at.events.join(), refused: at.refused.join(), there}
        }
        return {
            answers: [
                asks("BOB", "Cobalt", ["Lee", "Mia", "Smith"]),
                asks("CAROL", "Cobalt", ["Lee", "Mia", "Smith"]),
                asks("LEE", "Amber", ["Bob", "Carol"]),
                asks("MIA", "Amber", ["Bob", "Carol"])
            ]
        }
    },
    then({answers}) {
        const refused = "Page not found,Page not found,Folder not found,Chat room not found"
        const nothing = {found: "", offered: "", events: "true,true", refused, sam: true, there: "unavailable"}
        answers == [nothing, nothing, nothing, nothing]
    }
})

feature("the Joneses keep the help for Sam to sign in, until Bob hands it on and Lee takes it", {
    when() {
        const before = {bob: samsPage("BOB"), lee: samsPage("LEE")}
        const [lee, carol, bob] = ["LEE", "CAROL", "BOB"].map(name => samsPage(name, "makeCode"))
        const unasked = samsPage("LEE", "acceptHelp").error
        const handed = samsPage("BOB", "handHelp", {offer: "Y"}).error
        const day = visit("LEE", go => dayOf(go.json("Today/Home/day")), SMITH)
        const taken = samsPage("LEE", "acceptHelp").error
        return {
            before,
            lee,
            carol,
            bob,
            unasked,
            handed,
            day,
            taken,
            after: ["LEE", "BOB"].map(name => samsPage(name, "makeCode"))
        }
    },
    then({before, lee, carol, bob, unasked, handed, day, taken, after}) {
        const [keeps, not] = ["Make a sign-in code", "This household does not help Sam Jones sign in."]
        const elsewhere = "Sam Jones is also in another household."
        has(before.bob.page, keeps, not, elsewhere, "Smith") == [keeps, elsewhere].join()
        has(before.lee.page, keeps, not, elsewhere, "Jones Household") == not
        ;[code(lee), code(carol), code(bob)].join() == "false,false,true"
        lee.error.includes("SIGN_IN_HELP_UNAVAILABLE") == true
        carol.error.includes("PERMISSION_DENIED") == true
        unasked.includes("OFFER_OVER") == true
        handed + taken == ""
        day.startsWith("waiting: Will you help Sam Jones sign in from now on? Their other household asks.") == true
        after.map(code).join() == "true,false"
        after[1].error.includes("SIGN_IN_HELP_UNAVAILABLE") == true
    }
})
