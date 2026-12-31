// HOME's Chores (plan/design-home-auto.md §4, §11; service/ironstone/home/Chores.js, screen/Chores.xml): a chore in two fields, what a card offers to each person and
// what its buttons do, one chore and its files, and that the app opens nothing else to who has it alone. What the services of a chore allow is
// mr-mantle's ChoreActs and ChoreLooks. Bob organizes the Jones household, Carol and the child Sam live there, Gus is a guest who may use Chores, Pat works for Bob
// Jones Consulting and is of no household, Ada runs the server.
// Run: ./moq test mr-home --spec HomeChores
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HCH", call, login, signedInAgo})
const {id, make, rows, system, organization, person, joins} = kit
const {walk, has, hidden} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const words = ec.resource.script("component://mr-home/service/ironstone/home/Chores.js")
const [MY, DETAIL, FORM] = ["Chores/MyChores", "Chores/ChoreDetail", "Chores/ChoreForm"]
const [CHORE, TIME, TASK] = ["mantle.work.chore.Chore", "mantle.work.chore.ChoreOccurrence", "mantle.work.effort.WorkEffort"]
const at = {}
const code = error => /\b([A-Z]+_[A-Z_]+):/.exec(error || "")?.[1] || error || ""
const choreOf = choreName => rows(CHORE, {choreName, organizationPartyId: id("JONES")})[0] || {}
const timesOf = choreName => rows(TIME, {choreId: choreOf(choreName).choreId})
const openOf = choreName => timesOf(choreName).find(row => !row.outcomeEnumId)?.workEffortId
const statusOf = workEffortId => rows(TASK, {workEffortId})[0].statusId

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            organization("CONSULTING", false)
            for (const name of ["BOB", "CAROL", "SAM", "GUS", "PAT", "ADA"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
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
                everyCount: "1",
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
        at.carol.saved == ","
        rows(CHORE, {choreName: "Clean the bathroom", organizationPartyId: id("JONES")}).length == 1
        choreOf("Clean the bathroom").scheduleEnumId == "ChsWhenever"
        at.carol.dates == "Next: Mon, Jan 4, 2049; Thu, Jan 7, 2049; Mon, Jan 11, 2049"
        at.carol.never == "Choose the days"
        String([at.carol.weekly, at.carol.each]) == ","
        choreOf("Water the plants").rrule == "FREQ=WEEKLY;BYDAY=MO,TH"
        rows(CHORE, {choreName: "Make the bed", organizationPartyId: id("JONES")}).length == 2
    }
})

feature("a card has what this person can do with it, and a press that comes twice is done once", {
    when() {
        const workEffortId = openOf("Water the plants")
        const press = {workEffortId, clientRef: "HCHPRESS0000000000000001", pressedDate: String(Date.now())}
        // its first day is in 2049: it waits since three days ago instead
        system(() =>
            rows(TIME, {workEffortId})[0]
                .setAll({scheduledDate: new Date(Date.now() - 3 * 86400000), occurrenceKey: "waits"})
                .update()
        )
        at.sam = visit("SAM", go => ({
            page: go.page(MY),
            done: [go.post(MY + "/complete", press), go.post(MY + "/complete", press)].map(out => out.error || "").join(),
            status: statusOf(workEffortId),
            times: timesOf("Water the plants").length,
            undone: go.post(MY + "/reopen", {workEffortId, pageOperationKey: "HCHUNDO"}).error,
            again: statusOf(workEffortId),
            skipped: go.post(MY + "/skip", {workEffortId, outcomeNote: "It rained", pageOperationKey: "HCHSKIP"}).error,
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
            ),
            form: go.page(FORM)
        }))
        const mine = openOf("Clean the bathroom")
        at.bob = visit("BOB", go => ({
            moved: go.post(MY + "/move", {workEffortId: mine, dueDate: "2049-02-03", pageOperationKey: "HCHMOVE"}).error,
            day: words.dayText("2049-02-03", "2049-02-02")
        }))
    },
    then() {
        has(
            at.sam.page,
            "To do",
            "Since",
            "Water the plants",
            "Make the bed",
            "Any time",
            "Done",
            "Skip this time",
            "Move to…",
            "I can't this time"
        ) == "To do,Since,Water the plants,Make the bed,Any time,Done,Skip this time,Move to…,I can't this time"
        // what is Carol's alone is not among what he has to do
        has(at.sam.page, "Clean the bathroom") == ""
        at.sam.done == ","
        at.sam.status == "WeComplete"
        at.sam.times == 2
        String([at.sam.undone, at.sam.again, at.sam.skipped, at.sam.note]) == ",WeInPlanning,,It rained"
        String([at.sam.edits, at.sam.names]) == "PERMISSION_DENIED,PERMISSION_DENIED"
        at.bob.moved == null
        at.bob.day == "Tomorrow"
    }
})

