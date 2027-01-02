// What is done about something broken at home (plan/design-home-auto.md §8; RepairServices.xml): reported, taken or given, started, waiting, done or dropped, and care that is written down
// afterwards. Who sees a repair is Mantle's work/HouseholdRepairs.js, and who may do each step Mantle's mantle.work.MaintenanceServices, at every call again. This makes one press of several of
// their steps, in one transaction, so that nobody at home meets an approval or a work order.
//
// A press carries the revision of the repair that its page read. One that comes second, as somebody else or the same finger was there first, writes nothing: it answers isChanged false and
// says in message how things are now, and in mayAgain whether the user may still do it, with the revision that it answers. A refusal is an error "CODE: message".
//
// One person of the household has a repair, or a contact from outside comes for it, whom that person may look after. Who gets it next has it instead: a contact who was to come does not
// come any more, and the day of their visit leaves the calendar if it is still to come. CC0 plus patent grant.
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {find: rowsOf, one, ms, uncheckedCall} = lib
const {text, textOrNull, yes, rowsIn} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const repairs = ec.resource.script("component://mr-mantle/service/mantle/work/HouseholdRepairs.js")
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
const belongings = ec.resource.script("component://mr-mantle/service/mantle/product/BelongingAccess.js")
const maintenance = ec.resource.script("component://mr-mantle/service/mantle/work/MaintenanceAccess.js")
const zones = ec.resource.script("component://mr-mantle/service/mantle/party/TimeZones.js")
const files = ec.resource.script("component://mr-mantle/service/mantle/record/RecordContent.js")
const numbers = ec.resource.script("component://mr-home/service/ironstone/home/TypedNumbers.js")
const {L, refuse} = belongings
const {ASSET, FACILITY, PARTY, WORK, ASSIGNEE, CONTRACTOR, URGENCY, touch} = repairs
const MAINTENANCE = "mantle.work.MaintenanceServices."
const METER = "mantle.product.maintenance.AssetMeter"
const OUTCOMES = ["MoutRepaired", "MoutNotRepaired", "MoutNoFault"]
const HOLDS = ["MhrParts", "MhrVendor", "MhrAccess", "MhrOther"]
// why one is dropped: of a report, and of work that somebody had taken
const REJECTS = ["RrWontFix", "RrDuplicate", "RrCantReproduce", "RrRejected"]
const CANCELS = ["McrNotNeeded", "McrReplaced", "McrDuplicate", "McrOther"]
const PICTURES = ["png", "jpg", "jpeg", "gif", "webp", "heic", "heif", "bmp", "tif", "tiff"]
const extensionOf = name => ec.resource.script("component://mr-mantle/service/mantle/record/FileKinds.js").extensionOf(name)
const me = () => ec.user.userAccount?.partyId || null
// A service within the transaction of the press, whose refusal is that of the press
function run(name, parameters) {
    const out = ec.service.sync().name(name).parameters(parameters).call()
    if (ec.message.hasError()) throw new Error(ec.message.getErrorsString().trim())
    return out || {}
}
const call = (name, parameters) => run(MAINTENANCE + name, parameters)
const wrong = words => refuse("PERMISSION_DENIED", words)
const checked = (value, allowed, reason, words) => (allowed.includes(text(value)) ? text(value) : refuse(reason, words))

// ===== what the user may do with a repair, for the page's buttons and before each press =====
function may(repair) {
    const {rights, work, order, isGiven, isReporter} = repair
    const state = repairs.stateOfRepair(repair)
    const isOpen = ["toDo", "working", "waiting"].includes(state)
    const plans = rights.plan || rights.supervise
    // planned care waits until somebody takes it, which approves it
    const mayApprove = work?.statusId !== "WeInPlanning" || rights.supervise
    const works = rights.supervise || (rights.execute && isGiven)
    const begun = ["WeInProgress"].includes(order?.holdFromStatusId)
    const isFree = !holders(repair).length
    return {
        state,
        isOpen,
        isFree,
        take:
            isOpen &&
            !isGiven &&
            rights.execute &&
            (rights.view || rights.supervise) &&
            mayApprove &&
            (plans || isFree) &&
            (!!work || plans),
        give: isOpen && plans && mayApprove,
        start: state === "toDo" && !!work && works && mayApprove,
        wait:
            (state === "working" && (plans || works)) ||
            (state === "toDo" && !!work && (work.statusId === "WeApproved" ? rights.supervise : plans)),
        goOn: state === "waiting" && (begun ? works : rights.supervise),
        finish:
            isOpen &&
            (work ? works && mayApprove && (state !== "waiting" || begun || rights.supervise) : plans && rights.execute),
        drop: isOpen && (state === "working" || (state === "waiting" && begun) ? rights.supervise : isOpen && plans),
        follow: isReporter || rights.view || isGiven
    }
}

// Who has it: somebody of the household, and whoever comes from outside
const contactsOf = ({work}) => (work ? repairs.assigneesOf([work.workEffortId], CONTRACTOR) : [])
const holders = repair => [...repair.assignees, ...contactsOf(repair)].map(row => row.partyId)

