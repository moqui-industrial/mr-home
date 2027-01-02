// Two people move out of a household, one after the other (plan/design-core-apps.md §4.6, §16.3). Bob Jones, the one organizer of Jones
// Household, cannot leave it. Carol can: she says first what becomes of a file that she shares with everyone, and keeps what is private,
// which she finds again with Lee Smith, whose household she moves to; the household's things are gone for her, on her phone too, and her
// open task there needs someone. Then Bob makes his mother Dot an organizer and goes as well, and the household goes on with her and the
// child Sam.
// Each step is a page or an act of a page as that person's browser asks for it, or a request of their phone. Only the people are made here.
// Run: ./moq accept mr-home --spec LeaveHouseholdWalk
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HWL", call, login, signedInAgo})
const {id, change, rows, system, organization, person, joins, memberId} = kit
const {walk, listed, has, dayOf, dayText, theseDays} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const [JONES, SMITH] = [id("JONES"), id("SMITH")]
const {visit, invitation, adds, phone, named, furnish} = walk({...kit, login, logout, call, home: JONES})
const COMMONS = "HomeCommons/"
const CHAT = "HomeComms/Chat/"
const LEAVE = "Household/People/Leave"
const ids = {}
const phones = {}

const search = (go, text) =>
    Array.from(go.json("/shellSearch", {text, limit: 20}).groups, ({rows}) => listed(rows, "title"))
        .filter(Boolean)
        .join()
const filesOf = (go, driveId, path = "") => {
    const {fileList, error} = go.json(COMMONS + "Files/folder", {driveId, path})
    return error || listed(fileList, "name")
}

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
            for (const name of ["BOB", "CAROL", "SAM", "DOT", "LEE"]) person(name, true)
            named({BOB: "Bob Jones", CAROL: "Carol Jones", SAM: "Sam Jones", DOT: "Dot Jones", LEE: "Lee Smith"})
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("DOT", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("LEE", "SMITH", "Member", "ORGANIZER")
        })
        furnish("BOB", JONES)
        furnish("LEE", SMITH)
    }
})

