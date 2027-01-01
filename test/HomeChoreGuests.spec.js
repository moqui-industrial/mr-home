// Chores as people come and go, and where they are found, on HOME's pages (plan/design-home-auto.md §1.1, §1.3): an invitation offers a chore, which opens Chores for the
// guest, the page of the guest has it with Take away, a chore of somebody who left is under Needs someone, and the search finds one by its name. Who may do what is
// mr-mantle's ChorePlaces. Bob organizes the Jones household, Carol, Leo and the child Sam live there, and Dan comes as a guest.
// Run: ./moq test mr-home --spec HomeChoreGuests
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HCG", call, login, signedInAgo})
const {id, rows, system, organization, person, joins, memberId, open} = kit
const {walk, has} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit, adds, invitation, newAccount} = walk({...kit, login, logout, call, home: id("JONES")})
const choreId = choreName => rows("mantle.work.chore.Chore", {choreName, organizationPartyId: id("JONES")})[0]?.choreId
const add = (go, choreName, who, more = {}) =>
    go.post("Chores/ChoreForm/save", {
        choreName,
        who,
        scheduleEnumId: "ChsWhenever",
        pageOperationKey: "HCG " + choreName,
        ...more
    }).error || ""
// what the palette has of chores, as "title, subtitle, page"
const found = (go, text) =>
    Array.from(go.json("/shellSearch", {text, limit: 10}).groups || [])
        .filter(group => group.label === "Chores")
        .flatMap(group => Array.from(group.rows, row => [row.title, row.subtitle, /Chores\/ChoreDetail/.test(row.url)].join()))
        .join(" | ")

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            for (const name of ["BOB", "CAROL", "LEO", "SAM"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            for (const name of ["CAROL", "LEO"]) joins(name, "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
        })
    }
})

feature("an invitation to a chore opens Chores for the guest, who finds it there, and Take away closes it", {
    when() {
        const errors = visit("BOB", go => [
            add(go, "Juniper hedge", id("SAM")),
            add(go, "Juniper compost", id("SAM")),
            add(go, "Juniper windows", id("LEO")),
            add(go, "Juniper lamps", "anyone")
        ])
        const {review, token} = adds("CAROL", {
            firstName: "Dan",
            lastName: "Jones",
            householdBundleId: "HOME_GUEST",
            term: "juniper",
            things: ["Chore: Juniper hedge (in turn with who does it)"]
        })
        const join = invitation(token)
        const made = newAccount(token, "DAN")
        const guest = visit("DAN", go => ({
            mine: go.page("Chores/MyChores"),
            found: found(go, "juniper"),
            other: go.page("Chores/ChoreDetail", {choreId: choreId("Juniper compost")}),
            search: go.page("Today/Search", {q: "juniper"})
        }))
        const {userId, partyId} = rows("moqui.security.UserAccount", {username: id("DAN")})[0]
        const opens = () => open(rows("moqui.security.UserGroupMember", {userId, userGroupId: "HOME_CHORES"})).length
        const opened = opens()
        const {householdMemberId} = open(rows("mantle.party.HouseholdMember", {partyId}))[0]
        const page = visit("BOB", go => go.page("Household/People/MemberDetail", {householdMemberId}))
        const says = /With it they can: do [^".]*\./.exec(page)?.[0]
        const place = visit("CAROL", go => [
            go.page("Household/People/MemberDetail", {householdMemberId}),
            go.post("Household/People/MemberDetail/endGuestThing", {
                householdMemberId,
                thingKey: "chore:" + choreId("Juniper hedge")
            }).error || ""
        ])
        const closed = opens()
        // turned off by an organizer while a chore names them, who reads that on the guest's page, it comes with the next chore
        const off = visit("BOB", go => [
            add(go, "Ivy bench", partyId),
            go.page("Household/People/MemberDetail", {householdMemberId}).includes("Chores is off for them"),
            go.post("Household/People/MemberDetail/switchApp", {householdMemberId, appKey: "Chores", on: "N"}).error || "",
            go.page("Household/People/MemberDetail", {householdMemberId}).includes("Chores is off for them"),
            opens(),
            add(go, "Fern bench", partyId),
            go.page("Household/People/MemberDetail", {householdMemberId}).includes("Chores is off for them")
        ])
        return {off, offOpens: opens(), errors, review: /with (?:Today|Chores)[^".]*\./.exec(review)?.[0], listed: has(review, "Chore: Juniper hedge"), join: /You can use: [^"]*/.exec(join)?.[0], made, guest, opened, says, place, closed}
    },
    then({off, offOpens, errors, review, listed, join, made, guest, opened, says, place, closed}) {
        errors.join("") == ""
        listed == "Chore: Juniper hedge"
        review == "with Today, Commons, Comms, Chores."
        // it comes with the chore, and is none of what a guest starts with
        join == "You can use: Today, Commons, Comms, Chores"
        made == ""
        opened == 1
        has(guest.mine, "Juniper hedge", "Juniper compost", "Juniper lamps") == "Juniper hedge"
        guest.found == "Juniper hedge,Chore,true"
        guest.other.includes("That chore is not available") == true
        has(guest.search, "Juniper hedge", "Juniper compost") == "Juniper hedge"
        has(place[0], "Chore", "Juniper hedge", "Juniper compost") == "Chore,Juniper hedge"
        says == "With it they can: do the chores that name them."
        place[1] == ""
        closed == 0
        off.join() == ",false,,true,0,,false"
        offOpens == 1
    }
})

feature("what somebody did who left needs someone, and a chore that is paused or has ended is found and says so", {
    when() {
        const end = {householdMemberId: memberId("LEO", "JONES"), endReason: "Moved out"}
        const change = (go, name, choreName) =>
            go.post("Chores/ChoreDetail/" + name, {
                choreId: choreId(choreName),
                expectedRevision: rows("mantle.work.chore.Chore", {choreId: choreId(choreName)})[0].revision
            }).error || ""
        const whose = (go, choreName) => {
            const pages = [
                go.page("Chores/Find", {words: choreName, state: "all"}),
                go.page("Chores/ChoreDetail", {choreId: choreId(choreName)})
            ]
            return pages.map(page => [page.includes(choreName), page.includes("Needs someone")].join(" ")).join()
        }
        const bob = visit("BOB", go => ({
            left: go.post("Household/People/MemberDetail/endPlace", end).error || "",
            people: go.page("Household/People/List"),
            changes: [change(go, "pause", "Juniper lamps"), change(go, "end", "Juniper compost")].join(""),
            found: found(go, "juniper"),
            search: go.page("Today/Search", {q: "juniper"}),
            nothing: found(go, "%"),
            open: whose(go, "Juniper windows"),
            ended: [change(go, "end", "Juniper windows"), whose(go, "Juniper windows")].join()
        }))
        return {...bob, carol: visit("CAROL", go => go.page("Household/People/List"))}
    },
    then(it) {
        it.left + it.changes == ""
        has(it.people, "Needs someone", "Juniper windows", "LEO Jones", "Juniper hedge") ==
            "Needs someone,Juniper windows,LEO Jones"
        // Carol adds guests, and no people
        it.carol.includes("Needs someone") == false
        it.found ==
            "Juniper hedge,Chore,true | Juniper lamps,Chore · Paused,true | Juniper windows,Chore,true | Juniper compost,Chore · Ended,true"
        has(it.search, "Juniper hedge", "Chore · Paused", "Chore · Ended") == "Juniper hedge,Chore · Paused,Chore · Ended"
        it.nothing == ""
        it.open == "true true,true true"
        // what has ended needs nobody
        it.ended == ",true false,true false"
    }
})
