// The chores of a person's day (plan/design-home-auto.md §1.3, §4.4, §4.6; service/ironstone/home/ChoreToday.js): each chore of theirs once and nobody else's, that a
// press on Today does what the card's does and once, whom one may ask, the look, what one puts off, and what counts on the badge. What the services of a chore
// allow is mr-mantle's ChoreActs and ChoreLooks. Bob organizes the Jones household and is in the Elder one too, Carol and the child Sam live there, Gus is a guest
// without Chores at first, Dee comes later and may do none that is not hers, and Pat works for Bob Jones Consulting and is of no household.
// Run: ./moq test mr-home --spec HomeChoreToday
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HCT", call, login, signedInAgo})
const {id, make, rows, system, organization, person, joins, doing} = kit
const {walk} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const words = ec.resource.script("component://mr-home/service/ironstone/home/Chores.js")
const {appOf} = ec.resource.script("component://mr-home/service/ironstone/home/Apps.js")
const [TASK, TIME, CHORE] = ["mantle.work.effort.WorkEffort", "mantle.work.chore.ChoreOccurrence", "mantle.work.chore.Chore"]
const [T, C] = ["ironstone.home.TodayServices.", "mantle.work.ChoreServices."]
const SOURCES = [{service: "ironstone.home.ChoreTodayServices.get#TodayItems", label: "Chores", appKey: "Chores"}]
const at = {}
const code = error => /\b([A-Z]+_[A-Z_]+):/.exec(error || "")?.[1] || error || ""
const service = (name, parameters = {}) => ec.service.sync().name(name).parameters(parameters).call() || {}
// something done as the person on a page of an app, opened for the household; what is done in it by the same person is of the same sign-in
let current = null
function under(name, body, page = "Today", home = "JONES") {
    const key = [name, page, home].join()
    if (current === key) return answered(() => body(id(home)))
    const before = current
    current = key
    try {
        return doing(
            name,
            () => {
                const {capabilities, experience, householdPartyId} = service(
                    "ironstone.home.ContextServices.get#HouseholdContext",
                    {
                        ...{householdPartyId: id(home), appKey: page}
                    }
                )
                ec.context.putAll({householdPartyId, capabilities, experience})
                return body(householdPartyId)
            },
            0,
            page
        )
    } finally {
        current = before
    }
}
function answered(body) {
    try {
        const out = body() || {}
        return ec.message.hasError() ? {error: ec.message.getErrorsString()} : out
    } catch (error) {
        return {error: String(error.message)}
    } finally {
        ec.message.clearErrors()
    }
}
// the same for a list of things that one person does, in their order
const all = (name, body) => {
    const {list, error} = under(name, () => ({list: body()}))
    if (error) throw new Error(error)
    return list
}
const day = (name, view = "mine") => under(name, () => service(T + "get#TodayView", {sourceServiceNames: SOURCES, view}))
const itemsOf = view => [...view.waiting, ...view.groups.flatMap(group => Array.from(group.items))]
const itemOf = (view, title) => itemsOf(view).find(item => item.title.includes(title))
const keysOf = item => Array.from(item?.actions || [], action => action.key.replace(/:.*/, "")).join("+")
// "group: titles | ...", with what each offers
const lines = view =>
    view.error ||
    [{key: "waiting", items: view.waiting}, ...view.groups]
        .map(({key, items}) => key + ": " + Array.from(items, item => item.title + " " + keysOf(item)).join())
        .filter(text => !text.endsWith(": "))
        .join(" | ")
const act = (name, item, actionKey, more = {}) =>
    under(name, () => {
        const {itemKey, title} = item
        const given = {
            itemKey,
            title,
            appKey: "Chores",
            actionKey,
            sourceServiceNames: SOURCES,
            clientRef: ec.user.randomString(24)
        }
        return service(T + "act#TodayItem", {...given, ...more})
    })
