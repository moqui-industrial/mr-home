// What a household is told of its repairs, where it leads and how it is turned off (plan/design-home-auto.md §1.3, §8; Mantle's work/RepairNotices.js,
// record/RecordRoutes.js), with HOME's own bundles; and that a repair is in none of its lists of tasks (§11). Bob organizes the Jones household, Carol is a
// member, Sam a child with Home & Auto, Leo one with Chores alone, Gus a guest, Pat works for a business and Ada runs the server.
// Run: ./moq test mr-home --spec HomeRepairs
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HMR", call, login, signedInAgo})
const {id, make, change, rows, system} = kit
const {visit} = ec.resource
    .script("component://mr-home/test/HomeWalkLib.js")
    .walk({...kit, login, logout, call, home: id("JONES")})
const {people, inAuto, store} = ec.resource.script("component://mr-home/test/HomeBelongingFixture.js").belongings(kit)
const M = "mantle.work.MaintenanceServices."
const TOPICS = ["HouseholdProblemReported", "HouseholdRepairGiven", "HouseholdCareDue"]
const NOT_THERE = "/qapps/Today/HouseholdChoice?why=record"
const capture = ec.factory.getTool("MailCapture")
const at = {}
const mailFrom = fromAddress => change("moqui.basic.email.EmailTemplate", {emailTemplateId: "NOTIFICATION", fromAddress})

const asks = (name, service, parameters, appKey) =>
    inAuto(
        name,
        () =>
            ec.service
                .sync()
                .name(M + service)
                .parameters(parameters)
                .call() || {},
        "JONES",
        appKey
    )
const report = (name, parameters) => asks(name, "report#MaintenanceProblem", parameters).requestId
// who was told of a record: {name: {title, link}}
function told(recordId) {
    assert(ec.factory.waitWorkerPoolEmpty(50), "The notices were not sent")
    // those of this spec: a record of another kind may have the same id
    const list = rows("moqui.security.user.NotificationMessageByUser", {recordId}).filter(row => row.userId.startsWith(id("")))
    return Object.fromEntries(list.map(row => [row.userId.slice(4), {title: row.titleText, link: row.linkText}]))
}
const follow = (name, link, home = null) => visit(name, go => go.headers(link, {}, "Location")[0], home)

spec({
    stepwise: true,
    setupSpec() {
        Object.assign(at, people())
        at.oven = store("BOB", "store#Belonging", {assetName: "Oven", facilityId: at.garage}).assetId
        system(() => {
            // as an import brings them
            change("mantle.product.asset.Asset", {assetId: at.oven, assetName: 'The <b>old</b> "oven"'})
            change("mantle.party.Person", {partyId: id("SAM"), firstName: "<i>Sam</i>"})
            at.from = rows("moqui.basic.email.EmailTemplate", {emailTemplateId: "NOTIFICATION"})[0].fromAddress
            mailFrom("home@example.com")
        })
        capture.enable()
    },
    cleanupSpec() {
        capture.reset()
        system(() => mailFrom(at.from))
    }
})

feature("a child reports what is broken, and who plans the repairs is led to its page", {
    when() {
        at.request = report("SAM", {assetId: at.oven, summary: 'It hums & "sparks"'})
        const room = report("CAROL", {facilityId: at.attic, summary: "The window is stuck"})
        const notices = told(at.request)
        const {link} = notices.BOB
        return {
            notices,
            room: told(room),
            opens: Object.fromEntries(
                ["BOB", "CAROL", "SAM", "LEO", "GUS", "PAT", "ADA"].map(name => [name, follow(name, link)])
            ),
            without: ["PAT", "ADA"].map(name => visit(name, go => go.json(link))),
            place: follow("BOB", told(room).BOB.link),
            others: ["LEO", "GUS"].map(
                name => asks(name, "report#MaintenanceProblem", {assetId: at.oven, summary: "Me too"}, "Chores").error
            )
        }
    },
    then({notices, room, opens, without, place, others}) {
        Object.keys(notices).sort().join() == "BOB,CAROL"
        notices.BOB.title == '<i>Sam</i> Jones reported a problem with The <b>old</b> "oven": It hums & "sparks"'
        notices.BOB.link == "/apps/Today/openRecord?recordEntityName=mantle.request.Request&id=" + at.request
        Object.keys(room).join() == "BOB"
        opens.BOB.startsWith("/qapps/HomeAndAuto/Repairs/RepairDetail?") && opens.BOB.includes("requestId=" + at.request)
        opens.CAROL == opens.BOB
        // their own report
        opens.SAM == opens.BOB
        opens.LEO == NOT_THERE
        opens.GUS == NOT_THERE
        // who has no app of HOME has no page of it either
        without.every(answer => answer.error.includes("is not authorized for"))
        place.startsWith("/qapps/HomeAndAuto/Repairs/RepairDetail?") && place.includes("requestId=")
        others.every(error => error.includes("PERMISSION_DENIED"))
    }
})

