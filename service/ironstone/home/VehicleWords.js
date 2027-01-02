// What the pages of vehicles share (plan/design-home-auto.md §7): an amount with its unit, what a vehicle uses, and what is said where somebody else changed a record while a form of it
// was open. CC0 plus patent grant.
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {says} = ec.resource.script("component://mr-home/service/ironstone/home/PlacePages.js")
const {text} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const L = words => ec.l10n.localize(words)
// Signs of units, which are the same in every language
const SIGNS = {LEN_mi: "mi", LEN_km: "km", TF_hr: "h", VLIQ_galUS: "gal", VLIQ_galUK: "gal (UK)", VLIQ_L: "L", EN_kw_h: "kWh"}
const UNITS = {
    ...{LEN_mi: "Miles", LEN_km: "Kilometers", TF_hr: "Hours of the engine"},
    ...{VLIQ_galUS: "Gallons (US)", VLIQ_galUK: "Gallons (UK)", VLIQ_L: "Liters", EN_kw_h: "kWh"}
}
const numberText = (value, format = "#,##0.###") => (value == null ? "" : ec.l10n.format(value, format))
const amountText = (value, uomId) => (value == null ? "" : [numberText(value), SIGNS[uomId]].filter(Boolean).join(" "))
const unitOptions = uomIds => uomIds.map(key => ({key, text: L(UNITS[key])}))
// What a vehicle used (use of find#AssetEnergyEntries), by the way that the household writes it: {value, unitText}, as 32.1 and mi/gal, or 7.3 and L/100 km
function useOf(use, isPerFuel) {
    if (!use) return null
    const [distance, fuel] = [SIGNS[use.distanceUomId], SIGNS[use.quantityUomId]]
    return isPerFuel
        ? {value: use.distancePerQuantity, unitText: `${distance}/${fuel}`}
        : {value: use.quantityPer100, unitText: `${fuel}/100 ${distance}`}
}
const useText = (use, isPerFuel) => {
    const said = useOf(use, isPerFuel)
    return said ? numberText(said.value, "#,##0.0") + " " + said.unitText : ""
}

// The revision to send with a change of a record (key) that a form was opened for. Where somebody else changed it since, the change is refused once, with what is so now (nowText), and the
// form keeps what was typed; sent again it is a change of what its person was told of, which the session keeps. null where it was refused
const TOLD = "homeAutoTold."
function revisionFor(key, sent, now, nowText) {
    if (String(sent ?? "") === String(now)) return now
    const attributes = ec.web?.sessionAttributes
    if (attributes?.get(TOLD + key) === String(now)) return now
    attributes?.put(TOLD + key, String(now))
    ec.message.addError(
        [
            says("Somebody has changed this meanwhile. It says now: ${now}.", {now: nowText}),
            L("What you typed is still there. Look at it again, and send it once more if it is still right.")
        ].join(" ")
    )
    return null
}

// What a form was opened for (its field formFor): something new, a change of the record whose id it has, or a renewal of a paper. Its id comes with it, and an address may bring another: what was
// opened to add something is never a change of what is there, and a change or a renewal that has lost its id is refused, never added as something new. A caller that says nothing of it is
// taken by the ids it sends. ids is {change, renewal} as they were sent; the answer has the same, each empty where it does not count, or is null where it was refused
const [NEW, CHANGE, RENEWAL] = ["new", "change", "renewal"]
function idsFor(formFor, ids) {
    const purpose = text(formFor)
    if (purpose && purpose !== NEW && !text(ids[purpose])) {
        ec.message.addError(L("Open the page again first"))
        return null
    }
    return Object.fromEntries(Object.entries(ids).map(([key, id]) => [key, !purpose || key === purpose ? text(id) : ""]))
}

;({L, lib, SIGNS, numberText, amountText, unitOptions, useOf, useText, revisionFor, NEW, CHANGE, RENEWAL, idsFor})
