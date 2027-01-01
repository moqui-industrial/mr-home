// A household on its way (plan/design-core-apps.md §4.7; SetUpServices.xml). Who runs the server names it, says where it is, and is its
// first organizer or invites them; they have no say in it afterwards. Its organizers see what is there of it, have what is
// missing made, and say who looks after the money. Each part is a change of its own: one that fails is named and the others stay.
// CC0 plus patent grant.
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const household = ec.resource.script("component://mr-mantle/service/mantle/party/Household.js")
const {text} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const {rows, denied, call} = lib
const HOUSEHOLDS = "mantle.party.HouseholdServices."
const MONEY = "PERSONAL_FINANCE_MANAGE"
const ORGANIZER = "HOME_ORGANIZER"
const PLACE = ["address1", "unitNumber", "city", "stateProvinceGeoId", "postalCode", "countryGeoId"]
const nameOf = partyId => lib.partyName(partyId, {stored: true})

function requireServer() {
    if (!access.serverAdmin()) denied("PERMISSION_DENIED", "Who runs this server sets up a household")
}
// The households nobody was ever in, by name
const waiting = () =>
    rows("mantle.party.HouseholdProfile", {})
        .filter(row => !row.closedDate && household.isNew(row.organizationPartyId))
        .map(row => ({toHouseholdPartyId: row.organizationPartyId, name: nameOf(row.organizationPartyId)}))
        .sort((a, b) => a.name.localeCompare(b.name))

// One part of it, in a transaction of its own, whose failure is told and does not undo the others: {out, failure}
const part = (name, parameters) =>
    ec.resource
        .script("component://framework/service/org/moqui/admin/AdminCalls.js")
        .read(name, parameters, ec.l10n.localize("It did not work. The server's log says why."))
// create#Household: {organizationPartyId, failures: [text], link, mailSent}
function create(p) {
    requireServer()
    const name = text(p.householdName)
    if (waiting().some(row => row.name.toLowerCase() === name.toLowerCase()))
        denied("HOUSEHOLD_WAITS", "A household of that name waits for its first organizer already")
    const organizeSelf = text(p.organizer) !== "other"
    if (!organizeSelf && !text(p.firstName)) denied("NAME_REQUIRED", "Give the name of who organizes it")
    if (!organizeSelf && p.how === "email" && !text(p.emailAddress)) denied("ADDRESS_REQUIRED", "Give their email address")
    // asked here, where the page can still ask who they are
    household.confirmUser()
    // before anything else: the household is there, or nothing is
    const {householdName, timeZone, locale, unitSystemEnumId} = p
    const made = part(HOUSEHOLDS + "create#Household", {
        householdName,
        timeZone,
        locale: text(locale) || null,
        unitSystemEnumId,
        organizeSelf,
        householdBundleId: organizeSelf ? ORGANIZER : null
    })
    if (made.failure) return {failures: [made.failure]}
    const {organizationPartyId} = made.out
    const failures = []
    const address = Object.fromEntries(PLACE.map(field => [field, text(p[field]) || null]))
    if (address.address1 || address.city) {
        const {failure} = part(HOUSEHOLDS + "update#Household", {organizationPartyId, ...address})
        if (failure) failures.push(ec.resource.expand("The address was not saved: ${failure}", "", {failure}))
        // Home & Auto made the first home as the organizer joined, before there was an address
        else if (organizeSelf) {
            const home = ec.artifactExecution.runAsSystem(() => part("ironstone.home.HomeAutoServices.setUp#Household", {householdPartyId: organizationPartyId}))
            if (home.failure) failures.push(ec.resource.expand("The home in Home & Auto has no address: ${failure}", "", {failure: home.failure}))
        }
    }
    if (organizeSelf) return {organizationPartyId, failures}
    const invited = part("ironstone.home.SetUpServices.invite#FirstOrganizer", {...p, toHouseholdPartyId: organizationPartyId})
    if (invited.failure) failures.push(ec.resource.expand("The invitation was not made: ${failure}", "", {failure: invited.failure}))
    return {organizationPartyId, failures, link: invited.out?.link, mailSent: invited.out?.mailSent}
}
// invite#FirstOrganizer: of a household nobody was in yet
function invite({toHouseholdPartyId, firstName, lastName, how, emailAddress, baseUrl}) {
    requireServer()
    return call("ironstone.home.PeopleServices.add#Person", {
        householdPartyId: toHouseholdPartyId,
        householdBundleId: ORGANIZER,
        firstName,
        lastName,
        how: how === "email" ? "email" : "link",
        emailAddress,
        baseUrl
    })
}

// get#SetUp: for who runs the server the households that wait for their first organizer, with their invitations; for an organizer of the
// household in use what there is of it
function get({householdPartyId}) {
    const canCreate = access.serverAdmin()
    const out = {canCreate, waitingList: [], isOrganizer: false}
    if (canCreate)
        out.waitingList = waiting().map(row => {
            const {invitationList} = call("mantle.party.HouseholdInvitationServices.find#Invitations", {
                organizationPartyId: row.toHouseholdPartyId,
                withThings: false
            })
            const invitation = Array.from(invitationList)[0]
            return {...row, invitation: invitation || null}
        })
    if (!householdPartyId || !access.hasIn("HOUSEHOLD_ACCESS_MANAGE", householdPartyId)) return out
    const found = call(HOUSEHOLDS + "get#Household", {organizationPartyId: householdPartyId})
    const {memberList} = call(HOUSEHOLDS + "find#Members", {organizationPartyId: householdPartyId})
    const members = Array.from(memberList)
    const holders = rows("mantle.party.OrganizationPermission", {organizationPartyId: householdPartyId, userPermissionId: MONEY})
        .filter(row => lib.active(row))
        .map(row => row.partyId)
    return {
        ...out,
        isOrganizer: true,
        thingList: Array.from(found.thingList),
        address: found.household.address,
        peopleCount: members.length,
        moneyNames: members.filter(member => holders.includes(member.partyId)).map(member => member.name),
        adultList: members
            .filter(member => member.memberKindEnumId === "HmkMember" && member.hasAccount)
            .map(({householdMemberId, name}) => ({householdMemberId, name}))
    }
}

;({create, invite, get})
