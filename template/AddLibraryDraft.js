// The library that is being made, between the steps of Media/Libraries/AddLibrary: in the user's session, for one household at a time and at most an hour. CC0
// plus patent grant.
const KEY = "home.addLibrary"
const KEEPS_MILLIS = 60 * 60 * 1000
const OF = ["libraryName", "mediaKindEnumId", "whose", "place", "path", "sharesWithAll", "showLocation"]

function kept() {
    try {
        const found = JSON.parse(ec.web?.sessionAttributes?.get(KEY) || "{}")
        return found.until > Date.now() ? found : {}
    } catch (error) {
        return {}
    }
}
function read(householdPartyId) {
    const {householdPartyId: keptFor, draft} = kept()
    return draft && keptFor === householdPartyId ? draft : {}
}
// The steps that some libraries have: the menu asks, with no household at hand
const choosesFolder = () => /^(offer|drive):/.test(kept().draft?.place || "")
const isHousehold = () => kept().draft?.whose === "household"
// what a step gives, beside what the others gave
function write(householdPartyId, values) {
    const given = Object.entries(values).filter(([name, value]) => OF.includes(name) && value !== undefined)
    const draft = {...read(householdPartyId), ...Object.fromEntries(given.map(([name, value]) => [name, String(value ?? "").trim()]))}
    ec.web.sessionAttributes[KEY] = JSON.stringify({householdPartyId, draft, until: Date.now() + KEEPS_MILLIS})
}
const forget = () => ec.web.sessionAttributes.remove(KEY)

;({read, write, forget, choosesFolder, isHousehold})
