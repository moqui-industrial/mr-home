// The fuel and the charges of a vehicle as its page has them (plan/design-home-auto.md §7.2, §7.4): the list with what the vehicle used, its chart, the file, and the form that writes one
// down with what the meter reads. What was used is worked out by Mantle's EnergyUse.js, and how it is written is the household's setting (HomeAutoSettings.js). What was paid is Money's.
// CC0 plus patent grant.
const {text, textOrNull, yes} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const pages = ec.resource.script("component://mr-home/service/ironstone/home/PlacePages.js")
const things = ec.resource.script("component://mr-home/service/ironstone/home/BelongingPages.js")
const vehicles = ec.resource.script("component://mr-home/service/ironstone/home/VehiclePages.js")
const words = ec.resource.script("component://mr-home/service/ironstone/home/VehicleWords.js")
const settings = ec.resource.script("component://mr-home/service/ironstone/home/HomeAutoSettings.js")
const energy = ec.resource.script("component://mr-mantle/service/mantle/product/EnergyUse.js")
const {typed} = ec.resource.script("component://mr-home/service/ironstone/home/TypedNumbers.js")
const {says, call, list, part, ofPage, todayHere, dayText} = pages
const {L, lib, SIGNS, numberText, amountText, unitOptions, useOf, useText, revisionFor, CHANGE, idsFor} = words
const Chores = () => ec.resource.script("component://mr-home/service/ironstone/home/Chores.js")
const BELONGINGS = "mantle.product.BelongingServices."
const {ELECTRIC} = energy
const tell = said => ec.message.addMessage(said, "success")
// as many as a small chart shows apart
const POINTS = 40

const entriesOf = assetId => part(BELONGINGS + "find#AssetEnergyEntries", ofPage({assetId, pageNoLimit: "true"}))
// The tab: a page of the entries, what was used over all of each kind, and a chart of each that has two numbers or more
function fuelOf({thing, mayEdit}, {pageIndex, isFile}) {
    const {out, failure} = entriesOf(thing.assetId)
    const all = list(out?.energyList)
    const {isPerFuel} = settings.of(ec.context.get("householdPartyId"))
    const today = todayHere()
    const asked = {pageIndex, pageSize: 20, pageNoLimit: ec.context.get("pageNoLimit")}
    const {fuelList, ...paging} = lib.pageList(all, asked, "fuelList", {noLimitCap: Infinity})
    const dress = isFile ? inFile(isPerFuel) : row => onPage(row, today, isPerFuel)
    const isElectric = all.length > 0 && all.every(row => row.energyTypeEnumId === ELECTRIC)
    return {
        failure,
        // the list with the names of its pages, which the page puts in its context
        listPage: {...paging, fuelList: fuelList.map(dress)},
        mayEdit: mayEdit && out?.mayEdit === true,
        isElectric,
        // one that counts hours has no distance, so nothing is said of what it uses
        countsDistance: list(out?.meterList)[0]?.meterUomId !== "TF_hr",
        useList: list(out?.useList)
            .filter(row => row.use)
            .map(row => ({
                kindText: row.energyText,
                useText: useText(row.use, isPerFuel),
                overText: says("over ${distance}", {distance: amountText(Math.round(row.use.distance), row.use.distanceUomId)}),
                withText: row.use.isWithOther ? L("It was filled up or charged with something else too in that time") : null
            })),
        chartList: isFile ? [] : chartsOf(all, out, isPerFuel, today)
    }
}
const notesOf = row =>
    [row.isFull ? L("Full##Fuel") : L("Not full"), row.missedPrevious ? L("One before it was missed") : null, chargeText(row)]
        .filter(Boolean)
        .join(" · ")
function chargeText({chargeBefore, chargeAfter}) {
    const [before, after] = [chargeBefore, chargeAfter].map(value => (value == null ? null : numberText(value) + "%"))
    if (before && after) return says("from ${before} to ${after}##Charge", {before, after})
    return before ? says("from ${before}##Charge", {before}) : after ? says("to ${after}##Charge", {after}) : null
}
const onPage = (row, today, isPerFuel) => ({
    ...{assetId: row.assetId, entryId: row.assetEnergyEntryId, revision: row.revision, energyText: row.energyText},
    dayText: dayText(row.entryDay, today),
    amountText: amountText(row.quantity, row.quantityUomId),
    readingText: amountText(row.meterValue, row.meterUomId),
    useText: useText(row.use, isPerFuel),
    notesText: notesOf(row)
})
// In a file a day is a date, and each number is in the household's unit, which has a column of its own
function inFile(isPerFuel) {
    const {distanceUomId, fuelUomId} = vehicles.unitsHere()
    const number = value => (value == null ? null : Number(String(value)))
    const inUnit = (value, from, to) => (number(value) == null ? "" : vehicles.rounded(energy.convert(number(value), from, to)))
    return row => {
        const fuelUnit = row.energyTypeEnumId === ELECTRIC ? "EN_kw_h" : fuelUomId
        const readUnit = row.meterUomId === "TF_hr" ? row.meterUomId : distanceUomId
        const use = useOf(row.use, isPerFuel)
        return {
            ...{dayText: row.entryDay, energyText: row.energyText},
            ...{amountText: inUnit(row.quantity, row.quantityUomId, fuelUnit), amountUnit: SIGNS[fuelUnit]},
            readingText: inUnit(row.meterValue, row.meterUomId, readUnit),
            readingUnit: row.meterValue == null ? "" : SIGNS[readUnit],
            ...{useText: use ? vehicles.rounded(use.value) : "", useUnit: use?.unitText || ""},
            ...{fullText: L(row.isFull ? "Yes" : "No"), missedText: L(row.missedPrevious ? "Yes" : "No")},
            ...{chargeBefore: inUnit(row.chargeBefore), chargeAfter: inUnit(row.chargeAfter)}
        }
    }
}
function chartsOf(all, out, isPerFuel, today) {
    return list(out?.useList).flatMap(({energyTypeEnumId, energyText}) => {
        const points = all
            .filter(row => row.energyTypeEnumId === energyTypeEnumId && row.use)
            .slice(0, POINTS)
            .reverse()
        if (points.length < 2) return []
        const unitText = useOf(points[0].use, isPerFuel).unitText
        const title = energyText + ", " + unitText
        const data = points.map(row => Number(useOf(row.use, isPerFuel).value.toFixed(2)))
        return [
            {
                title,
                id: "FuelChart" + energyTypeEnumId,
                labels: points.map(row => Chores().dateText(row.entryDay, today)),
                series: [{label: title, data, colorKey: "primary"}]
            }
        ]
    })
}