// ===== a press that comes second =====
const namesOf = partyIds => {
    const names = lib.partyNames(partyIds)
    return partyIds.map(partyId => names[partyId] || L("Somebody")).join(", ")
}
function nowWords(repair, right) {
    const state = repairs.stateOfRepair(repair)
    if (state === "done") return L("This is done already. Nothing was changed.")
    if (state === "skipped") return L("This was dropped already. Nothing was changed.")
    const others = holders(repair).filter(partyId => partyId !== me())
    if (repair.isGiven && !others.length && right === "take") return L("You have this already. Nothing was changed.")
    const how = {working: L("It is started."), waiting: L("It waits for something.")}[state]
    const who = others.length
        ? L("${names} has this now.", {names: namesOf(others)})
        : L("Somebody changed this in the meantime.")
    return [who, how, L("Nothing was changed.")].filter(Boolean).join(" ")
}
// What is so of a repair for a press of right that read another revision, as an address may carry one; null where that is the one of now
const turned = (repair, right, expectedRevision) =>
    text(expectedRevision) === repairs.revisionOf(repair) ? null : secondWords(repair, right)
const isSeen = repair => repair.isWhole || !repair.work
const secondWords = (repair, right) =>
    isSeen(repair) ? nowWords(repair, right) : L("Somebody has this already. Nothing was changed.")
const answer = (repair, more = {}) => ({
    requestId: repair.request?.requestId || null,
    workEffortId: repair.work?.workEffortId || null,
    revision: repairs.revisionOf(repair),
    isChanged: true,
    ...more
})
// A press on a repair: body writes, with the repair locked, and may answer more. right: of may()
function press(p, right, words, body) {
    const ids = {requestId: p.requestId, workEffortId: p.workEffortId}
    const repair = repairs.lock(ids, p.organizationPartyId)
    const given = text(p.expectedRevision)
    if (!given) refuse("REVISION_REQUIRED", "Open the page again first")
    const can = may(repair)
    if (given !== repairs.revisionOf(repair) || !can.isOpen) {
        return answer(repair, {
            isChanged: false,
            mayAgain: !!isSeen(repair) && can.isOpen && !!can[right],
            message: secondWords(repair, right)
        })
    }
    if (!can[right]) wrong(words)
    const more = body(repair) || {}
    return answer(repairs.read(ids, repair.here), more)
}

// ===== the steps =====
const step = (workEffortId, action, more = {}) => call("transition#MaintenanceWorkOrder", {workEffortId, action, ...more})
// The work order of a repair, made of its report when nobody has it yet. What waits for an approval is approved by who takes it
function workOf({request, work}) {
    if (!work) return call("triage#MaintenanceRequest", {requestId: request.requestId, decision: "create"}).workEffortId
    if (work.statusId === "WeInPlanning") step(work.workEffortId, "approve")
    return work.workEffortId
}
const assign = (workEffortId, partyIds, day = null, here = null) =>
    call("schedule#MaintenanceWorkOrder", {
        workEffortId,
        ...(partyIds ? {assigneePartyIds: partyIds} : {}),
        ...(day ? {estimatedStartDate: noon(day, here)} : {})
    })
// A title is a line of text, and Mantle takes none with markup. Its own answer to one is for who writes HTML
function plain(value) {
    const words = text(value)
    if (/[<>]/.test(words)) refuse("TEXT_INVALID", "Please write it without the signs < and >")
    return words
}
// The middle of a day at home, which is that day also for who reads it some zones away
const noon = (day, here) => new Date(Number(ms(zones.dayStart(day, zones.organizationZone(here)))) + 12 * 3600000)
const isDay = day => /^\d{4}-\d{2}-\d{2}$/.test(day)
const todayAt = here => zones.dayIn(ec.user.nowTimestamp, zones.organizationZone(here))
function dayOf(value, here, isPast) {
    const day = text(value).slice(0, 10)
    if (!day) return null
    if (!isDay(day) || zones.dayStart(day, zones.organizationZone(here)) == null) refuse("DATE_INVALID", "That is not a day")
    if (isPast ? day > todayAt(here) : day < todayAt(here))
        refuse(...(isPast ? ["DATE_FUTURE", "That day is still to come"] : ["DATE_PAST", "That day is over already"]))
    return day
}
// Said on the repair: who reported it and who follows it read it there
function say({requestId, workEffortId}, lines) {
    const escaped = words => WebUtilities.encodeHtml(words).replace(/\r?\n/g, "<br>")
    const body = lines
        .filter(Boolean)
        .map(line => `<p>${escaped(line)}</p>`)
        .join("")
    const {recordEntityName, recordId} = requestId
        ? {recordEntityName: repairs.REQUEST, recordId: requestId}
        : {recordEntityName: WORK, recordId: workEffortId}
    run("mantle.party.CommunicationServices.log#RecordNote", {recordEntityName, recordId, body, contentType: "text/html"})
}
// A file with what is said. isPicture: nothing but a picture. One that is refused takes the whole press with it, so that the form still has all that was typed
function addFile({requestId, workEffortId}, contentFile, isPicture) {
    if (
        contentFile == null ||
        typeof contentFile.getName !== "function" ||
        !(Number(contentFile.size ?? contentFile.getSize?.() ?? 0) > 0)
    )
        return
    if (isPicture && !PICTURES.includes(extensionOf(contentFile.getName()))) refuse("FILE_KIND_MISMATCH", "Choose a picture")
    const fields = {contentFile, description: String(contentFile.getName()).slice(0, 255), contentDate: ec.user.nowTimestamp}
    // a picture says that it is one, as that of a thing does, and a bill is what its name says
    const contentTypeEnumId = PICTURES.includes(extensionOf(contentFile.getName())) ? "RqCntImage" : null
    if (requestId) files.create(repairs.REQUEST, requestId, {...fields, contentTypeEnumId})
    else run("mantle.work.WorkEffortServices.create#WorkEffortContent", {workEffortId, ...fields})
}