const said = ({error, message, canUndo}) => (error ? code(error) : [message, !!canUndo].join())
const timesOf = choreName => rows(TIME, {choreId: rows(CHORE, {choreName, organizationPartyId: id("JONES")})[0].choreId})
const openOf = choreName => timesOf(choreName).find(row => !row.outcomeEnumId)?.workEffortId
const statusOf = workEffortId => rows(TASK, {workEffortId})[0].statusId
const counts = name => under(name, () => service(T + "get#ShellCounts").counts)
const badge = name => (({today, overdue}) => [today, overdue].join())(counts(name))
const DAILY = {scheduleEnumId: "ChsDays", rrule: "FREQ=DAILY"}
// a daily chore whose open time waits since some days ago
function add(choreName, who, days = 0, more = {}) {
    const people = who ? {assignmentEnumId: "ChaOne", partyIdList: [id(who)]} : {assignmentEnumId: "ChaAnyone"}
    under("BOB", () => service(C + "store#Chore", {choreName, ...DAILY, ...people, ...more}), "Chores")
    if (days)
        system(() =>
            rows(TIME, {workEffortId: openOf(choreName)})[0]
                .setAll({scheduledDate: new Date(Date.now() - days * 86400000), occurrenceKey: "waits"})
                .update()
        )
}

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            organization("ELDER", true)
            organization("CONSULTING", false)
            for (const name of ["BOB", "CAROL", "SAM", "GUS", "PAT"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("BOB", "ELDER", "Member", "MEMBER")
            at.carol = joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            at.gus = joins("GUS", "JONES", "Guest", "GUEST")
            make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id("PAT"), fromDate: 0})
        })
        add("Put the bins out", "SAM", 3)
        add("Feed the cat", "SAM")
        add("Sweep the porch", null)
        add("Tidy the shelf", "SAM", 0, {scheduleEnumId: "ChsWhenever", rrule: null})
        add("Water the plants", "CAROL", 0, {helpNote: "Not the cactus"})
        add("Clean the gutters", "SAM", 0, {lookRequired: true, lookReason: "Have an adult check the ladder"})
    }
})

feature("each chore of a person that is due is on their day once, with what they may do, and nobody has a word of another's", {
    when() {
        const days = ["SAM", "CAROL", "BOB"].map(name =>
            all(name, () => [day(name), badge(name), name === "BOB" && day(name, "household")])
        )
        const [SAM, CAROL, BOB] = days.map(([mine]) => mine)
        return {SAM, CAROL, BOB, GUS: day("GUS"), shared: days[2][2], badges: days.map(([, count]) => count)}
    },
    then({SAM, CAROL, BOB, GUS, shared, badges}) {
        // what needs no day, and what comes later, are in Chores alone
        lines(SAM) ==
            "earlier: Put the bins out done+start+help | today: Clean the gutters start+help,Feed the cat done+start+help | anyone: Sweep the porch take+done+start"
        const [bins, ladder] = ["bins", "gutters"].map(title => itemOf(SAM, title))
        String([bins.whenText.startsWith("Since "), bins.isLate, bins.canSnooze, bins.appKey]) == "true,true,true,Chores"
        ladder.detailList.join(" ") == "Have an adult check the ladder BOB Jones or CAROL Jones can look at it before it is done."
        ladder.actions[0].isButton == true
        lines(CAROL) == "today: Water the plants done+start+help | anyone: Sweep the porch take+done+start"
        itemOf(CAROL, "plants").detailList.join() == "Not the cactus"
        lines(BOB) == "anyone: Sweep the porch take+done+start"
        lines(GUS) == ""
        // the household's view tells no more of who has what
        lines(shared) == "anyone: Sweep the porch take+done+start"
        // a child is not told how many are late
        badges.join(" ") == "3,0 1,0 0,0"
    }
})

