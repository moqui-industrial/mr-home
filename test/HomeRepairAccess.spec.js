// Who reads a repair, its photo, its files and what was said about it, and who does something about it, from every side (plan/design-home-auto.md §11): the pages and their requests are asked with the ids of
// records of the others too. Bob organizes the Jones household, Carol is a member of it and organizes the Smiths', Sam is a child with Home & Auto, Dan a member who may not see repairs, Eve one who left, Leo a
// child with Chores alone, Gus a guest, Pat and Bob work for a business, and Ada runs the server. Run: ./moq test mr-home --spec HomeRepairAccess
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HRJ", call, login, signedInAgo})
const {id, make, rows, system, person, joins, as, doing, memberId} = kit
const {visit} = ec.resource
    .script("component://mr-home/test/HomeWalkLib.js")
    .walk({...kit, login, logout, call, home: id("JONES")})
const {people, inAuto, store, code, photo} = ec.resource
    .script("component://mr-home/test/HomeBelongingFixture.js")
    .belongings(kit)
const R = "ironstone.home.RepairServices."
const DETAIL = "HomeAndAuto/Repairs/RepairDetail"
const PERMIT = "mantle.party.OrganizationPermission"
const [REQUEST, WORK] = ["mantle.request.Request", "mantle.work.effort.WorkEffort"]
const EVERYBODY = ["BOB", "CAROL", "SAM", "DAN", "EVE", "LEO", "GUS", "PAT", "ADA"]
const at = {}
// Leo and Gus ask from the app that they have; who has none of HOME is stopped before the service
const ASKS_FROM = {LEO: "Chores", GUS: "Chores"}
function asks(name, service, parameters, home) {
    try {
        return inAuto(
            name,
            () =>
                ec.service
                    .sync()
                    .name(R + service)
                    .parameters(parameters)
                    .call() || {},
            home,
            ASKS_FROM[name]
        )
    } catch (error) {
        return {error: String(error.message).includes("is not authorized for") ? "NOT_AUTHORIZED:" : String(error)}
    }
}
const report = (name, parameters, home) => asks(name, "report#Problem", parameters, home).requestId
const pages = () => ec.resource.script("component://mr-home/service/ironstone/home/RepairPages.js")
const pageOf = (name, ids, home) => inAuto(name, () => pages().repairOf(ids), home)
const press = (name, service, ids, more) =>
    asks(name, service, {...ids, expectedRevision: pageOf(name, ids).repair?.revision || "w1", ...more})
const permit = (name, ...permissions) =>
    system(() =>
        permissions.forEach(userPermissionId =>
            make(PERMIT, {userId: id(name), partyId: id(name), organizationPartyId: id("JONES"), userPermissionId, fromDate: 0})
        )
    )
const forbid = (name, ...permissions) =>
    system(() => {
        const query = ec.entity.find(PERMIT).condition({userId: id(name), organizationPartyId: id("JONES")})
        for (const row of Array.from(query.condition("userPermissionId", "in", permissions).list())) row.delete()
    })
const REPAIRS = ["VIEW", "PLAN", "EXECUTE", "SUPERVISE", "REQUEST", "REQUEST_VIEW_OWN", "ASSIGNED_VIEW"].map(
    name => "MAINTENANCE_" + name
)
// what a person gets to see of a repair: its page, its photo, its files and what was said
function sees(name, ids, record, photoId) {
    return visit(name, go => {
        const page = go.page(DETAIL, ids)
        const [type] = go.headers("HomeAndAuto/Repairs/photo", {...ids, v: photoId}, "Content-Type")
        const files = go.json("HomeAndAuto/RecordFiles/filesData", record)
        const said = go.json("HomeAndAuto/Chatter/timeline", {...record, kinds: "all"})
        return [
            page.includes("SAM Jones reported it") ? "page" : "",
            type === "image/png" ? "photo" : "",
            (files.fileList || []).length ? "files" : "",
            (said.entryList || []).length ? "said" : ""
        ]
            .filter(Boolean)
            .join()
    })
}

