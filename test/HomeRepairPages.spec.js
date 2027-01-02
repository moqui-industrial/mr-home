// The pages of repairs (screen/HomeAndAuto/Repairs/, service/ironstone/home/RepairPages.js) as a person presses them: the report with its photo, the thing that was scanned, who comes and when, care written down,
// the lists of a place, a thing and Home & Auto's home page, and the file of a long list. The rules are in HomeRepairSteps, who may in HomeRepairAccess, the presses in test/client Repairs.
// Run: ./moq test mr-home --spec HomeRepairPages
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HRX", call, login, signedInAgo})
const {id, make, rows, system} = kit
const {walk, has, hidden} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const {people, inAuto, store, code, photo} = ec.resource
    .script("component://mr-home/test/HomeBelongingFixture.js")
    .belongings(kit)
const REPAIRS = "HomeAndAuto/Repairs/"
const DETAIL = REPAIRS + "RepairDetail"
const at = {}
// What a page that has just been posted to says, and where it goes: a terminal is told that, once it has asked for a page
function posted(go, path, values) {
    const out = go.post(path, values)
    return {
        error: code(out.error),
        says: Array.from(out.messageInfos || [], row => row.message).pop() || "",
        to: out.screenParameters || {}
    }
}
const pages = ec.resource.script("component://mr-home/service/ironstone/home/RepairPages.js")
const acts = ec.resource.script("component://mr-home/service/ironstone/home/Repairs.js")
const mantle = ec.resource.script("component://mr-mantle/service/mantle/work/HouseholdRepairs.js")
const {inHousehold} = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
// one press with the revision that the page has now: a terminal's text is of the tab alone, without the buttons above it
const revisionOf = ids => inHousehold(id("JONES"), () => mantle.revisionOf(mantle.read(ids, id("JONES"))))
const press = (go, verb, ids, more = {}) => posted(go, `${DETAIL}/${verb}`, {...ids, expectedRevision: revisionOf(ids), ...more})
// what somebody reads in the calendars that they have: the titles of that day, and all that the page of the first says
const inCalendar = (name, day, dayAfter) =>
    visit(name, go => {
        const calendarIds = Array.from(
            go.json("HomeCommons/Calendar/calendarSetup", {}).calendarList || [],
            row => row.calendarId
        ).join()
        const list = Array.from(
            go.json("HomeCommons/Calendar/calendarEvents", {start: day, end: dayAfter, calendarIds}).eventList || []
        )
        return {
            titles: list.map(row => row.title),
            all:
                JSON.stringify(list) +
                go.page("HomeCommons/Calendar/EventDetail", {workEffortId: list[0]?.workEffortId || "NONE"})
        }
    })

