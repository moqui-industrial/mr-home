// The papers of a vehicle as its page has them (plan/design-home-auto.md §7.1, §7.4): the registration, an inspection, an insurance and others, what one does with each, and those that end
// soon, for Today, the start page and the list of vehicles. Who sees them and who is to hear of one is said by Mantle's find#AssetPapers, at every call again. CC0 plus patent grant.
const {text, textOrNull} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const pages = ec.resource.script("component://mr-home/service/ironstone/home/PlacePages.js")
const things = ec.resource.script("component://mr-home/service/ironstone/home/BelongingPages.js")
const {says, call, list, part, ofPage, capabilities, todayHere} = pages
const {L, lib, revisionFor, NEW, CHANGE, RENEWAL, idsFor} = ec.resource.script(
    "component://mr-home/service/ironstone/home/VehicleWords.js"
)
const settings = ec.resource.script("component://mr-home/service/ironstone/home/HomeAutoSettings.js")
const Chores = () => ec.resource.script("component://mr-home/service/ironstone/home/Chores.js")
const BELONGINGS = "mantle.product.BelongingServices."
// as far as Mantle looks ahead, for the next date of a vehicle
const FAR = 400
const tell = (said, type = "success") => ec.message.addMessage(said, type)
const seesThings = () => capabilities().includes("MAINTENANCE_RESOURCE_VIEW")

const nameOf = row => row.description || row.kindText || ""
const day = (value, today) => Chores().dateText(value, today)
function whenText({thruDay, daysLeft, isOver}, today) {
    if (!thruDay) return L("It has no last day")
    if (isOver) return says("It ended on ${day}##Paper", {day: day(thruDay, today)})
    if (daysLeft === 0) return L("It ends today")
    if (daysLeft === 1) return L("It ends tomorrow")
    return daysLeft < 100
        ? says("It ends on ${day}, in ${count} days", {day: day(thruDay, today), count: daysLeft})
        : says("It ends on ${day}", {day: day(thruDay, today)})
}
// Of one that somebody renewed or ended already it is no news that it ends
const stateOf = row =>
    row.isRenewed
        ? ["Renewed##Paper", "grey-7"]
        : row.isEnded
          ? ["Ended##Paper", "grey-7"]
          : row.isOver
            ? ["Over##Paper", "negative"]
            : null
// A paper (a row of find#AssetPapers) with its words
function rowOf(row, today, mayEdit) {
    const state = stateOf(row)
    return {
        ...{assetId: row.assetId, assetName: row.assetName, paperId: row.assetRegSeqId, revision: row.revision},
        ...{thruDay: row.thruDay, isOver: row.isOver, hearerPartyIds: list(row.hearerPartyIds), daysLeft: row.daysLeft},
        whatText: nameOf(row),
        kindText: row.description ? row.kindText : null,
        numberText: row.registrationNumber || "",
        withText: row.providerName || "",
        fromText: row.fromDay ? day(row.fromDay, today) : "",
        whenText:
            row.isRenewed || row.isEnded
                ? row.thruDay
                    ? says("Until ${day}", {day: day(row.thruDay, today)})
                    : ""
                : whenText(row, today),
        ...{stateText: state ? L(state[0]) : null, stateColor: state?.[1] || "grey-7"},
        fileList: list(row.fileList).map(({recordContentId, fileName}) => ({
            fileName,
            contentKey: JSON.stringify({recordContentId})
        })),
        mayEdit,
        mayRenew: mayEdit && !row.isRenewed,
        mayEnd: mayEdit && !row.isRenewed && !row.isEnded,
        // the one that another goes on from stays
        mayRemove: mayEdit && !row.isRenewed
    }
}
const found = parameters => part(BELONGINGS + "find#AssetPapers", ofPage(parameters))
// Those within so many days of their last, the first to end first
function within(days, more = {}) {
    if (!seesThings()) return {paperList: []}
    const {out, failure} = found({endsWithinDays: days, ...more})
    const today = todayHere()
    return {failure, paperList: list(out?.paperList).map(row => rowOf(row, today, out.mayEdit === true))}
}
const soonHere = more => within(settings.of(ec.context.get("householdPartyId")).paperDays, more)
// Of one thing (assetId), or those that the user is to hear of (isForMe)
const soon = more => soonHere(more).paperList
// The part of the start page and of the list of vehicles
const ending = () => soonHere()
const ahead = () => within(FAR).paperList

