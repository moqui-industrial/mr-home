// The pages of repairs as they read (plan/design-home-auto.md §8.5): the report, the list, one repair from the report to the end, and what a button does. Who sees a repair is Mantle's
// work/HouseholdRepairs.js and what is done about it Repairs.js, at every call again; nothing here decides it. CC0 plus patent grant.
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {find: rowsOf, one, ms} = lib
const {text, textOrNull, rowsIn, unique} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const pages = ec.resource.script("component://mr-home/service/ironstone/home/PlacePages.js")
const {says, call, list, part, ofPage, todayHere, dayText, capabilities} = pages
const mantle = ec.resource.script("component://mr-mantle/service/mantle/work/HouseholdRepairs.js")
const acts = ec.resource.script("component://mr-home/service/ironstone/home/Repairs.js")
const households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
const zones = ec.resource.script("component://mr-mantle/service/mantle/party/TimeZones.js")
const files = ec.resource.script("component://mr-mantle/service/mantle/record/RecordContent.js")
const belongings = () => ec.resource.script("component://mr-home/service/ironstone/home/BelongingPages.js")
const {plain} = ec.resource.script("component://mr-home/service/ironstone/home/TypedNumbers.js")
const REPAIRS = "ironstone.home.RepairServices."
const L = words => ec.l10n.localize(words)
const here = () => ec.context.get("householdPartyId")
const tell = (words, type = "success") => ec.message.addMessage(words, type)
// What a refusal says without its code
const reasonOf = error => String(error?.message ?? error).replace(/^(?:Error: )*(?:[A-Z]+_[A-Z_]+: )?/, "")

// ===== words =====
const {HOME_WORDS} = ec.resource.script("component://mr-mantle/service/mantle/work/StatusWords.js")
const STATES = {
    toDo: [HOME_WORDS.WeApproved, "grey-7"],
    working: [HOME_WORDS.WeInProgress, "info"],
    waiting: [HOME_WORDS.WeOnHold, "warning"],
    done: [HOME_WORDS.WeComplete, "positive"],
    // a chore that is skipped comes again, and this does not
    skipped: ["Dropped", "grey-7"]
}
const stateWords = state => ({stateText: L(STATES[state][0]), stateColor: STATES[state][1]})
const WAITS = {
    MhrParts: "A part or something to buy",
    MhrVendor: "Somebody who comes to do it",
    MhrAccess: "A time when one can get at it",
    MhrOther: "Something else"
}
const WAITS_FOR = {
    MhrParts: "Waits for a part",
    MhrVendor: "Waits for somebody who comes to do it",
    MhrAccess: "Waits until one can get at it",
    MhrOther: "Waits for something"
}
const WHY = {
    ...{
        McrNotNeeded: "It is not needed any more",
        McrReplaced: "We get a new one instead",
        McrDuplicate: "It was reported twice",
        McrOther: "Another reason"
    },
    ...{
        RrWontFix: "We leave it as it is",
        RrDuplicate: "It was reported twice",
        RrCantReproduce: "Nothing is wrong with it",
        RrRejected: "Another reason"
    }
}
const OUTCOMES = {MoutRepaired: "Fixed", MoutNotRepaired: "Not fixed", MoutNoFault: "Nothing was wrong"}
const URGENT = {now: "Now: it is not safe, or it does damage", soon: "Soon", later: "Some time"}
const optionsOf = (words, keys = Object.keys(words)) => keys.map(key => ({key, text: L(words[key])}))
const named = (words, key) => (key && words[key] ? L(words[key]) : null)
const dayIn = instant => (instant == null ? null : zones.dayIn(instant, zones.organizationZone(here())))
const whenText = instant => (instant == null ? "" : dayText(dayIn(instant), todayHere()))
const joined = parts => parts.filter(Boolean).join(" · ")

