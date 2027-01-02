// What becomes of the repairs of somebody who leaves the household or stays in it as a guest (plan/design-home-auto.md §11; Mantle's party/HouseholdLeaving.js, work/HouseholdRepairs.js leftBehind,
// service/ironstone/home/Repairs.js findUnassigned): nobody has them, a page that was open says so, what they reported stays to read, and "Needs someone" has them for who may give them.
// Bob organizes the Jones household, Carol is a member of it and organizes the Smiths', Dan, Eve, Fay, Ida and Max live there too, Sam is a child, Gus a guest. Run: ./moq test mr-home --spec HomeRepairLeaving
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HLV", call, login, signedInAgo})
const {id, make, rows, system, person, joins, memberId} = kit
const {visit} = ec.resource
    .script("component://mr-home/test/HomeWalkLib.js")
    .walk({...kit, login, logout, call, home: id("JONES")})
const {people, inAuto, code} = ec.resource.script("component://mr-home/test/HomeBelongingFixture.js").belongings(kit)
const R = "ironstone.home.RepairServices."
const FOLLOWER = "mantle.record.RecordFollower"
const PARTY = "mantle.work.effort.WorkEffortParty"
const at = {}
const asks = (name, service, parameters, home) =>
    inAuto(
        name,
        () =>
            ec.service
                .sync()
                .name(R + service)
                .parameters(parameters)
                .call() || {},
        home
    )
function done(name, service, parameters, home) {
    const out = asks(name, service, parameters, home)
    if (out.error) throw new Error(service + ": " + out.error)
    return out
}
// reported by somebody and given by Bob
function given(summary, to, more = {}) {
    const {requestId, revision} = done(more.by || "BOB", "report#Problem", {facilityId: at.garage, summary})
    return done("BOB", "take#Repair", {requestId, expectedRevision: revision, who: "person", partyId: id(to)})
}
const pageOf = (name, ids) =>
    inAuto(name, () => ec.resource.script("component://mr-home/service/ironstone/home/RepairPages.js").repairOf(ids))
const left = (name, home) => {
    const {error, repairList} = asks(name, "find#UnassignedRepairs", {}, home)
    return error
        ? code(error)
        : Array.from(repairList, row => row.name + " of " + row.formerName)
              .sort()
              .join(" | ")
}
const ends = name =>
    kit.as("BOB", "ironstone.home.PeopleServices.end#Person", {
        ...{householdPartyId: id("JONES"), householdMemberId: memberId(name, "JONES"), endReason: "They moved"}
    })
// by themself, as the button of a page does
const follows = (name, ...records) =>
    system(() => {
        for (const [recordEntityName, recordId] of records)
            make(FOLLOWER, {recordEntityName, recordId, userId: id(name), notifyChanges: "Y", fromDate: ec.user.nowTimestamp})
    })
const followed = name =>
    rows(FOLLOWER, {userId: id(name)})
        .map(row => row.recordId)
        .sort()
        .join()
const isOn = ({workEffortId}, name) =>
    rows(PARTY, {workEffortId, partyId: id(name), roleTypeId: "Assignee"}).some(
        row => !row.thruDate || Number(row.thruDate) > Date.now()
    )

spec({
    stepwise: true,
    setupSpec() {
        Object.assign(at, people())
        system(() => {
            for (const name of ["DAN", "EVE", "FAY", "IDA", "MAX"]) {
                person(name, true)
                joins(name, "JONES", "Member", "MEMBER")
            }
            make("mantle.party.Party", {partyId: id("PLUMBER"), partyTypeEnumId: "PtyPerson", ownerPartyId: id("JONES")})
            make("mantle.party.Person", {partyId: id("PLUMBER"), firstName: "Ann", lastName: "Plumber"})
        })
        kit.as("BOB", "mantle.party.HouseholdServices.make#SharedThings", {organizationPartyId: id("JONES")})
        at.sink = given('The sink is "slow" & loud', "EVE")
        at.stair = given("The stair creaks", "EVE", {by: "EVE"})
        at.pipe = given("The pipe sweats", "EVE")
        done("BOB", "take#Repair", {
            ...{workEffortId: at.pipe.workEffortId, expectedRevision: at.pipe.revision},
            ...{who: "contractor", contractorPartyId: id("PLUMBER")}
        })
        at.latch = given("The latch is bent", "FAY")
        at.bell = given("The bell is mute", "CAROL")
        // one that Dan was given and that Bob has since
        const {workEffortId, revision} = given("The tap spits", "DAN")
        at.tap = done("BOB", "take#Repair", {workEffortId, expectedRevision: revision})
        // what Eve said of another, which nobody took
        at.attic = done("EVE", "report#Problem", {facilityId: at.attic, summary: "A mouse in the attic"})
    }
})

