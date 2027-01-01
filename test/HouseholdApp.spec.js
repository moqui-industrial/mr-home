// The Household app (service/ironstone/home/People.js, SetUp.js, screen/Household; plan/design-core-apps.md §4): Bob organizes the Jones
// household with Carol, the child Sam and a guest, Dan; Pat runs the server. The rules of a household are Mantle's Household*.spec.js.
// Run: ./moq test mr-home --spec HouseholdApp
const P = "ironstone.home.PeopleServices."
const U = "ironstone.home.SetUpServices."
const {id, make, change, rows, system, organization, person, joins, memberId, doing, as, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HHP", call, login, signedInAgo})
const People = () => ec.resource.script("component://mr-home/service/ironstone/home/People.js")
const list = value => Array.from(value || [])

const JONES = {householdPartyId: id("JONES")}
const personOf = (by, name) => as(by, P + "get#Person", {...JONES, householdMemberId: memberId(name, "JONES")})
const kinds = by => list(as(by, P + "get#StartOptions", JONES).optionList).map(option => option.householdBundleId.replace("HOME_", ""))
const settled = name => ["hand", "by itself"].flatMap(how => rows("moqui.basic.EnumerationType", {description: "Settled " + id(name) + " " + how}))
// One session of a person at the pages of Household, as their browser is
function visit(name, steps) {
    login(id(name), PASSWORD)
    signedInAgo(0)
    const test = screenTest("apps")
    try {
        return steps((path, parameters = {}, method = "get") => test.render("Household" + path, {...JONES, ...parameters}, method))
    } finally {
        ec.message.clearErrors()
        login("john.doe")
    }
}
// While a child may change addresses on the map with Maps, as the bundles of a later app have it
const PLACES = {householdBundleId: "HOME_CHILD", userPermissionId: "PARTY_LOCATION_EDIT"}
function withPlaces(body) {
    system(() => make("mantle.party.HouseholdBundlePermission", {...PLACES, appKey: "maps", isOptional: "N"}))
    try {
        return body()
    } finally {
        system(() => call("delete#mantle.party.HouseholdBundlePermission", PLACES))
    }
}
// the place for services that ask an app's own, which the list of HOME's apps gives in time
const APPS = [{key: "Test", leaving: {find: "ironstone.hometest.HomeTestServices.find#LeavingItems", settle: "ironstone.hometest.HomeTestServices.settle#LeavingItems"}}]
const inOne = body => ec.transaction.runRequireNew(null, null, body)
const leaves = (name, answers) => doing(name, () => People().leave({...JONES, answers}, APPS)).error || ""

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            // the starting bundles that Mantle's specs made in this database, which have ended, are none to choose here
            for (const {householdBundleId} of rows("mantle.party.HouseholdBundle", {}).filter(row => !row.householdBundleId.startsWith("HOME_")))
                change("mantle.party.HouseholdBundle", {householdBundleId, memberKindEnumId: null, isExtra: "N"})
            organization("JONES", true)
            for (const name of ["BOB", "CAROL", "SAM", "DAN", "PAT", "ERIN"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("DAN", "JONES", "Guest", "GUEST")
            // Carol looks after the money, and Bob helps Sam sign in
            make("mantle.party.OrganizationPermission", {organizationPartyId: id("JONES"), userId: id("CAROL"), partyId: id("CAROL"), userPermissionId: "PERSONAL_FINANCE_MANAGE", fromDate: 0})
            change("mantle.party.HouseholdMember", {householdMemberId: memberId("SAM", "JONES"), managesSignIn: "Y"})
            make("moqui.security.UserGroupMember", {userId: id("PAT"), userGroupId: "ADMIN", fromDate: 0})
            // the launcher's group without a household, as an administrator would give it
            make("moqui.security.UserGroupMember", {userId: id("ERIN"), userGroupId: "HOME_HOUSEHOLD", fromDate: 0})
        })
    }
})