// ===== the list =====
// What to say of a row of Mantle's list
function rowOf(row) {
    const isOpen = !["done", "skipped"].includes(row.state)
    return {
        requestId: row.requestId,
        workEffortId: row.workEffortId,
        // the address of one that was taken is the work's, so that a link to it says no more than it has to
        ids: row.workEffortId
            ? {workEffortId: row.workEffortId, requestId: null}
            : {requestId: row.requestId, workEffortId: null},
        repairName: row.name || L("Something is broken"),
        aboutText: joined([row.thingName, row.placeName]),
        ...stateWords(row.state),
        urgentText: isOpen && row.urgency === "now" ? L("Now##Repair") : null,
        whoText: [...row.assigneeNames, ...row.contractorNames].filter(Boolean).join(", ") || (isOpen ? L("Nobody yet") : ""),
        sinceText: whenText(row.endedAt ?? row.since),
        waitText: row.state === "waiting" ? named(WAITS_FOR, row.holdReasonEnumId) : null,
        howText:
            row.state === "done" && row.outcomeEnumId === "MoutNotRepaired"
                ? L("Not fixed")
                : row.state === "skipped"
                  ? named(WHY, row.cancelReasonEnumId)
                  : null
    }
}
// Of a row of search#Repairs: what it is, how it stands and what it is of
function foundOf(row) {
    const {ids, repairName, aboutText, stateText} = rowOf({...row, assigneeNames: [], contractorNames: []})
    const isWritten = row.isService && row.state === "done"
    const kindText = L(isWritten ? "Service done" : row.isService ? "Care##Home" : "Repair##Home")
    return {ids, title: repairName, subtitle: joined([kindText, isWritten ? null : stateText, aboutText])}
}
function listed(asked) {
    const {out, failure} = part(REPAIRS + "find#Repairs", ofPage(asked))
    return {
        failure,
        count: out?.repairListCount || 0,
        rows: list(out?.repairList).map(rowOf),
        cutText: out?.cutAt
            ? says("Only the newest ${count} are looked through. There are older ones.", {
                  count: ec.l10n.format(out.cutAt, "#,##0")
              })
            : null,
        out
    }
}
const WRONG = {open: "What is wrong", done: "What was wrong", all: "What is or was wrong"}
const SHOWN = Object.keys(WRONG)
function find(asked) {
    const state = SHOWN.includes(asked.show) ? asked.show : "open"
    const {failure, rows, cutText, out} = listed({
        state,
        isMine: asked.isMine === "Y",
        text: textOrNull(asked.words),
        assetId: textOrNull(asked.assetId),
        facilityId: textOrNull(asked.facilityId),
        pageIndex: asked.pageIndex,
        pageSize: asked.pageSize,
        // all of them on one page, for a file
        pageNoLimit: ec.context.get("pageNoLimit")
    })
    const isFiltered =
        ["words", "assetId", "facilityId"].some(name => text(asked[name])) || asked.isMine === "Y" || state !== "open"
    return {
        failure,
        repairList: rows,
        ...Object.fromEntries(
            Object.entries(out || {}).filter(([name]) => name.startsWith("repairListPage") || name === "repairListCount")
        ),
        state,
        wordsTitle: L(WRONG[state]),
        cutText,
        isFiltered,
        filterText: joined([
            text(asked.assetId) ? belongings().chosen("thing", asked.assetId)[0]?.text : null,
            text(asked.facilityId) ? belongings().chosen("place", asked.facilityId)[0]?.text : null
        ]),
        ...mayHere()
    }
}
// What the buttons above a list need
function mayHere() {
    try {
        const rights = mantle.rightsIn(mantle.home(here()))
        return {
            mayReport: rights.report,
            maySay: acts.maySay(rights),
            seesAll: rights.view,
            seesAny: rights.view || rights.report || rights.viewOwn || rights.execute
        }
    } catch (error) {
        if (!lib.reasonCode(error)) throw error
        return {mayReport: false, maySay: false, seesAll: false, seesAny: false}
    }
}
// Those of a thing or a place that are not done, for its page
function openOf(target) {
    const {failure, rows, count, cutText} = listed({...target, state: "open", pageSize: 50})
    return {failure, repairList: rows, cutText, moreCount: Math.max(0, count - rows.length), ...mayHere()}
}
// The part of Home: a few of them, the urgent ones first
function atHome() {
    const may = mayHere()
    if (!may.seesAny) return {isShown: false}
    const {failure, rows, count} = listed({state: "open", pageSize: 5})
    return {
        failure,
        repairList: rows,
        moreCount: Math.max(0, count - rows.length),
        ...may,
        isShown: may.mayReport || rows.length > 0 || !!failure
    }
}
// Whether a thing does not work properly since the last repair of it
const isBroken = assetId => mantle.brokenSince([assetId], here()).has(assetId)

