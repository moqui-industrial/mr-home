// A child's own chores (plan/design-home-auto.md §1, §14): Sam, a child of Jones Household, adds four of them, does one on Today, skips one, moves one to the week after,
// swaps one with Tim, another child, and asks Bob, an organizer, for help with the last. No adult approves any of it: each holds at once, before Bob or Carol has opened
// a page. And no notice reaches an organizer but the help that was asked of Bob.
// Each step is a page or an act of a page as that person's browser asks for it. Only the people are made here.
// Run: ./moq accept mr-home --spec ChoresOwnWalk
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HWO", call, login, signedInAgo})
const {id, change, rows, system, organization, person, joins} = kit
const {walk} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const JONES = id("JONES")
const {visit, named, furnish} = walk({...kit, login, logout, call, home: JONES})
const [RABBIT, SWEEP, ROSES, SHOES, TREE] = [
    "Feed the rabbit",
    "Sweep the porch",
    "Water the roses",
    "Polish the shoes",
    "Cut the tree"
]
const CHORE = "mantle.work.chore.Chore"
const TIME = CHORE + "Occurrence"
const timesOf = choreName => rows(TIME, {choreId: rows(CHORE, {choreName, organizationPartyId: JONES})[0].choreId})
const openOf = choreName => timesOf(choreName).find(row => !row.outcomeEnumId)?.workEffortId
// who has a time now
const who = workEffortId =>
    kit
        .open(rows("mantle.work.effort.WorkEffortParty", {workEffortId}))
        .map(row => row.partyId)
        .sort()
        .join()
const {calendarDateText, addDays} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
// the days of the household, whose zone is the server's
const zones = ec.resource.script("component://mr-mantle/service/mantle/party/TimeZones.js")
const dayIn = days => addDays(zones.dayIn(ec.user.nowTimestamp, zones.organizationZone(JONES)), days)
// the notices that somebody got since they are here, each by its title
const told = name =>
    rows("moqui.security.user.NotificationMessageUser", {userId: id(name)}).map(
        ({notificationMessageId}) => rows("moqui.security.user.NotificationMessage", {notificationMessageId})[0].titleText
    )
const lineOf = (go, title) => {
    const {groups, waiting} = go.json("Today/Home/day")
    return [...Array.from(waiting), ...Array.from(groups).flatMap(({items}) => Array.from(items))].find(item =>
        item.title.includes(title)
    )
}
let press = 0
const act = (go, title, actionKey) => {
    const line = lineOf(go, title)
    if (!line) return title + " is not on the day"
    const {itemKey, appKey} = line
    const out = go.post("Today/Home/act", {itemKey, itemAppKey: appKey, title: line.title, actionKey, clientRef: "HWO" + ++press})
    return out.error || out.messageInfos?.[0]?.message
}
const pressed = (go, name, values) =>
    go.post("Chores/MyChores/" + name, {...values, pageOperationKey: "HWO" + ++press}).error || ""

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            change("mantle.party.Organization", {partyId: JONES, organizationName: "Jones Household"})
            for (const name of ["BOB", "CAROL", "SAM", "TIM"]) person(name, true)
            named({BOB: "Bob Jones", CAROL: "Carol Jones", SAM: "Sam Jones", TIM: "Tim Jones"})
            for (const name of ["BOB", "CAROL"]) joins(name, "JONES", "Member", "ORGANIZER")
            for (const name of ["SAM", "TIM"]) joins(name, "JONES", "Child", "CHILD")
        })
        furnish("BOB", JONES)
    }
})

feature("Sam adds chores, does one on Today, skips one and moves one, and nobody is asked", {
    when() {
        const before = ["BOB", "CAROL"].map(name => told(name).length)
        const sam = visit("SAM", go => {
            const daily = {scheduleEnumId: "ChsDays", repeat: "day", firstDueDate: dayIn(0), passedEnumId: "ChpStays"}
            const added = [RABBIT, SWEEP, ROSES, SHOES, TREE].map(
                choreName =>
                    go.post("Chores/ChoreForm/save", {choreName, who: id("SAM"), ...daily, pageOperationKey: "HWO " + choreName})
                        .error || ""
            )
            return {
                added: added.join(""),
                done: act(go, RABBIT, "done"),
                skipped: pressed(go, "skip", {workEffortId: openOf(SWEEP)}),
                moved: pressed(go, "move", {workEffortId: openOf(ROSES), dueDate: dayIn(8)}),
                left: [RABBIT, SWEEP, ROSES, SHOES].filter(title => lineOf(go, title)).join()
            }
        })
        return {
            ...sam,
            did: [RABBIT, SWEEP]
                .map(name => timesOf(name).find(row => row.outcomeEnumId))
                .map(row => [row.outcomeEnumId, row.closedByPartyId].join()),
            open: [RABBIT, SWEEP, ROSES].map(name => timesOf(name).filter(row => !row.outcomeEnumId).length).join(),
            movedTo: calendarDateText(timesOf(ROSES)[0].movedDate),
            notices: ["BOB", "CAROL"].map((name, at) => told(name).length - before[at])
        }
    },
    then(it) {
        it.added == ""
        it.done == "Done: Feed the rabbit. Next: Tomorrow"
        it.skipped + it.moved == ""
        it.left == SHOES
        it.did == ["ChoDone," + id("SAM"), "ChoSkipped," + id("SAM")]
        it.open == "1,1,1"
        it.movedTo == dayIn(8)
        it.notices == [0, 0]
    }
})

feature("Sam swaps one with Tim, who says yes, and asks Bob for help, which alone reaches an organizer", {
    when() {
        const before = ["BOB", "CAROL"].map(name => told(name).length)
        const count = () => ["BOB", "CAROL"].map((name, at) => told(name).length - before[at]).join()
        const [shoes, tree] = [SHOES, TREE].map(openOf)
        const swap = visit("SAM", go =>
            pressed(go, "ask", {workEffortId: shoes, helpKindEnumId: "WhkSwap", askedPartyId: id("TIM")})
        )
        const still = who(shoes)
        const yes = visit("TIM", go => act(go, SHOES, "yes"))
        const swapped = [still, who(shoes), count()]
        const help = visit("SAM", go =>
            pressed(go, "ask", {workEffortId: tree, helpKindEnumId: "WhkHelp", askedPartyId: id("BOB")})
        )
        const asked = count()
        const helps = visit("BOB", go => act(go, TREE, "yes"))
        const done = visit("TIM", go => act(go, SHOES, "done"))
        return {
            asks: swap + help,
            yes,
            swapped,
            asked,
            notice: told("BOB").slice(-1)[0],
            helps,
            both: who(tree),
            done,
            after: count()
        }
    },
    then(it) {
        it.asks == ""
        it.swapped == [id("SAM"), id("TIM"), "0,0"]
        it.asked == "1,0"
        it.both == [id("BOB"), id("SAM")].join()
        String(it.done).startsWith("Done: Polish the shoes") == true
        // that he helps, that Tim has the shoes and that they are done is told to no organizer
        it.after == "1,0"
    }
})
