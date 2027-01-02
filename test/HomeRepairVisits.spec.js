// The visit of a contact for a repair (plan/design-home-auto.md §8.2; service/ironstone/home/Repairs.js): its day in the calendar of the household, which moves and ends with the repair, one that somebody moved into a
// calendar of their own or changed while the form was open, and one that repeats. Run: ./moq test mr-home --spec HomeRepairVisits
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HRK", call, login, signedInAgo})
const {id, make, rows, system} = kit
const WORK = "mantle.work.effort.WorkEffort"
const {code, reported, pageOf, presses, calls, stepsOf, visits, changeVisit, moment, dayFromNow, setUp} = ec.resource
    .script("component://mr-home/test/HomeRepairFixture.js")
    .repairing(kit)

spec({setupSpec: setUp})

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
