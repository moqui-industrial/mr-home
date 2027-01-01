// What a home does about something broken (plan/design-home-auto.md §8; service/ironstone/home/Repairs.js), from every side: the report with "I already fixed it", who has it, waiting, the three ways it ends,
// dropping it, and care written down afterwards. Each press once, by who may. Bob organizes the Jones household, Carol is a member of it and organizes the Smiths', Sam is a child with Home & Auto, Leo one with
// Chores alone, Gus a guest, Pat works for a business and Ada runs the server. Run: ./moq test mr-home --spec HomeRepairSteps
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HRP", call, login, signedInAgo})
const {id, make, rows, system, as} = kit
const fixture = ec.resource.script("component://mr-home/test/HomeBelongingFixture.js").belongings(kit)
const {people, inAuto, store, code, photo} = fixture
const R = "ironstone.home.RepairServices."
const [WORK, ORDER, REQUEST] = [
    "mantle.work.effort.WorkEffort",
    "mantle.work.maintenance.MaintenanceWorkOrder",
    "mantle.request.Request"
]
const lib = () => ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const today = () => ec.resource.script("component://mr-home/service/ironstone/home/Chores.js").todayIn(id("JONES"))
const at = {}
// The answer of a service, or {error}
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
const refused = (name, service, parameters, home) => code(asks(name, service, parameters, home).error)
const report = (name, parameters = {}) => asks(name, "report#Problem", {assetId: at.oven, summary: "It hums", ...parameters})
const pageOf = (name, ids) =>
    inAuto(name, () => ec.resource.script("component://mr-home/service/ironstone/home/RepairPages.js").repairOf(ids))
// one press as the page of this person sends it
const presses = (name, service, ids, more = {}) => {
    const page = pageOf(name, ids)
    return asks(name, service, {...ids, expectedRevision: page.repair?.revision || "r0", ...more})
}
const order = workEffortId => ({...rows(ORDER, {workEffortId})[0], ...rows(WORK, {workEffortId})[0]})
const listOf = (name, parameters = {}) => Array.from(asks(name, "find#Repairs", parameters).repairList || [], row => row.name)
// the notices of a record, to people of this spec: a record of another kind may have the same id
const toldOf = recordId =>
    rows("moqui.security.user.NotificationMessageByUser", {recordId}).filter(row => row.userId.startsWith(id("")))
const onIt = (workEffortId, roleTypeId) =>
    rows("mantle.work.effort.WorkEffortParty", {workEffortId, roleTypeId})
        .filter(row => !row.thruDate)
        .map(row => row.partyId.slice(4))
        .sort()
        .join()

spec({
    stepwise: true,
    setupSpec() {
        Object.assign(at, people())
        at.oven = store("BOB", "store#Belonging", {assetName: "Oven", facilityId: at.garage}).assetId
        at.lamp = store("BOB", "store#Belonging", {assetName: "Lamp", facilityId: at.attic}).assetId
        system(() => {
            // whom the household shares, and one that is Bob's own
            for (const [name, lastName] of [
                ["PLUMBER", 'Pipe & "Sons" <b>'],
                ["OWN", "Mine"]
            ])
                (make("mantle.party.Party", {
                    partyId: id(name),
                    partyTypeEnumId: "PtyPerson",
                    ownerPartyId: id("JONES"),
                    ...(name === "OWN" ? {privateOwnerUserId: id("BOB")} : {})
                }),
                    make("mantle.party.Person", {partyId: id(name), firstName: "Ann", lastName}))
        })
    }
})