feature("a press on Today is that of the card: once for its key, with one next time, and taken back by the same service", {
    when() {
        const workEffortId = openOf("Feed the cat")
        const press = {clientRef: "HCTPRESS1", pressedDate: String(Date.now())}
        const [cat, twice, times, after, undone] = all("SAM", () => {
            const item = itemOf(day("SAM"), "cat")
            const done = [1, 2].map(() => said(act("SAM", item, "done", press)))
            const count = timesOf("Feed the cat").length
            const then = day("SAM")
            return [item, done, count, then, [act("SAM", item, "done", {undo: true}), statusOf(workEffortId), badge("SAM")]]
        })
        // on the card first, and then on a page of Today that was open since before
        const card = under("CAROL", () => words.act("complete", {workEffortId, clientRef: "HCTCARD1"}), "Chores")
        const late = act("SAM", cat, "done")
        const [takes, taken, count] = all("CAROL", () => {
            const item = itemOf(day("CAROL"), "porch")
            return [item, said(act("CAROL", item, "take")), badge("CAROL")]
        })
        const has = [count, itemOf(day("BOB"), "porch")]
        const given = [
            ...all("CAROL", () => [said(act("CAROL", takes, "take", {undo: true})), badge("CAROL")]),
            keysOf(itemOf(day("BOB"), "porch"))
        ]
        return {
            twice,
            times,
            after,
            undone,
            isCard: card.isChanged,
            late,
            timesLate: timesOf("Feed the cat").length,
            taken,
            has,
            given
        }
    },
    then({twice, times, after, undone, isCard, late, timesLate, taken, has, given}) {
        twice.join(" | ") == "Done: Feed the cat. Next: Tomorrow,true | Done: Feed the cat. Next: Tomorrow,true"
        times == 2
        itemOf(after, "cat") == null
        String([undone[0].error || "", undone[1], undone[2]]) == ",WeInPlanning,3,0"
        isCard == true
        // the words of the card
        said(late) == "CAROL Jones did this,false"
        timesLate == 2
        taken == "You do Sweep the porch,true"
        String([has[0], has[1] == null]) == "2,0,true"
        given.join() == ",false,1,0,take+done+start"
    }
})

feature("whom one asks for help is of the source's list, anybody else is refused, and who is asked answers on their own day", {
    when() {
        const [bins, refused, nobody, asked, shown] = all("SAM", () => {
            const item = itemOf(day("SAM"), "bins")
            return [
                item,
                ["GUS", "PAT", "SAM"].map(name => code(act("SAM", item, "help", {personPartyId: id(name)}).error)),
                code(act("SAM", item, "help").error),
                said(act("SAM", item, "help", {personPartyId: id("CAROL"), text: "They are heavy"})),
                itemOf(day("SAM"), "bins").caption
            ]
        })
        const {personList, anyoneText} = bins.actions.find(({key}) => key === "help")
        const question = itemOf(day("CAROL"), "bins")
        const others = itemOf(day("BOB"), "bins")
        const back = [act("SAM", bins, "help", {undo: true}), itemOf(day("CAROL"), "bins")]
        // asked to swap too, she says yes to the help: she has it then and is asked about it, one line with the answers beside Done
        const swaps = {workEffortId: openOf("Put the bins out"), helpKindEnumId: "WhkSwap", askedPartyId: id("CAROL")}
        under("SAM", () => words.ask({...swaps, clientRef: "HCTSWAP"}), "Chores")
        act("SAM", bins, "help", {personPartyId: id("CAROL")})
        const [agreed, once, swap, counted, no, after] = all("CAROL", () => {
            const yes = said(act("CAROL", itemOf(day("CAROL"), "asks you for help"), "yes"))
            const view = day("CAROL")
            const both = itemOf(view, "bins")
            const count = badge("CAROL")
            return [yes, view, both, count, said(act("CAROL", both, both.actions[2].key)), keysOf(itemOf(day("CAROL"), "bins"))]
        })
        return {
            personList,
            anyoneText,
            refused,
            nobody,
            asked,
            shown,
            question,
            others,
            back,
            agreed,
            once,
            swap,
            counted,
            no,
            after
        }
    },
    then({
        personList,
        anyoneText,
        refused,
        nobody,
        asked,
        shown,
        question,
        others,
        back,
        agreed,
        once,
        swap,
        counted,
        no,
        after
    }) {
        Array.from(personList, row => row.name).join() == "BOB Jones,CAROL Jones"
        anyoneText == "Anyone"
        refused.every(Boolean) == true
        nobody == "PERSON_REQUIRED"
        asked == "You asked CAROL Jones for help,true"
        shown == "You asked CAROL Jones for help"
        String([question.kind, question.title, keysOf(question), question.canSnooze]) ==
            "waiting,SAM Jones asks you for help: Put the bins out,yes+no,false"
        question.detailList.join() == "They are heavy"
        // nobody but who was asked
        others == null
        String([back[0].error || "", back[1] == null]) == ",true"
        agreed == "You help with Put the bins out,false"
        itemsOf(once).filter(item => item.title.includes("bins")).length == 1
        String([keysOf(swap), swap.kind, swap.caption]) == "done+yes+no,chore,with SAM Jones · SAM Jones asks you to swap"
        counted == "2,1"
        no == "Not this time: Put the bins out,false"
        after == "done+start+help"
    }
})

