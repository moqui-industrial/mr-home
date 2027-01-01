// HOME's Chores (plan/design-home-auto.md §4, §11; service/ironstone/home/Chores.js, screen/Chores.xml): a chore in two fields, what a card offers to each person and
// what its buttons do, one chore and its files, and that the app opens nothing else to who has it alone. What the services of a chore allow is
// mr-mantle's ChoreActs and ChoreLooks. Bob organizes the Jones household, Carol and the child Sam live there, Gus is a guest who may use Chores, Pat works for Bob
// Jones Consulting and is of no household, Ada runs the server.
// Run: ./moq test mr-home --spec HomeChores
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HCH", call, login, signedInAgo})
const {id, make, rows, system, organization, person, joins, doing} = kit
const {walk, has, hidden} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const {inHousehold} = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const words = ec.resource.script("component://mr-home/service/ironstone/home/Chores.js")
const [MY, DETAIL, FORM] = ["Chores/MyChores", "Chores/ChoreDetail", "Chores/ChoreForm"]
const [CHORE, TIME, TASK] = ["mantle.work.chore.Chore", "mantle.work.chore.ChoreOccurrence", "mantle.work.effort.WorkEffort"]
const at = {}
const code = error => /\b([A-Z]+_[A-Z_]+):/.exec(error || "")?.[1] || error || ""
const choreOf = choreName => rows(CHORE, {choreName, organizationPartyId: id("JONES")})[0] || {}
const timesOf = choreName => rows(TIME, {choreId: choreOf(choreName).choreId})
const openOf = choreName => timesOf(choreName).find(row => !row.outcomeEnumId)?.workEffortId
const HELP = "mantle.work.effort.WorkHelpRequest"
// its first day is in 2049: it waits since some days ago instead
const waitsSince = (choreName, days) =>
    system(() =>
        rows(TIME, {workEffortId: openOf(choreName)})[0]
            .setAll({scheduledDate: new Date(Date.now() - days * 86400000), occurrenceKey: "waits"})
            .update()
    )
const statusOf = workEffortId => rows(TASK, {workEffortId})[0].statusId
// What the pages are made of, as the root of Chores asks for it for this person: each page is drawn once, and the rest is read here
const [CONTEXT, C] = ["ironstone.home.ContextServices.get#HouseholdContext", "mantle.work.ChoreServices."]
const service = (name, parameters) => ec.service.sync().name(name).parameters(parameters).call() || {}
const inChores = (name, body) =>
    doing(
        name,
        () =>
            inHousehold(id("JONES"), () => {
                const householdPartyId = id("JONES")
                const {capabilities, experience} = service(CONTEXT, {householdPartyId, appKey: "Chores"})
                ec.context.putAll({householdPartyId, capabilities, experience})
                return body(householdPartyId)
            }),
        0,
        "Chores"
    )
// My chores as {section: "name:button, ..."}, with what is asked
const mineOf = name =>
    inChores(name, home => {
        const {sections, asked} = words.mine(home)
        const list = cards => cards.map(card => card.choreName + ":" + (card.main || "")).join()
        return {
            ...Object.fromEntries(sections.map(({key, cards}) => [key, list(cards)])),
            asked: list(asked.map(({card, isLook}) => ({...card, main: isLook ? "look" : "answer"})))
        }
    })
const detailOf = (name, choreName) =>
    inChores(name, householdPartyId => words.detail({householdPartyId, choreId: choreOf(choreName).choreId}) || {none: true})

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            organization("CONSULTING", false)
            for (const name of ["BOB", "CAROL", "SAM", "GUS", "PAT", "ADA"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            at.samMember = joins("SAM", "JONES", "Child", "CHILD")
            at.gus = joins("GUS", "JONES", "Guest", "GUEST")
            make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id("PAT"), fromDate: 0})
            make("moqui.security.UserGroupMember", {userGroupId: "ADMIN", userId: id("ADA"), fromDate: 0})
        })
    }
})

