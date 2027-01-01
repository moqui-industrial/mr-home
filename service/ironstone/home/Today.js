// The day of a person of HOME (plan/design-core-apps.md §5; TodayServices.xml): Mantle's get#UserTodayItems with the sources of HOME's own
// apps, as the pages show it, what the person does with an item there, and the counts of HOME's shell. Whose items there are and what may be
// done with each is said by the service that owns them; nothing here decides it. CC0 plus patent grant.
const households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {text, yes, toMillis, dayKey} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const appPaths = ec.resource.script("component://mr-boss/service/ironstone/shared/AppPaths.js")
const Apps = () => ec.resource.script("component://mr-home/service/ironstone/home/Apps.js")
const {call, denied} = lib
const L = words => ec.l10n.localize(words)
const says = (words, values) => ec.resource.expand(words, "", values)
const WORK = "mantle.work.WorkEffortServices."
const TASKS = "mantle.work.TaskServices."
const ENTITY = "mantle.work.effort.WorkEffort"
// The app whose items Mantle's own part of the day are (work/HouseholdToday.js)
const COMMONS = "Commons"
const DAY = 86400000

const me = () => ec.user.userAccount?.partyId || null
const now = () => toMillis(ec.user.nowTimestamp)
// a Date: a pattern of the time alone on a time stamp answers its milliseconds
const shown = (millis, pattern) => ec.l10n.format(new Date(Number(millis)), pattern)
const timeText = millis => shown(millis, L("h:mm a"))
// a day near today by its name, any other by its date
const dayName = millis => shown(millis, Math.abs(now() - millis) < 6 * DAY ? "EEEE" : L("MMM d"))

// ===== the sources =====
// The today-sources of the apps that are on for the person here, as the shell of this page has them: [{service, label, appKey}]. A page's
// screens alone ask, as they know the shell; a source of another suite is not among them.
function sources(appKeys) {
    const on = Array.from(appKeys || [])
    const found = []
    for (const app of Array.from(sri.getShellData()?.apps || [])) {
        if (app.suite !== "home" || !(on.includes(app.name) || Apps().appOf(app.name)?.everyone)) continue
        for (const {service, label} of Array.from(app.providers?.todaySources || []))
            if (service && !found.some(source => source.service === service)) found.push({service, label, appKey: app.name})
    }
    return found
}