// ===== one repair =====
// An address that opens a dialog of the page, for what a page or a list read at this revision. Where the repair is another by then the page opens without it and says what is so
const DIALOGS = {finish: "FinishDialog", give: "GiveDialog"}
const asking = (url, verb, revision) =>
    url && `${url}${url.includes("?") ? "&" : "?"}asOf=${encodeURIComponent(revision)}&_openDialog=${DIALOGS[verb]}`
// The dialogs by their ids, and what to say first. asked is the dialog of the address, which the page has as it opens and not as it is drawn again: that of a repair that turned has another id
// then, so that it is there for its button and does not open
function dialogsOf(repair, {asOf, asked}) {
    const verb = Object.keys(DIALOGS).find(name => DIALOGS[name] === asked)
    const turnedText = verb && text(asOf) ? acts.turned(repair, verb, asOf) : null
    return {turnedText, dialogIds: {...DIALOGS, ...(turnedText ? {[verb]: DIALOGS[verb] + "Now"} : {})}}
}
function repairOf({requestId, workEffortId, asOf, asked}) {
    let repair
    try {
        repair = mantle.read({requestId, workEffortId}, here())
    } catch (error) {
        if (!lib.reasonCode(error)) throw error
        return {failure: reasonOf(error)}
    }
    const {request, work, order, rights, assignees, isWhole, isGiven, isReporter} = repair
    const can = acts.may(repair)
    const {state, isOpen} = can
    const about = aboutOf(mantle.aboutOf(repair))
    const contractors = acts.contactsOf(repair)
    const names = lib.partyNames([...assignees, ...contractors].map(row => row.partyId).concat(request?.filedByPartyId || []))
    const nameOf = partyId => names[partyId] || L("Somebody")
    const record = mantle.recordOf(repair)
    const canShare = isWhole || !work
    const reporter = request?.filedByPartyId
    const care = careOf(repair, state)
    const photos = photosOf(record)
    const visit = isWhole && contractors.length ? visitOf(work.workEffortId) : null
    const holderText = [...assignees, ...contractors].map(row => nameOf(row.partyId)).join(", ")
    const {at, primary} = buttonsOf(can, isGiven, !assignees.length && contractors.length > 0)
    return {
        repair: {
            requestId: request?.requestId || null,
            workEffortId: work?.workEffortId || null,
            revision: mantle.revisionOf(repair),
            name: (isWhole && work?.workEffortName) || request?.requestName || work?.workEffortName || "",
            details: request?.description || (isWhole ? work?.description : null) || null
        },
        // as the page is asked for, so that it stays at its address
        ids: {requestId: text(requestId) || null, workEffortId: text(requestId) ? null : text(workEffortId) || null},
        ...dialogsOf(repair, {asOf, asked}),
        ...stateWords(state),
        isOpen,
        about,
        isUrgent: isOpen && mantle.urgencyOf(work?.priority ?? request?.priority) === "now",
        reportedText: request
            ? says(reporter ? "${name} reported it · ${day}" : "Reported ${day}", {
                  name: reporter ? nameOf(reporter) : "",
                  day: whenText(request.requestDate)
              })
            : null,
        aboutTitle: L(care ? (care === "toDo" ? "What is to do" : "What was done") : "What's wrong"),
        whoText: assignees.length
            ? (names => (care && state === "done" ? says("${name} did it", {name: names}) : names))(
                  assignees.map(row => nameOf(row.partyId)).join(", ")
              )
            : isOpen && !contractors.length
              ? L("Nobody has it yet")
              : null,
        contractorList: contractors.map(row => ({...reachOf(row.partyId), partyId: row.partyId, name: nameOf(row.partyId)})),
        visit,
        lines: linesOf(repair, state, visit, care),
        photoList: photos.slice(0, PHOTOS).map(row => ({
            ...row,
            photoText: says("Photo of ${name}", {name: request?.requestName || work?.workEffortName || ""})
        })),
        record,
        // who reported it reads what is added, and may be somebody who sees no other repair
        sharedText:
            canShare && reporter && reporter !== ec.user.userAccount?.partyId
                ? says("${name}, who reported it, sees what is written and added here too.", {name: nameOf(reporter)})
                : null,
        can,
        morePhotosText: photos.length > PHOTOS ? says("${count} more under Files", {count: photos.length - PHOTOS}) : null,
        primary,
        at,
        hasMore: Object.values(at).includes("more") || can.wait || can.drop,
        // in a terminal, which has the buttons of the larger forms beside the others
        hasMoreThere: ["take", "start", "goOn"].some(name => at[name] === "more") || can.wait || can.drop,
        // in a dialog that gives it or ends it, which covers the page
        holderText: holderText ? says("It is with ${names} now.", {names: holderText}) : null,
        insteadText: says("I'll do it instead of ${names}", {names: holderText}),
        insteadAsks: joinedWords([
            says("It is with ${names} now. Take it over?", {names: holderText}),
            assignees.length ? L("Who had it is told.") : null,
            contractors.length ? L("The contact is not told: call them.") : null
        ]),
        mayFollow: isOpen && can.follow && !isGiven && !followed(record),
        showsHistory: isWhole || !work,
        historyList: isWhole || !work ? historyOf(repair, nameOf, care) : [],
        forms: isOpen ? formsOf(repair, can, visit, contractors, nameOf) : {},
        isReporter,
        isMine: isGiven,
        seesAll: rights.view
    }
}
const PHOTOS = 4
const joinedWords = parts => parts.filter(Boolean).join(" ")
// Care is no repair, so its page speaks of what was done: toDo, done (of a plan, which somebody started and finished) or written (down afterwards); null for a repair
function careOf({request, order}, state) {
    if (request || !order || order.maintenanceKindEnumId === "MkCorrective") return null
    return state !== "done" ? "toDo" : order.sourceEnumId === "MsrcSchedule" ? "done" : "written"
}
// Where each step is: main, the one next step; beside it; or more, in the menu. It is the turn of who has it, of anybody who may while nobody has, and of who looks after it while a contact
// comes. Who may act for somebody else finds that in the menu
function buttonsOf(can, isGiven, isContacts) {
    const turn = isGiven ? ["start", "goOn", "finish"] : can.isFree ? ["take", "give"] : isContacts ? ["goOn", "finish"] : []
    const primary = turn.find(name => can[name]) || null
    const place = name => (!can[name] ? null : name === primary ? "main" : isGiven && name === "finish" ? "beside" : "more")
    return {primary, at: Object.fromEntries(["take", "give", "start", "goOn", "finish"].map(name => [name, place(name)]))}
}
// The day of a contact in the calendar, for who reads that there
function visitOf(workEffortId) {
    const event = acts.visitsOf(workEffortId, here()).pop()
    if (!event) return null
    const {canView} = call("mantle.work.EventServices.check#EventAccess", {workEffortId: event.workEffortId, permission: "none"})
    if (!canView) return null
    const {day, time} = acts.whenOf(event, here())
    return {
        ...{workEffortId: event.workEffortId, day, time},
        visitText: joined([says("In the calendar: ${day}", {day: Chores().dayText(day, todayHere())}), time])
    }
}
// What is so beside the state, each as a line; who sees their own report alone is told how it stands and no more
function linesOf({work, order, request, isWhole}, state, visit, care) {
    if (!order) return state === "skipped" ? [named(WHY, request?.requestResolutionEnumId)].filter(Boolean) : []
    const waits = state === "waiting" ? named(WAITS_FOR, order.holdReasonEnumId) : null
    if (!isWhole)
        return [waits, state === "done" && order.outcomeEnumId === "MoutNotRepaired" ? L("It is not fixed") : null].filter(
            Boolean
        )
    const planned = work.estimatedStartDate && ["toDo", "waiting"].includes(state) ? dayIn(work.estimatedStartDate) : null
    return [
        waits,
        planned && planned !== visit?.day ? says("Planned for ${day}", {day: Chores().dayText(planned, todayHere())}) : null,
        state === "working" && work.actualStartDate ? says("Started ${day}", {day: whenText(work.actualStartDate)}) : null,
        state === "done"
            ? joined([
                  care && order.outcomeEnumId === "MoutRepaired" ? null : named(OUTCOMES, order.outcomeEnumId),
                  whenText(work.actualCompletionDate),
                  care !== "written" && order.dispositionEnumId === "MdispRestricted" ? L("It does not work properly") : null
              ])
            : null,
        state === "skipped" ? named(WHY, order.cancelReasonEnumId) : null
    ].filter(Boolean)
}
const Chores = () => ec.resource.script("component://mr-home/service/ironstone/home/Chores.js")
// What it is of: {name, kind, assetId, facilityId, placeName}; a name alone where it does not open for the user
function aboutOf(target) {
    if (!target) return null
    if (target.entity === mantle.FACILITY) {
        const row = one(mantle.FACILITY, {facilityId: target.id})
        return {facilityId: target.id, name: row?.facilityName || "", assetId: null, opens: seesPlaces()}
    }
    const row = one(mantle.ASSET, {assetId: target.id})
    const place = row?.facilityId ? one(mantle.FACILITY, {facilityId: row.facilityId}) : null
    return {
        assetId: target.id,
        name: row?.assetName || "",
        facilityId: row?.facilityId || null,
        placeName: place?.facilityName || null,
        opens: seesPlaces()
    }
}
const seesPlaces = () => capabilities().includes("MAINTENANCE_RESOURCE_VIEW")
// Of a contact of the household how they are reached, as the page of a place has it
function reachOf(partyId) {
    const {phoneNumber, emailAddress} = ec.resource
        .script("component://mr-home/service/ironstone/home/HomeAuto.js")
        .reachOf([partyId])(partyId)
    return {phoneNumber, emailAddress, phoneUrl: phoneNumber ? "tel:" + phoneNumber.replace(/[^\d+]/g, "") : null}
}
const followed = ({recordEntityName, recordId}) =>
    rowsOf("mantle.record.RecordFollower", {recordEntityName, recordId, userId: ec.user.userId}).count() > 0