feature(
    "a chore that asks for a look has no Done on Today either, waits off the day and the badge, and comes back with what is still to do",
    {
        when() {
            const gutters = () => itemOf(day("SAM"), "gutters")
            const [ladder, refused, steps, waits] = all("SAM", () => {
                const item = gutters()
                const no = code(act("SAM", item, "done").error)
                return [item, no, ["start", "ready"].map(key => said(act("SAM", item, key))), [gutters(), badge("SAM")]]
            })
            const [look, rinse] = all("BOB", () => {
                const item = itemOf(day("BOB"), "gutters")
                return [item, said(act("BOB", item, "no", {text: "Rinse the pipe"}))]
            })
            const [more, own, taken] = all("SAM", () => {
                const found = [rinse, gutters(), badge("SAM")]
                act("SAM", ladder, "ready")
                const no = code(act("SAM", look, "yes").error)
                return [found, no, [act("SAM", ladder, "ready", {undo: true}), keysOf(gutters())]]
            })
            taken.push(itemOf(day("BOB"), "gutters"))
            act("SAM", ladder, "ready")
            return {
                ...{refused, steps, waits, look, own, more, taken},
                good: said(all("BOB", () => [act("BOB", itemOf(day("BOB"), "gutters"), "yes")])[0]),
                done: timesOf("Clean the gutters")
                    .filter(row => row.outcomeEnumId === "ChoDone")
                    .map(row => row.doneByPartyId)
                    .join()
            }
        },
        then({refused, steps, waits, look, own, more, taken, good, done}) {
            refused == "LOOK_REQUIRED"
            steps.join(" | ") == "Working on it: Clean the gutters,false | Ready to look at: Clean the gutters,true"
            String([waits[0] == null, waits[1]]) == "true,1,0"
            String([look.kind, keysOf(look), look.actions[1].needsText, look.detailList[0]]) ==
                "waiting,yes+no,true,Have an adult check the ladder"
            own != ""
            more[0] == "One more thing for Clean the gutters: Rinse the pipe,false"
            more[1].detailList.includes("One more thing: Rinse the pipe") == true
            more[2] == "2,0"
            String([taken[0].error || "", taken[1], taken[2] == null]) == ",ready+help,true"
            good == "Done: Clean the gutters,true"
            done == id("SAM")
        }
    }
)

feature("what one puts off is off their own day and badge alone, and the chore keeps its date", {
    when() {
        const dateOf = name => String(rows(TASK, {workEffortId: openOf(name)})[0].estimatedCompletionDate)
        const before = ["Put the bins out", "Sweep the porch"].map(dateOf).join()
        const [view, off, now] = all("CAROL", () => {
            const seen = day("CAROL")
            return [
                seen,
                ["bins", "porch"].map(name => said(act("CAROL", itemOf(seen, name), "snooze"))),
                [lines(day("CAROL")), badge("CAROL")]
            ]
        })
        const others = [
            ...all("SAM", () => [keysOf(itemOf(day("SAM"), "bins")), badge("SAM")]),
            keysOf(itemOf(day("BOB"), "porch"))
        ]
        const mine = under(
            "CAROL",
            home => ({cards: words.mine(home).sections.flatMap(({cards}) => cards.map(card => card.choreName))}),
            "Chores"
        )
        const [back, again] = all("CAROL", () => [
            ["bins", "porch"].map(name => said(act("CAROL", itemOf(view, name), "snooze", {undo: true}))),
            badge("CAROL")
        ])
        const after = ["Put the bins out", "Sweep the porch"].map(dateOf).join()
        // no chore of somebody else's
        return {before, after, off, now, others, mine, back, again, refused: act("SAM", itemOf(view, "plants"), "snooze").error}
    },
    then({before, after, off, now, others, mine, back, again, refused}) {
        off.join(" | ") == "Put the bins out is back tomorrow at 9:00,true | Sweep the porch is back tomorrow at 9:00,true"
        now.join(" ") == "today: Water the plants done+start+help 1,0"
        others.join(" ") == "done+start+help 1,0 take+done+start"
        after == before
        // Chores itself has them as before
        String(["Put the bins out", "Sweep the porch"].map(name => mine.cards.includes(name))) == "true,true"
        back.join(" | ") == ",false | ,false"
        again == "2,1"
        !!refused == true
    }
})

