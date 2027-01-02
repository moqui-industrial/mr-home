// What Home & Auto writes of its own (plan/design-home-auto.md §5.1, §5.3, §8.1; HomeAutoServices.xml): what a household gets as the app is first turned on
// there, and who to call about a place. All else of its places is Mantle's (facility/Places.js), and the words of the pages are in PlacePages.js.
// CC0 plus patent grant.
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {find, one, rows, active, denied, uncheckedCall} = lib
const {text, textOrNull, yes, rowsIn} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const zones = ec.resource.script("component://mr-mantle/service/mantle/party/TimeZones.js")
const places = ec.resource.script("component://mr-mantle/service/mantle/facility/Places.js")
const belongings = ec.resource.script("component://mr-mantle/service/mantle/product/BelongingAccess.js")
const contacts = ec.resource.script("component://mr-mantle/service/mantle/party/HouseholdContacts.js")
const {L, refuse, FACILITY} = belongings
const POLICY = "mantle.work.maintenance.MaintenancePolicy"
const LINK = "mantle.facility.FacilityContactMech"
const CONTACT = "mantle.facility.FacilityParty"
// the role of who is called about a place, which gives them nothing
const ROLE = "PlaceContact"

// ===== as the app is first turned on =====
// The key of the home that is made here, by which another call finds it
const FIRST = "HomeAutoSetUp"
function setUp({householdPartyId}) {
    if (!ec.artifactExecution.authzDisabled()) denied("PERMISSION_DENIED", "An app is set up as it is turned on")
    // in the words of whoever turns it on
    const homeName = L("Home##Place")
    // They may be in no page of this household, as who runs the server and makes one is, and the filters of their business would hold what is written here
    ec.artifactExecution.runAsSystem(() => makeOnce(householdPartyId, homeName))
}
function makeOnce(householdPartyId, homeName) {
    if (!households.isHousehold(householdPartyId)) return
    // two people may turn it on at once: the second waits here and finds what the first made
    ec.resource.script("component://mr-mantle/service/mantle/party/Household.js").holdHouseholds([householdPartyId])
    if (places.isClosed(householdPartyId)) return
    const there = rows(FACILITY, {ownerPartyId: householdPartyId})
    if (!there.length) makeHome(householdPartyId, homeName)
    else
        for (const home of there)
            if (home.operationKey === FIRST && belongings.isOpen(home)) giveAddress(home.facilityId, householdPartyId)
    // who finishes a repair has closed it: nobody checks it after them (§8.1)
    if (!rows(POLICY, {organizationPartyId: householdPartyId}).length)
        uncheckedCall("create#" + POLICY, {
            organizationPartyId: householdPartyId,
            fromDate: ec.user.nowTimestamp,
            closurePolicyEnumId: "MclOnComplete"
        })
}
function makeHome(householdPartyId, facilityName) {
    const facilityId = places.create(
        {
            facilityName,
            facilityTypeEnumId: "FcTpHome",
            // none where the household has none: it goes by the household's from when there is one
            timeZone: zones.knownOrganizationZone(householdPartyId),
            operationKey: FIRST
        },
        householdPartyId
    )
    giveAddress(facilityId, householdPartyId)
}
// The household's address for a home that never had one
function giveAddress(facilityId, householdPartyId) {
    const address = places.householdAddress(householdPartyId)
    if (!address || rows(LINK, {facilityId, contactMechPurposeId: "PostalPrimary"}).length) return
    uncheckedCall("mantle.party.ContactServices.create#PostalAddress", {
        facilityId,
        contactMechPurposeId: "PostalPrimary",
        ...address
    })
}

