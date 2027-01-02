// The papers of vehicles (plan/design-home-auto.md §7.1, §7.4; service/ironstone/home/VehiclePapers.js): written down, renewed from the old one, put right, ended and taken away, with their files, what a page that is
// older than that is told, and who is told before one ends, on Today, its badge, the start page and the list of vehicles. Bob organizes the Jones household, Carol is a member of it and organizes the Smiths', Sam is a
// child with Home & Auto, Leo one with Chores alone, Gus a guest, and nobody else has a day here. Run: ./moq test mr-home --spec HomeVehiclePapers
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HVD", call, login, signedInAgo})
const {id, rows, system, make} = kit
const {walk, has, hidden} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const {people, inAuto, store, photo} = ec.resource.script("component://mr-home/test/HomeBelongingFixture.js").belongings(kit)
const V = "HomeAndAuto/Vehicles/"
const P = V + "PaperForm/"
const PAPER = "mantle.product.maintenance.AssetRegistration"
const T = "ironstone.home.TodayServices."
const SOURCES = [{service: "ironstone.home.RepairTodayServices.get#TodayItems", label: "Home & Auto", appKey: "HomeAndAuto"}]
const at = {}
const today = () => ec.resource.script("component://mr-home/service/ironstone/home/Chores.js").todayIn(id("JONES"))
const day = days => ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js").addDays(today(), days)
const thing = (assetName, more) => store("BOB", "store#Belonging", {assetName, classEnumId: "AsClsPassengerVeh", ...more}).assetId
const paper = (assetId, description, days, more = {}) =>
    store("BOB", "store#AssetPaper", {
        ...{assetId, description, registrationTypeEnumId: "ArtOther", thruDay: days == null ? "" : day(days)},
        ...{operationKey: "hvd-" + description, ...more}
    }).assetRegSeqId
const papersOf = assetId => rows(PAPER, {assetId}).sort((a, b) => a.assetRegSeqId.localeCompare(b.assetRegSeqId))
const errorOf = out => out.error || ""
const dayOf = (name, home) =>
    inAuto(
        name,
        () =>
            ec.service
                .sync()
                .name(T + "get#TodayView")
                .parameters({sourceServiceNames: SOURCES})
                .call(),
        home,
        "Today"
    )
// "group: title, when, its buttons / ..." of the papers alone
const told = (name, home) => {
    const {groups, error} = dayOf(name, home)
    if (error) return error
    return Array.from(groups, ({key, items}) => {
        const list = Array.from(items).filter(item => item.kind === "paper")
        return list.length
            ? key +
                  ": " +
                  list.map(item => [item.title, item.whenText, ...item.actions.map(({label}) => label)].join(", ")).join(" / ")
            : ""
    })
        .filter(Boolean)
        .join(" | ")
}
const badge = name =>
    inAuto(
        name,
        () => {
            const {counts} = ec.service
                .sync()
                .name(T + "get#ShellCounts")
                .parameters({})
                .call()
            return {text: [counts.today, counts.overdue].join()}
        },
        "JONES",
        "Today"
    ).text

spec({
    stepwise: true,
    setupSpec() {
        Object.assign(at, people())
        system(() => {
            for (const [name, owner] of [
                ["INSURER", "JONES"],
                ["THEIRS", "SMITH"]
            ]) {
                make("mantle.party.Party", {partyId: id(name), partyTypeEnumId: "PtyOrganization", ownerPartyId: id(owner)})
                make("mantle.party.Organization", {partyId: id(name), organizationName: name + " of cars"})
            }
        })
        at.car = thing("Red car", {operatorPartyId: id("CAROL")})
        at.van = thing("Van")
        at.moped = thing("Moped", {operatorPartyId: id("SAM"), classEnumId: "AsClsMotorcycle"})
    }
})

