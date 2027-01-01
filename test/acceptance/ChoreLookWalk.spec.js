// A chore that somebody looks at before it is done (plan/design-home-auto.md §4.6, §14). Sam, a child of Jones Household, reads why before they start, on Today and in
// the terminal. Nothing says Done for it: not Today, not the card, not the phone and no call of the service. Ready, it waits for Bob or Carol, who finds one more
// thing and then that it looks good. Bob has one of his own, and somebody else looks at it, not he.
// Each step is a page or an act of a page as that person's browser asks for it. Only the people are made here.
// Run: ./moq accept mr-home --spec ChoreLookWalk
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HWL", call, login, signedInAgo})
const {id, change, rows, system, organization, person, joins, doing} = kit
const {walk} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const JONES = id("JONES")
const {visit, phone, named, furnish} = walk({...kit, login, logout, call, home: JONES})
const TIME = "mantle.work.chore.ChoreOccurrence"
const REASON = "Have an adult see that the ladder is steady"
const [GUTTERS, ALARM] = ["Clean the gutters", "Test the smoke alarm"]
const today = new Date().toISOString().slice(0, 10)
const timesOf = choreName =>
    rows(TIME, {choreId: rows("mantle.work.chore.Chore", {choreName, organizationPartyId: JONES})[0].choreId})
const openOf = choreName => timesOf(choreName).find(row => !row.outcomeEnumId).workEffortId
const day = go => go.json("Today/Home/day")
const lineOf = ({groups, waiting}, title) =>
    [...Array.from(waiting), ...Array.from(groups).flatMap(({items}) => Array.from(items))].find(item =>
        item.title.includes(title)
    )
const keys = line => Array.from(line?.actions || [], ({key}) => key).join()
let press = 0
const act = (go, line, actionKey, more = {}) => {
    const {itemKey, appKey, title} = line
    const {error, messageInfos} = go.post("Today/Home/act", {
        itemKey,
        itemAppKey: appKey,
        title,
        actionKey,
        clientRef: "HWL" + ++press,
        ...more
    })
    return error ? "error: " + error : messageInfos?.[0]?.message
}
const isRefused = answer => answer.startsWith("error: ")

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            change("mantle.party.Organization", {partyId: JONES, organizationName: "Jones Household"})
            for (const name of ["BOB", "CAROL", "SAM"]) person(name, true)
            named({BOB: "Bob Jones", CAROL: "Carol Jones", SAM: "Sam Jones"})
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
        })
        furnish("BOB", JONES)
    }
})

feature("the reason is there before the start, and nothing says Done for a chore that somebody looks at", {
    when() {
        const errors = visit("BOB", go =>
            [
                [GUTTERS, "SAM"],
                [ALARM, "BOB"]
            ]
                .map(([choreName, name]) => {
                    const days = {scheduleEnumId: "ChsDays", repeat: "day", firstDueDate: today, passedEnumId: "ChpStays"}
                    const look = {lookRequired: "Y", lookReason: REASON}
                    return go.post("Chores/ChoreForm/save", {
                        choreName,
                        who: id(name),
                        ...days,
                        ...look,
                        pageOperationKey: "HWL" + name
                    }).error
                })
                .filter(Boolean)
        )
        const workEffortId = openOf(GUTTERS)
        const mine = phone("SAM", "HomeLab/Sync")
        const path = "/dav/calendars/" + id("SAM") + "/tasks/" + workEffortId + ".ics"
        const onPhone = () => {
            const {body, headers} = mine.ask("GET", path)
            const entry = String(body)
                .replace(/^STATUS:.*\r?\n/gm, "")
                .replace("END:VTODO", "STATUS:COMPLETED\r\nPERCENT-COMPLETE:100\r\nEND:VTODO")
            return mine.ask("PUT", path, entry, {"If-Match": headers.ETag || headers.etag}).status
        }
        const before = visit("SAM", go => {
            const line = lineOf(day(go), GUTTERS)
            const terminal = go.page("Today/DayTui")
            const asks = go.page("Today/DayTui", {askKey: line.itemKey, askActionKey: "help"})
            return {
                keys: keys(line),
                says: line.detailList[0],
                // the reason comes before the button
                inTerminal: [terminal.indexOf(REASON) > 0, terminal.indexOf(REASON) < terminal.indexOf('"text":"Start"')].join(),
                asks: ["Whom do you ask?", "Anyone", "Bob Jones", "Carol Jones"].every(text => asks.includes(text)),
                done: isRefused(act(go, line, "done")),
                card: !!go.post("Chores/MyChores/complete", {workEffortId, clientRef: "HWLCARD"}).error
            }
        })
        const direct = doing(
            "SAM",
            () => {
                ec.resource.script("component://mr-mantle/service/mantle/Access.js").enterHousehold(JONES)
                return ec.service
                    .sync()
                    .name("mantle.work.ChoreServices.complete#ChoreOccurrence")
                    .parameters({workEffortId})
                    .call()
            },
            0,
            "Chores"
        )
        return {
            errors,
            before,
            direct: direct.error,
            phoneSays: onPhone(),
            times: timesOf(GUTTERS).map(row => row.outcomeEnumId || "open")
        }
    },
    then({errors, before, direct, phoneSays, times}) {
        errors.join() == ""
        before.keys == "start,help"
        before.says == REASON
        before.inTerminal == "true,true"
        before.asks == true
        before.done == true
        before.card == true
        String(direct).includes("LOOK_REQUIRED") == true
        phoneSays >= 400
        times.join() == "open"
    }
})