// ===== who to call about a place =====
// Those that the household shares now: one that was deleted, or became somebody's own or a person of the household, is shown no more
function sharedOf(partyIds) {
    const parties = Array.from(rowsIn("mantle.party.Party", "partyId", Array.from(new Set(partyIds)))).filter(
        party => party.disabled !== "Y"
    )
    const kinds = contacts.kindsOf(parties)
    return new Set(parties.map(party => party.partyId).filter(partyId => kinds.get(partyId) === "household"))
}
const revisionOf = row => belongings.revisionOf(row)
// find#PlaceContacts
function findContacts(p) {
    const here = belongings.home(p.organizationPartyId)
    const all = places.placesOf(here)
    const place = places.placeIn(all, p.facilityId)
    const chain = [place]
    for (let at = all.get(place.parentFacilityId); at && !chain.includes(at); at = all.get(at.parentFacilityId)) chain.push(at)
    const at = new Map(chain.map((row, index) => [row.facilityId, index]))
    const found = Array.from(rowsIn(CONTACT, "facilityId", Array.from(at.keys()), {roleTypeId: ROLE})).filter(row => active(row))
    const shared = sharedOf(found.map(row => row.partyId))
    const shown = found.filter(row => shared.has(row.partyId))
    const names = lib.partyNames(shown.map(row => row.partyId))
    const reach = reachOf(shown.map(row => row.partyId))
    const contactList = shown
        .sort((a, b) => at.get(a.facilityId) - at.get(b.facilityId) || names[a.partyId].localeCompare(names[b.partyId]))
        .map(row => ({
            facilityPartyId: row.facilityPartyId,
            facilityId: row.facilityId,
            placeName: row.facilityId === place.facilityId ? null : belongings.placeName(all.get(row.facilityId)),
            partyId: row.partyId,
            name: names[row.partyId],
            forWhat: row.comments || null,
            ...reach(row.partyId),
            revision: revisionOf(row)
        }))
    return {contactList}
}
// How each of these is reached: their first number and address, the primary one before any other
function reachOf(partyIds) {
    const current = (entity, primary, conditions = {}) => {
        const first = new Map()
        if (!partyIds.length) return first
        const list = Array.from(
            find(entity, conditions)
                .condition("partyId", "in", partyIds)
                .conditionDate("fromDate", "thruDate", ec.user.nowTimestamp)
                .orderBy("fromDate")
                .useCache(false)
                .list()
        )
        const isPrimary = row => row.contactMechPurposeId === primary
        for (const row of list)
            if (!first.has(row.partyId) || (isPrimary(row) && !isPrimary(first.get(row.partyId)))) first.set(row.partyId, row)
        return first
    }
    const phones = current("mantle.party.contact.PartyContactMechTelecomNumber", "PhonePrimary")
    const mails = current("mantle.party.contact.PartyContactMechInfo", "EmailPrimary", {contactMechTypeEnumId: "CmtEmailAddress"})
    return partyId => {
        const phone = phones.get(partyId)
        return {
            phoneNumber: phone ? [phone.countryCode, phone.areaCode, phone.contactNumber].filter(Boolean).join(" ") : null,
            emailAddress: mails.get(partyId)?.infoString || null
        }
    }
}
// find#SharedContacts
function findShared(p) {
    const here = belongings.home(p.organizationPartyId)
    requireEdit(here)
    return {contactList: sharedContacts(here, p)}
}
// The same for who has the right of another form, which asks for it: who comes to repair something (Repairs.js)
function sharedContacts(here, p) {
    const is = ec.entity.conditionFactory
    const query = find("mantle.party.PartyDetail", {ownerPartyId: here})
    for (const word of text(p.term).split(/\s+/).filter(Boolean)) {
        const like = field => is.makeCondition(field, "like", "%" + word.replace(/[\\%_]/g, "\\$&") + "%").ignoreCase()
        query.condition(is.makeCondition(["firstName", "lastName", "organizationName"].map(like), "or"))
    }
    const found = Array.from(
        query.orderBy("organizationName,firstName,lastName,partyId").useCache(false).limit(500).list(),
        row => row.partyId
    )
    const shared = sharedOf(found)
    const ids = found.filter(partyId => shared.has(partyId)).slice(0, Math.min(100, Math.max(1, Number(p.limit) || 30)))
    const names = lib.partyNames(ids)
    return ids.map(partyId => ({partyId, name: names[partyId]}))
}
function requireEdit(here) {
    if (!access.hasIn(places.EDIT, here)) refuse("PERMISSION_DENIED", "You may not change the household's places")
}
// store#PlaceContact
function storeContact(p) {
    const here = places.hold(p.organizationPartyId)
    const {facilityId} = places.placeIn(places.placesOf(here), p.facilityId)
    const comments = textOrNull(p.forWhat)
    if (comments && comments.length > 255) refuse("TEXT_TOO_LONG", "That text is too long")
    const there = rows(CONTACT, {facilityId, roleTypeId: ROLE}).filter(row => active(row))
    if (!text(p.facilityPartyId)) return putContact({facilityId, comments, partyId: text(p.partyId)}, there)
    const row = there.find(each => each.facilityPartyId === text(p.facilityPartyId))
    // somebody took them off meanwhile
    if (!row) return yes(p.isEnded) ? {facilityPartyId: text(p.facilityPartyId)} : belongings.missing()
    const {facilityPartyId} = row
    lib.lockRevision(CONTACT, {facilityPartyId}, p.expectedRevision, L("Who to call"), revisionOf)
    if (yes(p.isEnded)) uncheckedCall("update#" + CONTACT, {facilityPartyId, thruDate: ec.user.nowTimestamp})
    else uncheckedCall("update#" + CONTACT, {facilityPartyId, comments})
    return {facilityPartyId}
}
function putContact({facilityId, comments, partyId}, there) {
    if (!partyId) refuse("PARTY_REQUIRED", "Choose a contact")
    if (!sharedOf([partyId]).has(partyId))
        refuse(
            "CONTACT_NOT_SHARED",
            "Choose a contact that the household shares. Everybody who sees this place reads who is called about it"
        )
    const row = there.find(each => each.partyId === partyId)
    if (row) {
        if (comments && comments !== row.comments)
            uncheckedCall("update#" + CONTACT, {facilityPartyId: row.facilityPartyId, comments})
        return {facilityPartyId: row.facilityPartyId}
    }
    const {facilityPartyId} = uncheckedCall("create#" + CONTACT, {
        facilityId,
        partyId,
        roleTypeId: ROLE,
        comments,
        fromDate: ec.user.nowTimestamp
    })
    return {facilityPartyId}
}

