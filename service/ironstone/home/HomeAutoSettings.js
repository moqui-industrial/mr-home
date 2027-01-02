// What a household sets for its Home & Auto (plan/design-home-auto.md §9; HomeAutoServices.xml get#Settings, store#Settings): how what a vehicle uses is written, how long before its
// last day a paper or a warranty is told, and who looks at a chore where nobody else is chosen. MAINTENANCE_SETTINGS_EDIT changes it there. What is set is no secret to who sees what it
// is about, so of() asks no right and is for the scripts of the pages alone. CC0 plus patent grant.
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {text, textOrNull} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const belongings = ec.resource.script("component://mr-mantle/service/mantle/product/BelongingAccess.js")
const meters = () => ec.resource.script("component://mr-mantle/service/mantle/product/BelongingMeters.js")
const looks = () => ec.resource.script("component://mr-mantle/service/mantle/work/ChoreLooks.js")
const {L, refuse} = belongings
const SETTINGS = "ironstone.home.HomeAutoSettings"
const EDIT = "MAINTENANCE_SETTINGS_EDIT"
const [PER_FUEL, PER_DISTANCE] = ["HeuPerFuel", "HeuPerDistance"]
// of a household that set nothing
const DAYS = {paperDays: 30, warrantyDays: 60}
// as many as Mantle's find#AssetPapers looks ahead
const MOST_DAYS = 400

const rowOf = here => (here ? lib.one(SETTINGS, {organizationPartyId: here}) : null)
// Who may be named to look at a chore of the household, by their ids
const lookers = here => looks().mayLookAt(looks().people(here), [])
// What counts in a household: {isPerFuel, paperDays, warrantyDays}
function of(here) {
    const row = rowOf(here)
    const isPerFuel = row?.energyUseEnumId ? row.energyUseEnumId === PER_FUEL : meters().unitSystemOf(here) === "HusUsCustomary"
    return {isPerFuel, ...Object.fromEntries(Object.keys(DAYS).map(name => [name, Number(row?.[name] ?? DAYS[name])]))}
}
// Who looks at a chore where nobody else is chosen, one of those who may (party ids), or null for anyone
function lookerOf(here, partyIds) {
    const partyId = rowOf(here)?.lookPartyId
    return partyId && Array.from(partyIds).includes(partyId) ? partyId : null
}
const revisionOf = row => (row ? belongings.revisionOf(row) : "0")
// get#Settings: what is set, as the form has it
function read(p) {
    const here = belongings.home(p.organizationPartyId, [EDIT])
    const row = rowOf(here)
    const may = lookers(here)
    const names = lib.partyNames(may)
    return {
        settings: {
            energyUseEnumId: row?.energyUseEnumId || null,
            ...Object.fromEntries(Object.keys(DAYS).map(name => [name, Number(row?.[name] ?? DAYS[name])])),
            // one who may look no more counts as nobody
            lookPartyId: lookerOf(here, may),
            revision: revisionOf(row)
        },
        byUnits: meters().unitSystemOf(here) === "HusUsCustomary" ? PER_FUEL : PER_DISTANCE,
        lookList: may.map(partyId => ({partyId, name: names[partyId]})).sort((a, b) => a.name.localeCompare(b.name))
    }
}
const FIELDS = {
    energyUseEnumId(value) {
        const enumId = textOrNull(value)
        return !enumId || [PER_FUEL, PER_DISTANCE].includes(enumId)
            ? enumId
            : refuse("CHOICE_UNAVAILABLE", "Choose one of those offered")
    },
    paperDays: daysOf,
    warrantyDays: daysOf,
    lookPartyId(value, here) {
        const partyId = textOrNull(value)
        return !partyId || lookers(here).includes(partyId)
            ? partyId
            : refuse("PARTY_UNAVAILABLE", "Choose somebody who may look at the chores here")
    }
}
function daysOf(value) {
    const days = text(value)
    if (!days) return null
    const count = Number(days)
    if (!Number.isInteger(count) || count < 1 || count > MOST_DAYS)
        refuse("VALUE_INVALID", "Give the days as a whole number from 1 to ${most}", {most: MOST_DAYS})
    return count
}
// store#Settings: what is given is changed, and the rest stays. An empty one is as if nobody had set it
function store(p) {
    const here = belongings.home(p.organizationPartyId, [EDIT])
    ec.resource.script("component://mr-mantle/service/mantle/party/Household.js").holdHouseholds([here])
    // somebody may have left it while this waited
    belongings.home(here, [EDIT])
    if (lib.one("mantle.party.HouseholdProfile", {organizationPartyId: here})?.closedDate)
        refuse("HOUSEHOLD_CLOSED", "This household is closed and can only be read")
    const fields = Object.fromEntries(
        Object.entries(FIELDS)
            .filter(([name]) => lib.given(p, name))
            .map(([name, valueOf]) => [name, valueOf(p[name], here)])
    )
    const row = rowOf(here)
    const isSame = Object.entries(fields).every(([name, value]) => String(row?.[name] ?? "") === String(value ?? ""))
    // the same sent twice changes nothing
    if (!isSame) {
        lib.requireRevision("Somebody has changed this since you read it. Open it again", p.expectedRevision, revisionOf(row))
        lib.uncheckedCall((row ? "update#" : "create#") + SETTINGS, {organizationPartyId: here, ...fields})
    }
    return {revision: revisionOf(rowOf(here)), isChanged: !isSame}
}

// ===== the page =====
const says = (words, values) => ec.resource.expand(words, "", values)
const WAYS = {
    [PER_FUEL]: "Distance per fuel, such as miles per gallon",
    [PER_DISTANCE]: "Fuel per distance, such as liters per 100 km"
}
function form() {
    const out = ec.resource
        .script("component://framework/service/org/moqui/admin/AdminCalls.js")
        .read(
            "ironstone.home.HomeAutoServices.get#Settings",
            {organizationPartyId: ec.context.get("householdPartyId")},
            L("This part cannot be shown now.")
        )
    if (!out.out?.settings) return {failure: out.failure}
    const {settings, byUnits, lookList} = out.out
    return {
        wayOptions: [
            {key: "", text: says("As the household's units are: ${way}", {way: L(WAYS[byUnits])})},
            ...Object.entries(WAYS).map(([key, words]) => ({key, text: L(words)}))
        ],
        lookOptions: Array.from(lookList, ({partyId, name}) => ({key: partyId, text: name})),
        values: {
            ...settings,
            energyUseEnumId: settings.energyUseEnumId || "",
            lookPartyId: settings.lookPartyId || "",
            expectedRevision: settings.revision
        }
    }
}
// Of a form with the fields that it has; a number is read as the person's language writes it
function save(sent) {
    const {typed} = ec.resource.script("component://mr-home/service/ironstone/home/TypedNumbers.js")
    const fields = Object.fromEntries(
        Object.entries(sent)
            .filter(([, value]) => value !== undefined)
            .map(([name, value]) => [name, name in DAYS ? typed(value) : text(value)])
    )
    if (ec.message.hasError()) return
    ec.service
        .sync()
        .name("ironstone.home.HomeAutoServices.store#Settings")
        .parameters({organizationPartyId: ec.context.get("householdPartyId"), ...fields})
        .call()
    if (!ec.message.hasError()) ec.message.addMessage(L("Saved"), "success")
}

;({of, lookerOf, read, store, form, save})
