// Ideas of Chores (plan/design-home-auto.md §4.8 ChoreIdeas): the list of ChoreIdeaList.js as the page has it, with what the household has already, and the ones that a person
// chose made into ordinary chores by Mantle's store#Chore, once each, which says who may and for whom. What is of a season comes on a day by where spring begins: that is known
// from the country of the home's address, and else the person is asked, which is kept as their own preference until they change it. CC0 plus patent grant.
const chores = ec.resource.script("component://mr-home/service/ironstone/home/Chores.js")
const {GROUPS} = ec.resource.script("component://mr-home/service/ironstone/home/ChoreIdeaList.js")
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
const {read} = ec.resource.script("component://framework/service/org/moqui/admin/AdminCalls.js")
const {text, unique} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const L = words => ec.l10n.localize(words)
const says = (words, values = {}) => ec.resource.expand(words, "", values)
const call = (name, parameters = {}) => ec.service.sync().name(name).parameters(parameters).call() || {}
const CHORES = "mantle.work.ChoreServices."

const IDEAS = GROUPS.flatMap(({title, season = false, ideas}) =>
    ideas.map(([key, name, schedule, instructions, note = null], at) => ({
        ...{key, name, schedule, instructions, note, season},
        group: at ? null : title
    }))
)

// ===== where spring begins =====
// The countries whose spring begins in September. NEAR: those that the equator runs through, and those that are for the most part within some 12 degrees of it, where there
// may be no such seasons or the one half of the country has another than the other: there the person is asked
const SOUTH =
    "ARG ASM ATA AUS BOL BWA CHL COK FJI FLK LSO MDG MOZ MUS MWI NAM NCL NFK NIU NZL PCN PRY PYF REU SGS SHN SWZ TON URY VUT WLF WSM ZAF ZMB ZWE".split(
        " "
    )
const NEAR =
    "ABW AGO BDI BEN BES BRA BRN CAF CCK CIV CMR COD COG COL COM CRI CUW CXR ECU ETH FSM GAB GHA GIN GNB GNQ GRD GUF GUY IDN IOT KEN KIR LBR LKA MDV MHL MYS MYT NGA NRU PAN PER PHL PLW PNG RWA SGP SLB SLE SOM SSD STP SUR SYC TGO TKL TLS TTO TUV TZA UGA VEN".split(
        " "
    )
const [MARCH, SEPTEMBER, NONE] = ["3", "9", "0"]
const preferenceOf = householdPartyId => "home.spring." + householdPartyId
// {month: "3", "9", "0" where there is none, or null while nobody said, isAsked: by the person and not by the country}
function springOf(householdPartyId) {
    const {out} = read("mantle.party.HouseholdServices.get#Household", {organizationPartyId: householdPartyId})
    const country = out?.household?.address?.countryGeoId
    if (country && !NEAR.includes(country)) return {month: SOUTH.includes(country) ? SEPTEMBER : MARCH, isAsked: false}
    const kept = text(ec.user.getPreference(preferenceOf(householdPartyId)))
    return {month: [MARCH, SEPTEMBER, NONE].includes(kept) ? kept : null, isAsked: true}
}
// Empty: to be asked again
function keepSpring(householdPartyId, month) {
    const kept = text(month)
    if (kept && ![MARCH, SEPTEMBER, NONE].includes(kept)) return ec.message.addError(L("Choose one of those offered"))
    ec.user.setPreference(preferenceOf(householdPartyId), kept || null)
}
const pad = number => String(number).padStart(2, "0")
// A day of the year (MM-dd) where spring begins in March, as it is where this person lives
const dayAt = ([month, day], spring) => pad(spring.month === SEPTEMBER ? ((month + 5) % 12) + 1 : month) + "-" + pad(day)
// The first day of this kind (MM-dd) from a day on
const nextOf = (date, from) => {
    const year = Number(from.slice(0, 4))
    return (year + "-" + date >= from ? year : year + 1) + "-" + date
}
// A day that is in a part of the year as it is, and for any other the next day on which that part begins
function beginsIn({from, thru}, day, spring) {
    const [begins, ends, at] = [dayAt(from, spring), dayAt(thru, spring), day.slice(5)]
    const isIn = begins <= ends ? at >= begins && at <= ends : at >= begins || at <= ends
    return isIn || !hasSeasons(spring) ? day : nextOf(begins, day)
}
const hasSeasons = ({month}) => [MARCH, SEPTEMBER].includes(month)
// The schedule of an idea as store#Chore takes it, from today on
function scheduleOf({schedule, season}, {today, spring}) {
    const {month, day, first, within, ...fields} = schedule
    if (fields.scheduleEnumId === "ChsWhenever") return fields
    if (season) return {...fields, firstDueDate: nextOf(dayAt([month, day], spring), today)}
    const firstDay = first ? lib.addDays(today, first) : today
    return {...fields, firstDueDate: within ? beginsIn(within, firstDay, spring) : firstDay}
}