feature(
    "a guest with Chores has what names them and no word of the rest, who may do no chores is offered none of anybody's, and the badge is told when Chores goes on or off",
    {
        when() {
            const capture = ec.factory.getTool("NotificationCapture")
            const turn = (householdMemberId, on) =>
                under(
                    "BOB",
                    householdPartyId => {
                        const given = {householdPartyId, householdMemberId, appKey: "Chores", on}
                        service("ironstone.home.AccessServices.store#MemberApp", given)
                    },
                    "Household"
                ).error || ""
            const told = () =>
                capture
                    .getMessages("shellCounts")
                    .map(({userIds, message}) => Array.from(userIds).join() + " " + message.suites.home?.today)
                    .sort()
                    .join()
            const wanted = [id("DEE") + " 0", id("GUS") + " 1"].join()
            system(() => {
                person("DEE", true)
                at.dee = joins("DEE", "JONES", "Member", "MEMBER")
                const given = {organizationPartyId: id("JONES"), userPermissionId: "CHORE_DO", userId: id("DEE")}
                rows("mantle.party.OrganizationPermission", given).forEach(row => row.delete())
            })
            add("Mow the lawn", "GUS", 1)
            add("Fold the towels", "DEE")
            // it came on with the chore
            const off = turn(at.gus, false)
            const before = lines(day("DEE"))
            capture.enable()
            try {
                const errors = off + turn(at.gus, true) + turn(at.dee, false)
                for (let looks = 0; looks < 150 && told() !== wanted; looks++) sleep(20)
                return {
                    before,
                    errors,
                    wanted,
                    told: told(),
                    guest: all("GUS", () => [day("GUS"), badge("GUS"), lines(day("GUS", "household"))])
                }
            } finally {
                capture.disable()
                capture.clear()
            }
        },
        then({before, errors, wanted, told, guest}) {
            // hers is hers to do, and what anyone can do is not for her
            before == "today: Fold the towels done+start+help"
            errors == ""
            told == wanted
            lines(guest[0]) == "earlier: Mow the lawn done+start+help"
            // a guest may ask anyone, and is told of nobody by name
            itemOf(guest[0], "lawn").actions[2].personList.length == 0
            guest[1] == "1,1"
            guest[2].includes("porch") == false
        }
    }
)