// ===== the day =====
function whenOf(item) {
    const [due, start, end] = [item.dueDate, item.startDate, item.endDate].map(toMillis)
    const today = dayKey(now())
    if (["event", "meeting"].includes(item.kind)) {
        if (item.allDay) return L("All day")
        if (start == null) return ""
        if (start <= now()) return end == null ? L("Now") : says("Now, until ${time}", {time: timeText(end)})
        return timeText(start) + (end == null ? "" : " – " + timeText(end))
    }
    if (due != null) {
        const time = shown(due, "HH:mm") === "00:00" ? null : timeText(due)
        if (dayKey(due) !== today) return says("Due ${day}", {day: dayName(due)})
        return time ? says("Due at ${time}", {time}) : L("Due today")
    }
    if (start != null && dayKey(start) < today) return says("Planned for ${day}", {day: dayName(start)})
    return ""
}
const and = names => names.reduce((list, name) => says("${names} and ${name}", {names: list, name}))
// Who else has it; on the household's day everybody who has it, whom the lines are about
function whoOf(item, isHousehold) {
    const others = Array.from(item.assignees || [], row => row.name).filter(Boolean)
    if (isHousehold && Array.from(item.forPartyIds || []).includes(me())) return and([L("You"), ...others])
    if (!others.length) return ""
    return isHousehold ? and(others) : says("with ${names}", {names: and(others)})
}
function lineOf(item, isHousehold) {
    // HOME's own page of it, or none: a day in HOME never leads into the business's apps, for who has both either. An app names the page of what it has
    const ownUrl = item.source || !item.workEffortId ? text(item.url) : null
    const url = ownUrl || (item.workEffortId && appPaths.recordRoute({recordEntityName: ENTITY, id: item.workEffortId})?.url)
    const note = [item.record?.recordName, item.note].map(text).filter(Boolean)
    const instance = toMillis(item.instanceStart)
    return {
        id: [item.itemKey, instance].filter(Boolean).join("@"),
        itemKey: item.itemKey || null,
        appKey: item.appKey || null,
        kind: item.kind,
        title: item.title || "",
        url: url || null,
        whenText: text(item.whenText) || whenOf(item),
        caption: [whoOf(item, isHousehold), ...new Set(note)].filter(Boolean).join(" · "),
        stateText: ["working", "waiting"].includes(item.state) ? item.stateText || "" : "",
        // what is read before one does it, each a line that is shown whole
        detailList: Array.from(item.detailList || [], text).filter(Boolean),
        isLate: !!item.isLate,
        othersSee: !!item.othersSee,
        actions: Array.from(item.actions || []),
        canSnooze: !isHousehold && !!item.workEffortId,
        // of this drawing of the day: a page with no key of its own for each press sends it back (act)
        pressKey: ec.user.randomString(24)
    }
}
const isEvent = item => ["event", "meeting"].includes(item.kind)
// get#TodayView. view "household" has what the household shares and nobody's own; a guest has none, nor does who is in no household.
function todayView({sourceServiceNames, view}) {
    const current = households.mode()
    const hasHousehold = !!current && households.inside(current)
    const isHousehold = hasHousehold && view === "household"
    const out = call(WORK + "get#UserTodayItems", {
        sourceServiceNames: Array.from(sourceServiceNames || []),
        wholeHousehold: isHousehold
    })
    const groups = Array.from(out.groupList || [], ({key, label, items}) => ({
        key,
        label,
        all: Array.from(items).filter(item => !isHousehold || item.inHousehold)
    }))
    const all = groups.flatMap(group => group.all)
    const lines = items => items.map(item => lineOf(item, isHousehold))
    return {
        view: isHousehold ? "household" : "mine",
        hasHousehold,
        isChild: current?.memberKind === "HmkChild",
        dayLabel: shown(now(), L("EEEE, MMMM d")),
        waiting: lines(all.filter(item => item.kind === "waiting")),
        groups: groups
            .map(({key, label, all: items}) => ({
                key,
                label,
                items: lines(items.filter(item => !isEvent(item) && item.kind !== "waiting"))
            }))
            .filter(({items}) => items.length),
        events: lines(all.filter(isEvent)),
        failedList: Array.from(out.failedSources || [], ({label, service}) => label || service)
    }
}