feature("a person's page has what an organizer may change, for another member only who they are, and one's own what one may do", {
    when() {
        return {organizer: personOf("BOB", "SAM"), other: personOf("CAROL", "SAM"), own: as("CAROL", P + "get#Person", JONES), child: as("SAM", P + "get#Person", JONES)}
    },
    then(it) {
        const app = (found, key) => list(found.appList).find(row => row.appKey === key)
        it.organizer.person.kind == "Child"
        it.organizer.person.canEnd == true
        app(it.organizer, "HomeComms").canSwitch == true
        // on for everyone
        app(it.organizer, "Today").canSwitch == false
        list(it.other.appList).length == 0
        list(it.other.permissionList).length == 0
        it.other.signInHelp == null
        it.other.person.canEnd == false
        app(it.own, "HomeComms").canSwitch == false
        it.own.person.canLeave == true
        it.child.person.canLeave == false
        list(it.own.changeList).length == 0
    }
})

feature("a change of what somebody is says first what changes", {
    when() {
        const options = list(personOf("BOB", "SAM").changeList)
        const carol = personOf("BOB", "CAROL")
        const asks = found => list(found).filter(row => row.asksWho).map(row => row.userPermissionId || row.householdBundleId).sort().join()
        return {
            // an ordinary right is given, and a kind changed, without a recent sign-in; an organizer's right and the money's are not
            asks: [asks(carol.permissionList), asks(as("BOB", P + "get#Person", JONES).permissionList), asks(carol.changeList), asks(options)],
            bundles: options.map(option => option.householdBundleId).join(),
            member: list(options[0].lines),
            guest: list(carol.changeList).find(option => option.memberKindEnumId === "HmkGuest").lines.join(" ")
        }
    },
    then(it) {
        // a child grows up, to a member or an organizer
        it.bundles == "HOME_MEMBER,HOME_ORGANIZER"
        it.member[0] == "SAM Jones will be a member of the household."
        it.member.some(line => line.startsWith("They can also: invite guests")) == true
        it.member.includes("What they keep to themselves stays theirs alone.") == true
        it.member.some(line => line.startsWith("Their account has no email address.")) == true
        it.guest.includes("They can no longer:") == true
        // what was added beside the start ends too where a guest may not have it
        it.guest.includes("look after the household's money") == true
        it.asks.join() == ",PERSONAL_FINANCE_MANAGE,HOME_ORGANIZER,HOME_ORGANIZER"
        it.guest.includes("Turned off: Maps; Media; Chores; Home & Auto; Home Lab; Household.") == true
    }
})

feature("a person gives what they may give: an organizer any start, a member a guest's, a child none", {
    expect() {
        kinds("BOB").join() == "ORGANIZER,MEMBER,CHILD,GUEST"
        kinds("CAROL").join() == "GUEST"
        kinds("SAM").join() == ""
    }
})

feature("a child is added in steps, with one summary, and has a sign-in by a link that is shown once", {
    when() {
        return visit("BOB", go => {
            const bad = go("/People/AddPerson/Who/who", {firstName: "Lou", householdBundleId: "HOME_NONE"}, "post").errorMessages.join()
            go("/People/AddPerson/Who/who", {firstName: "Lou", lastName: "Jones", householdBundleId: "HOME_CHILD"}, "post")
            go("/People/AddPerson/SignIn/signIn", {how: "link"}, "post")
            const review = String(go("/People/AddPerson/Review.tui").output)
            const none = rows("mantle.party.HouseholdInvitation", {organizationPartyId: id("JONES")}).length
            const added = go("/People/AddPerson/Review/add", {}, "post").errorMessages.join()
            const shown = String(go("/Invitations.tui").output)
            return {bad, review, none, added, shown, again: String(go("/Invitations.tui").output)}
        })
    },
    then(it) {
        it.bad == "Say what they will be"
        it.review.includes("Adds a child, Lou Jones, to JONES HHP with Today, Commons, Comms, Maps, Media, Chores, Home Lab, Household.") == true
        it.review.includes("You get a link to hand over. Lou Jones chooses the password.") == true
        it.none == 0
        it.added == ""
        /\/h\/[\w-]{20,}/.test(it.shown) == true
        it.again.includes("Lou Jones") == true
        /\/h\/[\w-]{20,}/.test(it.again) == false
    }
})