feature("a child reports what is broken, and a member takes it, waits, goes on and ends it, with one press each", {
    when() {
        const made = report("SAM", {
            summary: 'It hums & "sparks"',
            details: "Since a day & a night",
            urgency: "now",
            photoFile: photo("oven.png"),
            operationKey: "hrp-1"
        })
        const again = report("SAM", {
            summary: 'It hums & "sparks"',
            details: "Since a day & a night",
            urgency: "now",
            operationKey: "hrp-1"
        })
        const ids = {requestId: made.requestId}
        const first = {sam: pageOf("SAM", ids), carol: pageOf("CAROL", ids)}
        const revision = first.carol.repair.revision
        const taken = asks("CAROL", "take#Repair", {...ids, expectedRevision: revision})
        const second = asks("CAROL", "take#Repair", {...ids, expectedRevision: revision})
        const late = asks("BOB", "take#Repair", {...ids, expectedRevision: revision})
        const started = presses("CAROL", "start#Repair", ids)
        const waits = presses("CAROL", "wait#ForSomething", ids, {holdReasonEnumId: "MhrParts", note: "A fan <i>"})
        const waiting = {carol: pageOf("CAROL", ids), sam: pageOf("SAM", ids)}
        const goes = presses("CAROL", "continue#Repair", ids)
        const done = presses("CAROL", "finish#Repair", ids, {outcomeEnumId: "MoutNotRepaired", isUsable: "N", note: "No fan"})
        const ended = {
            carol: pageOf("CAROL", ids),
            sam: pageOf("SAM", ids),
            work: pageOf("CAROL", {workEffortId: taken.workEffortId})
        }
        const twice = asks("CAROL", "finish#Repair", {...ids, expectedRevision: done.revision, outcomeEnumId: "MoutRepaired"})
        return {
            made,
            again,
            first,
            taken,
            second,
            late,
            started,
            waits,
            waiting,
            goes,
            done,
            ended,
            twice,
            row: order(taken.workEffortId)
        }
    },
    then({made, again, first, taken, second, late, started, waits, waiting, goes, done, ended, twice, row}) {
        made.error == undefined
        again.requestId == made.requestId && again.isChanged === false
        first.sam.repair.name == 'It hums & "sparks"'
        first.sam.photoList.length == 1
        first.sam.isUrgent === true
        Object.entries(first.sam.can)
            .filter(([, value]) => value === true)
            .map(([name]) => name)
            .sort()
            .join() == "follow,isFree,isOpen"
        first.carol.primary == "take"
        taken.error == undefined
        taken.isChanged === true
        second.isChanged === false && second.message.startsWith("You have this already")
        late.isChanged === false && late.message.startsWith("CAROL Jones has this now")
        started.error == undefined
        waits.error == undefined
        waiting.carol.stateText == "Waiting" && waiting.carol.primary == "goOn"
        waiting.sam.stateText == "Waiting" &&
            waiting.sam.whoText == "CAROL Jones" &&
            waiting.sam.lines.join() == "Waits for a part"
        waiting.sam.primary === null
        goes.error == undefined
        done.error == undefined
        row.statusId == "WeClosed"
        row.outcomeEnumId == "MoutNotRepaired" && row.dispositionEnumId == "MdispRestricted"
        ended.sam.stateText == "Done" && ended.sam.lines.join() == "It is not fixed"
        ended.sam.photoList.length == 1
        ended.work.repair.name == ended.carol.repair.name && ended.work.photoList.length == 1
        ended.carol.historyList.map(each => each.whatText).join() ==
            "CAROL Jones finished it,CAROL Jones went on with it,CAROL Jones put it on hold,CAROL Jones started,CAROL Jones has it,SAM Jones reported it"
        twice.isChanged === false && twice.message.startsWith("This is done already")
    }
})

feature(
    "what somebody fixed at once is reported and done in one press, by who may do repairs, and nobody is asked for anything",
    {
        when() {
            const sam = refused("SAM", "report#Problem", {assetId: at.oven, summary: "Fixed by me", isFixed: "Y"})
            const before = rows(REQUEST, {organizationPartyId: id("JONES")}).length
            const picture = refused("BOB", "report#Problem", {
                assetId: at.oven,
                summary: "With a text",
                photoFile: uploadedFile("note.txt", "text", "text/plain", true)
            })
            const wrong = [
                {summary: " "},
                {summary: "It <b>hums</b>"},
                {details: "a < b"},
                {summary: "x".repeat(256)},
                {urgency: "never"},
                {assetId: null},
                {assetId: null, facilityId: "HRP_NONE"},
                {assetId: id("BOB")}
            ].map(more => code(report("BOB", more).error))
            const after = rows(REQUEST, {organizationPartyId: id("JONES")}).length
            const made = report("BOB", {summary: "The door squeaked", isFixed: "Y"})
            assert(ec.factory.waitWorkerPoolEmpty(50), "The notices were not sent")
            const told = toldOf(made.requestId).length
            return {
                sam,
                picture,
                wrong,
                isSame: before === after,
                row: order(made.workEffortId),
                told,
                broken: pageOf("BOB", {requestId: made.requestId}).lines.join()
            }
        },
        then({sam, picture, wrong, isSame, row, told, broken}) {
            sam == "PERMISSION_DENIED"
            picture == "FILE_KIND_MISMATCH"
            wrong.join() ==
                "SUMMARY_REQUIRED,TEXT_INVALID,TEXT_INVALID,TEXT_TOO_LONG,VALUE_INVALID,TARGET_REQUIRED,RECORD_UNAVAILABLE,RECORD_UNAVAILABLE"
            isSame === true
            row.statusId == "WeClosed" && row.dispositionEnumId == "MdispAvailable"
            onIt(row.workEffortId, "Assignee") == "BOB"
            told == 0
            broken == "Fixed · Today"
        }
    }
)

