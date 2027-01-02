// A repair from the report to the year after (plan/design-home-auto.md §8, §14): Sam, a child of Jones Household, finds water under the sink and reports it with a photo. Carol, a member, takes it on
// Today, starts, waits for a part, goes on, has a plumber come and finishes it with the bill. A year later the page of the kitchen still has the repair, its day, its photo and its bill, and nothing of
// it was ever in the books. What it cost comes into this walk with the money of Home & Auto.
// Each step is a page or an act of a page as that person's browser asks for it. Only the people are made here, and the year is taken from the days of what was written.
// Run: ./moq accept mr-home --spec RepairKeepsHistoryWalk
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HKW", call, login, signedInAgo})
const {id, change, rows, system, organization, person, joins, memberId} = kit
const {photo} = ec.resource.script("component://mr-home/test/HomeBelongingFixture.js").belongings(kit)
const {walk, has, hidden} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const JONES = id("JONES")
const {visit, named, furnish} = walk({...kit, login, logout, call, home: JONES})
const LEAK = 'Water under the "big" sink'
const DETAIL = "HomeAndAuto/Repairs/RepairDetail"
const [REQUEST, WORK] = ["mantle.request.Request", "mantle.work.effort.WorkEffort"]
const YEAR = 365 * 86400000
const at = {}
// an act of a page, which must not be refused
const post = (go, path, values) => {
    const out = go.post(path, values)
    if (out.error) throw new Error(path + ": " + out.error)
    return out
}
const lineOf = (go, title) =>
    Array.from(go.json("Today/Home/day").groups)
        .flatMap(({items}) => Array.from(items))
        .find(item => item.title === title)
const keysOf = line => Array.from(line?.actions || [], action => action.key).join("+")
let press = 0
function act(go, actionKey) {
    const {itemKey, appKey, title, actions} = lineOf(go, LEAK)
    const expectedRevision = Array.from(actions).find(({key}) => key === actionKey)?.revision
    const values = {itemKey, itemAppKey: appKey, title, actionKey, expectedRevision, clientRef: "HKW" + ++press}
    return post(go, "Today/Home/act", values).messageInfos?.[0]?.message
}
// the repair's page with its buttons, whose forms carry the revision that it was read with
const whole = go => go.page(DETAIL + "/About", {...at.ids, lastStandalone: "2"})
const revisionOn = go => hidden(whole(go), "expectedRevision")
const step = (go, name, values = {}) => post(go, DETAIL + "/" + name, {...at.ids, expectedRevision: revisionOn(go), ...values})
// what the books of the household have
const booked = () =>
    ["mantle.ledger.transaction.AcctgTrans", "mantle.account.payment.Payment", "mantle.account.invoice.Invoice"].map(entity => {
        const fields = entity.endsWith("AcctgTrans") ? ["organizationPartyId"] : ["fromPartyId", "toPartyId"]
        return fields.reduce((sum, field) => sum + rows(entity, {[field]: JONES}).length, 0)
    })

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            change("mantle.party.Organization", {partyId: JONES, organizationName: "Jones Household"})
            for (const name of ["BOB", "CAROL", "SAM"]) person(name, true)
            named({BOB: "Bob Jones", CAROL: "Carol Jones", SAM: "Sam Jones"})
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
        })
        furnish("BOB", JONES)
        kit.as("BOB", "ironstone.home.AccessServices.store#MemberApp", {
            ...{householdPartyId: JONES, householdMemberId: memberId("SAM", "JONES"), appKey: "HomeAndAuto", on: true}
        })
    }
})

feature("Sam reports the leak with a photo, and reads on its page that Carol has it once she took it on Today", {
    when() {
        visit("BOB", go => {
            const home = rows("mantle.facility.Facility", {ownerPartyId: JONES})[0].facilityId
            const kitchen = {placeName: "Kitchen", kindEnumId: "FcTpRoom", parentFacilityId: home, pageOperationKey: "HKWKITCHEN"}
            post(go, "HomeAndAuto/Places/PlaceForm/save", kitchen)
            post(go, "HomeCommons/QuickCreate/createContact", {
                contactName: "Springfield Plumbing",
                phone: "555 010 2030",
                forHousehold: "Y"
            })
        })
        at.kitchen = rows("mantle.facility.Facility", {ownerPartyId: JONES, facilityName: "Kitchen"})[0].facilityId
        visit("SAM", go => {
            const told = {facilityId: at.kitchen, summary: LEAK, urgency: "now", details: "I put a bucket there."}
            post(go, "HomeAndAuto/Repairs/ReportProblem/report", {...told, operationKey: "HKWLEAK", photoFile: photo("leak.png")})
        })
        at.ids = {requestId: rows(REQUEST, {organizationPartyId: JONES})[0].requestId}
        const [offered, taken, next] = visit("CAROL", go => [keysOf(lineOf(go, LEAK)), act(go, "take"), keysOf(lineOf(go, LEAK))])
        const sam = visit("SAM", go => [go.page(DETAIL + "/About", at.ids), keysOf(lineOf(go, LEAK))])
        return {offered, taken, next, bob: visit("BOB", go => lineOf(go, LEAK)), sam}
    },
    then({offered, taken, next, bob, sam}) {
        offered == "take"
        taken == "You do " + LEAK
        next == "start+finish"
        bob == undefined
        has(sam[0], "I put a bucket there.", "Carol Jones") == "I put a bucket there.,Carol Jones"
        sam[1] == ""
    }
})

