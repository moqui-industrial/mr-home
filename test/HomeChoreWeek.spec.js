// The pages of the household's chores (plan/design-home-auto.md §4.8; service/ironstone/home/Chores.js everyone() and all(), ChoreIdeas.js): the week by day as Everyone has it,
// all chores with their file, and Ideas, which become chores once. Who may do what with one is mr-mantle's ChoreActs. Bob arranges the chores of the Jones household,
// Carol and the child Sam live there, Gus is a guest who may use Chores, Pat works for Bob Jones Consulting and is of no household, Ada runs the server.
// Run: ./moq test mr-home --spec HomeChoreWeek
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HCW", call, login, signedInAgo})
const {id, make, rows, system, organization, person, joins, doing} = kit
const {walk, has, hidden} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const {inHousehold} = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const words = ec.resource.script("component://mr-home/service/ironstone/home/Chores.js")
const ideas = ec.resource.script("component://mr-home/service/ironstone/home/ChoreIdeas.js")
const [WEEK, FIND, IDEAS] = ["Chores/Everyone", "Chores/Find", "Chores/Ideas"]
const [CHORE, TIME] = ["mantle.work.chore.Chore", "mantle.work.chore.ChoreOccurrence"]
const at = {}
// Wednesday, January 6, 2049, noon where the household is
const NOON = Date.UTC(2049, 0, 6, 18)
const DAY = 86400000
const service = (name, parameters = {}) => ec.service.sync().name(name).parameters(parameters).call() || {}
const C = "mantle.work.ChoreServices."
const chores = choreName => rows(CHORE, {choreName, organizationPartyId: id("JONES")})
const openOf = choreName => rows(TIME, {choreId: chores(choreName)[0].choreId}).find(row => !row.outcomeEnumId).workEffortId
const code = error => /\b([A-Z]+_[A-Z_]+):/.exec(error || "")?.[1] || error || ""
// As the root of Chores asks for the page, at a moment of that week
const inChores = (name, body, millis = NOON) =>
    doing(
        name,
        () =>
            inHousehold(id("JONES"), () => {
                const householdPartyId = id("JONES")
                const {capabilities, experience} = service("ironstone.home.ContextServices.get#HouseholdContext", {
                    ...{householdPartyId, appKey: "Chores"}
                })
                ec.context.putAll({householdPartyId, capabilities, experience})
                ec.user.setEffectiveTime(millis)
                try {
                    return body(householdPartyId)
                } finally {
                    ec.user.setEffectiveTime(null)
                }
            }),
        0,
        "Chores"
    )
// a person's visit at noon of that Wednesday, as what is made at a moment of 2049 is not there before it
const visitThen = (name, steps, household) =>
    visit(
        name,
        go => {
            ec.user.setEffectiveTime(NOON)
            try {
                return steps(go)
            } finally {
                ec.user.setEffectiveTime(null)
            }
        },
        household
    )
const weekOf = (name, filter = {}) =>
    inChores(name, householdPartyId => {
        const {parts, filters, ...page} = words.everyone({householdPartyId, ...filter})
        return {
            days: parts.map(({title, cards}) => title + ": " + cards.map(card => card.choreName).join(", ")),
            cards: Object.fromEntries(parts.flatMap(({cards}) => cards.map(card => [card.choreName, card]))),
            filters: Object.fromEntries(Object.entries(filters).map(([key, list]) => [key, list.map(each => each.text).join()])),
            ...lib.pick(page, ["isEmpty", "hasFilters"])
        }
    })

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            make("mantle.party.PartySetting", {
                ...{partyId: id("JONES"), partySettingTypeId: "OrganizationTimeZone", settingValue: "America/Chicago"}
            })
            organization("CONSULTING", false)
            for (const name of ["BOB", "CAROL", "SAM", "GUS", "PAT", "ADA"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            at.carol = joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            at.gus = joins("GUS", "JONES", "Guest", "GUEST")
            make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id("PAT"), fromDate: 0})
            make("moqui.security.UserGroupMember", {userGroupId: "ADMIN", userId: id("ADA"), fromDate: 0})
        })
        visit("BOB", go => go.post("Household/Access/switchApp", {householdMemberId: at.gus, switchKey: "Chores", on: "Y"}))
    }
})