// ===== Today =====
// Those of household here that the user hears of (isForMe): who drives the vehicle, else each who may change it. One that several hear of is for anyone of them, and leaves the day of all once it
// is renewed. The day has no page and so no rights of one: who sees no belongings is asked here
function todayOf(here) {
    const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
    if (!access.hasIn("MAINTENANCE_RESOURCE_VIEW", here)) return []
    const parameters = {organizationPartyId: here, endsWithinDays: settings.of(here).paperDays, isForMe: "Y"}
    const out = lib.call(BELONGINGS + "find#AssetPapers", parameters)
    const today = belongings().today(here)
    return list(out?.paperList).map(row => itemOf(rowOf(row, today, out.mayEdit === true)))
}
const belongings = () => ec.resource.script("component://mr-mantle/service/mantle/product/BelongingAccess.js")
const routes = () => ec.resource.script("component://mr-mantle/service/mantle/record/RecordRoutes.js")
function itemOf(row) {
    const {assetId, paperId, revision, isOver, daysLeft, hearerPartyIds} = row
    const pageUrl = routes().page("page.vehiclePapers", {assetId})?.url || null
    const url = pageUrl && `${pageUrl}${pageUrl.includes("?") ? "&" : "?"}paperId=${encodeURIComponent(paperId)}`
    const ofThem = isOver ? "earlier" : daysLeft === 0 ? "today" : "open"
    return {
        itemKey: `mantle.product.maintenance.AssetRegistration:${assetId}|${paperId}`,
        workEffortId: null,
        kind: "paper",
        title: says("${paper} of ${vehicle}", {paper: row.whatText, vehicle: row.assetName}),
        url,
        whenText: row.whenText,
        group: hearerPartyIds.length > 1 ? "anyone" : ofThem,
        isLate: isOver,
        forPartyIds: hearerPartyIds,
        othersSee: true,
        inHousehold: true,
        actions:
            url && row.mayRenew
                ? [
                      {
                          key: "renew",
                          label: L("Renew##Paper"),
                          isButton: true,
                          url: `${url}&asOf=${encodeURIComponent(revision)}&_openDialog=RenewAskedDialog`
                      }
                  ]
                : []
    }
}

// ===== the papers of one vehicle =====
// asked: the paper of an address that opens a dialog about it, as Today has it, with the revision that it read (asOf). What somebody did about it since is said, and then no dialog is there
function papersOf(page, {paperId, asOf} = {}) {
    const {out, failure} = found({assetId: page.thing.assetId})
    const today = todayHere()
    const mayEdit = page.mayEdit && out?.mayEdit === true
    const rows = list(out?.paperList)
    const asked = text(paperId) ? rows.find(row => row.assetRegSeqId === text(paperId)) : null
    return {
        failure,
        mayEdit,
        paperList: rows.map(row => rowOf(row, today, mayEdit)),
        // the one of the address, whose dialog says it where the address was read before the last change
        asked: asked && text(asOf) && mayEdit && !turnedOf(asked) ? {...rowOf(asked, today, mayEdit), readAt: text(asOf)} : null,
        turnedText: !text(paperId) || failure ? null : turnedOf(asked)
    }
}
const turnedOf = row =>
    !row
        ? L("That paper is not there any more")
        : row.isRenewed
          ? says("Somebody has renewed it already: ${paper}", {paper: nameOf(row)})
          : row.isEnded
            ? says("Somebody has ended it already: ${paper}", {paper: nameOf(row)})
            : null
const one = (assetId, paperId) => list(found({assetId}).out?.paperList).find(row => row.assetRegSeqId === text(paperId)) || null
// PaperForm: a new one, one that goes on from another (renewsId), or a change of one (paperId)
// A row of a list has its paperId in every address of it, so that of the one to be renewed counts first
function paperForm({assetId, paperId: itsId, renewsId, asOf}) {
    const paperId = text(renewsId) ? "" : text(itsId)
    const page = things.thingOf(assetId)
    if (!page.mayEdit) return {failure: page.failure || L("You may not change the household's belongings")}
    const today = page.today
    const was = text(paperId || renewsId) ? one(assetId, paperId || renewsId) : null
    if (text(paperId || renewsId) && !was) return {failure: L("That paper is not there any more")}
    const isRenewal = !text(paperId) && !!was
    if (isRenewal && was.isRenewed) return {failure: turnedOf(was)}
    const isPart = !!was && (isRenewal || was.isRenewed || !!was.renewsAssetRegSeqId)
    return {
        isNew: !was,
        isRenewal,
        oldText: isRenewal ? [nameOf(was), whenText(was, today)].join(": ") : null,
        changedText:
            was && text(asOf) && text(asOf) !== was.revision
                ? L("Somebody has changed it since you read it. This is how it is now.")
                : null,
        // one that renews another is of its kind
        kindOptions: kindOptions().filter(({key}) => !isPart || key === was.registrationTypeEnumId),
        contactOptions: was?.providerPartyId ? [{key: was.providerPartyId, text: was.providerName}] : [],
        providerName: was?.providerName || "",
        // a new file is added to those it has
        fileOptions: paperId && was ? list(was.fileList).map(file => ({key: file.recordContentId, text: file.fileName})) : [],
        values: {
            ...{assetId, paperId: text(paperId), renewsId: isRenewal ? was.assetRegSeqId : ""},
            formFor: isRenewal ? RENEWAL : was ? CHANGE : NEW,
            expectedRevision: text(paperId) ? was.revision : "",
            pageOperationKey: ec.user.randomString(24),
            registrationTypeEnumId: was?.registrationTypeEnumId || "",
            description: was?.description || "",
            registrationNumber: was?.registrationNumber || "",
            providerPartyId: was?.providerPartyId || "",
            fromDay: isRenewal ? (was.thruDay ? lib.addDays(was.thruDay, 1) : today) : was?.fromDay || "",
            // the new paper says when it ends, and nothing here guesses it
            thruDay: isRenewal ? "" : was?.thruDay || ""
        }
    }
}
const kindOptions = () =>
    list(
        lib
            .find("moqui.basic.Enumeration", {enumTypeId: "AssetRegistrationType"})
            .orderBy("sequenceNum,description")
            .useCache(true)
            .list()
    ).map(({enumId, description}) => ({key: enumId, text: L(description)}))