// ===== the page =====
// A person who may add chores here; a guest has some and adds none
const mayAdd = () =>
    households.inside(households.mode()) &&
    ["CHORE_DO", "CHORE_EDIT"].some(right => Array.from(ec.context.get("capabilities") || []).includes(right))
// What is of spring and autumn is for who has them, and what begins in a part of the year for who has said whether there is one
const isOffered = ({season, schedule}, spring) => (season ? hasSeasons(spring) : !schedule.within || spring.month != null)
const nameKey = name => text(name).toLowerCase()
// What the household has by the name of an idea, in this person's words or in those of the home: Map of the name to the chore's state. One that has ended is not there
function named(choreList) {
    return new Map(choreList.filter(row => row.statusId !== "ChoreEnded").map(row => [nameKey(row.choreName), row.statusId]))
}
function haveText({name}, names) {
    const locales = unique([null, "en", ec.context.get("householdContext")?.locale])
    const found = locales
        .map(locale => names.get(nameKey(locale ? ec.l10n.localize(name, locale) : L(name))))
        .find(statusId => statusId)
    return found ? L(found === "ChorePaused" ? "It is there already, paused" : "It is there already") : null
}
const listOf = value => unique(text(value).split(",").filter(Boolean))
// {mayAdd, spring, ideas: the list to choose from; chosen: those of `chosen` (their keys) with the first day of each and who does it; added: the chores of these ids}
function page({householdPartyId, chosen, added, pressKey}) {
    if (!mayAdd()) return {mayAdd: false, ideas: [], pick: pickOf([]), chosen: [], added: [], spring: {}}
    const spring = springOf(householdPartyId)
    const at = {today: chores.todayIn(householdPartyId), spring}
    const isThere = idea => isOffered(idea, spring)
    const choreList = Array.from(call(CHORES + "find#Chores", {pageNoLimit: true}).choreList || [])
    const names = named(choreList)
    const rowOf = idea => {
        const schedule = scheduleOf(idea, at)
        return {
            ideaKey: idea.key,
            groupText: idea.group ? L(idea.group) : null,
            name: L(idea.name),
            whenText: chores.scheduleText(schedule),
            instructions: L(idea.instructions),
            noteText: idea.note ? L(idea.note) : null,
            haveText: haveText(idea, names)
        }
    }
    const keys = listOf(chosen)
    const picked = IDEAS.filter(idea => keys.includes(idea.key) && isThere(idea))
    const addedIds = listOf(added)
    const {whoOptions, hasWho, me} = picked.length ? doersOf(householdPartyId) : {whoOptions: [], hasWho: false, me: null}
    const firstOf = idea => {
        const [day] = Array.from(call(CHORES + "find#ChoreDates", {...scheduleOf(idea, at), dateCount: 1}).dateList || [])
        return day ? says("First: ${day}", {day: chores.dayText(day, at.today)}) : null
    }
    const all = {ideaKey: ALL, name: L("Who does them?"), who: me, whoOptions, ...NOTHING}
    const same = [{key: SAME, text: L("As chosen above")}, ...whoOptions]
    const rows = picked.map(idea => ({...rowOf(idea), firstText: firstOf(idea), who: SAME, whoOptions: same}))
    const ideas = picked.length || addedIds.length ? [] : IDEAS.filter(isThere).map(rowOf)
    return {
        mayAdd: true,
        spring: {...spring, text: springText(spring)},
        ideas,
        pick: pickOf(ideas),
        chosen: picked.length && hasWho ? [all, ...rows] : rows,
        hasWho,
        added: choreList.filter(row => addedIds.includes(row.choreId)).map(({choreId, choreName}) => ({choreId, choreName})),
        // of this choice: pressed again, also after going back to it, the same is not added twice
        pressKey: text(pressKey) || ec.user.randomString(24)
    }
}
// The same by group, for the page in the browser, with its words
function pickOf(ideas) {
    const groups = []
    for (const {groupText, ideaKey, name, whenText, haveText: have} of ideas) {
        if (groupText) groups.push({title: groupText, ideas: []})
        groups[groups.length - 1].ideas.push({key: ideaKey, name, when: whenText, have})
    }
    return {groups, chosenText: L("${count} chosen"), noneText: L("Nothing chosen yet"), goText: L("Go on##Ideas")}
}
const NOTHING = {whenText: null, firstText: null, haveText: null, instructions: null, noteText: null}
const [ALL, SAME] = ["all", "same"]
const springText = ({month, isAsked}) =>
    isAsked && month
        ? L(
              {3: "Spring begins in March where you live.", 9: "Spring begins in September where you live."}[month] ||
                  "There are no seasons where you live."
          )
        : null
