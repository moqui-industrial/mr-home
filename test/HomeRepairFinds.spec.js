// The repairs of a household wherever something is looked for or made (plan/design-home-auto.md §1.3, §8, §11; service/ironstone/home/HomeAuto.js search, Mantle's work/HouseholdRepairs.js search): Search,
// the palette and the + menu, by what is wrong, by the thing or the place and by number, for who sees the repair and nobody else, and among many. Everything that is looked for has Otter in its name.
// Bob organizes the Jones household, Carol is a member of it and organizes the Smiths', Sam is a child with Home & Auto, Leo one with Chores alone, Gus a guest with Chores, Pat works for a business
// and is of no household, and Ada runs the server. Run: ./moq test mr-home --spec HomeRepairFinds
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HFR", call, login, signedInAgo})
const {id, make, rows, system, memberId} = kit
const {walk} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const {people, inAuto, store, code} = ec.resource.script("component://mr-home/test/HomeBelongingFixture.js").belongings(kit)
const R = "ironstone.home.RepairServices."
const REQUEST = "mantle.request.Request"
const at = {}
// who has no Home & Auto asks from the app that they have
const ASKS_FROM = {LEO: "Chores", GUS: "Chores"}
const said = list => Array.from(list || [], ({title, subtitle}) => title + ", " + subtitle).join(" | ")
const finds = (text, limit = 20) =>
    ec.service.sync().name("ironstone.home.HomeAutoServices.search#Found").parameters({text, limit}).call()
// what the service has for somebody, without the things and the places
const found = (name, text, home, limit) => {
    const {rows: list, hasMore} = inAuto(name, () => finds(text, limit), home, ASKS_FROM[name])
    return said(Array.from(list || []).filter(row => row.icon === "sym_o_build")) + (hasMore ? " ..." : "")
}
// for who has no page of HOME, and for Bob at work, in no household
function outside(name, text) {
    login(id(name), kit.PASSWORD)
    const was = ec.artifactExecution.disableAuthz()
    try {
        const offer = ec.service.sync().name("ironstone.home.RepairTodayServices.get#ProblemOffer").call().offer
        return [said(finds(text).rows), offer].join()
    } finally {
        if (!was) ec.artifactExecution.enableAuthz()
        login("john.doe")
    }
}
function asks(name, service, parameters, home) {
    const out = inAuto(
        name,
        () =>
            ec.service
                .sync()
                .name(R + service)
                .parameters(parameters)
                .call(),
        home
    )
    if (out.error) throw new Error(service + ": " + out.error)
    return out
}
const given = ({requestId, revision}, more) => ({requestId, expectedRevision: revision, ...more})
// what the shell of a page has for somebody: the repairs of its palette, and whether its + menu has a report
const shell = (name, home = id("JONES")) =>
    visit(
        name,
        go => {
            const groups = Array.from(go.json("/shellSearch", {text: "otter drips", limit: 20}).groups || [])
            const made = Array.from(go.json("/shellData").apps || []).flatMap(app => Array.from(app.providers?.quickCreate || []))
            return [
                said(groups.find(group => group.label === "Home & Auto")?.rows),
                made.some(kind => JSON.stringify(kind).includes("Repairs/ReportProblem"))
            ].join()
        },
        home
    )

spec({
    stepwise: true,
    setupSpec() {
        Object.assign(at, people())
        at.pump = store("BOB", "store#Belonging", {assetName: 'Otter "one" & pump', facilityId: at.garage}).assetId
        at.pond = store("BOB", "mantle.facility.PlaceServices.store#Place", {
            ...{placeName: "Otter pond", kindEnumId: "FcTpYard", parentFacilityId: at.home}
        }).facilityId
        const report = (name, summary, more) => asks(name, "report#Problem", {summary, ...more})
        at.drips = report("SAM", "It drips", {assetId: at.pump})
        const waits = asks("BOB", "take#Repair", given(report("BOB", "Otter ladder is loose", {facilityId: at.garage})))
        asks("BOB", "wait#ForSomething", {
            ...{workEffortId: waits.workEffortId, holdReasonEnumId: "MhrParts"},
            expectedRevision: asks("BOB", "start#Repair", {
                ...{workEffortId: waits.workEffortId, expectedRevision: waits.revision}
            }).revision
        })
        report("BOB", "Otter lamp is out", {facilityId: at.garage, isFixed: "Y"})
        const dropped = report("BOB", "Otter", {facilityId: at.garage})
        asks("BOB", "drop#Repair", given(dropped, {reasonEnumId: "RrWontFix"}))
        asks("BOB", "record#ServiceDone", {assetId: at.pump, what: "New seal"})
        kit.as("CAROL", "ironstone.home.AccessServices.store#MemberApp", {
            ...{householdPartyId: id("SMITH"), householdMemberId: memberId("CAROL", "SMITH"), appKey: "HomeAndAuto", on: true}
        })
        const facilityId = rows("mantle.facility.Facility", {ownerPartyId: id("SMITH")})[0].facilityId
        asks("CAROL", "report#Problem", {facilityId, summary: "Otter at the Smiths"}, "SMITH")
    }
})