spec({
    stepwise: true,
    setupSpec() {
        Object.assign(at, people(), {secret: "The safe does not lock"})
        system(() => {
            for (const name of ["DAN", "EVE"]) {
                person(name, true)
                joins(name, "JONES", "Member", "MEMBER")
            }
        })
        forbid("DAN", ...REPAIRS)
        at.safe = store("BOB", "store#Belonging", {assetName: "Safe", facilityId: at.attic}).assetId
        at.request = report("SAM", {assetId: at.safe, summary: at.secret, photoFile: photo("safe.png"), operationKey: "hrj-1"})
        at.eves = report("EVE", {facilityId: at.attic, summary: "Eve saw a mouse"})
        as("BOB", "ironstone.home.PeopleServices.end#Person", {
            householdPartyId: id("JONES"),
            householdMemberId: memberId("EVE", "JONES"),
            endReason: "She moved"
        })
        system(() => {
            at.photo = rows("mantle.record.RecordContent", {recordEntityName: REQUEST, recordId: at.request})[0].recordContentId
            // what broke at work, and something else that the household asked for
            make(REQUEST, {
                requestId: id("OFWORK"),
                requestTypeEnumId: "RqtMaintenance",
                organizationPartyId: id("CONSULTING"),
                requestName: "The copier",
                statusId: "ReqSubmitted",
                filedByPartyId: id("BOB")
            })
            make(REQUEST, {
                requestId: id("OTHER"),
                requestTypeEnumId: "RqtSupport",
                organizationPartyId: id("JONES"),
                requestName: "A question",
                statusId: "ReqSubmitted",
                filedByPartyId: id("BOB")
            })
            make(WORK, {
                workEffortId: id("TASK"),
                workEffortTypeEnumId: "WetTask",
                purposeEnumId: "WepTask",
                statusId: "WeInPlanning",
                workEffortName: "A task",
                ownerPartyId: id("JONES")
            })
        })
        const smiths = rows("mantle.facility.Facility", {ownerPartyId: id("SMITH")})
        at.smithHome = smiths[0]?.facilityId || null
        if (!at.smithHome) {
            as("CAROL", "ironstone.home.AccessServices.store#MemberApp", {
                householdPartyId: id("SMITH"),
                householdMemberId: memberId("CAROL", "SMITH"),
                appKey: "HomeAndAuto",
                on: true
            })
            at.smithHome = rows("mantle.facility.Facility", {ownerPartyId: id("SMITH")})[0].facilityId
        }
        at.smiths = report("CAROL", {facilityId: at.smithHome, summary: "The Smiths' gate"}, "SMITH")
    }
})