// report#Problem
function report(p) {
    const here = repairs.hold(p.organizationPartyId)
    const rights = repairs.rightsIn(here)
    if (!rights.report) wrong("You may not report a problem in this household")
    const isFixed = yes(p.isFixed)
    if (isFixed && !mayFixAtOnce(rights)) wrong("You may not do repairs here. Report it without saying that it is fixed")
    const target = targetOf(p, here)
    const summary = plain(p.summary)
    if (!summary) refuse("SUMMARY_REQUIRED", "Say what is wrong")
    if (summary.length > 255) refuse("TEXT_TOO_LONG", "That is too long. Put the rest under More about it")
    const urgency = text(p.urgency) || "soon"
    if (!Object.hasOwn(URGENCY, urgency)) refuse("VALUE_INVALID", "Say how urgent it is")
    const made = call("report#MaintenanceProblem", {
        organizationPartyId: here,
        ...target,
        summary,
        description: plain(p.details) || null,
        priority: URGENCY[urgency],
        operationKey: textOrNull(p.operationKey)
    })
    const {requestId} = made
    if (made.repeated)
        return {...answer(repairs.read({requestId}, here), {isChanged: false}), message: L("You reported this already.")}
    addFile({requestId}, p.photoFile, true)
    if (isFixed) {
        const repair = repairs.read({requestId}, here)
        settle(repair, {outcomeEnumId: "MoutRepaired", isUsable: "Y"})
    }
    return answer(repairs.read({requestId}, here))
}
const mayFixAtOnce = rights => (rights.plan && rights.execute && rights.view) || (rights.supervise && rights.view)
// What it is about: a thing that the household still has, or a place in use
function targetOf({assetId, facilityId}, here) {
    if (text(assetId)) {
        const row = belongings.thing(assetId, here)
        if (belongings.isGone(row)) refuse("THING_GONE", "That is no longer the household's")
        return {assetId: row.assetId}
    }
    if (!text(facilityId)) refuse("TARGET_REQUIRED", "Say what it is about: a thing or a place")
    return {facilityId: belongings.placeFor(text(facilityId), null, here).facilityId}
}

// take#Repair: who: me, person (partyId) or contractor (contractorPartyId)
function take(p) {
    const who = checked(p.who || "me", ["me", "person", "contractor"], "VALUE_INVALID", "Choose who does it")
    return press(p, who === "me" ? "take" : "give", "You may not say who does this repair", repair => {
        const {here, rights} = repair
        const day = dayOf(p.day, here, false)
        if (who === "contractor") return callContact(repair, p, day)
        if (who === "person" && !text(p.partyId)) refuse("ASSIGNEE_REQUIRED", "Choose who does it")
        const before = repair.assignees.map(row => row.partyId)
        const workEffortId = workOf(repair)
        const partyId = who === "me" ? me() : text(p.partyId)
        const gone = takeOff(workEffortId, contactsOf(repair), here)
        if (rights.plan || rights.supervise) assign(workEffortId, [partyId], day, here)
        else call("take#MaintenanceWorkOrder", {workEffortId})
        const lost = before.filter(each => each !== partyId)
        if (lost.length) tellHolders("passedOn", workEffortId, lost, here, [partyId])
        return gone
    })
}
// A contact comes for it. Who of the household has it keeps it, to look after that, and another contact does not come any more
function callContact({here, ...repair}, p, day) {
    const partyId = sharedContact(p.contractorPartyId)
    const time = timeOf(p.time)
    const isListed = yes(p.inCalendar)
    const visit = repair.work && visitsToCome(repair.work.workEffortId, here)[0]
    // somebody may have changed it in the calendar since the page read it, which changes nothing of the repair
    if (text(p.expectedVisit) !== visitRevision(visit)) {
        const message = L("Somebody changed the day of the visit in the calendar. Nothing was changed.")
        return {isChanged: false, mayAgain: true, visit: "changed", message}
    }
    const isSame = contactsOf(repair).some(row => row.partyId === partyId)
    if (!day && (isListed || time)) refuse("DATE_REQUIRED", "Choose the day too, to put it in the calendar")
    if (time && !isListed && !(visit && isSame))
        refuse("CALENDAR_REQUIRED", "The time goes in the calendar only. Tick that it goes there, or leave the time out")
    const workEffortId = workOf({...repair, here})
    const others = contactsOf(repair).filter(row => row.partyId !== partyId)
    const gone = takeOff(workEffortId, others, here)
    if (!isSame) uncheckedCall("create#" + PARTY, {workEffortId, partyId, roleTypeId: CONTRACTOR, fromDate: ec.user.nowTimestamp})
    if (day) {
        const isPlanned = plannedDay(workEffortId, here) === day
        assign(workEffortId, null, day, here)
        if (!isPlanned) markDay(workEffortId, partyId, day)
    }
    touch(workEffortId)
    if (day && visit && isSame) return {visit: moveVisit(visit, day, time, here)}
    if (isListed) return {visit: addVisit(workEffortId, partyId, day, time, here)}
    return gone
}
// by: of RepairNotices.js, a call with the work, the name of what it is of, and these people
function tellHolders(verb, workEffortId, partyIds, here, more = []) {
    const about = repairs.aboutOf(repairs.read({workEffortId}, here))
    const name =
        about &&
        (about.entity === ASSET
            ? one(ASSET, {assetId: about.id})?.assetName
            : one(FACILITY, {facilityId: about.id})?.facilityName)
    ec.resource
        .script("component://mr-mantle/service/mantle/work/RepairNotices.js")
        [verb](one(WORK, {workEffortId}), name || "", partyIds, ...more)
}