feature(
    "a paper is written down once with its file, renewed from the old one, which stays, and put right; a renewal says its last day and the old number",
    {
        when() {
            const sent = {
                ...{
                    assetId: at.car,
                    pageOperationKey: "hvd-1",
                    registrationTypeEnumId: "ArtInsurance",
                    registrationNumber: "<b>P-7</b>"
                },
                ...{providerPartyId: id("INSURER"), fromDay: day(-360), thruDay: day(10), paperFile: photo("policy.png")}
            }
            const save = (go, values) => errorOf(go.post(P + "save", values))
            return visit("BOB", go => {
                const out = {
                    made: [save(go, sent), save(go, sent)],
                    stranger: save(go, {...sent, pageOperationKey: "hvd-2", providerPartyId: id("THEIRS")}),
                    noNumber: save(go, {
                        ...sent,
                        pageOperationKey: "hvd-3",
                        registrationTypeEnumId: "ArtRegistration",
                        registrationNumber: ""
                    }),
                    contacts: Array.from(go.json(V + "contacts", {term: "of cars"}), row => row.label)
                }
                at.old = papersOf(at.car)[0].assetRegSeqId
                // the address of a row has its own paper too
                const form = go.page(V + "PaperForm", {assetId: at.car, paperId: at.old, renewsId: at.old})
                const values = Object.fromEntries(
                    ["pageOperationKey", "renewsId", "paperId", "expectedRevision"].map(name => [name, hidden(form, name) || ""])
                )
                const renewal = {...sent, ...values, paperFile: null, fromDay: day(11)}
                out.form = has(form, "Insurance: It ends on", "INSURER of cars", '"value":"' + day(11), "P-7")
                out.noDay = save(go, {...renewal, thruDay: ""})
                out.renewed = [save(go, {...renewal, thruDay: day(375)}), save(go, {...renewal, thruDay: day(375)})]
                out.again = has(
                    go.page(V + "PaperForm", {assetId: at.car, renewsId: at.old}),
                    "Somebody has renewed it already",
                    "Save"
                )
                out.list = go.page(V + "VehicleDetail/Papers", {assetId: at.car})
                return out
            })
        },
        then({made, stranger, noNumber, contacts, form, noDay, renewed, again, list}) {
            made.join() == ","
            stranger.length > 0
            noNumber.length > 0
            contacts.join() == "INSURER of cars"
            form == 'Insurance: It ends on,INSURER of cars,"value":"' + day(11) + ",P-7"
            noDay.length > 0
            renewed.join() == ","
            again == "Somebody has renewed it already"
            papersOf(at.car)
                .map(row => row.renewsAssetRegSeqId || "first")
                .join() ==
                "first," + at.old
            has(list, "Renewed", "<b>P-7</b>", "policy.png") == "Renewed,<b>P-7</b>,policy.png"
        }
    }
)

feature(
    "a page that is older than a change is told what it says now, once, keeps what was typed, and ends and takes away nothing",
    {
        when() {
            const paperId = paper(at.van, "Parking permit", 20)
            const number = () => papersOf(at.van)[0].registrationNumber
            return visit("BOB", go => {
                const old = hidden(go.page(V + "PaperForm", {assetId: at.van, paperId}), "expectedRevision")
                const save = (registrationNumber, expectedRevision) =>
                    errorOf(
                        go.post(P + "save", {
                            ...{assetId: at.van, paperId, renewsId: "", expectedRevision, registrationNumber},
                            ...{registrationTypeEnumId: "ArtOther", description: "Parking permit", thruDay: day(20)}
                        })
                    )
                const first = save("A-1", old)
                const second = save("B-2", old)
                const kept = number()
                const third = save("B-2", old)
                const act = (verb, more) => errorOf(go.post(P + verb, {assetId: at.van, paperId, expectedRevision: old, ...more}))
                const stale = [act("end", {endedDay: day(0)}), act("remove")]
                const address = go.page(V + "PaperForm", {assetId: at.van, paperId, asOf: old})
                const now = hidden(address, "expectedRevision")
                const ended = act("end", {endedDay: day(0), expectedRevision: now})
                return {
                    ...{first, second, kept, third, stale, ended, address},
                    turned: go.page(V + "VehicleDetail/Papers", {assetId: at.van, paperId, asOf: now}),
                    gone: go.page(V + "VehicleDetail/Papers", {assetId: at.van, paperId: "99"})
                }
            })
        },
        then({first, second, kept, third, stale, ended, address, turned, gone}) {
            first == ""
            has(second, "It says now: Parking permit, A-1", "send it once more") ==
                "It says now: Parking permit, A-1,send it once more"
            kept == "A-1"
            third == ""
            papersOf(at.van)[0].registrationNumber == "B-2"
            stale.filter(error => !error).length == 0
            has(address, "Somebody has changed it since you read it") == "Somebody has changed it since you read it"
            ended == ""
            has(turned, "Somebody has ended it already: Parking permit") == "Somebody has ended it already: Parking permit"
            has(gone, "That paper is not there any more") == "That paper is not there any more"
        }
    }
)