feature("somebody without a sign-in is there from the start, and gets one later; a guest needs one", {
    when() {
        const add = (bundle, how, more = {}) => as("BOB", P + "add#Person", {...JONES, firstName: "Max", lastName: "Jones", householdBundleId: "HOME_" + bundle, how, ...more})
        const {householdMemberId} = add("MEMBER", "none")
        const before = as("BOB", P + "get#Person", {...JONES, householdMemberId}).person
        const given = add(null, "link", {householdMemberId})
        return {before, given, after: as("BOB", P + "get#Person", {...JONES, householdMemberId}).person, guest: add("GUEST", "none").error}
    },
    then(it) {
        it.before.hasAccount == false
        it.before.canGiveSignIn == true
        it.given.link.name == "Max Jones"
        it.given.link.invitationUrl.includes("/h/") == true
        it.after.hasInvitation == true
        it.after.canGiveSignIn == false
        it.guest.includes("SIGN_IN_REQUIRED") == true
    }
})

feature("where a person changed, or their invitation ran out, they are invited anew from their page", {
    when() {
        const place = () => rows("mantle.party.HouseholdMember", {organizationPartyId: id("JONES")}).find(row => row.thruDate == null && rows("mantle.party.Person", {partyId: row.partyId})[0].firstName === "Max")
        const page = () => as("BOB", P + "get#Person", {...JONES, householdMemberId: place().householdMemberId})
        const invite = () => as("BOB", P + "add#Person", {...JONES, householdMemberId: place().householdMemberId, how: "link"})
        const waiting = () => rows("mantle.party.HouseholdInvitation", {partyId: place().partyId, statusId: "HinvWaiting"})
        const told = list(page().changeList)[0].lines.join(" ")
        as("BOB", "mantle.party.HouseholdServices.change#MemberKind", {organizationPartyId: id("JONES"), householdMemberId: place().householdMemberId, memberKindEnumId: "HmkMember", householdBundleId: "HOME_ORGANIZER"})
        const changed = page().person
        const again = invite()
        system(() => change("mantle.party.HouseholdInvitation", {householdInvitationId: waiting()[0].householdInvitationId, expireDate: 1000}))
        const late = page().person
        return {told, changed, again, late, last: invite(), open: waiting().length}
    },
    then(it) {
        it.told.includes("The invitation that waits for them ends with this.") == true
        it.changed.canGiveSignIn == true
        it.changed.invitationText == null
        !!it.again.link.invitationUrl == true
        it.late.canGiveSignIn == true
        it.late.invitationText == "The invitation for them ran out. Give them a new one."
        !!it.last.link.invitationUrl == true
        it.open == 1
    }
})

feature("a child's sign-in code is shown on that child's page alone, once", {
    when() {
        const householdMemberId = memberId("SAM", "JONES")
        return withPlaces(() => {
            const other = as("BOB", P + "add#Person", {...JONES, firstName: "Mia", householdBundleId: "HOME_CHILD", how: "none"}).householdMemberId
            return visit("BOB", go => {
                const made = go("/People/MemberDetail/makeCode", {householdMemberId}, "post").errorMessages.join()
                const page = of => String(go("/People/MemberDetail.tui", {householdMemberId: of}).output)
                const shows = of => page(of).includes("Sign-in code for")
                const mia = page(other)
                return {made, mia, other: mia.includes("Sign-in code for"), own: shows(householdMemberId), again: shows(householdMemberId)}
            })
        })
    },
    then(it) {
        it.made == ""
        it.other == false
        it.own == true
        it.again == false
        // what an app that is on brings, also to who has no sign-in yet
        it.mia.includes("With it they can: change addresses on the map.") == true
    }
})

feature("a person gives their own account an address to make a new password by, which the others are not told", {
    when() {
        const save = (name, emailAddress) => as(name, P + "store#OwnEmail", {emailAddress}).error || ""
        const own = name => as(name, P + "get#Person", JONES).about.accountEmailAddress
        return {
            none: save("CAROL", " "),
            saved: save("CAROL", "carol.hhp@example.com"),
            taken: save("SAM", "Carol.HHP@example.com"),
            carol: own("CAROL"),
            sam: own("SAM"),
            told: Object.keys(personOf("BOB", "CAROL").about).join()
        }
    },
    then(it) {
        it.none.includes("ADDRESS_REQUIRED") == true
        it.saved == ""
        it.taken.includes("ADDRESS_UNAVAILABLE") == true
        it.taken.includes(id("CAROL")) == false
        it.carol == "carol.hhp@example.com"
        it.sam == null
        it.told == ""
    }
})

