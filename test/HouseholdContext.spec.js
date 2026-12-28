// The household a page of HOME is of (service/ironstone/home/HouseholdContext.js, screen/Shared/HouseholdRoot.js; plan/design-core-apps.md
// §3.4): Bob and Carol Jones are in the Jones household, Carol in Smith too, and Fay in none.
// Run: ./moq test mr-home --spec HouseholdContext
const S = "ironstone.home.ContextServices."
const {id, make, change, rows, system, organization, person, joins, memberId, as, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HHC", call, login, signedInAgo})
const Access = () => ec.resource.script("component://mr-mantle/service/mantle/Access.js")

const context = (name, parameters = {}) => as(name, S + "get#HouseholdContext", parameters)
const brief = out => [out.householdPartyId?.replace("HHC_", "") || "-", out.notice || "ok"].join(" ")
// a page of the Household root as the person, in the mode of the web client
function page(name, path, parameters = {}, method = "get") {
    login(id(name), PASSWORD)
    try {
        return screenTest("apps").render("Household" + path, parameters, method)
    } finally {
        ec.message.clearErrors()
        login("john.doe")
    }
}
// the last choice of the person
const preference = (name, preferenceKey) =>
    rows("moqui.security.UserPreference", {userId: id(name), preferenceKey})[0]?.preferenceValue
const chosen = name => preference(name, "home.household")

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            organization("SMITH", true)
            for (const name of ["BOB", "CAROL", "FAY"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("CAROL", "SMITH", "Guest", "GUEST")
            change("mantle.party.HouseholdProfile", {organizationPartyId: id("JONES"), timeZone: "America/Denver", pictureLocation: "dbresource://household/jones.png"})
            // the launcher's group without a household, as an administrator would give it
            make("moqui.security.UserGroupMember", {userId: id("FAY"), userGroupId: "HOME_HOUSEHOLD", fromDate: 0})
        })
    }
})

feature("a page is of the only household of a person, and says what they have there", {
    when() {
        return context("BOB", {appKey: "HomeLab"})
    },
    then(it) {
        brief(it) == "JONES ok"
        it.householdName == "JONES HHC"
        it.hasPicture == true
        it.experience == "standard"
        it.householdMemberId == memberId("BOB", "JONES")
        it.appOn == true
        Array.from(it.capabilities).includes("HOUSEHOLD_ACCESS_MANAGE") == true
        it.timeZone == "America/Denver"
    }
})

feature("of several it is the one asked for, else the one last chosen, else the page asks", {
    when() {
        const none = brief(context("CAROL"))
        const asked = context("CAROL", {householdPartyId: id("SMITH"), appKey: "Household"})
        as("CAROL", S + "set#Household", {householdPartyId: id("JONES")})
        return {none, asked, last: brief(context("CAROL")), other: brief(context("CAROL", {householdPartyId: id("SMITH")}))}
    },
    then(it) {
        it.none == "- choose"
        // a guest there, for whom the app is off
        brief(it.asked) == "SMITH appOff"
        it.asked.experience == "guest"
        it.last == "JONES ok"
        it.other == "SMITH ok"
        chosen("CAROL") == id("JONES")
    }
})

feature("one that is not theirs gives none, and is not kept as a choice", {
    when() {
        return {asked: context("BOB", {householdPartyId: id("SMITH")}), kept: as("BOB", S + "set#Household", {householdPartyId: id("SMITH")})}
    },
    then(it) {
        brief(it.asked) == "- unavailable"
        Array.from(it.asked.capabilities).length == 0
        Array.from(it.asked.households, home => home.householdPartyId).join() == id("JONES")
        it.kept.error.includes("RECORD_UNAVAILABLE") == true
        chosen("BOB") == undefined
    }
})

feature("the request is in the mode of the household, or in HOME with none", {
    when() {
        const mode = (name, parameters) => {
            login(id(name), PASSWORD)
            try {
                ec.service.sync().name(S + "get#HouseholdContext").parameters(parameters).disableAuthz().call()
                return [Access().household(), Access().has("HOUSEHOLD_VIEW"), ec.user.context.scopeMode?.userId === id(name)].join()
            } finally {
                for (const key of ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"])
                    ec.user.context.remove(key)
                login("john.doe")
            }
        }
        return {bob: mode("BOB", {}), fay: mode("FAY", {}), other: mode("BOB", {householdPartyId: id("SMITH")})}
    },
    then(it) {
        it.bob == id("JONES") + ",true,true"
        it.fay == ",false,true"
        it.other == ",false,true"
    }
})

feature("the people of the household are listed to a member", {
    when() {
        return page("CAROL", "/People/List.qvt", {householdPartyId: id("JONES")})
    },
    then(shown) {
        shown.errorMessages.length == 0
        ["JONES HHC", "BOB Jones", "Organizer", "CAROL Jones (you)"].filter(text => !shown.assertContains(text)).join() == ""
    }
})

feature("a page with nothing to open goes to one that says why, and offers the households there are", {
    when() {
        const sent = (name, parameters) => String(page(name, "/People/List.qvt", parameters).header("X-Redirect-To")).replace(/^.*\/Household\//, "")
        return {
            none: sent("FAY", {}),
            off: sent("CAROL", {householdPartyId: id("SMITH")}),
            other: sent("BOB", {householdPartyId: id("SMITH")}),
            said: page("FAY", "/HouseholdChoice.qvt"),
            offered: page("CAROL", "/HouseholdChoice.qvt", {householdPartyId: id("SMITH")})
        }
    },
    then(it) {
        it.none == "HouseholdChoice"
        it.off == "HouseholdChoice?householdPartyId=" + id("SMITH")
        it.other == "HouseholdChoice?why=unavailable"
        it.said.assertContains("You are in no household on this server now")
        it.offered.assertContains("Household is not turned on for you in SMITH HHC")
        it.offered.assertContains("JONES HHC")
    }
})

feature("what a page of an app sends is refused as the page is where the app is off, and done where it is on", {
    when() {
        const note = home => page("CAROL", "/HomeTest/note", {householdPartyId: id(home)}, "post").errorMessages.join()
        return {off: note("SMITH"), kept: preference("CAROL", "home.test.note"), on: note("JONES")}
    },
    then(it) {
        it.off == "Household is not turned on for you in SMITH HHC. An organizer can turn it on."
        it.kept == undefined
        it.on == ""
        preference("CAROL", "home.test.note") == id("JONES")
    }
})

feature("a choice is a write of the page's own household, and one that names none is refused", {
    when() {
        const choose = parameters => page("CAROL", "/HouseholdChoice/chooseHousehold", {toHouseholdPartyId: id("SMITH"), ...parameters}, "post")
        const refused = choose({})
        const before = chosen("CAROL")
        const done = choose({householdPartyId: id("JONES")})
        return {refused, before, done}
    },
    then(it) {
        it.before == id("JONES")
        chosen("CAROL") == id("SMITH")
        it.done.errorMessages.length == 0
    }
})
