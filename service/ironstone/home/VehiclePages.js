// The pages of the household's vehicles as they read (plan/design-home-auto.md §7.4): the cards, one vehicle with its tabs, and what its meter reads. A vehicle is a belonging, so what its
// page shares with any other thing is of BelongingPages.js; its fuel is VehicleFuel.js and its papers VehiclePapers.js. Who sees and who changes what is said by Mantle's
// mantle.product.BelongingServices at every call again. CC0 plus patent grant.
const {text, textOrNull, unique} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const pages = ec.resource.script("component://mr-home/service/ironstone/home/PlacePages.js")
const things = ec.resource.script("component://mr-home/service/ironstone/home/BelongingPages.js")
const words = ec.resource.script("component://mr-home/service/ironstone/home/VehicleWords.js")
const {says, call, list, part, ofPage, capabilities, hasApp, todayHere, dayText} = pages
const {L, lib, numberText, amountText, revisionFor, NEW, CHANGE, idsFor} = words
const {typed, plain} = ec.resource.script("component://mr-home/service/ironstone/home/TypedNumbers.js")
const Chores = () => ec.resource.script("component://mr-home/service/ironstone/home/Chores.js")
const papers = () => ec.resource.script("component://mr-home/service/ironstone/home/VehiclePapers.js")
const BELONGINGS = "mantle.product.BelongingServices."
const ENTRY = "mantle.product.maintenance.AssetEnergyEntry"
const tell = (said, type = "success") => ec.message.addMessage(said, type)
const seesThings = () => capabilities().includes("MAINTENANCE_RESOURCE_VIEW")

// ===== the cards =====
// What the household has of them, and for the menu whether there is one
const vehicles = more => part(BELONGINGS + "find#Belongings", ofPage({isVehicle: "Y", ...more}))
const hasAny = () => seesThings() && (vehicles({pageSize: 1}).out?.belongingListCount || 0) > 0
const mayAdd = () => seesThings() && capabilities().includes("MAINTENANCE_RESOURCE_EDIT")
const meterText = ({lastValue, lastDay, meterUomId}, today) =>
    lastValue == null ? null : [amountText(lastValue, meterUomId), dayText(lastDay, today)].filter(Boolean).join(" · ")
function find({pageIndex}) {
    const {out, failure} = vehicles({pageIndex, pageSize: 24})
    const today = todayHere()
    const next = nextDates(today)
    return {
        failure,
        ...Object.fromEntries(
            Object.entries(out || {})
                .filter(([name]) => name.startsWith("belongingListPage") || name === "belongingListCount")
                .map(([name, value]) => [name.replace("belongingList", "vehicleList"), value])
        ),
        mayEdit: out?.mayEdit === true,
        vehicleList: list(out?.belongingList).map(row => ({
            ...{assetId: row.assetId, assetName: row.assetName, photoContentId: row.photoContentId},
            photoText: says("Photo of ${name}", {name: row.assetName}),
            kindText: [pages.kindText(row), row.licensePlate].filter(Boolean).join(" · "),
            hasMeter: list(row.meterList).length > 0,
            meterText: meterText(list(row.meterList)[0] || {}, today),
            ...(next.get(row.assetId) || {overText: null, nextText: null, datesText: ""})
        }))
    }
}
// The dates of each, a Map of assetId to {overText, nextText, datesText}: when a paper ends or a chore is due. What comes first is nextText, and what is over already stands beside it
// (overText, a paper before a chore) and hides it from nobody
function nextDates(today) {
    const dates = papers()
        .ahead()
        .map(row => ({assetId: row.assetId, day: row.thruDay, isOver: row.isOver, words: row.whatText + ": " + row.whenText}))
        .sort((a, b) => a.day.localeCompare(b.day))
        .concat(
            choresDue()
                .map(({assetId, choreName, next}) => ({
                    ...{assetId, day: next.dueDate, isOver: !!next.isLate},
                    words: choreName + ": " + Chores().dueText(next, today)
                }))
                .sort((a, b) => a.day.localeCompare(b.day))
        )
    const byThing = new Map()
    for (const row of dates) byThing.set(row.assetId, (byThing.get(row.assetId) || []).concat(row))
    return new Map(
        Array.from(byThing, ([assetId, rows]) => {
            const overText = rows.find(row => row.isOver)?.words || null
            const coming = rows.filter(row => !row.isOver).sort((a, b) => a.day.localeCompare(b.day))
            const nextText = coming[0]?.words || null
            return [assetId, {overText, nextText, datesText: [overText, nextText].filter(Boolean).join(" · ")}]
        })
    )
}
// The chores of things with a day, for who has Chores and sees them all
function choresDue(assetId = null) {
    if (!hasApp("Chores") || !capabilities().includes("CHORE_VIEW")) return []
    const {out} = part("mantle.work.ChoreServices.find#Chores", ofPage({assetId, pageNoLimit: "true"}))
    return list(out?.choreList).filter(row => row.assetId && row.statusId !== "ChoreEnded" && row.next?.dueDate)
}

