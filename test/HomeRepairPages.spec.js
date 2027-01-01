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
const mantle = ec.resource.script("component://mr-mantle/service/mantle/work/HouseholdRepairs.js")
const {inHousehold} = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
// one press with the revision that the page has now: a terminal's text is of the tab alone, without the buttons above it
const press = (go, verb, ids, more = {}) => {
    const expectedRevision = inHousehold(id("JONES"), () => mantle.revisionOf(mantle.read(ids, id("JONES"))))
    return posted(go, `${DETAIL}/${verb}`, {...ids, expectedRevision, ...more})
}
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
                    summary: "It <i>hums</i>",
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
        }
    }
)

feature(
    "a contact comes on a day that everybody reads in the calendar, which says who comes and nothing of the repair to who may not see it",
    {
        when() {
            const ids = {requestId: at.request}
            const bobs = visit("BOB", go => {
                const contacts = go.json(REPAIRS + "contacts", {term: "ann"}).map(row => row.label)
                go.page(DETAIL, ids)
                const given = press(go, "give", ids, {
                    who: "contractor",
                    contractorPartyId: id("PLUMBER"),
                    day: "2031-05-06",
                    time: "09:30",
                    inCalendar: "Y"
                })
                const own = press(go, "give", ids, {who: "contractor", contractorPartyId: id("OWN")})
                const secret = posted(go, REPAIRS + "ReportProblem/report", {
                    operationKey: "hrx-2",
                    assetId: at.oven,
                    summary: "The lock of the safe",
                    urgency: "soon"
                })
                press(
                    go,
                    "give",
                    {requestId: secret.to.requestId},
                    {who: "contractor", contractorPartyId: id("PLUMBER"), day: "2031-05-06", inCalendar: "Y"}
                )
                const taken = press(go, "take", ids)
                const page = go.page(DETAIL, ids)
                press(go, "drop", {requestId: secret.to.requestId}, {reasonEnumId: "RrWontFix"})
                return {contacts, given, own, taken, page, history: go.page(DETAIL + "/History", ids)}
            })
            return {...bobs, sam: inCalendar("SAM", "2031-05-06", "2031-05-07")}
        },
        then({contacts, given, own, taken, page, history, sam}) {
            contacts == ['Ann Pipe & "Sons"']
            given.error == "" && given.says == "The contact is on it now"
            own.error == "CONTACT_NOT_SHARED"
            sam.titles == Array(2).fill('Ann Pipe & "Sons" comes')
            has(sam.all, "safe", "hums") == ""
            taken.says == "It is yours now"
            has(page, "BOB Jones", "Ann Pipe", "Secret") == "BOB Jones,Ann Pipe"
            has(history, "SAM Jones reported it", "BOB Jones has it") == "SAM Jones reported it,BOB Jones has it"
        }
    }
)

feature("the lists show it where it is: under its thing, its place and all repairs, and care that was done is in the history", {
    when() {
        return visit("BOB", go => {
            const mark = page => has(page, "It <i>hums</i>")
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
                what: "New <u>fan</u>",
                by: "me",
                isWorking: "Y"
            }
            // a day before it was broken says nothing of how it is now
            const before = posted(go, REPAIRS + "ServiceDone/save", {...values, day: "2026-01-05"})
            const care = posted(go, REPAIRS + "ServiceDone/save", values)
            return {
                shown,
                before,
                ended,
                broken,
                asks: has(form, "It works properly again"),
                care,
                still: isBroken(),
                history: has(
                    go.page("HomeAndAuto/Belongings/BelongingDetail/History", thing),
                    "New <u>fan</u>",
                    "It <i>hums</i>: not fixed"
                ),
                done: mark(go.page(REPAIRS + "Find", {show: "done"})),
                open: mark(go.page(REPAIRS + "Find", {}))
            }
        })
    },
    then({shown, before, ended, broken, asks, care, still, history, done, open}) {
        shown == {thing: "It <i>hums</i>", place: "It <i>hums</i>", other: "", home: "It <i>hums</i>", done: ""}
        ended.error == "" && care.error == ""
        broken == true
        before.error == "DATES_INVALID"
        asks == "It works properly again"
        still == false
        history == "New <u>fan</u>,It <i>hums</i>: not fixed"
        done == "It <i>hums</i>"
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