feature("Carol lives there: she has work of the household, shares a file with it, and keeps the rest to herself", {
    when() {
        const errors = []
        const done = out => (out.error && errors.push(out.error), out)
        const {audienceUserGroupId} = rows("mantle.party.HouseholdProfile", {organizationPartyId: JONES})[0]
        visit("BOB", go => {
            const task = (title, name) =>
                done(
                    go.post(COMMONS + "QuickCreate/createTask", {
                        title,
                        audience: "household",
                        assignToPartyId: id(name),
                        dueDate: dayText(0)
                    })
                ).workEffortId
            Object.assign(ids, {
                porch: task("Paint the porch", "CAROL"),
                pizza: task("Order the pizza", "CAROL"),
                gutters: task("Clean the gutters", "BOB")
            })
            const {calendarList} = go.json(COMMONS + "Calendar/calendarSetup")
            ids.calendar = Array.from(calendarList).find(row => row.group === "household").calendarId
            ids.dinner = done(
                go.post(COMMONS + "QuickCreate/createEvent", {title: "Family dinner", ...theseDays, calendarId: ids.calendar})
            ).workEffortId
            ids.drive = Array.from(go.json(COMMONS + "Files/filesData").driveList).find(
                row => row.driveName === "Household files"
            ).driveId
            done(go.post(COMMONS + "Files/saveText", {driveId: ids.drive, path: "", name: "House rules.txt", text: "Shoes off"}))
        })
        visit("CAROL", go => {
            const post = (path, values) => done(go.post(path, values))
            ids.room = Array.from(go.json(CHAT + "rooms").roomList).find(row => row.roomName === "Household").chatRoomId
            post(CHAT + "send", {chatRoomId: ids.room, body: "<p>The pizza is on its way</p>"})
            post("Today/Home/act", {
                itemKey: "mantle.work.effort.WorkEffort:" + ids.pizza,
                itemAppKey: "Commons",
                actionKey: "done",
                title: "Order the pizza"
            })
            ids.own = go.json(COMMONS + "Calendar/calendarSetup").defaultCalendarId
            ids.dentist = post(COMMONS + "QuickCreate/createEvent", {
                title: "Carol at the dentist",
                ...theseDays,
                calendarId: ids.own
            }).workEffortId
            ids.gift = post(COMMONS + "QuickCreate/createTask", {
                title: "Carol's gift for Bob",
                audience: "mine",
                dueDate: dayText(0)
            }).workEffortId
            ids.diary = post(COMMONS + "Notes/createNote", {title: "Carol's diary", pageText: "# Carol's diary"}).wikiPageId
            const driveId = (ids.files = go.json(COMMONS + "Files/filesData").personalDriveId)
            for (const [name, text] of [
                ["Carol's soup.txt", "Leeks"],
                ["Carol's poem.txt", "Roses"]
            ])
                post(COMMONS + "Files/saveText", {driveId, path: "", name, text})
            post(COMMONS + "Files/share", {
                driveId,
                path: "Carol's soup.txt",
                shareWith: "group:" + audienceUserGroupId,
                permissionEnumId: "RspView"
            })
        })
        for (const name of ["CAROL", "BOB"]) phones[name] = phone(name, "HomeLab/Sync")
        const sam = visit("SAM", go => listed(go.json(COMMONS + "Files/rows", {view: "shared"}).fileList, "name"))
        system(() => void ec.factory.waitWorkerPoolEmpty(600))
        return {
            errors,
            sam,
            phone:
                phones.CAROL.calendars() +
                " / " +
                phones.CAROL.files() +
                " / " +
                phones.CAROL.entries("tasks") +
                " / " +
                phones.CAROL.books()
        }
    },
    then({errors, sam, phone}) {
        errors == []
        Object.keys(ids).filter(key => !ids[key]) == []
        sam == "Carol's soup.txt"
        phone ==
            "Carol Jones,Household (Jones Household),Tasks / Household files,My files / Carol's gift for Bob,Order the pizza (done),Paint the porch / Household contacts,My Contacts"
    }
})

feature("Bob, who alone organizes the household, reads that he has to name another first, and is still in it", {
    when() {
        return visit("BOB", go => ({error: go.post(LEAVE + "/leave").error, people: go.page("Household/People/List")}))
    },
    then({error, people}) {
        error.includes("Make someone else an organizer first: a household always has one") == true
        people.includes("Bob Jones (you)") == true
    }
})

feature("Carol reads what leaving does, says what becomes of the file she shares, and leaves", {
    when() {
        const own = visit("CAROL", go => {
            const page = go.page(LEAVE)
            const itemKey = /"answerKey_0"[^}]*?"value":"([^"]+)"/.exec(page)?.[1] || /(share:\w+)/.exec(page)?.[1]
            return {
                page,
                itemKey,
                unanswered: go.post(LEAVE + "/leave").error,
                left: go.post(LEAVE + "/leave", {answerKey_0: itemKey, choice_0: "copy"}).error || "",
                today: go.json("Today/Home/day")
            }
        })
        return {...own, still: !!memberId("CAROL", "JONES")}
    },
    then({page, unanswered, left, today, still}) {
        has(
            page,
            "Your account, private notes, files, mail and chats stay yours.",
            "Your open tasks and repairs there need someone else.",
            "Carol's soup.txt",
            "Leave a copy in the household's files",
            "poem"
        ) ==
            "Your account, private notes, files, mail and chats stay yours.,Your open tasks and repairs there need someone else.,Carol's soup.txt,Leave a copy in the household's files"
        unanswered.includes("ANSWERS_REQUIRED") == true
        left == ""
        still == false
        today.notice == "none"
        dayOf(today) == "today: Carol's gift for Bob | events: Carol at the dentist"
    }
})

