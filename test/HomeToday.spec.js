// Today of HOME (plan/design-core-apps.md §5; service/ironstone/home/Today.js): what of a household's and of one's own things is on whose day,
// what is done there and taken back, the counts of the badge, and what a person says of themself. Bob and Carol Jones live with Sam, a child; Gus
// is a guest there, Bob is in his mother's household too and works at Bob Jones Consulting, and Nell is in no household now. Ada has left the
// Joneses, and Tess is a client of the business's projects.
// Run: ./moq test mr-home --spec HomeToday
const {id, make, rows, system, organization, person, joins, memberId, change, doing, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HDY", call, login, signedInAgo})
const WORK = "mantle.work.effort.WorkEffort"
const PARTY = WORK + "Party"
const HOME = "ironstone.home."
const ZONE = "America/Denver"
const at = days => new Date(Date.now() + 86400000 * days)
const sync = (name, parameters = {}) => ec.service.sync().name(name).parameters(parameters).call()
// something done as the person on a page of Today, opened for a household or for none
const under = (name, home, body) =>
    doing(
        name,
        () => {
            const context = sync(HOME + "ContextServices.get#HouseholdContext", {
                householdPartyId: home && id(home),
                appKey: "Today"
            })
            return body(context)
        },
        0,
        "Today"
    )
const on = (name, home, service, parameters) => under(name, home, () => sync(service, parameters))
const day = (name, home, parameters = {}) => on(name, home, HOME + "TodayServices.get#TodayView", parameters)
const act = (name, home, itemName, actionKey, more = {}) =>
    on(name, home, HOME + "TodayServices.act#TodayItem", {
        itemKey: WORK + ":" + id(itemName),
        appKey: "Commons",
        actionKey,
        title: itemName,
        ...more
    })
const own = title => title.replace(/^HDY_/, "")
// "group: titles | group: titles", of the things of this spec
const lines = ({groups, events, error}) =>
    error ||
    [...groups, {key: "events", items: events}]
        .map(
            ({key, items}) =>
                key +
                ": " +
                Array.from(items, item => own(item.title))
                    .sort()
                    .join()
        )
        .filter(text => !text.endsWith(": "))
        .join(" | ")
const lineOf = (view, title) =>
    view.groups
        .flatMap(group => Array.from(group.items))
        .concat(Array.from(view.events))
        .find(item => own(item.title) === title)
const task = (name, ownerPartyId, whose, values) => {
    make(WORK, {
        workEffortId: id(name),
        workEffortName: id(name),
        workEffortTypeEnumId: "WetTask",
        statusId: "WeInPlanning",
        ownerPartyId,
        ...values
    })
    if (whose) make(PARTY, {workEffortId: id(name), partyId: id(whose), roleTypeId: "Assignee", fromDate: 0})
}
const statusOf = name => rows(WORK, {workEffortId: id(name)})[0].statusId
// the person's request to a path under /apps
function page(name, path, mode = "", post = null) {
    login(id(name), PASSWORD)
    try {
        const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml")
        if (mode) test.renderMode(mode)
        return test.render("apps/" + path, post || (mode ? {lastStandalone: "true"} : {}), post ? "post" : "get")
    } finally {
        ec.message.clearErrors()
        for (const key of ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"])
            ec.user.context.remove(key)
        login("john.doe")
    }
}

spec({
    setupSpec() {
        system(() => {
            for (const name of ["JONES", "ELDER"]) organization(name, true)
            organization("WORK", false)
            make("mantle.work.calendar.Calendar", {calendarId: id("JONES"), calendarName: "Jones", ownerPartyId: id("JONES")})
            change("mantle.party.HouseholdProfile", {organizationPartyId: id("JONES"), calendarId: id("JONES"), timeZone: ZONE})
            for (const name of ["BOB", "CAROL", "SAM", "GUS", "NELL", "ADA", "TESS"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("BOB", "ELDER", "Member", "MEMBER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("GUS", "JONES", "Guest", "GUEST")
            const householdMemberId = joins("ADA", "JONES", "Member", "MEMBER")
            change("mantle.party.HouseholdMember", {householdMemberId, fromDate: at(-9), thruDate: at(-1)})
            // the household's people have its calendar by its group, and these by themselves
            for (const name of ["BOB", "CAROL", "SAM"])
                make("mantle.work.calendar.CalendarShare", {
                    calendarId: id("JONES"),
                    userId: id(name),
                    permissionEnumId: "CalpEdit",
                    fromDate: 0
                })
            for (const [userGroupId, name] of [
                ["HOME_USERS", "NELL"],
                ["BOSS_USERS", "BOB"],
                ["BOSS_PROJECT_CLIENT", "TESS"]
            ])
                make("moqui.security.UserGroupMember", {userGroupId, userId: id(name), fromDate: 0})
            task("LATE", id("JONES"), "CAROL", {estimatedCompletionDate: at(-3)})
            task("FREE", id("JONES"), null, {estimatedCompletionDate: at(0)})
            task("GIFT", id("CAROL"), null, {estimatedStartDate: at(-1)})
            task("JOB", id("WORK"), "BOB", {estimatedCompletionDate: at(0)})
            // of no organization, given to Bob by who lives with him and by somebody else
            task("FAVOR", id("CAROL"), "BOB", {estimatedCompletionDate: at(0)})
            task("OFFER", id("TESS"), "BOB", {estimatedCompletionDate: at(0)})
            task("PLAN", id("NELL"), "NELL", {estimatedCompletionDate: at(0)})
            // on today in every time zone, at whatever hour this runs
            const dayAt = days => at(days).toISOString().slice(0, 10)
            make(WORK, {
                workEffortId: id("FAIR"),
                workEffortName: id("FAIR"),
                workEffortTypeEnumId: "WetEvent",
                statusId: "WeInPlanning",
                ownerPartyId: id("CAROL"),
                allDayStart: dayAt(-1),
                allDayEnd: dayAt(2)
            })
            make("mantle.work.calendar.CalendarWorkEffort", {calendarId: id("JONES"), workEffortId: id("FAIR")})
        })
    }
})

feature("a day has one's own and the household's, and the household's view nobody's own", {
    when() {
        return {
            carol: day("CAROL", "JONES"),
            bob: day("BOB", "JONES"),
            elder: day("BOB", "ELDER"),
            sam: day("SAM", "JONES"),
            gus: day("GUS", "JONES"),
            nell: day("NELL", null),
            shared: day("BOB", "JONES", {view: "household"}),
            asked: [day("GUS", "JONES", {view: "household"}), day("NELL", null, {view: "household"})].map(({view}) => view).join()
        }
    },
    then({carol, bob, elder, sam, gus, nell, shared, asked}) {
        lines(carol) == "earlier: GIFT,LATE | anyone: FREE | events: FAIR"
        lineOf(carol, "LATE").isLate == true
        lineOf(carol, "GIFT").isLate == false
        lineOf(carol, "GIFT").othersSee == false
        lineOf(carol, "FREE").othersSee == true
        lines(bob) == "today: FAVOR | anyone: FREE | events: FAIR"
        lines(elder) == ""
        lines(sam) == "anyone: FREE | events: FAIR"
        sam.isChild == true
        lines(gus) == ""
        lines(nell) == "today: PLAN"
        // what others have is there, and is late to nobody else
        lines(shared) == "today: LATE | anyone: FREE | events: FAIR"
        lineOf(shared, "LATE").isLate == false
        lineOf(shared, "LATE").caption.includes("CAROL") == true
        asked == "mine,mine"
    }
})

feature("an item is done, taken and put off by its owner's service, and each is taken back", {
    when() {
        const states = []
        const step = (out, state) => (out.error && states.push(out.error), states.push(state()), out)
        const done = step(act("CAROL", "JONES", "GIFT", "done"), () => statusOf("GIFT"))
        step(act("CAROL", "JONES", "GIFT", "done", {undo: true}), () => statusOf("GIFT"))
        step(act("SAM", "JONES", "FREE", "take"), () => lines(day("SAM", "JONES")))
        step(act("SAM", "JONES", "FREE", "take", {undo: true}), () => lines(day("SAM", "JONES")))
        // an event and a private task in which nobody has a part
        for (const name of ["FAIR", "GIFT"]) step(act("CAROL", "JONES", name, "snooze"), () => lines(day("CAROL", "JONES")))
        const others = lines(day("SAM", "JONES"))
        for (const name of ["FAIR", "GIFT"])
            step(act("CAROL", "JONES", name, "snooze", {undo: true}), () => lines(day("CAROL", "JONES")))
        return {done, states, others}
    },
    then({done, states, others}) {
        done.canUndo == true
        states.slice(0, 2).join() == "WeComplete,WeInPlanning"
        states[2].startsWith("today: FREE") == true
        states[3] == "anyone: FREE | events: FAIR"
        states[4] == "earlier: GIFT,LATE | anyone: FREE"
        states[5] == "earlier: LATE | anyone: FREE"
        others == "anyone: FREE | events: FAIR"
        states[7] == "earlier: GIFT,LATE | anyone: FREE | events: FAIR"
    }
})

feature("what is not on a person's day is not theirs to change there", {
    when() {
        return {
            outs: [
                act("BOB", "JONES", "GIFT", "done"),
                act("BOB", "JONES", "GIFT", "snooze"),
                act("GUS", "JONES", "FREE", "take"),
                act("NELL", null, "FREE", "done"),
                act("CAROL", "JONES", "GIFT", "erase"),
                act("CAROL", "JONES", "GIFT", "done", {appKey: "Unknown"})
            ].map(out => !!out.error),
            status: [statusOf("GIFT"), statusOf("FREE")].join(),
            parties: rows(PARTY, {workEffortId: id("FREE")}).filter(row => row.partyId === id("GUS")).length
        }
    },
    then({outs, status, parties}) {
        outs.every(refused => refused) == true
        status == "WeInPlanning,WeInPlanning"
        parties == 0
    }
})

feature("an app's items come by its source and are done by its own service, and one that fails is named", {
    when() {
        const source = noun => ({service: "ironstone.hometest.HomeTestServices.get#" + noun, label: noun, appKey: "HomeTest"})
        const sourceServiceNames = [source("NotThere"), source("TodayItems")]
        return {
            view: day("CAROL", "JONES", {sourceServiceNames}),
            acted: on("CAROL", "JONES", HOME + "TodayServices.act#TodayItem", {
                itemKey: "moqui.test.Chore:1",
                appKey: "HomeTest",
                actionKey: "skip",
                text: "full",
                sourceServiceNames
            }),
            asked: on("CAROL", "JONES", HOME + "TodayServices.act#TodayItem", {
                ...{itemKey: "moqui.test.Chore:1", appKey: "HomeTest", actionKey: "ask", sourceServiceNames},
                ...{personPartyId: "anyone", clientRef: "PRESS1", pressedDate: "12"}
            })
        }
    },
    then({view, acted, asked}) {
        Array.from(view.failedList).join() == "NotThere"
        const fish = lineOf(view, "Feed the fish")
        fish.actions[0].needsText == true
        // what a source says of an action comes to the page, and of a person nothing but the id and the name
        JSON.stringify([fish.actions[1].personList, fish.actions[1].anyoneText, fish.whenText, fish.detailList]) ==
            '[[{"partyId":"ONE","name":"One"}],"Anyone","At noon",["Two flakes"]]'
        asked.message == "moqui.test.Chore:1 ask false " + id("JONES") + " " + id("CAROL") + " anyone PRESS1 12"
        lineOf(view, "LATE") != null
        acted.message == "moqui.test.Chore:1 skip full false " + id("JONES") + " " + id("CAROL")
        acted.canUndo == true
    }
})

feature("what is added on Today is only one's own, and from the + menu the household's where it was chosen", {
    when() {
        const {workEffortId} = on("CAROL", "JONES", HOME + "TodayServices.add#TodayTask", {title: "HDY_SOCKS"})
        const seen = lines(day("BOB", "JONES", {view: "household"}))
        const make1 = (name, home, values) =>
            on(name, home, HOME + "TodayServices.create#HomeTask", {title: "HDY_BINS", ...values})
        const given = make1("CAROL", "JONES", {audience: "household", assignToPartyId: id("SAM")})
        const events = under("CAROL", "JONES", () => {
            const choicesNow = () => ec.resource.script("component://mr-home/service/ironstone/home/Today.js").calendarChoices()
            const seenBy = () => choicesNow()[1].text.replace(/^.*: /, "")
            const [choices, before] = [choicesNow(), seenBy()]
            // her own calendar, published by a link
            const link = {calendarId: choices[1].key, permissionEnumId: "CalpView", publish: true}
            sync("mantle.work.CalendarServices.share#Calendar", link)
            const published = seenBy()
            sync("mantle.work.CalendarServices.unshare#Calendar", {calendarId: link.calendarId, publish: true})
            const start = ec.l10n.format(at(2), "yyyy-MM-dd HH:mm")
            const made = sync(HOME + "TodayServices.create#HomeEvent", {
                title: "HDY_WALK",
                startDate: start,
                calendarId: choices[0].key,
                attendeePartyIds: [id("SAM")]
            })
            return {first: choices[0].key, seen: [before, published, seenBy()].join(), workEffortId: made.workEffortId}
        })
        return {
            owner: rows(WORK, {workEffortId})[0].ownerPartyId,
            assignees: rows(PARTY, {workEffortId})
                .map(row => row.partyId)
                .join(),
            seen,
            given:
                rows(WORK, {workEffortId: given.workEffortId})[0].ownerPartyId +
                rows(PARTY, {workEffortId: given.workEffortId})
                    .map(row => row.partyId)
                    .join(),
            refused: [make1("GUS", "JONES", {audience: "household"}), make1("NELL", null, {audience: "household"})]
                .map(out => !!out.error)
                .join(),
            firstCalendar: events.first,
            seenBy: events.seen || events.error,
            coming: rows(PARTY, {workEffortId: events.workEffortId})
                .map(row => row.partyId)
                .join()
        }
    },
    then({owner, assignees, seen, given, refused, firstCalendar, seenBy, coming}) {
        owner == id("CAROL")
        // whom the phone's task list goes by
        assignees == id("CAROL")
        seen.includes("SOCKS") == false
        given == id("JONES") + id("SAM")
        refused == "true,true"
        firstCalendar == id("JONES")
        seenBy == "only you see it,others see it too,only you see it"
        // who made it is on it as everybody is, by the calendar
        coming == id("SAM")
    }
})

feature("the badge counts the household of the page, and a push says nothing where it cannot know", {
    when() {
        const counts = (name, home) => on(name, home, HOME + "TodayServices.get#ShellCounts", {userId: id(name)}).counts
        const pushed = name => system(() => sync(HOME + "TodayServices.get#ShellCounts", {userId: id(name)})).counts
        // something late of the child's, which the client spec TodayPage has too
        system(() => task("ROOM", id("JONES"), "SAM", {estimatedCompletionDate: at(-3)}))
        return {
            sam: counts("SAM", "JONES"),
            carol: counts("CAROL", "JONES"),
            carolPushed: pushed("CAROL"),
            bob: counts("BOB", "JONES"),
            bobPushed: pushed("BOB"),
            nell: pushed("NELL")
        }
    },
    then({sam, carol, carolPushed, bob, bobPushed, nell}) {
        // late and planned before, the all-day event, and what she added
        ;[carol.today, carol.overdue].join() == "4,1"
        ;[carolPushed.today, carolPushed.overdue].join() == "4,1"
        // a child is not told how much is late
        ;[sam.today, sam.overdue].join() == "2,0"
        // the event and what Carol gave him
        bob.today == 2
        bobPushed.today == null
        Array.from(bobPushed.byPage).join() == "today,overdue"
        carolPushed.byPage == null
        typeof bobPushed.notifications == "number"
        nell.today == 1
    }
})

feature("Household's source has what waits for an organizer, and nothing for anybody else", {
    when() {
        system(() => {
            change("mantle.party.HouseholdMember", {householdMemberId: memberId("SAM", "JONES"), managesSignIn: "Y"})
            make("mantle.party.HouseholdInvitation", {
                householdInvitationId: id("ASK"),
                organizationPartyId: id("ELDER"),
                confirmingOrganizationId: id("JONES"),
                memberKindEnumId: "HmkChild",
                householdBundleId: "HOME_CHILD",
                acceptedUserId: id("SAM"),
                inviterUserId: id("BOB"),
                statusId: "HinvConfirming",
                expireDate: at(3)
            })
        })
        const items = name => Array.from(on(name, "JONES", HOME + "HouseholdTodayServices.get#TodayItems", {}).items || [])
        return {bob: items("BOB"), carol: items("CAROL"), sam: items("SAM")}
    },
    then({bob, carol, sam}) {
        bob.map(item => item.kind + " " + item.url).join() ==
            "waiting /qapps/Household/Invitations?householdPartyId=" + id("JONES")
        carol.length + sam.length == 0
    }
})

feature("a person says who they are, and an account with no time zone takes the household's", {
    when() {
        const store = values => on("CAROL", "JONES", HOME + "PeopleServices.store#OwnPerson", values)
        const contact = values => on("CAROL", "JONES", HOME + "PeopleServices.store#OwnContact", values)
        const read = () => on("CAROL", "JONES", HOME + "PeopleServices.get#OwnPerson", {})
        const errors = [
            store({firstName: "Carol", lastName: "Jones", birthDate: "1984-05-06"}),
            contact({emailAddress: "carol@example.com", phoneNumber: "+49 151 234567"})
        ]
            .map(out => out.error)
            .filter(Boolean)
        const after = read()
        // behind the server's zone, where a day begins later
        const inZone = timeZone => system(() => change("moqui.security.UserAccount", {userId: id("CAROL"), timeZone}))
        const {timeZone} = rows("moqui.security.UserAccount", {userId: id("CAROL")})[0]
        inZone("Pacific/Honolulu")
        const west = read().birthDate
        inZone(timeZone)
        errors.push(
            ...[store({birthDate: ""}), contact({emailAddress: "", phoneNumber: "555-0100"})]
                .map(out => out.error)
                .filter(Boolean)
        )
        const emptied = read()
        // as a phone fills it in, and as people write it
        const phones = ["+18015550123", "+33 6 12 34 56 78", "+49 (0)30.901820", "(801) 555.0123", "+44", "call me"].map(phoneNumber => {
            const {error} = contact({emailAddress: "", phoneNumber})
            return error ? "refused" : read().phoneNumber.replace(/[-.]/g, " ")
        })
        return {
            errors: errors.join(),
            after,
            west,
            emptied,
            phones: phones.join(),
            refused: !!store({firstName: " ", lastName: ""}).error,
            zone: (page("SAM", "Today/Home/day"), rows("moqui.security.UserAccount", {userId: id("SAM")})[0].timeZone)
        }
    },
    then({errors, after, west, emptied, phones, refused, zone}) {
        errors == ""
        ;[after.firstName, after.birthDate, after.emailAddress, after.phoneNumber].join() == "Carol,1984-05-06,carol@example.com,+49 151-234567"
        west == "1984-05-06"
        // the address of the account is another
        after.accountEmailAddress == null
        emptied.birthDate == null
        emptied.emailAddress == null
        emptied.phoneNumber == "555-0100"
        phones == "+1 801 555 0123,+33 612345678,+49 30 901820,801 555 0123,refused,refused"
        emptied.firstName == "Carol"
        refused == true
        zone == ZONE
    }
})

feature("a photo is shown to who lives with a person or works with them, and to nobody else", {
    when() {
        const photo = () => uploadedFile("me.png", "\u0089PNG\r\n\u001a\n bytes for the spec", "image/png", true)
        const errors = ["BOB", "CAROL"]
            .map(name => on(name, "JONES", "ironstone.commons.CommonsServices.upload#MyPhoto", {contentFile: photo()}).error)
            .filter(Boolean)
        // of who has no page of Today
        system(() => {
            for (const name of ["ADA", "TESS"])
                call("mantle.party.PartyServices.create#PartyContent", {
                    partyId: id(name),
                    partyContentTypeEnumId: "PcntFaceImage",
                    contentFile: photo()
                })
        })
        const shown = (viewer, whose) => {
            if (viewer) login(id(viewer), PASSWORD)
            try {
                return ec.screen
                    .makeTest()
                    .rootScreen("component://webroot/screen/webroot.xml")
                    .render("apps/userPhoto", {userId: id(whose)}, "get").status
            } finally {
                ec.message.clearErrors()
                login("john.doe")
            }
        }
        const pairs = [
            ["SAM", "CAROL"],
            ["CAROL", "BOB"],
            ["CAROL", "CAROL"],
            ["GUS", "CAROL"],
            ["NELL", "BOB"],
            ["TESS", "BOB"],
            ["TESS", "TESS"],
            [null, "BOB"],
            [null, "TESS"],
            [null, "CAROL"],
            [null, "ADA"]
        ]
        return {errors: errors.join(), statuses: pairs.map(([viewer, whose]) => shown(viewer, whose)).join()}
    },
    then({errors, statuses}) {
        errors == ""
        // a client of a project sees their own alone. The last four are asked by somebody of the business, where Bob works and whose client Tess is;
        // Carol is here for a household alone, as Ada was
        statuses == "200,200,200,404,404,404,200,200,200,404,404"
    }
})

feature("Today opens for whoever has HOME, in the tray and in the terminal too", {
    when() {
        const json = (name, path) => JSON.parse(page(name, path).output)
        return {
            carol: json("CAROL", "Today/Home/day"),
            nell: json("NELL", "Today/Home/day"),
            // of two households none is chosen: the page asks, and the tray goes on
            bob: page("BOB", "Today/Settings/You.qvt"),
            tray: json("BOB", "Today/Panel/Today/day"),
            // with none chosen what is done there is of one's own; with one, a request has to name it
            added: page("BOB", "Today/Panel/Today/add", "", {title: "HDY_PEARS"}),
            unnamed: page("CAROL", "Today/Panel/Today/add", "", {title: "HDY_PLUMS"}),
            made: ["HDY_PEARS", "HDY_PLUMS"].flatMap(workEffortName => rows(WORK, {workEffortName})),
            chosen: page("BOB", "Today/Settings/Households/openHousehold", "", {
                toHouseholdPartyId: id("ELDER"),
                householdPartyId: id("ELDER")
            }),
            bobsDay: json("BOB", "Today/Home/day"),
            tui: page("CAROL", "Today/DayTui", "tui"),
            // a guest has the page to leave by
            leaving: page("GUS", "Today/Settings/Leave", "html")
        }
    },
    then({carol, nell, bob, tray, added, unnamed, made, chosen, bobsDay, tui, leaving}) {
        carol.householdName.startsWith("JONES") == true
        carol.notice == null
        ;[nell.notice, nell.hasHousehold, nell.canSetUp].join() == "none,false,false"
        String(bob.header("Location") || bob.header("X-Redirect-To") || bob.output).includes("Today/HouseholdChoice") == true
        tray.notice == "choose"
        added.errorMessages.length == 0
        unnamed.errorMessages.length == 1
        made.map(row => row.workEffortName + row.ownerPartyId).join() == "HDY_PEARS" + id("BOB")
        chosen.errorMessages.length == 0
        const pears = lineOf(bobsDay, "PEARS")
        // whose page Bob has in the business's Commons
        /\/Commons\//.test(String(pears.url)) == false
        ;[bobsDay.notice, bobsDay.householdName.startsWith("ELDER"), bobsDay.hasSeveral, carol.hasSeveral].join() == ",true,true,false"
        tui.errorMessages.length == 0
        ;["HDY_LATE", "I'll do it", "Not today", "Anyone can do these"].every(text => tui.output.includes(text)) == true
        leaving.output.includes("Leave this household") == true
    }
})