// ===== its photos =====
// A task has its files in an entity of its own
const filesOf = (recordEntityName, recordId) =>
    recordEntityName === mantle.WORK
        ? Array.from(
              rowsOf("mantle.work.effort.WorkEffortContent", {workEffortId: recordId})
                  .orderBy("contentDate,workEffortContentId")
                  .list(),
              row => ({
                  recordContentId: row.workEffortContentId,
                  contentLocation: row.contentLocation
              })
          )
        : Array.from(files.findMany(recordEntityName, [recordId]).orderBy("contentDate,recordContentId").list())
// The pictures among the files of its record, those of the report first
const photosOf = ({recordEntityName, recordId}) =>
    filesOf(recordEntityName, recordId)
        .filter(row => row.contentLocation && acts.PICTURES.includes(acts.extensionOf(row.contentLocation)))
        .map(({recordContentId, contentLocation}) => ({recordContentId, contentLocation}))
function sendPhoto({requestId, workEffortId, v, size}) {
    let row = null
    try {
        row = photosOf(mantle.recordOf(mantle.read({requestId, workEffortId}, here()))).find(
            each => each.recordContentId === text(v)
        )
    } catch (error) {
        if (!lib.reasonCode(error)) throw error
    }
    const location =
        row && ec.resource.script("component://mr-mantle/service/mantle/record/RecordPicture.js").pictureOf(row, size)
    if (location) ec.web.sendResourceResponse(location, true)
    else ec.web.sendError(404, L("That is not available"))
}

