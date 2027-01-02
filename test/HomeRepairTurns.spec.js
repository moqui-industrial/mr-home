// Whose turn a repair is (plan/design-home-auto.md §8.1, §8.2; service/ironstone/home/Repairs.js, RepairPages.js): the one next step of its page, taking it over from somebody, who is told of that, the
// day of a contact in the calendar, which moves and ends with the repair, a wrong day and a wrong reading, and two who press at the same moment. Run: ./moq test mr-home --spec HomeRepairTurns
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HRV", call, login, signedInAgo})
const {id, make, rows, system, PASSWORD} = kit
const {people, inAuto, store, code} = ec.resource.script("component://mr-home/test/HomeBelongingFixture.js").belongings(kit)
const [WORK, METER] = ["mantle.work.effort.WorkEffort", "mantle.product.maintenance.AssetMeter"]
const lib = () => ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const pages = () => ec.resource.script("component://mr-home/service/ironstone/home/RepairPages.js")
const repairs = () => ec.resource.script("component://mr-home/service/ironstone/home/Repairs.js")
const dayFromNow = days =>
    lib().addDays(ec.resource.script("component://mr-home/service/ironstone/home/Chores.js").todayIn(id("JONES")), days)
const at = {}
const asks = (name, service, parameters) =>
    inAuto(
        name,
        () =>
            ec.service
                .sync()
                .name("ironstone.home.RepairServices." + service)
                .parameters(parameters)
                .call() || {}
    )
const reported = (name, summary, more = {}) => ({
    requestId: asks(name, "report#Problem", {assetId: at.oven, summary, ...more}).requestId
})
const pageOf = (name, ids) => inAuto(name, () => pages().repairOf(ids))
const presses = (name, service, ids, more = {}) =>
    asks(name, service, {...ids, expectedRevision: pageOf(name, ids).repair?.revision || "r0", ...more})
const calls = (ids, more) => presses("BOB", "take#Repair", ids, {who: "contractor", contractorPartyId: id("PLUMBER"), ...more})
// where each step of the page is, those that are somewhere
const stepsOf = page =>
    Object.entries(page.at)
        .filter(([, place]) => place)
        .map(each => each.join(":"))
        .join()
// the events of a repair: when each is, in the household's time, and whether it is still on
const visits = workEffortId =>
    rows("mantle.work.effort.WorkEffortRecord", {recordId: workEffortId})
        .map(row => rows(WORK, {workEffortId: row.workEffortId})[0])
        .map(row => {
            const {day, time} = repairs().whenOf(row, id("JONES"))
            return [day, time || "all day", row.statusId === "WeCancelled" ? "off" : "on"].join(" ")
        })
        .join(" / ")
const permit = (name, ...permissions) =>
    system(() => {
        for (const userPermissionId of permissions)
            make("mantle.party.OrganizationPermission", {
                userId: id(name),
                partyId: id(name),
                organizationPartyId: id("JONES"),
                userPermissionId,
                fromDate: 0
            })
    })

