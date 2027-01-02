// The pages of the household's vehicles (plan/design-home-auto.md §7.4; screen/HomeAndAuto/Vehicles/, service/ironstone/home/VehiclePages.js): the cards, the page of one with its tabs, that a vehicle opens there
// from everywhere and any other thing at its own page, how one is added, and who sees and changes what, with the ids of others in every address. The forms of readings and fuel are in HomeVehicleReadings, the papers
// in HomeVehiclePapers. Bob organizes the Jones household, Carol is a member of it and organizes the Smiths', Sam is a child with Home & Auto, Leo one with Chores alone, Gus a guest, Eve one who left, Pat is of no
// household, and Ada runs the server and has no organization. Run: ./moq test mr-home --spec HomeVehicles
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HVC", call, login, signedInAgo})
const {id, rows, system, as, person, joins, memberId, make} = kit
const {walk, has, hidden} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const {people, inAuto, store, code, photo} = ec.resource
    .script("component://mr-home/test/HomeBelongingFixture.js")
    .belongings(kit)
const lib = () => ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const vehicles = () => ec.resource.script("component://mr-home/service/ironstone/home/VehiclePages.js")
const belongings = () => ec.resource.script("component://mr-home/service/ironstone/home/BelongingPages.js")
const today = () => ec.resource.script("component://mr-home/service/ironstone/home/Chores.js").todayIn(id("JONES"))
const V = "HomeAndAuto/Vehicles/"
const D = V + "VehicleDetail/"
const B = "HomeAndAuto/Belongings/"
const MANTLE = "mantle.product.maintenance."
const at = {}
const messageOf = out => Array.from(out.messageInfos || [], row => row.message).pop() || ""
// what of a person's own a page shows: the plate, the driver, a paper's number, the price
const SECRETS = ["Red <b> car", "HVC 77", "HVCPOLICY", "18,500", "24,680"]

spec({
    stepwise: true,
    setupSpec() {
        Object.assign(at, people())
        system(() => {
            person("EVE", true)
            joins("EVE", "JONES", "Member", "MEMBER")
            make("mantle.party.Party", {partyId: id("INSURER"), partyTypeEnumId: "PtyOrganization", ownerPartyId: id("JONES")})
            make("mantle.party.Organization", {partyId: id("INSURER"), organizationName: "HVC Insurance"})
        })
        as("BOB", "ironstone.home.PeopleServices.end#Person", {
            householdPartyId: id("JONES"),
            householdMemberId: memberId("EVE", "JONES"),
            endReason: "She moved"
        })
        const thing = (assetName, more, name = "BOB", home) => store(name, "store#Belonging", {assetName, ...more}, home).assetId
        at.car = thing("Red <b> car", {
            classEnumId: "AsClsPassengerVeh",
            licensePlate: "HVC 77",
            vin: "HVCVIN",
            operatorPartyId: id("CAROL"),
            facilityId: at.garage,
            acquireCost: "18500",
            acquireCostUomId: "USD"
        })
        at.bike = thing("Blue bicycle", {classEnumId: "AsClsBicycle"})
        at.oven = thing("Oven", {classEnumId: "AsClsAppliance"})
        at.theirs = thing("The Smiths' van", {classEnumId: "AsClsTruck"}, "CAROL", "SMITH")
        at.reading = store("BOB", "record#AssetReading", {assetId: at.car, meterValue: "24680"}).assetMeterId
        at.fuel = store("BOB", "store#AssetEnergyEntry", {
            ...{assetId: at.car, energyTypeEnumId: "AenGasoline", quantity: "40", quantityUomId: "VLIQ_L", isFull: "Y"},
            operationKey: "hvc-1"
        }).assetEnergyEntryId
        at.paper = store("BOB", "store#AssetPaper", {
            ...{assetId: at.car, registrationTypeEnumId: "ArtInsurance", registrationNumber: "HVCPOLICY"},
            ...{thruDay: lib().addDays(today(), 12), paperFile: photo("policy.png"), operationKey: "hvc-2"}
        }).assetRegSeqId
        store("BOB", "ironstone.home.RepairServices.report#Problem", {assetId: at.car, summary: "The horn is silent"})
    }
})