// ===== its history =====
const MOVED = {
    WeInProgress: "${name} started",
    WeOnHold: "${name} put it on hold",
    WeComplete: "${name} finished it",
    WeCancelled: "${name} dropped it"
}
// What happened to it, the latest first: a day, and no time
function historyOf({request, work}, nameOf, care) {
    const found = []
    const add = (at, words, values = {}) => found.push({at: ms(at), order: found.length, words: says(words, values)})
    if (request)
        add(request.requestDate, request.filedByPartyId ? "${name} reported it" : "It was reported", {
            name: nameOf(request.filedByPartyId)
        })
    if (work) {
        const workEffortId = work.workEffortId
        const moves = Array.from(
            rowsOf("moqui.entity.EntityAuditLog", {
                changedEntityName: mantle.WORK,
                pkPrimaryValue: workEffortId,
                changedFieldName: "statusId"
            })
                .orderBy("changedDate")
                .limit(200)
                .list()
        )
        const users = new Map(
            Array.from(
                rowsIn("moqui.security.UserAccount", "userId", unique(moves.map(row => row.changedByUserId).filter(Boolean))),
                row => [row.userId, row.partyId]
            )
        )
        const people = Array.from(
            rowsOf(mantle.PARTY, {workEffortId})
                .condition("roleTypeId", "in", [mantle.ASSIGNEE, mantle.CONTRACTOR])
                .orderBy("fromDate")
                .useCache(false)
                .list()
        )
        const names = lib.partyNames(people.map(row => row.partyId).concat(Array.from(users.values())))
        const called = partyId => names[partyId] || L("Somebody")
        const by = row => ({name: called(users.get(row.changedByUserId))})
        // what was written down afterwards was not started and finished there
        if (care === "written") {
            for (const row of people) add(work.actualCompletionDate, "${name} did it", {name: called(row.partyId)})
            if (moves.length) add(moves[moves.length - 1].changedDate, "${name} wrote it down", by(moves[moves.length - 1]))
            return inDays(found)
        }
        for (const row of people) {
            add(row.fromDate, "${name} has it", {name: called(row.partyId)})
            if (row.thruDate && ms(row.thruDate) <= ms(ec.user.nowTimestamp))
                add(row.thruDate, "${name} no longer has it", {name: called(row.partyId)})
        }
        for (const row of moves) {
            const words =
                MOVED[row.newValueText] && !(row.oldValueText === "WeOnHold" && row.newValueText === "WeInProgress")
                    ? MOVED[row.newValueText]
                    : row.oldValueText === "WeOnHold"
                      ? "${name} went on with it"
                      : null
            if (words) add(row.changedDate, words, by(row))
        }
    }
    return inDays(found)
}
const inDays = found =>
    found.sort((a, b) => b.at - a.at || b.order - a.order).map(({at, words}) => ({dayText: whenText(at), whatText: words}))

