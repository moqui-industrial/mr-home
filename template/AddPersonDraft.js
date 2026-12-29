// Who is being added to a household, between the steps of People/AddPerson: in the user's session, for one household at a time and at most
// an hour, so that no name or address is in the address of a page. CC0 plus patent grant.
const KEY = "home.addPerson"
const KEEPS_MILLIS = 60 * 60 * 1000
const OF = ["firstName", "lastName", "householdBundleId", "memberKindEnumId", "thingKeys", "mayEdit", "untilDay"].concat([
    "how",
    "emailAddress",
    "message",
    "operationKey"
])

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
// Whether a guest is being added, whom the step Things is for: the menu asks it, with no household at hand
const isGuest = () => kept().draft?.memberKindEnumId === "HmkGuest"
// Whether that step is still to come: it always writes mayEdit
const asksThings = () => isGuest() && kept().draft.mayEdit === undefined
// What a guest is invited to, as invite#Person takes it: the keys, which have no comma in them (HouseholdInvited.js of Mantle)
const keysOf = value =>
    (value?.join ? Array.from(value) : String(value ?? "").split(",")).map(key => String(key).trim()).filter(Boolean)
// what a step gives, beside what the others gave
function write(householdPartyId, values) {
    const given = Object.entries(values).filter(([name, value]) => OF.includes(name) && value !== undefined)
    const draft = {...read(householdPartyId), ...Object.fromEntries(given.map(([name, value]) => [name, String(value ?? "").trim()]))}
    ec.web.sessionAttributes[KEY] = JSON.stringify({householdPartyId, draft, until: Date.now() + KEEPS_MILLIS})
}
const forget = () => ec.web.sessionAttributes.remove(KEY)

;({read, write, forget, isGuest, asksThings, keysOf})
