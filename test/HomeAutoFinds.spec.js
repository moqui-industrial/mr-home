// The household's places, things and boxes wherever something is looked for (plan/design-home-auto.md §1.3, §11; service/ironstone/home/HomeAuto.js search, Mantle's product/BelongingFinds.js
// search and record/RecordRoutes.js): the palette, Search, the + menu and the links to a record, for who has Home & Auto and for nobody else. Everything that is looked for has Heron in its name.
// Bob organizes the Jones household, Carol is a member of it and organizes the Smiths', Sam is a child with the app, Leo one with Chores alone, Gus a guest with Chores, Pat works for a business
// and is of no household, and Ada runs the server and has no organization. Run: ./moq test mr-home --spec HomeAutoFinds
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HAF", call, login, signedInAgo})
const {id, make, rows, system} = kit
const {walk, has} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const {people, inAuto, store, ASSET, BOX} = ec.resource.script("component://mr-home/test/HomeBelongingFixture.js").belongings(kit)
const routes = () => ec.resource.script("component://mr-mantle/service/mantle/record/RecordRoutes.js")
const FACILITY = "mantle.facility.Facility"
const HOME = id("JONES")
const at = {}
const PAGES = [
    ["Places/PlaceDetail", "facilityId"],
    ["Belongings/BelongingDetail", "assetId"],
    ["Belongings/BoxDetail", "containerId"]
]
// "title, subtitle" of each, each with a page of its kind, as the palette of the shell has them
const told = found =>
    Array.from(found || [], row =>
        [row.title, row.subtitle, PAGES.some(([path]) => row.url.includes("HomeAndAuto/" + path)) ? null : row.url]
            .filter(Boolean)
            .join(", ")
    ).join(" | ")
const palette = (name, text, home = HOME) =>
    visit(
        name,
        go =>
            told(
                Array.from(go.json("/shellSearch", {text, limit: 20}).groups || []).find(group => group.label === "Home & Auto")
                    ?.rows
            ),
        home
    )
const found = (name, text, home) =>
    told(
        inAuto(
            name,
            () => ec.service.sync().name("ironstone.home.HomeAutoServices.search#Found").parameters({text, limit: 20}).call(),
            home
        ).rows
    )
// for who is of no household: no root of HOME is theirs, and the service itself has nothing for them either
function asNobody(name) {
    login(id(name), kit.PASSWORD)
    try {
        return told(
            ec.service
                .sync()
                .name("ironstone.home.HomeAutoServices.search#Found")
                .parameters({text: "heron"})
                .disableAuthz()
                .call().rows
        )
    } finally {
        login("john.doe")
    }
}
const search = (name, text, limit, home) =>
    inAuto(
        name,
        () => ec.service.sync().name("mantle.product.BelongingServices.search#Belongings").parameters({text, limit}).call(),
        home
    )
const names = out => out.error || Array.from(out.foundList, row => row.name).join() + (out.hasMore ? " and more" : "")

spec({
    stepwise: true,
    setupSpec() {
        Object.assign(at, people())
        const thing = (assetName, more, name = "BOB", home) => store(name, "store#Belonging", {assetName, ...more}, home).assetId
        const place = placeName =>
            store("BOB", "mantle.facility.PlaceServices.store#Place", {
                placeName,
                kindEnumId: "FcTpRoom",
                parentFacilityId: at.home
            }).facilityId
        const box = boxName => store("BOB", "store#Box", {boxName, facilityId: at.garage}).containerId
        at.room = place("Heron room")
        at.named = box("Heron box")
        at.plain = box("")
        at.number = rows(BOX, {containerId: at.plain})[0].serialNumber
        at.clock = thing("Clock of the heron", {
            containerId: at.plain,
            serialNumber: "QX-7781",
            acquireCost: "349.50",
            acquireCostUomId: "USD",
            comments: "From aunt Mabel"
        })
        at.print = thing("Heron print", {facilityId: at.attic})
        // what is no longer there, and another household's
        const closed = place("Heron shed")
        store("BOB", "mantle.facility.PlaceServices.close#Place", {facilityId: closed})
        store("BOB", "retire#Belonging", {assetId: thing("Heron kite", {}), endReasonEnumId: "AerLost"})
        at.ended = box("Heron crate")
        system(() => call("update#" + BOX, {containerId: at.ended, thruDate: ec.user.nowTimestamp}))
        at.theirs = thing("Heron of the Smiths", {}, "CAROL", "SMITH")
        system(() => {
            make(FACILITY, {
                facilityId: id("OFFICE"),
                facilityName: "Heron office",
                facilityTypeEnumId: "FcTpBuilding",
                ownerPartyId: id("CONSULTING")
            })
            // what Kitchen would keep, which is no belonging
            make(ASSET, {
                assetId: id("FLOUR"),
                assetName: "Heron flour",
                assetTypeEnumId: "AstTpInventory",
                hasQuantity: "Y",
                ownerPartyId: HOME,
                statusId: "AstAvailable"
            })
            make(ASSET, {
                assetId: id("PRESS"),
                assetName: "Heron press",
                assetTypeEnumId: "AstTpEquipment",
                ownerPartyId: id("CONSULTING"),
                facilityId: id("OFFICE"),
                statusId: "AstInStorage"
            })
            make("mantle.party.PartyRelationship", {
                partyRelationshipId: id("JOB"),
                relationshipTypeEnumId: "PrtEmployee",
                fromPartyId: id("PAT"),
                fromRoleTypeId: "Employee",
                toPartyId: id("CONSULTING"),
                toRoleTypeId: "OrgInternal",
                fromDate: 0
            })
            ec.factory.waitWorkerPoolEmpty(600)
        })
    },
    cleanup() {
        ec.message.clearErrors()
    }
})