feature("a chore is its name and Save, and all else says beforehand which days it will be", {
    when() {
        at.on = visit(
            "BOB",
            go => go.post("Household/Access/switchApp", {householdMemberId: at.gus, switchKey: "Chores", on: "Y"}).error
        )
        at.carol = visit("CAROL", go => {
            const form = go.page(FORM)
            const weekly = {
                scheduleEnumId: "ChsDays",
                repeat: "week",
                weekdays: ["MO", "TH"],
                everyWeeks: "1",
                firstDueDate: "2049-01-04"
            }
            const plain = {
                choreName: "Clean the bathroom",
                who: id("CAROL"),
                scheduleEnumId: "ChsWhenever",
                pageOperationKey: hidden(form, "pageOperationKey")
            }
            return {
                form,
                saved: [go.post(FORM + "/save", plain), go.post(FORM + "/save", plain)].map(out => out.error || "").join(),
                dates: go.text(FORM + "/dates", weekly),
                never: go.text(FORM + "/dates", {...weekly, weekdays: []}),
                others: ["ChsWhenever", "ChsAfterDone"].map(scheduleEnumId =>
                    go.text(FORM + "/dates", {
                        ...{...weekly, scheduleEnumId, intervalQuantity: "2", intervalUomId: "TF_wk"}
                    })
                ),
                weekly: go.post(FORM + "/save", {
                    ...weekly,
                    choreName: "Water the plants",
                    who: "turns",
                    turnPartyIds: [id("SAM"), id("CAROL")],
                    passedEnumId: "ChpStays",
                    pageOperationKey: "HCH1"
                }).error,
                each: go.post(FORM + "/save", {
                    choreName: "Make the bed",
                    who: "each",
                    turnPartyIds: [id("SAM"), id("BOB")],
                    scheduleEnumId: "ChsWhenever",
                    pageOperationKey: "HCH2"
                }).error
            }
        })
    },
    then() {
        at.on == null
        kit.groups("GUS").includes("CHORES")
        has(at.carol.form, "What is to do?", "Take turns", "Everyone does their own", "Some time after it was last done") ==
            "What is to do?,Take turns,Everyone does their own,Some time after it was last done"
        // said before anything is changed
        has(at.carol.form, "It has no date.", "How many weeks apart?") == "It has no date.,How many weeks apart?"
        at.carol.saved == ","
        rows(CHORE, {choreName: "Clean the bathroom", organizationPartyId: id("JONES")}).length == 1
        choreOf("Clean the bathroom").scheduleEnumId == "ChsWhenever"
        at.carol.dates == "Next: Mon, Jan 4, 2049; Thu, Jan 7, 2049; Mon, Jan 11, 2049"
        at.carol.never == "Choose the days"
        at.carol.others[0].startsWith("It has no date.")
        at.carol.others[1] == "Next: Mon, Jan 4, 2049. If it is done that day, after it: Mon, Jan 18, 2049; Mon, Feb 1, 2049"
        String([at.carol.weekly, at.carol.each]) == ","
        choreOf("Water the plants").rrule == "FREQ=WEEKLY;BYDAY=MO,TH"
        rows(CHORE, {choreName: "Make the bed", organizationPartyId: id("JONES")}).length == 2
        words.whoText({
            assignmentEnumId: "ChaTurns",
            personList: [{isMe: true}, {name: "Carol Jones"}, {name: "Sam Jones"}]
        }) == "You, Carol Jones and Sam Jones take turns"
        words.scheduleText({scheduleEnumId: "ChsDays", rrule: "FREQ=WEEKLY;BYDAY=MO,TU,TH", firstDueDate: "2049-01-04"}) ==
            "Every week on Monday, Tuesday and Thursday"
    }
})

