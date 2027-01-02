// Chores without Home & Auto (plan/design-home-auto.md §11, §14): Leo, a child of Jones Household with Chores alone, adds, does, moves, swaps and edits chores, one of them for the family's car, in a household
// that has every kind of record of Home & Auto: places with contacts, boxes, things with a warranty and a price, a car with readings, fuel, papers, files and photos, repairs, and what is set. Nothing of it
// reaches them or Gus, a guest on one chore, by page, menu, count, link, choice, search, notice, file, map, address or service call. What a chore is about is its name, as its own words are, and no more.
// Each step is a page or an act of a page as that person's browser asks for it. Everything of Home & Auto has Heron in its name, and the car of the chore Osprey.
// Run: ./moq accept mr-home --spec ChoresOnlyWalk
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HZW", call, login, signedInAgo})
const {id, rows, system, make, change} = kit
const {walk, has, hidden} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const JONES = id("JONES")
const {visit, named, furnish} = walk({...kit, login, logout, call, home: JONES})
const {people, inAuto, store, photo, ASSET, BOX} = ec.resource
    .script("component://mr-home/test/HomeBelongingFixture.js")
    .belongings(kit)
const lib = () => ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const today = () => ec.resource.script("component://mr-home/service/ironstone/home/Chores.js").todayIn(JONES)
const day = days => lib().addDays(today(), days)
const [CHORE, FACILITY, PARTY] = ["mantle.work.chore.Chore", "mantle.facility.Facility", "mantle.party.Party"]
const [REQUEST, WORK] = ["mantle.request.Request", "mantle.work.effort.WorkEffort"]
const MAINTENANCE = "mantle.product.maintenance."
const B = "mantle.product.BelongingServices."
const P = "mantle.facility.PlaceServices."
const R = "ironstone.home.RepairServices."
const [CAT, BINS, WASH, DESK] = ["Feed the cat", "Take out the bins", "Wash it inside", "Tidy the desk"]
const at = {}
// all that one of them was shown, a page or an answer each, with where it came from
const shown = {LEO: [], GUS: []}
const keep = (name, where, said) => (shown[name].push([where, typeof said === "string" ? said : JSON.stringify(said)]), said)
const timesOf = choreId => rows(CHORE + "Occurrence", {choreId})
const openOf = choreId => timesOf(choreId).find(row => !row.outcomeEnumId)?.workEffortId
const choreOf = choreName => rows(CHORE, {choreName, organizationPartyId: JONES})[0]
let press = 0
const pressed = (go, name, values) =>
    go.post("Chores/MyChores/" + name, {...values, pageOperationKey: "HZW" + ++press}).error || ""
// a page of what was looked for, without the words that were typed, which it says back
const without = (text, said) => (typeof said === "string" ? said : JSON.stringify(said)).split(text).join("")
// every row that there is of Home & Auto, as one text: what nobody may have changed
const state = () =>
    JSON.stringify(
        [
            [ASSET, {ownerPartyId: JONES}],
            [FACILITY, {ownerPartyId: JONES}],
            [BOX, {ownerPartyId: JONES}],
            [REQUEST, {organizationPartyId: JONES}],
            ...["AssetMeter", "AssetEnergyEntry", "AssetRegistration"].map(name => [MAINTENANCE + name, {assetId: at.car}]),
            ["ironstone.home.HomeAutoSettings", {organizationPartyId: JONES}]
        ].map(([entity, conditions]) =>
            rows(entity, conditions)
                .map(row => JSON.stringify(row.getMap ? row.getMap() : row))
                .sort()
        )
    )