feature(
    "the palette has the household's places, boxes and things by name, number and serial number, each with its page, for who has Home & Auto there",
    {
        when: () => ({
            bob: found("BOB", "heron"),
            sam: palette("SAM", "heron"),
            carol: [found("CAROL", "heron"), found("CAROL", "heron", "SMITH")],
            none:
                ["LEO", "GUS"].map(name => palette(name, "heron")).join("") + ["PAT", "ADA"].map(name => asNobody(name)).join(""),
            by: ["qx-77", "Box " + at.number, "garage"].map(words => found("SAM", words)),
            // one of the household with another app is inside it, and its things are not theirs to find
            leo: inAuto(
                "LEO",
                () =>
                    JSON.stringify(
                        ec.service
                            .sync()
                            .name("ironstone.home.HomeAutoServices.search#Found")
                            .parameters({text: "heron", limit: 20})
                            .disableAuthz()
                            .call()
                    ),
                "JONES",
                "Chores"
            ),
            not: ["349", "Mabel", "%", "_"].map(words => found("BOB", words)).join("")
        }),
        then({bob, sam, carol, none, by, leo, not}) {
            const all = `Heron room, Place · Home | Heron box, Box · Garage | Heron print, Belonging · Attic | Clock of the heron, Belonging · Box ${at.number} · Garage`
            bob == all
            sam == all
            carol == [all, "Heron of the Smiths, Belonging"]
            none == ""
            leo == '{"hasMore":false,"rows":[]}'
            by[0] == `Clock of the heron, Belonging · Box ${at.number} · Garage`
            by[1] == `Box ${at.number}, Box · Garage`
            by[2] == "Garage, Place · Home"
            not == ""
        }
    }
)

feature(
    "a search for a few has what begins with the words first, and says that there is more; who does not see the household's things is refused",
    {
        when: () => ({
            few: names(search("SAM", "heron", 3)),
            none: names(search("SAM", "")),
            smith: names(search("CAROL", "heron", 5, "SMITH")),
            refused: visit("GUS", () =>
                inAuto(
                    "GUS",
                    () =>
                        ec.service
                            .sync()
                            .name("mantle.product.BelongingServices.search#Belongings")
                            .parameters({text: "heron"})
                            .call(),
                    "JONES",
                    "Chores"
                )
            ).error,
            row: Object.keys(search("BOB", "QX-7781").foundList[0]).sort().join()
        }),
        then({few, none, smith, refused, row}) {
            few == "Heron room,Heron box,Heron print and more"
            none == ""
            smith == "Heron of the Smiths"
            refused.includes("RECORD_UNAVAILABLE") == true
            // and nothing of a price, to who may see one too
            row == "boxName,isVehicle,kind,name,placeName,recordId"
        }
    }
)

feature(
    "what is called just that comes before what begins with it, in any case of letters; a box is found by its number and the word for it",
    {
        when() {
            for (const assetName of ["Lamps", "Lamp 2", "A lamp", "lamp"]) store("BOB", "store#Belonging", {assetName})
            // in a language that no catalog has
            const key = {original: "Box##Home", locale: "eu"}
            const WORDS = "moqui.basic.LocalizedMessage"
            system(() => call("create#" + WORDS, {...key, localized: "Kutxa"}))
            try {
                const inBasque = words =>
                    inAuto("BOB", () => {
                        ec.user.setLocale("eu")
                        try {
                            return ec.service
                                .sync()
                                .name("mantle.product.BelongingServices.search#Belongings")
                                .parameters({text: words})
                                .call()
                        } finally {
                            ec.user.setLocale(null)
                        }
                    })
                return {
                    lamps: names(search("BOB", "lamp")),
                    boxes: ["kutxa ", "Box "].map(words =>
                        inBasque(words + at.number)
                            .foundList.map(row => row.recordId)
                            .join()
                    )
                }
            } finally {
                system(() => call("delete#" + WORDS, key))
            }
        },
        then({lamps, boxes}) {
            lamps == "lamp,Lamp 2,Lamps,A lamp"
            boxes == [at.plain, at.plain]
        }
    }
)