// Who has it, when somebody else ends it
function tellOthers(verb, {assignees}, workEffortId, here) {
    const others = assignees.map(row => row.partyId).filter(partyId => partyId !== me())
    if (others.length) tellHolders(verb, workEffortId, others, here)
}

// ===== the visit of a contact: an event in the calendar of the household, one for a repair =====
// Everybody in the household reads it, a child too: so it says who comes, and not what is broken. It is known by this mark, as somebody may put another event on the repair
const VISIT = "HomeRepairVisit"
const LINK = "mantle.work.effort.WorkEffortRecord"
// Those of these events that are in the household's own calendar now. One that somebody moved into another is theirs, as if it had never been a visit
function inOwnCalendar(ids, here) {
    const calendarId = one("mantle.party.HouseholdProfile", {organizationPartyId: here})?.calendarId
    if (!calendarId || !ids.length) return []
    return Array.from(rowsIn("mantle.work.calendar.CalendarWorkEffort", "workEffortId", ids))
        .filter(row => row.calendarId === calendarId && row.viewOnly !== "Y")
        .map(row => row.workEffortId)
}
const eventsIn = (ids, here) =>
    Array.from(rowsIn(WORK, "workEffortId", inOwnCalendar(ids, here))).filter(row => row.statusId !== "WeCancelled")
const visitsOf = (workEffortId, here) =>
    eventsIn(
        Array.from(
            rowsOf(LINK, {recordEntityName: WORK, recordId: workEffortId}).useCache(false).list(),
            row => row.workEffortId
        ),
        here
    ).filter(row => row.sourceReferenceId === VISIT)
// When it is: {day, time (null for all day), isToCome}
function whenOf(visit, here) {
    const zone = zones.organizationZone(here)
    const at = visit.actualStartDate ?? visit.estimatedStartDate
    if (at == null) {
        const day = lib.calendarDateText(visit.allDayStart)
        return {day, time: null, isToCome: day > todayAt(here)}
    }
    return {
        day: zones.dayIn(at, zone),
        time: ec.l10n.format(at, "HH:mm", null, zone),
        isToCome: ms(at) > ms(ec.user.nowTimestamp)
    }
}
const visitsToCome = (workEffortId, here) => visitsOf(workEffortId, here).filter(row => whenOf(row, here).isToCome)
// When it was as a page read it, for the form of that page: a digest, as the form is also of who may not see the event
function visitRevision(visit) {
    if (!visit) return ""
    const {workEffortId, actualStartDate, estimatedStartDate, estimatedCompletionDate, allDayStart, allDayEnd} = visit
    const when = [actualStartDate ?? estimatedStartDate, estimatedCompletionDate].map(at => String(ms(at) ?? ""))
    const days = [allDayStart, allDayEnd].map(day => (day == null ? "" : lib.calendarDateText(day)))
    let hash = 0x811c9dc5
    for (const sign of [workEffortId, ...when, ...days].join(" ")) hash = Math.imul(hash ^ sign.charCodeAt(0), 0x01000193) >>> 0
    return hash.toString(16)
}
const visitRevisionOf = (workEffortId, here) => visitRevision(workEffortId ? visitsToCome(workEffortId, here)[0] : null)
function timeOf(value) {
    const time = text(value)
    if (!time) return null
    const [, hour, minute] = /^(\d{1,2}):(\d{2})/.exec(time) || []
    if (hour == null || Number(hour) > 23 || Number(minute) > 59) refuse("TIME_INVALID", "That is not a time")
    return hour.padStart(2, "0") + ":" + minute
}
const momentOf = (day, time, here) =>
    ec.l10n.parseTimestamp(`${day} ${time}`, "yyyy-MM-dd HH:mm", null, zones.organizationZone(here))