feature(
    "a report is read by who sees repairs and by who made it, with its photo, its files and what is said, and by nobody else, before and after it is taken",
    {
        when() {
            const ids = {requestId: at.request}
            const record = {recordEntity: REQUEST, recordId: at.request}
            const note = visit(
                "CAROL",
                go => go.post("HomeAndAuto/Chatter/logNote", {...record, body: "<p>I look at it</p>"}).error || ""
            )
            const all = (theIds, theRecord) =>
                Object.fromEntries(EVERYBODY.map(name => [name, sees(name, theIds, theRecord, at.photo)]))
            const before = all(ids, record)
            const taken = press("CAROL", "take#Repair", ids, {})
            at.work = taken.workEffortId
            const after = all(ids, record)
            const byWork = Object.fromEntries(
                EVERYBODY.map(name => [
                    name,
                    sees(name, {workEffortId: at.work}, {recordEntity: WORK, recordId: at.work}, at.photo)
                ])
            )
            // the photo of another report, asked for with their own
            const requestId = report("BOB", {
                facilityId: at.attic,
                summary: "A surprise",
                photoFile: photo("surprise.png"),
                operationKey: "hrj-9"
            })
            const v = rows("mantle.record.RecordContent", {recordEntityName: REQUEST, recordId: requestId})[0].recordContentId
            const others = ["SAM", "BOB"].map(name =>
                visit(name, go =>
                    [ids, {requestId}]
                        .map(theIds =>
                            String(go.headers("HomeAndAuto/Repairs/photo", {...theIds, v}, "Content-Type")[0]).startsWith(
                                "image/"
                            )
                        )
                        .join()
                )
            )
            // in a request of work, which is in no household
            const nowhere = doing("BOB", () =>
                String(ec.resource.script("component://mr-mantle/service/mantle/work/HouseholdRepairs.js").sees(ids))
            )
            return {note, before, after, byWork, others, nowhere}
        },
        then({note, before, after, byWork, others, nowhere}) {
            note == ""
            const whole = "page,photo,files,said"
            Object.entries(before)
                .map(([name, what]) => name + ":" + what)
                .join(" ") == `BOB:${whole} CAROL:${whole} SAM:${whole} DAN: EVE: LEO: GUS: PAT: ADA:`
            after == before
            // the files and the messages are those of the report
            Object.entries(byWork)
                .filter(([, what]) => what)
                .map(([name, what]) => name + ":" + what)
                .join(" ") == "BOB:page,photo CAROL:page,photo SAM:page,photo"
            others == ["false,false", "false,true"]
            nowhere == "false"
        }
    }
)

feature(
    "who is in the household reads at work what broke there, and nothing of the household, by its page, its panels or its lists",
    {
        when() {
            system(() => {
                for (const userGroupId of ["BOSS_USERS", "BOSS_MAINTENANCE", "BOSS_MAINTENANCE_ADMIN"])
                    make("moqui.security.UserGroupMember", {userGroupId, userId: id("BOB"), fromDate: 0})
                make("mantle.party.PartyRelationship", {
                    relationshipTypeEnumId: "PrtEmployee",
                    fromPartyId: id("BOB"),
                    fromRoleTypeId: "Employee",
                    toPartyId: id("CONSULTING"),
                    toRoleTypeId: "OrgInternal",
                    fromDate: 0
                })
            })
            return visit(
                "BOB",
                go => {
                    const of = requestId =>
                        ["Chatter/timeline", "Chatter/chatterData", "RecordFiles/filesData"].map(path =>
                            code(go.json("Maintenance/" + path, {recordEntity: REQUEST, recordId: requestId}).error)
                        )
                    const pages = ["Requests/Find", "WorkOrders/Find", "Home"]
                        .map(path => go.page("Maintenance/" + path, {organizationPartyId: id("CONSULTING")}))
                        .concat(go.page("Maintenance/Requests/Find", {organizationPartyId: id("JONES")}))
                    return {work: of(id("OFWORK")), home: of(at.request), pages: pages.join()}
                },
                null
            )
        },
        then({work, home, pages}) {
            work == Array(3).fill("")
            home == Array(3).fill("RECORD_PANEL_UNAVAILABLE")
            pages.includes("The copier") == true
            pages.includes(at.secret) == false
        }
    }
)