feature("a card has what this person can do with it, and a press that comes twice is done once", {
    when() {
        const workEffortId = openOf("Water the plants")
        const press = {workEffortId, clientRef: "HCHPRESS0000000000000001", pressedDate: String(Date.now())}
        waitsSince("Water the plants", 3)
        at.mine = mineOf("SAM")
        at.sam = visit("SAM", go => ({
            done: [go.post(MY + "/complete", press), go.post(MY + "/complete", press)].map(out => out.error || "").join(),
            status: statusOf(workEffortId),
            times: timesOf("Water the plants").length,
            undone: go.post(MY + "/reopen", {workEffortId, pageOperationKey: "HCHUNDO"}).error,
            again: statusOf(workEffortId),
            // of a page from before the Undo, and then of this one
            older: [
                go.post(MY + "/skip", {workEffortId, expectedRevision: "1", pageOperationKey: "HCHOLDER"}).error,
                statusOf(workEffortId)
            ].join(),
            skipped: go.post(MY + "/skip", {
                ...{workEffortId, outcomeNote: "It rained", pageOperationKey: "HCHSKIP"},
                expectedRevision: String(rows(TIME, {workEffortId})[0].revision)
            }).error,
            note: rows(TIME, {workEffortId})[0].outcomeNote,
            // of somebody else, whose chore it is alone
            edits: code(
                go.post(FORM + "/save", {
                    choreId: choreOf("Clean the bathroom").choreId,
                    expectedRevision: String(choreOf("Clean the bathroom").revision),
                    choreName: "Mine",
                    who: id("SAM")
                }).error
            ),
            names: code(
                go.post(FORM + "/save", {
                    choreName: "For Bob",
                    who: id("BOB"),
                    scheduleEnumId: "ChsWhenever",
                    pageOperationKey: "HCH3"
                }).error
            )
        }))
        const mine = openOf("Clean the bathroom")
        at.bob = visit("BOB", go => ({
            moved: go.post(MY + "/move", {workEffortId: mine, dueDate: "2049-02-03", pageOperationKey: "HCHMOVE"}).error,
            day: words.dayText("2049-02-03", "2049-02-02")
        }))
    },
    then() {
        // what is Carol's alone is not among what he has to do
        at.mine.todo == "Water the plants:done"
        at.mine.anytime == "Make the bed:done"
        at.sam.done == ","
        at.sam.status == "WeComplete"
        at.sam.times == 2
        String([at.sam.undone, at.sam.again, at.sam.skipped, at.sam.note]) == ",WeInPlanning,,It rained"
        at.sam.older == ",WeInPlanning"
        String([at.sam.edits, at.sam.names]) == "PERMISSION_DENIED,PERMISSION_DENIED"
        at.bob.moved == null
        at.bob.day == "Tomorrow"
    }
})

feature("a chore that asks for a look says why before the work, and somebody else says that it looks good", {
    when() {
        const plain = {scheduleEnumId: "ChsWhenever", passedEnumId: "ChpStays"}
        const ladder = {
            ...{...plain, choreName: "Clean the gutters", who: id("SAM"), pageOperationKey: "HCHLOOK"},
            ...{lookRequired: "Y", lookReason: "Have an adult check the ladder"}
        }
        const bins = {
            ...{...plain, choreName: "Put the bins out", who: id("BOB"), pageOperationKey: "HCHBINS"},
            ...{scheduleEnumId: "ChsDays", repeat: "day", firstDueDate: "2049-01-04", dueTime: "18:00"}
        }
        at.added = visit("BOB", go => [ladder, bins].map(chore => go.post(FORM + "/save", chore).error || "").join())
        waitsSince("Put the bins out", 3)
        const workEffortId = openOf("Clean the gutters")
        const press = (go, verb, more = {}) =>
            go.post(MY + "/" + verb, {workEffortId, pageOperationKey: "HCH" + verb, ...more}).error || ""
        at.before = detailOf("SAM", "Clean the gutters").card
        at.steps = visit("SAM", go => [press(go, "start"), press(go, "ready", {doneByPartyId: id("SAM")})].join())
        const {workHelpRequestId} = rows(HELP, {recordId: workEffortId})[0] || {}
        at.adult = visit("BOB", go => ({
            page: go.page(MY),
            good: go.post(MY + "/answer", {workHelpRequestId, isAgreed: "Y", pageOperationKey: "HCHGOOD"}).error,
            status: statusOf(workEffortId)
        }))
    },
    then() {
        at.added == ","
        String([at.before.lookReason, at.before.main]) == "Have an adult check the ladder,start"
        at.before.lookText == "BOB Jones or CAROL Jones can look at it before it is done."
        at.steps == ","
        // the page, with something in most of its parts
        const asked = ["Asked of me", "SAM Jones asks", "Clean the gutters", "Looks good", "One more thing"]
        const cards = ["To do", "Since", "Put the bins out", "Any time", "Make the bed", "Add chore"]
        const buttons = ["Done", "Skip this time", "Move to…", "I can't this time"]
        const parts = [...asked, ...cards, ...buttons]
        has(at.adult.page, ...parts) == parts.join()
        String([at.adult.good, at.adult.status]) == ",WeComplete"
    }
})