// ===== what is done with an item =====
const workOf = itemKey => (String(itemKey).startsWith(ENTITY + ":") ? String(itemKey).slice(ENTITY.length + 1) : null)
const taking = workEffortId => ({workEffortId, partyId: me(), roleTypeId: "Assignee"})
// Of Mantle's own part, what each action does and what takes it back
const MANTLE_ACTIONS = {
    done: {
        service: TASKS + "set#TaskStatus",
        parameters: workEffortId => ({workEffortId, statusId: "WeComplete"}),
        undo: [TASKS + "undo#TaskStatus", workEffortId => ({workEffortId})]
    },
    start: {
        service: TASKS + "set#TaskStatus",
        parameters: workEffortId => ({workEffortId, statusId: "WeInProgress"}),
        undo: [TASKS + "undo#TaskStatus", workEffortId => ({workEffortId})]
    },
    take: {service: WORK + "add#WorkEffortParty", parameters: taking, undo: [WORK + "remove#WorkEffortParty", taking]},
    snooze: {
        service: WORK + "snooze#UserTodayItem",
        parameters: workEffortId => ({workEffortId}),
        undo: [WORK + "snooze#UserTodayItem", workEffortId => ({workEffortId, unsnooze: true})]
    }
}
const said = {
    done: "Done: ${title}",
    // of anybody's task of the household, as each of its people may say so
    start: "Working on it: ${title}",
    take: "You do ${title}",
    snooze: "${title} is back tomorrow at 9:00"
}
const missing = () => denied("ITEM_UNAVAILABLE", "This is not available any more")
// act#TodayItem: the service of the app whose item it is does it, as the person. Of Mantle's own part those above; of another app the act#TodayItem
// beside its today-source, which the page's shell has for this person.
function act(p) {
    const {itemKey, appKey, actionKey} = p
    const undo = yes(p.undo)
    const title = text(p.title) || ""
    if (appKey === COMMONS || actionKey === "snooze") {
        const workEffortId = workOf(itemKey)
        const action = Object.hasOwn(MANTLE_ACTIONS, actionKey) ? MANTLE_ACTIONS[actionKey] : null
        if (!workEffortId || !action) missing()
        const [service, parameters] = undo ? action.undo : [action.service, action.parameters]
        call(service, parameters(workEffortId))
        return {canUndo: !undo, message: undo ? null : says(said[actionKey], {title})}
    }
    const source = Array.from(p.sourceServiceNames || []).find(row => row.appKey === appKey)
    if (!source) missing()
    const service = source.service.replace(/\.[^.]+$/, ".act#TodayItem")
    const given = {
        itemKey,
        actionKey,
        text: p.text,
        personPartyId: text(p.personPartyId),
        undo,
        expectedRevision: text(p.expectedRevision) || null
    }
    const press = {operationKey: pressOf(p, given), pressedDate: text(p.pressedDate)}
    const {message, subject, canUndo, revision} = call(service, {...given, ...press, householdPartyId: access.household()}) || {}
    return {canUndo: !undo && !!canUndo, message: message || null, subject: subject || null, revision: revision ?? null}
}
// The key of a press, by which the owning service does it once: the page's own for it (clientRef), or that of the drawing it was pressed in, with what was pressed
function pressOf({clientRef, pressKey}, given) {
    if (text(clientRef)) return text(clientRef)
    return text(pressKey) ? ec.resource.digestText(text(pressKey) + JSON.stringify(given), "sha256").slice(0, 40) : null
}
// add#TodayTask: a line for today that only the person sees. It is planned for today and due on no day, so tomorrow it is from earlier and not late.
// It is given to them, as a private task made elsewhere is: their phone lists what they are on
function addTask({title}) {
    const words = text(title)
    if (!words) denied("TITLE_REQUIRED", "Write what you want to do")
    const {workEffortId} = call(TASKS + "create#SimpleTask", {
        workEffortName: words,
        ownerPartyId: me(),
        assignToPartyId: me(),
        estimatedStartDate: dayKey(now())
    })
    return {itemKey: ENTITY + ":" + workEffortId, workEffortId}
}

