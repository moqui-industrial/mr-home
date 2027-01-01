// One rule for a chore's Done (plan/design-home-auto.md §4.3, §4.4, §14): Sam, a child of Jones Household, does four daily chores on one day, one in Chores, one on
// Today, one on their phone and one by a Done that waited in the page without a network and is sent twice. Each has one next time, tomorrow. Left for five days, each
// is one thing to do. A chore of six in the evening keeps its day and its hour where it is done late in the evening, when it is tomorrow in UTC, and over the change to
// daylight saving time.
// Each step is a page or an act of a page as Sam's browser asks for it, and the phone's own requests. Only the people are made here.
// Run: ./moq accept mr-home --spec ChoreOneRuleWalk
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HWR", call, login, signedInAgo})
const {id, make, change, rows, system, organization, person, joins} = kit
const {walk} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const JONES = id("JONES")
const {visit, phone, named, furnish} = walk({...kit, login, logout, call, home: JONES})
const CHICAGO = "America/Chicago"
const [HOUR, DAY] = [3600000, 86400000]
const TIME = "mantle.work.chore.ChoreOccurrence"
const CHORES = ["Wash up", "Feed the cat", "Make the bed", "Sweep the hall"]
const at = millis => ec.user.setEffectiveTime(millis)
const wall = (value, format = "yyyy-MM-dd HH:mm") => ec.l10n.format(new Date(Number(value)), format, null, CHICAGO)
const dayOf = days => wall(Date.now() + days * DAY, "yyyy-MM-dd")
const choreOf = choreName => rows("mantle.work.chore.Chore", {choreName, organizationPartyId: JONES})[0].choreId
const timesOf = choreName => rows(TIME, {choreId: choreOf(choreName)})
const openOf = choreName => timesOf(choreName).filter(row => !row.outcomeEnumId)
// "times, open ones, the day and hour of those"
const stateOf = choreName => {
    const open = openOf(choreName)
    const due = open.map(({workEffortId}) =>
        wall(rows("mantle.work.effort.WorkEffort", {workEffortId})[0].estimatedCompletionDate)
    )
    return [timesOf(choreName).length, open.length, ...due].join(", ")
}
const add = (go, choreName, more = {}) =>
    go.post("Chores/ChoreForm/save", {
        ...{
            choreName,
            who: id("SAM"),
            scheduleEnumId: "ChsDays",
            repeat: "day",
            firstDueDate: dayOf(0),
            passedEnumId: "ChpStays"
        },
        ...{pageOperationKey: "HWR " + choreName, ...more}
    }).error
const item = choreName => ({
    itemKey: "mantle.work.effort.WorkEffort:" + openOf(choreName)[0].workEffortId,
    ...{itemAppKey: "Chores", actionKey: "done", title: choreName}
})
// what the page says of a press
const pressed = (go, values) => go.post("Today/Home/act", values).messageInfos?.[0]?.message
// how often each chore is on the day, on the page, in the tray and in the terminal
const shown = go => {
    const texts = ["Today/Home/day", "Today/Panel/Today/day"].map(path => JSON.stringify(go.json(path)))
    const count = (text, part) => text.split(part).length - 1
    const terminal = go.page("Today/DayTui")
    return CHORES.map(name => {
        const title = JSON.stringify(name)
        return [...texts.map(text => count(text, '"title":' + title)), count(terminal, '"text":' + title)].join("")
    }).join()
}
// the job that runs by night, as nobody
function night() {
    logout()
    try {
        ec.service.sync().name("mantle.work.ChoreServices.run#ChoreAdvance").call()
    } finally {
        login("john.doe")
    }
}
// the change to daylight saving time of next year: the second Sunday of March
const springs = () => {
    const year = new Date().getUTCFullYear() + 1
    return Date.UTC(year, 2, 1 + ((7 - new Date(Date.UTC(year, 2, 1)).getUTCDay()) % 7) + 7)
}

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            change("mantle.party.Organization", {partyId: JONES, organizationName: "Jones Household"})
            make("mantle.party.PartySetting", {partyId: JONES, partySettingTypeId: "OrganizationTimeZone", settingValue: CHICAGO})
            for (const name of ["BOB", "SAM"]) {
                person(name, true)
                change("moqui.security.UserAccount", {userId: id(name), timeZone: CHICAGO})
            }
            named({BOB: "Bob Jones", SAM: "Sam Jones"})
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("SAM", "JONES", "Child", "CHILD")
        })
        furnish("BOB", JONES)
    },
    cleanup() {
        at(null)
    }
})

