// What the specs of a repair's turns and of a contact's visits share (HomeRepairTurns, HomeRepairVisits): the Jones household of HomeBelongingFixture.js with an oven, two contacts from outside and a child who
// may do repairs, each step of a repair as a press on its page, and what is in the calendar. CC0.
function repairing(kit) {
    const {id, make, rows, system} = kit
    const {people, inAuto, store, code} = ec.resource.script("component://mr-home/test/HomeBelongingFixture.js").belongings(kit)
    const WORK = "mantle.work.effort.WorkEffort"
    const lib = () => ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
    const pages = () => ec.resource.script("component://mr-home/service/ironstone/home/RepairPages.js")
    const repairs = () => ec.resource.script("component://mr-home/service/ironstone/home/Repairs.js")
    const dayFromNow = days =>
        lib().addDays(ec.resource.script("component://mr-home/service/ironstone/home/Chores.js").todayIn(id("JONES")), days)
    const at = {}
    const asks = (name, service, parameters) =>
        inAuto(
            name,
            () =>
                ec.service
                    .sync()
                    .name("ironstone.home.RepairServices." + service)
                    .parameters(parameters)
                    .call() || {}
        )
    const reported = (name, summary, more = {}) => ({
        requestId: asks(name, "report#Problem", {assetId: at.oven, summary, ...more}).requestId
    })
    const pageOf = (name, ids) => inAuto(name, () => pages().repairOf(ids))
    const presses = (name, service, ids, more = {}) => {
        const {repair, forms} = pageOf(name, ids)
        const expectedVisit = forms?.give?.values.expectedVisit
        return asks(name, service, {...ids, expectedRevision: repair?.revision || "r0", expectedVisit, ...more})
    }
    // what they were told of who has a repair, in the order of nothing
    const toldOf = name =>
        rows("moqui.security.user.NotificationMessageUser", {userId: id(name)})
            .map(row => rows("moqui.security.user.NotificationMessage", {notificationMessageId: row.notificationMessageId})[0])
            .filter(row => row.topic === "HouseholdRepairGiven")
            .map(({messageJson, titleText, linkText}) => ({all: [messageJson, titleText, linkText].join(" "), titleText}))
    const calls = (ids, more) =>
        presses("BOB", "take#Repair", ids, {who: "contractor", contractorPartyId: id("PLUMBER"), ...more})
    // where each step of the page is, those that are somewhere
    const stepsOf = page =>
        Object.entries(page.at)
            .filter(([, place]) => place)
            .map(each => each.join(":"))
            .join()
    // the events of a repair in the order they were made: when each is, in the household's time, and whether it is still on
    const visits = workEffortId =>
        rows("mantle.work.effort.WorkEffortRecord", {recordId: workEffortId})
            .sort((a, b) => a.workEffortId.localeCompare(b.workEffortId))
            .map(row => rows(WORK, {workEffortId: row.workEffortId})[0])
            .map(row => {
                const {day, time} = repairs().whenOf(row, id("JONES"))
                return [day, time || "all day", row.statusId === "WeCancelled" ? "off" : "on"].join(" ")
            })
            .join(" / ")
    // The event of a repair with other values, as somebody changes it in the calendar
    const changeVisit = (workEffortId, values) =>
        system(() => {
            const row = ec.entity.find(WORK).condition({workEffortId}).one()
            for (const [name, value] of Object.entries(values)) row.set(name, value)
            ec.resource.script("component://mr-mantle/service/mantle/work/WorkRows.js").save(row)
        })
    const moment = (day, time) => ec.l10n.parseTimestamp(day + " " + time, "yyyy-MM-dd HH:mm")
    const permit = (name, ...permissions) =>
        system(() => {
            for (const userPermissionId of permissions)
                make("mantle.party.OrganizationPermission", {
                    userId: id(name),
                    partyId: id(name),
                    organizationPartyId: id("JONES"),
                    userPermissionId,
                    fromDate: 0
                })
        })
    function setUp() {
        Object.assign(at, people())
        at.oven = store("BOB", "store#Belonging", {assetName: "Oven", facilityId: at.garage}).assetId
        system(() => {
            for (const name of ["PLUMBER", "ROOFER"]) {
                make("mantle.party.Party", {partyId: id(name), partyTypeEnumId: "PtyPerson", ownerPartyId: id("JONES")})
                make("mantle.party.Person", {partyId: id(name), firstName: "Ann", lastName: name})
            }
        })
        permit("SAM", "MAINTENANCE_EXECUTE", "MAINTENANCE_ASSIGNED_VIEW")
        kit.doing("BOB", () =>
            ec.service
                .sync()
                .name("mantle.party.HouseholdServices.make#SharedThings")
                .parameters({organizationPartyId: id("JONES")})
                .call()
        )
    }
    return {
        at,
        people,
        inAuto,
        store,
        code,
        asks,
        reported,
        pageOf,
        presses,
        toldOf,
        calls,
        stepsOf,
        visits,
        changeVisit,
        moment,
        dayFromNow,
        pages,
        repairs,
        setUp
    }
}
;({repairing})