feature(
    "work that is ready counts from when that was pressed, not from when it arrived, and does not ask again for a thing that was said since",
    {
        when() {
            const [HOUR, DAY] = [3600000, 86400000]
            const start = Date.now()
            const later = (name, millis, body) =>
                inChores(name, home => {
                    ec.user.setEffectiveTime(start + millis)
                    return body(home)
                })
            try {
                at.kettle = inChores("BOB", home => ({
                    choreId: service(C + "store#Chore", {
                        ...{choreName: "Descale the kettle", assignmentEnumId: "ChaOne", partyIdList: [id("SAM")]},
                        ...{scheduleEnumId: "ChsAfterDone", intervalQuantity: 10, intervalUomId: "TF_day"},
                        ...{firstDueDate: words.todayIn(home), lookRequired: "Y", lookReason: "Hot water"}
                    }).choreId
                }))
                const workEffortId = openOf("Descale the kettle")
                const ready = (millis, pressed, clientRef) =>
                    later("SAM", millis, () =>
                        words.ask({
                            ...{workEffortId, helpKindEnumId: "WhkReview", doneByPartyId: id("SAM")},
                            ...{clientRef, pressedDate: String(start + pressed)}
                        })
                    )
                const answer = (millis, isAgreed) =>
                    later("BOB", millis, () =>
                        words.answer({
                            workHelpRequestId: rows(HELP, {recordId: workEffortId}).find(row => !row.answeredDate)
                                .workHelpRequestId,
                            ...{isAgreed, answerText: "Rinse it", clientRef: "HCHANSWER" + isAgreed}
                        })
                    )
                inChores("SAM", () => words.act("start", {workEffortId, clientRef: "HCHLATE0"}))
                ready(2 * DAY, HOUR, "HCHLATE1")
                const {doneDate} = rows(TIME, {workEffortId})[0]
                const more = answer(2 * DAY + HOUR, "N")
                // pressed before that, and there after it
                const stale = ready(2 * DAY + 2 * HOUR, 2 * DAY, "HCHLATE2")
                const again = ready(2 * DAY + 4 * HOUR, 2 * DAY + 3 * HOUR, "HCHLATE3")
                at.late = {hours: Math.round((Number(doneDate) - start) / HOUR), more, stale, again}
            } finally {
                ec.user.setEffectiveTime(null)
            }
        },
        then() {
            at.kettle.error == null
            at.late.hours == 1
            at.late.more.isAgreed == false
            at.late.stale.isChanged == false
            at.late.again.isChanged == true
        }
    }
)

feature("who helps keeps Done while others are asked, and what somebody closed for another is theirs to take back", {
    when() {
        const plain = {scheduleEnumId: "ChsWhenever", pageOperationKey: "HCHTOYS"}
        visit("BOB", go => go.post(FORM + "/save", {...plain, choreName: "Sort the toys", who: id("SAM")}))
        const workEffortId = openOf("Sort the toys")
        const ask = (helpKindEnumId, askedPartyId) =>
            inChores("SAM", () => words.ask({workEffortId, helpKindEnumId, askedPartyId, clientRef: "HCH" + helpKindEnumId}))
        const {workHelpRequestId} = ask("WhkHelp", id("CAROL"))
        inChores("CAROL", () => words.answer({workHelpRequestId, isAgreed: "Y", clientRef: "HCHHELPS"}))
        ask("WhkSwap", "anyone")
        at.helper = mineOf("CAROL")
        inChores("CAROL", () => words.act("complete", {workEffortId, doneByPartyId: id("SAM"), clientRef: "HCHFORSAM"}))
        at.closed = inChores("CAROL", home => {
            const {cards} = words.mine(home).sections.find(({key}) => key === "done")
            return cards.find(card => card.workEffortId === workEffortId)
        })
    },
    then() {
        at.helper.asked.split(",").includes("Sort the toys:answer")
        at.helper.anytime == "Sort the toys:done"
        String([at.closed.doneByText, at.closed.mayUndo]) == "SAM Jones did it,true"
    }
})