spec({
    setupSpec() {
        Object.assign(at, people())
        at.oven = store("BOB", "store#Belonging", {assetName: "Oven", facilityId: at.garage}).assetId
        system(() => {
            for (const name of ["PLUMBER", "ROOFER"]) {
                make("mantle.party.Party", {partyId: id(name), partyTypeEnumId: "PtyPerson", ownerPartyId: id("JONES")})
                make("mantle.party.Person", {partyId: id(name), firstName: "Ann", lastName: name})
            }
        })
        permit("SAM", "MAINTENANCE_EXECUTE", "MAINTENANCE_ASSIGNED_VIEW")
        kit.doing("BOB", () =>
            ec.service
                .sync()
                .name("mantle.party.HouseholdServices.make#SharedThings")
                .parameters({organizationPartyId: id("JONES")})
                .call()
        )
    }
})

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
            const told = name =>
                rows("moqui.security.user.NotificationMessageUser", {userId: id(name)})
                    .map(
                        row =>
                            rows("moqui.security.user.NotificationMessage", {notificationMessageId: row.notificationMessageId})[0]
                    )
                    .filter(row => row.topic === "HouseholdRepairGiven")
                    .map(({messageJson, titleText, linkText}) => ({all: [messageJson, titleText, linkText].join(" "), titleText}))
            return {free, carol, bob, over, sam, toCarol: told("CAROL"), toSam: told("SAM")}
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
    "a contact has one day in the calendar: another day moves it, and it ends with the repair or when somebody else gets it",
    {
        when() {
            const ids = reported("BOB", "It drips")
            const day = dayFromNow(5)
            const refused = [{day, time: "09:30"}, {inCalendar: "Y"}, {day, time: "25:00", inCalendar: "Y"}].map(more =>
                code(calls(ids, more).error)
            )
            const untouched = pageOf("BOB", ids).repair.workEffortId
            const added = calls(ids, {day, time: "9:30", inCalendar: "Y"})
            const {workEffortId} = added
            const page = pageOf("BOB", ids)
            const moved = calls(ids, {day: dayFromNow(6)})
            const later = calls(ids, {day: dayFromNow(6), time: "14:00", inCalendar: "Y"})
            const seen = [visits(workEffortId)]
            const other = calls(ids, {contractorPartyId: id("ROOFER"), day: dayFromNow(7), inCalendar: "Y"})
            seen.push(visits(workEffortId))
            const given = presses("BOB", "take#Repair", ids, {who: "person", partyId: id("SAM")})
            seen.push(visits(workEffortId))
            const left = pageOf("BOB", ids)
            // one that was there already stays, and who ends the repair needs no right in the calendar
            calls(ids, {day, inCalendar: "Y"})
            system(() => {
                const row = ec.entity
                    .find(WORK)
                    .condition({workEffortId: pageOf("BOB", ids).visit.workEffortId})
                    .one()
                row.set("allDayStart", dayFromNow(-1))
                row.set("allDayEnd", dayFromNow(-1))
                ec.resource.script("component://mr-mantle/service/mantle/work/WorkRows.js").save(row)
            })
            const done = presses("SAM", "finish#Repair", ids, {outcomeEnumId: "MoutRepaired"})
            const ends = ["remove#Contractor", "drop#Repair", "finish#Repair"].map(service => {
                const each = reported("BOB", service)
                const called = calls(each, {day, inCalendar: "Y"})
                const out = presses("BOB", service, each, {
                    contractorPartyId: id("PLUMBER"),
                    reasonEnumId: "McrNotNeeded",
                    outcomeEnumId: "MoutRepaired"
                })
                return [out.visit, visits(called.workEffortId).split(" ").pop()].join()
            })
            return {
                refused,
                untouched,
                added,
                page,
                moved,
                later,
                seen,
                other,
                given,
                left,
                done,
                last: visits(workEffortId),
                ends
            }
        },
        then({refused, untouched, added, page, moved, later, seen, other, given, left, done, last, ends}) {
            refused.join() == "CALENDAR_REQUIRED,DATE_REQUIRED,TIME_INVALID"
            untouched === null
            added.visit == "added"
            page.visit.visitText.endsWith("· 09:30") == true
            page.visit.day == dayFromNow(5)
            stepsOf(page) == "take:more,give:more,start:more,finish:main"
            moved.visit == "moved"
            later.visit == "moved"
            seen[0] == dayFromNow(6) + " 14:00 on"
            other.visit == "added"
            seen[1] == `${dayFromNow(6)} 14:00 off / ${dayFromNow(7)} all day on`
            given.visit == "ended"
            seen[2] == `${dayFromNow(6)} 14:00 off / ${dayFromNow(7)} all day off`
            left.contractorList.length == 0
            left.visit === null
            done.error == undefined
            last.endsWith(dayFromNow(-1) + " all day on") == true
            ends == ["ended,off", "ended,off", "ended,off"]
        }
    }
)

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
        const early = ends({day: "2020-02-03"})
        const less = ends({meterValue: "120"})
        const right = ends({meterValue: "120", isLess: "Y", day: dayFromNow(-3)})
        const service = asks("BOB", "record#ServiceDone", {assetId: at.oven, what: "Cleaned", day: "2020-02-03"})
        const page = pageOf("CAROL", {workEffortId: service.workEffortId})
        return {form, asked, early, less, right, service, page}
    },
    then({form, asked, early, less, right, service, page}) {
        form.asksText == "What does it read now? The last time it was 1,200"
        code(early.error) == "DATES_INVALID"
        code(less.error) == "READING_LOWER"
        less.error.includes("1,200") == true
        right.error == undefined
        // care is no repair: who did what, and when
        service.error == undefined
        page.aboutTitle == "What was done"
        page.whoText == "BOB Jones did it"
        page.lines.join().includes("Fixed") == false
        page.historyList.map(row => row.whatText).join() == "BOB Jones wrote it down,BOB Jones did it"
    }
})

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
        // whether the form asks if it is right
        const asked = ["120", "1,200", "1,300.5", "", "much"]
            .map(meterValue => pages().isLower({meterValue, last: form.last}))
            .join()
        asked == "Y,N,N,N,N"