feature("what a page or a form is about is what it says, and not what the root knows of the person", {
    when() {
        const householdMemberId = memberId("SAM", "JONES")
        return withPlaces(() => visit("BOB", go => {
            const refused = go("/People/MemberDetail/switchApp", {householdMemberId, appKey: "maps", on: "N"}, "post").errorMessages.join()
            const saved = go("/Settings/saveHousehold", {newName: "JONES HHP", timeZone: "America/Denver", locale: "es", unitSystemEnumId: "HusUsCustomary"}, "post").errorMessages.join()
            return {refused, saved, shown: go("/People/MemberDetail.qvt", {householdMemberId})}
        }))
    },
    then(it) {
        it.refused == ""
        it.saved == ""
        list(personOf("BOB", "SAM").appList).find(row => row.appKey === "maps").on == false
        list(as("BOB", P + "get#Person", JONES).appList).find(row => row.appKey === "maps").on == true
        const profile = rows("mantle.party.HouseholdProfile", {organizationPartyId: id("JONES")})[0]
        [profile.timeZone, profile.locale, profile.unitSystemEnumId].join() == "America/Denver,es,HusUsCustomary"
        it.shown.assertContains("SAM Jones")
        it.shown.assertContains("End their place")
        it.shown.assertContains("With it they can: change addresses on the map.")
        it.shown.assertContains("Leave this household") == false
    }
})

feature("what comes with an app is said where the app is turned on, where a person is added and where they change, and is theirs with it", {
    when() {
        return withPlaces(() => {
            const maps = found => list(found.appList).find(row => row.appKey === "maps")
            const option = list(as("BOB", P + "get#StartOptions", JONES).optionList).find(row => row.householdBundleId === "HOME_CHILD")
            const turn = on => as("BOB", "ironstone.home.AccessServices.store#MemberApp", {...JONES, householdMemberId: memberId("SAM", "JONES"), appKey: "maps", on}, 60).error || ""
            const can = () => list(as("SAM", P + "get#Person", JONES).permissionList).filter(row => row.on).map(row => row.userPermissionId).includes("PARTY_LOCATION_EDIT")
            const said = turn(true)
            const own = as("SAM", P + "get#Person", JONES)
            const has = can()
            const grown = list(personOf("BOB", "SAM").changeList)[0].lines.join(" ")
            const off = turn(false)
            const after = can()
            const byHand = on =>
                as("BOB", "ironstone.home.AccessServices.store#MemberCapability", {...JONES, householdMemberId: memberId("SAM", "JONES"), userPermissionId: PLACES.userPermissionId, on}).error || ""
            const given = byHand(true)
            const pages = visit("BOB", go => ["qvt", "tui"].map(mode => String(go("/Access." + mode, {appKey: "maps"}).output)))
            return {option, pages, said, own: [maps(own).withText, has], grown, off, after, given: given + byHand(false)}
        })
    },
    then(it) {
        list(it.option.permissions).includes("PARTY_LOCATION_EDIT") == true
        it.pages[0].includes("What somebody can do with Maps, Chores, Home &amp; Auto is on their own page. It comes and ends with the app, but what was given to them by hand stays.") == true
        it.pages.every(page => page.includes("With it they can: change addresses on the map.")) == true
        it.pages.every(page => page.includes("What was given to them by hand stays when it is turned off: change addresses on the map.")) == true
        it.said + it.off + it.given == ""
        it.own.join() == "With it you can: change addresses on the map.,true"
        // a member has it by their own start, with or without the app
        it.grown.includes("change addresses on the map") == false
        it.after == false
    }
})

feature("the household's own record is changed by who may change its settings there, wherever a page offers that", {
    when() {
        const asked = () => call("ironstone.commons.ContactServices.check#ContactAccess", {partyId: id("JONES")})
        const may = name => doing(name, () => ec.resource.script("component://mr-mantle/service/mantle/Access.js").inHousehold(id("JONES"), asked)).canEdit
        return {bob: may("BOB"), carol: may("CAROL")}
    },
    then(it) {
        it.bob == true
        it.carol == false
    }
})