// ===== the forms =====
function formsOf(repair, can, visit, contractors, nameOf) {
    const {rights, assignees, work, order} = repair
    const values = {expectedRevision: mantle.revisionOf(repair)}
    const people = can.give ? acts.candidates(repair.here) : []
    const mine = ec.user.userAccount?.partyId
    // what it is about may be a place, which has no meter
    const about = mantle.aboutOf(repair)
    const assetId = order?.assetId || (about?.entity === mantle.ASSET ? about.id : null)
    return {
        give: can.give
            ? {
                  // who has it already is not offered it again
                  peopleOptions: people
                      .filter(({partyId}) => !assignees.some(row => row.partyId === partyId))
                      .map(({partyId, name}) => ({key: partyId, text: partyId === mine ? says("${name} (you)", {name}) : name})),
                  whoOptions: [
                      {key: "person", text: L("Somebody of us")},
                      {key: "contractor", text: L("Somebody from outside, whom you call")}
                  ],
                  hasCalendar: !!acts.calendarOf(),
                  // with the contact who comes, so that another day is all there is to say
                  contactOptions: contractors.map(({partyId}) => ({key: partyId, text: nameOf(partyId)})),
                  values: {
                      ...values,
                      who: contractors.length ? "contractor" : "person",
                      contractorPartyId: contractors[0]?.partyId || "",
                      day: visit?.day || (work?.estimatedStartDate ? dayIn(work.estimatedStartDate) : ""),
                      time: visit?.time || "",
                      inCalendar: visit ? "Y" : "",
                      // so that a change made in the calendar meanwhile is not undone without a word
                      expectedVisit: acts.visitRevisionOf(work?.workEffortId, repair.here)
                  }
              }
            : null,
        wait: can.wait ? {options: optionsOf(WAITS, acts.HOLDS), values: {...values, holdReasonEnumId: "MhrParts"}} : null,
        finish: can.finish
            ? {
                  outcomeOptions: optionsOf(OUTCOMES),
                  isThing: !!assetId,
                  meter: meterOf(assetId),
                  values: {...values, outcomeEnumId: "MoutRepaired", isUsable: "N", day: todayHere(), isLower: ""}
              }
            : null,
        drop: can.drop ? {options: optionsOf(WHY, work ? acts.CANCELS : acts.REJECTS), values} : null,
        mayRemoveContact: can.give && rights.view
    }
}
const meterOf = assetId => {
    const row = acts.meterOf(assetId)
    return row
        ? {
              last: row.meterValue == null ? "" : String(row.meterValue),
              asksText:
                  row.meterValue == null
                      ? L("What does it read now?")
                      : says("What does it read now? The last time it was ${value}", {
                            value: ec.l10n.format(row.meterValue, "#,##0.##")
                        })
          }
        : null
}

// Whether what is typed is less than the last reading, which the page shows beside it: Y or N, and then the form asks whether it is right
const isLower = ({meterValue, last}) => (text(meterValue) && Number(plain(meterValue) ?? "none") < Number(text(last)) ? "Y" : "N")

