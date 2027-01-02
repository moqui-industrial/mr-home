// The pages of Chores as they read (plan/design-home-auto.md §4.8): one time of a chore as a card with its words and buttons, the day in words, the schedule
// in words and as a form, and what a page's button does. Mantle's chores (mantle.work.ChoreServices) say who sees what and what each may do, at every
// press again; nothing here decides it, and no date is worked out here. The parts of the pages are in screen/HomeAndAuto/Chores/ChoreCard.xml, for Chores and
// for any other page of HOME that shows a chore. CC0 plus patent grant.
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
const zones = ec.resource.script("component://mr-mantle/service/mantle/party/TimeZones.js")
const {text, textOrNull, yes} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const {HOME_WORDS} = ec.resource.script("component://mr-mantle/service/mantle/work/StatusWords.js")
const me = () => ec.user.userAccount?.partyId || null
const L = words => ec.l10n.localize(words)
const says = (words, values = {}) => ec.resource.expand(words, "", values)
const CHORES = "mantle.work.ChoreServices."
const HELP = "mantle.work.HelpServices."
const TASK = "mantle.work.effort.WorkEffort"
const [ASK_HELP, ASK_SWAP, ASK_LOOK] = ["WhkHelp", "WhkSwap", "WhkReview"]
const [DAYS, AFTER_DONE, WHENEVER] = ["ChsDays", "ChsAfterDone", "ChsWhenever"]
const call = (name, parameters = {}) => ec.service.sync().name(name).parameters(parameters).call() || {}
// A service that may refuse, asked apart so that nothing else of the request goes with it: {out} or {refusal}, its words without the code
function asked(name, parameters) {
    ec.message.pushErrors()
    try {
        const out = ec.service.sync().name(name).parameters(parameters).requireNewTransaction(true).call() || {}
        return ec.message.hasError() ? {refusal: plainText(ec.message.getErrorsString())} : {out}
    } catch (error) {
        return {refusal: plainText(error.message)}
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
}
const plainText = refusal =>
    String(refusal)
        .trim()
        .replace(/^(?:Error: )*(?:[A-Z]+(?:_[A-Z]+)+: )?/, "")
        .split("\n")[0]

// ===== a day and a time in words =====
// Days are text, yyyy-MM-dd, as Mantle answers them, in the zone of the household
const todayIn = householdPartyId => zones.dayIn(ec.user.nowTimestamp, zones.organizationZone(householdPartyId))
// a day is the same one in the zone of whoever reads it
const written = (day, pattern) =>
    ec.l10n.format(ec.l10n.parseTimestamp(day + " 12:00", "yyyy-MM-dd HH:mm", null, "UTC"), pattern, null, "UTC")
// the pattern is the language's own: 31 dic, 12月31日
const dateText = (day, today) => written(day, L(day.slice(0, 4) === today.slice(0, 4) ? "MMM d" : "MMM d, yyyy"))
// The day itself from one day through another, else the one of these two that is nearest to it
const nearest = (day, from, thru) => (day < from ? from : day > thru ? thru : day)
const near = (day, today) => day > lib.addDays(today, -7) && day < lib.addDays(today, 7)
// Today, Tomorrow, a day of this week by its name, and any other by its date
function dayText(day, today) {
    if (!day) return ""
    if (day === today) return L("Today")
    if (day === lib.addDays(today, 1)) return L("Tomorrow")
    if (day === lib.addDays(today, -1)) return L("Yesterday")
    return near(day, today) ? written(day, "EEEE") : dateText(day, today)
}
// The day that something was done, which is not after today: in a zone to the east of here it may be tomorrow there
const pastText = (day, today) => dayText(day && nearest(day, "", today), today)
const timeText = time =>
    time
        ? ec.l10n.format(ec.l10n.parseTimestamp("2000-01-01 " + time, "yyyy-MM-dd HH:mm", null, "UTC"), L("h:mm a"), null, "UTC")
        : ""
// When a time is due. One whose day is over waits since then: "Since Monday", and no number of days. One of a chore in another zone whose day it is there is due today,
// also where that is yesterday or tomorrow here
function dueText({dueDate, dueTime, isLate, isDue}, today) {
    if (!dueDate) return ""
    if (isLate) return says("Since ${day}", {day: near(dueDate, today) ? written(dueDate, "EEEE") : dateText(dueDate, today)})
    const day = isDue ? L("Today") : dayText(dueDate, today)
    return dueTime ? says("${day} at ${time}", {day, time: timeText(dueTime)}) : day
}

// ===== names =====
// A list as a language writes one: all but the last by the first pattern, and the last by its own ("You, Carol and Sam"; 你、Carol 和 Sam). Spanish has
// another "and" before the sound of i, and another "or" before that of o (Ana e Irene, Ana u Óscar): a key of its own, which any other language reads as
// the one without the suffix
const AND = ["${names} and ${name}", "${names} and ${name}##BeforeI", /^h?[ií](?![aeouáéóú])/i]
const OR = ["${names} or ${name}", "${names} or ${name}##BeforeO", /^h?[oó]/i]
const listed = (names, [lastWords, soundWords, sound]) => {
    const [first = "", ...others] = names
    const wordsAt = (name, at) => (at < others.length - 1 ? "${names}, ${name}" : sound.test(name) ? soundWords : lastWords)
    return others.reduce((list, name, at) => says(wordsAt(name, at), {names: list, name}), first)
}
const joined = names => listed(names, AND)
const either = names => listed(names, OR)
// The user first, as such a list begins what it is in: "You, Bob and Carol take turns"
const namesOf = list => {
    const others = othersOf(list)
    return Array.from(list || []).length > others.length ? [L("You"), ...others] : others
}
// The people of find#ChorePeople as a form offers them
const choicesOf = list => Array.from(list || [], row => ({...row, name: row.isMe ? L("Me") : row.name}))
const othersOf = list =>
    Array.from(list || [])
        .filter(row => !row.isMe)
        .map(row => row.name)

// ===== the schedule in words =====
const WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"]
// 2024-01-01 was a Monday
const weekdayText = key => written("2024-01-0" + (WEEKDAYS.indexOf(key) + 1), "EEEE")
const partsOf = rrule =>
    Object.fromEntries(
        text(rrule)
            .split(";")
            .map(part => part.split("="))
    )
const EVERY = {
    DAILY: ["Every day", "Every ${count} days"],
    WEEKLY: ["Every week on ${days}", "Every ${count} weeks on ${days}"],
    MONTHLY: ["Every month on day ${days}", "Every ${count} months on day ${days}"],
    LAST: ["On the last day of every month", "On the last day of every ${count} months"],
    YEARLY: ["Every year on ${days}", "Every ${count} years on ${days}"]
}
const AFTER = {
    TF_day: ["A day after it was last done", "${count} days after it was last done"],
    TF_wk: ["A week after it was last done", "${count} weeks after it was last done"],
    TF_mon: ["A month after it was last done", "${count} months after it was last done"],
    TF_yr: ["A year after it was last done", "${count} years after it was last done"]
}
const counted = ([one, many], count, values = {}) => (count === 1 ? says(one, values) : says(many, {count, ...values}))
// The kind of repeating that a rule is as the form has it: {repeat, count, days}; null for one that the form cannot say, as one from another program
function repeatOf(rrule, firstDueDate) {
    const {FREQ, INTERVAL = "1", BYDAY = "", BYMONTHDAY = "", ...others} = partsOf(rrule)
    delete others.WKST
    if (Object.keys(others).length) return null
    const count = Number(INTERVAL)
    const days = BYDAY.split(",").filter(Boolean)
    if (FREQ === "DAILY" && !BYDAY && !BYMONTHDAY) return {repeat: "day", count, kind: FREQ, days}
    if (FREQ === "WEEKLY" && !BYMONTHDAY && days.every(day => WEEKDAYS.includes(day)))
        return {repeat: "week", count, kind: FREQ, days: days.length ? days : [weekdayOf(firstDueDate)]}
    if (FREQ === "MONTHLY" && !BYDAY && BYMONTHDAY === "-1") return {repeat: "month", count, kind: "LAST", days: ["-1"]}
    if (FREQ === "MONTHLY" && !BYDAY && !/[,-]/.test(BYMONTHDAY))
        return {repeat: "month", count, kind: FREQ, days: [String(Number(BYMONTHDAY || firstDueDate.slice(8)))]}
    if (FREQ === "YEARLY" && !BYDAY && !BYMONTHDAY) return {repeat: "year", count, kind: FREQ, days: []}
    return null
}
const weekdayOf = day => WEEKDAYS[(new Date(Date.parse(day + "T00:00:00Z")).getUTCDay() + 6) % 7]
// When a chore comes round, of a row of find#Chores: "Every week on Monday and Thursday at 8:00 AM"
function scheduleText({scheduleEnumId, rrule, intervalQuantity, intervalUomId, firstDueDate, dueTime}) {
    if (scheduleEnumId === WHENEVER) return L("Whenever it needs it")
    const how = () => {
        if (scheduleEnumId === AFTER_DONE) return counted(AFTER[intervalUomId], Number(intervalQuantity))
        const found = repeatOf(rrule, firstDueDate)
        if (!found) return L("On certain days")
        const {kind, count, days} = found
        const list = {WEEKLY: () => joined(days.map(weekdayText)), YEARLY: () => written(firstDueDate, L("MMM d"))}[kind]
        return counted(EVERY[kind], count, {days: list ? list() : days[0]})
    }
    return dueTime ? says("${day} at ${time}", {day: how(), time: timeText(dueTime)}) : how()
}
// Who does a chore, of a row of find#Chores. One that is for anyone says which guests find it, and one that has ended needs nobody
function whoText({assignmentEnumId, statusId, personList}) {
    if (assignmentEnumId === "ChaAnyone") {
        const guests = othersOf(personList)
        return guests.length ? says("Anyone, ${names} too", {names: joined(guests)}) : L("Anyone")
    }
    const names = joined(namesOf(personList))
    // whoever did it is not here any more
    if (!names) return statusId === "ChoreEnded" ? "" : L("Needs someone")
    return assignmentEnumId === "ChaTurns" ? says("${names} take turns", {names}) : names
}

// ===== one time of a chore as a card =====
const STATES = {
    todo: [HOME_WORDS.WeInPlanning, "grey-7"],
    started: [HOME_WORDS.WeInProgress, "info"],
    ready: ["Ready to look at", "warning"],
    done: [HOME_WORDS.WeComplete, "positive"],
    skipped: [HOME_WORDS.WeCancelled, "grey-7"],
    passed: ["The day passed", "grey-7"],
    withdrawn: ["Taken back", "grey-7"]
}
function stateOf({state, isReady}) {
    const [words, color] = STATES[isReady ? "ready" : state]
    return {stateText: L(words), stateColor: color}
}
// What is said of a look before the work, while it waits and after it; for a guest, who is not told who may look, without a name
function lookTexts({lookReason, lookPersonList, isReady, isLookForAnyone, lookProblem, lookNote, state, may}) {
    if (!lookReason || !["todo", "started"].includes(state)) return {}
    const others = othersOf(lookPersonList)
    const names = either(others)
    const whoLooks = others.length
        ? says("${names} can look at it before it is done.", {names})
        : L("Somebody of the household looks at it before it is done.")
    const waits =
        isLookForAnyone || !others.length
            ? L("It waits until somebody looks at it.")
            : says("It waits for ${names} to look at it.", {names})
    return {
        lookReason,
        lookText: may.look ? L("Look at it, and say how it is.") : isReady ? waits : lookProblem || whoLooks,
        noteText: lookNote ? says("One more thing: ${text}", {text: lookNote}) : null
    }
}
const ASKED = {
    [ASK_SWAP]: [
        "You asked ${name} to swap",
        "You asked if anyone can swap",
        "${name} said yes to the swap",
        "${name} cannot swap"
    ],
    [ASK_HELP]: ["You asked ${name} for help", "You asked if anyone can help", "${name} helps you", "${name} cannot help"]
}
// The user's own questions about one time, in words, with what can be done about each
const ownQuestions = questions =>
    questions
        .filter(row => row.isMine && ASKED[row.helpKindEnumId])
        .map(row => {
            const [ofOne, ofAnyone, agreed, refused] = ASKED[row.helpKindEnumId]
            const words = row.isOpen
                ? says(row.isForAnyone ? ofAnyone : ofOne, {name: row.askedName})
                : says(row.isAgreed ? agreed : refused, {name: row.answeredByName})
            const {workHelpRequestId, mayWithdraw} = row
            return {
                workHelpRequestId,
                mayWithdraw,
                words: row.answerText ? says("${words}: ${text}", {words, text: row.answerText}) : words
            }
        })
// The button that a card has beside its menu: what comes next for this person
function mainOf({may, state, lookReason, isMine, isForAnyone}) {
    if (may.look) return "look"
    if (may.done) return isMine || isForAnyone ? "done" : "did"
    if (may.ready) return "ready"
    return lookReason && may.start && state === "todo" ? "start" : null
}
// A card of an answer of Mantle's services. questions: what find#WorkHelp has about this time; people: the row of find#ChorePeople for it, for the dialogs
function cardOf(time, {today, questions = [], people = null}) {
    const {may, workEffortId, state, placeName, thingName, isMine, isForAnyone, personList} = time
    const isOpen = ["todo", "started"].includes(state)
    const main = mainOf(time)
    const askList = Array.from(people?.askList || [])
    const hasOthers = !!people?.hasOthers
    const others = joined(othersOf(personList))
    const doneBy = state !== "passed" ? time.doneByName : null
    const card = {
        ...{workEffortId, choreId: time.choreId, choreName: time.choreName, helpNote: time.helpNote, revision: time.revision},
        ...stateOf(time),
        ...lookTexts(time),
        isOpen,
        main,
        whereText: [thingName, placeName].filter(Boolean).join(", "),
        dueText: isOpen ? dueText(time, today) : pastText(time.doneDay || time.dueDate, today),
        movedText: isOpen && time.isMoved ? L("Moved, this time only") : null,
        peopleText: !isOpen
            ? null
            : isForAnyone
              ? L("Anyone can do it")
              : isMine
                ? others && says("With ${names}", {names: others})
                : others,
        doneByText:
            !isOpen && doneBy ? says(state === "skipped" ? "${name} skipped it" : "${name} did it", {name: doneBy}) : null,
        outcomeNote: time.outcomeNote,
        questions: isOpen ? ownQuestions(questions) : [],
        // the menu, each by what the service allows
        mayStart: may.start && state === "todo" && main !== "start",
        mayTake: may.take,
        mayMove: may.move,
        maySkip: may.skip,
        maySwap: may.swap && hasOthers,
        mayHelp: may.help && hasOthers,
        // opened to anyone, where there is anybody else
        mayRelease: may.release && !(may.swap && !hasOthers),
        mayUndo: may.undo,
        mayNameDoer: isOpen && time.mayNameDoer,
        // who did it, for Ready to look at, which says it each time
        doneByPartyId: time.doneByPartyId || me(),
        // who said that it is ready, and may open the look to anyone or take that back
        lookRequestId: time.lookRequestId,
        mayOpenLook: !!time.isReady && !!time.lookRequestId && !may.look && !time.isLookForAnyone,
        mayUnready: !!time.isReady && !!time.lookRequestId && !may.look,
        // to a new day: today, tomorrow and the Saturday after them
        dueDate: time.dueDate && time.dueDate > today ? time.dueDate : today,
        dueTime: time.dueTime,
        askList,
        doerList: choicesOf(people?.doerList),
        giveList: choicesOf(people?.giveList),
        // of this drawing of the page: pressOf makes the key of each press of it
        pageOperationKey: ec.user.randomString(24)
    }
    // what the menu tells that one press does not: a note, or who did it
    card.isLook = main === "ready"
    card.isQueued = !!main && main !== "look"
    card.mayTell = ["done", "did", "ready"].includes(main)
    card.hasMenu = MENU.some(name => card[name])
    card.hasButtons = card.hasMenu || !!main || card.mayTake || card.mayUndo
    return card
}
const MENU = [
    "mayStart",
    "mayTell",
    "maySkip",
    "mayMove",
    "mayGive",
    "maySwap",
    "mayHelp",
    "mayOpenLook",
    "mayUnready",
    "mayRelease"
]
const quickDays = today => {
    const tomorrow = lib.addDays(today, 1)
    const saturday = lib.addDays(tomorrow, (12 - WEEKDAYS.indexOf(weekdayOf(tomorrow))) % 7)
    const days = [
        [today, L("Today")],
        [tomorrow, L("Tomorrow")],
        [saturday, written(saturday, "EEEE")]
    ]
    return days.filter(([day], at) => days.findIndex(each => each[0] === day) === at).map(([key, words]) => ({key, text: words}))
}
// The cards of some times, with what was asked about each and whom each may ask, read once for all. isToAsk: for who shows no more of the people than whom one may
// ask for help, as Today does (ChoreToday.js)
function cardsOf(times, today, {isToAsk = false} = {}) {
    const list = Array.from(times || [])
    const namesPeople = ({may, mayNameDoer}) => may.help || (!isToAsk && (may.swap || may.give || mayNameDoer))
    const workEffortIdList = list.filter(namesPeople).map(row => row.workEffortId)
    const people = new Map()
    if (workEffortIdList.length)
        for (const row of Array.from(call(CHORES + "find#ChorePeople", {workEffortIdList, isToAsk}).timeList || []))
            people.set(row.workEffortId, row)
    const asked = list.length ? questionsHere() : []
    return list.map(time =>
        cardOf(time, {
            today,
            questions: asked.filter(row => row.recordId === time.workEffortId),
            people: people.get(time.workEffortId)
        })
    )
}
const questionsHere = () => Array.from(call(HELP + "find#WorkHelp", {recordEntityName: TASK}).requestList || [])

// ===== the pages =====
// MyChores: {sections, asked, others, isEmpty, mayAdd}. sections: [{key, title, cards, isFolded}], those that have something
const SECTIONS = [
    ["todo", "To do"],
    ["anytime", "Any time"],
    ["anyone", "Anyone can do"],
    ["coming", "Coming up"],
    ["done", "Done today"]
]
function mine(householdPartyId) {
    const today = todayIn(householdPartyId)
    const times = Array.from(call(CHORES + "find#MyChores").occurrenceList || [])
    const cards = cardsOf(times, today)
    const asked = askedOfMe(today)
    // a look that the user is asked for is there already, with the words of who asked. Any other question is about work that they may have too
    const isAsked = card => asked.some(each => each.isLook && each.card.workEffortId === card.workEffortId)
    const of = key => cards.filter((card, at) => times[at].section === key && !isAsked(card))
    const sections = SECTIONS.map(([key, title]) => ({key, title: L(title), isFolded: key === "coming", cards: of(key)}))
    const hasToDo = asked.length > 0 || sections.some(({key, cards}) => ["todo", "anytime"].includes(key) && cards.length)
    return {
        today,
        asked,
        sections: sections.filter(({cards}) => cards.length),
        others: inTurn(times),
        isEmpty: !hasToDo,
        // a guest has chores and adds none
        mayAdd: capabilitiesHere().includes("CHORE_DO") && ec.context.get("experience") !== "guest",
        hasAnyone: sections.some(({key, cards}) => key === "anyone" && cards.length),
        quickDays: quickDays(today)
    }
}
// For a guest, who has no other page with them: the chores that name them and are none of these times now, as it is somebody else's turn, or the chore rests.
// [{choreId, choreName, text}]
function inTurn(times) {
    if (ec.context.get("experience") !== "guest") return []
    const shown = times.map(time => time.choreId)
    return Array.from(call(CHORES + "find#Chores", {pageNoLimit: true}).choreList || [])
        .filter(({choreId, statusId}) => statusId !== "ChoreEnded" && !shown.includes(choreId))
        .map(chore => ({
            choreId: chore.choreId,
            choreName: chore.choreName,
            text: chore.statusId === "ChorePaused" ? L("Paused") : whoText(chore)
        }))
}
const QUESTIONS = {
    [ASK_SWAP]: ["${name} asks you to swap", "${name} asks if anyone can swap", "I'll do it"],
    [ASK_HELP]: ["${name} asks you for help", "${name} asks if anyone can help", "I'll help"],
    [ASK_LOOK]: ["${name} asks you to look at it", "${name} asks if anyone can look at it", "Looks good"]
}
// What others ask of the user about chores, the oldest first. A question about a plain task is Commons'
function askedOfMe(today) {
    const rows = questionsHere()
        .filter(row => row.mayAnswer)
        .reverse()
    if (!rows.length) return []
    const workEffortIdList = rows.map(row => row.recordId)
    const times = Array.from(call(CHORES + "find#ChoreOccurrences", {workEffortIdList, pageNoLimit: true}).occurrenceList || [])
    return rows.flatMap(row => {
        const time = times.find(each => each.workEffortId === row.recordId)
        if (!time) return []
        const [ofOne, ofAnyone, yesText] = QUESTIONS[row.helpKindEnumId]
        const {workHelpRequestId, message} = row
        const isLook = row.helpKindEnumId === ASK_LOOK
        const doer =
            isLook && time.doneByName && time.doneByName !== row.askedByName
                ? says("${name} did it", {name: time.doneByName})
                : null
        const words = says(row.isForAnyone ? ofAnyone : ofOne, {name: row.askedByName})
        return [
            {
                workHelpRequestId,
                message,
                isLook,
                isForAnyone: row.isForAnyone,
                words,
                doerText: doer,
                yesText: L(yesText),
                time,
                card: cardOf(time, {today})
            }
        ]
    })
}

// ChoreDetail: {chore, card, history, ...}; null for a chore that is not there for the user
const choreOf = choreId =>
    text(choreId) ? Array.from(call(CHORES + "find#Chores", {choreId: text(choreId)}).choreList || [])[0] || null : null
const hasOthers = householdPartyId => households.peopleOf(householdPartyId, true).length > 1
function detail({householdPartyId, choreId, historyThru}) {
    const chore = choreOf(choreId)
    if (!chore) return null
    const today = todayIn(householdPartyId)
    const times = (isOpen, dates = {}) =>
        call(CHORES + "find#ChoreOccurrences", {choreId: chore.choreId, isOpen, pageSize: HISTORY, ...dates})
    const thruDate = textOrNull(historyThru)
    const past = times(false, thruDate ? {thruDate} : {})
    const isEnded = chore.statusId === "ChoreEnded"
    const hasTurns = chore.assignmentEnumId === "ChaTurns"
    const {mayEdit, personList} = chore
    // each of the user's own rights is asked again by the service; this says which words the page has
    const mayName = mayEdit && capabilitiesHere().includes("CHORE_EDIT")
    const history = historyOf(past, today, mayName)
    const may = {
        mayEdit: mayEdit && !isEnded,
        mayCopy: mayName,
        mayPause: mayEdit && chore.statusId === "ChoreActive",
        mayResume: mayEdit && chore.statusId === "ChorePaused",
        mayEnd: mayEdit && !isEnded,
        mayDelete: mayEdit && !thruDate && !past.occurrenceListCount
    }
    const {reminder} = chore
    return {
        ...may,
        hasMenu: ["mayCopy", "mayPause", "mayResume", "mayEnd", "mayDelete"].some(name => may[name]),
        pageOperationKey: ec.user.randomString(24),
        nameList: mayName ? choicesOf(call(CHORES + "find#ChorePeople").nameList) : [],
        today,
        chore,
        card: cardsOf(times(true).occurrenceList, today)[0] || null,
        history,
        // so many that the page has a day up to which they are shown
        hasMoreHistory: !!thruDate || past.occurrenceListCount > HISTORY,
        historyThru: thruDate,
        stateText: L({ChoreActive: "Active", ChorePaused: "Paused", ChoreEnded: "Ended"}[chore.statusId]),
        scheduleText: scheduleText(chore),
        whoText: whoText(chore),
        passedText: chore.scheduleEnumId === WHENEVER ? null : L(PASSED[chore.passedEnumId]),
        lastDoneText: pastText(chore.lastDoneDay, today) || null,
        // each leads to its page for who has Home & Auto, and is its name for anybody else
        whereList: [
            {text: chore.thingName, assetId: chore.assetId || null},
            {text: chore.placeName, facilityId: chore.facilityId || null}
        ].filter(row => row.text),
        leadsHome: Array.from(ec.context.get("householdContext")?.apps || []).includes("HomeAndAuto"),
        lookText: chore.lookRequired ? lookOf(chore) : null,
        reminderText: reminderText(reminder),
        ...reminderChoices(chore),
        beforeOptions: Object.entries(BEFORE).map(([key, words]) => ({key, text: L(words)})),
        reminderValues: {
            choreId: chore.choreId,
            how: !reminder ? "none" : reminder.reminderTime || !chore.dueTime ? "time" : "before",
            reminderTime: reminder?.reminderTime || "08:00",
            reminderMinutes: String(reminder?.reminderMinutes ?? 60),
            reminderMethodEnumId: reminder?.reminderMethodEnumId || "WermNotification"
        },
        hasTurns,
        isMine: chore.isMine && !isEnded,
        showPeople: personList.length > 0 && hasOthers(householdPartyId),
        // whose place in the round, and who says for themself that they are away
        people: Array.from(personList, (row, at) => ({
            ...row,
            place: at + 1,
            awayText:
                row.awayThruDate && row.awayThruDate >= today
                    ? says("Away until ${day}", {day: dateText(row.awayThruDate, today)})
                    : null,
            mayUp: hasTurns && mayEdit && !isEnded && at > 0,
            mayDown: hasTurns && mayEdit && !isEnded && at < personList.length - 1,
            mayAway: !isEnded && (mayEdit || row.isMe)
        })),
        quickDays: quickDays(today)
    }
}
const HISTORY = 50
const PASSED = {ChpStays: "When a day passes it stays to do", ChpMovesOn: "When a day passes it moves on to the next one"}
const capabilitiesHere = () => Array.from(ec.context.get("capabilities") || [])
const lookOf = ({lookReason, lookName, lookPartyId}) =>
    says("${reason} ${who}", {
        reason: lookReason,
        who:
            lookPartyId && lookPartyId === me()
                ? L("You look at it before it is done.")
                : lookName
                  ? says("${name} looks at it before it is done.", {name: lookName})
                  : L("Somebody looks at it before it is done.")
    })
function historyOf(found, today, mayCorrect) {
    const times = Array.from(found.occurrenceList || [])
    const people = new Map()
    const done = times.filter(row => row.state === "done").map(row => row.workEffortId)
    if (mayCorrect && done.length)
        for (const row of Array.from(call(CHORES + "find#ChorePeople", {workEffortIdList: done}).timeList || []))
            people.set(row.workEffortId, choicesOf(row.doerList))
    return times.map(row => ({
        workEffortId: row.workEffortId,
        dueText: row.dueDate ? dateText(row.dueDate, today) : "",
        doneText: row.state !== "passed" ? pastText(row.doneDay, today) : "",
        ...stateOf(row),
        whoText: row.state === "passed" ? "" : row.doneByName || "",
        doneByPartyId: row.doneByPartyId,
        noteText: [
            row.outcomeNote,
            row.coveredCount
                ? row.coveredCount === 1
                    ? L("For one more day too")
                    : says("For ${count} more days too", {count: row.coveredCount})
                : null,
            row.lookedByName ? says("${name} looked at it", {name: row.lookedByName}) : null
        ]
            .filter(Boolean)
            .join(". "),
        revision: row.revision,
        mayUndo: row.may.undo,
        doerList: people.get(row.workEffortId) || [],
        mayCorrect: (people.get(row.workEffortId) || []).length > 1,
        pageOperationKey: ec.user.randomString(24)
    }))
}
// What a reminder of a chore can be: a time before it needs one that it is due at, and any at all a day. Of one with no day that one is left can be taken off
function reminderChoices({scheduleEnumId, dueTime, reminder}) {
    const hasDay = scheduleEnumId !== WHENEVER
    const choices = [["none", "None"], ...(hasDay ? [["time", "At a time of the day"]] : [])]
    if (hasDay && dueTime) choices.push(["before", "Before it is due"])
    return {mayRemind: hasDay || !!reminder, reminderOptions: options(choices)}
}
const BEFORE = {0: "When it is due", 30: "Half an hour before", 60: "An hour before", 1440: "A day before"}
function reminderText(reminder) {
    if (!reminder) return null
    const {reminderTime, reminderMinutes, reminderMethodEnumId} = reminder
    const when = reminderTime
        ? says("At ${time} on the day", {time: timeText(reminderTime)})
        : BEFORE[reminderMinutes]
          ? L(BEFORE[reminderMinutes])
          : says("${count} minutes before", {count: reminderMinutes})
    return says("${when}, by ${how}", {when, how: L(reminderMethodEnumId === "WermEmail" ? "email" : "notification")})
}

// ===== the form of a chore =====
// What repeatOf() says, as far as the form has a choice for it: every year alone, and not every second one
const inForm = said => (said?.repeat === "year" && said.count > 1 ? null : said)
const options = pairs => pairs.map(([key, words]) => ({key: String(key), text: L(words)}))
// What ChoreForm.xml has: the choices, and the values of a chore (a row of find#Chores) or of a new one
// forAssetId: the thing that a new one is for, as its page opens the form
function formOf(chore = null, householdPartyId = null, forAssetId = null) {
    const {nameList, lookList} = call(CHORES + "find#ChorePeople")
    const people = choicesOf(nameList)
    const others = people.filter(row => !row.isMe)
    const today = todayIn(householdPartyId)
    const said = chore?.scheduleEnumId === DAYS ? repeatOf(chore.rrule, chore.firstDueDate) : null
    const found = inForm(said)
    const kept = chore?.scheduleEnumId === DAYS && !found
    const repeat = kept ? "kept" : found?.repeat || "week"
    const onIt = Array.from(chore?.personList || [], row => row.partyId)
    const mine = people.find(row => row.isMe)?.partyId || null
    const isGuest = partyId => households.membershipOf(householdPartyId, partyId)?.memberKindEnumId === "HmkGuest"
    const counts = [1, 2, 3, 4, 5, 6]
    if (found && !counts.includes(found.count)) counts.push(found.count)
    const monthDays = [...Array.from({length: 28}, (_, at) => String(at + 1)), "-1"]
    const monthDay = found?.repeat === "month" ? found.days[0] : String(Math.min(28, Number(today.slice(8))))
    if (!monthDays.includes(monthDay)) monthDays.splice(-1, 0, monthDay)
    const who = !chore ? mine : {ChaAnyone: "anyone", ChaTurns: "turns"}[chore.assignmentEnumId] || onIt[0]
    const values = {
        choreId: chore?.choreId || null,
        expectedRevision: chore?.revision ?? null,
        pageOperationKey: ec.user.randomString(24),
        choreName: chore?.choreName || null,
        who,
        // those who live here, and a guest where somebody ticks them
        turnPartyIds: onIt.length > 1 ? onIt : people.map(row => row.partyId).filter(partyId => !isGuest(partyId)),
        scheduleEnumId: chore?.scheduleEnumId || WHENEVER,
        repeat,
        ...Object.fromEntries(
            Object.entries(COUNTS).map(([key, field]) => [field, String(found?.repeat === key ? found.count : 1)])
        ),
        weekdays: found?.repeat === "week" ? found.days : [weekdayOf(today)],
        monthDay,
        intervalQuantity: chore?.intervalQuantity || 1,
        intervalUomId: chore?.intervalUomId || "TF_wk",
        firstDueDate: chore?.firstDueDate || today,
        dueTime: chore?.dueTime || null,
        passedEnumId: chore?.passedEnumId || "ChpStays",
        instructions: chore?.instructions || null,
        helpNote: chore?.helpNote || null,
        lookRequired: chore?.lookRequired ? "Y" : "N",
        lookReason: chore?.lookReason || null,
        // where none is asked for yet, who looks at the household's chores (Home & Auto, Settings)
        lookPartyId: chore?.lookRequired
            ? chore.lookPartyId || null
            : ec.resource.script("component://mr-home/service/ironstone/home/HomeAutoSettings.js").lookerOf(
                  householdPartyId,
                  Array.from(lookList || [], row => row.partyId)
              )
    }
    return {
        isNew: !chore,
        ...resourcesIn(chore, forAssetId),
        hasWho: hasOthers(householdPartyId),
        whoOptions: [
            ...people.map(row => ({key: row.partyId, text: row.name})),
            ...options([...(others.length ? [["turns", "Take turns"]] : []), ["anyone", "Anyone"]]),
            ...options(others.length && !chore ? [["each", "Everyone does their own"]] : [])
        ],
        peopleOptions: people.map(row => ({key: row.partyId, text: row.name})),
        lookOptions: choicesOf(lookList).map(row => ({key: row.partyId, text: row.name})),
        mayLook: Array.from(lookList || []).length > 0,
        scheduleOptions: options([
            [WHENEVER, "Whenever it needs it"],
            [DAYS, "On certain days"],
            [AFTER_DONE, "Some time after it was last done"]
        ]),
        repeatOptions: [
            ...(kept ? [{key: "kept", text: said ? scheduleText({...chore, dueTime: null}) : L("As it is now")}] : []),
            ...options([
                ["day", "Every day"],
                ["week", "On days of the week"],
                ["month", "On a day of the month"],
                ["year", "Once a year"]
            ])
        ],
        weekdayOptions: WEEKDAYS.map(key => ({key, text: written("2024-01-0" + (WEEKDAYS.indexOf(key) + 1), "EEE")})),
        monthDayOptions: monthDays.map(key => ({key, text: key === "-1" ? L("The last day##Chore") : key})),
        countOptions: counts.map(count => ({key: String(count), text: String(count)})),
        unitOptions: options([
            ["TF_day", "days"],
            ["TF_wk", "weeks"],
            ["TF_mon", "months"],
            ["TF_yr", "years"]
        ]),
        passedOptions: options([
            ["ChpStays", "It stays"],
            ["ChpMovesOn", "It moves on"]
        ]),
        // the page asks for it again after each change
        values: {...values, ...resourceValues(chore, forAssetId), dates: datesText(values, householdPartyId)}
    }
}
// The place and the thing of a chore are chosen by who sees what the household has, since choosing one lists them. The form of anybody else has neither, and what the chore has stays
// (Mantle's store#Chore asks it again)
const choosesResources = () => capabilitiesHere().includes("MAINTENANCE_RESOURCE_VIEW")
const resourceValues = (chore, forAssetId) =>
    choosesResources()
        ? {
              hasResources: "Y",
              facilityId: chore?.facilityId || "",
              assetId: (chore ? chore.assetId : textOrNull(forAssetId)) || ""
          }
        : {}
function resourcesIn(chore, forAssetId) {
    if (!choosesResources()) return {hasResources: false}
    const {chosen} = ec.resource.script("component://mr-home/service/ironstone/home/BelongingPages.js")
    const {facilityId, assetId} = resourceValues(chore, forAssetId)
    return {hasResources: true, placeOptions: chosen("place", facilityId), thingOptions: chosen("thing", assetId)}
}
const listOf = value =>
    value == null || value === "" ? [] : Array.isArray(value) ? Array.from(value, text) : text(value).split(",")
// How many days, weeks or months apart, each a field of its own, by the kind of repeating
const COUNTS = {day: "everyDays", week: "everyWeeks", month: "everyMonths"}
// The rule that the form says; undefined for one that stays as it is
function ruleOf({repeat, weekdays, monthDay, ...form}) {
    const count = Number(text(form[COUNTS[repeat]]) || 1)
    const every = count > 1 ? ";INTERVAL=" + count : ""
    if (repeat === "kept") return undefined
    if (repeat === "day") return "FREQ=DAILY" + every
    if (repeat === "year") return "FREQ=YEARLY"
    if (repeat === "month") return "FREQ=MONTHLY" + every + ";BYMONTHDAY=" + text(monthDay)
    const days = WEEKDAYS.filter(day => listOf(weekdays).includes(day))
    return days.length ? "FREQ=WEEKLY" + every + ";BYDAY=" + days.join() : ""
}
// The fields of a schedule as Mantle takes them, of the form's; those of the other kinds are left out
function scheduleOf(form) {
    const {scheduleEnumId, firstDueDate, dueTime, passedEnumId} = form
    if (scheduleEnumId === WHENEVER) return {scheduleEnumId}
    const when = {scheduleEnumId, firstDueDate: textOrNull(firstDueDate), dueTime: textOrNull(dueTime), passedEnumId}
    if (scheduleEnumId === AFTER_DONE)
        return {...when, intervalQuantity: textOrNull(form.intervalQuantity), intervalUomId: form.intervalUomId}
    const rrule = ruleOf(form)
    return rrule === undefined ? when : {...when, rrule}
}
// The next days in words, as Mantle works them out, for the form as it stands: or what is still to be said
function datesText(form, householdPartyId) {
    const {choreId} = form
    const today = todayIn(householdPartyId)
    if (text(form.scheduleEnumId) === WHENEVER || !text(form.scheduleEnumId))
        return L("It has no date. It is there until somebody does it, and then again.")
    const schedule = scheduleOf(form)
    // as it is still being filled in
    if (schedule.rrule === "") return L("Choose the days")
    if (schedule.scheduleEnumId === AFTER_DONE && !schedule.intervalQuantity) return L("Say how long after")
    // a place may have a time zone of its own
    const at = form.hasResources === "Y" ? {facilityId: textOrNull(form.facilityId)} : {}
    const {out, refusal} = asked(CHORES + "find#ChoreDates", {choreId: textOrNull(choreId), ...schedule, ...at})
    if (refusal) return refusal
    const days = Array.from(out.dateList || [], day =>
        near(day, today) ? dayText(day, today) : written(day, "EEE") + ", " + dateText(day, today)
    )
    if (!days.length) return L("That schedule has no day left")
    // after it was done: the second day is so only if the first one is kept
    if (schedule.scheduleEnumId === AFTER_DONE && !out.isFromNext)
        return says("Next: ${day}. If it is done that day, after it: ${days}", {day: days[0], days: days.slice(1).join("; ")})
    return says(out.isFromNext ? "The one that is open now stays as it is. After it: ${days}" : "Next: ${days}", {
        days: days.join("; ")
    })
}
function isSameSchedule(form, chore) {
    if (chore?.scheduleEnumId !== DAYS || chore.firstDueDate !== textOrNull(form.firstDueDate)) return false
    const found = inForm(repeatOf(chore.rrule, chore.firstDueDate))
    if (!found) return false
    const {repeat, count, days} = found
    return ruleOf(form) === ruleOf({repeat, weekdays: days, monthDay: days[0], [COUNTS[repeat]]: count})
}
// Saves the form: a new chore, one for each of those who do their own, or a change of one. Answers its id, or the first one's
function save(form) {
    const choreId = textOrNull(form.choreId)
    const {who} = form
    const schedule = scheduleOf(form)
    // a rule that the person did not change stays as it was written, also where the form would write it another way
    if (choreId && schedule.rrule && isSameSchedule(form, choreOf(choreId))) delete schedule.rrule
    const several = listOf(form.turnPartyIds)
    const look = yes(form.lookRequired)
    const fields = {
        choreName: form.choreName,
        instructions: textOrNull(form.instructions),
        helpNote: textOrNull(form.helpNote),
        ...schedule,
        ...(form.hasResources === "Y" ? {facilityId: textOrNull(form.facilityId), assetId: textOrNull(form.assetId)} : {}),
        // left out of the form for who may not say it
        ...("lookRequired" in form && form.lookRequired != null
            ? {
                  lookRequired: look,
                  lookReason: look ? textOrNull(form.lookReason) : null,
                  lookPartyId: look ? textOrNull(form.lookPartyId) : null
              }
            : {})
    }
    const of = {
        turns: {assignmentEnumId: "ChaTurns", partyIdList: several},
        anyone: {assignmentEnumId: "ChaAnyone", partyIdList: []}
    }
    const people = of[who] || (who ? {assignmentEnumId: "ChaOne", partyIdList: [who]} : {})
    if (choreId)
        return call(CHORES + "store#Chore", {choreId, expectedRevision: form.expectedRevision, ...fields, ...people}).choreId
    if (who === "each" && !several.length) return ec.message.addError(L("Choose who does their own"))
    const lists = who === "each" ? several.map(id => ({assignmentEnumId: "ChaOne", partyIdList: [id]})) : [people]
    const ids = []
    for (const list of lists) {
        const made = {...fields, ...list}
        ids.push(call(CHORES + "store#Chore", {...made, operationKey: pressOf(form, made)}).choreId)
        if (ec.message.hasError()) return null
    }
    return ids[0]
}
// The same chore for somebody else
function copy({choreId, partyId, choreName, pageOperationKey}) {
    const chore = choreOf(choreId)
    if (!chore) return ec.message.addError(L("That chore is not available"))
    const names = [
        "instructions",
        "helpNote",
        "scheduleEnumId",
        "rrule",
        "intervalQuantity",
        "intervalUomId",
        "firstDueDate",
        "dueTime"
    ]
    // a place or a thing is left out for who may not choose one
    const fields = lib.pick(chore, [...names, "timeZone", "passedEnumId", "lookRequired", "lookReason", "facilityId", "assetId"])
    // who is named to look at it, unless that is who does this one, or may not look any more
    const {lookPartyId} = chore
    const mayLook =
        !!lookPartyId &&
        lookPartyId !== partyId &&
        Array.from(call(CHORES + "find#ChorePeople").lookList || []).some(row => row.partyId === lookPartyId)
    const made = {
        ...fields,
        lookPartyId: mayLook ? lookPartyId : null,
        choreName: textOrNull(choreName) || chore.choreName,
        assignmentEnumId: "ChaOne",
        partyIdList: [partyId]
    }
    const {choreId: madeId} = call(CHORES + "store#Chore", {...made, operationKey: pressOf({pageOperationKey}, made)})
    if (madeId && lookPartyId && !mayLook)
        ec.message.addMessage(says("${name} cannot look at this one, so anyone who may can.", {name: chore.lookName}), "info")
    return madeId
}

// ===== a press =====
// The operation key of a press. What waits in the page brings one of its own (clientRef). Any other has that of its drawing of the page with what was pressed:
// sent again it is the same one, and after a change of the form another
function pressOf({clientRef, pageOperationKey}, values) {
    if (text(clientRef)) return text(clientRef)
    return text(pageOperationKey)
        ? ec.resource.digestText(text(pageOperationKey) + JSON.stringify(values), "sha256").slice(0, 40)
        : null
}
// What a button of a card does: Mantle's service of that act, and what the person is told. p: the parameters of the transition. What sets a time in place of what somebody else
// may have set since the page was made (another day, who has it, that it is done, or by Skip that it is started or ready) says the revision that the page has: it changes nothing then, and the page is made again. The
// others say nothing of it, as they are by what is there: of two who take one the second is told who has it, and a Done that waited for a network is one still
const ACTS = {
    start: ["pressedDate"],
    complete: ["pressedDate", "doneByPartyId", "outcomeNote"],
    skip: ["pressedDate", "outcomeNote", "expectedRevision"],
    move: ["dueDate", "dueTime", "expectedRevision"],
    take: [],
    release: [],
    give: ["toPartyId", "expectedRevision"],
    reopen: ["expectedRevision"],
    correct: ["doneByPartyId", "expectedRevision"]
}
function act(verb, p) {
    const out = press(verb, p)
    if (!ec.message.hasError()) tell(verb, out)
    return out
}
// The act alone, for a page that says it in words of its own (ChoreToday.js)
function press(verb, p) {
    const given = Object.fromEntries(ACTS[verb].map(field => [field, textOrNull(p[field])]))
    const values = {workEffortId: p.workEffortId, ...given}
    return call(CHORES + verb + "#ChoreOccurrence", {...values, operationKey: pressOf(p, {verb, ...values})})
}
function tell(verb, {message, occurrence, next}) {
    if (message) return ec.message.addMessage(message, "info")
    const today = occurrence ? todayIn(ec.context.get("householdPartyId")) : null
    if (verb === "complete" && occurrence?.state === "done")
        ec.message.addMessage(
            next?.dueDate ? says("Done. Next: ${day}", {day: dayText(next.dueDate, today)}) : L("Done"),
            "success"
        )
    if (verb === "release") ec.message.addMessage(L("Anyone can do it now"), "success")
    if (verb === "give" && occurrence)
        ec.message.addMessage(
            occurrence.isMine
                ? L("You have it now, this time")
                : says("${name} has it now, this time", {name: joined(othersOf(occurrence.personList))}),
            "success"
        )
}
// Asks somebody or anyone for help or a swap, or says that the work is ready to look at
function ask(p) {
    const out = put(p)
    if (!ec.message.hasError() && out.message) ec.message.addMessage(out.message, "info")
    return out
}
function put(p) {
    const values = {
        workEffortId: p.workEffortId,
        helpKindEnumId: p.helpKindEnumId,
        askedPartyId: textOrNull(p.askedPartyId) === "anyone" ? null : textOrNull(p.askedPartyId),
        doneByPartyId: textOrNull(p.doneByPartyId),
        isForAnyone: yes(p.isForAnyone),
        message: textOrNull(p.message),
        pressedDate: textOrNull(p.pressedDate)
    }
    return call(CHORES + "ask#ChoreQuestion", {...values, operationKey: pressOf(p, values)})
}
function answer(p) {
    const values = {workHelpRequestId: p.workHelpRequestId, isAgreed: yes(p.isAgreed), answerText: textOrNull(p.answerText)}
    return call(CHORES + "answer#ChoreQuestion", {...values, operationKey: pressOf(p, values)})
}
// The people of a chore in another order, or somebody away until a day. move: -1 up, 1 down; the others stay as they are
function storePerson({choreId, expectedRevision, partyId, move, awayThruDate, isAway}) {
    const chore = choreOf(choreId)
    if (!chore) return ec.message.addError(L("That chore is not available"))
    const people = Array.from(chore.personList, row => ({partyId: row.partyId, awayThruDate: row.awayThruDate}))
    const at = people.findIndex(row => row.partyId === partyId)
    if (at < 0) return ec.message.addError(L("Choose somebody who is on this chore"))
    const [own] = people.splice(at, 1)
    if (yes(isAway)) own.awayThruDate = textOrNull(awayThruDate)
    const place = Math.min(people.length, Math.max(0, at + Number(text(move) || 0)))
    people.splice(place, 0, own)
    // who changes nothing but their own days away names nobody else
    const participantList = chore.mayEdit ? people : [own]
    return call(CHORES + "store#ChoreParticipants", {choreId, expectedRevision, participantList})
}

// ===== Everyone, and All chores =====
// The household's week, from Monday to Sunday, by day: {parts: [{key, title, cards}], filters, isFiltered, ...}. Each chore is there with the one time that is open (the days
// after it are the week grid's), what still waits from before comes first, what is for anyone is a group of its own, and what was done is on the day it was done, the last
// days at the end. A day is that of the chore, in its own zone; one that the household's week does not have, or not yet, is on the nearest day of it. The same for whoever
// sees it, and with no count of anything. isCut: there are more than the service gives at once. The filters are made of what the page shows without them. What was done is
// not shown by person: that would be a record of what somebody did
const EVERY_STATE = "all"
function everyone({householdPartyId, who, place, state}) {
    const today = todayIn(householdPartyId)
    const monday = lib.addDays(today, -WEEKDAYS.indexOf(weekdayOf(today)))
    const sunday = lib.addDays(monday, 6)
    let isCut = false
    const found = p => {
        const {occurrenceList, occurrenceListCount} = call(CHORES + "find#ChoreOccurrences", {...p, pageNoLimit: true})
        const list = Array.from(occurrenceList || [])
        isCut ||= occurrenceListCount > list.length
        return list
    }
    const times = [
        ...found({isOpen: true}).filter(({dueDate, isDue}) => !dueDate || isDue || dueDate <= sunday),
        ...found({doneFromDate: monday, doneThruDate: sunday})
    ]
    const isOpen = time => ["todo", "started"].includes(time.state)
    const stateKey = time => (time.isReady ? "ready" : time.state)
    const [whoKey, placeKey, stateText] = [text(who), text(place), text(state)]
    const isBy = {
        who: time =>
            isOpen(time) &&
            (whoKey === ANYONE ? time.isForAnyone : Array.from(time.personList).some(row => row.partyId === whoKey)),
        place: time => time.placeName === placeKey,
        state: time => stateKey(time) === stateText
    }
    const shown = times.filter(
        time => (!whoKey || isBy.who(time)) && (!placeKey || isBy.place(time)) && (!stateText || isBy.state(time))
    )
    const keyOf = time =>
        !isOpen(time)
            ? nearest(time.doneDay, monday, today)
            : time.isForAnyone
              ? ANYONE
              : !time.dueDate
                ? "anytime"
                : time.isLate
                  ? "before"
                  : time.isDue
                    ? today
                    : time.dueDate
    const days = Array.from({length: 7}, (_, at) => lib.addDays(monday, at))
    const titles = [
        ["before", L("Still to do")],
        ...days.filter(day => day >= today).map(day => [day, dayText(day, today)]),
        [ANYONE, L("Anyone can do")],
        ["anytime", L("Any time")],
        ...days
            .filter(day => day < today)
            .reverse()
            .map(day => [day, dayText(day, today)])
    ]
    const arranges = capabilitiesHere().includes("CHORE_EDIT")
    const cards = cardsOf(shown, today).map((card, at) => {
        // a tablet on the wall is signed in as one person: who else did it is said there by who arranges the chores alone
        card.mayNameDoer = card.mayNameDoer && arranges
        if (isOpen(shown[at]) && !shown[at].isForAnyone) card.peopleText = joined(namesOf(shown[at].personList))
        if (!isOpen(shown[at])) card.dueText = dayText(keyOf(shown[at]), today)
        card.mayGive = shown[at].may.give && card.giveList.length > 0
        card.hasMenu = MENU.some(name => card[name])
        card.hasButtons = card.hasButtons || card.hasMenu
        return card
    })
    const people = new Map(times.filter(isOpen).flatMap(time => Array.from(time.personList, row => [row.partyId, row])))
    const byName = (a, b) => a.text.localeCompare(b.text)
    const persons = Array.from(people.values())
    const filters = {
        who: [
            ...persons.filter(row => row.isMe).map(row => ({key: row.partyId, text: L("Me")})),
            ...persons
                .filter(row => !row.isMe)
                .map(row => ({key: row.partyId, text: row.name}))
                .sort(byName),
            ...(times.some(time => isOpen(time) && time.isForAnyone) ? options([[ANYONE, "Anyone"]]) : [])
        ],
        place: Array.from(new Set(times.map(time => time.placeName).filter(Boolean)), name => ({key: name, text: name})).sort(
            byName
        ),
        state: Object.keys(STATES)
            .filter(key => times.some(time => stateKey(time) === key))
            .map(key => ({key, text: L(STATES[key][0])}))
    }
    const isFiltered = !!(whoKey || placeKey || stateText)
    const chosen = {who: whoKey, place: placeKey, state: stateText}
    return {
        filterText: Object.entries(chosen)
            .map(([name, value]) => filters[name].find(({key}) => key === value)?.text)
            .filter(Boolean)
            .join(", "),
        parts: titles
            .map(([key, title]) => ({key, title, cards: cards.filter((_, at) => keyOf(shown[at]) === key)}))
            .filter(part => part.cards.length),
        filters,
        // a choice of one is none
        hasFilters: isFiltered || filters.who.length > 1 || filters.place.length > 0 || filters.state.length > 1,
        isFiltered,
        isByPerson: !!whoKey,
        isEmpty: !shown.length,
        isCut,
        quickDays: quickDays(today)
    }
}
const ANYONE = "anyone"
// All chores, a page of them, as the list and its file have them. isFile: the days as dates and every person by name, as it is read on another day and by others
function all({householdPartyId, words, state, isFile, ...paging}) {
    const today = todayIn(householdPartyId)
    const chosen = text(state) || "ChoreActive"
    const statusId = chosen === EVERY_STATE ? null : chosen
    const found = call(CHORES + "find#Chores", {...paging, text: text(words), statusId})
    const personsOf = row => Array.from(row.personList, ({name, isMe}) => ({name, isMe: isMe && !isFile}))
    return {
        ...found,
        choreList: Array.from(found.choreList || [], row => {
            const {next, lastDoneDay} = row
            return {
                choreId: row.choreId,
                choreName: row.choreName,
                whenText: scheduleText(row),
                whoText: whoText({assignmentEnumId: row.assignmentEnumId, statusId: row.statusId, personList: personsOf(row)}),
                lastDoneText: isFile ? lastDoneDay : pastText(lastDoneDay, today) || null,
                nextText: !next ? null : isFile ? next.dueDate : dueText(next, today) || L("Any time"),
                ...listState(row.statusId)
            }
        })
    }
}
const LIST_STATES = {ChoreActive: ["Active", "positive"], ChorePaused: ["Paused", "warning"], ChoreEnded: ["Ended", "grey-7"]}
const listState = statusId => ({stateText: L(LIST_STATES[statusId][0]), stateColor: LIST_STATES[statusId][1]})
const listStates = () => options([...Object.entries(LIST_STATES).map(([key, [words]]) => [key, words]), [EVERY_STATE, "All"]])

// ===== what is found =====
// search#Found of ChoreServices.xml. One whose page does not open for the user, who has no Chores, is not found
const FOUND = {ChoreActive: "Chore", ChorePaused: "Chore · Paused", ChoreEnded: "Chore · Ended"}
function search({text: words, limit}) {
    const organizationPartyId = households.mode()?.householdPartyId
    if (!organizationPartyId || !text(words)) return {rows: [], hasMore: false}
    const {page} = ec.resource.script("component://mr-mantle/service/mantle/record/RecordRoutes.js")
    const {choreList, hasMore} = call(CHORES + "search#Chores", {organizationPartyId, text: words, limit: Number(limit) || 5})
    const rows = Array.from(choreList, ({choreId, choreName, statusId}) => ({
        title: choreName,
        subtitle: L(FOUND[statusId]),
        icon: "sym_o_cleaning_services",
        url: page("page.chore", {choreId})?.url || null
    })).filter(row => row.url)
    return {rows, hasMore: rows.length > 0 && hasMore}
}

;({
    dayText,
    dateText,
    pastText,
    dueText,
    timeText,
    scheduleText,
    whoText,
    stateOf,
    cardOf,
    cardsOf,
    quickDays,
    todayIn,
    askedOfMe,
    mine,
    everyone,
    all,
    listStates,
    pressOf,
    detail,
    choreOf,
    formOf,
    datesText,
    save,
    copy,
    act,
    press,
    ask,
    put,
    answer,
    storePerson,
    search
})
