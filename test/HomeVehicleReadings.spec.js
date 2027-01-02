// What a person types of a vehicle's meter and of its fuel (plan/design-home-auto.md §7.2, §7.4; service/ironstone/home/VehiclePages.js, VehicleFuel.js, TypedNumbers.js, VehicleWords.js): numbers as people write them, what the
// form asks and when, a page that is older than the last change, two presses at once, the list of fuel with what was used, and the files of both. How the form shows that is VehicleForms in test/client.
// Bob organizes the Jones household and Carol is a member of it, who reads German. Run: ./moq test mr-home --spec HomeVehicleReadings
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HVR", call, login, signedInAgo})
const {id, rows, system, change} = kit
const {walk, has, hidden} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const {people, inAuto, store} = ec.resource.script("component://mr-home/test/HomeBelongingFixture.js").belongings(kit)
const V = "HomeAndAuto/Vehicles/"
const [METER, ENTRY] = ["mantle.product.maintenance.AssetMeter", "mantle.product.maintenance.AssetEnergyEntry"]
const at = {}
const lib = () => ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const today = () => ec.resource.script("component://mr-home/service/ironstone/home/Chores.js").todayIn(id("JONES"))
const day = days => lib().addDays(today(), days)
const thing = (assetName, classEnumId) => store("BOB", "store#Belonging", {assetName, classEnumId}).assetId
const read = (assetId, meterValue, days, more = {}) =>
    store("BOB", "record#AssetReading", {assetId, meterValue: String(meterValue), readingDay: day(days), ...more}).assetMeterId
const valuesOf = assetId =>
    rows(METER, {assetId})
        .map(row => Number(String(row.meterValue)))
        .sort((a, b) => a - b)
        .join()
const form = {asks: "none", isNewMeter: "N", reason: "", isBeforeReset: ""}
const reading = (go, assetId, meterValue, more = {}) =>
    go.post(V + "ReadingForm/save", {...form, assetId, meterValue, readingDay: day(0), ...more}).error || ""

spec({
    stepwise: true,
    setupSpec() {
        Object.assign(at, people())
        system(() => change("moqui.security.UserAccount", {userId: id("CAROL"), locale: "de"}))
        at.numbers = thing("Numbers", "AsClsPassengerVeh")
        at.car = thing("Car", "AsClsPassengerVeh")
        at.set = thing("Set back", "AsClsPassengerVeh")
        at.both = thing("Plug-in", "AsClsPassengerVeh")
    }
})

feature("a number is read as the person's language writes it, and one that is not clear is asked again and never guessed", {
    when() {
        return {
            bobs: visit("BOB", go =>
                ["1,200", "1300.5", "45,2", "1.2.3", "12,34", "about 9", "-5"].map(text => reading(go, at.numbers, text))
            ),
            carols: visit("CAROL", go => ["1.400", "1500,5", "1,600.5"].map(text => reading(go, at.numbers, text))),
            values: valuesOf(at.numbers)
        }
    },
    then({bobs, carols, values}) {
        bobs.slice(0, 2).join() == ","
        bobs[2].includes("45,2 is not clear as a number")
        bobs.slice(2).filter(error => !error).length == 0
        carols.slice(0, 2).join() == ","
        carols[2].length > 0
        values == "1200,1300.5,1400,1500.5"
    }
})

feature(
    "the form asks why a number does not go on, and whether it was read before the meter was set back, when that is so and at no other time",
    {
        when() {
            read(at.set, 100, -20)
            read(at.set, 5, -10, {reason: "A new odometer"})
            read(at.car, 20000, -30)
            read(at.car, 21000, -20)
            read(at.car, 5, -10, {reason: "A new odometer"})
            read(at.car, 900, -2)
            const count = rows(METER, {assetId: at.car}).length
            const asks = visit("BOB", go => {
                const of = (meterValue, days, more) =>
                    go.text(V + "asks", {assetId: at.car, meterValue, readingDay: day(days), isNewMeter: "N", ...more})
                return {
                    more: of("950", 0),
                    less: of("800", 0),
                    typing: [of("", 0), of("95x", 0)],
                    sameDay: of("300", -10, {assetId: at.set}),
                    before: of("20500", -25),
                    isNew: of("", 0, {isNewMeter: "Y"}),
                    unknown: of("950", 0, {assetId: "NONE"})
                }
            })
            return {...asks, isSame: rows(METER, {assetId: at.car}).length == count}
        },
        then({more, less, typing, sameDay, before, isNew, unknown, isSame}) {
            more == "none"
            less == "reason"
            typing.join() == "none,none"
            sameDay == "isBeforeReset"
            before == "none"
            isNew == "reason"
            unknown == "none"
            isSame
        }
    }
)