feature("who leaves says first what becomes of each thing of theirs that belongs to the household, and nobody else reads of it", {
    when() {
        const refused = leaves("CAROL", {})
        const wrong = leaves("CAROL", {"Test.purse": "burn"})
        const stays = !!memberId("CAROL", "JONES")
        const left = leaves("CAROL", {"Test.purse": "hand"})
        const last = leaves("BOB", {"Test.purse": "hand"})
        return {refused, wrong, stays, left, last, none: list(as("BOB", P + "find#LeavingItems", JONES).itemList).length}
    },
    then(it) {
        it.refused.includes("ANSWERS_REQUIRED") == true
        it.wrong.includes("ANSWERS_REQUIRED") == true
        it.stays == true
        it.left == ""
        memberId("CAROL", "JONES") == undefined
        settled("CAROL").map(row => row.description).join() == "Settled " + id("CAROL") + " hand"
        // nothing is done for who may not leave
        it.last.includes("LAST_ORGANIZER") == true
        settled("BOB").length == 0
        it.none == 0
    }
})

feature("who leaves their only household comes to a page that opens for them", {
    when() {
        system(() => joins("CAROL", "JONES", "Member", "MEMBER"))
        return visit("CAROL", go => {
            const left = go("/People/Leave/leave", {}, "post")
            const page = screenTest("apps").render("Today/Home/day", {}, "get")
            return {left, page}
        })
    },
    then(it) {
        it.left.errorMessages.length == 0
        memberId("CAROL", "JONES") == undefined
        String(it.left.header("Location") || it.left.header("X-Redirect-To") || it.left.output).endsWith("/apps/Today") == true
        it.page.errorMessages.length == 0
        JSON.parse(it.page.output).notice == "none"
    }
})

feature("where an organizer ends a place, each app does as it does by itself", {
    when() {
        const householdMemberId = memberId("DAN", "JONES")
        return doing("BOB", () => inOne(() => People().end({...JONES, householdMemberId, endReason: "The visit is over"}, APPS)))
    },
    then(it) {
        // nor is the organizer told that there was anything
        Object.keys(it).length == 0
        memberId("DAN", "JONES") == undefined
        settled("DAN").map(row => row.description).join() == "Settled " + id("DAN") + " by itself"
    }
})

feature("the household's people read who runs the server, by name", {
    when() {
        return {sam: list(as("SAM", P + "find#ServerPeople", JONES).nameList), out: as("ERIN", P + "find#ServerPeople", JONES).error}
    },
    then(it) {
        it.sam.includes("PAT Jones") == true
        it.sam.includes("BOB Jones") == false
        it.out.includes("RECORD_UNAVAILABLE") == true
    }
})

// who runs the server has a grant on the set-up page alone
const atSetUp = (by, service, parameters) => doing(by, () => ec.service.sync().name(U + service).parameters(parameters).call(), 0, by === "PAT" ? "Household/SetUp" : "Household")
const newHome = (by, more) => atSetUp(by, "create#Household", {householdName: "Lake HHP", timeZone: "America/Denver", ...more})
feature("who runs the server makes a household and invites who organizes it; a part that fails is named, and the rest is there", {
    when() {
        const other = {organizer: "other", firstName: "Erin", lastName: "Jones", how: "link", baseUrl: "https://home.example.com"}
        const refused = newHome("BOB", other).error
        const made = newHome("PAT", {...other, city: "Provo", countryGeoId: "NONE_SUCH"})
        const waits = name => list(atSetUp(name, "get#SetUp", {}).waitingList).find(home => home.name === "Lake HHP")
        return {refused, made, waits: waits("PAT"), others: list(atSetUp("BOB", "get#SetUp", JONES).waitingList).length, twice: newHome("PAT", other).error}
    },
    then(it) {
        it.refused.includes("PERMISSION_DENIED") == true
        !!it.made.organizationPartyId == true
        list(it.made.failures).length == 1
        it.made.failures[0].startsWith("The address was not saved: ") == true
        it.made.link.invitationUrl.startsWith("https://home.example.com/h/") == true
        it.waits.invitation.name == "Erin Jones"
        it.others == 0
        it.twice.includes("HOUSEHOLD_WAITS") == true
        // they have no place in it
        rows("mantle.party.HouseholdMember", {organizationPartyId: it.made.organizationPartyId}).length == 0
    }
})

