// One morning of Jones Household on Today (plan/design-core-apps.md §1.3, §5, §16.3). Carol gives Sam, a child, a task that Bob helps with,
// and has one that is in two parts; Sam's recital is in the household's calendar with Sam and Bob on it; and Lee Smith invites Sam to
// another household, which one of Sam's parents answers. Each thing is once on a person's day however many ways lead to it: on the page, in
// the tray, in the terminal and on the phone. What is finished there is finished in its app and the other way round, what cannot be
// finished yet or takes a look has no Done, and nobody is told that Sam finished.
// Each step is a page or an act of a page as that person's browser asks for it. Only the people are made here.
// To come with their apps, neither of which is built yet: a chore of Sam's that a parent looks at before it counts, and a school item, each
// on this same day
// Run: ./moq accept mr-home --spec TodayOneItemWalk
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HWT", call, login, signedInAgo})
const {id, change, rows, system, organization, person, joins} = kit
const {walk, has, dayOf, dayText, theseDays} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const [JONES, SMITH] = [id("JONES"), id("SMITH")]
const {visit, adds, invitation, phone, named, furnish} = walk({...kit, login, logout, call, home: JONES})
const COMMONS = "HomeCommons/"
const TASK = COMMONS + "Tasks/TaskDetail"
const ASKED = "Smith Household invites Sam Jones. Do you agree?"
const ids = {}
const phones = {}

const lineOf = ({groups, events, waiting}, title) =>
    [...Array.from(groups).flatMap(({items}) => Array.from(items)), ...Array.from(events), ...Array.from(waiting)].find(
        item => item.title === title
    )
// What a person's day has, "group: titles | ...", when the page, the tray and the terminal have the same, each thing once; else what each has
function dayIn(go) {
    const [page, tray] = ["Today/Home/day", "Today/Panel/Today/day"].map(path => dayOf(go.json(path)))
    const terminal = go.page("Today/DayTui")
    const titles = page
        .split(" | ")
        .flatMap(group => group.slice(group.indexOf(": ") + 2).split(","))
        .filter(Boolean)
    const times = titles.map(title => terminal.split('"text":' + JSON.stringify(title)).length - 1)
    return page === tray && times.every(count => count === 1) ? page : JSON.stringify({page, tray, times})
}
const day = name => visit(name, dayIn)
// What the page and the terminal let the person do with a thing of the day
const offers = (go, title) => {
    const text = "title=" + encodeURIComponent(title).replace(/%20/g, "+").replace(/'/g, "%27") + "&"
    const inTerminal = go
        .page("Today/DayTui")
        .split('"url":"')
        .filter(link => link.split('"')[0].includes(text))
        .map(link => /actionKey=(\w+)/.exec(link)?.[1])
        .filter(key => key && key !== "snooze")
    return {
        page: Array.from(lineOf(go.json("Today/Home/day"), title).actions, ({key}) => key).join(),
        terminal: inTerminal.join()
    }
}
const act = (go, workEffortId, title, more = {}, page = "Home") =>
    go.post("Today/" + page + "/act", {
        itemKey: "mantle.work.effort.WorkEffort:" + workEffortId,
        itemAppKey: "Commons",
        actionKey: "done",
        title,
        ...more
    }).error || ""
const isCompleted = (go, workEffortId) => go.page(TASK, {workEffortId}).includes('"text":"Completed"')
// Every notice that a person has been given, by its text, but those of the feed of all changes of tasks: that one still names a household's task to
// who is on it, whoever changed it and whatever they changed, which is Mantle's to end (send#DataDocumentNotifications). Then the filter goes
const FEED = "MantleTask"
const told = name =>
    rows("moqui.security.user.NotificationMessageUser", {userId: id(name)})
        .map(({notificationMessageId}) => rows("moqui.security.user.NotificationMessage", {notificationMessageId})[0])
        .filter(({topic}) => topic !== FEED)
        .map(({titleText}) => titleText)
        .join(" | ")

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
            for (const name of ["BOB", "CAROL", "SAM", "LEE"]) person(name, true)
            named({BOB: "Bob Jones", CAROL: "Carol Jones", SAM: "Sam Jones", LEE: "Lee Smith"})
            for (const name of ["BOB", "CAROL"]) joins(name, "JONES", "Member", "ORGANIZER")
            joins("SAM", "JONES", "Child", "CHILD")
            // the household that made Sam's account helps with it, and is asked when another invites Sam
            const [{householdMemberId}] = rows("mantle.party.HouseholdMember", {organizationPartyId: JONES, partyId: id("SAM")})
            change("mantle.party.HouseholdMember", {householdMemberId, managesSignIn: "Y"})
            joins("LEE", "SMITH", "Member", "ORGANIZER")
        })
        furnish("BOB", JONES)
        furnish("LEE", SMITH)
    }
})

