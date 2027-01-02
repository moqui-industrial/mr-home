// The repairs and the care of a person's day (plan/design-home-auto.md §1.3, §8.5; service/ironstone/home/RepairToday.js): what is on Today and for whom, that a press there is that of the repair's
// page and refused in words when it comes second, what waits for the page, what one puts off, and what counts on the badge. Bob organizes the Jones household, Carol is a member of it and organizes the
// Smiths', Sam is a child with Home & Auto who may be given a repair, Leo a child without the app, Gus a guest, and Ada runs the server. Run: ./moq test mr-home --spec HomeRepairToday
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HTR", call, login, signedInAgo})
const {id, make, rows, system} = kit
const {people, inAuto, store, code} = ec.resource.script("component://mr-home/test/HomeBelongingFixture.js").belongings(kit)
const lib = () => ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const chores = () => ec.resource.script("component://mr-home/service/ironstone/home/Chores.js")
const [WORK, ORDER] = ["mantle.work.effort.WorkEffort", "mantle.work.maintenance.MaintenanceWorkOrder"]
const [T, R] = ["ironstone.home.TodayServices.", "ironstone.home.RepairServices."]
const SOURCES = [{service: "ironstone.home.RepairTodayServices.get#TodayItems", label: "Home & Auto", appKey: "HomeAndAuto"}]
const at = {}
const service = (name, parameters = {}) => ec.service.sync().name(name).parameters(parameters).call() || {}
const inDay = (name, body, home) => inAuto(name, body, home, "Today")
const dayFromNow = days => lib().addDays(chores().todayIn(id("JONES")), days)
// noon of a day, where everybody of the spec has the same one
const noon = days => new Date(Date.parse(dayFromNow(days) + "T18:00:00Z"))
const day = (name, home, view = "mine") =>
    inDay(name, () => service(T + "get#TodayView", {sourceServiceNames: SOURCES, view}), home)
const itemsOf = view => Array.from(view.groups || []).flatMap(group => Array.from(group.items))
const itemOf = (view, title) => itemsOf(view).find(item => item.title === title)
const keysOf = item => Array.from(item?.actions || [], action => action.key).join("+")
// "group: title (when; state) keys | ..."
const lines = view =>
    view.error ||
    Array.from(view.groups, ({key, items}) =>
        [
            key + ":",
            Array.from(items, item =>
                [item.title, [item.whenText, item.stateText].filter(Boolean).join("; "), keysOf(item)].filter(Boolean).join(", ")
            ).join(" / ")
        ].join(" ")
    ).join(" | ")
const act = (name, item, actionKey, more = {}) =>
    inDay(name, () =>
        service(T + "act#TodayItem", {
            itemKey: item.itemKey,
            title: item.title,
            appKey: "HomeAndAuto",
            actionKey,
            expectedRevision: Array.from(item.actions).find(action => action.key === actionKey)?.revision,
            sourceServiceNames: SOURCES,
            clientRef: ec.user.randomString(24),
            ...more
        })
    )
const said = ({error, message}) => (error ? code(error) : message)
function badge(name, home) {
    const {today, overdue, error} = inDay(name, () => service(T + "get#ShellCounts").counts, home)
    return error || [today, overdue].join()
}
const repairs = (name, verb, parameters, home) => {
    const out = inAuto(name, () => service(R + verb, parameters), home)
    if (out.error) throw new Error(verb + ": " + out.error)
    return out
}
// reported by somebody, and given to somebody for a day
function repair(summary, {to, days, home = "JONES", by = "BOB", ...more} = {}) {
    const made = repairs(by, "report#Problem", {facilityId: at.garage, summary, ...more}, home)
    if (!to) return made
    return repairs(
        by,
        "take#Repair",
        {
            ...{requestId: made.requestId, expectedRevision: made.revision, who: "person", partyId: id(to)},
            day: days == null ? null : dayFromNow(days)
        },
        home
    )
}
const change = (entity, workEffortId, values) =>
    system(() => {
        const row = ec.entity.find(entity).condition({workEffortId}).one()
        for (const [name, value] of Object.entries(values)) row.set(name, value)
        row.update()
    })