// ===== one vehicle =====
// What a page of a thing has (BelongingPages.js thingOf), and of a vehicle its meters and which tabs it has
function vehicleOf(assetId) {
    const page = things.thingOf(assetId)
    const {thing} = page
    if (!thing?.isVehicle) return page
    const meters = list(thing.meterList)
    return {
        ...page,
        isVehicle: true,
        kindText: [page.kindText, thing.licensePlate].filter(Boolean).join(" · "),
        meters: meters.map(meter => ({
            productMeterTypeId: meter.productMeterTypeId,
            nameText: meter.meterText,
            valueText: meterText(meter, page.today) || L("Not read yet")
        })),
        mayRead: page.mayEdit && meters.length > 0,
        // one without a meter has neither
        ...tabsOfFuel(assetId, meters.length > 0)
    }
}
// Which of the two the tab is called: one that was only ever charged is charged
function tabsOfFuel(assetId, hasMeter) {
    if (!hasMeter) return {showsFuel: false, showsCharging: false}
    const kinds = unique(
        list(lib.find(ENTRY, {assetId}).selectField("energyTypeEnumId").distinct(true).useCache(false).list()).map(
            row => row.energyTypeEnumId
        )
    )
    const isCharged = kinds.length > 0 && kinds.every(kind => kind === "AenElectric")
    return {showsFuel: !isCharged, showsCharging: isCharged}
}
// Now: what is due, the first to come first
function nowOf({thing, today}) {
    const {assetId} = thing
    const due = papers()
        .soon({assetId})
        .map(row => ({...row, kind: "paper", day: row.thruDay, isLate: row.isOver, choreId: null}))
        .concat(
            choresDue(assetId).map(row => ({
                ...{kind: "chore", choreId: row.choreId, whatText: row.choreName, day: row.next.dueDate},
                ...{whenText: Chores().dueText(row.next, today), isLate: !!row.next.isLate, paperId: null, mayRenew: false}
            }))
        )
    return {
        dueList: due.sort((a, b) => a.day.localeCompare(b.day)),
        open: repairs().openOf({assetId, facilityId: null})
    }
}
const repairs = () => ec.resource.script("component://mr-home/service/ironstone/home/RepairPages.js")
// Service: what was done about it, the latest first
const doneOf = assetId => repairs().find({assetId, show: "done", pageSize: 20})
// Value: what it cost, for who may see that
function valueOf({thing, today}) {
    const {acquireCost, acquireCostUomId, acquiredDay, acquiredFromName} = thing
    return [
        ["What it cost", acquireCost == null ? L("Nobody has said") : ec.l10n.formatCurrency(acquireCost, acquireCostUomId)],
        ["Bought on", acquiredDay ? Chores().dateText(acquiredDay, today) : null],
        ["Bought from", acquiredFromName]
    ]
        .filter(([, value]) => text(value))
        .map(([name, value]) => ({nameText: L(name), valueText: value}))
}

// The page of a thing that is the other kind: a vehicle has its own, and its address as a belonging leads there, as that of one that is a vehicle no more leads back. For a page alone: what
// a button sends stays where it was sent
const LEADS = {
    BelongingDetail: {to: "Vehicles/VehicleDetail", tabs: {Repairs: "Service", About: "Now"}, first: "Now"},
    VehicleDetail: {
        to: "Belongings/BelongingDetail",
        tabs: {Service: "Repairs", Now: "About", Fuel: "About", Charging: "About", Value: "About"},
        first: "About"
    }
}
const SAME = ["Chores", "About", "Files", "Messages", "History", "Papers"]
function leadOn(thing, name) {
    if (!thing || !!thing.isVehicle !== (name === "BelongingDetail")) return
    const {fullPathNameList, preTransitionPathNameList} = sri.getScreenUrlInfo()
    const path = list(preTransitionPathNameList)
    const at = path.indexOf(name)
    if (at < 0 || list(fullPathNameList).length > path.length) return
    const {to, tabs, first} = LEADS[name]
    // the shell asks for this level without its tab, and says what the page is
    const page = String(ec.web?.request?.getHeader("X-Moqui-Page-Path") || "").split("/")
    const tab = path[at + 1] || (page.includes(name) && page[page.indexOf(name) + 1]) || first
    const url = sri
        .buildUrl("//HomeAndAuto/" + to + "/" + (Object.hasOwn(tabs, tab) ? tabs[tab] : SAME.includes(tab) ? tab : first))
        .addParameters({householdPartyId: ec.context.get("householdPartyId"), assetId: thing.assetId})
        .getUrlWithParams()
    // a terminal follows a redirect with its status alone, and the shell the answer that stopping the page sends
    if (sri.getRenderMode() === "tui") ec.web.response.sendRedirect(url)
    sri.sendRedirectAndStopRender(url)
}