feature("the week is by day, the same for whoever sees it, with who did what is done and no count", {
    when() {
        const daily = {scheduleEnumId: "ChsDays", rrule: "FREQ=WEEKLY"}
        const one = name => ({assignmentEnumId: "ChaOne", partyIdList: [id(name)]})
        const add = (choreName, more) => service(C + "store#Chore", {choreName, ...more})
        // on Monday: what comes later, and what waits since then
        inChores(
            "BOB",
            () => {
                add("Wash the car", {...daily, ...one("CAROL"), firstDueDate: "2049-01-04"})
                add("Mop the hall", {...daily, ...one("SAM"), firstDueDate: "2049-01-04"})
                add("Put the bins out", {...daily, ...one("SAM"), firstDueDate: "2049-01-06"})
                add("Water the plants", {...daily, ...one("GUS"), firstDueDate: "2049-01-08"})
                add("Rake the leaves", {...daily, assignmentEnumId: "ChaAnyone", firstDueDate: "2049-01-09"})
                add("Sort the photos", {scheduleEnumId: "ChsWhenever", ...one("BOB")})
                add("Next week's", {...daily, ...one("SAM"), firstDueDate: "2049-01-12"})
            },
            NOON - 2 * DAY
        )
        const act = (name, verb, choreName, more = {}, millis = NOON) =>
            inChores(
                name,
                () => {
                    ec.message.clearAll()
                    const {isChanged} = words.act(verb, {
                        workEffortId: openOf(choreName),
                        clientRef: "HCW" + verb + choreName,
                        ...more
                    })
                    return [isChanged, ec.message.getMessagesString().trim()].join()
                },
                millis
            )
        act("CAROL", "complete", "Wash the car", {}, NOON - DAY)
        at.before = weekOf("BOB")
        // a card that Bob has on two pages, and gives on by the one and then the other
        const {giveList, revision: expectedRevision} = at.before.cards["Put the bins out"]
        at.offered = Array.from(giveList, row => row.name).join()
        at.given = act("BOB", "give", "Put the bins out", {toPartyId: id("CAROL"), expectedRevision})
        at.older = act("BOB", "give", "Put the bins out", {toPartyId: id("BOB"), expectedRevision, clientRef: "HCWolder"})
        at.toMe = act("BOB", "give", "Next week's", {toPartyId: id("BOB")})
        at.moved = act("BOB", "move", "Next week's", {dueDate: "2049-01-13", expectedRevision})
        at.refused = code(act("SAM", "give", "Sort the photos", {toPartyId: id("SAM")}).error)
        act("SAM", "complete", "Mop the hall")
        at.week = Object.fromEntries(["BOB", "SAM", "GUS"].map(name => [name, weekOf(name)]))
        at.by = {
            carol: weekOf("SAM", {who: id("CAROL")}).days,
            anyone: weekOf("SAM", {who: "anyone"}).days,
            done: weekOf("SAM", {state: "done"}).days,
            nobody: weekOf("GUS", {who: id("CAROL")}).isEmpty
        }
    },
    then() {
        at.before.days ==
            [
                "Still to do: Mop the hall",
                "Today: Put the bins out",
                "Friday: Water the plants",
                "Anyone can do: Rake the leaves",
                "Any time: Sort the photos",
                "Yesterday: Wash the car"
            ]
        // oneself is "Me"; who has it is not there, and a guest who is not on the chore neither
        at.offered == "Me,CAROL Jones"
        at.given == "true,CAROL Jones has it now, this time"
        at.older == "false,This changed meanwhile: CAROL Jones has it now"
        at.toMe == "true,You have it now, this time"
        at.moved == "false,This changed meanwhile. Look at it again"
        at.refused == "PERMISSION_DENIED"
        at.week.BOB.days[0] == "Today: Put the bins out, Mop the hall"
        String(at.week.SAM.days) == String(at.week.BOB.days)
        at.week.SAM.cards["Mop the hall"].doneByText == "SAM Jones did it"
        at.week.SAM.cards["Mop the hall"].dueText == "Today"
        at.week.SAM.cards["Wash the car"].doneByText == "CAROL Jones did it"
        // what a card offers is by the service, and who did it is asked of who arranges the chores alone
        const offers = card =>
            ["main", "mayNameDoer", "mayGive", "mayMove", "maySkip"].map(name => String(card[name] || "")).join()
        offers(at.week.BOB.cards["Put the bins out"]) == "did,true,true,true,true"
        offers(at.week.SAM.cards["Put the bins out"]) == "did,,,,"
        at.week.SAM.cards["Rake the leaves"].mayTake == true
        at.week.BOB.filters.who == "Me,CAROL Jones,GUS Jones,Anyone"
        at.week.BOB.filters.state == "To do,Done"
        // a guest: what names them
        at.week.GUS.days == ["Friday: Water the plants"]
        at.week.GUS.hasFilters == false
        at.by.carol == ["Today: Put the bins out"]
        at.by.anyone == ["Anyone can do: Rake the leaves"]
        at.by.done == ["Today: Mop the hall", "Yesterday: Wash the car"]
        at.by.nobody == true
    }
})