feature(
    "what the form did not ask, as somebody else wrote a reading while it was open, is said and asked for, and nothing is written until it is answered",
    {
        when() {
            return visit("BOB", go => {
                go.page(V + "ReadingForm", {assetId: at.car})
                const count = () => rows(METER, {assetId: at.car}).length
                const was = count()
                // the page of Bob asked nothing at 850, as it was read before 900 was there
                const old = reading(go, at.car, "850")
                const none = count() - was
                const empty = reading(go, at.car, "850", {asks: "reason"})
                const isNew = reading(go, at.car, "850", {isNewMeter: "Y", asks: "reason"})
                const answered = reading(go, at.car, "850", {asks: "reason", reason: "<b>Cluster</b> replaced"})
                // a client that does not ask the server as somebody types sends both, and is told what is needed
                const side =
                    go.post(V + "ReadingForm/save", {assetId: at.set, meterValue: "300", readingDay: day(-10)}).error || ""
                const sided = go.post(V + "ReadingForm/save", {
                    ...{assetId: at.set, meterValue: "300", readingDay: day(-10), isBeforeReset: "Y"}
                }).error
                return {
                    old,
                    none,
                    empty,
                    isNew,
                    answered,
                    side,
                    sided,
                    made: count() - was,
                    set: valuesOf(at.set),
                    list: go.page(V + "Readings", {assetId: at.car})
                }
            })
        },
        then({old, none, empty, isNew, answered, side, sided, made, set, list}) {
            old.includes("Type the number again")
            none == 0
            empty.length > 0 && !empty.includes("Type the number again")
            isNew.includes("Say why it does not go on")
            answered == ""
            side.length > 0
            !sided
            made == 1
            set == "5,100,300"
            has(list, "21,000 km", "850 km", "Meter reset") == "21,000 km,850 km,Meter reset"
        }
    }
)

feature(
    "a correction of what somebody else changed is told once with what it says now and then taken, and an old page takes nothing away",
    {
        when() {
            const readingId = read(at.numbers, 2000, 0)
            return visit("BOB", go => {
                const page = go.page(V + "ReadingForm", {assetId: at.numbers, readingId})
                const expectedRevision = hidden(page, "expectedRevision")
                at.other = system(() => {
                    const row = ec.entity.find(METER).condition({assetMeterId: readingId}).useCache(false).one()
                    row.set("meterValue", 2100)
                    row.update()
                    return true
                })
                login(id("BOB"), kit.PASSWORD)
                const ids = {assetId: at.numbers, readingId, expectedRevision}
                const [first, kept] = [reading(go, at.numbers, "2,050", ids), valuesOf(at.numbers)]
                const second = reading(go, at.numbers, "2,050", ids)
                const gone = go.post(V + "ReadingForm/remove", ids).error || ""
                return {asked: page, first, kept, second, gone, values: valuesOf(at.numbers)}
            })
        },
        then({asked, first, kept, second, gone, values}) {
            hidden(asked, "meterValue") == "2000"
            has(first, "It says now: 2,100 km", "send it once more") == "It says now: 2,100 km,send it once more"
            kept.endsWith("2100")
            second == ""
            gone.length > 0
            values.endsWith("2050")
        }
    }
)

