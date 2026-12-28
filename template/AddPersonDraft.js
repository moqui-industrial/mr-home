// Who is being added to a household, between the steps of People/AddPerson: in the user's session, for one household at a time and at most
// an hour, so that no name or address is in the address of a page. CC0 plus patent grant.
const KEY = "home.addPerson"
const KEEPS_MILLIS = 60 * 60 * 1000
const OF = ["firstName", "lastName", "householdBundleId", "how", "emailAddress", "message", "operationKey"]

function read(householdPartyId) {
    try {
        const kept = JSON.parse(ec.web?.sessionAttributes?.get(KEY) || "{}")
        return kept.householdPartyId === householdPartyId && kept.until > Date.now() ? kept.draft : {}
    } catch (error) {
        return {}
    }
}
// what a step gives, beside what the others gave
function write(householdPartyId, values) {
    const given = Object.entries(values).filter(([name, value]) => OF.includes(name) && value !== undefined)
    const draft = {...read(householdPartyId), ...Object.fromEntries(given.map(([name, value]) => [name, String(value ?? "").trim()]))}
    ec.web.sessionAttributes[KEY] = JSON.stringify({householdPartyId, draft, until: Date.now() + KEEPS_MILLIS})
}
const forget = () => ec.web.sessionAttributes.remove(KEY)

;({read, write, forget})