// ===== what one makes from the + menu =====
const HOUSEHOLD = "household"
// The household whose people see what is made, where the person chose them; null for their own
function audienceOf(audience) {
    if (audience !== HOUSEHOLD) return null
    const current = households.mode()
    if (!current || !households.inside(current)) denied("HOUSEHOLD_REQUIRED", "Open a household first")
    return current.householdPartyId
}
function createTask({title, description, dueDate, audience, assignToPartyId, recordEntity, recordId}) {
    const home = audienceOf(audience)
    return call("ironstone.commons.QuickCreateServices.create#Task", {
        workEffortName: title,
        description: text(description),
        estimatedCompletionDate: text(dueDate),
        audience: home ? HOUSEHOLD : null,
        assignToPartyId: home ? text(assignToPartyId) : null,
        recordEntity: text(recordEntity),
        recordId: text(recordId)
    })
}
// The calendars one may put an event in: the household's, whose people all have it, then one's own
function calendarChoices() {
    const {calendarList, defaultCalendarId} = call("mantle.work.CalendarServices.get#UserCalendars", {})
    const home = access.household()
    const shared = home ? lib.one("mantle.party.HouseholdProfile", {organizationPartyId: home})?.calendarId : null
    const householdName = home ? lib.partyName(home) : null
    const rank = ({calendarId}) => (calendarId === shared ? 0 : calendarId === defaultCalendarId ? 1 : 2)
    return Array.from(calendarList)
        .filter(
            row =>
                ["CalpEdit", "CalpManage"].includes(row.permissionEnumId) &&
                row.calendarKindEnumId !== "CalkSubscription" &&
                !row.isElsewhere
        )
        .sort((a, b) => rank(a) - rank(b))
        .map(row => ({
            key: row.calendarId,
            isHousehold: row.calendarId === shared,
            text: says(seenBy(row, shared), {calendarName: row.calendarName, householdName})
        }))
}
// Who sees what is put in a calendar. One's own that is published by a link is read by whoever has it, and is shared as one with people is.
function seenBy({calendarId, isOwner, shareCount, hasPublishLink}, shared) {
    if (calendarId === shared) return "${calendarName}: everyone in ${householdName} sees it"
    return isOwner && !shareCount && !hasPublishLink ? "${calendarName}: only you see it" : "${calendarName}: others see it too"
}
// An event of the household's calendar is on everybody's day, so nobody is on it by making it
function createEvent(p) {
    const choice = calendarChoices().find(row => row.key === p.calendarId)
    if (!choice) denied("CALENDAR_UNAVAILABLE", "Choose a calendar")
    return call("ironstone.commons.QuickCreateServices.create#Event", {
        workEffortName: p.title,
        estimatedStartDate: p.startDate,
        estimatedCompletionDate: p.endDate || null,
        allDay: p.allDay === "Y" ? "Y" : null,
        calendarId: p.calendarId,
        attendeePartyIds: choice.isHousehold ? p.attendeePartyIds || null : null,
        includeMe: !choice.isHousehold,
        recordEntity: text(p.recordEntity),
        recordId: text(p.recordId)
    })
}
// The drives and their first folders to put a file in, by who sees them: the household's, then one's own, which may have members, and a folder
// of it may be shared or have a link
function driveChoices() {
    const {driveList, personalDriveId} = call("org.moqui.resource.FileServices.get#UserDrives", {})
    const home = access.household()
    const shared = home ? lib.one("mantle.party.HouseholdProfile", {organizationPartyId: home})?.driveId : null
    // not the drive of who is from outside now, which takes nothing new
    const drives = Array.from(driveList).filter(({driveId, canWrite}) => canWrite && [shared, personalDriveId].includes(driveId))
    return drives
        .sort((a, b) => Number(b.driveId === shared) - Number(a.driveId === shared))
        .flatMap(({driveId, memberCount}) => {
            const isShared = driveId === shared
            const name = isShared ? lib.partyName(home) : L("Your files")
            const folders = Array.from(
                call("ironstone.commons.DriveServices.list#FolderView", {driveId, limit: 50}).fileList || []
            ).filter(row => row.isDirectory)
            const seen = isShared ? says("everyone in ${householdName} sees it", {householdName: name}) : null
            const seenIn = isOpen => seen || L(isOpen ? "others see it too" : "only you see it")
            return [
                {key: driveId + "|", text: name + ": " + seenIn(memberCount > 0)},
                ...folders.map(row => ({
                    key: driveId + "|" + row.path,
                    text: name + " / " + (row.name || row.filename) + ": " + seenIn(memberCount > 0 || row.shared)
                }))
            ]
        })
}
function uploadFile({place, contentFile}) {
    const [driveId, path] = String(place || "").split(/\|(.*)/s)
    if (!contentFile) denied("FILE_REQUIRED", "Choose a file")
    if (!driveId) denied("PLACE_REQUIRED", "Choose where it goes")
    // a name that is there already keeps its file: this form does not ask whether it is a newer one, as Files does
    const {message} = call("ironstone.commons.DriveServices.upload#Files", {
        driveId,
        path: path || null,
        contentFile,
        conflictPolicy: "keepBoth"
    })
    return {message, url: appPaths.path("files", {drive: driveId, path: path || null})}
}
// The people of the household in use who may be given something of it: [{partyId, name}], oneself first. None for a guest.
function peopleChoices() {
    const current = households.mode()
    if (!current || !households.inside(current)) return []
    return ec.resource.script("component://mr-mantle/service/mantle/work/HouseholdTasks.js").choices()
}

