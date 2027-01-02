// A person at home and at work at once (plan/design-home-auto.md §11, §14): Bob organizes Jones Household and works at Bob Jones Consulting, whose Maintenance he looks after. With the business open in
// another tab he saves a thing and finishes a repair in HOME. Both are the household's, and the pages of the business have neither: not Fay's, who works there alone, nor Bob's own at work.
// Each step is a page or an act of a page as that person's browser asks for it. Only the people, and what broke at work, are made here.
// Run: ./moq accept mr-home --spec TwoOrganizationsWalk
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HTZ", call, login, signedInAgo})
const {id, make, change, rows, system, organization, person, joins} = kit
const {walk, listed, hidden} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const [JONES, WORK] = [id("JONES"), id("WORK")]
const {visit, named, furnish} = walk({...kit, login, logout, call, home: JONES})
const [THING, LEAK] = ["Teal kettle", "The teal tap drips"]
const names = page => /teal (kettle|tap)/i.test(page)
// what the search of the business finds by the same word
const TASK = "Teal brochure for a client"
const DETAIL = "HomeAndAuto/Repairs/RepairDetail"
const at = {}
const post = (go, path, values) => {
    const out = go.post(path, values)
    if (out.error) throw new Error(path + ": " + out.error)
    return out
}
// what somebody at work finds and reads there, with the business as the organization of the tab
const atWork = name =>
    visit(
        name,
        go => {
            ec.user.setPreference("ACTIVE_ORGANIZATION", WORK)
            go.inSuite("business")
            const search = text => {
                const {error, groups} = go.json("/shellSearch", {text, limit: 20})
                if (error || !groups) throw new Error("The search for " + text + " of " + name + " failed: " + error)
                return Array.from(groups, ({rows}) => listed(rows, "title")).join()
            }
            const pages = [
                ["Maintenance/Requests/Find", {}],
                ["Maintenance/WorkOrders/Find", {}],
                ["Maintenance/Requests/Find", {organizationPartyId: JONES}],
                ["Maintenance/Home", {}],
                ["Commons/Home", {}],
                ["Commons/Panel/Today", {}],
                ["Commons/Tasks/List", {}],
                ["Commons/Search", {q: "teal"}]
            ].map(([path, values]) => go.page(path, values))
            const ids = {requestId: at.requestId}
            return {
                search: search("teal"),
                number: search(at.requestId),
                pages: pages.join(" "),
                failed: pages.filter(page => page.startsWith("error: ")).join(),
                own: pages[0].includes("The copier jams"),
                // as the shell of the page has it: of the apps of its suite, and of those of none
                offer: Array.from(go.json("/shellData").apps || [])
                    .filter(app => !app.suite || app.suite === "business")
                    .some(app => JSON.stringify(app).includes("Repairs/ReportProblem")),
                home: [go.page(DETAIL, ids), go.page("HomeAndAuto/Belongings/BelongingDetail", {assetId: at.assetId})].join(" ")
            }
        },
        null
    )

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            change("mantle.party.Organization", {partyId: JONES, organizationName: "Jones Household"})
            organization("WORK", false)
            change("mantle.party.Organization", {partyId: WORK, organizationName: "Bob Jones Consulting"})
            for (const name of ["BOB", "FAY"]) {
                person(name, true)
                make("mantle.party.PartyRelationship", {
                    ...{relationshipTypeEnumId: "PrtEmployee", fromPartyId: id(name), fromRoleTypeId: "Employee"},
                    ...{toPartyId: WORK, toRoleTypeId: "OrgInternal", fromDate: 0}
                })
                for (const userGroupId of ["BOSS_USERS", "BOSS_MAINTENANCE", "BOSS_MAINTENANCE_ADMIN"])
                    make("moqui.security.UserGroupMember", {userGroupId, userId: id(name), fromDate: 0})
            }
            named({BOB: "Bob Jones", FAY: "Fay Smith"})
            call("mantle.work.TaskServices.create#Task", {workEffortName: TASK, ownerPartyId: WORK})
            joins("BOB", "JONES", "Member", "ORGANIZER")
            make("mantle.request.Request", {
                ...{requestId: id("COPIER"), requestTypeEnumId: "RqtMaintenance", organizationPartyId: WORK},
                ...{requestName: "The copier jams", statusId: "ReqSubmitted", filedByPartyId: id("FAY")}
            })
        })
        furnish("BOB", JONES)
    }
})

feature("with the business open in another tab, what Bob saves and finishes in HOME is the household's", {
    when() {
        const business = atWork("BOB")
        const open = visit("BOB", go => {
            const active = ec.user.getPreference("ACTIVE_ORGANIZATION")
            const facilityId = rows("mantle.facility.Facility", {ownerPartyId: JONES})[0].facilityId
            post(go, "HomeAndAuto/Belongings/Add/add", {assetName: THING, facilityId, pageOperationKey: "HTZKETTLE"})
            const {requestId} = post(go, "HomeAndAuto/Repairs/ReportProblem/report", {
                ...{facilityId, summary: LEAK, urgency: "now", operationKey: "HTZTAP", fromMenu: "Y"}
            })
            const whole = () => go.page(DETAIL + "/About", {requestId, lastStandalone: "2"})
            const expectedRevision = hidden(whole(), "expectedRevision")
            post(go, DETAIL + "/finish", {requestId, expectedRevision, outcomeEnumId: "MoutRepaired", note: "A new washer"})
            return {active, requestId, page: whole()}
        })
        const [asset] = rows("mantle.product.asset.Asset", {assetName: THING})
        const [{workEffortId}] = rows("mantle.request.RequestWorkEffort", {requestId: open.requestId})
        Object.assign(at, {requestId: open.requestId, assetId: asset.assetId})
        const request = rows("mantle.request.Request", {requestId: open.requestId})[0]
        const work = rows("mantle.work.effort.WorkEffort", {workEffortId})[0]
        return {
            business,
            active: open.active,
            page: open.page,
            owners: [asset.ownerPartyId, request.organizationPartyId, work.organizationPartyId || work.ownerPartyId],
            isDone: ["WeComplete", "WeClosed"].includes(work.statusId),
            ofWork: rows("mantle.product.asset.Asset", {ownerPartyId: WORK}).length,
            booked: rows("mantle.ledger.transaction.AcctgTrans", {organizationPartyId: JONES}).length,
            found: visit("BOB", go => JSON.stringify(go.json("/shellSearch", {text: "teal", limit: 20})))
        }
    },
    then({business, active, page, owners, isDone, ofWork, booked, found}) {
        business.own == true
        active == WORK
        page.includes("Done") == true
        owners == [JONES, JONES, JONES]
        isDone == true
        ofWork == 0
        booked == 0
        found.includes(THING) == true
        found.includes(LEAK) == true
    }
})

feature("nobody finds any of it at the business, neither Fay nor Bob", {
    when() {
        // the search index follows on another thread
        system(() => void ec.factory.waitWorkerPoolEmpty(600))
        return {fay: atWork("FAY"), bob: atWork("BOB")}
    },
    then({fay, bob}) {
        fay.own == true
        bob.own == true
        // each of these pages is there for them, so what it does not say counts
        fay.failed == ""
        bob.failed == ""
        fay.search == TASK
        bob.search == TASK
        fay.number + bob.number == ""
        names(fay.pages) == false
        names(bob.pages) == false
        // their + menu has no report for a home
        fay.offer == false
        bob.offer == false
        // her link to them opens nothing
        names(fay.home) == false
    }
})
