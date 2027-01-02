// The repairs of a person's day (plan/design-home-auto.md §1.3, §8.5; RepairTodayServices.xml): what of Home & Auto is on Today, what each button there does, and how many count on its badge.
// Who sees a repair is Mantle's work/HouseholdRepairs.js, and each press goes to the service of the repair's page (RepairServices.xml), with the revision that the day was read with.
//
// On it are the repairs and the care that the person was given, but for what is planned for a later day, and what nobody has that somebody should take now, for who may take it: what was
// reported as Now, and the work of a care plan whose day has come. What is for no day, or waits for something, is there and does not count. Nobody is told here of what somebody else has.
//
// The papers of vehicles that end soon are on it too, for who hears of each (VehiclePapers.js todayOf): what that says is asked apart, so that neither keeps the other off the day.
//
// Done of a repair asks how it went, and of a thing with a meter what it reads: that is asked on its page, which the button opens. Care is done by the press. CC0 plus patent grant.
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
const zones = ec.resource.script("component://mr-mantle/service/mantle/party/TimeZones.js")
const repairs = ec.resource.script("component://mr-mantle/service/mantle/work/HouseholdRepairs.js")
const acts = ec.resource.script("component://mr-home/service/ironstone/home/Repairs.js")
const words = ec.resource.script("component://mr-home/service/ironstone/home/RepairPages.js")
const {text, yes} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const {page} = ec.resource.script("component://mr-mantle/service/mantle/record/RecordRoutes.js")
const Chores = () => ec.resource.script("component://mr-home/service/ironstone/home/Chores.js")
const L = key => ec.l10n.localize(key)
const says = (key, values) => ec.resource.expand(key, "", values)
const {WORK, REQUEST} = repairs
const [ANYONE, OPEN] = ["anyone", "open"]

// The household in use and its day; null for a guest and with none, who have no repairs of it
function dayHere() {
    if (!households.inside(households.mode() || {})) return null
    const here = access.household()
    const zone = zones.organizationZone(here)
    const today = zones.dayIn(ec.user.nowTimestamp, zone)
    return {here, zone, today, before: zones.dayStart(lib.addDays(today, 1), zone)}
}
// Where a row of work stands on the day of who has it: {group, isLate, isDue (it counts)}, or null for what comes later. The day that somebody chose is a plan, and only a due day that passed is late
function standing({statusId, priority, estimatedStartDate, estimatedCompletionDate}, {zone, today}) {
    const [planned, due] = [estimatedStartDate, estimatedCompletionDate].map(at => (at == null ? null : zones.dayIn(at, zone)))
    const isLate = !!due && due < today
    if (planned && planned > today && !isLate && due !== today) return null
    const hasDay = !!planned || !!due || repairs.urgencyOf(priority) === "now"
    const isDue = hasDay && statusId !== "WeOnHold"
    const isEarlier = isLate || (due !== today && !!planned && planned < today)
    return {planned, due, isLate, isDue, group: !isDue ? OPEN : isEarlier ? "earlier" : "today"}
}