feature("the household is closed to her, by every address she had and on her phone, where only her own is left", {
    when() {
        const own = phones.CAROL
        const out = visit("CAROL", go => ({
            pages: [
                go.page("Household/People/List"),
                go.page(COMMONS + "Tasks/TaskDetail", {workEffortId: ids.porch}),
                go.page(COMMONS + "Calendar/EventDetail", {workEffortId: ids.dinner}),
                go.page("HomeLab")
            ],
            refused: [
                go.json(COMMONS + "Files/folder", {driveId: ids.drive, path: ""}),
                go.json(CHAT + "roomView", {chatRoomId: ids.room}),
                go.post(CHAT + "send", {chatRoomId: ids.room, body: "<p>One more thing</p>"})
            ],
            apps: ["Today", "Chores", "HomeCommons", "HomeComms", "Media", "Household", "HomeLab", "maps"]
                .filter(app => go.page("AppList").includes("/apps/" + app))
                .join()
        }))
        return {
            ...out,
            phone: [own.calendars(), own.files(), own.entries("tasks"), own.books()],
            own: [own.entries(ids.own), own.read("My files/Carol's poem.txt")],
            shut: [
                own.entries(ids.calendar),
                own.files("Household files"),
                own.read("Household files/House rules.txt"),
                own.write("Household files/House rules.txt", "None")
            ]
        }
    },
    then({pages, refused, apps, phone, own, shut}) {
        pages.filter(text => !/^error: .*not authorized for AT_/.test(text)) == []
        refused.filter(({error}) => !/not authorized for AT_/.test(error)) == []
        apps == "Today"
        phone == ["Carol Jones,Tasks", "My files", "Carol's gift for Bob", "My Contacts"]
        own == ["Carol at the dentist", "Roses"]
        shut == ["404", "404", "404", "404"]
    }
})

feature(
    "in the household her open task needs someone, and what she did and the copy she left stay; what was private is not told",
    {
        when() {
            return {
                bob: visit("BOB", go => {
                    const copies = "From Carol Jones"
                    const people = go.page("Household/People/List")
                    go.post(COMMONS + "Tasks/TaskDetail/changePerson", {
                        workEffortId: ids.porch,
                        partyId: id("SAM"),
                        roleTypeId: "Assignee"
                    })
                    return {
                        people,
                        after: go.page("Household/People/List"),
                        pizza: go.page(COMMONS + "Tasks/TaskDetail", {workEffortId: ids.pizza}),
                        talk: JSON.stringify(go.json(CHAT + "timeline", {chatRoomId: ids.room})),
                        top: filesOf(go, ids.drive),
                        copies: filesOf(go, ids.drive, copies),
                        text: JSON.stringify(
                            go.json(COMMONS + "Files/text", {driveId: ids.drive, path: copies + "/Carol's soup.txt"})
                        ),
                        found: search(go, "Carol"),
                        refused: [
                            go.json(COMMONS + "Knowledge/page", {wikiPageId: ids.diary}).error,
                            filesOf(go, ids.files),
                            go.page(COMMONS + "Tasks/TaskDetail", {workEffortId: ids.gift}).includes("not available to you"),
                            go
                                .page(COMMONS + "Calendar/EventDetail", {workEffortId: ids.dentist})
                                .includes("This event is not available")
                        ].join()
                    }
                }),
                sam: visit("SAM", go => ({
                    day: dayOf(go.json("Today/Home/day")),
                    shared: listed(go.json(COMMONS + "Files/rows", {view: "shared"}).fileList, "name")
                }))
            }
        },
        then({bob, sam}) {
            has(bob.people, "Needs someone", "Paint the porch", "Order the pizza", "Clean the gutters") ==
                "Needs someone,Paint the porch"
            bob.people.search(/"Paint the porch"[^\]]*"Carol Jones"/) > 0
            // the page names her there alone
            bob.after.includes("Needs someone") == false
            bob.after.includes("Carol Jones") == false
            has(bob.pizza, "Carol Jones", "Completed") == "Carol Jones,Completed"
            has(bob.talk, "The pizza is on its way", "Carol Jones") == "The pizza is on its way,Carol Jones"
            bob.top == "From Carol Jones,House rules.txt"
            bob.copies == "Carol's soup.txt"
            bob.text.includes("Leeks") == true
            has(bob.found, "diary", "poem", "gift", "dentist") == ""
            bob.refused == "Page not found,Folder not found,true,true"
            sam.day.includes("Paint the porch") == true
            sam.shared == ""
        }
    }
)