feature("the cards say what each reads and what comes next, to a child too, who adds nothing; each household has its own", {
    when() {
        const cards = name => visit(name, go => go.page(V + "Find"))
        return {
            bobs: cards("BOB"),
            sams: cards("SAM"),
            menu: inAuto("SAM", () => vehicles().hasAny()),
            smiths: inAuto("CAROL", () => vehicles().hasAny(), "SMITH"),
            jones: visit("CAROL", go => go.page(V + "Find"), id("SMITH"))
        }
    },
    then({bobs, sams, menu, smiths, jones}) {
        has(bobs, "Red <b> car", "Car · HVC 77", "24,680 km · Today", "Insurance: It ends on", "Blue bicycle", "Add a vehicle") ==
            "Red <b> car,Car · HVC 77,24,680 km · Today,Insurance: It ends on,Blue bicycle,Add a vehicle"
        !bobs.includes("Oven")
        // the paper is told above them, with Renew for who may
        has(bobs, "Papers that end soon", "Renew") == "Papers that end soon,Renew"
        has(sams, "24,680 km", "Papers that end soon", "Renew", "Add a vehicle") == "24,680 km,Papers that end soon"
        menu == true
        smiths == true
        has(jones, "The Smiths' van", "Red <b> car", "HVC 77") == "The Smiths' van"
    }
})

feature(
    "the page of a vehicle says how it is now and has its tabs; one without a meter has no reading and no fuel, and what it cost is for who may see that alone",
    {
        when() {
            const tabs = (name, assetId) =>
                inAuto(name, () => {
                    const page = vehicles().vehicleOf(assetId)
                    return ["mayRead", "showsFuel", "showsCharging", "seesValue", "mayEdit"].filter(key => page[key]).join()
                })
            return {
                tabs: [tabs("BOB", at.car), tabs("SAM", at.car), tabs("BOB", at.bike)],
                bobs: visit("BOB", go => ({
                    head: go.page(V + "VehicleDetail", {assetId: at.car}),
                    now: go.page(D + "Now", {assetId: at.car}),
                    value: go.page(D + "Value", {assetId: at.car}),
                    about: go.page(D + "About", {assetId: at.car}),
                    bike: go.page(D + "Now", {assetId: at.bike}),
                    noFuel: go.page(V + "FuelForm", {assetId: at.bike}),
                    past: go.page(D + "History", {assetId: at.car})
                })),
                sams: visit("SAM", go => ({
                    value: go.page(D + "Value", {assetId: at.car}),
                    papers: go.page(D + "Papers", {assetId: at.car}),
                    service: go.page(D + "Service", {assetId: at.car}),
                    head: go.page(V + "VehicleDetail", {assetId: at.car, lastStandalone: "-2"})
                }))
            }
        },
        then({tabs, bobs, sams}) {
            tabs[0] == "mayRead,showsFuel,seesValue,mayEdit"
            tabs[1] == "showsFuel"
            tabs[2] == "seesValue,mayEdit"
            has(bobs.now, "24,680 km", "Insurance", "The horn is silent", "All readings") ==
                "24,680 km,Insurance,The horn is silent,All readings"
            has(bobs.value, "$18,500.00") == "$18,500.00"
            // the price is there and not twice
            has(bobs.about, "HVC 77", "HVCVIN", "CAROL Jones", "18,500") == "HVC 77,HVCVIN,CAROL Jones"
            has(bobs.bike, "Nothing is due", "Odometer", "All readings") == "Nothing is due"
            has(bobs.noFuel, "It has no meter to read", "How much?") == "It has no meter to read"
            // each once: what was read with the fuel is told with it
            has(bobs.past, "Gasoline: 40 L · Full", "Odometer: 24,680 km", "Insurance was written down · HVCPOLICY") ==
                "Gasoline: 40 L · Full,Odometer: 24,680 km,Insurance was written down · HVCPOLICY"
            !sams.value.includes("18,500")
            // a child changes no vehicle and adds a chore for it
            has(sams.head, "Add a chore for this", "No longer ours", "Edit", "Add reading") == "Add a chore for this"
            has(sams.papers, "HVCPOLICY", "policy.png", "Renew", "Take away", "Add a paper") == "HVCPOLICY,policy.png"
        }
    }
)