// ===== what the meter reads =====
const nameOfMeter = meter => meter.meterText || L("Meter")
const lastText = (meter, today) => {
    const said = meterText(meter, today)
    return said ? says("The last time: ${reading}", {reading: said}) : L("It was not read yet")
}
// What a form asks beside a number, for a reading alone and with fuel. was: what it has already, {meterValue, readingDay, assetMeterId}
function readingFields({meterList}, today, was = null) {
    const meters = list(meterList)
    return {
        hasMeter: meters.length > 0,
        // beside one that is put right the last is no help
        lastText: meters[0] && !was ? lastText(meters[0], today) : null,
        newOptions: [
            {key: "N", text: L("It goes on counting")},
            {key: "Y", text: L("It is new, or was set back")}
        ],
        sideOptions: [
            {key: "Y", text: L("Before that")},
            {key: "N", text: L("After that")}
        ],
        values: {
            meterValue: was?.meterValue == null ? "" : numberText(was.meterValue, "0.###"),
            readingDay: was?.readingDay || today,
            readingId: was?.assetMeterId || "",
            formFor: was ? CHANGE : NEW,
            ...{asks: "none", isNewMeter: "N", reason: "", isBeforeReset: ""}
        }
    }
}
// AddReading, or a reading to be put right (readingId)
function readingForm({assetId, readingId}) {
    const page = things.thingOf(assetId)
    if (!page.mayEdit) return {failure: page.failure || L("You may not change the household's belongings")}
    const {thing, today} = page
    const meters = list(thing.meterList)
    if (!meters.length) return {failure: L("It has no meter to read. Say first what it counts in")}
    const was = text(readingId) ? readingOf(assetId, readingId) : null
    if (text(readingId) && !was) return {failure: L("That is not available")}
    const fields = readingFields(thing, today, was)
    return {
        ...fields,
        name: thing.assetName,
        meterOptions: meters.map(meter => ({
            key: meter.productMeterTypeId,
            text: [nameOfMeter(meter), lastText(meter, today)].join(": ")
        })),
        hasMeters: !was && meters.length > 1,
        // with several of them each says it for itself
        lastText: meters.length > 1 ? null : fields.lastText,
        values: {
            ...fields.values,
            ...{assetId, productMeterTypeId: was?.productMeterTypeId || meters[0].productMeterTypeId},
            expectedRevision: was?.revision || ""
        }
    }
}
const readingsOf = (assetId, more) => part(BELONGINGS + "find#AssetReadings", ofPage({assetId, ...more}))
const readingOf = (assetId, readingId) =>
    list(readingsOf(assetId, {pageNoLimit: "true"}).out?.readingList).find(row => row.assetMeterId === text(readingId)) || null