feature(
    "the driver is told before a paper ends, and of a vehicle that nobody drives who may change it; what is renewed or ended is told no more, and a child has no Renew",
    {
        when() {
            paper(at.car, "Car soon", 30)
            paper(at.car, "Car later", 31)
            paper(at.car, "Car over", -3)
            paper(at.van, "Van today", 0)
            paper(at.moped, "Moped today", 0)
            paper(at.moped, "Moped for good", null)
            const names = ["CAROL", "BOB", "SAM"]
            const first = Object.fromEntries(names.map(name => [name, told(name)]))
            const {groups} = dayOf("CAROL")
            const over = Array.from(groups, group => Array.from(group.items))
                .flat()
                .find(item => item.title.startsWith("Car over"))
            const others = [told("LEO"), told("GUS"), told("CAROL", "SMITH")]
            const badges = names.map(badge)
            const home = visit("SAM", go => go.page("HomeAndAuto/Home"))
            // Bob renews what Carol was told of
            const was = papersOf(at.car).find(row => row.description === "Car over")
            paper(at.car, "Car anew", 300, {renewsAssetRegSeqId: was.assetRegSeqId})
            return {first, over, others, badges, home, after: told("CAROL"), wasId: was.assetRegSeqId}
        },
        then({first, over, others, badges, home, after, wasId}) {
            has(
                first.CAROL,
                "earlier: Car over of Red car, It ended on",
                "open: Car soon of Red car",
                "anyone: Van today of Van, It ends today, Renew"
            ) ==
                "earlier: Car over of Red car, It ended on,open: Car soon of Red car,anyone: Van today of Van, It ends today, Renew"
            !first.CAROL.includes("Car later") && !first.CAROL.includes("Moped") && !first.CAROL.includes("Insurance")
            first.BOB == "anyone: Van today of Van, It ends today, Renew"
            first.SAM == "today: Moped today of Moped, It ends today"
            // the address leads to the paper and opens the dialog that renews it, with what the day had read
            over.url.includes("/HomeAndAuto/Vehicles/VehicleDetail/Papers?") && over.url.includes("paperId=" + wasId)
            String(over.actions[0]?.url).includes("&_openDialog=RenewAskedDialog") && over.actions[0].url.includes("asOf=")
            others.filter(Boolean).join() == ""
            // what is over or ends today counts for who alone is told; what anybody may do counts for nobody
            badges.join(" ") == "1,1 0,0 1,0"
            has(home, "Car over", "Van today", "Moped today", "Car later", "Renew") == "Car over,Van today,Moped today"
            !after.includes("Car over")
        }
    }
)

feature("whose belongings somebody may no more see is told of none, and who drives what is no longer there hears nothing of it", {
    when() {
        const PERMIT = "mantle.party.OrganizationPermission"
        system(() => {
            const query = ec.entity.find(PERMIT).condition({userId: id("CAROL"), organizationPartyId: id("JONES")})
            for (const row of Array.from(query.condition("userPermissionId", "like", "MAINTENANCE_%").list())) row.delete()
        })
        const carols = told("CAROL")
        const was = told("SAM")
        const {revision} = inAuto("BOB", () =>
            ec.service.sync().name("mantle.product.BelongingServices.get#Belonging").parameters({assetId: at.moped}).call()
        ).belonging
        store("BOB", "retire#Belonging", {assetId: at.moped, endReasonEnumId: "AerSold", expectedRevision: revision})
        return {carols, was, now: told("SAM")}
    },
    then({carols, was, now}) {
        carols == ""
        was.length > 0
        now == ""
    }
})