feature("a repair is given to somebody of the household, or to a contact that it shares, who gets no right by it", {
    when() {
        const ids = {requestId: report("SAM", {summary: "It drips"}).requestId}
        const tomorrow = lib().addDays(today(), 1)
        const refusals = [
            [{who: "person"}, "CAROL"],
            [{who: "person", partyId: id("SAM")}, "CAROL"],
            [{who: "person", partyId: id("PAT")}, "CAROL"],
            [{who: "contractor", contractorPartyId: id("OWN")}, "BOB"],
            [{who: "contractor", contractorPartyId: id("PAT")}, "BOB"],
            [{who: "person", partyId: id("BOB"), day: lib().addDays(today(), -1)}, "CAROL"]
        ].map(([more, name]) => code(presses(name, "take#Repair", ids, more).error))
        const untouched = pageOf("CAROL", ids).repair.workEffortId
        const given = presses("CAROL", "take#Repair", ids, {who: "person", partyId: id("BOB"), day: tomorrow})
        const {workEffortId} = given
        assert(ec.factory.waitWorkerPoolEmpty(50), "The notices were not sent")
        const told = toldOf(workEffortId)
            .map(row => row.userId.slice(4))
            .join()
        const called = presses("CAROL", "take#Repair", ids, {who: "contractor", contractorPartyId: id("PLUMBER")})
        const page = pageOf("BOB", ids)
        const people = {given: onIt(workEffortId, "Assignee"), called: onIt(workEffortId, "Contractor")}
        const off = presses("CAROL", "remove#Contractor", ids, {contractorPartyId: id("PLUMBER")})
        const offAgain = presses("CAROL", "remove#Contractor", ids, {contractorPartyId: id("PLUMBER")})
        // one that comes to have an account reads nothing for that
        system(() =>
            make("mantle.work.effort.WorkEffortParty", {workEffortId, partyId: id("SAM"), roleTypeId: "Contractor", fromDate: 1})
        )
        const sam = {
            list: listOf("SAM", {isMine: true}),
            work: pageOf("SAM", {workEffortId}).isWhole,
            can: pageOf("SAM", ids).primary
        }
        return {
            refusals,
            untouched,
            given,
            told,
            called,
            page,
            people,
            off,
            offAgain,
            left: onIt(workEffortId, "Contractor"),
            sam
        }
    },
    then({refusals, untouched, given, told, called, page, people, off, offAgain, left, sam}) {
        refusals.join() ==
            "ASSIGNEE_REQUIRED,ASSIGNEE_UNAVAILABLE,ASSIGNEE_UNAVAILABLE,CONTACT_NOT_SHARED,CONTACT_NOT_SHARED,DATE_PAST"
        untouched === null
        given.error == undefined
        told == "BOB"
        called.error == undefined
        people.given == "BOB" && people.called == "PLUMBER"
        page.contractorList.map(row => row.name).join() == 'Ann Pipe & "Sons" <b>'
        page.lines.join() == "Planned for Tomorrow"
        page.primary == "start"
        off.isChanged === true && offAgain.isChanged === false
        left == "SAM"
        sam.list.includes("It drips") == true
        sam.can === null
    }
})

feature("one is dropped with a reason, before and after somebody took it, and planned care is approved by who takes it", {
    when() {
        const open = summary => ({requestId: report("CAROL", {summary}).requestId})
        const [asked, taken, care] = [open("Dropped early"), open("Dropped late"), open("Planned")]
        const reasons = [{reasonEnumId: "McrNotNeeded"}, {}].map(more => code(presses("BOB", "drop#Repair", asked, more).error))
        const sam = code(
            presses("SAM", "drop#Repair", {requestId: report("SAM", {summary: "Mine"}).requestId}, {reasonEnumId: "RrWontFix"})
                .error
        )
        const early = presses("BOB", "drop#Repair", asked, {reasonEnumId: "RrWontFix", note: "It is old"})
        presses("BOB", "take#Repair", taken)
        presses("BOB", "start#Repair", taken)
        const late = presses("CAROL", "drop#Repair", taken, {reasonEnumId: "McrReplaced"})
        const {workEffortId} = presses("BOB", "take#Repair", care)
        system(() => {
            for (const row of rows("mantle.work.effort.WorkEffortParty", {workEffortId, roleTypeId: "Assignee"}))
                ec.entity
                    .find("mantle.work.effort.WorkEffortParty")
                    .condition({workEffortPartyId: row.workEffortPartyId})
                    .one()
                    .delete()
            const work = ec.entity.find(WORK).condition({workEffortId}).one()
            work.set("statusId", "WeInPlanning")
            ec.resource.script("component://mr-mantle/service/mantle/work/WorkRows.js").save(work)
        })
        const waiting = pageOf("CAROL", {workEffortId}).stateText
        const approved = presses("CAROL", "take#Repair", {workEffortId})
        return {
            reasons,
            sam,
            early,
            late,
            waiting,
            approved,
            status: order(workEffortId).statusId,
            pages: [asked, taken].map(ids => pageOf("CAROL", ids)),
            open: listOf("BOB"),
            done: listOf("BOB", {state: "done"})
        }
    },
    then({reasons, sam, early, late, waiting, approved, status, pages, open, done}) {
        reasons.join() == "REASON_REQUIRED,REASON_REQUIRED"
        sam == "PERMISSION_DENIED"
        early.error == undefined
        late.error == undefined
        pages.map(page => page.stateText + ": " + page.lines.join()).join(" / ") ==
            "Dropped: We leave it as it is / Dropped: We get a new one instead"
        waiting == "To do"
        approved.error == undefined
        status == "WeApproved"
        open.filter(name => /^(Planned|Dropped early|Dropped late)$/.test(name)) == ["Planned"]
        done.filter(name => name.startsWith("Dropped")).sort() == ["Dropped early", "Dropped late"]
    }
})