feature("nobody does anything about a repair that is not theirs to do, and an id of elsewhere is no repair", {
    when() {
        const ids = {requestId: at.request}
        const acts = {
            "take#Repair": {},
            "start#Repair": {},
            "wait#ForSomething": {holdReasonEnumId: "MhrParts"},
            "continue#Repair": {},
            "finish#Repair": {outcomeEnumId: "MoutRepaired"},
            "drop#Repair": {reasonEnumId: "McrNotNeeded"},
            "remove#Contractor": {contractorPartyId: id("BOB")}
        }
        const revision = pageOf("CAROL", ids).repair.revision
        const refusals = name =>
            Array.from(
                new Set(
                    Object.entries(acts).map(([service, more]) =>
                        code(asks(name, service, {...ids, expectedRevision: revision, ...more}).error)
                    )
                )
            ).join()
        const nobody = Object.fromEntries(["SAM", "DAN", "EVE", "LEO", "GUS", "PAT", "ADA"].map(name => [name, refusals(name)]))
        const made = ["DAN", "EVE", "LEO", "GUS", "PAT", "ADA"].map(name =>
            [
                asks(name, "report#Problem", {facilityId: at.attic, summary: "x"}),
                asks(name, "record#ServiceDone", {facilityId: at.attic, what: "x"})
            ]
                .map(out => (out.error ? "no" : "yes"))
                .join()
        )
        const strange = [
            {requestId: id("OFWORK")},
            {requestId: id("OTHER")},
            {requestId: at.smiths},
            {requestId: "HRJ_NONE"},
            {workEffortId: id("TASK")},
            {}
        ].map(theIds =>
            [pageOf("BOB", theIds).repair, code(asks("BOB", "take#Repair", {...theIds, expectedRevision: "r0"}).error)].join()
        )
        // Carol is in both, and each household has its own
        const carol = [
            pageOf("CAROL", {requestId: at.smiths}).repair,
            pageOf("CAROL", {requestId: at.smiths}, "SMITH").repair.name,
            pageOf("CAROL", ids, "SMITH").repair
        ].map(String)
        const targets = [{facilityId: at.smithHome}, {assetId: at.safe}].map((target, index) =>
            code(asks("CAROL", "report#Problem", {...target, summary: "x"}, index ? "SMITH" : "JONES").error)
        )
        const panels = visit("BOB", go =>
            [
                [REQUEST, id("OFWORK")],
                [REQUEST, id("OTHER")],
                [REQUEST, at.smiths],
                [WORK, id("TASK")],
                [WORK, "HRJ_NONE"]
            ].flatMap(([recordEntity, recordId]) =>
                ["Chatter/timeline", "Chatter/chatterData", "RecordFiles/filesData"].map(path =>
                    code(go.json("HomeAndAuto/" + path, {recordEntity, recordId}).error)
                )
            )
        )
        const beyond = visit("BOB", go =>
            [
                ["Chatter/searchRecords", "json"],
                ["Chatter/scheduleActivity", "post"],
                ["Chatter/sendMessage", "post"]
            ].map(([path, how]) =>
                code(go[how]("HomeAndAuto/" + path, {recordEntity: REQUEST, recordId: at.request, term: "a", body: "x"}).error)
            )
        )
        return {
            nobody,
            made,
            strange,
            carol,
            targets,
            panels,
            beyond,
            unchanged: pageOf("CAROL", ids).repair.revision === revision
        }
    },
    then({nobody, made, strange, carol, targets, panels, beyond, unchanged}) {
        nobody.SAM == "PERMISSION_DENIED"
        Object.keys(nobody).filter(name => !/^(RECORD_UNAVAILABLE|PERMISSION_DENIED|NOT_AUTHORIZED)$/.test(nobody[name])) == []
        made == Array(6).fill("no,no")
        strange == Array(6).fill(",RECORD_UNAVAILABLE")
        carol == ["undefined", "The Smiths' gate", "undefined"]
        targets == ["RECORD_UNAVAILABLE", "RECORD_UNAVAILABLE"]
        panels == Array(15).fill("RECORD_PANEL_UNAVAILABLE")
        beyond == Array(3).fill("RECORD_PANEL_UNAVAILABLE")
        unchanged === true
    }
})