feature(
    "a rule that the form does not have stays until the schedule is changed, and a copy keeps who looks, or says that it cannot",
    {
        when() {
            const store = (choreName, more) =>
                service(C + "store#Chore", {
                    ...{choreName, assignmentEnumId: "ChaOne", partyIdList: [id("SAM")]},
                    ...{scheduleEnumId: "ChsDays", firstDueDate: "2049-01-04", rrule: "FREQ=WEEKLY", ...more}
                }).choreId
            at.rules = inChores("BOB", home => {
                const [fence, floor] = [store("Paint the fence", {rrule: "FREQ=YEARLY;INTERVAL=2"}), store("Mop the floor")]
                const formOf = choreId => words.formOf(words.choreOf(choreId), home)
                const saved = (choreId, more) => {
                    words.save({...formOf(choreId).values, ...more})
                    return rows(CHORE, {choreId})[0].rrule
                }
                const [shown] = formOf(fence).repeatOptions
                return {
                    shown: [shown.key, shown.text, formOf(fence).values.repeat].join(),
                    kept: [saved(fence, {choreName: "Paint the gate"}), saved(floor, {choreName: "Mop the hall"})].join(),
                    changed: [saved(fence, {repeat: "year"}), saved(floor, {everyWeeks: "3"})].join()
                }
            })
            at.copies = inChores("BOB", () => {
                const look = {lookRequired: "Y", lookReason: "The saw", lookPartyId: id("CAROL")}
                const choreId = store("Trim the hedge", look)
                return ["BOB", "CAROL"].map(name => {
                    const copyId = words.copy({choreId, partyId: id(name), pageOperationKey: "HCHCOPY" + name})
                    const {lookPartyId, lookReason} = rows(CHORE, {choreId: copyId})[0]
                    return [lookPartyId, lookReason, ec.message.getMessagesString().trim()].join()
                })
            })
        },
        then() {
            at.rules.shown == "kept,Every 2 years on Jan 4,kept"
            at.rules.kept == "FREQ=YEARLY;INTERVAL=2,FREQ=WEEKLY"
            at.rules.changed == "FREQ=YEARLY,FREQ=WEEKLY;INTERVAL=3;BYDAY=MO"
            at.copies[0] == id("CAROL") + ",The saw,"
            at.copies[1] == ",The saw,CAROL Jones cannot look at this one, so anyone who may can."
        }
    }
)

