// What is allowed to a child's account from outside and around it (service/ironstone/home/ChildAccount.js; plan/design-core-apps.md §4.7, §11.2): who sees the
// switches, who sets them, that links are one switch, and what the child is told. Bob Jones organizes the Jones household, which keeps the sign-in of
// the child Sam; Carol lives there; Erin organizes Smith, where Sam is a child too. What each switch does is in mr-moqui's GuardedPolicy.spec.js and
// mr-mantle's HouseholdLinks.spec.js.
// Run: ./moq test mr-home --spec HomeChildSwitches
const {id, rows, open, system, organization, person, joins, memberId, as, change, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HCS", call, login, signedInAgo})
const S = "ironstone.home.ChildAccountServices."
const HOUSEHOLDS = "mantle.party.HouseholdServices."
const LINK = "HOUSEHOLD_LINK_SHARE"
const [HERE, COMPANY] = ["hcs-here", "hcs-company"]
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
const policy = (name = "SAM") => rows("moqui.agent.AgentUserPolicy", {userId: id(name)})[0] || {}
const holdsLink = () =>
    open(
        rows("mantle.party.OrganizationPermission", {userId: id("SAM"), organizationPartyId: id("JONES"), userPermissionId: LINK})
    ).length > 0
// the links of a child as the page of everybody's apps and access has them, and the child's own
const grid = (name = "SAM") =>
    Array.from(as("BOB", "ironstone.home.AccessServices.get#AccessGrid", {householdPartyId: id("JONES")}).memberList).find(
        row => row.partyId === id(name)
    ).capabilities[LINK].on
const page = () => seen("BOB").switchList[0].on
const told = (name = "SAM") =>
    rows("moqui.security.user.NotificationMessageUser", {userId: id(name)})
        .map(row => rows("moqui.security.user.NotificationMessage", {notificationMessageId: row.notificationMessageId})[0])
        .filter(row => row.topic === "HouseholdAccessChanged")
        .map(row => String(row.titleText || row.titleTemplate || ""))

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            organization("SMITH", true)
            for (const name of ["BOB", "CAROL", "ERIN", "SAM", "GUS", "IVY", "KIM", "LEO", "TIM", "ZOE"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("ERIN", "SMITH", "Member", "ORGANIZER")
            joins("GUS", "JONES", "Guest", "GUEST")
            for (const home of ["JONES", "SMITH"]) joins("SAM", home, "Child", "CHILD")
            for (const name of ["IVY", "KIM", "LEO", "TIM"]) joins(name, "JONES", "Child", "CHILD")
            for (const name of ["KIM", "LEO"]) joins(name, "SMITH", "Child", "CHILD")
            joins("ZOE", "SMITH", "Member", "ORGANIZER")
            joins("ZOE", "JONES", "Child", "CHILD")
            // the household that made the account
            for (const name of ["SAM", "IVY", "KIM", "LEO", "TIM"])
                change("mantle.party.HouseholdMember", {householdMemberId: memberId(name, "JONES"), managesSignIn: "Y"})
        })
    },
    cleanupSpec() {
        system(() => {
            for (const [entity, field] of [
                ["LlmFeatureBinding", "modelId"],
                ["LlmModel", "modelId"],
                ["LlmEndpoint", "llmEndpointId"]
            ])
                ec.entity
                    .find("moqui.llm." + entity)
                    .condition(field, "in", [HERE, COMPANY])
                    .deleteAll()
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
        const at = home => ({organizationPartyId: id(home), householdMemberId: memberId("SAM", home)})
        const passed = [
            as("BOB", HOUSEHOLDS + "hand#SignInHelp", {...at("JONES"), offer: true}).error,
            as("ERIN", HOUSEHOLDS + "accept#SignInHelp", at("SMITH")).error
        ].join("")
        return {
            passed,
            // Zoe organizes Smith too, and is a child in Jones: a child says it for nobody
            zoe: [states(seen("ZOE", "SMITH")), turn("ZOE", "mail", false, {home: "SMITH"})],
            erin: states(seen("ERIN", "SMITH")),
            bob: turn("BOB", "mail", false),
            set: turn("ERIN", "mail", false, {home: "SMITH"}),
            after: states(seen("BOB"))
        }
    },
    then({passed, zoe, erin, bob, set, after}) {
        passed == ""
        zoe[0] == "links-= sites-= mail+= calls+= agents+="
        zoe[1].includes("PERMISSION_DENIED") == true
        erin == "links- sites- mail+ calls+ agents+"
        bob.includes("ANOTHER_DECIDES") == true
        set == ""
        after == "links-= sites-= mail-= calls+= agents+="
    }
})

