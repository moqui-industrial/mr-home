// The chores of a person's day (plan/design-home-auto.md §1.3, §4.4; ChoreTodayServices.xml): what of the household's chores is on Today, what each button
// there does, and how many count on its badge. Everything comes from Mantle's services of chores, as it does for the cards of Chores (Chores.js), and each
// press goes to the same service as the card's, so it has one answer wherever it is pressed.
//
// On it are the chores of the person that are due today or before, those due that nobody has and they may take, and what others ask of them. Each is there
// once: a chore of theirs that they are asked about has the answers beside its Done. What they put off is not on it, nor what is ready and waits for somebody else's look.
// Nobody is told here of a chore that somebody else has. CC0 plus patent grant.
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
const zones = ec.resource.script("component://mr-mantle/service/mantle/party/TimeZones.js")
const {text, yes} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const {page} = ec.resource.script("component://mr-mantle/service/mantle/record/RecordRoutes.js")
const chores = ec.resource.script("component://mr-home/service/ironstone/home/Chores.js")
const L = words => ec.l10n.localize(words)
const says = (words, values) => ec.resource.expand(words, "", values)
const CHORES = "mantle.work.ChoreServices."
const [TASK, HELP] = ["mantle.work.effort.WorkEffort", "mantle.work.effort.WorkHelpRequest"]
const [ANYONE, YES, NO] = ["anyone", "yes", "no"]
const call = (name, parameters = {}) => ec.service.sync().name(name).parameters(parameters).call() || {}

// ===== what is on the day =====
function items() {
    const householdPartyId = access.household()
    if (!householdPartyId) return []
    const today = chores.todayIn(householdPartyId)
    const zone = zones.organizationZone(householdPartyId)
    const isTheirs = ({section, may}) => section === "todo" || (section === ANYONE && may.take)
    const isDue = time => isTheirs(time) && !!time.dueDate && time.dueDate <= today && !time.isPutOff && !time.isReady
    const times = Array.from(call(CHORES + "find#MyChores", {daysAhead: 0}).occurrenceList || []).filter(isDue)
    const cards = chores.cardsOf(times, today, {isToAsk: true})
    const asked = chores.askedOfMe(today)
    const isOf = time => question => !question.isLook && question.time.workEffortId === time.workEffortId
    const onDay = question => times.some(time => time.isMine && isOf(time)(question))
    return [
        ...asked.filter(question => !onDay(question)).map(questionItem),
        ...times.map((time, at) => choreItem(time, cards[at], {today, zone, question: time.isMine && asked.find(isOf(time))}))
    ]
}
// of a chore that the services gave, so that nobody's right to see it is asked once more for each
const chorePage = choreId => page("page.chore", {choreId})?.url || null
const others = time =>
    Array.from(time.personList)
        .filter(row => !row.isMe)
        .map(({partyId, name}) => ({partyId, name}))
const captionOf = parts => parts.filter(Boolean).join(" · ") || null