spec({
    stepwise: true,
    setupSpec() {
        Object.assign(at, people())
        furnish("BOB", JONES)
        system(() => {
            named({BOB: "Bob Jones", CAROL: "Carol Jones", SAM: "Sam Jones", LEO: "Leo Jones", GUS: "Gus Gray"})
            make(PARTY, {partyId: id("PLUMBER"), partyTypeEnumId: "PtyOrganization", ownerPartyId: JONES})
            make("mantle.party.Organization", {partyId: id("PLUMBER"), organizationName: "Pipes and Sons"})
            change(FACILITY, {facilityId: at.garage, facilityName: "Osprey garage"})
            change(FACILITY, {facilityId: at.attic, facilityName: "Heron attic"})
        })
        at.box = store("BOB", "store#Box", {boxName: "Heron box", facilityId: at.attic, photoFile: photo("box.png")}).containerId
        const thing = (assetName, more) => store("BOB", "store#Belonging", {assetName, ...more}).assetId
        at.lamp = thing("Heron lamp", {
            ...{containerId: at.box, warrantyThruDate: day(20), acquireCost: "349.50", acquireCostUomId: "USD"},
            ...{serialNumber: "HZW-7781", photoFile: photo("lamp.png")}
        })
        at.car = thing("Osprey", {
            ...{
                classEnumId: "AsClsPassengerVeh",
                facilityId: at.garage,
                licensePlate: "HERON 7",
                vin: "HZWVIN",
                operatorPartyId: id("LEO")
            },
            photoFile: photo("car.png")
        })
        at.reading = store("BOB", "record#AssetReading", {assetId: at.car, meterValue: "76543", readingDay: day(-3)}).assetMeterId
        at.fuel = store("BOB", "store#AssetEnergyEntry", {
            ...{assetId: at.car, energyTypeEnumId: "AenGasoline", quantity: "43", quantityUomId: "VLIQ_L", isFull: "Y"},
            ...{meterValue: "76611", operationKey: "hzw-1"}
        }).assetEnergyEntryId
        at.paper = store("BOB", "store#AssetPaper", {
            ...{assetId: at.car, registrationTypeEnumId: "ArtInsurance", registrationNumber: "HERONPOLICY", thruDay: day(0)},
            ...{paperFile: photo("policy.png"), operationKey: "hzw-2"}
        }).assetRegSeqId
        store("BOB", "ironstone.home.HomeAutoServices.store#PlaceContact", {
            ...{facilityId: at.garage, partyId: id("PLUMBER"), forWhat: "Heron pipes"}
        })
        at.request = store("BOB", R + "report#Problem", {
            ...{assetId: at.car, summary: "Heron light is dark", urgency: "now", photoFile: photo("light.png")}
        }).requestId
        const leak = store("BOB", R + "report#Problem", {facilityId: at.attic, summary: "Heron leak"})
        at.work = store("BOB", R + "take#Repair", {
            requestId: leak.requestId,
            expectedRevision: leak.revision,
            who: "me"
        }).workEffortId
        store("BOB", "ironstone.home.HomeAutoServices.store#Settings", {
            paperDays: "45",
            warrantyDays: "50",
            expectedRevision: "0"
        })
        const chore = (choreName, to, more) =>
            store("BOB", "mantle.work.ChoreServices.store#Chore", {
                ...{choreName, scheduleEnumId: "ChsDays", firstDueDate: day(0), rrule: "FREQ=DAILY", passedEnumId: "ChpStays"},
                ...{assignmentEnumId: "ChaOne", partyIdList: [id(to)]},
                ...more
            }).choreId
        // the chore for the car, of Leo, and one of Gus
        at.wash = chore(WASH, "LEO", {assetId: at.car, facilityId: at.garage})
        at.guests = chore("Water the plants", "GUS", {})
    }
})