// ===== what is on the day =====
function items() {
    const day = dayHere()
    if (!day) return []
    const given = repairs.mine(day.here).map(row => ({row, stands: standing(row, day)}))
    const free = repairs.unclaimed(day.here, day.before).map(row => ({row, isFree: true}))
    return [...given, ...free]
        .filter(({row, stands, isFree}) => !row.isPutOff && (isFree || stands))
        .flatMap(entry => itemOf(entry, day))
        .concat(papersOf(day))
}
function papersOf({here}) {
    try {
        return ec.resource.script("component://mr-home/service/ironstone/home/VehiclePapers.js").todayOf(here)
    } catch (error) {
        ec.logger.error(`Today leaves out the papers of ${here}: ${error?.message ?? error}`)
        return []
    }
}
// One that cannot be read says which it is in the log, and the others are as they are: what the person was given is there by its name alone, and what nobody has is left out, as nothing says that they may see it
function itemOf({row, stands, isFree}, day) {
    const ids = row.workEffortId ? {workEffortId: row.workEffortId} : {requestId: row.requestId}
    try {
        const repair = repairs.read(ids)
        const can = acts.may(repair)
        if (isFree && !(can.isFree && can.take)) return []
        return [described(ids, repair, can, stands, day)]
    } catch (error) {
        // what is not theirs to see is not named
        if (lib.reasonCode(error)) return []
        const how = isFree ? "leaves out the repair that nobody has" : "has by its name alone the repair"
        ec.logger.error(`Today ${how} ${ids.workEffortId || ids.requestId}: ${error?.message ?? error}`)
        return isFree ? [] : [{...keyed(ids), title: row.workEffortName, url: urlOf(ids), group: stands.group}]
    }
}
const keyed = ({workEffortId, requestId}) => ({
    itemKey: workEffortId ? WORK + ":" + workEffortId : REQUEST + ":" + requestId,
    workEffortId: workEffortId || null,
    kind: "repair"
})
const urlOf = ids => page("page.repair", ids)?.url || null
function described(ids, repair, can, stands, day) {
    const {request, work, order, assignees} = repair
    const names = lib.partyNames([...assignees, ...acts.contactsOf(repair)].map(row => row.partyId))
    const me = ec.user.userAccount?.partyId
    const others = assignees.filter(row => row.partyId !== me)
    const isNow = repairs.urgencyOf(work?.priority ?? request?.priority) === "now" && can.state !== "waiting"
    return {
        ...keyed(ids),
        title: titleOf(repair),
        url: urlOf(ids),
        whenText: whenOf(stands || (work && standing(work, day)), isNow, day),
        dueDate: work?.estimatedCompletionDate || null,
        startDate: work?.estimatedStartDate || null,
        isNow,
        group: stands ? stands.group : ANYONE,
        isLate: !!stands?.isLate,
        state: can.state,
        stateText:
            can.state === "waiting" ? L(words.WAITS_FOR[order.holdReasonEnumId] || "Waits for something") : L("Working on it"),
        assignees: others.map(({partyId}) => ({partyId, name: names[partyId]})),
        forPartyIds: assignees.map(row => row.partyId),
        note: words.joined([aboutOf(repair), ...acts.contactsOf(repair).map(({partyId}) => names[partyId])]) || null,
        othersSee: true,
        inHousehold: true,
        actions: actionsOf(ids, repair, can)
    }
}
const titleOf = ({request, work}) => work?.workEffortName || request?.requestName || L("Something is broken")
function aboutOf(repair) {
    const about = repairs.aboutOf(repair)
    if (!about) return null
    return about.entity === repairs.ASSET
        ? lib.one(repairs.ASSET, {assetId: about.id})?.assetName
        : lib.one(repairs.FACILITY, {facilityId: about.id})?.facilityName
}
// What cannot wait is Now, whenever it was planned for; else the day that it is due, or was planned for. What nobody has is of a plan then, and its day is there as if it were theirs
function whenOf(at, isNow, {today}) {
    if (isNow) return L("Now##Repair")
    if (!at) return null
    if (at.due && at.due <= today) return at.isLate ? Chores().dueText({dueDate: at.due, isLate: true}, today) : L("Due today")
    if (!at.planned) return null
    return at.planned === today ? L("Planned for today") : says("Planned for ${day}", {day: Chores().dayText(at.planned, today)})
}
// What comes next first, each with the revision that it was read with
function actionsOf(ids, repair, can) {
    const revision = repairs.revisionOf(repair)
    if (can.isFree && can.take && !repair.isGiven) return [{key: "take", label: L("I'll do it"), revision}]
    if (!repair.isGiven) return []
    const done = asksMore(repair)
        ? {key: "finish", label: L("Done"), isButton: true, url: words.asking(urlOf(ids), "finish", revision)}
        : {key: "done", label: L("Done"), revision}
    return [
        can.goOn && {key: "goOn", label: L("Go on"), isButton: true, revision},
        can.start && {key: "start", label: L("Start"), isButton: true, revision},
        can.finish && can.state !== "waiting" && done
    ].filter(Boolean)
}
// Whether the page has more to ask than that it is done: how a repair went, what a meter reads, and whether a thing that did not work does now
function asksMore(repair) {
    const {here, order} = repair
    if (!words.careOf(repair, "toDo")) return true
    const assetId = order?.assetId
    return !!assetId && (!!acts.meterOf(assetId) || repairs.brokenSince([assetId], here).has(assetId))
}

// ===== what is done with it =====
const missing = () => lib.denied("ITEM_UNAVAILABLE", L("This is not available any more"))
const ACTS = {
    take: {service: "take#Repair", given: {who: "me"}, told: "You do ${title}"},
    start: {service: "start#Repair", told: "Working on it: ${title}"},
    goOn: {service: "continue#Repair", told: "Working on it: ${title}"},
    done: {service: "finish#Repair", told: "Done: ${title}"}
}
// act#TodayItem: nothing of it is taken back here, as its page has what one can do with it then
function act({itemKey, actionKey, undo, expectedRevision}) {
    const [entity, id] = text(itemKey).split(/:(.*)/s)
    const press = Object.hasOwn(ACTS, text(actionKey)) ? ACTS[text(actionKey)] : null
    if (!id || ![WORK, REQUEST].includes(entity) || !press || yes(undo) || !dayHere()) missing()
    const ids = entity === WORK ? {workEffortId: id} : {requestId: id}
    const repair = repairs.read(ids)
    const title = titleOf(repair)
    // how a repair went is not said for them
    if (actionKey === "done" && acts.may(repair).isOpen && asksMore(repair))
        lib.denied("OUTCOME_REQUIRED", L("Say on its page how it went"))
    const given = {...ids, ...press.given, organizationPartyId: repair.here, expectedRevision}
    const out = lib.call(
        "ironstone.home.RepairServices." + press.service,
        actionKey === "done" ? {...given, outcomeEnumId: "MoutRepaired"} : given
    )
    if (ec.message.hasError()) return {}
    return {message: out.isChanged === false ? out.message : says(press.told, {title}), subject: title, canUndo: false}
}

// ===== the badge, and the + menu =====
// count#TodayItems: of what items() has as the person's own, that which is for today or from earlier
function counts() {
    const day = dayHere()
    const due = !day
        ? []
        : repairs
              .mine(day.here)
              .filter(row => !row.isPutOff)
              .map(row => standing(row, day))
              .filter(stands => stands?.isDue)
              // a paper counts once its last day has come
              .concat(papersOf(day).filter(item => ["today", "earlier"].includes(item.group)))
    return {today: due.length, late: due.filter(({isLate}) => isLate).length}
}
// Who reports a problem, as the buttons on the pages have it
const mayReport = () => !!dayHere() && access.hasIn("MAINTENANCE_REQUEST", access.household())

;({items, act, counts, mayReport})