// ReportProblem
function reportForm({assetId, facilityId}) {
    const may = mayHere()
    if (!may.mayReport) return {failure: L("You may not report a problem in this household")}
    const rights = mantle.rightsIn(here())
    return {
        ...targetsOf({assetId, facilityId}),
        urgencyOptions: optionsOf(URGENT),
        mayFix: acts.mayFixAtOnce(rights),
        ...urgentHelp({assetId, facilityId}),
        values: {
            assetId: text(assetId),
            facilityId: text(assetId) ? "" : text(facilityId),
            urgency: "soon",
            operationKey: ec.user.randomString(24)
        }
    }
}
// What the form opened from, with its name
const targetsOf = ({assetId, facilityId}) => ({
    thingOptions: belongings().chosen("thing", assetId),
    placeOptions: text(assetId) ? [] : belongings().chosen("place", facilityId)
})
// What one has to know when it cannot wait: where to turn things off and who to call, of the place and what it is in, or of every home where none is chosen yet
function urgentHelp({assetId, facilityId}) {
    const at = text(facilityId) || (text(assetId) && one(mantle.ASSET, {assetId: text(assetId)})?.facilityId)
    const placeIds = at
        ? [at]
        : pages
              .homes()
              .placeList.slice(0, 5)
              .map(row => row.facilityId)
    const all = placeIds
        .map(id => pages.placeOf(id))
        .filter(page => page.place)
        .map(page => ({page, details: pages.detailsOf(page)}))
    const notes = all.flatMap(({page, details}) =>
        details.noteList.map(row => `${row.placeName || page.place.placeName}: ${row.notes}`)
    )
    const contacts = all.flatMap(({details}) => details.contactList)
    return {
        helpText: [
            ...notes,
            ...contacts.map(row =>
                [[row.name, row.forWhat].filter(Boolean).join(", "), row.phoneNumber].filter(Boolean).join(": ")
            )
        ].join("\n"),
        callList: contacts.filter(row => row.phoneUrl).slice(0, 3)
    }
}
// ServiceDone
function serviceForm({assetId, facilityId}) {
    const rights = mayHere()
    if (!rights.maySay) return {failure: L("You may not write down what was done here")}
    const mine = ec.user.userAccount?.partyId
    const names = lib.partyNames(households.peopleOf(here()))
    return {
        ...targetsOf({assetId, facilityId}),
        byOptions: [
            {key: "me", text: L("I did")},
            {key: "person", text: L("Somebody of us")},
            {key: "contractor", text: L("Somebody from outside")}
        ],
        peopleOptions: Object.entries(names)
            .filter(([key]) => key !== mine)
            .map(([key, name]) => ({key, text: name}))
            .sort((a, b) => a.text.localeCompare(b.text)),
        isBroken: !!text(assetId) && isBroken(text(assetId)),
        meter: meterOf(text(assetId)),
        values: {
            assetId: text(assetId),
            facilityId: text(assetId) ? "" : text(facilityId),
            by: "me",
            day: todayHere(),
            isLower: "",
            operationKey: ec.user.randomString(24)
        }
    }
}
// The contacts that the household shares, for who says who does a repair
function contactChoices({term}) {
    const rights = mantle.rightsIn(mantle.home(here()))
    if (!rights.plan && !rights.supervise) return []
    return ec.resource
        .script("component://mr-home/service/ironstone/home/HomeAuto.js")
        .sharedContacts(here(), {term, limit: 30})
        .map(({partyId, name}) => ({value: partyId, label: name}))
}