function choreItem(time, card, {today, zone, question}) {
    const {workEffortId, dueDate, dueTime, isForAnyone, isLate} = time
    const isStarted = time.state === "started"
    // the user's own question that is still open; what became of another is on the chore's page
    const asks = card.questions.filter(row => row.mayWithdraw).map(row => row.words)
    return {
        itemKey: TASK + ":" + workEffortId,
        workEffortId,
        kind: "chore",
        title: time.choreName,
        url: chorePage(time.choreId),
        dueDate: ec.l10n.parseTimestamp(dueDate + " " + (dueTime || "00:00"), "yyyy-MM-dd HH:mm", null, zone),
        whenText: whenOf(time, today),
        group: isForAnyone ? ANYONE : dueDate < today ? "earlier" : "today",
        isLate,
        state: isStarted ? "working" : "toDo",
        stateText: card.stateText,
        assignees: others(time),
        forPartyIds: Array.from(time.personList, row => row.partyId),
        note: captionOf([card.whereText, ...asks, question && question.words]),
        detailList: [card.lookReason, card.lookText, card.noteText, card.helpNote, question && question.message].filter(Boolean),
        othersSee: true,
        inHousehold: true,
        actions: actionsOf(time, card, question)
    }
}
// The words of the cards for what waits since a day, and Today's own for what is due today
function whenOf(time, today) {
    if (time.isLate || time.dueDate !== today) return chores.dueText(time, today)
    return time.dueTime ? says("Due at ${time}", {time: chores.timeText(time.dueTime)}) : L("Due today")
}
// At most three, what comes next first. One that asks for a look has no Done: its Start and then Ready to look at are buttons in its place
function actionsOf({may, state}, card, question) {
    const isButton = !may.done && !may.take
    const list = [
        may.take && {key: "take", label: L("I'll do it")},
        may.done && {key: "done", label: L("Done"), mayWait: true},
        may.ready && {key: "ready", label: L("Ready to look at"), isButton, mayWait: true},
        ...(question ? answersOf(question, ":" + question.workHelpRequestId) : []),
        may.start && state === "todo" && {key: "start", label: L("Start"), isButton, mayWait: true},
        card.mayHelp && {
            key: "help",
            label: L("Ask for help"),
            needsPerson: true,
            personList: card.askList.map(({partyId, name}) => ({partyId, name})),
            anyoneText: L("Anyone"),
            needsText: true,
            textLabel: L("Message, if you like"),
            isTextOptional: true
        }
    ]
    return list.filter(Boolean).slice(0, 3)
}
// What one can say to a question. One to anyone is left alone by who does not want it, as on the card
function answersOf({isLook, isForAnyone, yesText}, of = "") {
    const more = {key: NO + of, label: L("One more thing"), isButton: true, needsText: true, textLabel: L("What is still to do?")}
    const no = isLook ? more : !isForAnyone && {key: NO + of, label: L("Not this time"), isButton: true}
    return [{key: YES + of, label: yesText, isButton: true}, no].filter(Boolean)
}
function questionItem(question) {
    const {workHelpRequestId, card, time, words, message, doerText} = question
    return {
        itemKey: HELP + ":" + workHelpRequestId,
        kind: "waiting",
        title: says("${words}: ${text}", {words, text: time.choreName}),
        url: chorePage(time.choreId),
        whenText: card.dueText,
        group: "today",
        state: "waiting",
        note: captionOf([card.whereText, doerText]),
        detailList: [question.isLook && card.lookReason, message].filter(Boolean),
        othersSee: true,
        inHousehold: false,
        actions: answersOf(question)
    }
}

// ===== what is done with it =====
const missing = () => lib.denied("ITEM_UNAVAILABLE", L("This is not available any more"))
const timeOf = workEffortId =>
    Array.from(call(CHORES + "find#ChoreOccurrences", {workEffortIdList: [workEffortId]}).occurrenceList || [])[0] || missing()
// Each act: what it does, what the person is told, and what takes it back; one with no undo is changed on the chore's page. p: what the press brings, a key
// of its own as clientRef. Taking a Done back says the revision that its answer had, as the card's Undo does: what somebody did with the chore since stays then
const ACTS = {
    done: {
        run: p => chores.press("complete", p),
        told: (title, {next}) =>
            next?.dueDate
                ? says("Done: ${title}. Next: ${day}", {
                      title,
                      day: chores.dayText(next.dueDate, chores.todayIn(access.household()))
                  })
                : says("Done: ${title}", {title}),
        mayUndo: ({occurrence}) => !!occurrence?.may.undo,
        undo: p => chores.press("reopen", p)
    },
    start: {run: p => chores.press("start", p), told: title => says("Working on it: ${title}", {title})},
    take: {
        run: p => chores.press("take", p),
        told: title => says("You do ${title}", {title}),
        mayUndo: ({occurrence}) => !!occurrence?.may.release,
        undo: p => chores.press("release", p)
    },
    // it says each time who did it, as One more thing empties that
    ready: {
        run: p => chores.put({...p, helpKindEnumId: "WhkReview", doneByPartyId: timeOf(p.workEffortId).doneByPartyId || me()}),
        told: title => says("Ready to look at: ${title}", {title}),
        mayUndo: ({occurrence}) => !!occurrence?.lookRequestId,
        undo: ({workEffortId}) => withdraw(timeOf(workEffortId).lookRequestId)
    },
    help: {
        run: p => chores.put({...p, helpKindEnumId: "WhkHelp", askedPartyId: p.personPartyId, message: p.text}),
        told: (title, {occurrence}) => ownHelp(occurrence?.workEffortId).words || null,
        mayUndo: ({occurrence}) => !!ownHelp(occurrence?.workEffortId).workHelpRequestId,
        undo: ({workEffortId}) => withdraw(ownHelp(workEffortId).workHelpRequestId)
    }
}
const me = () => ec.user.userAccount?.partyId || null
const withdraw = workHelpRequestId =>
    workHelpRequestId ? call("mantle.work.HelpServices.withdraw#WorkHelp", {workHelpRequestId}) : missing()
