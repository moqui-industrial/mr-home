// What is done about something broken at home (plan/design-home-auto.md §8; RepairServices.xml): reported, taken or given, started, waiting, done or dropped, and care that is written down
// afterwards. Who sees a repair is Mantle's work/HouseholdRepairs.js, and who may do each step Mantle's mantle.work.MaintenanceServices, at every call again. This makes one press of several of
// their steps, in one transaction, so that nobody at home meets an approval or a work order.
//
// A press carries the revision of the repair that its page read. One that comes second, as somebody else or the same finger was there first, writes nothing: it answers isChanged false and
// says in message how things are now. A refusal is an error "CODE: message". CC0 plus patent grant.
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {find: rowsOf, one, ms, uncheckedCall} = lib
const {text, textOrNull, yes} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const repairs = ec.resource.script("component://mr-mantle/service/mantle/work/HouseholdRepairs.js")
const households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
const belongings = ec.resource.script("component://mr-mantle/service/mantle/product/BelongingAccess.js")
const maintenance = ec.resource.script("component://mr-mantle/service/mantle/work/MaintenanceAccess.js")
const zones = ec.resource.script("component://mr-mantle/service/mantle/party/TimeZones.js")
const files = ec.resource.script("component://mr-mantle/service/mantle/record/RecordContent.js")
const {L, refuse} = belongings
const {ASSET, PARTY, WORK, ASSIGNEE, CONTRACTOR, URGENCY} = repairs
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
    const isFree = !repair.assignees.length
    return {
        state,
        isOpen,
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

// ===== a press that comes second =====
const namesOf = partyIds => {
    const names = lib.partyNames(partyIds)
    return partyIds.map(partyId => names[partyId] || L("Somebody")).join(", ")
}
function nowWords(repair) {
    const state = repairs.stateOfRepair(repair)
    if (state === "done") return L("This is done already. Nothing was changed.")
    if (state === "skipped") return L("This was dropped already. Nothing was changed.")
    const others = repair.assignees.map(row => row.partyId).filter(partyId => partyId !== me())
    if (repair.isGiven && !others.length) return L("You have this already. Nothing was changed.")
    if (others.length) return L("${names} has this now. Nothing was changed.", {names: namesOf(others)})
    return L("Somebody changed this in the meantime. Nothing was changed. Look at it again first.")
}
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
        const isSeen = repair.isWhole || !repair.work
        return answer(repair, {
            isChanged: false,
            message: isSeen ? nowWords(repair) : L("Somebody has this already. Nothing was changed.")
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
    if (requestId) files.create(repairs.REQUEST, requestId, {...fields, contentTypeEnumId: "RqCntUserDefined"})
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
    const summary = text(p.summary)
    if (!summary) refuse("SUMMARY_REQUIRED", "Say what is wrong")
    if (summary.length > 255) refuse("TEXT_TOO_LONG", "That is too long. Put the rest under More about it")
    const urgency = text(p.urgency) || "soon"
    if (!Object.hasOwn(URGENCY, urgency)) refuse("VALUE_INVALID", "Say how urgent it is")
    const made = call("report#MaintenanceProblem", {
        organizationPartyId: here,
        ...target,
        summary,
        description: textOrNull(p.details),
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
        const contractorId = who === "contractor" ? sharedContact(p.contractorPartyId) : null
        if (who === "person" && !text(p.partyId)) refuse("ASSIGNEE_REQUIRED", "Choose who does it")
        const workEffortId = workOf(repair)
        if (contractorId) {
            addContractor(workEffortId, contractorId)
            if (day) assign(workEffortId, null, day, here)
            touch(workEffortId)
            return {contractorPartyId: contractorId}
        }
        const partyId = who === "me" ? me() : text(p.partyId)
        if (rights.plan || rights.supervise) assign(workEffortId, [partyId], day, here)
        else call("take#MaintenanceWorkOrder", {workEffortId})
        return {}
    })
}
// A contact that everybody in the household reads: one's own would be told to the others here
function sharedContact(partyId) {
    const id = text(partyId)
    if (!id) refuse("PARTY_REQUIRED", "Choose a contact")
    const {sharedOf} = ec.resource.script("component://mr-home/service/ironstone/home/HomeAuto.js")
    if (!sharedOf([id]).has(id)) refuse("CONTACT_NOT_SHARED", "Choose a contact that the household shares")
    return id
}
function addContractor(workEffortId, partyId) {
    if (repairs.assigneesOf([workEffortId], CONTRACTOR).some(row => row.partyId === partyId)) return
    uncheckedCall("create#" + PARTY, {workEffortId, partyId, roleTypeId: CONTRACTOR, fromDate: ec.user.nowTimestamp})
}
// Who is on it is part of what a page has read, and Mantle counts the revision of the work order alone
function touch(workEffortId) {
    const row = rowsOf(repairs.ORDER, {workEffortId}).forUpdate(true).one()
    row.set("revision", Number(row.revision || 0) + 1)
    row.update()
}
// remove#Contractor
const removeContractor = p =>
    press(p, "give", "You may not say who does this repair", ({work}) => {
        const row =
            work && repairs.assigneesOf([work.workEffortId], CONTRACTOR).find(each => each.partyId === text(p.contractorPartyId))
        if (!row) return {isChanged: false, message: L("That contact is not on this repair any more.")}
        uncheckedCall("update#" + PARTY, {workEffortPartyId: row.workEffortPartyId, thruDate: ec.user.nowTimestamp})
        touch(work.workEffortId)
        return {}
    })

const start = p =>
    press(p, "start", "Only who does this repair starts it", repair => {
        const workEffortId = workOf(repair)
        // who starts what nobody has, has it
        if (!repair.assignees.length) assign(workEffortId, [me()])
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
    const workEffortId = workOf(repair)
    if (repair.order?.holdFromStatusId) {
        step(workEffortId, "resume")
        if (one(WORK, {workEffortId}).statusId === "WeInPlanning") step(workEffortId, "approve")
    }
    if (!repair.assignees.length && !repairs.assigneesOf([workEffortId], CONTRACTOR).length) assign(workEffortId, [me()])
    complete(workEffortId, {...p, outcomeEnumId, day}, here)
    const about = {requestId: request?.requestId, workEffortId}
    addFile(about, p.contentFile, false)
    say(about, [L(OUTCOME_WORDS[outcomeEnumId]), text(p.note)])
    return {}
}
// Start, where it was not, the reading and the end. isUsable: of a thing, whether it works; where it is not said, what was not fixed does not
// after: the moment that it comes after, where both are on one day
function complete(workEffortId, {outcomeEnumId, isUsable, day, meterValue, after}, here) {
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
    const reading = text(meterValue) ? String(ec.l10n.parseNumber(text(meterValue)) ?? text(meterValue)) : null
    if (reading != null) readMeter(order, workEffortId, reading, at)
    step(workEffortId, "complete", {
        outcomeEnumId,
        actualCompletionDate: at,
        ...(order.assetId ? {dispositionEnumId: works ? "MdispAvailable" : "MdispRestricted"} : {})
    })
}
// The meter of a thing, by its last reading, or null where it has none
const meterOf = assetId =>
    assetId
        ? Array.from(rowsOf(METER, {assetId}).orderBy("-readingDate,-assetMeterId").limit(1).useCache(false).list())[0] || null
        : null
function readMeter({assetId}, workEffortId, meterValue, readingDate) {
    const meter = meterOf(assetId)
    if (!meter) refuse("METER_UNAVAILABLE", "This has no meter to read")
    const {productMeterId, productMeterTypeId} = meter
    run("mantle.product.MaintenanceResourceServices.record#MaintenanceMeter", {
        ...{assetId, meterValue, workEffortId, readingDate},
        ...(productMeterId ? {productMeterId} : {productMeterTypeId})
    })
}

// drop#Repair
const drop = p =>
    press(p, "drop", "You may not drop this repair", ({request, work}) => {
        const [reason, note] = [p.reasonEnumId, text(p.note)]
        const words = [L("We won't do this"), note]
        if (work) {
            const cancelReasonEnumId = checked(reason, CANCELS, "REASON_REQUIRED", "Say why")
            step(work.workEffortId, "cancel", {cancelReasonEnumId})
        } else {
            const requestResolutionEnumId = checked(reason, REJECTS, "REASON_REQUIRED", "Say why")
            call("triage#MaintenanceRequest", {requestId: request.requestId, decision: "reject", requestResolutionEnumId})
        }
        say({requestId: request?.requestId, workEffortId: work?.workEffortId}, words)
    })

// record#ServiceDone: care that was done already, made and closed at once. by: me, person (partyId) or contractor (contractorPartyId)
function serviceDone(p) {
    const here = repairs.hold(p.organizationPartyId)
    const rights = repairs.rightsIn(here)
    if (!maySay(rights)) wrong("You may not write down what was done here")
    const target = targetOf(p, here)
    const workEffortName = text(p.what)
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

// find#Repairs
function find(p) {
    const here = repairs.home(p.organizationPartyId)
    const {assetId, facilityId} = {assetId: textOrNull(p.assetId), facilityId: textOrNull(p.facilityId)}
    const {repairList, count, pageIndex, pageSize} = repairs.list({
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
        repairListCount: count,
        repairListPageIndex: pageIndex,
        repairListPageSize: pageSize,
        repairListPageMaxIndex: Math.max(0, Math.ceil(count / pageSize) - 1),
        repairListPageRangeLow: count ? pageIndex * pageSize + 1 : 0,
        repairListPageRangeHigh: Math.min(count, (pageIndex + 1) * pageSize)
    }
}

;({
    ...{find, report, take, removeContractor, start, wait, goOn, finish, drop, serviceDone},
    ...{may, mayFixAtOnce, maySay, candidates, meterOf, HOLDS, REJECTS, CANCELS, PICTURES, extensionOf, ASSET}
})