feature("Search in HOME has them in a box of their own, and the index of records answers nobody with a household's", {
    when() {
        const page = name => visit(name, go => go.page("Today/Search", {q: "heron"}))
        const indexed = (name, entityType) => {
            login(id(name), kit.PASSWORD)
            try {
                const found = ec.service
                    .sync()
                    .name("mantle.search.UniversalSearchServices.search#Universal")
                    .parameters({q: "heron", entityType, limit: 50})
                    .disableAuthz()
                    .call()
                return Array.from(found.results || [], row => row.title)
                    .sort()
                    .join()
            } finally {
                ec.message.clearErrors()
                login("john.doe")
            }
        }
        return {
            bob: page("BOB"),
            leo: page("LEO"),
            index: ["PAT", "ADA"].map(name => ["MantleFacility", "MantleAsset"].map(type => indexed(name, type)).join())
        }
    },
    then({bob, leo, index}) {
        has(
            bob,
            "Heron room",
            "Heron print",
            "Clock of the heron",
            "Heron kite",
            "Heron shed",
            "Heron crate",
            "Heron press",
            "of the Smiths"
        ) == "Heron room,Heron print,Clock of the heron"
        has(leo, "Heron room", "Heron print", "Heron box", "Clock of the heron") == ""
        index[0].startsWith("Heron office") == true
        has(index.join(), "room", "shed", "print", "clock", "Clock", "kite", "Smiths") == ""
    }
})

feature("a link to a place, a thing or a box opens its page in the household it is of, and to who may not see it there is none", {
    when() {
        const records = [
            [FACILITY, at.room],
            [ASSET, at.clock],
            [BOX, at.plain]
        ]
        const opened = (name, all = records) => {
            login(id(name), kit.PASSWORD)
            try {
                return all.map(([recordEntityName, recordId]) => routes().openRecord({recordEntityName, recordId}).url || "none")
            } finally {
                for (const key of ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"])
                    ec.user.context.remove(key)
                ec.message.clearErrors()
                login("john.doe")
            }
        }
        const notice = (entity, recordId) => routes().noticeLinks("/qapps/Somewhere", entity, recordId)
        return {
            sam: opened("SAM"),
            others: ["LEO", "GUS", "PAT", "ADA"].flatMap(name => opened(name)),
            theirs: [opened("CAROL", [[ASSET, at.theirs]])[0], opened("BOB", [[ASSET, at.theirs]])[0]],
            business: ["PAT", "ADA", "BOB"].flatMap(name =>
                opened(name, [
                    [FACILITY, id("OFFICE")],
                    [ASSET, id("PRESS")]
                ])
            ),
            stock: opened("BOB", [[ASSET, id("FLOUR")]])[0],
            notices: [JSON.stringify(notice(ASSET, at.clock)), JSON.stringify(notice(ASSET, id("PRESS")))]
        }
    },
    then({sam, others, theirs, business, stock, notices}) {
        sam.map(
            (url, which) =>
                url ===
                `/qapps/HomeAndAuto/${PAGES[which][0]}?householdPartyId=${HOME}&${PAGES[which][1]}=${[at.room, at.clock, at.plain][which]}`
        ) == [true, true, true]
        others.every(url => url === "none") == true
        theirs[0].includes("householdPartyId=" + id("SMITH")) == true
        theirs[1] == "none"
        stock == "none"
        business.every(url => url === "none") == true
        notices[0].includes("openRecord") == true
        notices[1].includes("openRecord") == false
    }
})

feature("the + menu offers a belonging to who may add one in the household in use, and it opens Add belongings", {
    when() {
        const offered = name =>
            visit(name, go =>
                Array.from(go.json("/shellData").apps || [])
                    .flatMap(app => Array.from(app.providers?.quickCreate || []))
                    .filter(kind => kind.label === "Belonging")
                    .map(kind => JSON.stringify(kind))
                    .join()
            )
        // of two households, none of which is chosen, the service is asked in each
        const mayAdd = (name, home) =>
            inAuto(name, () => ec.service.sync().name("ironstone.home.HomeAutoServices.get#BelongingOffer").call(), home).offer
        return {
            bob: offered("BOB"),
            carol: [mayAdd("CAROL"), mayAdd("CAROL", "SMITH"), mayAdd("SAM")],
            none: ["SAM", "LEO", "GUS"].map(offered).join("")
        }
    },
    then({bob, carol, none}) {
        bob.includes("Belongings/Add") == true
        carol == [true, true, false]
        none == ""
    }
})
