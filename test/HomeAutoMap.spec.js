// Where the household's places and things are on a map (plan/design-home-auto.md §1.3, §11, HA-MAPS; Mantle's other/MapPlaces.js): a place and a thing with their point, and who
// chooses it; what has none of its own, which is where it is in; an address alone, whose area is never saved as the place; the dialog under the root HomeAndAuto; the two layers of Maps.
// Bob organizes the Jones household, Carol is a member of it and organizes the Smiths', Sam is a child with the app, Leo one with Chores alone, Gus a guest with Chores, Pat works for a business
// and is of no household, and Ada runs the server and has no organization. Run: ./moq test mr-home --spec HomeAutoMap
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HAM", call, login, signedInAgo})
const {id, make, rows, system, PASSWORD} = kit
const {walk, has} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const {people, inAuto, store, ASSET} = ec.resource.script("component://mr-home/test/HomeBelongingFixture.js").belongings(kit)
const FACILITY = "mantle.facility.Facility"
const ADAPTER = "mantle.other.MapPlaceServices."
const PLACES = "mantle.facility.PlaceServices."
const DIALOG = "HomeAndAuto/LocalMap"
const AREA = id("AREA")
const at = {}
const NAMES = ["BOB", "CAROL", "SAM", "LEO", "GUS", "PAT", "ADA"]
// as Maps asks, which is under no root of HOME and in no household: the services of the adapters are everybody's
function apart(name, body) {
    login(id(name), PASSWORD)
    try {
        return body() || {}
    } catch (error) {
        return {error: String(error.message)}
    } finally {
        ec.message.clearErrors()
        login("john.doe")
    }
}
// in the Jones household, in the app that the person has there, or as somebody who is of none
const ask = (name, service, parameters, home = "JONES") => {
    const body = () => ec.service.sync().name(service).parameters(parameters).call() || {}
    return ["PAT", "ADA"].includes(name)
        ? apart(name, body)
        : inAuto(name, body, home, ["LEO", "GUS"].includes(name) ? "Chores" : "HomeAndAuto")
}
const KINDS = {facility: ["FacilityPlace", "facilityId"], asset: ["AssetPlace", "assetId"]}
const placeOf = (name, kind, recordId, home) => {
    const [noun, key] = KINDS[kind]
    const out = ask(name, ADAPTER + "get#" + noun, {recordKey: {[key]: recordId}}, home)
    const point = out.geometry && Array.from(out.geometry.coordinates).map(Number).join(" ")
    return (
        out.error ||
        out.reasonCode ||
        [point || out.postalCode || "none", Array.from(out.permittedActions).includes("chooseLocation") ? "may" : ""]
            .join(" ")
            .trim()
    )
}
const sourceOf = (name, kind, recordId) =>
    ask(name, ADAPTER + "get#" + KINDS[kind][0], {recordKey: {[KINDS[kind][1]]: recordId}}).sourceText
const readOf = (name, kind, recordId) => ask(name, ADAPTER + "get#" + KINDS[kind][0], {recordKey: {[KINDS[kind][1]]: recordId}})
const choose = (name, kind, recordId, longitude, latitude, more = {}) => {
    const [noun, key] = KINDS[kind]
    const recordKey = {[key]: recordId}
    const {recordVersion} = readOf(name, kind, recordId)
    const out = ask(name, ADAPTER + "store#" + noun, {
        recordKey,
        recordVersion: recordVersion || "0",
        point: {longitude, latitude},
        ...more
    })
    return out.error || (out.applied ? "saved" : out.reasonCode)
}
const pointIdOf = (entity, key, value) => rows(entity, {[key]: value})[0].geoPointId || null
const point = (name, longitude, latitude, geoPointTypeEnumId = "GPT_RECORD_LOCATION") => {
    make("moqui.basic.GeoPoint", {geoPointId: id(name), geoPointTypeEnumId, longitude, latitude})
    return id(name)
}
const revision = facilityId => ask("BOB", PLACES + "get#Place", {facilityId}).place.revision
const put = (facilityId, more) =>
    ask("BOB", PLACES + "store#PlaceAddress", {facilityId, expectedRevision: revision(facilityId), ...more})