feature(
    "who leaves is told nothing more of what they follow there, of any kind, and who stays as a guest of what they may open",
    {
        when() {
            const [REQUEST, WORK, PLACE] = ["mantle.request.Request", "mantle.work.effort.WorkEffort", "mantle.facility.Facility"]
            const task = name =>
                system(() => {
                    const {workEffortId} = call("mantle.work.TaskServices.create#Task", {
                        ...{workEffortName: "Task of " + name, ownerPartyId: id("JONES")}
                    })
                    make(PARTY, {workEffortId, partyId: id(name), roleTypeId: "Assignee", fromDate: ec.user.nowTimestamp})
                    return workEffortId
                })
            const [hers, his] = [task("MAX"), task("IDA")]
            const report = [REQUEST, at.attic.requestId]
            const own = id("OWN")
            system(() => make("mantle.party.Party", {partyId: own, partyTypeEnumId: "PtyPerson"}))
            const all = [report, [WORK, hers], [WORK, his], [PLACE, at.garage], ["mantle.party.Party", own]]
            for (const name of ["IDA", "MAX", "CAROL"]) follows(name, ...all)
            // what Max drives, who stays as a guest
            const thing = (name, service, parameters) =>
                inAuto(name, () => call("mantle.product.BelongingServices." + service, parameters))
            const {assetId, revision: read} = thing("BOB", "store#Belonging", {
                ...{assetName: "Van of Max", classEnumId: "AsClsTruck", operatorPartyId: id("MAX")}
            })
            const driver = () => thing("BOB", "get#Belonging", {assetId}).belonging.operatorName
            const drove = driver()
            const errors = [
                ends("IDA").error || "",
                kit.as("BOB", "mantle.party.HouseholdServices.change#MemberKind", {
                    ...{organizationPartyId: id("JONES"), householdMemberId: memberId("MAX", "JONES")},
                    ...{memberKindEnumId: "HmkGuest", householdBundleId: "HOME_GUEST"}
                }).error || ""
            ]
            const after = ["IDA", "MAX", "CAROL"].map(followed)
            const drives = [!!drove, driver(), thing("BOB", "get#Belonging", {assetId}).belonging.revision === read]
            // one that stayed for whatever reason: the notice leaves them out, as it does who has the app no more
            follows("IDA", report)
            follows("MAX", report)
            const note = visit(
                "BOB",
                go =>
                    go.post("HomeAndAuto/Chatter/logNote", {
                        recordEntity: REQUEST,
                        recordId: report[1],
                        body: "<p>Two of them</p>"
                    }).error || ""
            )
            assert(ec.factory.waitWorkerPoolEmpty(50), "The notices were not sent")
            const told = name =>
                rows("moqui.security.user.NotificationMessageByUser", {userId: id(name)})
                    .filter(row => row.topic.startsWith("RecordFollow"))
                    .map(row => row.topic + ": " + row.titleText)
            return {
                errors,
                drives,
                after,
                kept: {
                    own,
                    hers,
                    everything: all
                        .map(row => row[1])
                        .sort()
                        .join()
                },
                note,
                told: ["IDA", "MAX", "CAROL"].map(told)
            }
        },
        then({errors, drives, after, kept, note, told}) {
            drives == [true, null, false]
            errors == ["", ""]
            after[0] == kept.own
            after[1].split(",") == [kept.hers, kept.own].sort()
            after[2] == kept.everything
            note == ""
            told.slice(0, 2) == [[], []]
            told[2] == ["RecordFollow: HLV_BOB on A mouse in the attic: Two of them"]
        }
    }
)