feature("Carol starts, waits for a part, goes on, has the plumber come and finishes it with the bill", {
    when() {
        const out = visit("CAROL", go => {
            const started = act(go, "start")
            step(go, "wait", {holdReasonEnumId: "MhrParts", note: "A new trap, 40 mm"})
            const waiting = lineOf(go, LEAK)
            const on = act(go, "goOn")
            const [{value: contractorPartyId}] = Array.from(go.json("HomeAndAuto/Repairs/contacts", {term: "Springfield"}))
            step(go, "give", {who: "contractor", contractorPartyId})
            const comes = go.page(DETAIL + "/About", at.ids)
            step(go, "finish", {
                ...{outcomeEnumId: "MoutRepaired", note: "The trap is new", contentFile: uploadedFile("bill.txt", "40.00")}
            })
            return {started, waiting, on, comes, after: lineOf(go, LEAK), page: whole(go)}
        })
        at.work = rows("mantle.request.RequestWorkEffort", at.ids)[0].workEffortId
        const isDone = ["WeComplete", "WeClosed"].includes(rows(WORK, {workEffortId: at.work})[0].statusId)
        return {...out, isDone, books: booked()}
    },
    then({started, waiting, on, comes, after, page, isDone, books}) {
        started == "Working on it: " + LEAK
        waiting.stateText == "Waits for a part"
        keysOf(waiting) == "goOn"
        on == "Working on it: " + LEAK
        comes.includes("Springfield Plumbing") == true
        after == undefined
        page.includes("Done") == true
        isDone == true
        books == [0, 0, 0]
    }
})

feature("a year later the kitchen has the repair, its day, its photo and its bill, and the books have nothing of it", {
    when() {
        const before = value => new Date(Number(value) - YEAR)
        system(() => {
            const earlier = (entity, conditions, ...fields) => {
                for (const row of Array.from(ec.entity.find(entity).condition(conditions).useCache(false).list())) {
                    for (const field of fields) if (row[field] != null) row.set(field, before(row[field]))
                    row.update()
                }
            }
            earlier(REQUEST, at.ids, "requestDate", "entryDate")
            earlier(WORK, {workEffortId: at.work}, "actualStartDate", "actualCompletionDate", "estimatedStartDate")
            earlier("mantle.record.RecordContent", {recordEntityName: REQUEST, recordId: at.ids.requestId}, "contentDate")
        })
        const ended = rows(WORK, {workEffortId: at.work})[0].actualCompletionDate
        const reads = name =>
            visit(name, go => {
                const files = go.json("HomeAndAuto/RecordFiles/filesData", {recordEntity: REQUEST, recordId: at.ids.requestId})
                return {
                    listed: go.page("HomeAndAuto/Repairs/Find", {facilityId: at.kitchen, show: "done"}),
                    past: go.page("HomeAndAuto/Places/PlaceDetail/History", {facilityId: at.kitchen}),
                    repair: whole(go),
                    files: ["leak.png", "bill.txt"].filter(name => JSON.stringify(files.fileList || []).includes(name)).join(),
                    found: JSON.stringify(go.json("/shellSearch", {text: "kitchen", limit: 20})).includes("Water under the")
                }
            })
        return {year: ec.l10n.format(ended, "yyyy"), bob: reads("BOB"), sam: reads("SAM"), books: booked()}
    },
    then({year, bob, sam, books}) {
        bob.listed.includes("Water under the") == true
        bob.listed.includes(year) == true
        bob.past.includes("Water under the") == true
        bob.past.includes(year) == true
        bob.repair.includes(year) == true
        bob.files == "leak.png,bill.txt"
        bob.found == true
        // and who reported it still reads how it ended
        sam.repair.includes("Done") == true
        sam.files == bob.files
        books == [0, 0, 0]
    }
})