// what is saved from a dialog that was opened before something else was done
function afterwards(kind, recordId, meanwhile) {
    const {recordVersion} = readOf("BOB", kind, recordId)
    const out = meanwhile()
    return out?.error || choose("BOB", kind, recordId, -18.03, 65, {recordVersion})
}
const move = more => ask("BOB", "mantle.product.BelongingServices.move#Belongings", more)
const movePlace = (facilityId, parentFacilityId) =>
    ask("BOB", PLACES + "store#Place", {facilityId, parentFacilityId, expectedRevision: revision(facilityId)})
const dialogOf = (name, kind, recordId) =>
    visit(name, go => go.page(DIALOG, {adapterKey: kind, recordKey: JSON.stringify({[KINDS[kind][1]]: recordId})}))
// what the layers of Maps have around the household's home: "label, label" and whether there is more
const EXTENT = {west: -19, south: 64, east: -17, north: 66}
const layer = (name, noun, {home, limit = 50, inMaps = false} = {}) => {
    const service = ADAPTER + "find#" + noun
    const asked = {extent: EXTENT, limit}
    const out = inMaps
        ? apart(name, () => ec.service.sync().name(service).parameters(asked).call())
        : ask(name, service, asked, home)
    return out.error || Array.from(out.features, row => row.label).join() + (out.truncated ? " and more" : "")
}