feature("who leaves has no repair any more, a page that was open says so, and what they reported is read as before", {
    when() {
        const before = [left("BOB"), left("CAROL")]
        const old = pageOf("CAROL", {workEffortId: at.sink.workEffortId}).repair.revision
        const errors = [ends("EVE"), ends("DAN")].map(({error}) => error || "")
        const late = asks("CAROL", "take#Repair", {workEffortId: at.sink.workEffortId, expectedRevision: old})
        return {
            before,
            errors,
            has: [at.sink, at.stair, at.pipe].map(each => isOn(each, "EVE")),
            late,
            reports: ["CAROL", "SAM", "GUS"].map(name => pageOf(name === "GUS" ? "SAM" : name, {requestId: at.attic.requestId})),
            eve: visit(
                "EVE",
                go =>
                    go.page("HomeAndAuto/Repairs/RepairDetail", {requestId: at.attic.requestId}) +
                    go.page("HomeAndAuto/Repairs/Find")
            ),
            history: pageOf("BOB", {workEffortId: at.stair.workEffortId}).historyList
        }
    },
    then({before, errors, has, late, reports, eve, history}) {
        before == ["", "PERMISSION_DENIED"]
        errors == ["", ""]
        has == [false, false, false]
        late.isChanged == false
        late.mayAgain == true
        late.message == "Somebody changed this in the meantime. Nothing was changed."
        reports[0].reportedText.startsWith("EVE Jones reported it") == true
        reports[1].repair == undefined
        eve.includes("mouse") == false
        eve.includes("sink") == false
        Array.from(history, row => row.whatText).includes("EVE Jones no longer has it") == true
    }
})

feature("who becomes a guest keeps no repair, and Needs someone has what nobody has for who manages the people and may give it", {
    when() {
        const changed = kit.as("BOB", "mantle.party.HouseholdServices.change#MemberKind", {
            ...{organizationPartyId: id("JONES"), householdMemberId: memberId("FAY", "JONES")},
            ...{memberKindEnumId: "HmkGuest", householdBundleId: "HOME_GUEST"}
        })
        const list = () =>
            visit("BOB", go => {
                const page = go.page("Household/People/List")
                return [
                    "The sink is",
                    "The stair creaks",
                    "The latch is bent",
                    "The pipe sweats",
                    "The bell is mute",
                    "The tap spits"
                ]
                    .filter(text => page.includes(text))
                    .concat(page.includes("Give it to someone") ? "give" : [])
                    .join()
            })
        const found = left("BOB")
        const shown = list()
        const carols = visit("CAROL", go => go.page("Household/People/List").includes("The stair"))
        // who organizes and has the app no more is told of none of them
        const appOff = on =>
            kit.as("BOB", "ironstone.home.AccessServices.store#MemberApp", {
                ...{householdPartyId: id("JONES"), householdMemberId: memberId("BOB", "JONES"), appKey: "HomeAndAuto", on}
            }).error || ""
        // who manages the people and sees no repair but their own
        system(() =>
            make("mantle.party.OrganizationPermission", {
                ...{userId: id("SAM"), partyId: id("SAM"), organizationPartyId: id("JONES")},
                ...{userPermissionId: "HOUSEHOLD_MEMBER_MANAGE", fromDate: 0}
            })
        )
        const sams = left("SAM")
        const {revision} = pageOf("BOB", {workEffortId: at.sink.workEffortId}).repair
        done("BOB", "take#Repair", {
            ...{workEffortId: at.sink.workEffortId, expectedRevision: revision, who: "person", partyId: id("CAROL")}
        })
        const after = left("BOB")
        const off = [appOff(false), list(), appOff(true)]
        return {
            changed: changed.error || "",
            latch: isOn(at.latch, "FAY"),
            ...{found, shown, carols, sams, after, off},
            smith: left("CAROL", "SMITH"),
            tasks: kit.as("BOB", "mantle.party.HouseholdServices.find#UnassignedTasks", {organizationPartyId: id("JONES")})
        }
    },
    then({changed, latch, found, shown, carols, sams, after, off, smith, tasks}) {
        changed == ""
        latch == false
        found == 'The latch is bent of FAY Jones | The sink is "slow" & loud of EVE Jones | The stair creaks of EVE Jones'
        // not what a contact still comes for, nor what somebody has
        shown.split(",").sort().join() == "The latch is bent,The sink is,The stair creaks,give"
        carols == false
        sams == ""
        after == "The latch is bent of FAY Jones | The stair creaks of EVE Jones"
        off == ["", "", ""]
        smith == ""
        Array.from(tasks.taskList || []).length == 0
    }
})