// as a plan makes it for a day, when that is due another day
function care(workEffortName, start, due, {to, ...about} = {}) {
    const {workEffortId} = store("BOB", "mantle.work.MaintenanceServices.create#MaintenanceWorkOrder", {
        ...{workEffortName, maintenanceKindEnumId: "MkPreventive", operationKey: workEffortName},
        ...(about.assetId ? about : {facilityId: at.garage})
    })
    change(ORDER, workEffortId, {sourceEnumId: "MsrcSchedule"})
    change(WORK, workEffortId, {estimatedStartDate: noon(start), estimatedCompletionDate: noon(due)})
    if (to)
        system(() =>
            make(WORK + "Party", {workEffortId, partyId: id(to), roleTypeId: "Assignee", fromDate: ec.user.nowTimestamp})
        )
    return {workEffortId}
}
const revisionOf = (name, workEffortId) =>
    inAuto(name, () => {
        const {read, revisionOf} = ec.resource.script("component://mr-mantle/service/mantle/work/HouseholdRepairs.js")
        return {revision: revisionOf(read({workEffortId}))}
    }).revision
// the services as somebody in no household: how many items, today, late, and whether the + menu has a report
function ofNoHousehold(name) {
    login(id(name), kit.PASSWORD)
    const was = ec.artifactExecution.disableAuthz()
    try {
        const [items, count, offer] = ["get#TodayItems", "count#TodayItems", "get#ProblemOffer"].map(each =>
            service("ironstone.home.RepairTodayServices." + each)
        )
        return [items.items.length, count.today, count.late, offer.offer].join()
    } finally {
        if (!was) ec.artifactExecution.enableAuthz()
        login("john.doe")
    }
}
const statusOf = ({workEffortId}) => rows(WORK, {workEffortId})[0].statusId

spec({
    stepwise: true,
    setupSpec() {
        Object.assign(at, people())
        system(() => {
            for (const userPermissionId of ["MAINTENANCE_EXECUTE", "MAINTENANCE_ASSIGNED_VIEW"])
                make("mantle.party.OrganizationPermission", {
                    ...{userId: id("SAM"), partyId: id("SAM"), organizationPartyId: id("JONES"), userPermissionId},
                    fromDate: 0
                })
        })
        at.mower = store("BOB", "store#Belonging", {assetName: "Mower", facilityId: at.garage}).assetId
        at.door = repair('The door "sticks" & squeaks', {to: "CAROL", days: 0})
        // the day that it was given for is over
        at.lamp = repair("The lamp flickers", {to: "CAROL", days: 0})
        change(WORK, at.lamp.workEffortId, {estimatedStartDate: noon(-2)})
        at.shelf = repair("The shelf leans", {to: "CAROL"})
        repair("The fence wobbles", {to: "CAROL", days: 3})
        at.bike = repair("The brake rubs", {to: "SAM", days: 0})
        at.leak = repair("Water runs out", {urgency: "now", by: "SAM"})
        repair("The gate creaks", {urgency: "later"})
        at.filter = care("Change the filter", -1, 0)
        care("Sweep the chimney", 2, 5)
        at.smoke = care("Test the smoke alarm", -9, -2, {to: "CAROL"})
        at.oil = care("Change the oil", 0, 0, {to: "CAROL", assetId: at.mower})
    }
})

