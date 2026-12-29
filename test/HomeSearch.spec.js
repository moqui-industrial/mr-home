// Search in HOME and what its palette finds (plan/design-core-apps.md §1.5, §13.2, §13.3; Mantle's search/HomeSearch.js): BOSS's Search and
// palette sources in a household's request. Everything here has the word Juniper in its name. Bob Jones is in both suites, organizes the Jones household and
// works for Bob Jones Consulting; Carol lives there, Sam is a child of it, Gus is a guest, and Lee is of another household.
// Run: ./moq test mr-home --spec HomeSearch
const {id, make, change, rows, system, organization, person, joins, doing, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HSE", call, login, signedInAgo})
const Access = () => ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const HOME = id("JONES")
const WORK = "mantle.work.effort.WorkEffort"
const PALETTE = "ironstone.commons.PaletteServices."
const KEYS = ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"]
const BOSS_PATH = /\/q?apps\/(Commons|Comms|Projects|Sales|People)\b/
const homeOf = name => id(name === "LEE" ? "SMITH" : "JONES")
const profile = name => rows("mantle.party.HouseholdProfile", {organizationPartyId: homeOf(name)})[0]
const ids = {}

// a request of the person's to a page of HOME in their household, or to the server's root
function page(name, path, parameters = {}, mode = null, method = null) {
    login(id(name), PASSWORD)
    try {
        const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml")
        if (mode) test.renderMode(mode)
        const {output, errorMessages} = test.render(
            path,
            {...(mode ? {lastStandalone: "true"} : {}), householdPartyId: homeOf(name), ...parameters},
            method
        )
        return errorMessages.length ? "error: " + errorMessages.join(" | ") : String(output || "")
    } finally {
        ec.message.clearAll()
        for (const key of KEYS) ec.user.context.remove(key)
        login("john.doe")
    }
}
const posted = (name, path, parameters) => JSON.parse(page(name, "apps/HomeCommons/" + path, parameters, null, "post") || "{}")
// a service as one of them, called by a page of HomeCommons, and as BOSS's Commons calls it
const run = (name, service, parameters) =>
    doing(
        name,
        () => {
            if (!Access().enterHousehold(homeOf(name))) throw new Error(name + " is not in the household")
            return ec.service.sync().name(service).parameters(parameters).call()
        },
        0,
        "HomeCommons"
    )
const atWork = (name, service, parameters) =>
    doing(name, () => {
        ec.artifactExecution.push("component://mr-boss/screen/Commons.xml", "AT_XML_SCREEN", "AUTHZA_VIEW", true)
        try {
            return ec.service.sync().name(service).parameters(parameters).call()
        } finally {
            ec.artifactExecution.pop()
        }
    })
const has = (text, ...parts) => parts.filter(part => text.includes(part)).join()
const word = title => String(title).replace(/^Juniper /, "")
const listed = (list, field) =>
    Array.from(list || [], row => word(row[field]))
        .sort()
        .join()
// what a search finds, with its total and the counts by type where they say more than the list
function search(as, name, more = {}) {
    const found = as(name, "mantle.search.UniversalSearchServices.search#Universal", {
        q: "Juniper",
        limit: 50,
        facets: ["entityType"],
        ...more
    })
    if (found.error) return "error: " + found.error
    const counted = Array.from(found.facetCounts?.entityType || []).reduce((sum, facet) => sum + Number(facet.count), 0)
    const shown = found.results.length
    return (
        listed(found.results, "title") +
        ([Number(found.total), counted].every(count => count === shown) ? "" : ` of ${found.total}, ${counted}`)
    )
}
const inDays = days => new Date(Date.now() + days * 86400000)
function event(name, workEffortName, ownerPartyId, calendarId, more = {}) {
    make(WORK, {
        workEffortId: id(name),
        workEffortTypeEnumId: "WetEvent",
        workEffortName,
        statusId: "WeApproved",
        ownerPartyId,
        estimatedStartDate: inDays(1),
        estimatedCompletionDate: inDays(1.1),
        ...more
    })
    if (calendarId) make("mantle.work.calendar.CalendarWorkEffort", {calendarId, workEffortId: id(name), viewOnly: "N"})
}
const joinsIn = (name, who) =>
    make(WORK + "Party", {workEffortId: id(name), partyId: id(who), roleTypeId: "Attendee", fromDate: 0})

spec({
    setupSpec() {
        system(() => {
            organization("JONES", true)
            organization("SMITH", true)
            organization("WORKS", false)
            for (const name of ["BOB", "CAROL", "SAM", "GUS", "LEE"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("GUS", "JONES", "Guest", "GUEST")
            joins("LEE", "SMITH", "Member", "ORGANIZER")
            make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id("BOB"), fromDate: 0})
            make("mantle.party.PartyRelationship", {
                relationshipTypeEnumId: "PrtEmployee",
                fromPartyId: id("BOB"),
                fromRoleTypeId: "Employee",
                toPartyId: id("WORKS"),
                toRoleTypeId: "OrgInternal",
                fromDate: 0
            })
        })
        system(() => {
            // his address at work, which Bob tells nobody at home
            call("mantle.party.ContactServices.store#PartyContactInfo", {
                partyId: id("BOB"),
                emailAddress: "drafting.desk@example.com",
                emailContactMechPurposeId: "EmailPrimary"
            })
            // the ones who are here by the household are its own, as Household.js makes them
            for (const name of ["CAROL", "SAM", "GUS"]) change("mantle.party.Party", {partyId: id(name), ownerPartyId: HOME})
        })
        for (const name of ["BOB", "LEE"]) {
            const {isComplete, error} = run(name, "mantle.party.HouseholdServices.make#SharedThings", {
                organizationPartyId: homeOf(name)
            })
            if (!isComplete) throw new Error(error || "The household's things were not made")
        }
        const task = (name, title, audience, assignToPartyId) =>
            posted(name, "QuickCreate/createTask", {title, audience, assignToPartyId}).workEffortId
        ids.gate = task("CAROL", "Juniper gate", "household")
        ids.hedge = task("CAROL", "Juniper hedge", "household", id("GUS"))
        task("CAROL", "Juniper gift", "mine")
        task("LEE", "Juniper fence", "household")
        const contact = (name, contactName, more = {}) =>
            posted(name, "QuickCreate/createContact", {contactName, ...more}).partyId
        ids.plumber = contact("CAROL", "Juniper Plumbing", {forHousehold: "Y", phone: "801 555 0142"})
        contact("BOB", "Juniper Aunt")
        contact("LEE", "Juniper Sitter", {forHousehold: "Y"})
        const note = (name, title) => posted(name, "Notes/createNote", {title, pageText: "# " + title}).wikiPageId
        note("CAROL", "Juniper diary")
        const {wikiPageId} = posted("SAM", "Notes/shareNote", {
            wikiPageId: note("SAM", "Juniper rules"),
            toPageName: "Juniper rules"
        })
        ids.rules = wikiPageId
        const file = (name, driveId, path) => posted(name, "Files/saveText", {driveId, path: "", name: path, text: path})
        const drive = name => JSON.parse(page(name, "apps/HomeCommons/Files/filesData")).personalDriveId
        file("CAROL", profile("BOB").driveId, "juniper-house.txt")
        file("CAROL", drive("CAROL"), "juniper-carol.txt")
        file("BOB", drive("BOB"), "juniper-bob.txt")
        system(() => {
            const {calendarId} = profile("BOB")
            // in the household's calendar: two that Bob is on, one of them moved there by Carol, and one of hers that repeats
            event("DINNER", "Juniper dinner", HOME, calendarId, {organizationPartyId: HOME})
            joinsIn("DINNER", "BOB")
            event("SWIM", "Juniper swim", id("CAROL"), calendarId)
            joinsIn("SWIM", "BOB")
            event("CLASS", "Juniper class", id("CAROL"), calendarId, {
                estimatedStartDate: inDays(-9),
                estimatedCompletionDate: inDays(-8.9)
            })
            make(WORK + "Recurrence", {workEffortId: id("CLASS"), rrule: "FREQ=WEEKLY"})
            event("DENTIST", "Juniper dentist", id("CAROL"), null)
            event("PARTY", "Juniper party", id("LEE"), profile("LEE").calendarId)
            // of Bob's work, some of it his
            make("mantle.work.calendar.Calendar", {
                calendarId: id("TEAM"),
                calendarName: "Consulting",
                ownerPartyId: id("WORKS"),
                calendarKindEnumId: "CalkShared",
                isDefault: "N"
            })
            event("AUDIT", "Juniper audit", id("WORKS"), id("TEAM"))
            joinsIn("AUDIT", "BOB")
            event("LUNCH", "Juniper lunch", id("BOB"), id("TEAM"))
            make(WORK, {
                workEffortId: id("REPORT"),
                workEffortTypeEnumId: "WetTask",
                workEffortName: "Juniper report",
                statusId: "WeInPlanning",
                ownerPartyId: id("WORKS")
            })
            make(WORK + "Party", {
                workEffortId: id("REPORT"),
                partyId: id("BOB"),
                roleTypeId: "Assignee",
                fromDate: 0,
                statusId: "WeptAssigned"
            })
            make("mantle.party.Party", {partyId: id("CLIENT"), partyTypeEnumId: "PtyOrganization", ownerPartyId: id("WORKS")})
            make("mantle.party.Organization", {partyId: id("CLIENT"), organizationName: "Juniper Client"})
            call("org.moqui.resource.WikiServices.create#WikiSpace", {
                wikiSpaceId: "HSEKB",
                description: "Consulting",
                restrictView: "N"
            })
            call("org.moqui.resource.WikiServices.update#WikiPage", {
                wikiSpaceId: "HSEKB",
                pageName: "Juniper method",
                pageText: "# Juniper method"
            })
            ec.factory.waitWorkerPoolEmpty(600)
        })
    }
})

feature("a search finds the household's and one's own, a guest what is given to them, and at work what is of work", {
    when: () => ({
        people: Object.fromEntries(["BOB", "CAROL", "SAM", "GUS", "LEE"].map(name => [name, search(run, name)])),
        work: search(atWork, "BOB")
    }),
    then({people, work}) {
        const household = "Plumbing,class,dinner,gate,hedge,rules,swim"
        people.BOB == "Aunt," + household
        people.CAROL == "Plumbing,class,dentist,diary,dinner,gate,gift,hedge,rules,swim"
        people.SAM == "Plumbing,class,dinner,gate,hedge,rules,rules,swim"
        people.GUS == "hedge"
        people.LEE == "Sitter,fence,party"
        work == "Aunt,Client,audit,lunch,method,report"
    }
})

feature("a person of the household is found by their name and by nothing else that is kept about them, a contact by all of it", {
    when() {
        const find = (as, name, q) =>
            Array.from(
                as(name, "mantle.search.UniversalSearchServices.search#Universal", {q, entityType: "MantleParty", limit: 50})
                    .results || []
            )
        const byMeaning = q =>
            Array.from(
                run("CAROL", "mantle.search.UniversalSearchServices.search#Universal", {q, mode: "hybrid", limit: 50}).results ||
                    [],
                row => row.id
            ).includes(id("BOB"))
        const bob = find(run, "CAROL", "BOB").find(row => row.id === id("BOB"))
        return {
            atWork: listed(find(atWork, "BOB", "drafting"), "title"),
            byEmail: listed(find(run, "CAROL", "drafting"), "title"),
            byMeaning: [byMeaning("drafting"), byMeaning("BOB")],
            byPhone: listed(find(run, "CAROL", "801 555"), "title"),
            bob: bob?.title,
            told: Object.keys(bob?.attributes || {}).filter(name => !/[nN]ame$|^partyId$|^partyTypeEnumId$|^type$/.test(name))
        }
    },
    then({atWork, byEmail, byMeaning, byPhone, bob, told}) {
        atWork == "BOB Jones"
        byEmail == ""
        byMeaning == [false, true]
        byPhone == "Plumbing"
        bob == "BOB Jones"
        told == []
    }
})

feature("the palette in HOME has people, pages, files, events and records of the household and one's own, all to pages of HOME", {
    when() {
        const groups = name => JSON.parse(page(name, "shellSearch", {text: "Juniper", limit: 10})).groups || []
        const told = name => groups(name).map(({group, rows}) => group + ": " + listed(rows, "title"))
        const bob = groups("BOB")
        const urls = bob.flatMap(({rows, moreUrl}) => [...rows.map(row => row.url), moreUrl]).filter(Boolean)
        const kinds = Object.fromEntries(
            bob.flatMap(({rows}) => rows.map(row => [word(row.title), row.subtitle.split(" \u00b7 ")[0]]))
        )
        return {
            bob: told("BOB"),
            carol: told("CAROL"),
            sam: told("SAM"),
            gus: told("GUS"),
            urls,
            kinds: ["Aunt", "Plumbing", "rules", "gate"].map(name => kinds[name])
        }
    },
    then({bob, carol, sam, gus, urls, kinds}) {
        bob ==
            [
                "Records: Aunt,Plumbing,class,dinner,gate,hedge,rules,swim",
                "People: Aunt,Plumbing",
                "Pages: rules",
                "Files: juniper-bob.txt,juniper-house.txt",
                "Events: class,dinner,swim"
            ]
        carol[2] == "Pages: diary,rules"
        carol[3] == "Files: juniper-carol.txt,juniper-house.txt"
        carol[4] == "Events: class,dentist,dinner,swim"
        sam[1] == "People: Plumbing"
        gus == ["Records: hedge"]
        kinds == ["My contact", "Household contact", "Household page", "Task"]
        urls.length > 12
        urls.every(url => /^\/qapps\/(HomeCommons|Today)\//.test(url)) == true
    }
})

feature("BOSS's palette sources find at work nothing of the household's, for who has a part in it too", {
    when() {
        const found = service => {
            const {rows, error} = atWork("BOB", "ironstone.commons." + service, {text: "Juniper", limit: 20})
            return error || listed(rows, "title")
        }
        return {
            pages: found("PaletteServices.search#Pages"),
            events: found("PaletteServices.search#Events"),
            files: found("DriveServices.search#PaletteFiles")
        }
    },
    then({pages, events, files}) {
        pages == "method"
        events == "audit,lunch"
        files == "juniper-bob.txt"
    }
})

feature("Today's Search says what it found in a home's words, with its counts by kind and links to HOME alone", {
    when: () => ({
        html: page("CAROL", "apps/Today/Search", {q: "Juniper"}, "qvt"),
        suggested: JSON.parse(page("GUS", "apps/Today/Search/suggest", {term: "Juni"}))
            .map(row => row.label)
            .join()
    }),
    then({html, suggested}) {
        const counts = ["Events (4)", "Tasks (3)", "Pages and notes (2)", "People and contacts (1)"]
        has(html, "10 results", ...counts) == ["10 results", ...counts].join()
        has(html, "Household contact", "My note", "Household page", "juniper-carol.txt", "All matching files") ==
            "Household contact,My note,Household page,juniper-carol.txt,All matching files"
        has(html, "Any Type", "Search syntax", "field:value", "Wiki Page", "MantleOrder", "WetTask", "Juniper gift") ==
            "Any Type,Juniper gift"
        BOSS_PATH.test(html) == false
        suggested == "Task: Juniper hedge"
    }
})
