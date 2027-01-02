// Whose turn a repair is (plan/design-home-auto.md §8.1; service/ironstone/home/Repairs.js, RepairPages.js): the one next step of its page, taking it over from somebody and ending it for them, who are told, a page
// that is old, a wrong day and a wrong reading, and two who press at the same moment. The visits of a contact are HomeRepairVisits'. Run: ./moq test mr-home --spec HomeRepairTurns
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HRV", call, login, signedInAgo})
const {id, make, rows, system, PASSWORD} = kit
const {visit} = ec.resource
    .script("component://mr-home/test/HomeWalkLib.js")
    .walk({...kit, login, logout, call, home: id("JONES")})
const METER = "mantle.product.maintenance.AssetMeter"
const {at, inAuto, store, code, asks, reported, pageOf, presses, toldOf, stepsOf, moment, dayFromNow, pages, setUp} = ec.resource
    .script("component://mr-home/test/HomeRepairFixture.js")
    .repairing(kit)

spec({setupSpec: setUp})

feature(
    "the page has one next step, of who has the repair; who takes it from somebody finds that in the menu, by name, and they are told",
    {
        when() {
            const ids = reported("SAM", "It hums")
            const free = pageOf("BOB", ids)
            presses("CAROL", "take#Repair", ids)
            const [carol, bob] = ["CAROL", "BOB"].map(name => pageOf(name, ids))
            const over = presses("BOB", "take#Repair", ids)
            presses("BOB", "take#Repair", ids, {who: "person", partyId: id("SAM")})
            const sam = pageOf("SAM", ids)
            presses("BOB", "take#Repair", ids)
            assert(ec.factory.waitWorkerPoolEmpty(50), "The notices were not sent")
            return {free, carol, bob, over, sam, toCarol: toldOf("CAROL"), toSam: toldOf("SAM")}
        },
        then({free, carol, bob, over, sam, toCarol, toSam}) {
            stepsOf(free) == "take:main,give:more,finish:more"
            stepsOf(carol) == "give:more,start:main,finish:beside"
            stepsOf(bob) == "take:more,give:more,start:more,finish:more"
            bob.primary === null
            bob.insteadText == "I'll do it instead of CAROL Jones"
            bob.insteadAsks == "It is with CAROL Jones now. Take it over? Who had it is told."
            over.error == undefined
            stepsOf(sam) == "start:main,finish:beside"
            toCarol.map(row => row.titleText).join() == "BOB Jones has this now instead of you: It hums (Oven)"
            // he reads the repair no more, so the last notice has nothing of it
            toSam.length == 2
            toSam.some(row => row.titleText === "BOB Jones gave you this to do: It hums (Oven)") == true
            toSam.filter(row => row.titleText === "Somebody else has a repair now that was given to you").length == 1
            toSam.some(row => row.titleText.startsWith("Somebody") && /It hums|Oven|BOB|openRecord/.test(row.all)) == false
        }
    }
)

feature(
    "an address that opens a dialog is for the repair as it was read, and who has it is told when somebody else finishes or drops it",
    {
        when() {
            const taken = presses("BOB", "take#Repair", reported("BOB", "It rattles"))
            const ids = {workEffortId: taken.workEffortId}
            const asOf = taken.revision
            // as the page opens by the address of Done on Today, and as it is drawn again behind the dialog
            const opens = () => inAuto("BOB", () => pages().repairOf({...ids, asOf, asked: "FinishDialog"}))
            const draws = () => inAuto("BOB", () => pages().repairOf({...ids, asOf}))
            const shown = () =>
                visit("BOB", go =>
                    go.page("HomeAndAuto/Repairs/RepairDetail/About", {
                        ...ids,
                        asOf,
                        lastStandalone: "2",
                        _openDialog: "FinishDialog"
                    })
                )
            const [fresh, freshPage] = [opens(), shown()]
            presses("CAROL", "take#Repair", ids)
            const [old, oldPage, again] = [opens(), shown(), draws()]
            const finished = presses("BOB", "finish#Repair", ids, {outcomeEnumId: "MoutRepaired"})
            const carols = presses("CAROL", "take#Repair", reported("BOB", "It squeaks"))
            presses("BOB", "drop#Repair", {workEffortId: carols.workEffortId}, {reasonEnumId: "McrNotNeeded"})
            const own = presses("BOB", "take#Repair", reported("BOB", "It clicks"))
            presses("BOB", "finish#Repair", {workEffortId: own.workEffortId}, {outcomeEnumId: "MoutRepaired"})
            assert(ec.factory.waitWorkerPoolEmpty(50), "The notices were not sent")
            const titles = name => toldOf(name).map(row => row.titleText)
            return {
                ids: [fresh, old, again].map(page => [page.turnedText, page.dialogIds.finish, page.dialogIds.give].join()),
                pages: [freshPage, oldPage].map(
                    page =>
                        ["CAROL Jones has this now. Nothing was changed.", "It is with CAROL Jones now."].filter(text =>
                            page.includes(text)
                        ).length
                ),
                error: finished.error || "",
                toCarol: titles("CAROL").filter(title => /rattles|squeaks/.test(title)),
                toBob: titles("BOB").filter(title => title.includes("finished"))
            }
        },
        then({ids, pages, error, toCarol, toBob}) {
            ids[0] == ",FinishDialog,GiveDialog"
            // the address asks for a dialog that is not there under that name, and its button opens it
            ids[1] == "CAROL Jones has this now. Nothing was changed.,FinishDialogNow,GiveDialog"
            ids[2] == ids[0]
            pages == [0, 2]
            error == ""
            toCarol.sort() ==
                [
                    "BOB Jones dropped this, and you need not do it: It squeaks (Oven)",
                    "BOB Jones finished this for you: It rattles (Oven)"
                ]
            toBob == []
        }
    }
)

