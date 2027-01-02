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
const METER = "mantle.product.maintenance.AssetMeter"
const ENTRY = "mantle.product.maintenance.AssetEnergyEntry"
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
        at.chair = thing("Chair", {classEnumId: "AsClsFurniture"})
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
    "a dialog that adds something has no id of the page that it is opened from, and what it sends is never a change of what an address names",
    {
        when() {
            const old = paper(at.van, "Van permit", 200)
            const reading = store("BOB", "record#AssetReading", {assetId: at.van, meterValue: "500"}).assetMeterId
            const fuel = store("BOB", "store#AssetEnergyEntry", {
                ...{assetId: at.van, energyTypeEnumId: "AenGasoline", quantity: "40", quantityUomId: "VLIQ_L", meterValue: "600"},
                operationKey: "hvd-fuel"
            }).assetEnergyEntryId
            // all that the address of a page may have
            const all = {
                ...{assetId: at.van, paperId: old, renewsId: old, asOf: "1", readingId: reading, entryId: fuel},
                ...{choreId: "HVDCHORE", facilityId: at.garage, fromMenu: "Y"}
            }
            const KEYS = ["assetId", "forAssetId", "householdPartyId"]
            const PAGES = [
                [V + "VehicleDetail", {lastStandalone: "-2"}],
                [V + "VehicleDetail/Papers", {}],
                [V + "Readings", {}],
                ["HomeAndAuto/Belongings/BelongingDetail", {lastStandalone: "-2", assetId: at.chair}]
            ]
            const dialogs = page =>
                Array.from(
                    page.matchAll(/"id":"((?:Add|ReportThis)\w*)","t":"dynamicDialog"[^{}]*?"url":"[^"?]*\?([^"]*)"/g),
                    ([, id, query]) =>
                        [id, ...query.split("&").map(pair => pair.split("=")[0])].filter(name => !KEYS.includes(name)).join("+")
                )
            return visit("BOB", go => {
                const found = PAGES.map(([path, more]) =>
                    dialogs(go.page(path, {...all, ...more}))
                        .sort()
                        .join()
                )
                const revision = name => hidden(go.page(V + name, all), "expectedRevision")
                const purpose = (name, ids) => hidden(go.page(V + name, {assetId: at.van, ...ids}), "formFor")
                const purposes = [
                    purpose("PaperForm", {}),
                    purpose("PaperForm", {paperId: old}),
                    purpose("PaperForm", {renewsId: old}),
                    purpose("ReadingForm", {}),
                    purpose("ReadingForm", {readingId: reading}),
                    purpose("FuelForm", {}),
                    purpose("FuelForm", {entryId: fuel})
                ]
                // each as the form that adds sends it, with the newest revision, from an address with every id
                const read = {paper: null, reading: revision("ReadingForm"), fuel: revision("FuelForm")}
                read.paper = hidden(go.page(V + "PaperForm", {assetId: at.van, paperId: old}), "expectedRevision")
                const sent = {...all, formFor: "new", asks: "none"}
                const errors = [
                    go.post(P + "save", {
                        ...{
                            ...sent,
                            expectedRevision: read.paper,
                            pageOperationKey: "hvd-new",
                            registrationTypeEnumId: "ArtOther"
                        },
                        ...{description: "Another permit", thruDay: day(210)}
                    }),
                    go.post(V + "ReadingForm/save", {...sent, expectedRevision: read.reading, meterValue: "700"}),
                    go.post(V + "FuelForm/save", {
                        ...{...sent, expectedRevision: read.fuel, pageOperationKey: "hvd-fuel2", energyTypeEnumId: "AenGasoline"},
                        ...{quantity: "10", quantityUomId: "VLIQ_L", meterValue: "800"}
                    })
                ].map(errorOf)
                // one that has lost its id, or says a purpose that there is not, adds nothing either
                const lost = {assetId: at.van, asks: "none", pageOperationKey: "hvd-lost"}
                const paperLost = {...lost, registrationTypeEnumId: "ArtOther", description: "Lost permit", thruDay: day(220)}
                const fuelLost = {...lost, energyTypeEnumId: "AenGasoline", quantity: "11", quantityUomId: "VLIQ_L"}
                const refused = [
                    go.post(P + "save", {...paperLost, formFor: "renewal"}),
                    go.post(P + "save", {...paperLost, formFor: "change", renewsId: old}),
                    go.post(P + "save", {...paperLost, formFor: "other", paperId: old}),
                    go.post(V + "ReadingForm/save", {...lost, formFor: "change", meterValue: "900"}),
                    go.post(V + "FuelForm/save", {...fuelLost, formFor: "change"})
                ].map(errorOf)
                return {old, reading, fuel, read, found, purposes, errors, refused}
            })
        },
        then({old, reading, fuel, read, found, purposes, errors, refused}) {
            found[0] == "AddChoreForThis,AddFuelDialog,AddReadingDialog,ReportThisDialog"
            found[1] == "AddPaperDialog"
            found[2] == "AddReadingDialog"
            found[3] == "AddChoreForThis,ReportThisDialog"
            purposes.join() == "new,change,renewal,new,change,new,change"
            !!read.paper && !!read.reading && !!read.fuel
            errors.join("") == ""
            refused.every(said => said.includes("Open the page again first"))
            const papers = papersOf(at.van)
            !papers.some(row => row.description === "Lost permit")
            papers.find(row => row.assetRegSeqId === old).description == "Van permit"
            papers.find(row => row.description === "Another permit").renewsAssetRegSeqId == null
            const meter = assetMeterId => Number(String(rows(METER, {assetMeterId})[0].meterValue))
            meter(reading) == 500
            rows(METER, {assetId: at.van}).length == 4
            Number(String(rows(ENTRY, {assetEnergyEntryId: fuel})[0].quantity)) == 40
            rows(ENTRY, {assetId: at.van}).length == 2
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

feature("what is over stands on the card of a vehicle beside what comes next, for thirty days and no longer", {
    when() {
        const [late, both, none] = ["Long over", "Just over", "Over alone"].map(name => thing(name))
        const long = paper(late, "Old permit", -31)
        paper(late, "New permit", 210)
        paper(both, "Permit A", -30)
        paper(both, "Permit B", 50)
        paper(both, "Permit C", 90)
        paper(none, "Permit D", -2)
        return visit("BOB", go => {
            const cards = ec.resource.script("component://mr-home/service/ironstone/home/VehiclePages.js")
            const page = go.page(V + "Find")
            const list = inCards => inCards.vehicleList.map(row => [row.assetName, row.datesText].join("= "))
            return {page, long, rows: inAuto("BOB", () => ({list: list(cards.find({}))})).list}
        })
    },
    then({page, rows}) {
        const of = name => Array.from(rows).find(text => text.startsWith(name + "= ")) || ""
        has(of("Long over"), "Old permit", "New permit: It ends on") == "New permit: It ends on"
        has(of("Just over"), "Permit A: It ended on", " · Permit B: It ends on", "Permit C") ==
            "Permit A: It ended on, · Permit B: It ends on"
        has(of("Over alone"), "Permit D: It ended on", " · ") == "Permit D: It ended on"
        has(page, "Old permit", "Permit A", "Permit D") == "Permit A,Permit D"
    }
})
