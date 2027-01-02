// Whose turn a repair is (plan/design-home-auto.md §8.1, §8.2; service/ironstone/home/Repairs.js, RepairPages.js): the one next step of its page, taking it over from somebody, who is told of that, the
// day of a contact in the calendar, which moves and ends with the repair, a wrong day and a wrong reading, and two who press at the same moment. Run: ./moq test mr-home --spec HomeRepairTurns
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HRV", call, login, signedInAgo})
const {id, make, rows, system, PASSWORD} = kit
const {visit} = ec.resource
    .script("component://mr-home/test/HomeWalkLib.js")
    .walk({...kit, login, logout, call, home: id("JONES")})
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
const presses = (name, service, ids, more = {}) => {
    const {repair, forms} = pageOf(name, ids)
    const expectedVisit = forms?.give?.values.expectedVisit
    return asks(name, service, {...ids, expectedRevision: repair?.revision || "r0", expectedVisit, ...more})
}
// what they were told of who has a repair, in the order of nothing
const toldOf = name =>
    rows("moqui.security.user.NotificationMessageUser", {userId: id(name)})
        .map(row => rows("moqui.security.user.NotificationMessage", {notificationMessageId: row.notificationMessageId})[0])
        .filter(row => row.topic === "HouseholdRepairGiven")
        .map(({messageJson, titleText, linkText}) => ({all: [messageJson, titleText, linkText].join(" "), titleText}))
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
// The event of a repair with other values, as somebody changes it in the calendar
const changeVisit = (workEffortId, values) =>
    system(() => {
        const row = ec.entity.find(WORK).condition({workEffortId}).one()
        for (const [name, value] of Object.entries(values)) row.set(name, value)
        ec.resource.script("component://mr-mantle/service/mantle/work/WorkRows.js").save(row)
    })
const moment = (day, time) => ec.l10n.parseTimestamp(day + " " + time, "yyyy-MM-dd HH:mm")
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
    "an address that opens a dialog is for the repair as it was read, and who has it is told when somebody else finishes it",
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
                toCarol: titles("CAROL").filter(title => title.includes("rattles")),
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
            toCarol == ["BOB Jones finished this for you: It rattles (Oven)"]
            toBob == []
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

feature("a visit that somebody moved into a calendar of their own is theirs: it is not shown, moved or ended with the repair", {
    when() {
        const ids = reported("BOB", "It smokes")
        const day = dayFromNow(5)
        const {workEffortId} = calls(ids, {day, time: "09:30", inCalendar: "Y"})
        const eventId = pageOf("BOB", ids).visit.workEffortId
        system(() => {
            make("mantle.work.calendar.Calendar", {calendarId: id("OWN"), calendarName: "Own", ownerPartyId: id("CAROL")})
            const link = ec.entity.find("mantle.work.calendar.CalendarWorkEffort").condition({workEffortId: eventId})
            link.one().delete()
            make("mantle.work.calendar.CalendarWorkEffort", {calendarId: id("OWN"), workEffortId: eventId})
        })
        const page = pageOf("BOB", ids)
        const moved = calls(ids, {day: dayFromNow(6)})
        const anew = calls(ids, {day: dayFromNow(7), inCalendar: "Y"})
        const given = presses("BOB", "take#Repair", ids, {who: "person", partyId: id("SAM")})
        return {
            page,
            moved,
            anew,
            given,
            left: visits(workEffortId),
            ended: presses("SAM", "finish#Repair", ids, {outcomeEnumId: "MoutRepaired"})
        }
    },
    then({page, moved, anew, given, left, ended}) {
        page.visit === null
        page.forms.give.values.inCalendar == ""
        page.forms.give.values.time == ""
        moved.error == undefined
        moved.visit == undefined
        anew.visit == "added"
        given.visit == "ended"
        left.split(" / ").sort() == [`${dayFromNow(5)} 09:30 on`, `${dayFromNow(7)} all day off`]
        ended.error == undefined
        ended.visit == undefined
    }
})