// The user's question for help about a time that nobody has answered: its id, and what the card says of it
function ownHelp(workEffortId) {
    const asked = {recordEntityName: TASK, recordId: workEffortId, helpKindEnumId: "WhkHelp"}
    const row =
        workEffortId &&
        Array.from(call("mantle.work.HelpServices.find#WorkHelp", asked).requestList || []).find(each => each.mayWithdraw)
    if (!row) return {}
    const words = row.isForAnyone ? L("You asked if anyone can help") : says("You asked ${name} for help", {name: row.askedName})
    return {workHelpRequestId: row.workHelpRequestId, words}
}
// act#TodayItem. The key names a chore's time, or a question that is on the day by itself; the answers of one that is beside a chore name the question
function act(p) {
    const [entity, id] = text(p.itemKey).split(/:(.*)/s)
    const [actionKey, questionId] = text(p.actionKey).split(/:(.*)/s)
    const press = {
        ...{clientRef: text(p.operationKey), pressedDate: p.pressedDate, text: p.text, personPartyId: p.personPartyId},
        expectedRevision: p.expectedRevision
    }
    const isAnswer = [YES, NO].includes(actionKey)
    if (!id || ![TASK, HELP].includes(entity) || (entity === HELP && !isAnswer)) missing()
    if (isAnswer)
        return answer({...press, workHelpRequestId: entity === HELP ? id : questionId, isAgreed: actionKey === YES, undo: p.undo})
    if (!Object.hasOwn(ACTS, actionKey)) missing()
    const {run, told, mayUndo = () => false, undo} = ACTS[actionKey]
    if (yes(p.undo)) {
        if (!undo) missing()
        const {message} = undo({...press, workEffortId: id})
        return {message: message || null, canUndo: false}
    }
    // a person is chosen, or anyone, and nobody by leaving it out
    if (actionKey === "help" && !text(p.personPartyId)) lib.denied("PERSON_REQUIRED", L("Choose whom you ask"))
    const out = run({...press, workEffortId: id})
    if (ec.message.hasError()) return {}
    if (!out.isChanged) return {message: out.message || null, canUndo: false}
    return {message: told(titleOf(out), out), canUndo: mayUndo(out), revision: revisionOf(out)}
}
const revisionOf = ({occurrence}) => occurrence?.revision ?? null
const titleOf = ({occurrence}) => occurrence?.choreName || L("Chore")
// The answer to a question of somebody else. Looks good is the Done of the chore, and is taken back as that
function answer({undo, isAgreed, workHelpRequestId, text: answerText, ...press}) {
    if (!workHelpRequestId) missing()
    if (yes(undo)) {
        const question = lib.one(HELP, {workHelpRequestId})
        if (question?.recordEntityName !== TASK || question.helpKindEnumId !== "WhkReview") missing()
        const out = chores.press("reopen", {...press, workEffortId: question.recordId})
        return {message: out.message || null, subject: titleOf(out), canUndo: false}
    }
    const out = chores.answer({...press, workHelpRequestId, isAgreed: isAgreed ? "Y" : "N", answerText})
    if (ec.message.hasError()) return {}
    // the item's title is the question
    const title = titleOf(out)
    if (out.helpKindEnumId === "WhkReview")
        return isAgreed
            ? {message: says("Done: ${title}", {title}), subject: title, canUndo: !!out.occurrence?.may.undo, revision: revisionOf(out)}
            : {message: says("One more thing for ${title}: ${text}", {title, text: answerText}), subject: title, canUndo: false}
    const words = !isAgreed
        ? "Not this time: ${title}"
        : out.helpKindEnumId === "WhkSwap"
          ? "You do ${title}"
          : "You help with ${title}"
    return {message: says(words, {title}), subject: title, canUndo: false}
}

// ===== the badge, and the + menu =====
// count#TodayItems: what items() has as the person's own from earlier and for today
function counts() {
    if (!access.household()) return {today: 0, late: 0}
    const {dueCount, lateCount} = call(CHORES + "count#MyDueChores")
    return {today: dueCount, late: lateCount}
}
// Who adds a chore, as My chores has it: whoever does them but a guest
const mayAdd = () => households.inside(households.mode() || {}) && access.hasIn("CHORE_DO", access.household())

;({items, act, counts, mayAdd})