feature("Leo adds, does, moves, swaps and edits chores, also that for the car, which keeps what it is about", {
    when() {
        const daily = {scheduleEnumId: "ChsDays", repeat: "day", firstDueDate: day(0), passedEnumId: "ChpStays"}
        return visit("LEO", go => {
            const save = (choreName, more = {}) =>
                keep(
                    "LEO",
                    "save",
                    go.post("Chores/ChoreForm/save", {
                        choreName,
                        who: id("LEO"),
                        ...daily,
                        pageOperationKey: "HZW " + choreName,
                        ...more
                    })
                ).error || ""
            keep("LEO", "form", go.page("Chores/ChoreForm"))
            const form = keep("LEO", "form of the car's", go.page("Chores/ChoreForm", {choreId: at.wash}))
            const added = [CAT, BINS, DESK].map(name => save(name))
            const open = name => openOf(choreOf(name).choreId)
            const done = pressed(go, "complete", {workEffortId: open(CAT)})
            const moved = pressed(go, "move", {workEffortId: open(BINS), dueDate: day(5)})
            const asked = pressed(go, "ask", {workEffortId: open(DESK), helpKindEnumId: "WhkSwap", askedPartyId: id("SAM")})
            const edited = save("Wash it outside", {
                ...{choreId: at.wash, expectedRevision: hidden(form, "expectedRevision"), pageOperationKey: ""}
            })
            const washed = pressed(go, "complete", {workEffortId: openOf(at.wash)})
            return {added, done, moved, asked, edited, washed}
        })
    },
    then(it) {
        it.added.join("") == ""
        it.done + it.moved + it.asked == ""
        it.edited == ""
        it.washed == ""
        timesOf(choreOf(CAT).choreId).filter(row => row.outcomeEnumId === "ChoDone").length == 1
        lib().calendarDateText(timesOf(choreOf(BINS).choreId)[0].movedDate) == day(5)
        const {choreName, assetId, facilityId} = rows(CHORE, {choreId: at.wash})[0]
        choreName == "Wash it outside" && assetId == at.car && facilityId == at.garage
        timesOf(at.wash).filter(row => row.outcomeEnumId === "ChoDone").length == 1
    }
})

feature(
    "no page, menu, count, search or choice that they have says a word of Home & Auto, and a chore for the car says the car's name and no address",
    {
        when() {
            const walks = (name, pages) =>
                visit(name, go => {
                    for (const path of ["", "/AppList"]) keep(name, "apps" + path, go.page("/apps" + path, {}))
                    for (const [path, values] of pages) keep(name, path, go.page(path, values))
                    for (const text of ["heron", "osprey", "HZW-7781", "76543"]) {
                        keep(name, "palette " + text, without(text, go.json("/shellSearch", {text, limit: 20})))
                        keep(name, "search " + text, without(text, go.page("Today/Search", {q: text})))
                    }
                    keep(name, "day", go.json("Today/Home/day"))
                    keep(name, "household's day", go.json("Today/Home/day", {view: "household"}))
                    for (const choice of ["place", "thing"])
                        keep(
                            name,
                            "choice " + choice,
                            go.json("Chores/ChoreForm/resources", {choice, term: "", selected: at.car})
                        )
                    keep(name, "data", go.json("/menuData/apps/Chores", {}))
                })
            walks("LEO", [
                ...["MyChores", "Everyone", "Find", "Ideas", "ChoreForm"].map(page => ["Chores/" + page, {}]),
                ["Chores/ChoreDetail", {choreId: at.wash}],
                ["Chores/ChoreForm", {choreId: at.wash}],
                ["Chores/ChoreForm", {forAssetId: at.car, forFacilityId: at.garage}],
                ["Today/Home", {}],
                ["HomeCommons/Calendar", {}],
                ["Household", {}]
            ])
            walks("GUS", [
                ["Chores/MyChores", {}],
                ["Chores/ChoreDetail", {choreId: at.guests}],
                ["Chores/ChoreDetail", {choreId: at.wash}],
                ["Today/Home", {}]
            ])
            const notices = name =>
                rows("moqui.security.user.NotificationMessageUser", {userId: id(name)}).map(row =>
                    JSON.stringify(
                        rows("moqui.security.user.NotificationMessage", {notificationMessageId: row.notificationMessageId})[0]
                    )
                )
            for (const name of ["LEO", "GUS"]) keep(name, "notices", notices(name).join(" "))
            const counts = name => {
                const {today, overdue} = inAuto(
                    name,
                    () => ec.service.sync().name("ironstone.home.TodayServices.get#ShellCounts").call().counts,
                    "JONES",
                    "Today"
                )
                return [today, overdue].join("-")
            }
            const met = (name, pattern) =>
                shown[name].filter(([, said]) => pattern.test(said)).map(([where, said]) => where + ": " + pattern.exec(said)[0])
            return {
                marks: ["LEO", "GUS"].flatMap(name =>
                    met(name, /heron|lamp|attic|leak|light is dark|HZW-7781|HZWVIN|76,?543|76,?611|349\.5|policy\.png/i)
                ),
                // what was searched for is said back on the page of the search
                links: ["LEO", "GUS"].flatMap(name => met(name, /HomeAndAuto\/|Home &(amp;)? Auto/)),
                ids: met(
                    "LEO",
                    new RegExp(`"(assetId|facilityId|containerId)":"?(${at.car}|${at.garage}|${at.lamp}|${at.box})\\b`)
                ),
                osprey: [...new Set(met("LEO", /Osprey/).map(text => text.split(":")[0]))],
                guestsOsprey: met("GUS", /Osprey/),
                counts: [counts("LEO"), counts("GUS")],
                // each page that they have was there to be read
                refused: Object.entries(shown).flatMap(([name, list]) =>
                    list.filter(([, said]) => said.startsWith("error: ")).map(([where]) => name + " " + where)
                )
            }
        },
        then({marks, links, ids, osprey, guestsOsprey, counts, refused}) {
            marks.join(" | ") == ""
            links.join(" | ") == ""
            ids.join(" | ") == ""
            // the pages of the chore for the car alone
            osprey.join() == "Chores/MyChores,Chores/Everyone,Chores/ChoreDetail"
            guestsOsprey.join(" | ") == ""
            // the swap that Leo asked for, and the plants: neither the paper that ends today, which is the driver's, nor a repair
            counts.join() == "1-0,1-0"
            refused.join() == ""
        }
    }
)