feature(
    "each thing is once on each person's day, whichever ways lead to it, on the page, in the tray, in the terminal and on the phone",
    {
        when() {
            const errors = []
            const done = out => (out.error && errors.push(out.error), out)
            visit("CAROL", go => {
                const task = (title, name) =>
                    done(
                        go.post(COMMONS + "QuickCreate/createTask", {
                            title,
                            audience: "household",
                            assignToPartyId: id(name),
                            dueDate: dayText(0)
                        })
                    ).workEffortId
                Object.assign(ids, {toys: task("Tidy the toy corner", "SAM"), picnic: task("Plan the picnic", "CAROL")})
                // Bob is to help with it
                done(go.post(TASK + "/changePerson", {workEffortId: ids.toys, partyId: id("BOB"), roleTypeId: "Assignee"}))
                done(
                    go.post(TASK + "/addSubItem", {
                        workEffortId: ids.picnic,
                        workEffortName: "Buy the bread",
                        dueDate: dayText(0)
                    })
                )
                const {calendarList} = go.json(COMMONS + "Calendar/calendarSetup")
                const {calendarId} = Array.from(calendarList).find(row => row.group === "household")
                const attendeePartyIds = [id("SAM"), id("BOB")].join()
                done(
                    go.post(COMMONS + "QuickCreate/createEvent", {
                        title: "Sam's recital",
                        ...theseDays,
                        calendarId,
                        attendeePartyIds
                    })
                )
            })
            visit("SAM", go => {
                done(go.post("Today/Home/add", {title: "Feed the fish"}))
                // it is Sam's by being given to Sam, and now by being put on Sam's day too
                done(go.post(TASK + "/addToToday", {workEffortId: ids.toys}))
                ids.fish = lineOf(go.json("Today/Home/day"), "Feed the fish")?.itemKey.split(":")[1]
            })
            phones.SAM = phone("SAM", "HomeLab/Sync")
            return {errors, days: ["SAM", "CAROL", "BOB"].map(day), phone: phones.SAM.entries("tasks")}
        },
        then({errors, days, phone}) {
            errors == []
            days[0] == "today: Feed the fish,Tidy the toy corner | events: Sam's recital"
            days[1] == "today: Buy the bread,Plan the picnic | events: Sam's recital"
            days[2] == "today: Tidy the toy corner | events: Sam's recital"
            phone == "Feed the fish,Tidy the toy corner"
        }
    }
)

feature(
    "Sam finishes one on Today and one in Tasks: each is finished in its app and gone from the day, and is back when Sam takes it back",
    {
        when() {
            const sam = visit("SAM", go => {
                const steps = [act(go, ids.toys, "Tidy the toy corner"), isCompleted(go, ids.toys), dayIn(go)]
                steps.push(act(go, ids.toys, "Tidy the toy corner", {undo: "Y"}), isCompleted(go, ids.toys), dayIn(go))
                steps.push(act(go, ids.toys, "Tidy the toy corner", {}, "DayTui"), isCompleted(go, ids.toys), dayIn(go))
                steps.push(
                    go.post(TASK + "/changeStatus", {workEffortId: ids.fish, toStatusId: "WeComplete"}).error || "",
                    isCompleted(go, ids.fish),
                    dayIn(go)
                )
                return steps
            })
            return {
                sam,
                phone: phones.SAM.entries("tasks"),
                bob: day("BOB"),
                household: visit("CAROL", go => dayOf(go.json("Today/Home/day", {view: "household"}))),
                task: visit("CAROL", go => isCompleted(go, ids.toys))
            }
        },
        then({sam, phone, bob, household, task}) {
            const event = "events: Sam's recital"
            sam.slice(0, 3) == ["", true, "today: Feed the fish | " + event]
            sam.slice(3, 6) == ["", false, "today: Feed the fish,Tidy the toy corner | " + event]
            sam.slice(6, 9) == ["", true, "today: Feed the fish | " + event]
            sam.slice(9) == ["", true, event]
            phone == "Feed the fish (done),Tidy the toy corner (done)"
            bob == event
            household.includes("Tidy the toy corner") == false
            task == true
        }
    }
)