// The contacts that the household shares, for who writes papers down
function contactChoices({term}) {
    if (!seesThings() || !capabilities().includes("MAINTENANCE_RESOURCE_EDIT")) return []
    const here = ec.context.get("householdPartyId")
    return ec.resource
        .script("component://mr-home/service/ironstone/home/HomeAuto.js")
        .sharedContacts(here, {term, limit: 30})
        .map(({partyId, name}) => ({value: partyId, label: name}))
}

// ===== what a button does =====
const sayIt = row =>
    [nameOf(row), row.registrationNumber, row.thruDay ? whenText(row, todayHere()) : null].filter(Boolean).join(", ")
// The revision for a change of a paper, or null where it was refused
function changing({assetId, paperId, expectedRevision}) {
    const now = one(assetId, paperId)
    if (now) return revisionFor("paper." + assetId + "." + text(paperId), expectedRevision, now.revision, sayIt(now))
    ec.message.addError(L("Somebody has taken that away meanwhile"))
    return null
}
const FIELDS = ["registrationTypeEnumId", "description", "registrationNumber", "providerPartyId", "fromDay", "thruDay"]
function savePaper({
    assetId,
    paperId: itsId,
    renewsId: oldId,
    formFor,
    expectedRevision,
    pageOperationKey,
    paperFile,
    removeContentId,
    ...sent
}) {
    const ids = idsFor(formFor, {[CHANGE]: itsId, [RENEWAL]: oldId})
    if (!ids) return
    const renewsId = ids[RENEWAL]
    const paperId = renewsId ? "" : ids[CHANGE]
    const fields = Object.fromEntries(FIELDS.map(name => [name, text(sent[name])]))
    // with none nobody would be told before the new one ends, and it was left open
    if (text(renewsId) && !fields.thruDay) return ec.message.addError(L("Say the last day of the new one"))
    const which = text(paperId)
        ? {assetRegSeqId: text(paperId), removeContentId: textOrNull(removeContentId)}
        : {operationKey: text(pageOperationKey), renewsAssetRegSeqId: textOrNull(renewsId)}
    if (text(paperId)) {
        which.expectedRevision = changing({assetId, paperId, expectedRevision})
        if (!which.expectedRevision) return
    }
    call(BELONGINGS + "store#AssetPaper", ofPage({assetId, ...which, ...fields, paperFile: paperFile || null}))
    if (!ec.message.hasError())
        tell(L(text(paperId) ? "Saved" : text(renewsId) ? "It is renewed. The old one stays below." : "It is written down"))
}
function endPaper({assetId, paperId, expectedRevision, endedDay}) {
    call(
        BELONGINGS + "end#AssetPaper",
        ofPage({assetId, assetRegSeqId: paperId, expectedRevision, endedDay: textOrNull(endedDay)})
    )
    if (!ec.message.hasError()) tell(L("It is ended. It stays in the list, and nobody is told of it any more."))
}
function removePaper({assetId, paperId, expectedRevision}) {
    call(BELONGINGS + "delete#AssetPaper", ofPage({assetId, assetRegSeqId: paperId, expectedRevision}))
    if (!ec.message.hasError()) tell(L("It is taken away, with its files"))
}

;({todayOf, soon, ending, ahead, papersOf, paperForm, contactChoices, savePaper, endPaper, removePaper, nameOf})