feature(
    "no address of Home & Auto, file, map or service call answers them, with the ids of every record, and nothing of it is another after",
    {
        when() {
            const ids = {
                ...{assetId: at.car, facilityId: at.garage, containerId: at.box, requestId: at.request, readingId: at.reading},
                ...{entryId: at.fuel, paperId: at.paper, expectedRevision: "0"}
            }
            const before = state()
            const A = "HomeAndAuto/"
            const READS = [
                ...[
                    "Home",
                    "Settings",
                    "Places/Find",
                    "Places/PlaceDetail/Here",
                    "Places/PlaceDetail/Details",
                    "Places/PlaceForm"
                ],
                ...[
                    "Belongings/Find",
                    "Belongings/Boxes",
                    "Belongings/BoxDetail",
                    "Belongings/BelongingDetail",
                    "Belongings/BelongingForm",
                    "Belongings/Add"
                ],
                ...[
                    "Repairs/Find",
                    "Repairs/RepairDetail",
                    "Repairs/ReportProblem",
                    "Vehicles/Find",
                    "Vehicles/Readings",
                    "Vehicles/VehicleForm"
                ],
                ...["Vehicles/ReadingForm", "Vehicles/FuelForm", "Vehicles/PaperForm"],
                ...["Now", "Service", "Fuel", "Papers", "About", "Files", "Value", "History"].map(
                    tab => "Vehicles/VehicleDetail/" + tab
                )
            ]
            const ACTS = [
                ["Vehicles/ReadingForm/save", {meterValue: "80000", readingId: ""}],
                [
                    "Vehicles/FuelForm/save",
                    {energyTypeEnumId: "AenGasoline", quantity: "1", quantityUomId: "VLIQ_L", meterValue: "80000", entryId: ""}
                ],
                ["Vehicles/PaperForm/save", {registrationTypeEnumId: "ArtOther", paperId: ""}],
                ["Vehicles/PaperForm/remove", {}],
                ["Vehicles/VehicleForm/add", {assetName: "Peek", classEnumId: "AsClsTruck"}],
                ["Belongings/Add/add", {assetName: "Peek", pageOperationKey: "hzw-peek"}],
                ["Belongings/BelongingDetail/leave", {endReasonEnumId: "AerSold"}],
                ["Repairs/ReportProblem/report", {summary: "Peek", operationKey: "hzw-peek"}],
                ["Places/PlaceForm/save", {placeName: "Peek", kindEnumId: "FcTpRoom"}],
                ["Settings/saveWarnings", {paperDays: "9"}]
            ]
            const FILES = [
                {recordEntity: ASSET, recordId: at.car},
                {recordEntity: FACILITY, recordId: at.garage},
                {recordEntity: REQUEST, recordId: at.request},
                {recordEntity: WORK, recordId: at.work}
            ]
            const pageTries = name =>
                visit(name, go => ({
                    reads: READS.filter(path => !go.page(A + path, ids).startsWith("error: ")),
                    acts: ACTS.filter(([path, more]) => !go.post(A + path, {...ids, ...more}).error).map(([path]) => path),
                    files: FILES.flatMap(record =>
                        [A, "Chores/", "Today/"].filter(
                            root => (go.json(root + "RecordFiles/filesData", record).fileList || []).length
                        )
                    ),
                    photos: [A + "Belongings/photo", A + "Repairs/photo"].filter(path =>
                        /^image/.test(go.headers(path, ids, "Content-Type")[0] || "")
                    ),
                    opened: [...FILES.map(({recordEntity, recordId}) => [recordEntity, recordId]), [BOX, at.box]].filter(
                        ([recordEntityName, recordId]) =>
                            /HomeAndAuto/.test(
                                go.headers("Today/openRecord", {recordEntityName, id: recordId}, "Location").join()
                            )
                    )
                }))
            // each service of it that reads or writes, as somebody who knows its name and the ids
            const SERVICES = [
                [B + "find#Belongings", {}],
                [B + "get#Belonging", ids],
                [B + "search#Belongings", {text: "heron"}],
                [B + "find#Boxes", {}],
                [B + "get#AssetHistory", ids],
                [B + "get#FacilityHistory", ids],
                [B + "find#AssetReadings", ids],
                [B + "check#AssetReading", {...ids, meterValue: "1"}],
                [B + "find#AssetEnergyEntries", ids],
                [B + "find#AssetPapers", {endsWithinDays: 45}],
                [B + "store#Belonging", {assetName: "Peek"}],
                [B + "record#AssetReading", {assetId: at.car, meterValue: "80000"}],
                [B + "store#AssetPaper", {assetId: at.car, registrationTypeEnumId: "ArtOther", operationKey: "hzw-peek"}],
                [B + "delete#AssetEnergyEntry", {assetEnergyEntryId: at.fuel}],
                [P + "find#Places", {}],
                [P + "get#Place", ids],
                [R + "report#Problem", {assetId: at.car, summary: "Peek"}],
                [R + "take#Repair", {requestId: at.request, who: "me"}],
                ["ironstone.home.HomeAutoServices.get#Settings", {}],
                ["ironstone.home.HomeAutoServices.store#Settings", {paperDays: "9"}]
            ]
            const serviceTries = name =>
                SERVICES.filter(([service, parameters]) => {
                    try {
                        return !inAuto(
                            name,
                            () => ec.service.sync().name(service).parameters(parameters).call(),
                            "JONES",
                            "Chores"
                        ).error
                    } catch (error) {
                        return false
                    }
                }).map(([service]) => service)
            const offers = name =>
                inAuto(
                    name,
                    () => ({
                        text: String(ec.resource.script("component://mr-home/service/ironstone/home/RepairToday.js").mayReport())
                    }),
                    "JONES",
                    "Chores"
                ).text
            const names = ["LEO", "GUS"]
            return {
                pages: names.map(pageTries),
                services: names.map(serviceTries),
                offers: names.map(offers),
                // the same as Bob, who has all of it: what is asked above is there to be had
                control: visit("BOB", go => READS.filter(path => go.page(A + path, ids).startsWith("error: "))),
                reads: SERVICES.filter(([service]) => /(find|get|search)#/.test(service))
                    .filter(
                        ([service, parameters]) =>
                            inAuto("BOB", () => ec.service.sync().name(service).parameters(parameters).call()).error
                    )
                    .map(([service]) => service),
                isSame: state() === before
            }
        },
        then({pages, services, offers, control, reads, isSame}) {
            pages.flatMap(tries => tries.reads).join() == ""
            pages.flatMap(tries => tries.acts).join() == ""
            pages.flatMap(tries => tries.files).join() == ""
            pages.flatMap(tries => tries.photos).join() == ""
            pages.flatMap(tries => tries.opened).join() == ""
            services[0].join() == ""
            services[1].join() == ""
            offers.join() == "false,false"
            control.join() == ""
            reads.join() == ""
            isSame == true
        }
    }
)