feature(
    "a child who may do what is given to them sees that and nothing that waits, and reads on without a button once the right is gone",
    {
        when() {
            const listOf = name =>
                inAuto(name, () => pages().find({}))
                    .repairList.map(row => row.repairName)
                    .sort()
                    .join()
            const ids = {requestId: report("BOB", {assetId: at.safe, summary: "The light of the safe"})}
            const before = {list: listOf("SAM"), dan: listOf("DAN"), page: pageOf("SAM", ids).repair}
            permit("SAM", "MAINTENANCE_EXECUTE", "MAINTENANCE_ASSIGNED_VIEW")
            const free = {
                page: pageOf("SAM", ids).repair,
                take: code(asks("SAM", "take#Repair", {...ids, expectedRevision: "r0"}).error)
            }
            const {workEffortId} = press("CAROL", "take#Repair", ids, {who: "person", partyId: id("SAM")})
            const given = pageOf("SAM", {workEffortId})
            // who has it adds files, and takes none off that somebody else added
            const changes = ["SAM", "CAROL"].map(
                name =>
                    inAuto(name, () =>
                        ec.service
                            .sync()
                            .name("mantle.work.ProcessServices.get#EvidencePolicy")
                            .parameters({workEffortId})
                            .disableAuthz()
                            .call()
                    ).canChangeOthers
            )
            const started = press("SAM", "start#Repair", {workEffortId}).error
            const waits = press("SAM", "wait#ForSomething", {workEffortId}, {holdReasonEnumId: "MhrOther"}).error
            const goes = press("SAM", "continue#Repair", {workEffortId}).error
            // what is added with the type that the form begins with: a picture is a photo, and a bill is not
            const file = visit("SAM", go => {
                const record = {recordEntity: REQUEST, recordId: ids.requestId}
                const errors = [photo("light.png"), uploadedFile("bill.txt", "12.50", "text/plain")].map(
                    contentFile =>
                        go.post("HomeAndAuto/RecordFiles/upload", {...record, contentFile, contentTypeEnumId: "RqCntInternal"})
                            .error || ""
                )
                const {fileList, typeOptions} = go.json("HomeAndAuto/RecordFiles/filesData", record)
                return {
                    errors,
                    labels: fileList.map(row => row.fileName.split(".").pop() + " " + row.typeLabel).sort(),
                    offered: typeOptions.filter(row => row.label === "Photo").length
                }
            })
            forbid("SAM", "MAINTENANCE_EXECUTE", "MAINTENANCE_ASSIGNED_VIEW")
            const lost = pageOf("SAM", {workEffortId})
            const tries = code(
                asks("SAM", "finish#Repair", {
                    workEffortId,
                    expectedRevision: lost.repair.revision,
                    outcomeEnumId: "MoutRepaired"
                }).error
            )
            const finished = press("CAROL", "finish#Repair", ids, {outcomeEnumId: "MoutNoFault"}).error
            return {before, free, given, changes, started, waits, goes, file, lost, tries, finished, list: listOf("SAM")}
        },
        then({before, free, given, changes, started, waits, goes, file, lost, tries, finished, list}) {
            before.list == at.secret
            before.dan == ""
            before.page == undefined
            free.page == undefined
            free.take == "RECORD_UNAVAILABLE"
            given.primary == "start"
            changes == [false, true]
            Object.values({give: given.can.give, drop: given.can.drop, wait: given.can.wait}) == [false, false, false]
            started == undefined
            waits == undefined
            goes == undefined
            file == {errors: ["", ""], labels: ["png Photo", "txt Internal"], offered: 1}
            lost.repair.name == "The light of the safe"
            lost.primary === null
            tries == "PERMISSION_DENIED"
            finished == undefined
            list == at.secret
        }
    }
)

