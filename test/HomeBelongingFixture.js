// A household with a home, a garage and an attic, for the specs of the belongings' pages: HomeBelongings, HomeAddBelongings and HomeChorePlaces. Bob organizes the Jones household, Carol is a
// member of it and organizes the Smiths', Sam is a child with Home & Auto, Leo one with Chores alone, Gus a guest with Chores, Pat is of no household, and Ada runs the server. CC0.
const {inHousehold} = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const [ASSET, BOX, FACILITY] = ["mantle.product.asset.Asset", "mantle.product.asset.Container", "mantle.facility.Facility"]
// a picture of one dot
const DOT = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
function belongings({id, make, rows, system, organization, person, joins, doing, as, memberId}) {
    const dot = Array.from(StringUtilities.base64Decode(DOT), byte => String.fromCharCode(byte & 255)).join("")
    const photo = name => uploadedFile(name, dot, "image/png", true)
    const code = error => /\b([A-Z]+_[A-Z_]+):/.exec(error || "")?.[1] || error || ""
    // What the pages are made of, as the root asks for it for this person: each page is drawn once, and the rest is read here
    const inAuto = (name, body, home = "JONES", appKey = "HomeAndAuto") =>
        doing(
            name,
            () =>
                inHousehold(id(home), () => {
                    const householdPartyId = id(home)
                    const context = {householdPartyId, appKey}
                    const {capabilities, apps} = ec.service
                        .sync()
                        .name("ironstone.home.ContextServices.get#HouseholdContext")
                        .parameters(context)
                        .call()
                    ec.context.putAll({householdPartyId, capabilities, householdContext: {apps}})
                    return body()
                }),
            0,
            appKey
        )
    // A service of Mantle as somebody in the household: its answer, or an error of the spec
    function store(name, service, parameters, home = "JONES") {
        const fullName = service.includes(".") ? service : "mantle.product.BelongingServices." + service
        const out = inAuto(name, () => ec.service.sync().name(fullName).parameters(parameters).call() || {}, home)
        if (out.error) throw new Error(service + ": " + out.error)
        return out
    }
    function people() {
        system(() => {
            for (const name of ["JONES", "SMITH"]) organization(name, true)
            organization("CONSULTING", false)
            make("mantle.party.PartySetting", {
                partyId: id("JONES"),
                partySettingTypeId: "OrganizationTimeZone",
                settingValue: "America/Chicago"
            })
            for (const name of ["BOB", "CAROL", "SAM", "LEO", "GUS", "PAT", "ADA"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("LEO", "JONES", "Child", "CHILD")
            joins("GUS", "JONES", "Guest", "GUEST")
            joins("CAROL", "SMITH", "Member", "ORGANIZER")
            make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id("PAT"), fromDate: 0})
            make("moqui.security.UserGroupMember", {userGroupId: "ADMIN", userId: id("ADA"), fromDate: 0})
        })
        const householdPartyId = id("JONES")
        for (const [name, appKey] of [
            ["SAM", "HomeAndAuto"],
            ["GUS", "Chores"]
        ])
            as("BOB", "ironstone.home.AccessServices.store#MemberApp", {
                householdPartyId,
                householdMemberId: memberId(name, "JONES"),
                appKey,
                on: true
            })
        const home = rows(FACILITY, {ownerPartyId: householdPartyId})[0].facilityId
        const place = placeName =>
            store("BOB", "mantle.facility.PlaceServices.store#Place", {placeName, kindEnumId: "FcTpRoom", parentFacilityId: home})
                .facilityId
        return {home, garage: place("Garage"), attic: place("Attic")}
    }
    return {people, inAuto, store, code, photo, ASSET, BOX}
}
;({belongings})
