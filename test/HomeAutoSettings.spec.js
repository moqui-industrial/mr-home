// What a household sets for its Home & Auto (plan/design-home-auto.md §9; service/ironstone/home/HomeAutoSettings.js): how what a vehicle uses is written, how long before its last day a paper or a warranty is told and who
// looks at a new chore, that each is used wherever it counts, and who may set it. Bob organizes the Jones household, Carol is a member of it and organizes the Smiths', Sam is a child with Home & Auto, Leo one with
// Chores alone, Gus a guest, Pat is of no household, and Ada runs the server and has no organization. Run: ./moq test mr-home --spec HomeAutoSettings
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HVS", call, login, signedInAgo})
const {id, rows, system} = kit
const {walk, has, hidden} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const {people, inAuto, store, code} = ec.resource.script("component://mr-home/test/HomeBelongingFixture.js").belongings(kit)
const SETTINGS = "ironstone.home.HomeAutoSettings"
const PAGE = "HomeAndAuto/Settings"
const at = {}
const day = days => {
    const today = ec.resource.script("component://mr-home/service/ironstone/home/Chores.js").todayIn(id("JONES"))
    return ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js").addDays(today, days)
}
const send = (go, form, values) => go.post(PAGE + "/" + form, values).error || ""
const revisionOf = page => hidden(page, "expectedRevision")
const row = (home = "JONES") => rows(SETTINGS, {organizationPartyId: id(home)})[0] || null

spec({
    stepwise: true,
    setupSpec() {
        Object.assign(at, people())
        at.car = store("BOB", "store#Belonging", {assetName: "Car", classEnumId: "AsClsPassengerVeh"}).assetId
        for (const [n, meterValue] of [
            [1, "1000"],
            [2, "1500"]
        ])
            store("BOB", "store#AssetEnergyEntry", {
                ...{assetId: at.car, energyTypeEnumId: "AenGasoline", quantity: "40", quantityUomId: "VLIQ_L", isFull: "Y"},
                ...{meterValue, entryDay: day(n - 3), operationKey: "hvs-" + n}
            })
        store("BOB", "store#AssetPaper", {
            ...{
                assetId: at.car,
                registrationTypeEnumId: "ArtOther",
                description: "Permit",
                thruDay: day(40),
                operationKey: "hvs-3"
            }
        })
        store("BOB", "store#Belonging", {assetName: "Fridge", warrantyThruDate: day(45)})
    }
})

feature(
    "with nothing set a paper is told thirty days before and a warranty sixty, and what is used is written by the household's units; what is set is used everywhere at once",
    {
        when() {
            const sees = go => ({
                fuel: has(go.page("HomeAndAuto/Vehicles/VehicleDetail/Fuel", {assetId: at.car}), "8.0 L/100 km", "12.5 km/L"),
                file: has(go.file("HomeAndAuto/Vehicles/VehicleDetail/Fuel", {assetId: at.car}), ",8,L/100 km", ",12.5,km/L"),
                home: has(go.page("HomeAndAuto/Home"), "Permit", "Fridge", "Warranties that end soon"),
                vehicles: has(go.page("HomeAndAuto/Vehicles/Find"), "Papers that end soon")
            })
            const looker = () =>
                inAuto(
                    "BOB",
                    () => ({
                        who:
                            ec.resource.script("component://mr-home/service/ironstone/home/Chores.js").formOf(null, id("JONES"))
                                .values?.lookPartyId || ""
                    }),
                    "JONES",
                    "Chores"
                )
            const lookedAt = [looker()]
            const bobs = visit("BOB", go => {
                const before = sees(go)
                const first = revisionOf(go.page(PAGE))
                const sent = [
                    send(go, "saveUse", {expectedRevision: first, energyUseEnumId: "HeuPerFuel"}),
                    // the page that had nothing set is older now
                    send(go, "saveWarnings", {expectedRevision: first, paperDays: "45", warrantyDays: "44"})
                ]
                const now = revisionOf(go.page(PAGE))
                sent.push(send(go, "saveWarnings", {expectedRevision: now, paperDays: "45", warrantyDays: "44"}))
                sent.push(send(go, "saveWarnings", {expectedRevision: now, paperDays: "45", warrantyDays: "44"}))
                sent.push(send(go, "saveLook", {expectedRevision: revisionOf(go.page(PAGE)), lookPartyId: id("CAROL")}))
                return {before, sent, after: sees(go), page: go.page(PAGE)}
            })
            lookedAt.push(looker())
            return {...bobs, lookedAt}
        },
        then({before, sent, after, lookedAt}) {
            before.fuel == "8.0 L/100 km"
            before.file == ",8,L/100 km"
            before.home == "Fridge,Warranties that end soon"
            before.vehicles == ""
            sent[0] == ""
            code(sent[1]).length > 0
            sent.slice(2).join() == ",,"
            after.fuel == "12.5 km/L"
            after.file == ",12.5,km/L"
            !after.home.includes("Warranties that end soon") && after.home.includes("Permit")
            after.vehicles == "Papers that end soon"
            lookedAt.map(each => each.who ?? each.error).join() == "," + id("CAROL")
        }
    }
)