feature(
    "who follows is told by the name of the thing, and who may not open it is told no name; a price is nowhere in what is said",
    {
        when() {
            const record = {recordEntity: "mantle.product.asset.Asset", recordId: at.safe}
            const follow = (name, more) =>
                visit(name, go => go.post("HomeAndAuto/Chatter/follow", {...record, ...more}).error || "")
            const follows = ["SAM", "DAN"].map(name => follow(name))
            inAuto("SAM", () => pages().follow({requestId: at.request}))
            const {revision} = store("BOB", "get#Belonging", {assetId: at.safe}).belonging
            store("BOB", "store#Belonging", {
                assetId: at.safe,
                acquireCost: "4321",
                acquireCostUomId: "USD",
                expectedRevision: revision
            })
            const note = visit(
                "BOB",
                go =>
                    go.post("HomeAndAuto/Chatter/logNote", {
                        ...record,
                        body: "<p>It is &lt;b&gt;heavy&lt;/b&gt; &amp; &quot;old&quot;</p>"
                    }).error || ""
            )
            assert(ec.factory.waitWorkerPoolEmpty(50), "The notices were not sent")
            const told = userId =>
                rows("moqui.security.user.NotificationMessageByUser", {userId}).map(row => [row.topic, row.titleText].join(": "))
            // in no order, and with what they were told before
            const ofThing = ["SAM", "DAN"].map(name => told(id(name)).filter(title => title.includes("heavy")))
            const done = press(
                "CAROL",
                "finish#Repair",
                {requestId: at.request},
                {outcomeEnumId: "MoutRepaired", note: "New bolt"}
            ).error
            assert(ec.factory.waitWorkerPoolEmpty(50), "The notices were not sent")
            const ofRepair = told(id("SAM"))
            const opens = Object.fromEntries(
                ["SAM", "CAROL", "DAN"].map(name => [
                    name,
                    visit(
                        name,
                        go =>
                            go.headers(
                                "/apps/Today/openRecord?recordEntityName=" + REQUEST + "&id=" + at.request,
                                {},
                                "Location"
                            )[0]
                    )
                ])
            )
            const said = visit("SAM", go => JSON.stringify(go.json("HomeAndAuto/Chatter/timeline", {...record, kinds: "all"})))
            const head = visit("SAM", go => go.json("HomeAndAuto/Chatter/chatterData", record))
            return {follows, note, ofThing, done, ofRepair, opens, said, head}
        },
        then({follows, note, ofThing, done, ofRepair, opens, said, head}) {
            follows == ["", ""]
            note == ""
            ofThing.every(list => list.join("|") === 'RecordFollow: HRJ_BOB on Safe: It is <b>heavy</b> & "old"') == true
            done == undefined
            ofRepair.filter(title => title.includes("New bolt")) ==
                ["RecordFollow: HRJ_CAROL on The safe does not lock: Done: it is fixed New bolt"]
            // and none that says it by an id
            ofRepair.filter(title => title.startsWith("MantleRequest") || title.includes(at.request)) == []
            opens.SAM.startsWith("/qapps/HomeAndAuto/Repairs/RepairDetail?") && opens.SAM.includes("requestId=" + at.request)
            opens.CAROL == opens.SAM
            opens.DAN == "/qapps/Today/HouseholdChoice?why=record"
            said.includes("It is &lt;b&gt;heavy") && !said.includes("4321")
            head.record.typeLabel == "Thing"
            // in the words of a home, with no filter for what nobody writes here
            head.filterList.map(row => row.value + ": " + row.label).join() == "all: All,notes: Messages,files: Files"
            head.words.chatterTitle == "Messages"
            said.includes('"kindLabel":"Message"') == true
        }
    }
)

feature("who loses Home & Auto reads their own report nowhere, by the panels of Commons neither", {
    when() {
        const record = {recordEntity: REQUEST, recordId: at.request}
        const reads = () =>
            visit("SAM", go => [
                go.json("HomeCommons/Chatter/chatterData", record).visible === true,
                /bolt/.test(JSON.stringify(go.json("HomeCommons/Chatter/timeline", {...record, kinds: "all"}))),
                (go.json("HomeCommons/RecordFiles/filesData", record).fileList || []).length > 0
            ])
        const turn = on =>
            kit.as("BOB", "ironstone.home.AccessServices.store#MemberApp", {
                householdPartyId: id("JONES"),
                householdMemberId: kit.memberId("SAM", "JONES"),
                appKey: "HomeAndAuto",
                on
            })
        const before = reads()
        turn(false)
        const without = reads()
        turn(true)
        return {before, without}
    },
    then({before, without}) {
        before.slice(0, 2) == [true, true]
        without == [false, false, false]
    }
})