feature("all chores are a list and a file, which no spreadsheet runs, for who sees the page", {
    when() {
        inChores("BOB", () => {
            service(C + "store#Chore", {
                ...{choreName: "=1+1 Sweep", scheduleEnumId: "ChsAfterDone", intervalQuantity: 2, intervalUomId: "TF_wk"},
                ...{firstDueDate: "2049-01-07", assignmentEnumId: "ChaTurns", partyIdList: [id("BOB"), id("SAM")]}
            })
            const {choreId, revision} = chores("Sort the photos")[0]
            service(C + "pause#Chore", {choreId, expectedRevision: revision})
        })
        const list = name =>
            inChores(name, householdPartyId =>
                words
                    .all({householdPartyId})
                    .choreList.map(row => [row.choreName, row.whenText, row.whoText, row.lastDoneText, row.nextText].join("; "))
            )
        at.list = {bob: list("BOB"), sam: list("SAM"), gus: list("GUS")}
        const pages = go => ({
            menu: Array.from(go.json("/menuData/apps/Chores", {}))
                .flatMap(entry => Array.from(entry.subscreens || [], each => each.name))
                .filter(each => ["MyChores", "Everyone", "Find", "Ideas"].includes(each))
                .join(),
            file: go.file(FIND, {state: "all"}),
            find: go.page(FIND, {state: "ChorePaused"})
        })
        at.bob = visitThen("BOB", go => ({...pages(go), week: go.page(WEEK)}))
        at.gus2 = visitThen("GUS", go => ({...pages(go), ideas: go.page(IDEAS)}))
        // the page is refused to who is not here, whoever they are on this server, and to who has Chores no more. With less of it a member sees and does less
        const refusal = go =>
            [WEEK, FIND, IDEAS].map(path => has(go.page(path), "is not authorized for", "Mop the hall", "Dust")).join()
        at.outside = ["PAT", "ADA"].map(name => visitThen(name, refusal, null))
        const turn = (isOn, apps, capabilities = []) => {
            const on = isOn ? "Y" : "N"
            visit("BOB", go => {
                for (const householdMemberId of apps)
                    go.post("Household/Access/switchApp", {householdMemberId, switchKey: "Chores", on})
                for (const userPermissionId of capabilities)
                    go.post("Household/People/MemberDetail/switchCapability", {
                        ...{householdMemberId: at.carol, userPermissionId, on}
                    })
            })
        }
        turn(false, [at.gus, at.carol])
        at.without = ["GUS", "CAROL"].map(name => visitThen(name, refusal))
        turn(true, [at.gus, at.carol])
        const shown = () => {
            const {days, cards} = weekOf("CAROL")
            const {main, mayGive} = cards["Put the bins out"]
            return [days.length, main, mayGive, inChores("CAROL", () => String(ideas.mayAdd()))].join()
        }
        const capabilities = ["CHORE_EDIT", "CHORE_DO", "CHORE_VIEW"]
        at.less = [shown(), ...capabilities.map(permission => (turn(false, [], [permission]), shown()))]
        turn(true, [], capabilities)
    },
    then() {
        at.list.bob.includes("=1+1 Sweep; 2 weeks after it was last done; You and SAM Jones take turns; ; Tomorrow")
        // whoever reads it is the first of them
        at.list.sam.includes("=1+1 Sweep; 2 weeks after it was last done; You and BOB Jones take turns; ; Tomorrow")
        at.list.bob.includes("Wash the car; Every week on Monday; CAROL Jones; Yesterday; Monday")
        at.list.bob.some(row => row.startsWith("Sort the photos")) == false
        at.list.gus == ["Water the plants; Every week on Friday; You; ; Friday"]
        at.bob.menu == "MyChores,Everyone,Find,Ideas"
        at.gus2.menu == "MyChores"
        const [head, ...lines] = at.bob.file.trim().split("\n")
        head == "Chore,When,Who,Last done,Next,State"
        lines.length == 8
        lines.includes("'=1+1 Sweep,2 weeks after it was last done,BOB Jones and SAM Jones take turns,,2049-01-07,Active")
        lines.includes("Wash the car,Every week on Monday,CAROL Jones,2049-01-05,2049-01-11,Active")
        has(at.gus2.file, "Water the plants", "Rake", "SAM", "Sort") == "Water the plants"
        has(at.bob.find, "Sort the photos", "Paused", "Rake the leaves") == "Sort the photos,Paused"
        const parts = ["Everyone", "What is to do is here once for each chore, with its next day", "expectedRevision"]
        has(at.bob.week, ...parts) == parts.join()
        has(at.gus2.ideas, "Somebody of the household adds the chores.", "Wash the dishes") ==
            "Somebody of the household adds the chores."
        const refused = Array(3).fill("is not authorized for").join()
        at.outside == [refused, refused]
        at.without == [refused, refused]
        // without CHORE_EDIT nothing is given on, without CHORE_DO too no idea is added but what one has is done, and without CHORE_VIEW there is one's own alone
        at.less == ["5,done,true,true", "5,done,false,true", "5,done,false,false", "2,done,false,false"]
    }
})