feature("Carol comes to Lee's household with the same account, and finds what is hers there and nothing of the Joneses", {
    when() {
        const {token} = adds("LEE", {firstName: "Carol", lastName: "Jones", householdBundleId: "HOME_MEMBER"}, SMITH)
        const joined = invitation(token, "CAROL", "join")
        const carol = visit(
            "CAROL",
            go => ({
                notes: listed(go.json(COMMONS + "Notes/notes").noteList, "title"),
                files: filesOf(go, ids.files),
                day: dayOf(go.json("Today/Home/day")),
                drives: listed(go.json(COMMONS + "Files/filesData").driveList, "driveId"),
                rooms: listed(go.json(CHAT + "rooms").roomList, "chatRoomId"),
                found: ["porch", "dinner", "pizza", "rules"].map(text => search(go, text)).join("")
            }),
            SMITH
        )
        return {joined, carol, lee: visit("LEE", go => search(go, "Carol"), SMITH)}
    },
    then({joined, carol, lee}) {
        joined == ""
        carol.notes == "Carol's diary"
        carol.files == "Carol's poem.txt,Carol's soup.txt"
        carol.day == "today: Carol's gift for Bob | events: Carol at the dentist"
        carol.drives.split(",").includes(ids.drive) == false
        carol.rooms.split(",").includes(ids.room) == false
        carol.found == ""
        has(lee, "diary", "poem", "soup", "gift", "dentist") == ""
    }
})

feature("Bob makes Dot an organizer and leaves too; the household goes on with her, who is now the one that cannot", {
    when() {
        const householdMemberId = memberId("DOT", "JONES")
        const kind = {householdMemberId, memberKindEnumId: "HmkMember", householdBundleId: "HOME_ORGANIZER"}
        const bob = visit("BOB", go => ({
            named: go.post("Household/People/MemberDetail/changeKind", kind).error || "",
            left: go.post(LEAVE + "/leave").error || "",
            notice: go.json("Today/Home/day").notice
        }))
        const dot = visit("DOT", go => ({
            people: go.page("Household/People/List"),
            leave: go.post(LEAVE + "/leave").error,
            wrote:
                go.post(COMMONS + "Files/saveText", {driveId: ids.drive, path: "", name: "New rules.txt", text: "Shoes on"})
                    .error || "",
            files: filesOf(go, ids.drive),
            day: dayOf(go.json("Today/Home/day")),
            sent: go.post(CHAT + "send", {chatRoomId: ids.room, body: "<p>Good night, Sam</p>"}).error || ""
        }))
        return {
            bob,
            phone: [phones.BOB.calendars(), phones.BOB.files(), phones.BOB.entries("tasks")],
            dot,
            sam: visit("SAM", go => [filesOf(go, ids.drive), JSON.stringify(go.json(CHAT + "timeline", {chatRoomId: ids.room}))])
        }
    },
    then({bob, phone, dot, sam}) {
        bob == {named: "", left: "", notice: "none"}
        phone == ["Bob Jones,Tasks", "My files", ""]
        has(dot.people, "Dot Jones (you)", "Sam Jones", "Needs someone", "Clean the gutters") ==
            "Dot Jones (you),Sam Jones,Needs someone,Clean the gutters"
        dot.leave.includes("Make someone else an organizer first") == true
        dot.wrote + dot.sent == ""
        dot.files == "From Carol Jones,House rules.txt,New rules.txt"
        dot.day.includes("events: Family dinner") == true
        sam[0] == dot.files
        sam[1].includes("Good night, Sam") == true
    }
})