feature("the days of warning are those before a paper ends: one that is over is told for thirty days, whatever they are", {
    when() {
        const van = store("BOB", "store#Belonging", {assetName: "Van", classEnumId: "AsClsTruck"}).assetId
        for (const days of [-40, -30, -20, 6, 9, 80])
            store("BOB", "store#AssetPaper", {
                ...{assetId: van, registrationTypeEnumId: "ArtOther", description: "P(" + days + ")"},
                ...{thruDay: day(days), operationKey: "hvs-p" + days}
            })
        const names = text =>
            Array.from(new Set(String(text).match(/P\(-?\d+\)/g) || []))
                .sort()
                .join()
        return visit("BOB", go => {
            const told = paperDays => {
                const expectedRevision = revisionOf(go.page(PAGE))
                const error = send(go, "saveWarnings", {expectedRevision, paperDays, warrantyDays: "44"})
                const day = JSON.stringify(go.json("Today/Home/day"))
                return [
                    error,
                    names(day),
                    names(go.page("HomeAndAuto/Home")),
                    names(go.page("HomeAndAuto/Vehicles/Find")),
                    names(go.page("HomeAndAuto/Vehicles/VehicleDetail/Now", {assetId: van}))
                ]
            }
            return {week: told("7"), quarter: told("90")}
        })
    },
    then({week, quarter}) {
        const [few, all] = ["P(-20),P(-30),P(6)", "P(-20),P(-30),P(6),P(80),P(9)"]
        week.join(" ") == ["", few, few, few, few].join(" ")
        quarter.join(" ") == ["", all, all, all, all].join(" ")
    }
})

feature("days are a whole number, a choice is one of those offered, and an empty field is as if nobody had set it", {
    when() {
        return visit("BOB", go => {
            const expectedRevision = revisionOf(go.page(PAGE))
            const tries = [
                ["saveWarnings", {paperDays: "0", warrantyDays: "44"}],
                ["saveWarnings", {paperDays: "2.5", warrantyDays: "44"}],
                ["saveWarnings", {paperDays: "soon", warrantyDays: "44"}],
                ["saveWarnings", {paperDays: "401", warrantyDays: "44"}],
                ["saveUse", {energyUseEnumId: "AenDiesel"}],
                ["saveLook", {lookPartyId: id("PAT")}],
                ["saveLook", {lookPartyId: id("GUS")}]
            ].map(([form, values]) => send(go, form, {expectedRevision, ...values}))
            const empty = send(go, "saveWarnings", {expectedRevision, paperDays: "", warrantyDays: "44"})
            return {tries, empty, page: go.page(PAGE)}
        })
    },
    then({tries, empty, page}) {
        tries.filter(error => !error).length == 0
        empty == ""
        row().paperDays == null && String(row().warrantyDays) == "44" && row().lookPartyId == id("CAROL")
        has(page, '"value":"30"', '"value":"44"') == '"value":"30","value":"44"'
    }
})

feature("who organizes the household sets it and nobody else, in their own household alone", {
    when() {
        const before = JSON.stringify(row())
        const belongings = ec.resource.script("component://mr-mantle/service/mantle/product/BelongingAccess.js")
        const newest = home => {
            const now = row(home ? "SMITH" : "JONES")
            return now ? belongings.revisionOf(now) : "0"
        }
        const tries = (name, home) =>
            visit(
                name,
                go => {
                    const page = go.page(PAGE)
                    const values = {
                        // the newest of their household, as somebody who was told it has it
                        expectedRevision: newest(home),
                        energyUseEnumId: "HeuPerDistance",
                        warrantyDays: "9",
                        lookPartyId: ""
                    }
                    const sent = ["saveUse", "saveWarnings", "saveLook"]
                        .map(form => send(go, form, values))
                        .filter(error => !error)
                    return [has(page, "Days before a warranty ends"), sent.length].join()
                },
                home
            )
        const said = Object.fromEntries(["CAROL", "SAM", "LEO", "GUS", "PAT", "ADA"].map(name => [name, tries(name)]))
        const smiths = tries("CAROL", id("SMITH"))
        return {said, smiths, before, after: JSON.stringify(row()), theirs: row("SMITH")}
    },
    then({said, smiths, before, after, theirs}) {
        Object.entries(said)
            .filter(([, text]) => text !== ",0")
            .map(([name, text]) => name + " " + text)
            .join() == ""
        after == before
        smiths.startsWith("Days before a warranty ends,")
        String(theirs.warrantyDays) == "9" || theirs.energyUseEnumId == "HeuPerDistance"
    }
})