feature(
    "ideas are chosen and become chores once, for whom the person may name, and the season is of the home's half of the world",
    {
        when() {
            const fields = list =>
                Object.fromEntries(
                    list.flatMap((row, no) => Object.entries(row).map(([name, value]) => [name + "_" + no, value]))
                )
            const chosen = keys => ({_isMulti: "true", ...fields(keys.map(ideaKey => ({ideaKey, isChosen: "Y"})))})
            const added = (keys, all, own = {}) => ({
                _isMulti: "true",
                pressKey: "HCWPRESS",
                ...fields([{ideaKey: "all", who: all}, ...keys.map(ideaKey => ({ideaKey, who: own[ideaKey] || "same"}))])
            })
            const keys = ["makeBed", "bins", "bathroom", "dust", "lawn", "tires", "fridge", "beds", "vacuum", "gutters"]
            at.child = visitThen("SAM", go => ({
                page: go.page(IDEAS),
                who: go.page(IDEAS, {chosen: "dust"}),
                none: go.post(IDEAS + "/choose", {_isMulti: "true", ideaKey_0: "makeBed"}).error,
                names: code(go.post(IDEAS + "/add", added(["makeBed", "dust"], id("SAM"), {dust: id("BOB")})).error),
                after: chores("Make the bed").length
            }))
            at.adult = visitThen("BOB", go => {
                const count = () => rows(CHORE, {organizationPartyId: id("JONES")}).length
                const before = count()
                const early = go.post(IDEAS + "/add", added(["gutters"], "anyone")).error
                const said = go.post(IDEAS + "/season", {month: "9"}).error
                const chooses = go.post(IDEAS + "/choose", chosen(keys)).error
                const who = go.page(IDEAS, {chosen: keys.join()})
                const press = added(keys, "anyone", {makeBed: id("SAM")})
                const errors = [go.post(IDEAS + "/add", press), go.post(IDEAS + "/add", press)].map(out => out.error || "").join()
                return {early, said, chooses, who, errors, added: count() - before}
            })
            const spring = householdPartyId =>
                [ideas.springOf(householdPartyId).month, ideas.springOf(householdPartyId).isAsked].join()
            const gutters = ideas.IDEAS.find(({key}) => key === "gutters")
            const inYear = month => ideas.scheduleOf(gutters, {today: "2049-05-20", spring: {month}}).firstDueDate
            const lawn = ideas.IDEAS.find(({key}) => key === "lawn")
            at.lawn = [
                ["2049-01-06", "3"],
                ["2049-10-30", "3"],
                ["2049-06-01", "3"],
                ["2049-01-06", "9"],
                ["2049-06-01", "9"],
                ["2049-01-06", "0"]
            ].map(([today, month]) => ideas.scheduleOf(lawn, {today, spring: {month}}).firstDueDate)
            at.spring = {bob: inChores("BOB", spring), carol: inChores("CAROL", spring), days: ["3", "9"].map(inYear).join()}
            at.page = inChores("CAROL", householdPartyId => ideas.page({householdPartyId, chosen: ""}))
            // every idea is one that store#Chore takes
            at.refusedIdeas = inChores("BOB", () =>
                ideas.IDEAS.filter(idea => {
                    const {dateList} = service(C + "find#ChoreDates", {
                        ...ideas.scheduleOf(idea, {today: "2049-01-06", spring: {month: "3"}}),
                        dateCount: 1
                    })
                    const isOk =
                        !ec.message.hasError() && (idea.schedule.scheduleEnumId === "ChsWhenever" || dateList.length === 1)
                    ec.message.clearErrors()
                    return !isOk || [idea.name, idea.instructions, idea.note || ""].some(words => words.length > 255)
                }).map(({key}) => key)
            )
            system(() => {
                make("mantle.party.contact.ContactMech", {
                    contactMechId: id("ADDRESS"),
                    contactMechTypeEnumId: "CmtPostalAddress"
                })
                make("mantle.party.contact.PostalAddress", {
                    contactMechId: id("ADDRESS"),
                    address1: "1 Beach Road",
                    countryGeoId: "NZL"
                })
                make("mantle.party.contact.PartyContactMech", {
                    ...{partyId: id("JONES"), contactMechId: id("ADDRESS"), contactMechPurposeId: "PostalPrimary", fromDate: 0}
                })
            })
            at.known = inChores("CAROL", spring)
            // near the equator the country says nothing, and the person may say that there are none, and say it again
            system(() =>
                kit
                    .rows("mantle.party.contact.PostalAddress", {contactMechId: id("ADDRESS")})[0]
                    .set("countryGeoId", "SGP")
                    .update()
            )
            const answered = (go, month) => {
                go.post(IDEAS + "/season", {month})
                return has(go.page(IDEAS), ...ASKED)
            }
            const ASKED = ["When does spring begin", "There are no seasons where you live.", '"Change"', "Mow the lawn", "Autumn"]
            at.near = visitThen("CAROL", go => [
                has(go.page(IDEAS), ...ASKED),
                answered(go, "0"),
                answered(go, ""),
                answered(go, "3")
            ])
        },
        then() {
            const parts = ["Kitchen", "Wash the dishes", "When does spring begin", "We have no seasons", "Go on"]
            // what belongs to a season is there once it is known which one it is
            has(at.child.page, ...parts, "Autumn", "Mow the lawn") == parts.join()
            // a child may say themself and anyone
            has(at.child.who, "Dust the shelves", "First: ", "From the top down", "Me", "Anyone", "BOB Jones", "CAROL Jones") ==
                "Dust the shelves,First: ,From the top down,Me,Anyone"
            at.child.none == "Choose at least one"
            // all of them or none
            at.child.names == "PERMISSION_DENIED"
            at.child.after == 0
            at.adult.early == "Choose one of those offered"
            String([at.adult.said, at.adult.chooses]) == ","
            has(at.adult.who, "Who does them?", "As chosen above", "SAM Jones", "Clean the gutters") ==
                "Who does them?,As chosen above,SAM Jones,Clean the gutters"
            at.adult.errors == ","
            at.adult.added == 10
            chores("Dust the shelves")[0].assignmentEnumId == "ChaAnyone"
            chores("Make the bed")[0].assignmentEnumId == "ChaOne"
            chores("Put the bins out").length == 2
            at.spring.bob == "9,true"
            at.spring.carol == ",true"
            at.spring.days == "2049-11-14,2050-05-14"
            const said = key => at.page.ideas.find(idea => idea.ideaKey === key)?.haveText
            String([said("dust"), said("bins"), said("oven"), said("gutters")]) == "It is there already,It is there already,,"
            at.refusedIdeas == []
            at.known == "9,false"
            at.lawn == ["2049-04-01", "2050-04-01", "2049-06-05", "2049-01-10", "2049-10-01", "2049-01-10"]
            at.near ==
                [
                    "When does spring begin",
                    'There are no seasons where you live.,"Change",Mow the lawn',
                    "When does spring begin",
                    '"Change",Mow the lawn,Autumn'
                ]
        }
    }
)