// The calendar of the household, where the user may put something in it
const today = () => ec.resource.script("component://mr-home/service/ironstone/home/Today.js")
const calendarOf = () =>
    today()
        .calendarChoices()
        .find(row => row.isHousehold)?.key || null
function addVisit(recordId, partyId, day, time, here) {
    const calendarId = calendarOf()
    if (!calendarId) refuse("CALENDAR_UNAVAILABLE", "You cannot put anything in the calendar of the household")
    const {workEffortId} = today().createEvent({
        title: ec.resource.expand("${name} comes", "", {name: lib.partyName(partyId)}),
        startDate: time ? momentOf(day, time, here) : ec.l10n.parseTimestamp(day, "yyyy-MM-dd"),
        allDay: time ? "N" : "Y",
        calendarId,
        recordEntity: WORK,
        recordId
    })
    if (ec.message.hasError()) throw new Error(ec.message.getErrorsString().trim())
    const rows = ec.resource.script("component://mr-mantle/service/mantle/work/WorkRows.js")
    const row = rows.find(WORK).condition({workEffortId}).one()
    row.set("sourceReferenceId", VISIT)
    rows.save(row)
    return "added"
}
// What a press on a repair does to its visit is the system's, as who may give or end a repair may be one who changes nothing in the calendar. Who was asked to be there is told
const onEvent = (name, parametersOf) =>
    ec.artifactExecution.runAsSystem(() => run("mantle.work.EventServices." + name, {...parametersOf(), notify: "Y"}))
// Another day, and with no time given the time that it had
function moveVisit(visit, day, time, here) {
    const had = whenOf(visit, here)
    const at = time || had.time
    if (had.day === day && had.time === at) return null
    const length = had.time ? ms(visit.estimatedCompletionDate) - ms(visit.estimatedStartDate) : 0
    // as the system reads a time, which is in no household
    const told = instant => ec.l10n.format(instant, "yyyy-MM-dd HH:mm")
    onEvent("update#EventOccurrence", () => {
        if (!at) return {workEffortId: visit.workEffortId, start: day, allDay: "Y"}
        const start = momentOf(day, at, here)
        return {
            workEffortId: visit.workEffortId,
            start: told(start),
            end: told(new Date(Number(ms(start)) + (length > 0 ? Number(length) : 3600000))),
            allDay: "N"
        }
    })
    return "moved"
}
// What is still to come of it leaves the calendar, and what was stays. Of one that repeats, these are its later days
function endVisits(workEffortId, here) {
    const ended = visitsOf(workEffortId, here).filter(visit => {
        if (!whenOf(visit, here).isToCome) return endLaterDays(visit, here)
        onEvent("cancel#EventOccurrence", () => ({workEffortId: visit.workEffortId}))
        return true
    })
    return {visit: ended.length ? "ended" : null}
}
const SERIES = "mantle.work.effort.WorkEffortRecurrence"
const LATER_DAYS = 5 * 366
function endLaterDays(visit, here) {
    const {workEffortId} = visit
    if (!one(SERIES, {workEffortId})?.rrule) return false
    const now = Number(ms(ec.user.nowTimestamp))
    const today = todayAt(here)
    const later = ec.artifactExecution.runAsSystem(() =>
        Array.from(
            run("mantle.work.EventServices.get#EventInstances", {
                workEffortList: [visit.getMap()],
                rangeStart: new Date(now),
                rangeEnd: new Date(now + LATER_DAYS * 86400000)
            }).instanceList
        ).filter(row => (row.allDay ? row.startDay > today : Number(row.start) > now))
    )
    // its rule ends now, and only where there is a later day: a series that is over keeps its own end
    if (later.some(row => row.workEffortId === workEffortId))
        onEvent("cancel#EventOccurrence", () => {
            const isAllDay = whenOf(visit, here).time == null
            const instanceStart = isAllDay ? lib.addDays(today, 1) : ec.l10n.format(new Date(now + 60000), "yyyy-MM-dd HH:mm")
            return {workEffortId, scope: "following", instanceStart}
        })
    // one of its days that somebody moved is an event of its own, maybe out of the days that the rule has now
    const moved = eventsIn(
        later.map(row => row.workEffortId).filter(id => id !== workEffortId),
        here
    )
    for (const row of moved) onEvent("cancel#EventOccurrence", () => ({workEffortId: row.workEffortId, scope: "this"}))
    return later.length > 0
}
const plannedDay = (workEffortId, here) => {
    const at = rowsOf(WORK, {workEffortId}).useCache(false).one()?.estimatedStartDate
    return at == null ? null : zones.dayIn(at, zones.organizationZone(here))
}
// On the row of a contact: the day that the repair is planned for is when they come, and nobody had planned it before
const DAY = "HomeRepairDay "
function markDay(workEffortId, partyId, day) {
    for (const {workEffortPartyId} of repairs.assigneesOf([workEffortId], CONTRACTOR).filter(row => row.partyId === partyId))
        uncheckedCall("update#" + PARTY, {workEffortPartyId, comments: DAY + day})
}
// These contacts do not come any more
function takeOff(workEffortId, rows, here) {
    if (!rows.length) return {}
    for (const {workEffortPartyId} of rows) uncheckedCall("update#" + PARTY, {workEffortPartyId, thruDate: ec.user.nowTimestamp})
    // the day that it was planned for goes with the contact whose day it was
    const planned = plannedDay(workEffortId, here)
    if (planned && rows.some(row => row.comments === DAY + planned))
        uncheckedCall("update#" + WORK, {workEffortId, estimatedStartDate: null})
    touch(workEffortId)
    return endVisits(workEffortId, here)
}
// A contact that everybody in the household reads: one's own would be told to the others here
function sharedContact(partyId) {
    const id = text(partyId)
    if (!id) refuse("PARTY_REQUIRED", "Choose a contact")
    const {sharedOf} = ec.resource.script("component://mr-home/service/ironstone/home/HomeAuto.js")
    if (!sharedOf([id]).has(id)) refuse("CONTACT_NOT_SHARED", "Choose a contact that the household shares")
    return id
}
// remove#Contractor
const removeContractor = p =>
    press(p, "give", "You may not say who does this repair", repair => {
        const rows = contactsOf(repair).filter(each => each.partyId === text(p.contractorPartyId))
        if (!rows.length) return {isChanged: false, message: L("That contact is not on this repair any more.")}
        return takeOff(repair.work.workEffortId, rows, repair.here)
    })