feature(
    "what somebody changed in the calendar while the form was open is not undone: it is said, and the form can be sent again",
    {
        when() {
            const ids = reported("BOB", "It leaks")
            const {workEffortId} = calls(ids, {day: dayFromNow(5), time: "09:30", inCalendar: "Y"})
            const read = pageOf("BOB", ids)
            const {expectedVisit, expectedRevision} = read.forms.give.values
            const send = more =>
                calls(ids, {expectedRevision, expectedVisit, day: dayFromNow(6), time: "10:00", inCalendar: "Y", ...more})
            changeVisit(read.visit.workEffortId, {
                estimatedStartDate: moment(dayFromNow(8), "15:00"),
                estimatedCompletionDate: moment(dayFromNow(8), "16:00")
            })
            const first = send()
            const other = send({contractorPartyId: id("ROOFER")})
            const unsaid = send({expectedVisit: null})
            const kept = visits(workEffortId)
            const planned = pageOf("BOB", ids)
            const again = send({expectedVisit: planned.forms.give.values.expectedVisit})
            const moved = visits(workEffortId)
            changeVisit(read.visit.workEffortId, {statusId: "WeCancelled"})
            const gone = calls(ids, {expectedVisit: planned.forms.give.values.expectedVisit, day: dayFromNow(6), inCalendar: "Y"})
            return {refused: [first, other, unsaid, gone], expectedRevision, kept, again, moved, last: visits(workEffortId)}
        },
        then({refused, expectedRevision, kept, again, moved, last}) {
            refused.map(out => [out.isChanged, out.mayAgain, out.visit, out.error].join()).join(" ") ==
                Array(4).fill("false,true,changed,").join(" ")
            refused[0].message == "Somebody changed the day of the visit in the calendar. Nothing was changed."
            refused[0].revision == expectedRevision
            kept.split(" ").pop() == "on"
            kept.startsWith(dayFromNow(8)) == true
            again.visit == "moved"
            moved == dayFromNow(6) + " 10:00 on"
            last == dayFromNow(6) + " 10:00 off"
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

feature(
    "of a visit that repeats the days that were stay, and the later ones end with the repair; the day of a contact goes with them",
    {
        when() {
            const SERIES = "mantle.work.effort.WorkEffortRecurrence"
            // the days of it that are to come, and its rule
            const daysOf = workEffortId => {
                const count = system(
                    () =>
                        call("mantle.work.EventServices.get#EventInstances", {
                            workEffortList: [rows(WORK, {workEffortId})[0].getMap()],
                            rangeStart: ec.user.nowTimestamp,
                            rangeEnd: moment(dayFromNow(60), "00:00")
                        }).instanceList.length
                )
                return {count, rule: rows(SERIES, {workEffortId})[0].rrule, statusId: rows(WORK, {workEffortId})[0].statusId}
            }
            const repeats = (rrule, values) => {
                const ids = reported("BOB", "It repeats " + rrule)
                calls(ids, {day: dayFromNow(5), ...(values.allDayStart ? {} : {time: "09:30"}), inCalendar: "Y"})
                const eventId = pageOf("BOB", ids).visit.workEffortId
                changeVisit(eventId, values)
                system(() => make(SERIES, {workEffortId: eventId, rrule, timeZone: "America/Chicago"}))
                const before = daysOf(eventId)
                const out = presses("BOB", "finish#Repair", ids, {outcomeEnumId: "MoutRepaired"})
                return {before, visit: out.visit, error: out.error, after: daysOf(eventId)}
            }
            const timed = day => ({
                estimatedStartDate: moment(dayFromNow(day), "09:30"),
                estimatedCompletionDate: moment(dayFromNow(day), "10:30")
            })
            const planned = (first, more) => {
                const ids = reported("BOB", "It is planned")
                if (first) presses("BOB", "take#Repair", ids, {who: "person", partyId: id("CAROL"), day: dayFromNow(3)})
                calls(ids, more)
                const seen = pageOf("BOB", ids).lines.join()
                presses("BOB", "remove#Contractor", ids, {contractorPartyId: id("PLUMBER")})
                return [seen, pageOf("BOB", ids).lines.join()].map(said => said.includes("Planned for")).join()
            }
            return {
                weekly: repeats("FREQ=WEEKLY", timed(-10)),
                daily: repeats("FREQ=DAILY", {allDayStart: dayFromNow(-2), allDayEnd: dayFromNow(-2)}),
                over: repeats("FREQ=DAILY;COUNT=3", timed(-10)),
                contacts: planned(false, {day: dayFromNow(4)}),
                carols: planned(true, {})
            }
        },
        then({weekly, daily, over, contacts, carols}) {
            weekly.error == undefined
            weekly.before.count > 5
            weekly.visit == "ended"
            weekly.after.count == 0
            weekly.after.statusId != "WeCancelled"
            daily.before.count > 50
            daily.visit == "ended"
            // the day of today, which is on
            daily.after.count <= 1
            daily.after.statusId != "WeCancelled"
            over.visit == undefined
            over.after.rule == "FREQ=DAILY;COUNT=3"
            contacts == "true,false"
            carols == "true,true"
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
        // whether the form asks if it is right
        const asked = ["120", "1,200", "1,300.5", "", "much"]
            .map(meterValue => pages().isLower({meterValue, last: form.last}))
            .join()
        const early = ends({day: "2020-02-03"})
        const less = ends({meterValue: "120"})
        const right = ends({meterValue: "120", isLess: "Y", day: dayFromNow(-3)})
        const service = asks("BOB", "record#ServiceDone", {assetId: at.oven, what: "Cleaned", day: "2020-02-03"})
        const page = pageOf("CAROL", {workEffortId: service.workEffortId})
        return {form, asked, early, less, right, service, page}
    },
    then({form, asked, early, less, right, service, page}) {
        form.asksText == "What does it read now? The last time it was 1,200"
        asked == "Y,N,N,N,N"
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