feature("a chore in another zone than the household's is in the week too, on the nearest day", {
    when() {
        const add = (choreName, timeZone, firstDueDate) =>
            service(C + "store#Chore", {
                ...{choreName, timeZone, firstDueDate, scheduleEnumId: "ChsDays", rrule: "FREQ=WEEKLY"},
                ...{assignmentEnumId: "ChaOne", partyIdList: [id("SAM")]}
            })
        const done = choreName => words.act("complete", {workEffortId: openOf(choreName), clientRef: "HCW" + choreName})
        // half past twelve on Monday in Chicago, and still Sunday evening in Honolulu
        const monday = Date.UTC(2049, 0, 11, 6, 30)
        // noon on the Sunday after it, and Monday morning in Auckland
        const sunday = Date.UTC(2049, 0, 17, 18)
        inChores(
            "BOB",
            () => {
                add("Honolulu done", "Pacific/Honolulu", "2049-01-10")
                add("Honolulu open", "Pacific/Honolulu", "2049-01-10")
                add("Auckland done", "Pacific/Auckland", "2049-01-18")
                add("Auckland open", "Pacific/Auckland", "2049-01-18")
                add("Chicago open", "America/Chicago", "2049-01-18")
                done("Honolulu done")
            },
            monday
        )
        const of = (millis, filter) =>
            inChores(
                "BOB",
                householdPartyId => {
                    const {parts, isEmpty} = words.everyone({householdPartyId, ...filter})
                    const cards = parts.flatMap(({title, cards: list}) =>
                        list
                            .filter(card => /^(Honolulu|Auckland|Chicago) /.test(card.choreName))
                            .map(card => [title, card.choreName, card.dueText].join("; "))
                    )
                    return {cards, isEmpty, isShown: parts.length > 0}
                },
                millis
            )
        at.onMonday = of(monday)
        inChores("BOB", () => done("Auckland done"), sunday)
        at.onSunday = of(sunday)
        at.filtered = [of(sunday, {who: id("SAM"), state: "done"}), of(sunday, {state: "ready"})]
    },
    then() {
        at.onMonday.cards == ["Today; Honolulu open; Today", "Today; Honolulu done; Today", "Sunday; Honolulu done; Sunday"]
        // what is due there on the next Monday is not here, where it is not that day there yet
        at.onSunday.cards ==
            [
                "Still to do; Honolulu open; Since Jan 10",
                "Today; Honolulu done; Today",
                "Today; Auckland open; Today",
                "Today; Auckland done; Today",
                "Monday; Honolulu done; Monday"
            ]
        at.filtered.map(({isEmpty, isShown}) => isEmpty !== isShown) == [true, true]
        at.filtered[1].isEmpty == true
    }
})