feature("ready, it waits for somebody else, comes back with one more thing, and is done when it looks good", {
    when() {
        const ready = visit("SAM", go => [
            act(go, lineOf(day(go), GUTTERS), "start"),
            act(go, lineOf(day(go), GUTTERS), "ready"),
            lineOf(day(go), GUTTERS) ? "on the day" : "waits"
        ])
        const question = visit("BOB", go => {
            const line = lineOf(day(go), GUTTERS)
            return {
                line,
                keys: keys(line),
                nothing: isRefused(act(go, line, "no")),
                more: act(go, line, "no", {text: "Rinse the downpipe"})
            }
        })
        const back = visit("SAM", go => {
            const line = lineOf(day(go), GUTTERS)
            // who did it does not look at it
            const own = isRefused(act(go, question.line, "yes"))
            return {
                keys: keys(line),
                says: line.detailList.includes("One more thing: Rinse the downpipe"),
                own,
                ready: act(go, line, "ready")
            }
        })
        const good = visit("CAROL", go => act(go, lineOf(day(go), GUTTERS), "yes"))
        const closed = timesOf(GUTTERS).find(row => row.outcomeEnumId)
        return {
            ...{ready, question, back, good},
            outcome: [closed.outcomeEnumId, closed.doneByPartyId, closed.lookedByPartyId].join(),
            times: timesOf(GUTTERS).length,
            left: visit("SAM", go => !lineOf(day(go), GUTTERS))
        }
    },
    then({ready, question, back, good, outcome, times, left}) {
        ready.join(" | ") == "Working on it: Clean the gutters | Ready to look at: Clean the gutters | waits"
        question.line.title == "Sam Jones asks if anyone can look at it: Clean the gutters"
        question.line.detailList[0] == REASON
        question.keys == "yes,no"
        question.nothing == true
        question.more == question.line.title + ": One more thing: Rinse the downpipe"
        back.keys == "ready,help"
        back.says == true
        back.own == true
        back.ready == "Ready to look at: Clean the gutters"
        good == question.line.title + ": Done: Clean the gutters"
        outcome == ["ChoDone", id("SAM"), id("CAROL")].join()
        times == 2
        left == true
    }
})

feature("who may look at the work of others does not look at their own", {
    when() {
        const own = visit("BOB", go => {
            for (const key of ["start", "ready"]) act(go, lineOf(day(go), ALARM), key)
            return lineOf(day(go), ALARM) || null
        })
        const question = visit("CAROL", go => lineOf(day(go), ALARM))
        const refused = visit("BOB", go => act(go, question, "yes"))
        return {
            own,
            refused: isRefused(refused),
            asked: question.title,
            good: visit("CAROL", go => act(go, question, "yes")),
            times: timesOf(ALARM).length
        }
    },
    then({own, refused, asked, good, times}) {
        own == null
        refused == true
        good == asked + ": Done: Test the smoke alarm"
        times == 2
    }
})