feature("care that was done is written down once, with who did it, and a thing stays broken until somebody says that it works", {
    when() {
        const history = () =>
            inAuto("CAROL", () =>
                ec.resource.script("component://mr-home/service/ironstone/home/BelongingPages.js").historyOf(at.oven)
            ).historyList.map(row => row.dayText + ": " + row.whatText)
        const isBroken = () =>
            store("CAROL", "get#Belonging", {assetId: at.oven}) &&
            inAuto("SAM", () =>
                ec.resource.script("component://mr-home/service/ironstone/home/BelongingPages.js").thingOf(at.oven)
            ).isBroken
        const drips = presses(
            "BOB",
            "finish#Repair",
            {requestId: report("BOB", {summary: "It stinks"}).requestId},
            {outcomeEnumId: "MoutNotRepaired"}
        )
        const serviced = (name, more) =>
            asks(name, "record#ServiceDone", {assetId: at.oven, what: "Cleaned 'it' & dried", ...more})
        const broken = [isBroken()]
        const yesterday = lib().addDays(today(), -1)
        const made = serviced("CAROL", {
            operationKey: "hrp-s1",
            day: today(),
            by: "person",
            partyId: id("BOB"),
            note: "With vinegar"
        })
        broken.push(isBroken())
        const again = serviced("CAROL", {
            operationKey: "hrp-s1",
            day: today(),
            by: "person",
            partyId: id("BOB"),
            note: "With vinegar"
        })
        const called = serviced("BOB", {
            what: "New fan",
            by: "contractor",
            contractorPartyId: id("PLUMBER"),
            isWorking: "Y",
            contentFile: photo("fan.png")
        })
        broken.push(isBroken())
        const early = asks("BOB", "record#ServiceDone", {facilityId: at.attic, what: "Swept", day: yesterday})
        const refusals = [
            ["SAM", {}],
            ["BOB", {what: ""}],
            ["BOB", {what: "New <u>fan</u>"}],
            ["BOB", {day: lib().addDays(today(), 1)}],
            ["BOB", {by: "person", partyId: id("GUS")}],
            ["BOB", {by: "person", partyId: id("PAT")}],
            ["BOB", {by: "contractor", contractorPartyId: id("OWN")}],
            ["BOB", {meterValue: "5"}]
        ].map(([name, more]) => code(serviced(name, more).error))
        assert(ec.factory.waitWorkerPoolEmpty(50), "The notices were not sent")
        const place = inAuto("CAROL", () =>
            ec.resource.script("component://mr-home/service/ironstone/home/PlacePages.js").historyOf(at.home)
        ).historyList.map(row => row.dayText + ": " + row.whatText)
        return {
            drips,
            broken,
            made,
            again,
            called,
            early,
            refusals,
            told: toldOf(made.workEffortId).length,
            history: history(),
            place,
            photos: pageOf("CAROL", {workEffortId: called.workEffortId}).photoList.length
        }
    },
    then({drips, broken, made, again, called, early, refusals, told, history, place, photos}) {
        drips.error == undefined
        broken.join() == "true,true,false"
        made.error == undefined
        again.workEffortId == made.workEffortId && again.isChanged === false
        called.error == undefined
        photos == 1
        early.error == undefined
        refusals.join() ==
            "PERMISSION_DENIED,NAME_REQUIRED,TEXT_INVALID,DATE_FUTURE,PARTY_UNAVAILABLE,PARTY_UNAVAILABLE,CONTACT_NOT_SHARED,METER_UNAVAILABLE"
        told == 0
        history.includes("Today: Cleaned 'it' & dried · by BOB Jones") == true
        history.includes('Today: New fan · by Ann Pipe & "Sons" <b>') == true
        history.includes("Today: It stinks: not fixed · by BOB Jones") == true
        place.includes("Yesterday: Swept · by BOB Jones") == true
        place.includes("Today: Oven · Cleaned 'it' & dried · by BOB Jones") == true
    }
})