feature("a form that came second says how things are, and is sent again with the revision of now where that is still possible", {
    when() {
        const late = (service, more, between) => {
            const ids = reported("SAM", "Late " + service)
            presses("BOB", "take#Repair", ids)
            const expectedRevision = pageOf("BOB", ids).repair.revision
            between(ids)
            const first = asks("BOB", service, {...ids, ...more, expectedRevision})
            const notes = rows("mantle.request.RequestCommEvent", ids).length
            const again = first.mayAgain ? asks("BOB", service, {...ids, ...more, expectedRevision: first.revision}) : null
            return [notes, first.isChanged, first.mayAgain, first.message, again?.isChanged ?? "", again?.error ?? ""].join("|")
        }
        const starts = ids => presses("CAROL", "start#Repair", ids)
        const drops = ids => presses("CAROL", "drop#Repair", ids, {reasonEnumId: "McrOther"})
        const note = "A new fan"
        const said = [
            late("take#Repair", {who: "person", partyId: id("SAM")}, ids => presses("CAROL", "take#Repair", ids)),
            late("wait#ForSomething", {holdReasonEnumId: "MhrParts", note}, starts),
            late("finish#Repair", {outcomeEnumId: "MoutRepaired", note}, starts),
            late("drop#Repair", {reasonEnumId: "McrOther", note}, starts),
            late("finish#Repair", {outcomeEnumId: "MoutRepaired", note}, drops).replace(/^\d/, "")
        ]
        return {said}
    },
    then({said}) {
        said[0] == "0|false|true|CAROL Jones has this now. Nothing was changed.|true|"
        said[1] == "0|false|true|Somebody changed this in the meantime. It is started. Nothing was changed.|true|"
        said[2] == said[1]
        said[3] == said[1]
        said[4] == "|false|false|This was dropped already. Nothing was changed.||"
    }
})

feature("a day long before the report, and a reading that is less than the last, are asked about first", {
    when() {
        const {assetId} = store("BOB", "store#Belonging", {assetName: "Boiler", facilityId: at.garage})
        system(() => {
            make("mantle.product.maintenance.ProductMeterType", {productMeterTypeId: id("HOURS"), description: "Hours"})
            make(METER, {
                assetId,
                readingDate: ec.l10n.parseTimestamp("2026-01-01", "yyyy-MM-dd"),
                productMeterTypeId: id("HOURS"),
                meterValue: 1200
            })
        })
        const ids = reported("BOB", "It is cold", {assetId})
        const ends = more => presses("BOB", "finish#Repair", ids, {outcomeEnumId: "MoutRepaired", ...more})
        const form = pageOf("BOB", ids).forms.finish.meter
        // whether the form asks if it is right
        const asked = ["120", "1,200", "1,300.5", "", "much"]
            .map(meterValue => pages().isLower({meterValue, last: form.last}))
            .join()
        const early = ends({day: "2020-02-03"})
        const less = ends({meterValue: "120"})
        const right = ends({meterValue: "120", isLess: "Y", day: dayFromNow(-3)})
        // a car that got another odometer today: what is read as it is repaired is what that one says
        const car = store("BOB", "store#Belonging", {assetName: "Van", classEnumId: "AsClsTruck"}).assetId
        for (const more of [
            {meterValue: "40000", readingDay: dayFromNow(-9)},
            {meterValue: "50000", reason: "A used one"}
        ])
            store("BOB", "record#AssetReading", {assetId: car, ...more})
        const brakes = reported("BOB", "The brakes squeal", {assetId: car})
        const swapped = presses("BOB", "finish#Repair", brakes, {outcomeEnumId: "MoutRepaired", meterValue: "50010"}).error
        const counts = store("BOB", "find#AssetReadings", {assetId: car}).readingList.map(row => Number(String(row.meterValue)))
        const service = asks("BOB", "record#ServiceDone", {assetId: at.oven, what: "Cleaned", day: "2020-02-03"})
        const page = pageOf("CAROL", {workEffortId: service.workEffortId})
        return {form, asked, early, less, right, swapped, counts, service, page}
    },
    then({form, asked, early, less, right, swapped, counts, service, page}) {
        form.asksText == "What does it read now? The last time it was 1,200"
        asked == "Y,N,N,N,N"
        code(early.error) == "DATES_INVALID"
        code(less.error) == "READING_LOWER"
        less.error.includes("1,200") == true
        right.error == undefined
        swapped == undefined
        counts == [50010, 50000, 40000]
        // care is no repair: who did what, and when
        service.error == undefined
        page.aboutTitle == "What was done"
        page.whoText == "BOB Jones did it"
        page.lines.join().includes("Fixed") == false
        page.historyList.map(row => row.whatText).join() == "BOB Jones wrote it down,BOB Jones did it"
    }
})