feature("the set-up page is for who runs the server, in no household too; the first organizer goes on with it there", {
    when() {
        const shown = visit("PAT", go => go("/SetUp.tui", {householdPartyId: ""}))
        const elsewhere = visit("PAT", go => go("/People/List.tui", {householdPartyId: ""})).errorMessages.join()
        const made = newHome("PAT", {householdName: "Cabin HHP", organizer: "self", address1: "3 Lake Rd", city: "Provo", countryGeoId: "USA"})
        const own = atSetUp("PAT", "get#SetUp", {householdPartyId: made.organizationPartyId})
        return {shown, elsewhere, made, own}
    },
    then(it) {
        it.shown.errorMessages.length == 0
        it.shown.assertContains("Make the household")
        it.elsewhere != ""
        list(it.made.failures).length == 0
        it.own.isOrganizer == true
        // Home & Auto made its home as they joined, before there was an address
        rows("mantle.facility.Facility", {ownerPartyId: it.made.organizationPartyId})
            .flatMap(({facilityId}) => rows("mantle.facility.FacilityContactMech", {facilityId}))
            .map(({contactMechId}) => rows("mantle.party.contact.PostalAddress", {contactMechId})[0].address1) == ["3 Lake Rd"]
        list(it.own.thingList).every(thing => thing.ready) == true
        list(it.own.adultList).map(adult => adult.name).join() == "PAT Jones"
        list(it.own.moneyNames).length == 0
    }
})

feature("a notice of a household leads to the page of what it tells, of that household", {
    when() {
        const link = (topic, message) => ec.makeNotificationMessage().topic(topic).userIds([id("BOB")]).message({organizationPartyId: id("JONES"), householdName: "JONES", memberName: "Lou", ...message}).send().getLink()
        return {joined: link("HouseholdJoined", {householdMemberId: "M1"}), waits: link("HouseholdInvitation", {}), help: link("HouseholdInvitation", {householdMemberId: "M1"})}
    },
    then(it) {
        const page = "/qapps/Household/People/MemberDetail?householdPartyId=" + id("JONES") + "&householdMemberId=M1"
        it.joined == page
        it.waits == "/qapps/Household/Invitations?householdPartyId=" + id("JONES")
        it.help == page
    }
})

feature("an organizer trusts a guest's household in the settings, which say what opens, and the others read which", {
    when() {
        system(() => {
            organization("GRANS", true)
            organization("JIMS", true)
            for (const name of ["GRAN", "KIM"]) person(name, true)
            joins("GRAN", "GRANS", "Member", "MEMBER")
            joins("KIM", "JIMS", "Guest", "GUEST")
            joins("GRAN", "JONES", "Guest", "GUEST")
            const householdMemberId = joins("KIM", "JONES", "Child", "CHILD")
            for (const row of rows("mantle.party.HouseholdMemberApp", {householdMemberId, appKey: "Media"})) row.setAll({thruDate: new Date(Date.now() - 1000)}).update()
        })
        const offered = visit("BOB", go => String(go("/Settings.tui").output))
        const {lineList, error} = as("BOB", P + "trust#Household", {...JONES, trustedPartyId: id("GRANS")})
        // where the child is a guest: what is shared with them opens, and nothing is said of sharing there, which that household allows
        const visited = list(as("BOB", P + "trust#Household", {...JONES, trustedPartyId: id("JIMS")}).lineList)
        return {offered, lines: list(lineList), visited, error, read: visit("KIM", go => String(go("/Settings.tui").output))}
    },
    then({offered, lines, visited, error, read}) {
        visited.length == 2 && /^KIM Jones and the people of .+ can now write to each other and call/.test(visited[0])
        /^KIM Jones can now open what people of .+ share\.$/.test(visited[1])
        offered.includes("GRAN Jones's household") && offered.includes("trustHousehold")
        error == undefined
        lines[0] == "KIM Jones can now open what GRAN Jones shares."
        lines[1].startsWith("GRAN Jones can now see what is shared with them from the own library of ")
        // a child reads it, with no button
        read.includes("GRAN Jones's household") && !read.includes("endTrust")
    }
})