// ===== the counts of HOME's shell =====
const NOT_KNOWN = {today: null, overdue: null}
// what a push cannot tell and the page asks for (docs/ui/Qvt-Client.md of mr-moqui, "Suites")
const OF_THE_PAGE = {byPage: Object.keys(NOT_KNOWN)}
// Counted under Today's own root, as its page is: by the person's grant of it and its filters. A count is asked under no app.
function countDay() {
    ec.artifactExecution.push("component://mr-home/screen/Today.xml", "AT_XML_SCREEN", "AUTHZA_ALL", true)
    try {
        return dayCount()
    } finally {
        ec.artifactExecution.pop()
    }
}
function dayCount() {
    const {overdue, dueToday, failedSources} = call(WORK + "get#UserTodayItems", {countOnly: true})
    if (failedSources?.length) throw new Error(Array.from(failedSources, failure => failure.message).join("; "))
    // a child is given no number of what is late, as their page only says when it was due
    const isChild = households.mode()?.memberKind === "HmkChild"
    const apps = appCounts()
    const sum = (start, field) => apps.reduce((total, count) => total + (Number(count[field]) || 0), start)
    return {
        today: sum(overdue.length + dueToday.length, "today"),
        overdue: isChild ? 0 : sum(Array.from(overdue).filter(item => item.isLate).length, "late")
    }
}
// What each app counts of its own (Apps.js count), of those that are on for the person in the household in use: by their row and not by the shell, which a push
// has not. One that fails is logged by its name and left out
function appCounts(apps = Apps().APPS) {
    const {householdPartyId} = households.mode() || {}
    const naming = householdPartyId ? apps.filter(app => app.count) : []
    if (!naming.length) return []
    const member = households.membershipOf(householdPartyId, me())
    const {appsOf} = ec.resource.script("component://mr-home/service/ironstone/home/HouseholdContext.js")
    const on = member ? appsOf(member) : []
    return naming.filter(app => app.everyone || on.includes(app.key)).flatMap(countOf)
}
function countOf({key, count}) {
    ec.message.pushErrors()
    try {
        const out = ec.service
            .sync()
            .name(count)
            .parameters({householdPartyId: access.household()})
            .requireNewTransaction(true)
            .call()
        if (ec.message.hasError()) throw new Error(ec.message.getErrorsString())
        return out ? [out] : []
    } catch (error) {
        ec.logger.error(`The day of user ${ec.user.userId} is counted without ${key}: ${error?.message ?? error}`)
        return []
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
}
// The household the page that asks was opened for, which its requests name in the header of the framework's page parameters
function pageHousehold() {
    const header = ec.web?.request?.getHeader("X-Moqui-Page-Parameters")
    const pair = String(header || "")
        .split("&")
        .map(part => part.split("="))
        .find(([name]) => name === "householdPartyId")
    return pair ? text(decodeURIComponent((pair[1] || "").replace(/\+/g, " "))) : null
}
// What is on the person's day in the household of the page. A push is of no page: of who is in several households it says that the page has to ask.
function dayCounts(userId) {
    const isPage = userId === ec.user.userId && !!ec.web
    if (isPage) {
        const {placeFor} = ec.resource.script("component://mr-home/service/ironstone/home/HouseholdContext.js")
        const found = households.membershipsOf(me())
        const place = placeFor(access.household() || pageHousehold(), found)
        return found.length && !place ? NOT_KNOWN : access.inHousehold(place?.organizationPartyId || null, countDay) || NOT_KNOWN
    }
    return lib.inLogin(
        userId,
        () => {
            const found = households.membershipsOf(me())
            return found.length > 1
                ? OF_THE_PAGE
                : access.inHousehold(found[0]?.organizationPartyId || null, countDay) || NOT_KNOWN
        },
        () => NOT_KNOWN
    )
}
function shellCounts({userId}) {
    const id = text(userId) || ec.user.userId
    if (id !== ec.user.userId && !ec.artifactExecution.authzDisabled()) denied("COUNTS_UNAVAILABLE", "These counts are not yours")
    const service = ec.service.sync().name("mantle.party.PartyServices.get#ShellCounts")
    const {counts} = service.parameters({userId: id, withToday: false}).disableAuthz().call()
    return {...counts, ...dayOrNothing(id)}
}
function dayOrNothing(userId) {
    try {
        return dayCounts(userId)
    } catch (error) {
        ec.logger.error(`The day of user ${userId} is not counted: ${error?.message ?? error}`)
        return NOT_KNOWN
    }
}

;({
    sources,
    todayView,
    act,
    addTask,
    createTask,
    calendarChoices,
    createEvent,
    driveChoices,
    uploadFile,
    peopleChoices,
    shellCounts,
    appCounts,
    HOUSEHOLD
})
