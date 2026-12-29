// What is allowed to a child's account from outside and around it (service/ironstone/home/ChildAccount.js; plan/design-core-apps.md §4.7, §11.2): who sees the
// switches, who sets them, that links are one switch, and what the child is told. Bob Jones organizes the Jones household, which keeps the sign-in of
// the child Sam; Carol lives there; Erin organizes Smith, where Sam is a child too. What each switch does is in mr-moqui's GuardedPolicy.spec.js and
// mr-mantle's HouseholdLinks.spec.js.
// Run: ./moq test mr-home --spec HomeChildSwitches
const {id, rows, open, system, organization, person, joins, memberId, as, change, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HCS", call, login, signedInAgo})
const S = "ironstone.home.ChildAccountServices."
const LINK = "HOUSEHOLD_LINK_SHARE"
const COMPANY = "hcs-company"
const KEYS = ["links", "sites", "mail", "calls", "agents"]
const place = (name, home) => ({householdPartyId: id(home), householdMemberId: memberId(name, home)})
const seen = (by, home = "JONES", name = "SAM") => as(by, S + "get#ChildSwitches", place(name, home))
const states = found =>
    Array.from(found.switchList || [], row => row.switchKey + (row.on ? "+" : "-") + (row.canSwitch ? "" : "=")).join(" ")
const turn = (by, switchKey, on, {home = "JONES", name = "SAM", minutes = 0} = {}) =>
    as(by, S + "store#ChildSwitch", {...place(name, home), switchKey, on}, minutes).error || ""
const capability = (by, on, minutes) =>
    as(
        by,
        "ironstone.home.AccessServices.store#MemberCapability",
        {...place("SAM", "JONES"), userPermissionId: LINK, on},
        minutes
    ).error || ""
const store = (entity, values) => call("store#" + entity, values)
const refusal = work => {
    try {
        work()
        return ""
    } catch (error) {
        return String(error.message)
    }
}
const policy = () => rows("moqui.agent.AgentUserPolicy", {userId: id("SAM")})[0] || {}
const holdsLink = () =>
    open(
        rows("mantle.party.OrganizationPermission", {userId: id("SAM"), organizationPartyId: id("JONES"), userPermissionId: LINK})
    ).length > 0
// the links of a child as the page of everybody's apps and access has them, and the child's own
const grid = () =>
    Array.from(as("BOB", "ironstone.home.AccessServices.get#AccessGrid", {householdPartyId: id("JONES")}).memberList).find(
        row => row.partyId === id("SAM")
    ).capabilities[LINK].on
const page = () => seen("BOB").switchList[0].on
const told = () =>
    rows("moqui.security.user.NotificationMessageUser", {userId: id("SAM")})
        .map(row => rows("moqui.security.user.NotificationMessage", {notificationMessageId: row.notificationMessageId})[0])
        .filter(row => row.topic === "HouseholdAccessChanged")
        .map(row => String(row.titleText || row.titleTemplate || ""))

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            organization("SMITH", true)
            for (const name of ["BOB", "CAROL", "ERIN", "SAM", "GUS"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("ERIN", "SMITH", "Member", "ORGANIZER")
            joins("GUS", "JONES", "Guest", "GUEST")
            for (const home of ["JONES", "SMITH"]) joins("SAM", home, "Child", "CHILD")
            // the household that made the account
            change("mantle.party.HouseholdMember", {householdMemberId: memberId("SAM", "JONES"), managesSignIn: "Y"})
        })
    },
    cleanupSpec() {
        system(() => {
            for (const [entity, field] of [
                ["LlmFeatureBinding", "modelId"],
                ["LlmModel", "modelId"],
                ["LlmEndpoint", "llmEndpointId"]
            ])
                ec.entity.find("moqui.llm." + entity).condition(field, COMPANY).deleteAll()
        })
    }
})

feature(
    "who organizes a household of the child and the child see the switches, and only the household that keeps the sign-in changes them",
    {
        when() {
            const [bob, erin, sam, carol] = [seen("BOB"), seen("ERIN", "SMITH"), seen("SAM"), seen("CAROL")]
            const adult = seen("BOB", "JONES", "CAROL")
            return {bob, erin, sam, carol, adult, guest: refusal(() => seen("GUS"))}
        },
        then({bob, erin, sam, carol, adult, guest}) {
            states(bob) == "links- sites+ mail- calls- agents-"
            states(erin) == "links-= sites+= mail-= calls-= agents-="
            erin.isKept == true && erin.canSwitch == false
            states(sam) == states(erin)
            states(carol) == ""
            // a guest has no Household app
            guest.includes("is not authorized for") == true
            states(adult) == ""
            // what agents around the child mean is said to who may turn it on
            bob.agentLines.length > 3
            erin.agentLines.length + sam.agentLines.length == 0
        }
    }
)

