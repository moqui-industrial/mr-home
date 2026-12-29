// What of the Household app waits for the signed-in person (HouseholdTodayServices.xml get#TodayItems). CC0 plus patent grant.
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const household = ec.resource.script("component://mr-mantle/service/mantle/party/Household.js")
const {helpOf} = ec.resource.script("component://mr-mantle/service/mantle/party/HouseholdSignIn.js")
const says = (words, values) => ec.resource.expand(words, "", values)
const page = (path, parameters) =>
    "/qapps/Household/" +
    path +
    "?" +
    Object.entries(parameters)
        .map(([name, value]) => name + "=" + encodeURIComponent(value))
        .join("&")
const waits = (itemKey, title, url) => ({
    itemKey,
    title,
    url,
    kind: "waiting",
    group: "today",
    state: "waiting",
    inHousehold: false
})

function items() {
    const householdPartyId = access.household()
    if (!householdPartyId || !access.hasIn("HOUSEHOLD_ACCESS_MANAGE", householdPartyId)) return []
    const {confirmationList} = lib.call("mantle.party.HouseholdInvitationServices.find#Invitations", {
        organizationPartyId: householdPartyId,
        withThings: false
    })
    const questions = Array.from(confirmationList, ({householdInvitationId, name, householdName}) =>
        waits(
            "mantle.party.HouseholdInvitation:" + householdInvitationId,
            says("${householdName} invites ${name}. Do you agree?", {householdName, name}),
            page("Invitations", {householdPartyId})
        )
    )
    const offers = Array.from(
        household.current("mantle.party.HouseholdMember", {organizationPartyId: householdPartyId, memberKindEnumId: "HmkChild"})
    )
        .filter(row => helpOf(row).isOfferedHere)
        .map(({householdMemberId, partyId}) =>
            waits(
                "mantle.party.HouseholdMember:" + householdMemberId,
                says("Will you help ${name} sign in from now on? Their other household asks.", {
                    name: lib.partyName(partyId, {stored: true})
                }),
                page("People/MemberDetail", {householdPartyId, householdMemberId})
            )
        )
    return questions.concat(offers)
}

;({items})