const start = p =>
    press(p, "start", "Only who does this repair starts it", repair => {
        const workEffortId = workOf(repair)
        // who starts what nobody has, has it
        if (!holders(repair).length) assign(workEffortId, [me()])
        step(workEffortId, "start")
    })
// wait#ForSomething
const wait = p =>
    press(p, "wait", "Only who does this repair says what it waits for", ({work, request}) => {
        const holdReasonEnumId = checked(p.holdReasonEnumId, HOLDS, "REASON_REQUIRED", "Say what it waits for")
        step(work.workEffortId, "hold", {holdReasonEnumId})
        if (text(p.note)) say({requestId: request?.requestId, workEffortId: work.workEffortId}, [text(p.note)])
    })
const goOn = p =>
    press(p, "goOn", "Only who does this repair goes on with it", ({work}) => void step(work.workEffortId, "resume"))

// finish#Repair
const finish = p => press(p, "finish", "Only who does this repair says that it is done", repair => settle(repair, p))
const OUTCOME_WORDS = {
    MoutRepaired: "Done: it is fixed",
    MoutNotRepaired: "Done, but it is not fixed",
    MoutNoFault: "Done: nothing was wrong"
}
// From wherever it is to done. A repair that nobody had is of who says that it is done
function settle(repair, p) {
    const {here, request} = repair
    const outcomeEnumId = checked(p.outcomeEnumId, OUTCOMES, "OUTCOME_REQUIRED", "Say how it went")
    const day = dayOf(p.day, here, true)
    notLongBefore(day, request, here)
    const workEffortId = workOf(repair)
    if (repair.order?.holdFromStatusId) {
        step(workEffortId, "resume")
        if (one(WORK, {workEffortId}).statusId === "WeInPlanning") step(workEffortId, "approve")
    }
    if (!holders(repair).length) assign(workEffortId, [me()])
    complete(workEffortId, {...p, outcomeEnumId, day}, here)
    const about = {requestId: request?.requestId, workEffortId}
    addFile(about, p.contentFile, false)
    say(about, [L(OUTCOME_WORDS[outcomeEnumId]), text(p.note)])
    tellOthers("finished", repair, workEffortId, here)
    return endVisits(workEffortId, here)
}
// Some fix a thing first and report it some days later, and nobody a year later: then it is the wrong day
const REPORTED_LATE = 31
function notLongBefore(day, request, here) {
    if (!day || !request) return
    const reported = zones.dayIn(request.requestDate, zones.organizationZone(here))
    if (day < lib.addDays(reported, -REPORTED_LATE))
        refuse("DATES_INVALID", "That day is long before it was reported. Choose the day when it was done")
}
// Start, where it was not, the reading and the end. isUsable: of a thing, whether it works; where it is not said, what was not fixed does not
// after: the moment that it comes after, where both are on one day
function complete(workEffortId, {outcomeEnumId, isUsable, day, meterValue, isLess, after}, here) {
    const work = one(WORK, {workEffortId})
    const order = one(repairs.ORDER, {workEffortId})
    const zone = zones.organizationZone(here)
    let at = !day || day === todayAt(here) ? ec.user.nowTimestamp : noon(day, here)
    if (after && ms(at) <= ms(after)) at = new Date(Number(ms(after)) + 1000)
    if (work.statusId === "WeApproved") step(workEffortId, "start", {actualStartDate: at})
    else if (work.actualStartDate && ms(at) < ms(work.actualStartDate)) {
        if (day < zones.dayIn(work.actualStartDate, zone)) refuse("DATES_INVALID", "It was started after that day")
        at = work.actualStartDate
    }
    const works = text(isUsable) ? yes(isUsable) : outcomeEnumId !== "MoutNotRepaired"
    const reading = text(meterValue) ? (numbers.plain(meterValue) ?? text(meterValue)) : null
    if (reading != null) readMeter(order, workEffortId, reading, at, yes(isLess), here)
    step(workEffortId, "complete", {
        outcomeEnumId,
        actualCompletionDate: at,
        ...(order.assetId ? {dispositionEnumId: works ? "MdispAvailable" : "MdispRestricted"} : {})
    })
}
// The meter of a thing with its last reading, or null where it has none: that which the thing says it has, whether it was read yet or not, else by the
// last reading there is
function meterOf(assetId) {
    if (!assetId) return null
    const [own] = ownMeters(assetId)
    if (own) return {...own, meterValue: null, ...meters().lastOf(assetId, own)?.getMap()}
    return Array.from(rowsOf(METER, {assetId}).orderBy("-readingDate,-assetMeterId").limit(1).useCache(false).list())[0] || null
}
const meters = () => ec.resource.script("component://mr-mantle/service/mantle/product/BelongingMeters.js")
const ownMeters = assetId =>
    meters()
        .metersOfThing(one(ASSET, {assetId}))
        .filter(meter => !meter.productMeterId)