// Who may do them: those whom store#Chore takes from this person, a child themself alone, and anyone
function doersOf(householdPartyId) {
    const nameList = Array.from(call(CHORES + "find#ChorePeople").nameList || [])
    return {
        me: nameList.find(row => row.isMe)?.partyId || ANYONE,
        hasWho: households.peopleOf(householdPartyId, true).length > 1,
        whoOptions: [
            ...nameList.map(row => ({key: row.partyId, text: row.isMe ? L("Me") : row.name})),
            {key: ANYONE, text: L("Anyone")}
        ]
    }
}
const ANYONE = "anyone"

// ===== adding =====
// The rows of a form-list that posts all of its rows: name_0, name_1 ...
function rowsOf(...fields) {
    const rows = []
    for (let at = 0; text(ec.context.get(fields[0] + "_" + at)); at++)
        rows.push(Object.fromEntries(fields.map(field => [field, text(ec.context.get(field + "_" + at))])))
    return rows
}
// The keys of what was ticked, for the page that asks who does them: of the page in the browser as one list, and of the others as the rows of theirs
function choose() {
    const ticked = ec.context.get("ideaKeys")
    const keys =
        ticked == null
            ? rowsOf("ideaKey", "isChosen")
                  .filter(row => row.isChosen === "Y")
                  .map(row => row.ideaKey)
            : Array.isArray(ticked)
              ? Array.from(ticked, text)
              : listOf(ticked)
    if (!keys.length) ec.message.addError(L("Choose at least one"))
    return keys.join()
}
// Adds what was chosen, all of it or, where one is refused, nothing. Answers the ids. The key of each is that of the choice with the idea and who does it, without its first
// day, which is another one after midnight
function add({householdPartyId, pressKey}) {
    const rows = rowsOf("ideaKey", "who")
    const forAll = rows.find(row => row.ideaKey === ALL)?.who
    const at = {today: chores.todayIn(householdPartyId), spring: springOf(householdPartyId)}
    const [ids, names] = [[], []]
    for (const {ideaKey, who} of rows.filter(row => row.ideaKey !== ALL)) {
        const idea = IDEAS.find(({key}) => key === ideaKey)
        if (!idea || !isOffered(idea, at.spring)) return ec.message.addError(L("Choose one of those offered"))
        // none: the person themself, as store#Chore has it
        const doer = who && who !== SAME ? who : forAll
        const people =
            doer === ANYONE ? {assignmentEnumId: "ChaAnyone"} : doer ? {assignmentEnumId: "ChaOne", partyIdList: [doer]} : {}
        const {choreId} = call(CHORES + "store#Chore", {
            choreName: L(idea.name),
            instructions: L(idea.instructions),
            helpNote: idea.note ? L(idea.note) : null,
            ...scheduleOf(idea, at),
            ...people,
            operationKey: chores.pressOf({pageOperationKey: pressKey}, {ideaKey, doer: doer || null})
        })
        if (ec.message.hasError()) return null
        ids.push(choreId)
        names.push(L(idea.name))
    }
    if (ids.length) ec.message.addMessage(says("Added: ${names}", {names: names.join(", ")}), "success")
    return ids.join()
}

;({IDEAS, page, choose, add, keepSpring, springOf, scheduleOf, haveText, mayAdd})