feature(
    "who sees a repair finds it by what is wrong, by its thing or place and by its number, with its state, and who does not finds no word of it",
    {
        when() {
            const {requestId} = at.drips
            const names = ["CAROL", "SAM", "LEO", "GUS"]
            return {
                bob: found("BOB", "otter").split(" | "),
                places: found("BOB", "pump otter drips"),
                number: [requestId, "#" + requestId].map(text => found("BOB", text)),
                others: names.map(name => name + ": " + found(name, "drips")),
                sam: found("SAM", "otter"),
                numbers: names.map(name => found(name, requestId)),
                smith: [found("CAROL", "otter", "SMITH"), found("CAROL", requestId, "SMITH")],
                outside: ["PAT", "ADA", "BOB"].map(name => outside(name, "otter")),
                cut: [found("BOB", "otter", "JONES", 2), found("BOB", "", "JONES"), found("BOB", "ZZZ", "JONES")]
            }
        },
        then({bob, places, number, others, sam, numbers, smith, outside, cut}) {
            const drips = 'It drips, Repair · To do · Otter "one" & pump · Garage'
            bob.slice(0, 2).join() == "Otter ladder is loose, Repair · Waiting · Garage,Otter lamp is out, Repair · Done · Garage"
            bob.slice(2, 4).join() == drips + ',New seal, Service done · Otter "one" & pump · Garage'
            // called just so, and the last
            bob.slice(4).join() == "Otter, Repair · Dropped · Garage"
            places == drips
            number == [drips, drips]
            others == ["CAROL: " + drips, "SAM: " + drips, "LEO: ", "GUS: "]
            sam == drips
            numbers == [drips, drips, "", ""]
            smith[0].startsWith("Otter at the Smiths, Repair · To do · ") == true
            smith[1] == ""
            outside == [",false", ",false", ",false"]
            cut[0] == "Otter ladder is loose, Repair · Waiting · Garage ..."
            cut.slice(1) == ["", ""]
        }
    }
)

feature("the palette and the + menu of each has what is theirs, and a report from the menu answers the page that stays", {
    when() {
        const shells = ["BOB", "SAM", "LEO", "GUS"].map(name => shell(name))
        const sent = (name, more = {}) =>
            visit(name, go =>
                go.post("HomeAndAuto/Repairs/ReportProblem/report", {
                    ...{facilityId: at.garage, summary: "The bell <i>", operationKey: "hfr-1", fromMenu: "Y", ...more}
                })
            )
        const refused = sent("SAM")
        const made = sent("SAM", {summary: 'The bell & "gong" ring'})
        const again = sent("SAM", {summary: 'The bell & "gong" ring'})
        const form = visit("SAM", go => go.page("HomeAndAuto/Repairs/ReportProblem", {fromMenu: "Y"}))
        const no = sent("LEO", {summary: "Not mine", operationKey: "hfr-2"})
        // who has the app and may report nothing
        system(() => {
            const held = {userId: id("SAM"), organizationPartyId: id("JONES"), userPermissionId: "MAINTENANCE_REQUEST"}
            for (const row of rows("mantle.party.OrganizationPermission", held))
                row.set("thruDate", new Date(Date.now() - 1000)).update()
        })
        return {
            shells,
            noRight: shell("SAM"),
            refused: refused.error || refused.errors || "",
            made,
            again,
            form,
            no: JSON.stringify(no),
            count: rows(REQUEST, {organizationPartyId: id("JONES")}).filter(row => /bell|Not mine/.test(row.requestName)).length
        }
    },
    then({shells, noRight, refused, made, again, form, no, count}) {
        const drips = 'It drips, Repair · To do · Otter "one" & pump · Garage'
        shells == [drips + ",true", drips + ",true", ",false", ",false"]
        noRight == drips + ",false"
        String(refused).includes("Please write it without the signs < and >") == true
        made.messageInfos[0].message == "It is reported"
        made.messageInfos[0].link.includes("RepairDetail/About?") == true
        made.messageInfos[0].link.includes("requestId=" + made.requestId) == true
        made.shownOn == ["/apps/HomeAndAuto", "/apps/Today/Home"]
        again.requestId == made.requestId
        again.messageInfos[0].message == "You reported this already."
        form.includes("fromMenu") == true
        no.includes("messageInfos") == false
        count == 1
    }
})

feature("among hundreds of repairs the one that is looked for is there at once", {
    when() {
        system(() => {
            const statusIds = ["ReqSubmitted", "ReqCompleted", "ReqCancelled"]
            for (let n = 0; n < 500; n++)
                ec.entity
                    .makeValue(REQUEST)
                    .setAll({
                        ...{requestId: id("MANY" + n), requestTypeEnumId: "RqtMaintenance", organizationPartyId: id("JONES")},
                        ...{requestName: "Board " + n, statusId: statusIds[n % 3], filedByPartyId: id("BOB")},
                        ...{facilityId: at.garage, requestDate: new Date(Date.now() - n * 60000)}
                    })
                    .create()
        })
        return inAuto("BOB", () => {
            finds("otter")
            const from = Date.now()
            const list = ["board 499", "otter ladder", "garage"].map(text => said(finds(text, 5).rows))
            return {list, each: (Date.now() - from) / 3}
        })
    },
    then({list, each}) {
        list[0] == "Board 499, Repair · Done · Garage"
        list[1] == "Otter ladder is loose, Repair · Waiting · Garage"
        list[2].split(" | ").length == 5
        // 40 ms with 2,000
        each < 1000
    }
})