feature("a chore that asks for a look says why before the work, and somebody else says that it looks good", {
    when() {
        const ladder = {
            choreName: "Clean the gutters",
            who: id("SAM"),
            scheduleEnumId: "ChsWhenever",
            lookRequired: "Y",
            lookReason: "Have an adult check the ladder",
            pageOperationKey: "HCHLOOK"
        }
        at.added = visit("BOB", go => go.post(FORM + "/save", ladder).error)
        const workEffortId = openOf("Clean the gutters")
        const press = (go, verb, more = {}) =>
            go.post(MY + "/" + verb, {workEffortId, pageOperationKey: "HCH" + verb, ...more}).error || ""
        at.child = visit("SAM", go => ({
            before: go.page(DETAIL, {choreId: choreOf("Clean the gutters").choreId}),
            steps: [press(go, "start"), press(go, "ready", {doneByPartyId: id("SAM")})].join()
        }))
        const {workHelpRequestId} = rows("mantle.work.effort.WorkHelpRequest", {recordId: workEffortId})[0] || {}
        at.adult = visit("BOB", go => ({
            asked: go.page(MY),
            good: go.post(MY + "/answer", {workHelpRequestId, isAgreed: "Y", pageOperationKey: "HCHGOOD"}).error,
            status: statusOf(workEffortId)
        }))
    },
    then() {
        at.added == null
        has(at.child.before, "Have an adult check the ladder", "can look at it before it is done", "Start") ==
            "Have an adult check the ladder,can look at it before it is done,Start"
        at.child.steps == ","
        has(at.adult.asked, "Asked of me", "SAM Jones asks", "Clean the gutters", "Looks good", "One more thing") ==
            "Asked of me,SAM Jones asks,Clean the gutters,Looks good,One more thing"
        String([at.adult.good, at.adult.status]) == ",WeComplete"
    }
})

feature("one who has Chores alone reaches the chores they may see, a chore's own files, and nothing else", {
    when() {
        at.lend = visit(
            "BOB",
            go =>
                go.post(FORM + "/save", {
                    choreName: "Feed the cat",
                    who: id("GUS"),
                    scheduleEnumId: "ChsWhenever",
                    pageOperationKey: "HCHCAT"
                }).error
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
        const reach = go => ({
            page: go.page(MY),
            own: has(go.page(DETAIL, {choreId: cat}), "Feed the cat", "Edit", "Copy for another person"),
            other: has(go.page(DETAIL, {choreId: bath}), "Clean the bathroom", "That chore is not available"),
            files: [
                files(go, CHORE, cat),
                files(go, CHORE, bath),
                files(go, TASK, openOf("Feed the cat")),
                files(go, "mantle.party.Party", id("BOB"))
            ].join(),
            adds: upload(go),
            drives: code(go.json("Chores/RecordFiles/pickerSearch", {text: "a"}).error),
            map: code(go.json("Chores/LocalMap/getConfig", {adapterKey: "facility", recordKey: "{}"}).error)
        })
        at.guest = visit("GUS", reach)
        at.child = visit("SAM", reach)
        at.outside = visit(
            "PAT",
            go =>
                [go.page(MY), go.page(DETAIL, {choreId: cat})]
                    .map(page => has(page, "Feed the cat", "Clean the bathroom"))
                    .join(),
            null
        )
        at.admin = visit("ADA", go => has(go.page(DETAIL, {choreId: cat}), "Feed the cat"), null)
    },
    then() {
        at.lend == null
        has(at.guest.page, "Feed the cat", "Done", "Clean the bathroom", "Make the bed", "Add chore") == "Feed the cat,Done"
        at.guest.own == "Feed the cat"
        // who may change it adds its files, and whoever sees it reads them
        at.added == ""
        at.guest.adds.length > 0
        at.child.adds.length > 0
        at.guest.other == "That chore is not available"
        at.guest.files == "sees 1,false,RECORD_PANEL_UNAVAILABLE,RECORD_PANEL_UNAVAILABLE"
        // he sees the household's chores, and has no button to change one of somebody else's
        at.child.own == "Feed the cat"
        at.child.other == "Clean the bathroom"
        at.child.files == "sees 1,sees 0,RECORD_PANEL_UNAVAILABLE,RECORD_PANEL_UNAVAILABLE"
        Array.of(at.guest, at.child)
            .flatMap(({drives, map}) => [drives, map])
            .every(refusal => refusal == "RECORD_PANEL_UNAVAILABLE")
        at.outside == ","
        at.admin == ""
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
                    post("copy", {toPartyId: id("BOB"), choreName: "Water the garden", pageOperationKey: "HCHCOPY"})
                ]
                const copied = choreOf("Water the garden")
                const own = rows(CHORE + "Participant", {choreId, partyId: id("CAROL")})[0]
                const page = go.page(DETAIL, {choreId})
                const history = go.page(DETAIL, {choreId: done.choreId})
                const ends = [
                    post("remove", {}, copied.choreId),
                    post("pause", {}),
                    post("resume", {}),
                    code(post("remove", {})),
                    post("end", {})
                ]
                const edited = go.page(FORM, {choreId: choreOf("Clean the bathroom").choreId})
                return {before, after: people(), said, copied, own, page, history, ends, edited}
            })
        },
        then() {
            at.page.before == "SAM,CAROL"
            at.page.after == "CAROL,SAM"
            at.page.said.join("") == ""
            at.page.own.reminderTime != null
            at.page.copied.rrule == "FREQ=WEEKLY;BYDAY=MO,TH"
            has(
                at.page.page,
                "Every week on Monday and Thursday",
                "take turns",
                "Away until Mar 1, 2049",
                "At 7:30 AM on the day",
                "It rained",
                "Correct"
            ) == "Every week on Monday and Thursday,take turns,Away until Mar 1, 2049,At 7:30 AM on the day,It rained"
            has(at.page.history, "CAROL Jones", "BOB Jones looked at it", "Correct") ==
                "CAROL Jones,BOB Jones looked at it,Correct"
            String(at.page.ends) == ",,,CHORE_DONE,"
            rows(CHORE, {choreId: at.page.copied.choreId}).length == 0
            choreOf("Water the plants").statusId == "ChoreEnded"
            has(at.page.edited, "Clean the bathroom", "Everyone does their own") == "Clean the bathroom"
        }
    }
)