feature(
    "a vehicle opens at its page from every address of a thing, at the tab that was asked for, and another thing at its own",
    {
        when() {
            const scanned = ["thing:" + at.car, "thing:" + at.oven].map(key =>
                inAuto("BOB", () => String(belongings().pageOf(key).isVehicle))
            )
            const found = inAuto("BOB", () =>
                ec.service.sync().name("ironstone.home.HomeAutoServices.search#Found").parameters({text: "car", limit: 20}).call()
            ).rows
            const was = revision(at.car)
            return visit("BOB", go => {
                go.page(V + "Find")
                const leads = (path, assetId) => {
                    // as a terminal is sent on; the shell is by the same call
                    const [to] = go.headers(path, {assetId}, "Location")
                    return to
                        ? to
                              .replace(/^.*\/HomeAndAuto\//, "")
                              .replace(/[?].*assetId=/, " ")
                              .replace(/&.*$/, "")
                        : "stays"
                }
                return {
                    scanned,
                    found: Array.from(found, row => [row.subtitle, row.url.includes("Vehicles/VehicleDetail")].join()),
                    car: ["", "/About", "/Repairs", "/Files", "/History"].map(tab => leads(B + "BelongingDetail" + tab, at.car)),
                    oven: [
                        leads(B + "BelongingDetail", at.oven),
                        leads(V + "VehicleDetail", at.oven),
                        leads(D + "Service", at.oven)
                    ],
                    stays: leads(D + "Papers", at.car),
                    // a button of the page of a thing still does what it does, as a page that was open before it was a vehicle sends it
                    moved: messageOf(
                        go.post(B + "BelongingDetail/move", {
                            assetId: at.car,
                            revisions: JSON.stringify({[at.car]: was}),
                            toFacilityId: at.attic
                        })
                    )
                }
            })
        },
        then({car, oven, stays, scanned, found, moved}) {
            car[0] == "Vehicles/VehicleDetail/Now " + at.car
            car[1] == "Vehicles/VehicleDetail/Now " + at.car
            car[2] == "Vehicles/VehicleDetail/Service " + at.car
            car[3] == "Vehicles/VehicleDetail/Files " + at.car
            car[4] == "Vehicles/VehicleDetail/History " + at.car
            oven[0] == "stays"
            oven[1] == "Belongings/BelongingDetail/About " + at.oven
            oven[2] == "Belongings/BelongingDetail/Repairs " + at.oven
            stays == "stays"
            scanned.join() == "true,false"
            found[0] == "Vehicle · Garage,true"
            moved.length > 0
            rows("mantle.product.asset.Asset", {assetId: at.car})[0].facilityId == at.attic
        }
    }
)
const revision = (assetId, name = "BOB") =>
    inAuto(name, () => ec.service.sync().name("mantle.product.BelongingServices.get#Belonging").parameters({assetId}).call())
        .belonging.revision

feature(
    "a vehicle is added with a name and a kind, and its kind says what it counts; one that is an ordinary thing first becomes one in its form",
    {
        when() {
            return visit("BOB", go => {
                const add = values => {
                    const out = go.post(V + "VehicleForm/add", {pageOperationKey: "hvc-add", meterUomId: "byKind", ...values})
                    return {
                        error: out.error || "",
                        to: (out.screenPathList || []).slice(-2).join("/"),
                        assetId: out.screenParameters?.assetId
                    }
                }
                // a terminal is told where it goes once it has asked for a page
                go.page(V + "VehicleForm")
                const noKind = add({assetName: "HVC nothing"})
                const made = add({
                    assetName: "HVC moped",
                    classEnumId: "AsClsMotorcycle",
                    licensePlate: "M 1",
                    operatorPartyId: id("SAM")
                })
                const twice = add({
                    assetName: "HVC moped",
                    classEnumId: "AsClsMotorcycle",
                    licensePlate: "M 1",
                    operatorPartyId: id("SAM")
                })
                const stranger = add({
                    pageOperationKey: "hvc-add2",
                    assetName: "HVC taxi",
                    classEnumId: "AsClsPassengerVeh",
                    operatorPartyId: id("PAT")
                })
                const form = go.page(B + "BelongingForm", {assetId: at.oven})
                const turned = go.post(B + "BelongingForm/save", {
                    ...{
                        assetId: at.oven,
                        expectedRevision: hidden(form, "expectedRevision"),
                        assetName: "Mower",
                        classEnumId: "AsClsTractor"
                    },
                    ...{meterUomId: "TF_hr", licensePlate: ""}
                })
                return {
                    ...{noKind, made, twice, stranger, form, turned: turned.error || ""},
                    mower: go.page(D + "Now", {assetId: at.oven}),
                    moped: inAuto("BOB", () => vehicles().vehicleOf(made.assetId))
                }
            })
        },
        then({noKind, made, twice, stranger, form, turned, mower, moped}) {
            noKind.error.includes("Choose what kind of vehicle it is")
            made.error == "" && made.to == "VehicleDetail/Now"
            twice.assetId == made.assetId
            rows("mantle.product.asset.Asset", {assetName: "HVC moped"}).length == 1
            moped.thing.operatorPartyId == id("SAM") && moped.mayRead == true
            stranger.error.length > 0
            !rows("mantle.product.asset.AssetPartyAssignment", {partyId: id("PAT")}).length
            has(form, "License plate", "As such a vehicle has it") == "License plate,As such a vehicle has it"
            turned == ""
            has(mower, "Motor Time Meter", "Not read yet") == "Motor Time Meter,Not read yet"
        }
    }
)

feature("nobody else reads a word of a vehicle, and nobody but who may edit changes one, by whatever id and address they ask", {
    when() {
        const ids = {
            assetId: at.car,
            readingId: at.reading,
            entryId: at.fuel,
            paperId: at.paper,
            renewsId: "",
            expectedRevision: "0",
            asOf: "x"
        }
        const READS = [
            ...["Find", "VehicleForm", "ReadingForm", "Readings", "FuelForm", "PaperForm"].map(page => V + page),
            ...["Now", "Service", "Fuel", "Papers", "About", "Files", "Value", "History"].map(tab => D + tab)
        ]
        const ACTS = [
            ["ReadingForm/save", {meterValue: "99999", readingId: ""}],
            ["ReadingForm/save", {meterValue: "99999"}],
            ["ReadingForm/remove", {}],
            ["FuelForm/save", {energyTypeEnumId: "AenGasoline", quantity: "1", quantityUomId: "VLIQ_L", entryId: ""}],
            ["FuelForm/save", {energyTypeEnumId: "AenGasoline", quantity: "1", quantityUomId: "VLIQ_L"}],
            ["FuelForm/remove", {}],
            ["PaperForm/save", {registrationTypeEnumId: "ArtOther", registrationNumber: "HACK", paperId: ""}],
            ["PaperForm/save", {registrationTypeEnumId: "ArtOther", registrationNumber: "HACK"}],
            ["PaperForm/end", {}],
            ["PaperForm/remove", {}],
            ["VehicleForm/add", {assetName: "HACK", classEnumId: "AsClsTruck"}],
            ["VehicleDetail/leave", {endReasonEnumId: "AerSold"}]
        ]
        const before = state()
        const tries = (name, home) =>
            visit(
                name,
                go => ({
                    reads: READS.flatMap(path => {
                        const said = go.page(path, ids)
                        return SECRETS.filter(secret => said.includes(secret)).map(secret => path + ": " + secret)
                    }).join(" | "),
                    lists: [go.file(V + "Readings", ids), go.file(D + "Fuel", ids)]
                        .map(file => /24680|Gasoline/.test(file))
                        .join(),
                    asks: go.text(V + "asks", {...ids, meterValue: "1"}),
                    contacts: JSON.stringify(go.json(V + "contacts", {term: ""})),
                    acts: ACTS.filter(([path, more]) => !go.post(V + path, {...ids, ...more}).error)
                        .map(([path]) => path)
                        .join()
                }),
                home
            )
        const others = Object.fromEntries(["GUS", "LEO", "PAT", "ADA", "EVE"].map(name => [name, tries(name)]))
        others.smiths = tries("CAROL", id("SMITH"))
        others.noHome = tries("PAT", null)
        others.adaNoHome = tries("ADA", null)
        const sams = tries("SAM")
        const bobs = visit("BOB", go => JSON.stringify(go.json(V + "contacts", {term: ""})))
        // who reads it all at home reads nothing of it from work
        others.atWork = tries("BOB", id("CONSULTING"))
        return {before, after: state(), others, sams, bobs}
    },
    then({before, after, others, sams, bobs}) {
        Object.entries(others)
            .filter(([, said]) => said.reads)
            .map(([name, said]) => name + " " + said.reads)
            .join() == ""
        Object.entries(others)
            .filter(([, said]) => said.lists !== "false,false")
            .map(([name]) => name)
            .join() == ""
        // the Smiths have one more, of their own
        Object.entries(others)
            .filter(([, said]) => said.acts)
            .map(([name, said]) => name + " " + said.acts)
            .join() == "smiths VehicleForm/add"
        Object.entries(others)
            .filter(([, said]) => /reason|isBeforeReset/.test(said.asks) || /value/.test(said.contacts))
            .map(([name]) => name)
            .join() == ""
        // a child reads what is at home and no price, and changes nothing
        sams.acts == ""
        sams.asks == "none"
        sams.contacts == "[]"
        bobs.includes("HVC Insurance") == true
        !sams.reads.includes("18,500")
        sams.reads.includes("HVCPOLICY")
        after == before
    }
})
// what the vehicle has in the database, as one text
const state = () =>
    JSON.stringify(
        ["AssetMeter", "AssetEnergyEntry", "AssetRegistration"]
            .map(name => rows(MANTLE + name, {assetId: at.car}).map(row => String(row.lastUpdatedStamp)))
            .concat(rows("mantle.product.asset.Asset", {assetName: "HACK", ownerPartyId: id("JONES")}).length)
    )