feature("the page says where the words go before agents and captions are turned on", {
    when() {
        turn("ERIN", "agents", false, {home: "SMITH"})
        // summaries are made here, and by a company while the model here is not reached; nothing is sent to either
        system(() => {
            for (const [key, description, baseUrl, isLocal] of [
                [HERE, "Here", "http://127.0.0.1:9/v1", "Y"],
                [COMPANY, "Example Models", "https://models.example.com/v1", "N"]
            ]) {
                store("moqui.llm.LlmEndpoint", {llmEndpointId: key, description, protocol: "chat-completions", baseUrl, isLocal})
                store("moqui.llm.LlmModel", {modelId: key, llmEndpointId: key, providerModel: "example", tier: "fast"})
            }
            store("moqui.llm.LlmFeatureBinding", {
                featureId: "summarize",
                modelId: HERE,
                fallbackModelId: COMPANY,
                reasoningLevel: "none"
            })
        })
        login(id("ERIN"), PASSWORD)
        try {
            const {output, errorMessages} = ec.screen
                .makeTest()
                .rootScreen("component://webroot/screen/webroot.xml")
                .render("apps/Household/People/MemberDetail.tui", {...place("SAM", "SMITH"), lastStandalone: "true"})
            const text = String(output)
            const namesCompany =
                /What is written and said there goes to models on this server, and outside it to [^"]*Example Models \(models\.example\.com\)/.test(
                    text
                )
            return {text, namesCompany, errors: errorMessages.join()}
        } finally {
            ec.message.clearAll()
            login("john.doe")
        }
    },
    then({text, namesCompany, errors}) {
        errors == ""
        text.includes("cannot be called back, also when this is turned off again") == true
        // the company by its name and host
        namesCompany == true
        text.includes("ends the links here in Household, under Shared outside") == true
        text.includes("It does not hold for the browser.") == true
        // the permission is there as the switch, and is no row of its own
        text.includes('"Links that work without an account"') == true
        text.includes('"share something by a link that works without an account"') == false
    }
})

feature("everybody's access shows a child's links as the switch has them, whatever the permission says", {
    when() {
        const at = home => ({organizationPartyId: id(home), householdMemberId: memberId("KIM", home)})
        const done = [
            turn("BOB", "links", true, {name: "KIM"}),
            as("BOB", HOUSEHOLDS + "hand#SignInHelp", {...at("JONES"), offer: true}).error,
            as("ERIN", HOUSEHOLDS + "accept#SignInHelp", at("SMITH")).error,
            turn("ERIN", "links", false, {home: "SMITH", name: "KIM"})
        ].join("")
        return {done, on: grid("KIM")}
    },
    then({done, on}) {
        done == ""
        on == false
    }
})

feature("a child who is an adult in the one household is helped by the other, whose organizers set the switches", {
    when() {
        const on = turn("BOB", "agents", true, {name: "LEO"})
        const grown = as("BOB", HOUSEHOLDS + "change#MemberKind", {
            organizationPartyId: id("JONES"),
            householdMemberId: memberId("LEO", "JONES"),
            memberKindEnumId: "HmkMember",
            householdBundleId: "HOME_MEMBER"
        }).error
        const before = states(seen("ERIN", "SMITH", "LEO"))
        return {errors: [on, grown].join(""), before, off: turn("ERIN", "agents", false, {home: "SMITH", name: "LEO"})}
    },
    then({errors, before, off}) {
        errors == ""
        before == "links- sites+ mail- calls- agents+"
        off == ""
    }
})

feature("as the last household that kept the sign-in goes, what was allowed goes off, and another one may only turn off", {
    when() {
        const at = {organizationPartyId: id("JONES"), householdMemberId: memberId("TIM", "JONES")}
        const errors = [
            turn("BOB", "agents", true, {name: "TIM"}),
            as("BOB", HOUSEHOLDS + "end#Member", {...at, endReason: "Moved"}).error
        ].join("")
        const [row, notices] = [policy("TIM"), told("TIM")]
        system(() => joins("TIM", "SMITH", "Child", "CHILD"))
        const there = {home: "SMITH", name: "TIM"}
        const seenThere = seen("ERIN", "SMITH", "TIM")
        return {
            errors,
            row,
            notices,
            seenThere,
            on: turn("ERIN", "mail", true, there),
            off: turn("ERIN", "sites", false, there),
            after: states(seen("ERIN", "SMITH", "TIM")),
            told: told("TIM").length - notices.length
        }
    },
    then(it) {
        it.errors == ""
        it.row.allowAgentsAround == "N"
        it.notices.some(text => text.includes("No household keeps your sign-in now")) == true
        it.seenThere.isKept == false
        states(it.seenThere) == "links-= sites+ mail-= calls-= agents-="
        it.on.includes("NOBODY_DECIDES") == true
        it.off == ""
        it.after == "links-= sites-= mail-= calls-= agents-="
        it.told == 1
    }
})

feature("a child who grows up in their last household is told of the change there, and of no sign-in that nobody keeps", {
    when() {
        const errors = [turn("BOB", "mail", true, {name: "IVY"}), turn("BOB", "sites", false, {name: "IVY"})]
        const before = told("IVY")
        const {error} = as("BOB", HOUSEHOLDS + "change#MemberKind", {
            organizationPartyId: id("JONES"),
            householdMemberId: memberId("IVY", "JONES"),
            memberKindEnumId: "HmkMember",
            householdBundleId: "HOME_MEMBER"
        })
        const {allowOutsideMail, allowOutsideSites} = policy("IVY")
        const after = told("IVY")
        return {
            errors: errors.concat(error || "").join(""),
            allows: allowOutsideMail + allowOutsideSites,
            count: after.length - before.length,
            isTold: after.some(text => text.includes("No household keeps"))
        }
    },
    then({errors, allows, count, isTold}) {
        errors == ""
        allows == "NN"
        count == 1
        isTold == false
    }
})