feature(
    "everybody has what they were given, and who may take it what nobody has that is Now or that a plan made due; nobody has a word of another's",
    {
        when() {
            const names = ["CAROL", "BOB", "SAM", "LEO", "GUS"]
            const days = Object.fromEntries(names.map(name => [name, day(name)]))
            return {
                days,
                elsewhere: day("CAROL", "SMITH"),
                badges: names.map(name => badge(name)),
                other: badge("CAROL", "SMITH"),
                // as a push counts for who is in one household, and for who is in two and has to ask
                pushed: ["SAM", "CAROL"].map(name =>
                    Number(system(() => service(T + "get#ShellCounts", {userId: id(name)})).counts.today ?? -1)
                ),
                inNone: ["ADA", "BOB"].map(ofNoHousehold),
                shared: day("BOB", "JONES", "household")
            }
        },
        then({days, elsewhere, badges, other, pushed, inNone, shared}) {
            const free = "anyone: Water runs out, Now, take / Change the filter, Due today, take"
            // one that is planned for a later day is not there yet, and what is for no day is, without a count
            const [earlier, today, open, anyone] = lines(days.CAROL).split(" | ")
            earlier.replace(/(Since|Planned for) \w+/g, "$1 then") ==
                "earlier: Test the smoke alarm, Since then, start+done / The lamp flickers, Planned for then, start+finish"
            today == 'today: Change the oil, Due today, start+done / The door "sticks" & squeaks, Planned for today, start+finish'
            open == "open: The shelf leans, start+finish"
            anyone == free
            itemOf(days.CAROL, "Test the smoke alarm").isLate == true
            // the day that somebody chose is a plan, and no due date
            itemOf(days.CAROL, "The lamp flickers").isLate == false
            itemOf(days.CAROL, "Change the oil").caption == "Mower"
            lines(days.BOB) == free
            lines(days.SAM) == "today: The brake rubs, Planned for today, start+finish"
            lines(days.LEO) == ""
            lines(days.GUS) == ""
            lines(elsewhere) == ""
            badges.join(" ") == "4,1 0,0 1,0 0,0 0,0"
            other == "0,0"
            pushed == [1, -1]
            // no page of HOME opens for who runs the server, and for the services there is no household: what Bob is asked at work is as empty
            inNone == ["0,0,0,false", "0,0,0,false"]
            lines(shared) == free
        }
    }
)

feature(
    "a press is that of the repair's page: what came first counts, what comes second is told so, and a repair says on its page how it went",
    {
        when() {
            const [bob, carol] = ["BOB", "CAROL"].map(name => itemOf(day(name), "Water runs out"))
            const taken = act("BOB", bob, "take")
            const second = act("CAROL", carol, "take")
            const mine = itemOf(day("BOB"), "Water runs out")
            const started = [act("BOB", mine, "start"), act("BOB", mine, "start")]
            const working = itemOf(day("BOB"), "Water runs out")
            const finish = Array.from(working.actions)[0]
            const readAs = revisionOf("BOB", working.itemKey.split(":")[1])
            const care = itemOf(day("CAROL"), "Change the oil")
            const done = [act("CAROL", care, "done"), act("CAROL", care, "done")]
            return {
                ...{taken, second, started, working, finish, readAs, done},
                oil: statusOf(at.oil),
                // what a page would not send: how it went is not left out, a revision is, somebody else's, and what is no action
                forced: [
                    act("BOB", working, "done", {expectedRevision: readAs}),
                    act("SAM", working, "start", {expectedRevision: "w1"}),
                    act("BOB", working, "start", {expectedRevision: null}),
                    act("BOB", working, "drop"),
                    act("BOB", working, "take", {undo: true}),
                    act("CAROL", {itemKey: "mantle.work.effort.WorkEffort:HTR_NONE", actions: []}, "take", {
                        expectedRevision: "w1"
                    }),
                    act("LEO", working, "take", {expectedRevision: "w1"}),
                    act("GUS", working, "take", {expectedRevision: "w1"}),
                    // what is not on their day they do not put off
                    ...["SAM", "GUS"].map(name =>
                        act(name, {itemKey: WORK + ":" + at.filter.workEffortId, actions: []}, "snooze")
                    )
                ].map(said)
            }
        },
        then({taken, second, started, working, finish, readAs, done, oil, forced}) {
            said(taken) == "You do Water runs out"
            taken.canUndo == false
            said(second) == "BOB Jones has this now. Nothing was changed."
            said(started[0]) == "Working on it: Water runs out"
            said(started[1]).endsWith("Nothing was changed.") == true
            keysOf(working) == "finish"
            working.stateText == "Working on it"
            finish.url.includes("HomeAndAuto/Repairs/RepairDetail") == true
            finish.url.endsWith("&asOf=" + readAs + "&_openDialog=FinishDialog") == true
            said(done[0]) == "Done: Change the oil"
            said(done[1]) == "This is done already. Nothing was changed."
            oil == "WeClosed"
            // who reported it reads no name there
            forced.slice(0, 3).join(" / ") ==
                "OUTCOME_REQUIRED / Somebody has this already. Nothing was changed. / REVISION_REQUIRED"
            forced.slice(3, 6).join(" / ") == "ITEM_UNAVAILABLE / ITEM_UNAVAILABLE / RECORD_UNAVAILABLE"
            forced.slice(6, 8).join(" / ") == "RECORD_UNAVAILABLE / ITEM_UNAVAILABLE"
            forced.slice(8).every(answer => answer.startsWith("This is not on your Today")) == true
        }
    }
)