const LESS = "That is less than the last reading, ${value}. If it is right, tick that below it"
const SET_BACK = "The meter is new or was set back"
// One that is less than the last is asked about first: it is a slip, or the meter is new or was set back, which isLess says
function readMeter({assetId}, workEffortId, meterValue, readingDate, isLess, here) {
    const [own] = ownMeters(assetId)
    if (own) {
        const [value, day] = [meters().readingValue(meterValue), zones.dayIn(readingDate, zones.organizationZone(here))]
        const ifLower = isLess ? SET_BACK : null
        // on the day of a new meter it is what the new one says, where it can be
        const said = {value, day, ifLower, isBeforeReset: "N", workEffortId, lowerWords: LESS}
        return void meters().write(one(ASSET, {assetId}), own, said, here)
    }
    const meter = meterOf(assetId)
    if (!meter) refuse("METER_UNAVAILABLE", "This has no meter to read")
    const {productMeterId, productMeterTypeId} = meter
    const isLower = Number(meterValue) < Number(String(meter.meterValue)) && ms(readingDate) >= ms(meter.readingDate)
    if (isLower && !isLess) refuse("READING_LOWER", LESS, {value: ec.l10n.format(meter.meterValue, "#,##0.##")})
    const counts = productMeterId && one("mantle.product.maintenance.ProductMeter", {productMeterId})?.isCumulative === "Y"
    run("mantle.product.MaintenanceResourceServices.record#MaintenanceMeter", {
        ...{assetId, meterValue, workEffortId, readingDate},
        ...(productMeterId ? {productMeterId} : {productMeterTypeId}),
        ...(isLower && counts ? {readingReasonEnumId: "AmrReset", changeReason: SET_BACK} : {})
    })
}

// drop#Repair
const drop = p =>
    press(p, "drop", "You may not drop this repair", repair => {
        const {request, work, here} = repair
        const [reason, note] = [p.reasonEnumId, text(p.note)]
        const words = [L("This repair is dropped"), note]
        if (work) {
            const cancelReasonEnumId = checked(reason, CANCELS, "REASON_REQUIRED", "Say why")
            step(work.workEffortId, "cancel", {cancelReasonEnumId})
        } else {
            const requestResolutionEnumId = checked(reason, REJECTS, "REASON_REQUIRED", "Say why")
            call("triage#MaintenanceRequest", {requestId: request.requestId, decision: "reject", requestResolutionEnumId})
        }
        say({requestId: request?.requestId, workEffortId: work?.workEffortId}, words)
        if (work) tellOthers("dropped", repair, work.workEffortId, here)
        return work ? endVisits(work.workEffortId, here) : {}
    })

