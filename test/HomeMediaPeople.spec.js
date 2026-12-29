// Media in the pages of a household's people (plan/design-media.md §8): the step that says what a guest is invited to, what they reach, what is shared outside, and
// what somebody reads and answers who leaves with a folder of theirs in the household's library. The rules are mr-mantle's MediaPeople.spec.js. Bob Jones
// organizes Jones Household with Carol, and Sam is a child there.
// Run: ./moq test mr-home --spec HomeMediaPeople
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HMP", call, login, signedInAgo})
const {id, rows, system, organization, person, joins, doing, make} = kit
const {walk} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const HOME = id("JONES")
const {visit, invitation, adds, newAccount} = walk({...kit, login, logout, call, home: HOME})
const M = "mantle.media."
const L = M + "MediaLibraryServices."
const FILES = "org.moqui.resource.FileServices."
const asked = (name, service, parameters) =>
    doing(name, () => {
        ec.resource.script("component://mr-mantle/service/mantle/Access.js").enterHousehold(HOME)
        return ec.service.sync().name(service).parameters(parameters).call()
    })
const done = (...values) => {
    const out = asked(...values)
    if (out.error) throw new Error(out.error)
    return out
}
const at = {}

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            for (const name of ["BOB", "CAROL", "SAM"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            // what HOME's bundles of an organizer and a member have of Media
            for (const name of ["BOB", "CAROL"])
                for (const userPermissionId of ["MEDIA_LIBRARY_ADD", "MEDIA_SHARE_OUTSIDE"]) {
                    const held = {organizationPartyId: HOME, userId: id(name), userPermissionId}
                    if (!kit.open(rows("mantle.party.OrganizationPermission", held)).length)
                        make("mantle.party.OrganizationPermission", {...held, partyId: id(name), fromDate: 0})
                }
        })
        const library = {mediaKindEnumId: "MlkVideos", organizationPartyId: HOME, storage: "folder"}
        at.library = done("CAROL", L + "create#MediaLibrary", {...library, libraryName: "HMP Films"}).mediaLibraryId
        const {driveId} = done("CAROL", "org.moqui.resource.FileServices.ensure#PersonalDrive", {})
        const [{rootLocation}] = rows("moqui.resource.ResourceDrive", {driveId})
        const film = name => rootLocation + "/HMP tapes/" + name + " (1995).mkv"
        at.film = film("Heat")
        system(() => {
            for (const name of ["Heat", "Casino", "Se7en"]) ec.resource.getLocationReference(film(name)).putText(name)
            ec.resource.getLocationReference(rootLocation + "/HMP trip/Lake.mp4").putText("A trip")
        })
        at.personal = driveId
        at.source = done("CAROL", L + "add#MediaSource", {mediaLibraryId: at.library, driveId, path: "HMP tapes"}).mediaSourceId
        done("CAROL", L + "scan#MediaSource", {mediaSourceId: at.source})
    }
})

feature(
    "a guest is invited to a library on the step for that, reads it on the invitation, and their page has it until it is taken away",
    {
        when() {
            const who = {firstName: "Gus", lastName: "Jones", householdBundleId: "HOME_GUEST"}
            const {review, token} = adds("CAROL", {...who, things: ["Media library: HMP Films"], term: "HMP Films"})
            const said = invitation(token)
            const error = newAccount(token, "GUS")
            const [{partyId, userId}] = rows("moqui.security.UserAccount", {username: id("GUS")})
            const [{householdMemberId}] = rows("mantle.party.HouseholdMember", {partyId, organizationPartyId: HOME})
            return visit("CAROL", go => {
                const detail = "Household/People/MemberDetail"
                const page = go.page(detail, {householdMemberId})
                const [{mediaShareId}] = rows(M + "MediaShare", {mediaLibraryId: at.library, userId})
                const thingKey = "media:" + mediaShareId
                const taken = go.post(detail + "/endGuestThing", {householdMemberId, thingKey}).error || ""
                return {review, said, error, page, taken, left: go.page("Household/SharedOutside")}
            })
        },
        then({review, said, error, page, taken, left}) {
            ;[review, said, page].filter(text => !text.includes("HMP Films")) == []
            error == ""
            taken == ""
            left.includes("Gus Jones") && !left.includes("HMP Films")
        }
    }
)

feature("who leaves answers for each folder of theirs in a media library, and leaves copies where they choose so", {
    when() {
        const place = {householdPartyId: HOME}
        done("BOB", "mantle.party.HouseholdServices.make#SharedThings", {organizationPartyId: HOME})
        // a folder of Files with a film in it too
        const {audienceUserGroupId: sharedWithUserGroupId} = rows("mantle.party.HouseholdProfile", {organizationPartyId: HOME})[0]
        done("CAROL", FILES + "share#Resource", {driveId: at.personal, path: "HMP trip", sharedWithUserGroupId, permissionEnumId: "RspView"})
        const P = "ironstone.home.PeopleServices."
        const items = Array.from(done("CAROL", P + "find#LeavingItems", place).itemList)
        const item = items.find(row => row.appKey === "Media")
        const leaves = answers => asked("CAROL", P + "leave#Household", {...place, answers}).error || ""
        const page = visit("CAROL", go => go.page("Household/People/Leave"))
        const unanswered = leaves({})
        const left = leaves(Object.fromEntries(items.map(row => [row.answerKey, "copy"])))
        const {driveId} = rows("mantle.party.HouseholdProfile", {organizationPartyId: HOME})[0]
        const trip = done("BOB", FILES + "list#Folder", {driveId, path: "From CAROL Jones/HMP trip"}).fileList.length
        const kept = system(() => ec.resource.getLocationReference(at.film).getExists())
        const films = rows(M + "MediaItem", {mediaLibraryId: at.library})
        const opens = ({mediaItemId, mediaSourceId}) =>
            mediaSourceId !== at.source && done("BOB", M + "MediaAccessServices.get#MediaAccess", {mediaItemId}).level
        return {
            item: [item.title, item.text, ...Array.from(item.choices, choice => choice.key)],
            page,
            unanswered,
            left,
            kept,
            trip,
            levels: films.map(opens),
            status: rows(M + "MediaSource", {mediaSourceId: at.source})[0].statusId
        }
    },
    then(it) {
        it.item == ["HMP tapes", "A folder of yours in the media library HMP Films. Files: 3", "copy", "none"]
        it.page.includes("What you shared with one person by name stays until you end it.")
        it.unanswered.includes("ANSWERS_REQUIRED")
        it.left == ""
        it.kept == true
        it.trip == 1
        it.levels == [3, 3, 3]
        it.status == "MsoDisconnected"
    }
})