feature("an Undo on Today that is older than what somebody did with the chore since changes nothing, and says so", {
    when() {
        add("Wind the clock", "BOB")
        const workEffortId = openOf("Wind the clock")
        const press = {itemKey: TASK + ":" + workEffortId, itemAppKey: "Chores", actionKey: "done", title: "Wind the clock"}
        const post = more =>
            visit("BOB", go => go.post("Today/Home/act", {...press, clientRef: ec.user.randomString(24), ...more}))
        const isDoneBy = () => [statusOf(workEffortId), rows(TIME, {workEffortId})[0].doneByPartyId].join()
        const {canUndo, revision} = post()
        const undo = {undo: "Y", expectedRevision: revision}
        for (const verb of ["reopen", "complete"])
            under("CAROL", () => words.act(verb, {workEffortId, clientRef: "HCTCLOCK" + verb}), "Chores")
        const older = [post(undo), isDoneBy()]
        // that of the terminal, and one of the page as it is now
        const done = {
            doneKey: press.itemKey,
            doneAppKey: "Chores",
            doneActionKey: "done",
            doneText: "Done",
            doneRevision: revision
        }
        const terminal = visit("BOB", go => [
            /expectedRevision=(\d+)/.exec(go.page("Today/DayTui", done))?.[1],
            go.post("Today/DayTui/act", {...press, ...undo, pressKey: "HCTCLOCK"}).screenParameters?.doneText
        ])
        const now = String(rows(TIME, {workEffortId})[0].revision)
        const newer = [post({...undo, expectedRevision: now}), isDoneBy()]
        // as it was for the features after this
        under("BOB", () => words.act("complete", {workEffortId, clientRef: "HCTCLOCKEND"}), "Chores")
        return {canUndo, revision, older, terminal, newer}
    },
    then({canUndo, revision, older, terminal, newer}) {
        canUndo == true
        older[0].messageInfos.map(({type, message}) => type + ": " + message).join() ==
            "info: Wind the clock: This changed meanwhile. Look at it again"
        older[1] == "WeComplete," + id("CAROL")
        terminal == [String(revision), "This changed meanwhile. Look at it again"]
        newer[0].messageInfos.length == 0
        newer[1].startsWith("WeInPlanning") == true
    }
})

feature("from the + menu a chore is added and the page under it stays, for who may add one", {
    when() {
        const values = {choreName: "Rinse the cups", who: id("CAROL"), scheduleEnumId: "ChsWhenever", pageOperationKey: "HCTMENU"}
        return {
            made: visit("CAROL", go => go.post("Chores/ChoreForm/save", {...values, fromMenu: "Y"})),
            offer: ["CAROL", "GUS"].map(
                name => !!under(name, () => service("ironstone.home.ChoreTodayServices.get#ChoreOffer")).offer
            )
        }
    },
    then({made, offer}) {
        made.screenUrl == null
        made.messageInfos[0].message == "Chore added: Rinse the cups"
        Array.from(made.shownOn).join() == "/apps/Chores/MyChores,/apps/Today/Home"
        made.messageInfos[0].link.endsWith("choreId=" + made.choreId) == true
        offer.join() == "true,false"
    }
})

feature(
    "the badge has the chores of the household in use where the app is on, a push says nothing for who is in two, and a count that fails is left out",
    {
        when() {
            const pushed = name => system(() => service(T + "get#ShellCounts", {userId: id(name)})).counts
            const all = counts("CAROL")
            const push = [pushed("CAROL"), pushed("BOB")]
            const chores = appOf("Chores")
            const broken = {...chores, count: "ironstone.home.ChoreTodayServices.count#NotThere"}
            const {appCounts} = ec.resource.script("component://mr-home/service/ironstone/home/Today.js")
            const failed = under("CAROL", () => ({
                list: appCounts([broken, chores]).map(({today, late}) => [today, late].join())
            }))
            add("Air the beds", "BOB", 1)
            const bob = ["JONES", "ELDER"].map(
                home => under("BOB", () => service(T + "get#ShellCounts").counts, "Today", home).today
            )
            const {work} = doing("BOB", () => ({work: service("mantle.party.PartyServices.get#ShellCounts").counts.today}))
            const [row] = rows("mantle.party.HouseholdMemberApp", {householdMemberId: at.carol, appKey: "Chores"})
            system(() => row.set("thruDate", new Date(Date.now() - 1000)).update())
            return {all, push, failed, bob, work, off: counts("CAROL")}
        },
        then({all, push, failed, bob, work, off}) {
            String([all.today, all.overdue]) == "2,1"
            String([push[0].today, push[0].overdue]) == "2,1"
            String([push[1].today, Array.from(push[1].byPage)]) == ",today,overdue"
            failed.list.join(" ") == "2,1"
            bob.join() == "1,0"
            // Mantle's own count, which is BOSS's, has none
            work == 0
            off.today == 0
        }
    }
)