spec({
    stepwise: true,
    setupSpec() {
        Object.assign(at, people())
        at.oven = store("BOB", "store#Belonging", {
            assetName: "Oven <b>",
            facilityId: at.garage,
            serialNumber: "HRX-OVEN-1"
        }).assetId
        system(() => {
            make("mantle.party.Party", {partyId: id("PLUMBER"), partyTypeEnumId: "PtyPerson", ownerPartyId: id("JONES")})
            make("mantle.party.Person", {partyId: id("PLUMBER"), firstName: "Ann", lastName: 'Pipe & "Sons"'})
            make("mantle.party.Party", {
                partyId: id("OWN"),
                partyTypeEnumId: "PtyPerson",
                ownerPartyId: id("JONES"),
                privateOwnerUserId: id("BOB")
            })
            make("mantle.party.Person", {partyId: id("OWN"), firstName: "Ann", lastName: "Secret"})
        })
        // its calendar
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
    "a child's page sends the report with its photo, for the thing whose number was typed, and a number of nothing keeps the page",
    {
        when() {
            return visit("SAM", go => {
                const form = go.page(REPAIRS + "ReportProblem", {facilityId: at.garage})
                const values = {
                    operationKey: hidden(form, "operationKey"),
                    facilityId: at.garage,
                    summary: "It 'hums' & rattles",
                    urgency: "now",
                    photoFile: photo("oven.png")
                }
                const unknown = posted(go, REPAIRS + "ReportProblem/report", {...values, scanned_scanText: "HRX-NOTHING"})
                const sent = posted(go, REPAIRS + "ReportProblem/report", {...values, scanned_scanText: "HRX-OVEN-1"})
                const again = posted(go, REPAIRS + "ReportProblem/report", {...values, scanned_scanText: "HRX-OVEN-1"})
                at.request = sent.to.requestId
                return {
                    form: has(form, "I already fixed it", "How urgent is it?"),
                    unknown,
                    sent,
                    again,
                    page: go.page(DETAIL, {requestId: at.request})
                }
            })
        },
        then({form, unknown, sent, again, page}) {
            // who may do no repairs is not asked whether it is fixed
            form == "How urgent is it?"
            unknown.error.length > 0 && !unknown.to.requestId
            sent.error == "" && sent.says == "It is reported"
            again.to.requestId == sent.to.requestId && again.says != sent.says
            rows("mantle.request.Request", {organizationPartyId: id("JONES"), requestTypeEnumId: "RqtMaintenance"}).length == 1
            has(page, "Oven <b>", "SAM Jones reported it") == "Oven <b>,SAM Jones reported it"
            // a terminal shows no picture, and has a link that says what it opens
            has(page, "Photo of It 'hums' & rattles") == "Photo of It 'hums' & rattles"
        }
    }
)

feature(
    "a contact comes on a day that everybody reads in the calendar, which says who comes and nothing of the repair to who may not see it",
    {
        when() {
            const ids = {requestId: at.request}
            const comes = {who: "contractor", contractorPartyId: id("PLUMBER"), day: "2031-05-06", inCalendar: "Y"}
            const bobs = visit("BOB", go => {
                const contacts = go.json(REPAIRS + "contacts", {term: "ann"}).map(row => row.label)
                const old = revisionOf(ids)
                go.page(DETAIL, ids)
                const taken = press(go, "take", ids)
                const given = press(go, "give", ids, {...comes, time: "09:30"})
                const {workEffortId} = inHousehold(id("JONES"), () => mantle.read(ids).work)
                const expectedVisit = inHousehold(id("JONES"), () => acts.visitRevisionOf(workEffortId, id("JONES")))
                const own = press(go, "give", ids, {who: "contractor", contractorPartyId: id("OWN"), expectedVisit})
                const unread = go.post(DETAIL + "/give", {
                    ...ids,
                    ...comes,
                    day: "2031-05-09",
                    expectedRevision: revisionOf(ids)
                }).error
                // a dialog that was open all the while keeps what was typed, as an error does, and says who has it
                const late = [
                    ["give", {who: "person", partyId: id("CAROL")}],
                    ["wait", {holdReasonEnumId: "MhrParts", note: "A fan"}],
                    ["finish", {outcomeEnumId: "MoutRepaired", note: "New fan", contentFile: photo("fan.png")}],
                    ["drop", {reasonEnumId: "McrOther"}]
                ].map(([verb, more]) => go.post(`${DETAIL}/${verb}`, {...ids, expectedRevision: old, ...more}).error)
                const lateTake = posted(go, DETAIL + "/take", {...ids, expectedRevision: old})
                const secret = posted(go, REPAIRS + "ReportProblem/report", {
                    operationKey: "hrx-2",
                    assetId: at.oven,
                    summary: "The lock of the safe",
                    urgency: "soon"
                })
                at.secret = {requestId: secret.to.requestId}
                press(go, "give", at.secret, comes)
                const page = go.page(DETAIL, ids)
                return {contacts, given, own, unread, late, lateTake, taken, page, history: go.page(DETAIL + "/History", ids)}
            })
            const sam = inCalendar("SAM", "2031-05-06", "2031-05-07")
            const dropped = visit("BOB", go => {
                go.page(DETAIL, at.secret)
                return press(go, "drop", at.secret, {reasonEnumId: "McrOther"})
            })
            return {...bobs, sam, dropped, left: inCalendar("SAM", "2031-05-06", "2031-05-07").titles}
        },
        then({contacts, given, own, unread, late, lateTake, taken, page, history, sam, dropped, left}) {
            contacts == ['Ann Pipe & "Sons"']
            taken.says == "It is yours now"
            given.error == "" && given.says == "The contact is on it now. The calendar of the household says when they come"
            own.error == "CONTACT_NOT_SHARED"
            has(unread, "changed the day of the visit", "In the calendar: May", "· 09:30.", "send it once more") ==
                "changed the day of the visit,In the calendar: May,· 09:30.,send it once more"
            late.length == 4
            late.every(said =>
                String(said).includes('Ann Pipe & "Sons" has this now. Nothing was changed. What you typed is still there.')
            ) == true
            lateTake.error == ""
            lateTake.says.includes("Nothing was changed") == true
            sam.titles == Array(2).fill('Ann Pipe & "Sons" comes')
            has(sam.all, "safe", "hums", "HomeRepairVisit") == ""
            dropped.says == "It is dropped. The day when a contact was to come is out of the calendar"
            left == ['Ann Pipe & "Sons" comes']
            has(page, "BOB Jones", "Ann Pipe", "In the calendar", "Secret") == "BOB Jones,Ann Pipe,In the calendar"
            has(history, "SAM Jones reported it", "BOB Jones has it") == "SAM Jones reported it,BOB Jones has it"
        }
    }
)

feature("the lists show it where it is: under its thing, its place and all repairs, and care that was done is in the history", {
    when() {
        return visit("BOB", go => {
            const mark = page => has(page, "It 'hums' & rattles")
            const thing = {assetId: at.oven}
            const isBroken = () => inHousehold(id("JONES"), () => pages.isBroken(at.oven))
            const shown = {
                thing: mark(go.page("HomeAndAuto/Belongings/BelongingDetail/Repairs", thing)),
                place: mark(go.page("HomeAndAuto/Places/PlaceDetail/Repairs", {facilityId: at.garage})),
                other: mark(go.page("HomeAndAuto/Places/PlaceDetail/Repairs", {facilityId: at.attic})),
                home: mark(go.page("HomeAndAuto/Home")),
                done: mark(go.page(REPAIRS + "Find", {show: "done"}))
            }
            const ended = press(
                go,
                "finish",
                {requestId: at.request},
                {outcomeEnumId: "MoutNotRepaired", isUsable: "N", note: "No fan"}
            )
            const broken = isBroken()
            const form = go.page(REPAIRS + "ServiceDone", thing)
            const values = {
                ...thing,
                operationKey: hidden(form, "operationKey"),
                what: "New 'fan' & filter",
                by: "me",
                isWorking: "Y"
            }
            // a day before it was broken says nothing of how it is now
            const before = posted(go, REPAIRS + "ServiceDone/save", {...values, day: "2026-01-05"})
            const care = posted(go, REPAIRS + "ServiceDone/save", values)
            const twice = posted(go, REPAIRS + "ServiceDone/save", values)
            return {
                shown,
                before,
                ended,
                broken,
                asks: has(form, "It works properly again"),
                care,
                twice,
                still: isBroken(),
                history: has(
                    go.page("HomeAndAuto/Belongings/BelongingDetail/History", thing),
                    "New 'fan' & filter",
                    "It 'hums' & rattles: not fixed"
                ),
                done: mark(go.page(REPAIRS + "Find", {show: "done"})),
                open: mark(go.page(REPAIRS + "Find", {}))
            }
        })
    },
    then({shown, before, ended, broken, asks, care, twice, still, history, done, open}) {
        shown == {thing: "It 'hums' & rattles", place: "It 'hums' & rattles", other: "", home: "It 'hums' & rattles", done: ""}
        ended.error == "" && care.error == ""
        // the answer of the first was lost: it says so at the record
        twice.says == "This is written down already."
        twice.to.workEffortId == care.to.workEffortId
        broken == true
        before.error == "DATES_INVALID"
        asks == "It works properly again"
        still == false
        history == "New 'fan' & filter,It 'hums' & rattles: not fixed"
        done == "It 'hums' & rattles"
        open == ""
    }
})

feature("a list of more than a page is a file with all of them", {
    when() {
        system(() => {
            for (let n = 0; n < 60; n++) {
                const requestId = id("R" + n)
                make("mantle.request.Request", {
                    requestId,
                    requestTypeEnumId: "RqtMaintenance",
                    requestName: "Old thing " + n,
                    statusId: "ReqSubmitted",
                    organizationPartyId: id("JONES"),
                    filedByPartyId: id("SAM"),
                    requestDate: ec.user.nowTimestamp,
                    priority: 5
                })
                make("mantle.request.RequestRecord", {
                    requestId,
                    recordEntityName: "mantle.product.asset.Asset",
                    recordId: at.oven
                })
            }
        })
        const names = text => new Set(text.match(/Old thing \d+/g)).size
        return visit("CAROL", go => ({page: names(go.page(REPAIRS + "Find", {})), file: names(go.file(REPAIRS + "Find", {}))}))
    },
    then({page, file}) {
        page == 20
        file == 60
    }
})