feature(
    "what waits stays there and does not count, what one puts off stays away for them alone, and one that cannot be read leaves the others",
    {
        when() {
            const now = revisionOf("CAROL", at.door.workEffortId)
            repairs("CAROL", "start#Repair", {workEffortId: at.door.workEffortId, expectedRevision: now})
            const then = revisionOf("CAROL", at.door.workEffortId)
            repairs("CAROL", "wait#ForSomething", {
                ...{workEffortId: at.door.workEffortId, expectedRevision: then, holdReasonEnumId: "MhrParts"}
            })
            const waiting = itemOf(day("CAROL"), 'The door "sticks" & squeaks')
            const before = badge("CAROL")
            const off = ["The lamp flickers", "Change the filter"].map(
                title => act("CAROL", itemOf(day("CAROL"), title), "snooze").message
            )
            const rest = [day("CAROL"), badge("CAROL"), itemOf(day("BOB"), "Change the filter")]
            // one of them that fails as it is read
            const acts = ec.resource.script("component://mr-home/service/ironstone/home/Repairs.js")
            const {may} = acts
            acts.may = repair => {
                if ([at.shelf, at.filter].some(each => each.workEffortId === repair.work?.workEffortId))
                    throw new Error("This one is broken")
                return may(repair)
            }
            const itemsFor = name =>
                inDay(name, () => ({
                    items: ec.resource.script("component://mr-home/service/ironstone/home/RepairToday.js").items()
                })).items
            let [odd, free] = [null, null]
            try {
                odd = itemsFor("CAROL")
                free = itemsFor("BOB")
            } finally {
                acts.may = may
            }
            // an app that is off for them: what they were given is not counted either
            kit.as("BOB", "ironstone.home.AccessServices.store#MemberApp", {
                ...{
                    householdPartyId: id("JONES"),
                    householdMemberId: kit.memberId("SAM", "JONES"),
                    appKey: "HomeAndAuto",
                    on: false
                }
            })
            return {waiting, before, off, rest, odd, free, withoutApp: badge("SAM")}
        },
        then({waiting, before, off, rest, odd, free, withoutApp}) {
            waiting.stateText == "Waits for a part"
            keysOf(waiting) == "goOn"
            before == "2,1"
            off == ["The lamp flickers is back tomorrow at 9:00", "Change the filter is back tomorrow at 9:00"]
            itemOf(rest[0], "The lamp flickers") == null
            itemOf(rest[0], "Change the filter") == null
            rest[1] == "1,1"
            keysOf(rest[2]) == "take"
            // by its name and its page, with nothing to press
            odd.length == itemsOf(rest[0]).length
            const broken = odd.find(item => item.title === "The shelf leans")
            keysOf(broken) == ""
            broken.url.includes("workEffortId=" + at.shelf.workEffortId) == true
            odd.filter(item => item.actions?.length).length == odd.length - 1
            // what nobody has is left out, as nothing says that he may see it
            free.map(item => item.title).join() == "Water runs out"
            withoutApp == "0,0"
        }
    }
)