feature("neither Carol, who gave the task, nor Bob, who is on it too, has a notice that Sam finished", {
    when() {
        system(() => void ec.factory.waitWorkerPoolEmpty(600))
        return {
            told: ["BOB", "CAROL"].map(told),
            page: visit(
                "CAROL",
                go => go.page("Today/Notifications") + go.page("Today/Notifications", {inboxEnumId: "NinUpdates"})
            )
        }
    },
    then({told, page}) {
        // what he is told of
        told[0].includes("Sam's recital") == true
        has(told[0] + told[1] + page, "Tidy the toy corner", "Feed the fish") == ""
    }
})

feature("a task with an open part under it has no Done until the part is finished, and is not finished around that", {
    when() {
        return {
            carol: visit("CAROL", go => {
                const bread = lineOf(go.json("Today/Home/day"), "Buy the bread").itemKey.split(":")[1]
                const held = offers(go, "Plan the picnic")
                const refused = act(go, ids.picnic, "Plan the picnic")
                const still = isCompleted(go, ids.picnic)
                const first = act(go, bread, "Buy the bread")
                return {
                    held,
                    refused,
                    still,
                    first,
                    free: offers(go, "Plan the picnic"),
                    then: act(go, ids.picnic, "Plan the picnic"),
                    day: dayIn(go)
                }
            })
        }
    },
    then({carol}) {
        carol.held == {page: "start", terminal: "start"}
        carol.refused.length > 0
        carol.still == false
        carol.first == ""
        carol.free == {page: "done,start", terminal: "done,start"}
        carol.then == ""
        carol.day == "events: Sam's recital"
    }
})

feature(
    "what waits for a parent's look is once on the day of each, has no Done, and is gone for both when one has answered on its page",
    {
        when() {
            const {token} = adds("LEE", {firstName: "Sam", lastName: "Jones", householdBundleId: "HOME_CHILD"}, SMITH)
            const joined = invitation(token, "SAM", "join")
            const days = ["BOB", "CAROL", "SAM"].map(day)
            const bob = visit("BOB", go => {
                const {itemKey, appKey, url} = lineOf(go.json("Today/Home/day"), ASKED)
                const done = go.post("Today/Home/act", {itemKey, itemAppKey: appKey, actionKey: "done", title: ASKED}).error || ""
                const [{householdInvitationId}] = rows("mantle.party.HouseholdInvitation", {organizationPartyId: SMITH})
                const offered = offers(go, ASKED)
                const waits = dayIn(go)
                const path = url.replace(/^\/q?apps\//, "").split("?")[0]
                const page = go.page(path)
                return {
                    appKey,
                    offered,
                    done,
                    waits,
                    page,
                    answered: go.post("Household/Invitations/answer", {householdInvitationId, agree: "Y"}).error || ""
                }
            })
            return {joined, days, bob, after: ["BOB", "CAROL"].map(day)}
        },
        then({joined, days, bob, after}) {
            const waits = "waiting: " + ASKED + " | events: Sam's recital"
            joined == ""
            days == [waits, waits, "events: Sam's recital"]
            bob.appKey == "Household"
            bob.offered == {page: "", terminal: ""}
            bob.done.length > 0
            bob.waits == waits
            bob.page.includes("Lee Smith invites Sam Jones to Smith Household.") == true
            bob.answered == ""
            after == ["events: Sam's recital", "events: Sam's recital"]
        }
    }
)