feature(
    "of a thing that says itself what it counts in, a repair asks for the reading before there is one, and holds it against those of its days",
    {
        when() {
            const {assetId} = store("BOB", "store#Belonging", {
                assetName: "Van",
                classEnumId: "AsClsTruck",
                facilityId: at.garage
            })
            const read = (meterValue, days) =>
                store("BOB", "record#AssetReading", {assetId, meterValue, readingDay: dayFromNow(days)})
            const first = reported("BOB", "It squeaks", {assetId})
            const asked = pageOf("BOB", first).forms.finish.meter
            const done = presses("BOB", "finish#Repair", first, {outcomeEnumId: "MoutRepaired", meterValue: "1000"})
            read(1500, 0)
            const ids = reported("BOB", "It squeaks again", {assetId})
            const ends = more => presses("BOB", "finish#Repair", ids, {outcomeEnumId: "MoutRepaired", ...more})
            const less = ends({meterValue: "20"})
            const right = ends({meterValue: "20", isLess: "Y"})
            // the tick left on beside a number that is not less says nothing
            const more = reported("BOB", "And once more", {assetId})
            const higher = presses("BOB", "finish#Repair", more, {outcomeEnumId: "MoutRepaired", meterValue: "30", isLess: "Y"})
            // a place has no meter
            const place = pageOf("BOB", reported("BOB", "The door sticks", {assetId: null, facilityId: at.garage})).forms.finish
            const readings = rows(METER, {assetId}).sort((a, b) => Number(a.readingDate) - Number(b.readingDate))
            return {asked, done: done.error, less: less.error, right: right.error, higher: higher.error, place, readings}
        },
        then({asked, done, less, right, higher, place, readings}) {
            higher == undefined
            place.meter == null
            place.isThing == false
            asked == {last: "", asksText: "What does it read now?"}
            done == undefined
            code(less) == "READING_LOWER"
            less.includes("1,500") == true
            right == undefined
            readings.map(row => [Number(String(row.meterValue)), row.readingReasonEnumId, !!row.workEffortId].join()) ==
                ["1000,AmrWork,true", "1500,AmrReading,false", "20,AmrReset,true", "30,AmrWork,true"]
        }
    }
)

feature("of two who press at the same moment one has done it, and the other is told who has it", {
    when() {
        const together = (service, ids, more) => {
            const key = "hrv-" + service
            return parallel(
                2,
                (threadNum, {users, PASSWORD, HOME, service, parameters, key}) => {
                    const state = ec.cache.getCache("home.spec.repair")
                    login(users[threadNum], PASSWORD)
                    ec.artifactExecution.disableAuthz()
                    ec.resource.script("component://mr-mantle/service/mantle/Access.js").enterHousehold(HOME)
                    state.put(key + threadNum, "here")
                    for (let i = 0; i < 300 && !(state.get(key + "0") && state.get(key + "1")); i++) sleep(5)
                    try {
                        return ec.transaction.runRequireNew(30, "Not done", () => {
                            const out = ec.service.sync().name(service).parameters(parameters).disableAuthz().call()
                            return out.isChanged ? "done" : out.message
                        })
                    } catch (error) {
                        return String(error.message)
                    } finally {
                        ec.message.clearErrors()
                    }
                },
                {
                    users: [id("BOB"), id("CAROL")],
                    PASSWORD,
                    HOME: id("JONES"),
                    service: "ironstone.home.RepairServices." + service,
                    parameters: {...ids, expectedRevision: pageOf("BOB", ids).repair.revision, ...more},
                    key
                },
                {timeout: 30, transaction: false}
            )
        }
        const ids = reported("SAM", "Both want it")
        const taken = together("take#Repair", ids, {})
        const {workEffortId} = pageOf("BOB", ids).repair
        const has = rows("mantle.work.effort.WorkEffortParty", {workEffortId, roleTypeId: "Assignee"}).filter(
            row => !row.thruDate
        )
        const finished = together("finish#Repair", ids, {outcomeEnumId: "MoutRepaired", note: "Both"})
        return {taken, has, finished, notes: rows("mantle.request.RequestCommEvent", ids).length}
    },
    then({taken, has, finished, notes}) {
        taken.filter(said => said === "done").length == 1
        taken.some(said => /^(BOB|CAROL) Jones has this now. Nothing was changed.$/.test(said)) == true
        has.length == 1
        finished.filter(said => said === "done").length == 1
        finished.some(said => said.startsWith("This is done already")) == true
        notes == 1
    }
})