feature("nobody else sets one, nor for anybody but a child", {
    expect() {
        KEYS.every(key => turn("CAROL", key, true).includes("PERMISSION_DENIED")) == true
        KEYS.every(key => turn("SAM", key, true).includes("PERMISSION_DENIED")) == true
        KEYS.every(key => turn("ERIN", key, true, {home: "SMITH"}).includes("ANOTHER_DECIDES")) == true
        turn("ERIN", "links", true).includes("RECORD_UNAVAILABLE") == true
        turn("BOB", "links", true, {name: "CAROL"}).includes("SWITCH_UNAVAILABLE") == true
        turn("BOB", "none", true).includes("SWITCH_UNAVAILABLE") == true
        capability("SAM", true).includes("PERMISSION_DENIED") == true
        policy().userId == null && holdsLink() == false
    }
})

feature("links are one switch, by the child's page and by the capability, on after a recent sign-in", {
    when() {
        const old = turn("BOB", "links", true, {minutes: 30})
        const none = [page(), grid(), holdsLink()].join()
        const on = turn("BOB", "links", true)
        const both = [page(), grid(), holdsLink(), policy().allowLinks].join()
        // turned off with no new sign-in
        const off = capability("BOB", false, 30)
        const neither = [page(), grid(), holdsLink(), policy().allowLinks].join()
        return {old, none, on, both, off, neither, told: told()}
    },
    then(it) {
        it.old.includes("Confirm it is you") == true
        it.none == "false,false,false"
        it.on + it.off == ""
        it.both == "true,true,true,Y"
        it.neither == "false,false,false,N"
        // each once, by whom and what it means
        it.told.length == 2
        it.told.some(text => text.includes("lets you make links that work without an account")) == true
        it.told.some(text => text.includes("go on working until you end them")) == true
    }
})

feature("each of the others is its own, and the child is told of each change and of no other", {
    when() {
        const before = told().length
        const errors = ["mail", "calls", "agents"]
            .map(key => turn("BOB", key, true))
            .concat(turn("BOB", "sites", false, {minutes: 30}))
        const again = turn("BOB", "mail", true)
        const row = policy()
        const allowed = [row.allowLinks, row.allowOutsideSites, row.allowOutsideMail, row.allowOutsideCalls, row.allowAgentsAround].join()
        return {errors: errors.join("") + again, told: told().length - before, sam: seen("SAM"), row, allowed}
    },
    then({errors, told, sam, row, allowed}) {
        errors == ""
        told == 4
        states(sam) == "links-= sites-= mail+= calls+= agents+="
        sam.agentLines.length > 0
        allowed == "N,N,Y,Y,Y"
        row.setByUserId == id("BOB")
    }
})

feature("the policy stays as another household takes over the sign-in, whose organizers set it from then on", {
    when() {
        const HOUSEHOLDS = "mantle.party.HouseholdServices."
        const at = home => ({organizationPartyId: id(home), householdMemberId: memberId("SAM", home)})
        const passed = [
            as("BOB", HOUSEHOLDS + "hand#SignInHelp", {...at("JONES"), offer: true}).error,
            as("ERIN", HOUSEHOLDS + "accept#SignInHelp", at("SMITH")).error
        ].join("")
        return {
            passed,
            erin: states(seen("ERIN", "SMITH")),
            bob: turn("BOB", "mail", false),
            set: turn("ERIN", "mail", false, {home: "SMITH"}),
            after: states(seen("BOB"))
        }
    },
    then({passed, erin, bob, set, after}) {
        passed == ""
        erin == "links- sites- mail+ calls+ agents+"
        bob.includes("ANOTHER_DECIDES") == true
        set == ""
        after == "links-= sites-= mail-= calls+= agents+="
    }
})

feature("the page says where the words go before agents and captions are turned on", {
    when() {
        turn("ERIN", "agents", false, {home: "SMITH"})
        // summaries are made at a company; nothing is sent to it here
        system(() => {
            store("moqui.llm.LlmEndpoint", {
                llmEndpointId: COMPANY,
                description: "Example Models",
                protocol: "chat-completions",
                baseUrl: "https://models.example.com/v1",
                isLocal: "N"
            })
            store("moqui.llm.LlmModel", {modelId: COMPANY, llmEndpointId: COMPANY, providerModel: "example", tier: "fast"})
            store("moqui.llm.LlmFeatureBinding", {featureId: "summarize", modelId: COMPANY, reasoningLevel: "none"})
        })
        login(id("ERIN"), PASSWORD)
        try {
            const {output, errorMessages} = ec.screen
                .makeTest()
                .rootScreen("component://webroot/screen/webroot.xml")
                .render("apps/Household/People/MemberDetail.tui", {...place("SAM", "SMITH"), lastStandalone: "true"})
            return {text: String(output), errors: errorMessages.join()}
        } finally {
            ec.message.clearAll()
            login("john.doe")
        }
    },
    then({text, errors}) {
        errors == ""
        text.includes("cannot be called back, also when this is turned off again") == true
        // the company by its name and host
        /What is written and said there goes [^.]* to [^"]*Example Models \(models\.example\.com\)/.test(text) == true
        text.includes("ends the links here in Household, under Shared outside") == true
        text.includes("It does not hold for the browser.") == true
        // the permission is there as the switch, and is no row of its own
        text.includes('"Links that work without an account"') == true
        text.includes('"share something by a link that works without an account"') == false
    }
})