feature(
    "fuel and charges are written once, each with its own unit and what was used between two that are full; the tab is called Charging where it was only ever charged",
    {
        when() {
            const fuel = (go, n, more) =>
                go.post(V + "FuelForm/save", {
                    ...{
                        ...form,
                        assetId: at.both,
                        pageOperationKey: "hvr-" + n,
                        readingDay: day(0),
                        quantityUomId: "VLIQ_L",
                        isFull: "Y"
                    },
                    ...more
                }).error || ""
            const tabs = () =>
                inAuto("BOB", () => {
                    const {showsFuel, showsCharging} = ec.resource
                        .script("component://mr-home/service/ironstone/home/VehiclePages.js")
                        .vehicleOf(at.both)
                    return [showsFuel, showsCharging].join()
                })
            const charge = {
                energyTypeEnumId: "AenElectric",
                quantity: "30",
                meterValue: "1000",
                chargeBefore: "20",
                chargeAfter: "80"
            }
            const charged = visit("BOB", go => [
                fuel(go, 1, charge),
                fuel(go, 1, charge),
                fuel(go, 2, {...charge, quantity: "20,5"})
            ])
            const onlyCharged = tabs()
            const fueled = visit("BOB", go => [
                fuel(go, 3, {energyTypeEnumId: "AenGasoline", quantity: "40", meterValue: "1100", chargeBefore: "20"}),
                fuel(go, 4, {energyTypeEnumId: "AenGasoline", quantity: "30", meterValue: "1,600"}),
                fuel(go, 5, {energyTypeEnumId: "AenGasoline", quantity: "33", meterValue: "2,150"}),
                fuel(go, 6, {energyTypeEnumId: "AenGasoline", quantity: "10", meterValue: "900"}),
                fuel(go, 7, {energyTypeEnumId: "AenGasoline", quantity: "10", meterValue: "2,151", chargeBefore: "many"})
            ])
            return {
                ...{charged, onlyCharged, both: tabs(), fueled},
                page: visit("BOB", go => go.page(V + "VehicleDetail/Fuel", {assetId: at.both})),
                file: visit("SAM", go => go.file(V + "VehicleDetail/Fuel", {assetId: at.both}))
            }
        },
        then({charged, onlyCharged, both, fueled, page, file}) {
            charged.slice(0, 2).join() == ","
            charged[2].includes("20,5 is not clear as a number")
            rows(ENTRY, {assetId: at.both, energyTypeEnumId: "AenElectric"}).length == 1
            onlyCharged == "false,true"
            both == "true,false"
            fueled.slice(0, 3).join() == ",,"
            // less than it read on that day needs its reason, and was not asked for
            fueled[3].includes("Type the number again")
            // of fuel a charge is no field that the form shows, and is not read
            fueled[4] == ""
            rows(ENTRY, {assetId: at.both, energyTypeEnumId: "AenGasoline"}).filter(row => row.chargeBefore != null).length == 0
            has(page, "30 kWh", "from 20% to 80%", "6.0 L/100 km", '"name":"chart"', "over 1,051 km") ==
                '30 kWh,from 20% to 80%,6.0 L/100 km,"name":"chart",over 1,051 km'
            file.split("\n").filter(Boolean).length == 6
        }
    }
)

feature("the files have the household's units with a date for a day, whatever each was written down in", {
    when() {
        const old = thing("Old car", "AsClsPassengerVeh")
        read(old, 100, -3)
        store("BOB", "store#AssetEnergyEntry", {
            ...{
                assetId: old,
                energyTypeEnumId: "AenDiesel",
                quantity: "10",
                quantityUomId: "VLIQ_L",
                isFull: "Y",
                meterValue: "1000"
            },
            ...{entryDay: day(-2), operationKey: "hvr-old"}
        })
        read(old, 7, -1, {reason: "A new one"})
        // the household goes over to miles and gallons
        system(() =>
            change("mantle.party.HouseholdProfile", {organizationPartyId: id("JONES"), unitSystemEnumId: "HusUsCustomary"})
        )
        return visit("SAM", go => ({
            readings: go.file(V + "Readings", {assetId: old}),
            fuel: go.file(V + "VehicleDetail/Fuel", {assetId: old})
        }))
    },
    then({readings, fuel}) {
        readings.includes(day(-2) + ",Odometer,621.371,mi,Written down with fuel or a charge")
        readings.includes(day(-3) + ",Odometer,62.137,mi,")
        readings.includes("Meter reset")
        fuel.includes(day(-2) + ",Diesel,2.642,gal,621.371,mi,,,Yes,No,,")
    }
})

feature("the readings of a vehicle that was sold are there to be read, and nobody changes one", {
    when() {
        const assetId = thing("Sold car", "AsClsPassengerVeh")
        store("BOB", "record#AssetReading", {assetId, meterValue: "900"})
        const list = () =>
            visit("BOB", go => has(go.page(V + "Readings", {assetId}), "900 ", "Change", "Take away", "Add reading"))
        const before = list()
        const {revision} = inAuto("BOB", () =>
            ec.service.sync().name("mantle.product.BelongingServices.get#Belonging").parameters({assetId}).call()
        ).belonging
        store("BOB", "retire#Belonging", {assetId, endReasonEnumId: "AerSold", expectedRevision: revision})
        return {before, after: list()}
    },
    then({before, after}) {
        before == "900 ,Change,Take away,Add reading"
        after == "900 "
    }
})