// ===== the form =====
const kindOptions = () =>
    list(lib.find("moqui.basic.Enumeration", {enumTypeId: "AssetEnergyType"}).orderBy("sequenceNum").useCache(true).list()).map(
        ({enumId, description}) => ({key: enumId, text: L(description)})
    )
function fuelForm({assetId, entryId}) {
    const page = things.thingOf(assetId)
    if (!page.mayEdit) return {failure: page.failure || L("You may not change the household's belongings")}
    const {thing, today} = page
    if (!list(thing.meterList).length) return {failure: L("It has no meter to read. Say first what it counts in")}
    const all = list(entriesOf(assetId).out?.energyList)
    const was = text(entryId) ? all.find(row => row.assetEnergyEntryId === text(entryId)) : null
    if (text(entryId) && !was) return {failure: L("That is not available")}
    const like = was || all[0]
    const fuelUnits = energy.quantityUnits("AenGasoline", vehicles.unitsHere().unitSystemEnumId)
    const lastFuel = all.find(row => row.energyTypeEnumId !== ELECTRIC)
    const fields = vehicles.readingFields(thing, today, was && {...was, readingDay: was.entryDay})
    const shown = value => (value == null ? "" : numberText(value, "0.###"))
    return {
        ...fields,
        isNew: !was,
        kindOptions: kindOptions(),
        unitOptions: unitOptions(fuelUnits),
        values: {
            ...fields.values,
            ...{assetId, entryId: was?.assetEnergyEntryId || "", expectedRevision: was?.revision || ""},
            pageOperationKey: ec.user.randomString(24),
            energyTypeEnumId: like?.energyTypeEnumId || "",
            quantity: shown(was?.quantity),
            quantityUomId:
                (was && was.energyTypeEnumId !== ELECTRIC ? was.quantityUomId : lastFuel?.quantityUomId) || fuelUnits[0],
            isFull: !was || was.isFull ? "Y" : "",
            missedPrevious: was?.missedPrevious ? "Y" : "",
            ...{chargeBefore: shown(was?.chargeBefore), chargeAfter: shown(was?.chargeAfter)}
        }
    }
}
function saveFuel(sent) {
    const {assetId, energyTypeEnumId} = sent
    const ids = idsFor(sent.formFor, {[CHANGE]: sent.entryId})
    if (!ids) return
    const entryId = textOrNull(ids[CHANGE])
    const isElectric = text(energyTypeEnumId) === ELECTRIC
    const reading = vehicles.readingSent({...sent, readingId: entryId ? sent.readingId : "", isWithFuel: "Y"})
    const quantity = typed(sent.quantity)
    const [chargeBefore, chargeAfter] = ["chargeBefore", "chargeAfter"].map(name => (isElectric ? typed(sent[name]) : ""))
    if (ec.message.hasError() || !reading) return
    const fields = {
        ...{energyTypeEnumId, quantity, quantityUomId: isElectric ? "EN_kw_h" : text(sent.quantityUomId)},
        ...{
            isFull: yes(sent.isFull) ? "Y" : "N",
            missedPrevious: yes(sent.missedPrevious) ? "Y" : "N",
            chargeBefore,
            chargeAfter
        },
        ...{...reading, entryDay: textOrNull(sent.readingDay)}
    }
    const which = entryId ? {assetEnergyEntryId: entryId} : {assetId, operationKey: text(sent.pageOperationKey)}
    if (entryId) {
        const now = list(entriesOf(assetId).out?.energyList).find(row => row.assetEnergyEntryId === entryId)
        if (!now) return ec.message.addError(L("Somebody has taken that away meanwhile"))
        const nowText = [now.energyText, amountText(now.quantity, now.quantityUomId), amountText(now.meterValue, now.meterUomId)]
        which.expectedRevision = revisionFor(
            entryId,
            sent.expectedRevision,
            now.revision,
            nowText.concat(dayText(now.entryDay, todayHere())).filter(Boolean).join(", ")
        )
        if (!which.expectedRevision) return
    }
    call(BELONGINGS + "store#AssetEnergyEntry", ofPage({...which, ...fields}))
    if (!ec.message.hasError()) tell(L(entryId ? "Saved" : "It is written down"))
}
function removeFuel({entryId, expectedRevision}) {
    call(BELONGINGS + "delete#AssetEnergyEntry", ofPage({assetEnergyEntryId: entryId, expectedRevision}))
    if (!ec.message.hasError()) tell(L("It is taken away, with its reading"))
}

;({fuelOf, fuelForm, saveFuel, removeFuel})