// ===== the + menu, and what is found =====
const isInside = () => households.inside(households.mode() || {})
const mayAdd = () =>
    isInside() && [belongings.VIEW, belongings.EDIT].every(permission => access.hasIn(permission, access.household()))
// search#Found: as Chores has it, one whose page does not open for the user is not found
const FOUND = {
    place: {words: "Place##Home", icon: "sym_o_door_front", route: "page.place", key: "facilityId"},
    box: {words: "Box##Home", icon: "sym_o_inventory_2", route: "page.box", key: "containerId"},
    thing: {words: "Belonging", icon: "sym_o_package_2", route: "page.belonging", key: "assetId"}
}
const NONE = {rows: [], hasMore: false}
const pageOf = (route, ids) =>
    ec.resource.script("component://mr-mantle/service/mantle/record/RecordRoutes.js").page(route, ids)?.url || null
// What is somewhere, and then the repairs, which have half of the room where both find more than there is
function search({text: words, limit}) {
    if (!isInside() || !text(words)) return NONE
    const size = Number(limit) || 5
    const asked = {organizationPartyId: access.household(), text: words, limit: size}
    const [things, repairs] = [searchThings, searchRepairs].map(each => attempt(each, asked))
    const room = Math.max(size - things.rows.length, Math.floor(size / 2))
    const repairRows = repairs.rows.slice(0, room)
    const thingRows = things.rows.slice(0, size - repairRows.length)
    return {
        rows: [...thingRows, ...repairRows],
        hasMore:
            things.hasMore || repairs.hasMore || thingRows.length < things.rows.length || repairRows.length < repairs.rows.length
    }
}
// One of the two that fails says so in the log, and the other is there
function attempt(read, asked) {
    ec.message.pushErrors()
    try {
        const out = read(asked)
        if (ec.message.hasError()) throw new Error(ec.message.getErrorsString())
        return out
    } catch (error) {
        ec.logger.error(`The search of Home & Auto goes on without ${read.name}: ${error?.message ?? error}`)
        return NONE
    } finally {
        ec.message.clearErrors()
        ec.message.popErrors()
    }
}
// Who sees no repair but their own finds these, also without a right to see the things
function searchRepairs(asked) {
    const out = ec.service.sync().name("ironstone.home.RepairServices.search#Repairs").parameters(asked).call() || {}
    const {foundOf} = ec.resource.script("component://mr-home/service/ironstone/home/RepairPages.js")
    const rows = Array.from(out.repairList || [], row => {
        const {title, subtitle, ids} = foundOf(row)
        return {title, subtitle, icon: "sym_o_build", url: pageOf("page.repair", ids)}
    }).filter(row => row.url)
    return {rows, hasMore: rows.length > 0 && !!out.hasMore}
}
function searchThings(asked) {
    if (!access.hasIn(belongings.VIEW, access.household())) return NONE
    const {foundList, hasMore} =
        ec.service.sync().name("mantle.product.BelongingServices.search#Belongings").parameters(asked).call() || {}
    const found = Array.from(foundList || [], ({kind, recordId, name, boxName, placeName}) => ({
        title: name,
        subtitle: [L(FOUND[kind].words), boxName, placeName].filter(Boolean).join(" · "),
        icon: FOUND[kind].icon,
        url: pageOf(FOUND[kind].route, {[FOUND[kind].key]: recordId})
    })).filter(row => row.url)
    return {rows: found, hasMore: found.length > 0 && !!hasMore}
}

// ===== on a map =====
// What a page says of where a place or a thing is on the map: {isShown, mayChoose, words}, by the answer of Mantle's map adapter, which the dialog asks again.
// kind: facility or asset. An address alone is no point: the map can show the area of its postal code, and no page calls that the place
function mapOf(kind, recordKey) {
    const service = {facility: "FacilityPlace", asset: "AssetPlace"}[kind]
    const name = "mantle.other.MapPlaceServices.get#" + service
    const {out} = ec.resource
        .script("component://framework/service/org/moqui/admin/AdminCalls.js")
        .read(name, {recordKey}, L("This part cannot be shown now."))
    if (!out || out.reasonCode) return {isShown: false, mayChoose: false, words: null}
    const hasAddress = [out.postalCode, out.address1, out.city].some(Boolean)
    const mayChoose = Array.from(out.permittedActions || []).includes("chooseLocation")
    return {
        isShown: !!out.geometry || hasAddress,
        mayChoose,
        hasPoint: !!out.geometry,
        words: out.geometry
            ? null
            : hasAddress
              ? L("No exact point is chosen yet. The map shows where the address is, as exactly as is known here.")
              : L("It is not on the map yet.")
    }
}

;({setUp, findContacts, findShared, sharedContacts, sharedOf, reachOf, storeContact, mayAdd, search, mapOf})