// ===== what a button does =====
const SAID = {
    take: "It is yours now",
    give: "It is given to them",
    call: "The contact is on it now",
    remove: "The contact is off it",
    start: "It is started",
    wait: "It waits now",
    goOn: "It goes on",
    finish: "It is done",
    drop: "It is dropped"
}
const SERVICES = {
    ...{take: "take#Repair", give: "take#Repair", remove: "remove#Contractor", start: "start#Repair", wait: "wait#ForSomething"},
    ...{goOn: "continue#Repair", finish: "finish#Repair", drop: "drop#Repair"}
}
// Of a contact's day in the calendar
const VISITS = {
    added: "The calendar of the household says when they come",
    moved: "The day in the calendar of the household is changed",
    ended: "The day when a contact was to come is out of the calendar"
}
// Those with a form, which stays as it was typed when somebody was faster; the others are one press, and the page that comes back says how it is now
const WITH_FORM = ["give", "wait", "finish", "drop"]
// A form that came second: what is so now and what to do, as an error. The page behind it is drawn again with that (shownOn), and the form, which stays where the press is still possible, has
// its revision from there: so it is sent again only by who was told
const DETAIL = "/apps/HomeAndAuto/Repairs/RepairDetail"
function cameSecond({message, mayAgain, visit, workEffortId}, {reasonEnumId}) {
    const words = [message]
    if (visit === "changed") {
        const now = visitOf(workEffortId)
        if (now) words.push(now.visitText + ".")
        else if (!acts.visitsOf(workEffortId, here()).length) words.push(L("It is not in the calendar any more."))
    }
    words.push(
        L(
            mayAgain
                ? "What you typed is still there. Look at it again, and send it once more if it is still right."
                : "What you typed is not saved. If the others should know it, write it under Messages."
        )
    )
    // work that somebody has taken is dropped for other reasons than a report
    if (mayAgain && workEffortId && acts.REJECTS.includes(reasonEnumId)) words.push(L("Choose the reason again."))
    ec.message.addError(words.join(" "))
    // a page without the script of the client comes again with the error
    if (!String(ec.web?.request?.getHeader("Accept") ?? "").includes("text/html")) ec.web?.sendJsonResponse({shownOn: [DETAIL]})
}
function act(verb, sent) {
    const out = call(REPAIRS + SERVICES[verb], ofPage(sent))
    if (ec.message.hasError()) return out
    if (out.isChanged === false) {
        if (WITH_FORM.includes(verb)) cameSecond(out, sent)
        else tell(out.message, "info")
        return out
    }
    const isMine = verb === "give" && sent.who === "person" && sent.partyId === ec.user.userAccount?.partyId
    const said = verb === "give" && sent.who === "contractor" ? "call" : isMine ? "take" : verb
    tell([SAID[said], VISITS[out.visit]].filter(Boolean).map(L).join(". "))
    return out
}
// The thing of a form: what was scanned, or typed there and not entered, goes before what was chosen
function thingOf({assetId, scanned, scanText}) {
    if (text(scanned).startsWith("thing:")) return text(scanned).slice(6)
    if (!text(scanText)) return textOrNull(assetId)
    const found = belongings().scanned(scanText, "thing")
    if (found.length === 1) return found[0].id.slice(6)
    ec.message.addError(
        L(
            found.length
                ? "More than one thing has that number. Choose the thing instead"
                : "No thing of the household has that number. Choose the thing instead"
        )
    )
    return null
}
// what it says is told by who asked: the page that comes next, or the one under the + menu, which stays
function report({scanned, scanText, facilityId, ...sent}) {
    const assetId = thingOf({...sent, scanned, scanText})
    if (ec.message.hasError()) return {}
    const out = call(REPAIRS + "report#Problem", ofPage({...sent, assetId, facilityId: assetId ? null : textOrNull(facilityId)}))
    if (ec.message.hasError()) return {}
    const isNew = out.isChanged !== false
    const message = !isNew ? out.message : L(sent.isFixed === "Y" ? "It is reported and done. Thank you." : "It is reported")
    return {
        ids: out.workEffortId
            ? {workEffortId: out.workEffortId, requestId: null}
            : {requestId: out.requestId, workEffortId: null},
        told: {type: isNew ? "success" : "info", message}
    }
}
function serviceDone({facilityId, ...sent}) {
    const assetId = textOrNull(sent.assetId)
    const out = call(
        REPAIRS + "record#ServiceDone",
        ofPage({...sent, assetId, facilityId: assetId ? null : textOrNull(facilityId)})
    )
    if (ec.message.hasError()) return {}
    // sent again after an answer that was lost: its record is shown, as the first time
    if (out.isChanged === false) tell(out.message, "info")
    else tell(L("It is written down"))
    return {workEffortId: out.workEffortId}
}
function follow(ids) {
    const {recordEntityName, recordId} = mantle.recordOf(mantle.read(ids, here()))
    call("mantle.party.CommunicationServices.follow#Record", {recordEntityName, recordId})
    if (!ec.message.hasError()) tell(L("You are told when something is said about it, and when it is done"))
}

;({
    ...{find, mayHere, openOf, atHome, isBroken, repairOf, sendPhoto, reportForm, serviceForm, contactChoices},
    ...{act, report, serviceDone, follow, isLower, tell},
    ...{asking, foundOf, careOf, joined, WAITS_FOR}
})
