// Shared outside, and the page of a guest (screen/Household/SharedOutside.xml, People/MemberDetail.xml; plan/design-core-apps.md §4.2, §4.7): what the
// pages show and end for who organizes a household, who lives there and a child. Who is told what is a rule of Mantle's (its HouseholdOutside.spec.js).
// Bob Jones organizes Jones Household, Carol Jones lives there, Sam is a child and Gus a guest. The links it leaves are opened by
// test/client/PublicPages.spec.js.
// Run: ./moq test mr-home --spec HomeShared
const {id, make, change, rows, system, organization, person, joins, memberId, doing, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HSH", call, login, signedInAgo})
const FILES = "org.moqui.resource.FileServices."
const HOME = id("JONES")
const hash = text => ec.user.singleUseCodeHash(text)
// a service as the person in the household's request
function by(name, service, parameters = {}) {
    const out = doing(name, () => {
        ec.resource.script("component://mr-mantle/service/mantle/Access.js").enterHousehold(HOME)
        return ec.service.sync().name(service).parameters(parameters).call()
    })
    if (out.error) throw new Error(name + " " + service + ": " + out.error)
    return out
}
// a page of the Household app as the person sees it in a terminal, or a post to one: {output, errors}
function page(name, path, parameters = {}, method = "get", mode = "tui") {
    login(id(name), PASSWORD)
    signedInAgo(0)
    try {
        const {output, errorMessages} = ec.screen
            .makeTest()
            .rootScreen("component://webroot/screen/webroot.xml")
            .renderMode(mode)
            .render("apps/Household/" + path, {lastStandalone: "true", householdPartyId: HOME, ...parameters}, method)
        return {output: String(output || ""), errors: Array.from(errorMessages || []).join()}
    } finally {
        ec.message.clearAll()
        for (const key of ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"])
            ec.user.context.remove(key)
        login("john.doe")
    }
}
const has = ({output}, texts) => texts.filter(text => output.includes(text)).join()

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            for (const name of ["BOB", "CAROL", "SAM", "GUS"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("GUS", "JONES", "Guest", "GUEST")
        })
        by("BOB", "mantle.party.HouseholdServices.make#SharedThings", {organizationPartyId: HOME})
        const {driveId, calendarId, chatRoomId} = rows("mantle.party.HouseholdProfile", {organizationPartyId: HOME})[0]
        // of the household: a folder, its calendar and its room, by links that the client spec knows
        by("BOB", FILES + "create#Folder", {driveId, name: "Reunion"})
        const {shareId} = by("BOB", FILES + "share#Resource", {driveId, path: "Reunion", isLink: "Y"})
        const {calendarShareId} = by("BOB", "mantle.work.CalendarServices.share#Calendar", {calendarId, publish: true})
        const {chatInviteLinkId} = by("BOB", "org.moqui.chat.ChatInviteServices.create#InviteLink", {chatRoomId})
        const {callLinkId} = by("CAROL", "org.moqui.call.CallServices.create#CallLink", {name: "Sunday call", chatRoomId})
        const {householdInvitationId} = by("BOB", "mantle.party.HouseholdInvitationServices.invite#Person", {
            organizationPartyId: HOME,
            firstName: "Dora",
            lastName: "Jones",
            memberKindEnumId: "HmkGuest",
            householdBundleId: "HOME_GUEST"
        })
        system(() => {
            change("mantle.party.HouseholdInvitation", {householdInvitationId, tokenHash: hash("hsh-client-invitation")})
            change("moqui.resource.ResourceShare", {resourceShareId: shareId, linkTokenHash: hash("hsh-client-file-link")})
            change("mantle.work.calendar.CalendarShare", {calendarShareId, publishToken: "hsh-client-calendar-link"})
            change("moqui.chat.ChatInviteLink", {chatInviteLinkId, tokenHash: hash("hsh-client-room-link")})
            change("moqui.call.CallLink", {callLinkId, tokenHash: hash("hsh-client-call-link")})
        })
        // and of Carol's own a folder that is a surprise, by a link and for the guest
        const own = by("CAROL", FILES + "ensure#PersonalDrive").driveId
        by("CAROL", FILES + "create#Folder", {driveId: own, name: "Surprise"})
        by("CAROL", FILES + "share#Resource", {driveId: own, path: "Surprise", isLink: "Y"})
        for (const [name, share] of [
            ["CAROL", {driveId: own, path: "Surprise"}],
            ["BOB", {driveId, path: "Reunion"}]
        ])
            by(name, FILES + "share#Resource", {...share, sharedWithUserId: id("GUS")})
    }
})

feature("the page has the household's for who organizes it, everybody's own, and the guests with what each has", {
    when() {
        const [bob, carol, sam] = ["BOB", "CAROL", "SAM"].map(name => page(name, "SharedOutside"))
        return {bob, carol, sam, guest: page("GUS", "SharedOutside")}
    },
    then({bob, carol, sam, guest}) {
        const texts = [
            "Reunion",
            "Sunday call",
            "Surprise",
            "Link into a chat room",
            "Link to a calendar",
            "GUS Jones",
            "You organize the household"
        ]
        bob.errors + carol.errors + sam.errors == ""
        has(bob, texts) == "Reunion,Sunday call,Link into a chat room,Link to a calendar,GUS Jones,You organize the household"
        bob.output.includes("CAROL Jones ends it, in Comms under Calls") == true
        has(carol, texts) == "Sunday call,Surprise,GUS Jones"
        has(sam, texts) == "GUS Jones"
        sam.output.includes("Nothing is shared outside.") == true
        // a guest has no Household app
        has(guest, texts) == ""
    }
})

feature("a guest's page has what they reach and their last day, and each thing is taken away there", {
    when() {
        const householdMemberId = memberId("GUS", "JONES")
        const shown = name => page(name, "People/MemberDetail", {householdMemberId})
        const [bob, carol, sam] = ["BOB", "CAROL", "SAM"].map(shown)
        const share = () => rows("moqui.resource.ResourceShare", {userId: id("GUS"), createdByUserId: id("BOB")})[0]
        const thingKey = "file:" + share().resourceShareId
        const refused = page("CAROL", "People/MemberDetail/endGuestThing", {householdMemberId, thingKey}, "post").errors
        const kept = share().revokedDate == null
        const ended = page("BOB", "People/MemberDetail/endGuestThing", {householdMemberId, thingKey}, "post").errors
        const untilDay = ec.l10n.format(new Date(Date.now() + 5 * 86400000), "yyyy-MM-dd")
        const saved = page("CAROL", "People/MemberDetail/saveLastDay", {householdMemberId, untilDay}, "post").errors
        const isOver = share().revokedDate != null
        return {bob, carol, sam, refused, kept, ended, isOver, saved, after: shown("BOB")}
    },
    then({bob, carol, sam, refused, kept, ended, isOver, saved, after}) {
        const texts = ["What they reach", "Folder", "Reunion", "Surprise", "Give them a last day"]
        has(bob, texts) == "What they reach,Folder,Reunion,Give them a last day"
        has(carol, texts) == "What they reach,Folder,Surprise,Give them a last day"
        has(sam, texts) == "What they reach"
        refused.includes("RECORD_UNAVAILABLE") == true && kept == true
        ended + saved == ""
        isOver == true
        has(after, texts.concat("Change their last day", "Guest until")) == "What they reach,Change their last day,Guest until"
        // the same day for who is in a zone behind that of the server
        const {lastDayText} = ec.resource.script("component://mr-home/service/ironstone/home/Words.js")
        lastDayText("2049-08-31") == "Aug 31, 2049"
    }
})