// What the form asks as somebody types: none, reason or isBeforeReset
function asks({assetId, readingId, productMeterTypeId, meterValue, readingDay, isNewMeter, isWithFuel}) {
    const value = plain(meterValue)
    if (text(isNewMeter) === "Y") return "reason"
    if (!value) return "none"
    return checked({assetId, readingId, productMeterTypeId, meterValue: value, readingDay, isWithFuel}).asks || "none"
}
function checked({assetId, readingId, productMeterTypeId, meterValue, readingDay, reason, isBeforeReset, isWithFuel}) {
    const {out} = part(
        BELONGINGS + "check#AssetReading",
        ofPage({
            ...{assetId, assetMeterId: textOrNull(readingId), productMeterTypeId: textOrNull(productMeterTypeId)},
            ...{meterValue, readingDay: textOrNull(readingDay), reason, isBeforeReset, isWithFuel}
        })
    )
    return out || {}
}
// Of a form with readingFields(): {meterValue, reason, isBeforeReset} for the service, or null where something is to be said first. A form of the browser says what it asked (asks), and a reason
// that it asks for no more is none; any other form has all of it. What the form did not ask, as somebody else wrote a reading while it was open, is asked when the number is typed again
function readingSent(sent) {
    const meterValue = typed(sent.meterValue)
    if (meterValue == null) return null
    const asked = text(sent.asks)
    const isNew = text(sent.isNewMeter) === "Y"
    const reason = !asked || asked === "reason" || isNew ? text(sent.reason) : ""
    const isBeforeReset = !asked || asked === "isBeforeReset" ? text(sent.isBeforeReset) : ""
    if (isNew && meterValue && !reason) {
        ec.message.addError(L("Say why it does not go on from what it read before"))
        return null
    }
    if (meterValue && asked) {
        const needs = checked({...sent, meterValue, reason, isBeforeReset})
        if (needs.asks && needs.asks !== asked) {
            ec.message.addError(
                [needs.message.replace(/\.?$/, "."), L("Type the number again, and the form asks for it.")].join(" ")
            )
            return null
        }
    }
    return {meterValue, reason, isBeforeReset}
}
function record(sent) {
    const readingId = idsFor(sent.formFor, {[CHANGE]: sent.readingId})?.[CHANGE]
    if (readingId == null) return
    const reading = readingSent({...sent, readingId})
    if (!reading) return
    const {assetId} = sent
    const assetMeterId = textOrNull(readingId)
    const which = assetMeterId ? {assetMeterId} : {productMeterTypeId: textOrNull(sent.productMeterTypeId)}
    if (assetMeterId) {
        const now = readingOf(assetId, assetMeterId)
        if (!now) return ec.message.addError(L("Somebody has taken that away meanwhile"))
        const nowText = [amountText(now.meterValue, now.meterUomId), dayText(now.readingDay, todayHere())].join(", ")
        which.expectedRevision = revisionFor(assetMeterId, sent.expectedRevision, now.revision, nowText)
        if (!which.expectedRevision) return
    }
    call(BELONGINGS + "record#AssetReading", ofPage({assetId, ...which, ...reading, readingDay: textOrNull(sent.readingDay)}))
    if (!ec.message.hasError()) tell(L(assetMeterId ? "Saved" : "It is written down"))
}
function removeReading({assetId, readingId, expectedRevision}) {
    call(BELONGINGS + "delete#AssetReading", ofPage({assetId, assetMeterId: readingId, expectedRevision}))
    if (!ec.message.hasError()) tell(L("It is taken away"))
}
// The list of them, and its file: there a day is a date, and a number in the household's unit
function readings({assetId, pageIndex, isFile}) {
    const {out, failure} = readingsOf(assetId, {pageIndex, pageNoLimit: ec.context.get("pageNoLimit")})
    const today = todayHere()
    const {distanceUomId} = unitsHere()
    const {convert} = ec.resource.script("component://mr-mantle/service/mantle/product/EnergyUse.js")
    const noteOf = row =>
        [
            row.reasonText,
            row.isWithFuel ? L("Written down with fuel or a charge") : null,
            row.workEffortId ? L("Read at a repair or a service") : null
        ]
            .filter(Boolean)
            .join(" · ")
    // the list with the names of its pages, which the page puts in its context
    const paging = Object.fromEntries(Object.entries(out || {}).filter(([name]) => /^readingList(Page|Count)/.test(name)))
    const readingList = list(out?.readingList).map(row => {
        const uomId = row.meterUomId === "TF_hr" || !row.meterUomId ? row.meterUomId : distanceUomId
        return {
            ...{
                assetId,
                readingId: row.assetMeterId,
                revision: row.revision,
                meterText: row.meterText,
                noteText: noteOf(row)
            },
            // one with fuel is changed there, and one of a repair stays
            ...{mayChange: !row.isWithFuel, mayRemove: !row.isWithFuel && !row.workEffortId},
            ...(isFile
                ? {
                      dayText: row.readingDay,
                      valueText: rounded(convert(Number(String(row.meterValue)), row.meterUomId, uomId)),
                      unitText: words.SIGNS[uomId] || ""
                  }
                : {dayText: dayText(row.readingDay, today), valueText: amountText(row.meterValue, row.meterUomId)})
        }
    })
    return {
        failure,
        mayEdit: out?.mayEdit === true,
        hasMeters: list(out?.meterList).length > 1,
        listPage: {...paging, readingList}
    }
}
// A number in a file: as a program writes it, and no longer than it was read
const rounded = value => String(Number(value.toFixed(3)))
// {distanceUomId, fuelUomId, unitSystemEnumId} of the household
function unitsHere() {
    const {unitSystemOf} = ec.resource.script("component://mr-mantle/service/mantle/product/BelongingMeters.js")
    const unitSystemEnumId = unitSystemOf(ec.context.get("householdPartyId"))
    const {unitsOf} = ec.resource.script("component://mr-mantle/service/mantle/product/EnergyUse.js")
    return {unitSystemEnumId, ...unitsOf(unitSystemEnumId)}
}

;({
    ...{hasAny, mayAdd, find, vehicleOf, nowOf, doneOf, valueOf, leadOn},
    ...{readingFields, readingForm, asks, readingSent, record, removeReading, readings, rounded, unitsHere}
})