feature(
    "done in Chores, on Today, on the phone and by a press that waited and comes twice, each has one next time on the same day",
    {
        when() {
            const errors = visit("BOB", go => CHORES.map(name => add(go, name)).filter(Boolean))
            const before = visit("SAM", shown)
            const todo = openOf("Make the bed")[0].workEffortId
            const mine = phone("SAM", "HomeLab/Sync")
            const path = "/dav/calendars/" + id("SAM") + "/tasks/" + todo + ".ics"
            const {body, headers} = mine.ask("GET", path)
            const now = new Date().toISOString().replace(/[-:]|\.\d+/g, "")
            const finished = String(body).replace(/^(STATUS|PERCENT-COMPLETE|LAST-MODIFIED):.*\r?\n/gm, "")
            const lines = [
                "STATUS:COMPLETED",
                "COMPLETED:" + now,
                "PERCENT-COMPLETE:100",
                "LAST-MODIFIED:" + now,
                "END:VTODO"
            ].join("\r\n")
            const onPhone = mine.ask("PUT", path, finished.replace("END:VTODO", lines), {
                "If-Match": headers.ETag || headers.etag
            }).status
            const acts = visit("SAM", go => {
                const waited = {...item("Sweep the hall"), clientRef: "HWRWAITED", pressedDate: String(Date.now() - 5 * 60000)}
                return [
                    go.post("Chores/MyChores/complete", {workEffortId: openOf("Wash up")[0].workEffortId, clientRef: "HWRCARD"})
                        .error || "",
                    pressed(go, {...item("Feed the cat"), clientRef: "HWRTODAY"}),
                    ...[1, 2].map(() => pressed(go, waited))
                ]
            })
            return {errors, before, onPhone, acts, after: visit("SAM", shown), states: CHORES.map(stateOf)}
        },
        then({errors, before, onPhone, acts, after, states}) {
            errors.join() == ""
            before == "111,111,111,111"
            onPhone < 300
            acts.join(" | ") ==
                " | Done: Feed the cat. Next: Tomorrow | Done: Sweep the hall. Next: Tomorrow | Done: Sweep the hall. Next: Tomorrow"
            after == "000,000,000,000"
            states.every(state => state.startsWith("2, 1, " + dayOf(1))) == true
        }
    }
)

feature("left for five days, each is one thing to do, and has one next time after it is done", {
    when() {
        const start = Date.now()
        for (let days = 1; days <= 5; days++) {
            at(start + days * DAY)
            night()
        }
        const [left, late] = visit("SAM", go => [
            shown(go),
            go.json("Today/Home/day").groups.find(({key}) => key === "earlier").items
        ])
        const words = visit("SAM", go => pressed(go, {...item("Wash up"), clientRef: "HWRLATE"}))
        return {
            left,
            late: Array.from(late, row => row.whenText.startsWith("Since ")).join(),
            words,
            state: stateOf("Wash up"),
            due: dayOf(6)
        }
    },
    then({left, late, words, state, due}) {
        left == "111,111,111,111"
        late == "true,true,true,true"
        words == "Done: Wash up. Next: Tomorrow"
        state.startsWith("3, 1, " + due) == true
    }
})

feature("done late in the evening, and over the change to daylight saving time, the next is the next day at the same hour", {
    when() {
        const sunday = springs()
        const daysFrom = days => new Date(sunday + days * DAY).toISOString().slice(0, 10)
        const error = visit("BOB", go => add(go, "Lock the shed", {firstDueDate: daysFrom(-2), dueTime: "18:00"}))
        const next = [-2, -1, 0].map(days => {
            // half past nine in the evening in Chicago, which is the next day in UTC
            at(sunday + days * DAY + (days < 0 ? 27.5 : 26.5) * HOUR)
            const here = wall(ec.user.nowTimestamp)
            const message = visit("SAM", go => pressed(go, {...item("Lock the shed"), clientRef: "HWRSHED" + days}))
            return [here, message, stateOf("Lock the shed")].join(" | ")
        })
        return {error, next, due: [-2, -1, 0, 1].map(daysFrom)}
    },
    then({error, next, due}) {
        error == null
        const told = (at, count) =>
            due[at] + " 21:30 | Done: Lock the shed. Next: Tomorrow | " + count + ", 1, " + due[at + 1] + " 18:00"
        next.join("\n") == [told(0, 2), told(1, 3), told(2, 4)].join("\n")
    }
})