spec({
    stepwise: true,
    setupSpec() {
        Object.assign(at, people())
        const thing = (assetName, more, name = "BOB", home) => store(name, "store#Belonging", {assetName, ...more}, home).assetId
        at.boat = thing("Boat", {facilityId: at.garage})
        at.kayak = thing("Kayak", {facilityId: at.attic})
        at.sled = thing("Sled", {facilityId: at.garage})
        at.box = store("BOB", "store#Box", {boxName: "Tools", facilityId: at.garage}).containerId
        at.saw = thing("Saw", {containerId: at.box})
        at.theirs = thing("Their canoe", {}, "CAROL", "SMITH")
        system(() => {
            // the area of a postal code, as the Geo data of the server would have it
            make("moqui.basic.Geo", {geoId: AREA, geoTypeEnumId: "GEOT_POSTAL_CODE", geoName: "HAM999"})
            make("moqui.basic.GeoPostalCode", {
                geoId: AREA,
                countryGeoId: "ISL",
                normalizedCode: "HAM999",
                displayCode: "HAM999",
                granularityEnumId: "GPG_FULL",
                sourceKey: "GN_POSTAL"
            })
            make("moqui.basic.GeoPointAssoc", {
                geoId: AREA,
                geoPointId: point("MIDDLE", -18.5, 65.5, "GPT_GEO_REFERENCE"),
                pointRoleEnumId: "GPR_REPRESENTATIVE",
                precisionEnumId: "GPP_POSTAL_AREA",
                dataSetId: "OPERATOR_CSV",
                edition: "2026",
                priority: 1,
                fromDate: ec.user.nowTimestamp
            })
            // a place that the household no longer uses, a thing of a shop's stock, and what a business has: each with a point
            make(FACILITY, {
                facilityId: id("OLD"),
                facilityName: "Old shed",
                facilityTypeEnumId: "FcTpShed",
                ownerPartyId: id("JONES"),
                closedDate: new Date(Date.now() - 86400000),
                geoPointId: point("OLD_AT", -18.1, 65)
            })
            make(ASSET, {
                assetId: id("STOCK"),
                assetName: "Flour",
                assetTypeEnumId: "AstTpInventory",
                hasQuantity: "Y",
                ownerPartyId: id("JONES"),
                statusId: "AstAvailable",
                geoPointId: point("STOCK_AT", -18.2, 65)
            })
            make(FACILITY, {
                facilityId: id("OFFICE"),
                facilityName: "HAM Office",
                facilityTypeEnumId: "FcTpBuilding",
                ownerPartyId: id("CONSULTING"),
                geoPointId: point("OFFICE_AT", -18.3, 65)
            })
            make(ASSET, {
                assetId: id("PRESS"),
                assetName: "HAM Press",
                assetTypeEnumId: "AstTpEquipment",
                ownerPartyId: id("CONSULTING"),
                facilityId: id("OFFICE"),
                statusId: "AstInStorage",
                geoPointId: point("PRESS_AT", -18.3, 65)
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
            kit.change(ASSET, {assetId: at.theirs, geoPointId: point("THEIRS_AT", -18.4, 65)})
        })
    },
    cleanup() {
        ec.message.clearErrors()
    }
})

feature(
    "an address alone is no point: the page says so, the map shows the area of its postal code, and a choice does not start there",
    {
        when() {
            const before = NAMES.map(name => name + " " + placeOf(name, "facility", at.home)).join()
            const nowhere = visit("BOB", go => go.page("HomeAndAuto/Places/PlaceDetail/Details", {facilityId: at.home}))
            put(at.home, {address1: "4 Harbor Lane", city: "Akureyri", postalCode: "HAM999", countryGeoId: "ISL"})
            const recordKey = JSON.stringify({facilityId: at.home})
            return {
                before,
                nowhere,
                pages: Object.fromEntries(
                    ["BOB", "SAM"].map(name => [
                        name,
                        visit(name, go => ({
                            details: go.page("HomeAndAuto/Places/PlaceDetail/Details", {facilityId: at.home}),
                            dialog: go.page(DIALOG, {adapterKey: "facility", recordKey})
                        }))
                    ])
                ),
                estimate: choose("BOB", "facility", at.home, -18.5, 65.5, {precisionEnumId: "GPP_POSTAL_AREA"}),
                kept: pointIdOf(FACILITY, "facilityId", at.home)
            }
        },

        then({before, nowhere, pages, estimate, kept}) {
            before ==
                "BOB none may,CAROL none,SAM none,LEO RECORD_UNAVAILABLE,GUS RECORD_UNAVAILABLE,PAT RECORD_UNAVAILABLE,ADA RECORD_UNAVAILABLE"
            has(nowhere, "It is not on the map yet.", "Choose location", "View map") ==
                "It is not on the map yet.,Choose location"
            has(pages.BOB.details, "No exact point is chosen yet", "Choose location", "View map") ==
                "No exact point is chosen yet,Choose location,View map"
            has(pages.SAM.details, "No exact point is chosen yet", "Choose location", "View map") ==
                "No exact point is chosen yet,View map"
            // the area is on the map, and the form beside it is empty
            has(pages.BOB.dialog, "65.5", "Save location", "65.500000") == "65.5,Save location"
            has(pages.SAM.dialog, "65.5", "Save location") == "65.5"
            estimate == "PRECISION_REFUSED"
            kept == null
        }
    }
)

feature(
    "who may change the places chooses where the home is, and its rooms and what is in them are there; a thing gets a point of its own from who may change things",
    {
        when() {
            const tries = ["CAROL", "SAM", "LEO", "GUS", "PAT", "ADA"].map(name => choose(name, "facility", at.home, -18, 65))
            const saved = choose("BOB", "facility", at.home, -18, 65)
            const stale = choose("BOB", "facility", at.home, -18, 65.1, {recordVersion: "facility:" + at.home + ":-"})
            const inside = {
                garage: placeOf("SAM", "facility", at.garage),
                boat: placeOf("SAM", "asset", at.boat),
                saw: placeOf("SAM", "asset", at.saw),
                said: [sourceOf("SAM", "facility", at.garage), sourceOf("SAM", "asset", at.boat)].join()
            }
            const things = ["SAM", "LEO", "GUS", "PAT", "ADA"].map(name => choose(name, "asset", at.boat, -18.01, 65))
            const own = [at.boat, at.kayak, at.saw].map(assetId => choose("CAROL", "asset", assetId, -18.01, 65))
            return {
                ...{tries: tries.join(), saved, stale, inside, things: things.join(), own: own.join()},
                boat: placeOf("SAM", "asset", at.boat),
                elsewhere: placeOf("CAROL", "asset", at.boat, "SMITH"),
                about: visit("SAM", go => go.page("HomeAndAuto/Belongings/BelongingDetail/About", {assetId: at.boat})),
                logged: rows("moqui.entity.EntityAuditLog", {
                    changedEntityName: ASSET,
                    changedFieldName: "geoPointId",
                    pkPrimaryValue: at.boat
                })
                    .map(row => row.changedByUserId)
                    .join()
            }
        },
        then({tries, saved, stale, inside, things, own, boat, elsewhere, about, logged}) {
            tries ==
                "PERMISSION_DENIED,PERMISSION_DENIED,RECORD_UNAVAILABLE,RECORD_UNAVAILABLE,RECORD_UNAVAILABLE,RECORD_UNAVAILABLE"
            saved == "saved"
            stale == "STALE_VERSION"
            inside.garage == "-18 65"
            inside.boat == "-18 65"
            inside.saw == "-18 65"
            inside.said == "Where Home is,Where Home is"
            things == "PERMISSION_DENIED,RECORD_UNAVAILABLE,RECORD_UNAVAILABLE,RECORD_UNAVAILABLE,RECORD_UNAVAILABLE"
            own == "saved,saved,saved"
            boat == "-18.01 65"
            elsewhere == "RECORD_UNAVAILABLE"
            has(about, "View map", "Choose location") == "View map"
            logged == id("CAROL")
        }
    }
)

feature("the map dialog under Home & Auto is of its places and things alone, for who sees them, and links to their pages", {
    when() {
        const [thing, place, person] = [{assetId: at.boat}, {facilityId: at.garage}, {partyId: id("BOB")}].map(key =>
            JSON.stringify(key)
        )
        const asked = go => ({
            thing: go.page(DIALOG, {adapterKey: "asset", recordKey: thing}),
            place: go.page(DIALOG, {adapterKey: "facility", recordKey: place}),
            person: go.page(DIALOG, {adapterKey: "party", recordKey: person})
        })
        return {...Object.fromEntries(["SAM", "GUS", "LEO"].map(name => [name, visit(name, asked)]))}
    },
    then({SAM, GUS, LEO}) {
        has(SAM.thing, "Boat", "recordEntityName=mantle.facility.Facility&id=" + at.garage) ==
            "Boat,recordEntityName=mantle.facility.Facility&id=" + at.garage
        has(SAM.place, "Garage", "error:") == "Garage"
        // the map that it opens in Maps has HOME's links at the points of its layers too
        const link = /"text":"Open in Maps"[^{}]*"url":"([^"]*)"|"url":"([^"]*)"[^{}]*"text":"Open in Maps"/.exec(SAM.place)
        has(link[1] || link[2], "profileId=HOME", "routeApp=home", "recordKey") == "profileId=HOME,routeApp=home"
        SAM.person.includes("RECORD_PANEL_UNAVAILABLE") == true
        const others = Object.values(GUS).concat(Object.values(LEO))
        others.every(text => text.startsWith("error: ")) == true
        has(others.join(), "Boat", "Garage") == ""
    }
})

feature(
    "the layers have the open places and the things that have not left, of the household in use, and in Maps of each where the person lives",
    {
        when() {
            const [places, things] = ["HomePlaces", "HomeBelongings"].map(noun => (name, more) => layer(name, noun, more))
            const config = visit("SAM", go =>
                go.json("HomeAndAuto/LocalMap/getConfig", {layerIds: "HOME_PLACES,HOME_BELONGINGS"})
            )
            const shown = (name, routeApp) => {
                const out = apart(
                    name,
                    () =>
                        ec.service
                            .sync()
                            .name("org.moqui.maps.MapServices.get#EffectiveConfig")
                            .parameters({
                                profileId: "HOME",
                                layerIds: "HOME_PLACES,HOME_BELONGINGS",
                                featuresExtent: [-19, 64, -17, 66].join(),
                                routeApp
                            })
                            .call().config
                )
                return Array.from(
                    out.features?.features || [],
                    row => row.properties.label + " " + (row.properties.url || "")
                ).join()
            }
            const extents = [places("BOB"), things("BOB"), places("SAM"), things("SAM")]
            const business = ["FacilityPlaces", "AssetPlaces"].map(noun => [layer("PAT", noun), layer("ADA", noun)])
            return {
                extents,
                none: ["LEO", "GUS", "PAT", "ADA"].map(name => places(name) + things(name)).join(""),
                carol: [
                    things("CAROL"),
                    things("CAROL", {home: "SMITH"}),
                    places("CAROL", {home: "SMITH"}),
                    things("CAROL", {inMaps: true}),
                    places("CAROL", {inMaps: true})
                ],
                away: ["GUS", "LEO", "PAT", "ADA"]
                    .map(name => places(name, {inMaps: true}) + things(name, {inMaps: true}))
                    .join(""),
                few: things("BOB", {limit: 1}),
                listed: Array.from(config.recordLayers || [], row => row.id).join(),
                names: JSON.stringify(config),
                shown: shown("CAROL", "home"),
                plain: shown("CAROL", null),
                business
            }
        },
        then({extents, none, carol, away, few, listed, names, shown, plain, business}) {
            extents == ["Home", "Boat,Kayak,Saw", "Home", "Boat,Kayak,Saw"]
            none == ""
            carol == ["Boat,Kayak,Saw", "Their canoe", "", "Boat,Kayak,Saw,Their canoe", "Home"]
            away == ""
            few == "Boat and more"
            listed == "HOME_PLACES,HOME_BELONGINGS"
            has(names, '"Places"', '"Belongings"', "##") == '"Places","Belongings"'
            // a point opens its record in the map that HOME's launcher opens, and is a name alone in any other
            shown.startsWith("Home /apps/Today/openRecord?recordEntityName=mantle.facility.Facility&id=" + at.home) == true
            shown.includes("Boat /apps/Today/openRecord?recordEntityName=mantle.product.asset.Asset&id=" + at.boat) == true
            plain.includes("openRecord") == false
            plain.includes("Boat") == true
            // Pat's business has its own on its map, and nothing of a household is there for anybody
            business[0][0] == "HAM Office"
            business[1][0] == "HAM Press"
            has(business.flat().join(), "Home", "Boat", "Kayak", "Saw", "canoe", "shed") == ""
        }
    }
)

feature(
    "a thing that is moved is where its new place is, a home with another address has no point until one is chosen, and what has left or is closed is not on the map",
    {
        when() {
            ask("CAROL", "mantle.product.BelongingServices.move#Belongings", {assetIdList: [at.kayak], facilityId: at.garage})
            const moved = placeOf("SAM", "asset", at.kayak)
            const box = ask("CAROL", "mantle.product.BelongingServices.move#Belongings", {
                containerIdList: [at.box],
                facilityId: at.attic
            })
            const inBox = pointIdOf(ASSET, "assetId", at.saw)
            const stays = placeOf("SAM", "asset", at.boat)
            const closed = placeOf("BOB", "facility", id("OLD"))
            ask("BOB", "mantle.product.BelongingServices.retire#Belonging", {assetId: at.boat, endReasonEnumId: "AerSold"})
            const gone = choose("BOB", "asset", at.boat, -18, 65)
            const same =
                put(at.home, {address1: "4 Harbor Lane", city: "Akureyri", postalCode: "HAM999", countryGeoId: "ISL"}).error ||
                placeOf("SAM", "facility", at.home)
            put(at.home, {address1: "9 Mill Road", city: "Akureyri", postalCode: "HAM999", countryGeoId: "ISL"})
            return {
                moved,
                box: box.error || "",
                inBox,
                stays,
                closed,
                gone,
                same,
                other: placeOf("SAM", "facility", at.home),
                left: layer("BOB", "HomeBelongings"),
                places: layer("BOB", "HomePlaces")
            }
        },
        then({moved, box, inBox, stays, closed, gone, same, other, left, places}) {
            moved == "-18 65"
            box == ""
            inBox == null
            stays == "-18.01 65"
            closed == "-18.1 65"
            gone == "PERMISSION_DENIED"
            same == "-18 65"
            other == "HAM999"
            left == ""
            places == ""
        }
    }
)

feature(
    "a save from a dialog that was opened before the place or the thing was moved, or the home got another address, is refused",
    {
        when() {
            const {recordVersion} = readOf("PAT", "facility", id("OFFICE"))
            at.loft = ask("BOB", PLACES + "store#Place", {
                placeName: "Loft",
                kindEnumId: "FcTpRoom",
                parentFacilityId: at.garage
            }).facilityId
            at.rake = store("BOB", "store#Belonging", {assetName: "Rake", facilityId: at.loft}).assetId
            const address = {city: "Akureyri", postalCode: "HAM999", countryGeoId: "ISL"}
            return {
                sled: afterwards("asset", at.sled, () => move({assetIdList: [at.sled], facilityId: at.attic})),
                // at the same place, and no longer in the box
                saw: afterwards("asset", at.saw, () => move({assetIdList: [at.saw], facilityId: at.attic})),
                garage: afterwards("facility", at.garage, () => movePlace(at.garage, at.attic)),
                // what it is in is moved, and not the thing or the place itself
                rake: afterwards("asset", at.rake, () => movePlace(at.garage, null)),
                loft: afterwards("facility", at.loft, () => movePlace(at.garage, at.attic)),
                home: afterwards("facility", at.home, () => put(at.home, {address1: "11 Mill Road", ...address})),
                kept: [at.sled, at.saw].map(assetId => pointIdOf(ASSET, "assetId", assetId)),
                places: [at.garage, at.home].map(facilityId => pointIdOf(FACILITY, "facilityId", facilityId)),
                again: choose("BOB", "facility", at.garage, -18.02, 65),
                business: recordVersion
            }
        },
        then({sled, saw, garage, rake, loft, home, kept, places, again, business}) {
            sled == "STALE_VERSION"
            saw == "STALE_VERSION"
            garage == "STALE_VERSION"
            rake == "STALE_VERSION"
            loft == "STALE_VERSION"
            home == "STALE_VERSION"
            kept == [null, null]
            places == [null, null]
            again == "saved"
            business == "facility:" + id("OFFICE") + ":" + id("OFFICE_AT")
        }
    }
)

feature("of two who save a point at once one is saved, and the other is told that it changed", {
    when() {
        const {recordVersion} = readOf("BOB", "asset", at.sled)
        const answers = parallel(
            2,
            (threadNum, {users, PASSWORD, HOME, service, parameters, key}) => {
                const state = ec.cache.getCache("home.spec.map")
                login(users[threadNum], PASSWORD)
                ec.artifactExecution.disableAuthz()
                ec.resource.script("component://mr-mantle/service/mantle/Access.js").enterHousehold(HOME)
                state.put(key + threadNum, "here")
                for (let i = 0; i < 300 && !(state.get(key + "0") && state.get(key + "1")); i++) sleep(5)
                const point = {longitude: -18 - threadNum / 10, latitude: 65}
                try {
                    return ec.transaction.runRequireNew(30, "Not saved", () => {
                        const out = ec.service
                            .sync()
                            .name(service)
                            .parameters({...parameters, point})
                            .disableAuthz()
                            .call()
                        return out.applied ? "saved" : out.reasonCode
                    })
                } catch (error) {
                    return String(error.message)
                } finally {
                    ec.message.clearErrors()
                }
            },
            {
                users: [id("BOB"), id("CAROL")],
                PASSWORD,
                HOME: id("JONES"),
                service: ADAPTER + "store#AssetPlace",
                parameters: {recordKey: {assetId: at.sled}, recordVersion},
                key: id("SAVES")
            }
        )
        return {answers: Array.from(answers).sort().join()}
    },
    then({answers}) {
        answers == "STALE_VERSION,saved"
    }
})

feature(
    "who chooses a point takes it away again, and the place is then where the home is; the form of one with no point of its own starts empty",
    {
        when() {
            choose("BOB", "facility", at.home, -18, 65)
            const key = {recordKey: {facilityId: at.garage}}
            const remove = (name, recordVersion) => {
                const out = ask(name, ADAPTER + "store#FacilityPlace", {...key, removePoint: true, recordVersion})
                return out.error || (out.applied ? "removed" : out.reasonCode)
            }
            const dialogs = ["BOB", "CAROL", "SAM"].map(name => dialogOf(name, "facility", at.garage))
            const {recordVersion} = readOf("BOB", "facility", at.garage)
            const refused = [remove("CAROL", recordVersion), remove("SAM", recordVersion), remove("BOB", "facility:" + at.garage)]
            const stays = placeOf("SAM", "facility", at.garage)
            const posted = visit("BOB", go =>
                go.post(DIALOG + "/storeLocation", {
                    adapterKey: "facility",
                    recordKey: JSON.stringify({facilityId: at.garage}),
                    recordVersion,
                    removePoint: "true"
                })
            )
            return {
                ...{dialogs, refused, stays, posted: posted.error || ""},
                removed: pointIdOf(FACILITY, "facilityId", at.garage),
                place: placeOf("SAM", "facility", at.garage),
                twice: remove("BOB", readOf("BOB", "facility", at.garage).recordVersion),
                after: dialogOf("BOB", "facility", at.garage)
            }
        },
        then({dialogs, refused, stays, posted, removed, place, twice, after}) {
            dialogs.map(text => has(text, "Save location", "Remove from the map")) ==
                ["Save location,Remove from the map", "", ""]
            dialogs[0].includes("-18.020000") == true
            refused == ["PERMISSION_DENIED", "PERMISSION_DENIED", "STALE_VERSION"]
            stays == "-18.02 65"
            posted == ""
            removed == null
            place == "-18 65"
            twice == "PERMISSION_DENIED"
            has(after, "Save location", "Remove from the map", "-18.000000") == "Save location"
        }
    }
)

feature(
    "a place that is put in another has no point any more, nor has what is in it, and what comes back to it is where it is now",
    {
        when() {
            const place = (placeName, more) => ask("BOB", PLACES + "store#Place", {placeName, ...more}).facilityId
            const cabin = place("Cabin", {kindEnumId: "FcTpHome"})
            const shelf = place("Shelf", {kindEnumId: "FcTpRoom", parentFacilityId: at.garage})
            const thing = (assetName, facilityId) => store("BOB", "store#Belonging", {assetName, facilityId}).assetId
            const [rope, tent, lamp] = [thing("Rope", shelf), thing("Tent", at.garage), thing("Lamp", at.attic)]
            const saved = [
                ...[at.garage, shelf, at.attic].map(facilityId => choose("BOB", "facility", facilityId, -18.05, 65)),
                ...[rope, tent, lamp].map(assetId => choose("BOB", "asset", assetId, -18.06, 65))
            ].join()
            const retire = assetId =>
                ask("BOB", "mantle.product.BelongingServices.retire#Belonging", {assetId, endReasonEnumId: "AerSold"}).error || ""
            const restore = assetId => ask("BOB", "mantle.product.BelongingServices.restore#Belonging", {assetId}).error || ""
            // one that comes back to where it was has its point again
            const acts = [retire(tent), restore(tent)]
            const same = placeOf("SAM", "asset", tent)
            acts.push(retire(tent), movePlace(at.garage, cabin).error || "", restore(tent))
            return {
                ...{saved, acts: acts.join(""), same},
                places: [at.garage, shelf].map(facilityId => pointIdOf(FACILITY, "facilityId", facilityId)),
                things: [rope, tent].map(assetId => pointIdOf(ASSET, "assetId", assetId)),
                others: [placeOf("SAM", "facility", at.attic), placeOf("SAM", "asset", lamp)],
                tent: placeOf("SAM", "asset", tent)
            }
        },
        then({saved, acts, same, places, things, others, tent}) {
            saved == Array(6).fill("saved").join()
            acts == ""
            same == "-18.06 65"
            places == [null, null]
            things == [null, null]
            others == ["-18.05 65", "-18.06 65"]
            tent == "none"
        }
    }
)

feature(
    "who moves something, or gives a home another address, is told that points ended by it, and nothing where there was none",
    {
        when() {
            const ENDED = "chosen on the map for the old place or address is removed"
            const thing = assetName => store("BOB", "store#Belonging", {assetName, facilityId: at.attic}).assetId
            const [oar, mast, sail, pole] = ["Oar", "Mast", "Sail", "Pole"].map(thing)
            const chest = store("BOB", "store#Box", {boxName: "Chest", facilityId: at.attic}).containerId
            move({assetIdList: [sail], containerId: chest})
            const shed = ask("BOB", PLACES + "store#Place", {
                placeName: "Shed",
                kindEnumId: "FcTpRoom",
                parentFacilityId: at.home
            }).facilityId
            const saved = [oar, mast, sail].map(assetId => choose("BOB", "asset", assetId, -18, 65))
            saved.push(choose("BOB", "facility", shed, -18, 65), choose("BOB", "facility", at.home, -18, 65))
            const B = "HomeAndAuto/Belongings/"
            const P = "HomeAndAuto/Places/"
            const said = (path, values) =>
                visit("BOB", go => {
                    ec.message.clearAll()
                    const out = go.post(path, values)
                    const list = Array.from(ec.message.messageInfos, row => row.message)
                    return out.error || [list.length, list.filter(words => words.includes(ENDED)).length].join()
                })
            const box = () => ask("BOB", "mantle.product.BelongingServices.find#Boxes", {containerId: chest}).boxList[0]
            const inPlace = parentFacilityId => ({
                ...{
                    facilityId: shed,
                    expectedRevision: revision(shed),
                    placeName: "Shed",
                    kindEnumId: "FcTpRoom",
                    parentFacilityId
                }
            })
            const address = address1 => ({
                ...{facilityId: at.home, expectedRevision: revision(at.home), address1},
                ...{city: "Akureyri", postalCode: "HAM999", countryGeoId: "ISL"}
            })
            const moved = (assetIds, facilityId) => said(B + "Find/move", {assetIds, toFacilityId: facilityId})
            return {
                saved,
                things: [moved([oar, mast, pole].join(), at.garage), moved([oar, mast, pole].join(), at.attic)],
                box: [at.garage, at.attic].map(facilityId =>
                    said(B + "BoxForm/save", {
                        containerId: chest,
                        expectedRevision: box().revision,
                        boxName: "Chest",
                        boxNumber: box().boxNumber,
                        facilityId
                    })
                ),
                place: [at.attic, at.home].map(parent => said(P + "PlaceForm/save", inPlace(parent))),
                home: ["20 Mill Road", "21 Mill Road"].map(street => said(P + "PlaceDetail/Details/saveAddress", address(street)))
            }
        },
        then({saved, things, box, place, home}) {
            saved == Array(5).fill("saved")
            // one text beside what was saved, and the second time that alone
            things == ["2,1", "1,0"]
            box == ["2,1", "1,0"]
            place == ["2,1", "1,0"]
            home == ["2,1", "1,0"]
        }
    }
)

feature("in a closed household no point is chosen or taken away, and the layers have nothing for a guest, whatever was granted", {
    when() {
        const closed = closedDate =>
            system(() => kit.change("mantle.party.HouseholdProfile", {organizationPartyId: id("JONES"), closedDate}))
        system(() =>
            make("mantle.party.OrganizationPermission", {
                organizationPartyId: id("JONES"),
                userId: id("GUS"),
                userPermissionId: "MAINTENANCE_RESOURCE_VIEW",
                fromDate: 0
            })
        )
        const guest = ["HomePlaces", "HomeBelongings"].map(noun => layer("GUS", noun, {inMaps: true}))
        const before = placeOf("BOB", "facility", at.attic)
        closed(ec.user.nowTimestamp)
        const {recordVersion} = readOf("BOB", "facility", at.attic)
        const out = {
            ...{guest, before},
            read: placeOf("BOB", "facility", at.attic),
            chosen: [choose("BOB", "facility", at.attic, -18, 65), choose("BOB", "asset", at.sled, -18, 65)],
            removed: ask("BOB", ADAPTER + "store#FacilityPlace", {
                recordKey: {facilityId: at.attic},
                removePoint: true,
                recordVersion
            }).reasonCode
        }
        closed(null)
        return out
    },
    then({guest, before, read, chosen, removed}) {
        guest == ["", ""]
        before == "-18.05 65 may"
        read == "-18.05 65"
        chosen == ["PERMISSION_DENIED", "PERMISSION_DENIED"]
        removed == "PERMISSION_DENIED"
    }
})