feature("each of these notices is turned off where the others of HOME are, and a mail has the names as they are written", {
    when() {
        const settings = "Today/Settings/Notifications/"
        const offered = name =>
            Array.from(visit(name, go => go.json(settings + "actions/NotificationsTopics")).notificationsRows)
                .map(row => row.topic)
                .filter(topic => TOPICS.includes(topic))
                .sort()
        const sets = (name, topic, values) => visit(name, go => go.post(settings + "storeTopic", {topic, ...values}))
        const list = {bob: offered("BOB"), sam: offered("SAM"), leo: offered("LEO")}
        sets("CAROL", "HouseholdProblemReported", {})
        sets("BOB", "HouseholdProblemReported", {receiveNotifications: "Y", emailNotifications: "Y"})
        system(() => change("moqui.security.UserAccount", {userId: id("BOB"), emailAddress: "bob.hmr@example.com"}))
        capture.clear()
        const notices = told(report("SAM", {assetId: at.oven, summary: 'Now it "smokes"'}))
        const mail = Array.from(capture.getMessages()).find(message => Array.from(message.toList).includes("bob.hmr@example.com"))
        return {list, notices, mail}
    },
    then({list, notices, mail}) {
        list.bob == TOPICS.slice().sort()
        list.sam == list.bob
        list.leo == []
        Object.keys(notices).join() == "BOB"
        mail != null
        mail.body.includes("&lt;i&gt;Sam&lt;/i&gt; Jones reported a problem with The &lt;b&gt;old&lt;/b&gt;") &&
            !/<i>Sam|<b>old/.test(mail.body)
        mail.body.includes("/apps/Today/openRecord?recordEntityName=mantle.request.Request")
    }
})

feature("a repair that somebody was given leads to its page, and is in no list of tasks", {
    when() {
        const {workEffortId} = asks("CAROL", "triage#MaintenanceRequest", {
            requestId: at.request,
            decision: "create",
            workEffortName: "Mend the oven"
        })
        asks("CAROL", "schedule#MaintenanceWorkOrder", {workEffortId, assigneePartyIds: [id("BOB")]})
        system(() =>
            make("mantle.work.effort.WorkEffort", {
                workEffortId: id("SHOPPING"),
                workEffortTypeEnumId: "WetTask",
                purposeEnumId: "WepTask",
                statusId: "WeInPlanning",
                workEffortName: "Buy an oven glove",
                ownerPartyId: id("JONES")
            })
        )
        const notices = told(workEffortId)
        const names = list =>
            Array.from(list || [], row => row.workEffortName || row.label)
                .filter(name => /oven/i.test(name))
                .join()
        const tasks = list =>
            inAuto("BOB", () => ec.service.sync().name("ironstone.commons.TaskServices.find#TaskRows").parameters({list}).call())
        const offered = visit("BOB", go => {
            const step = "Household/People/AddPerson/"
            go.post(step + "Who/who", {firstName: "Nora", lastName: "Jones", householdBundleId: "HOME_GUEST"})
            return Array.from(go.json(step + "Things/findThings", {term: "oven"}), row => row.label)
        })
        const search = inAuto("BOB", () =>
            ec.service
                .sync()
                .name("mantle.search.UniversalSearchServices.search#Universal")
                .parameters({q: "oven", entityType: "MantleTask", limit: 50})
                .call()
        )
        return {
            search: [search.total, ...Array.from(search.results, row => row.title)],
            notices,
            opens: follow("BOB", notices.BOB.link),
            offered,
            household: tasks("household"),
            mine: tasks("mine"),
            names,
            workEffortId
        }
    },
    then({search, notices, opens, offered, household, mine, names, workEffortId}) {
        Object.keys(notices).join() == "BOB"
        notices.BOB.title == 'CAROL Jones gave you this to do: Mend the oven (The <b>old</b> "oven")'
        opens.startsWith("/qapps/HomeAndAuto/Repairs/RepairDetail?") && opens.includes("workEffortId=" + workEffortId)
        offered == ["Task: Buy an oven glove"]
        search == [1, "Buy an oven glove"]
        names(household.rowList) == "Buy an oven glove"
        names(mine.rowList) == ""
    }
})