feature("one who has Chores alone reaches the chores they may see, a chore's own files, and nothing else", {
    when() {
        at.lend = visit("BOB", go =>
            [
                go.post(FORM + "/save", {
                    choreName: "Feed the cat",
                    who: id("GUS"),
                    scheduleEnumId: "ChsWhenever",
                    pageOperationKey: "HCHCAT"
                }).error,
                // a child who has no Commons: the drives' files are not theirs to see
                go.post("Household/People/MemberDetail/switchApp", {
                    ...{householdMemberId: at.samMember, appKey: "HomeCommons", on: "N"}
                }).error
            ].join()
        )
        const [cat, bath] = ["Feed the cat", "Clean the bathroom"].map(name => choreOf(name).choreId)
        const upload = go =>
            code(
                go.post("Chores/RecordFiles/upload", {
                    recordEntity: CHORE,
                    recordId: cat,
                    contentFile: uploadedFile("cat.txt", "Half a tin")
                }).error
            )
        at.added = visit("BOB", upload)
        const files = (go, recordEntity, recordId) => {
            const {error, visible, fileList} = go.json("Chores/RecordFiles/filesData", {recordEntity, recordId})
            return error ? code(error) : visible ? "sees " + Array.from(fileList).length : false
        }
        // the requests for the drives, with a chore and without one, and the map
        const beyond = (go, adapters = [{}, {adapterKey: "party"}, {adapterKey: "facility"}]) => {
            const values = {driveId: "HCH_DRIVE", path: "", text: "a", itemsJson: "[]"}
            const picks = [{}, {recordEntity: CHORE, recordId: cat}].flatMap(record => [
                ...["pickerData", "pickerFolder", "pickerSearch"].map(name =>
                    go.json("Chores/RecordFiles/" + name, {...values, ...record})
                ),
                go.post("Chores/RecordFiles/addFromFiles", {...values, ...record})
            ])
            const maps = adapters.flatMap(adapter => [
                go.json("Chores/LocalMap/getConfig", {...adapter, recordKey: "{}"}),
                go.post("Chores/LocalMap/storeLocation", {...adapter, recordKey: "{}"})
            ])
            return Array.from(new Set([...picks, ...maps].map(({error}) => code(error)))).join()
        }
        const reach = go => ({
            files: [
                files(go, CHORE, cat),
                files(go, CHORE, bath),
                files(go, TASK, openOf("Feed the cat")),
                files(go, "mantle.party.Party", id("BOB"))
            ].join(),
            adds: upload(go),
            beyond: beyond(go)
        })
        const shown = name => ({
            mine: Object.values(mineOf(name)).join(),
            mayAdd: inChores(name, home => ({is: words.mine(home).mayAdd})).is,
            cat: lib.pick(detailOf(name, "Feed the cat"), ["mayEdit", "mayCopy"]),
            bath: detailOf(name, "Clean the bathroom")
        })
        at.guest = {...visit("GUS", reach), ...shown("GUS")}
        at.child = {...visit("SAM", reach), ...shown("SAM")}
        // who has Home & Auto too sees the map of a place, and no other. With no adapter it answers with no record, and stores none
        const [{facilityId}] = rows("mantle.facility.Facility", {ownerPartyId: id("JONES")})
        at.adult = visit("BOB", go => beyond(go, [{adapterKey: "party"}]))
        system(() => {
            const geoPointId = id("GEO")
            make("moqui.basic.GeoPoint", {
                geoPointId,
                geoPointTypeEnumId: "GPT_RECORD_LOCATION",
                latitude: 39.8,
                longitude: -89.6
            })
            kit.change("mantle.facility.Facility", {facilityId, geoPointId})
        })
        const mapOf = go => go.page("Chores/LocalMap", {adapterKey: "facility", recordKey: JSON.stringify({facilityId})})
        at.map = {
            ...visit("BOB", go => ({
                shows: mapOf(go).includes("39.8"),
                // it answers, and has no record
                none: go.json("Chores/LocalMap/getConfig", {recordKey: "{}"}).points?.length,
                stored: code(go.post("Chores/LocalMap/storeLocation", {recordKey: "{}"}).error)
            })),
            child: visit("SAM", mapOf)
        }
        // of no household, and who runs the server: the page says nothing of a chore
        at.outside = ["PAT", "ADA"].map(name =>
            visit(name, go => has(go.page(DETAIL, {choreId: cat}), "Feed the cat", "Clean the bathroom"), null)
        )
    },
    then() {
        at.lend == ","
        at.guest.mine == "Feed the cat:done,"
        at.guest.mayAdd == false
        at.child.mayAdd == true
        // who may change it adds its files, and whoever sees it reads them
        at.added == ""
        at.guest.adds == "You may not add files to Chore Feed the cat"
        at.child.adds == "You may not add files to Chore Feed the cat"
        at.guest.files == "sees 1,false,RECORD_PANEL_UNAVAILABLE,RECORD_PANEL_UNAVAILABLE"
        at.child.files == "sees 1,sees 0,RECORD_PANEL_UNAVAILABLE,RECORD_PANEL_UNAVAILABLE"
        String([at.guest.beyond, at.child.beyond, at.adult]) == Array(3).fill("RECORD_PANEL_UNAVAILABLE").join()
        at.map.shows == true
        at.map.none == 0
        at.map.stored == "RECORD_PANEL_UNAVAILABLE"
        code(at.map.child) == "RECORD_PANEL_UNAVAILABLE"
        // he sees the household's chores, and has no button to change one of somebody else's
        at.guest.cat == {mayEdit: false, mayCopy: false}
        at.child.cat == {mayEdit: false, mayCopy: false}
        at.guest.bath.none == true
        at.child.bath.chore.choreName == "Clean the bathroom"
        String(at.outside) == ","
    }
})