// record#ServiceDone: care that was done already, made and closed at once. by: me, person (partyId) or contractor (contractorPartyId)
function serviceDone(p) {
    const here = repairs.hold(p.organizationPartyId)
    const rights = repairs.rightsIn(here)
    if (!maySay(rights)) wrong("You may not write down what was done here")
    const target = targetOf(p, here)
    const workEffortName = plain(p.what)
    if (!workEffortName) refuse("NAME_REQUIRED", "Say what was done")
    if (workEffortName.length > 255) refuse("TEXT_TOO_LONG", "That is too long. Put the rest in the note")
    const day = dayOf(p.day, here, true)
    const by = checked(p.by || "me", ["me", "person", "contractor"], "VALUE_INVALID", "Say who did it")
    const doneBy = by === "me" ? me() : by === "contractor" ? sharedContact(p.contractorPartyId) : personHere(p.partyId, here)
    const made = call("create#MaintenanceWorkOrder", {
        ...target,
        workEffortName,
        maintenanceKindEnumId: "MkPreventive",
        operationKey: textOrNull(p.operationKey)
    })
    const {workEffortId} = made
    const read = () => repairs.read({workEffortId}, here)
    if (made.repeated) return answer(read(), {isChanged: false, message: L("This is written down already.")})
    workOf(read())
    const brokenBy = target.assetId && repairs.brokenSince([target.assetId], here).get(target.assetId)
    const works = !brokenBy || yes(p.isWorking)
    // what ended later says how the thing is, so care of a day before that cannot say that it works
    const after = brokenBy && works ? one(WORK, {workEffortId: brokenBy}).actualCompletionDate : null
    if (after && day && day < zones.dayIn(after, zones.organizationZone(here)))
        refuse("DATES_INVALID", "It did not work after that day either. Choose the day since when it works")
    complete(workEffortId, {...p, day, after, outcomeEnumId: "MoutRepaired", isUsable: works ? "Y" : "N"}, here)
    // who did it is written once it is done: nobody is told that they were given it
    uncheckedCall("create#" + PARTY, {
        workEffortId,
        partyId: doneBy,
        roleTypeId: by === "contractor" ? CONTRACTOR : ASSIGNEE,
        fromDate: ec.user.nowTimestamp
    })
    addFile({workEffortId}, p.contentFile, false)
    if (text(p.note)) say({workEffortId}, [text(p.note)])
    return answer(read())
}
const maySay = rights => rights.view && rights.execute && (rights.supervise || rights.plan)
function personHere(partyId, here) {
    const id = text(partyId)
    if (!id) refuse("PARTY_REQUIRED", "Say who did it")
    if (!households.peopleOf(here).includes(id)) refuse("PARTY_UNAVAILABLE", "Choose somebody who lives in this household")
    return id
}
// Who can be given a repair: names alone
function candidates(here) {
    const ids = Array.from(maintenance.assigneesOf(here))
    const names = lib.partyNames(ids)
    return ids.map(partyId => ({partyId, name: names[partyId] || L("Somebody")})).sort((a, b) => a.name.localeCompare(b.name))
}

// find#UnassignedRepairs: for who manages the people and may give the repair to somebody, as the user
function findUnassigned({organizationPartyId}) {
    const here = repairs.home(organizationPartyId)
    if (!access.hasIn("HOUSEHOLD_MEMBER_MANAGE", here)) wrong("You do not manage the people of this household")
    const rights = repairs.rightsIn(here)
    if (!rights.view || !(rights.plan || rights.supervise)) return {repairList: []}
    const left = repairs
        .leftBehind(here)
        .map(row => ({row, repair: repairs.read({workEffortId: row.workEffortId}, here)}))
        .filter(({repair}) => may(repair).give)
        .slice(0, LISTED)
        .map(({row, repair}) => ({...row, revision: repairs.revisionOf(repair)}))
    return {
        repairList: left.map(({formerPartyId, ...row}) => ({...row, formerName: lib.partyName(formerPartyId, {stored: true})}))
    }
}
const LISTED = 50
// search#Repairs
const search = p => repairs.search({...p, organizationPartyId: textOrNull(p.organizationPartyId)})
// find#Repairs
function find(p) {
    const here = repairs.home(p.organizationPartyId)
    const {assetId, facilityId} = {assetId: textOrNull(p.assetId), facilityId: textOrNull(p.facilityId)}
    const {repairList, count, pageIndex, pageSize, isCut, most} = repairs.list({
        organizationPartyId: here,
        state: ["open", "done", "all"].includes(p.state) ? p.state : "open",
        isMine: yes(p.isMine),
        words: p.text,
        assetId,
        facilityIds: !assetId && facilityId ? belongings.inside(facilityId, belongings.places(here)) : null,
        pageIndex: p.pageIndex,
        pageSize: p.pageSize,
        pageNoLimit: p.pageNoLimit
    })
    return {
        repairList,
        // the newest ones alone were looked through
        cutAt: isCut ? most : null,
        repairListCount: count,
        repairListPageIndex: pageIndex,
        repairListPageSize: pageSize,
        repairListPageMaxIndex: Math.max(0, Math.ceil(count / pageSize) - 1),
        repairListPageRangeLow: count ? pageIndex * pageSize + 1 : 0,
        repairListPageRangeHigh: Math.min(count, (pageIndex + 1) * pageSize)
    }
}

;({
    ...{find, search, findUnassigned, report, take, removeContractor, start, wait, goOn, finish, drop, serviceDone},
    ...{may, turned, mayFixAtOnce, maySay, candidates, contactsOf, visitsOf, visitRevisionOf, whenOf, calendarOf, meterOf},
    ...{HOLDS, REJECTS, CANCELS, PICTURES, extensionOf, ASSET}
})