feature(
    "the page of a chore changes who is on it and when they are away, one's own reminder, who did it, and ends, copies or deletes it",
    {
        when() {
            const {choreId} = choreOf("Water the plants")
            const revisionOf = id => String(rows(CHORE, {choreId: id})[0].revision)
            const people = () =>
                rows(CHORE + "Participant", {choreId})
                    .sort((a, b) => a.sequenceNum - b.sequenceNum)
                    .map(row => row.partyId.slice(4))
                    .join()
            at.page = visit("CAROL", go => {
                const post = (verb, values, of = choreId) =>
                    go.post(DETAIL + "/" + verb, {choreId: of, expectedRevision: revisionOf(of), ...values}).error || ""
                const before = people()
                const done = timesOf("Clean the gutters").find(row => row.outcomeEnumId)
                const correct = {doneWorkEffortId: done.workEffortId, doneByPartyId: id("CAROL"), pageOperationKey: "HCHCORRECT"}
                const said = [
                    post("person", {partyId: id("SAM"), move: "1"}),
                    post("person", {partyId: id("CAROL"), isAway: "Y", awayThruDate: "2049-03-01"}),
                    post("remind", {how: "time", reminderTime: "07:30", reminderMethodEnumId: "WermNotification"}),
                    go.post(DETAIL + "/correct", {choreId: done.choreId, ...correct}).error || "",
                    post("copy", {toPartyId: id("BOB"), choreName: "Water the garden", pageOperationKey: "HCHCOPY"}),
                    post("complete", {workEffortId: openOf("Water the plants"), pageOperationKey: "HCHWATER"})
                ]
                const copied = choreOf("Water the garden")
                const own = rows(CHORE + "Participant", {choreId, partyId: id("CAROL")})[0]
                const page = go.page(DETAIL, {choreId})
                const ends = [
                    post("remove", {}, copied.choreId),
                    post("pause", {}),
                    post("resume", {}),
                    code(post("remove", {})),
                    post("end", {})
                ]
                return {before, after: people(), said, copied, own, page, ends}
            })
            at.gutters = detailOf("CAROL", "Clean the gutters").history[0]
            at.edited = inChores("CAROL", home =>
                words.formOf(choreOf("Clean the bathroom") && words.choreOf(choreOf("Clean the bathroom").choreId), home)
            )
            at.reminders = [
                ["SAM", "Make the bed"],
                ["SAM", "Mop the hall"],
                ["BOB", "Put the bins out"]
            ].map(([name, choreName]) => {
                const {mayRemind, reminderOptions} = detailOf(name, choreName)
                return [mayRemind, ...reminderOptions.map(({key}) => key)].join()
            })
        },
        then() {
            at.page.before == "SAM,CAROL"
            at.page.after == "CAROL,SAM"
            at.page.said.join("") == ""
            at.page.own.reminderTime != null
            at.page.copied.rrule == "FREQ=WEEKLY;BYDAY=MO,TH"
            const parts = [
                ...["Every week on Monday and Thursday", "take turns", "Away until Mar 1, 2049", "At 7:30 AM on the day"],
                ...["It rained", "CAROL Jones", "Undo", "Correct"]
            ]
            has(at.page.page, ...parts) == parts.join()
            String([at.gutters.whoText, at.gutters.noteText, at.gutters.mayCorrect]) == "CAROL Jones,BOB Jones looked at it,true"
            String(at.page.ends) == ",,,CHORE_DONE,"
            rows(CHORE, {choreId: at.page.copied.choreId}).length == 0
            choreOf("Water the plants").statusId == "ChoreEnded"
            String([at.edited.values.choreName, at.edited.whoOptions.some(({key}) => key === "each")]) ==
                "Clean the bathroom,false"
            // a time before it only for a chore that has a time of day, and none for one that has no day
            at.reminders == ["false,none", "true,none,time", "true,none,time,before"]
        }
    }
)
