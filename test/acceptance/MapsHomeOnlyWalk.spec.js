// Maps for a family that has HOME alone (plan/design-core-apps.md §8; initial-design.md §7 MapsHomeOnlyWalk). Bob Jones organizes the household, Carol
// lives there, Sam is a child of it, Dan, a relative, is a guest, and Dot joins on the way; nobody of them has an app of a business. On the same
// server are Ames Consulting with an office, a client and Pat Ames, and the Smiths with Lee. The family puts its home and its dentist on the map,
// opens Maps from the App List, keeps places and shares some, and Carol shares a live location with the others for an hour.
// Each step is a page or an act of a page as that person's browser asks for it, but the making of the people and records. The postal code's
// area is a row written here, as an import would. No map server and no address search is asked: none is set, and a run of the specs is closed to
// the network.
// To come with their apps: places and belongings as layers (Home & Auto), photos (Media).
// Run: ./moq accept mr-home --spec MapsHomeOnlyWalk
const {id, make, change, rows, system, organization, person, joins, doing, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HMW", call, login, signedInAgo})
const {pages, near} = ec.resource.script("component://mr-home/test/HomePagesLib.js")
const HOME = id("JONES")
const {page, post, json, reads, dialog, choose} = pages({id, login, PASSWORD, home: HOME})
const CONTACT = "mantle.party.contact."
const FAMILY = ["BOB", "CAROL", "SAM"]
const ROOTS = ["Today", "HomeCommons", "HomeComms", "Household", "HomeLab"]
const ZIP = "USA_Z_84604"

// The records' maps: what View map of a page opens, by the app it is under
const HOUSE = {adapterKey: "party", recordKey: JSON.stringify({partyId: HOME}), addressPurpose: "PostalPrimary"}
const addressOf = name => ({adapterKey: "postalAddress", recordKey: JSON.stringify({contactMechId: id(name)})})
const office = {adapterKey: "facility", recordKey: JSON.stringify({facilityId: id("OFFICE")})}
const browse = (name, transition, values) => json(name, "maps/Browse/" + transition, {profileId: "HOME", ...values})
const does = (name, transition, values) => json(name, "maps/Browse/" + transition, values, true)
// what a search in Maps finds, by name
const found = (name, q) =>
    browse(name, "search", {q, layerIds: "MANTLE_FACILITIES,MANTLE_ASSETS"})
        .results.map(row => row.label)
        .sort()
        .join()

function address(name, partyId, contactMechPurposeId, values) {
    const contactMechId = id(name)
    make(CONTACT + "ContactMech", {contactMechId, contactMechTypeEnumId: "CmtPostalAddress"})
    make(CONTACT + "PostalAddress", {
        contactMechId,
        city: "Provo",
        stateProvinceGeoId: "USA_UT",
        countryGeoId: "USA",
        postalCode: "84604",
        ...values
    })
    make(CONTACT + "PartyContactMech", {partyId, contactMechId, contactMechPurposeId, fromDate: 0})
}
function postalArea() {
    make("moqui.basic.Geo", {geoId: ZIP, geoTypeEnumId: "GEOT_POSTAL_CODE", geoName: "84604"})
    make("moqui.basic.GeoPostalCode", {
        geoId: ZIP,
        countryGeoId: "USA",
        normalizedCode: "84604",
        displayCode: "84604",
        granularityEnumId: "GPG_FULL",
        sourceKey: "CENSUS_ZCTA"
    })
    make("moqui.basic.GeoPoint", {
        geoPointId: ZIP + "_AREA",
        geoPointTypeEnumId: "GPT_GEO_REFERENCE",
        latitude: 40.26,
        longitude: -111.65
    })
    make("moqui.basic.GeoPointAssoc", {
        geoId: ZIP,
        geoPointId: ZIP + "_AREA",
        pointRoleEnumId: "GPR_REPRESENTATIVE",
        precisionEnumId: "GPP_POSTAL_AREA",
        dataSetId: "CENSUS_ZCTA",
        edition: "2026",
        priority: 10,
        landArea: 60000000,
        fromDate: 0
    })
}
// what a person's map has of the others' locations: "whose: longitude latitude", and in how many shares
const live = name => {
    const {locationShares, error} = browse(name, "locationShares")
    const theirs = Array.from(locationShares || []).filter(row => row.role === "viewer")
    return error || theirs.map(row => [row.ownerName, row.latest?.longitude, row.latest?.latitude].join(" ")).join()
}
const steps = {}

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            // another family's, and a business
            organization("SMITH", true)
            organization("WORK", false)
            change("mantle.party.Organization", {partyId: HOME, organizationName: "Jones Household"})
            for (const name of ["BOB", "CAROL", "SAM", "DAN", "DOT", "LEE", "PAT"]) {
                const firstName = name[0] + name.slice(1).toLowerCase()
                const lastName = {LEE: "Smith", PAT: "Ames"}[name] || "Jones"
                person(name, true)
                change("mantle.party.Person", {partyId: id(name), firstName, lastName})
                change("moqui.security.UserAccount", {userId: id(name), userFullName: firstName + " " + lastName})
            }
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("DAN", "JONES", "Guest", "GUEST")
            joins("LEE", "SMITH", "Member", "ORGANIZER")
            make("mantle.party.PartyRelationship", {
                relationshipTypeEnumId: "PrtEmployee",
                fromPartyId: id("PAT"),
                fromRoleTypeId: "Employee",
                toPartyId: id("WORK"),
                toRoleTypeId: "OrgInternal",
                fromDate: 0
            })
            make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id("PAT"), fromDate: 0})
            postalArea()
            // the household's dentist, and the business's office and client
            for (const [name, owner, lastName] of [
                ["DENTIST", "JONES", "Molar"],
                ["CLIENT", "WORK", "Client"]
            ]) {
                make("mantle.party.Party", {partyId: id(name), partyTypeEnumId: "PtyPerson", ownerPartyId: id(owner)})
                make("mantle.party.Person", {partyId: id(name), firstName: "Kim", lastName})
            }
            address("PRACTICE", id("DENTIST"), "PostalWork", {address1: "4 Tooth Lane"})
            address("CLIENTS", id("CLIENT"), "PostalWork", {address1: "8 Client Lane"})
            make("moqui.basic.GeoPoint", {
                geoPointId: id("OFFICE"),
                geoPointTypeEnumId: "GPT_RECORD_LOCATION",
                latitude: 40.25,
                longitude: -111.64
            })
            make("mantle.facility.Facility", {
                facilityId: id("OFFICE"),
                facilityName: "Consulting office",
                facilityTypeEnumId: "FcTpBuilding",
                ownerPartyId: id("WORK"),
                geoPointId: id("OFFICE")
            })
        })
        ec.cache.getCache("maps.postal.lookup").clear()
        const {isComplete, error} = doing("BOB", () => {
            ec.resource.script("component://mr-mantle/service/mantle/Access.js").enterHousehold(HOME)
            return ec.service
                .sync()
                .name("mantle.party.HouseholdServices.make#SharedThings")
                .parameters({organizationPartyId: HOME})
                .call()
        })
        if (!isComplete) throw new Error(error || "The household's things were not made")
    }
})

feature("Bob gives the household's address: all three see about where it is, and Bob alone puts it at its place on the map", {
    when() {
        const saved = post("BOB", "Household/Settings/saveAddress", {
            address1: "12 Elm Street",
            city: "Provo",
            stateProvinceGeoId: "USA_UT",
            postalCode: "84604",
            countryGeoId: "USA"
        })
        const offers = page("SAM", "Household/Settings", {mode: "qvt"}).includes("/Household/LocalMap")
        const before = FAMILY.map(name => dialog(name, "Household", HOUSE))
        const [{version}] = before
        const refused = ["CAROL", "SAM"].map(name => choose(name, "Household", HOUSE, version, 1, 1).startsWith("error")).join()
        const kept = dialog("SAM", "Household", HOUSE).point
        const placed = choose("BOB", "Household", HOUSE, version, -111.66, 40.27)
        return {
            saved,
            offers,
            before,
            refused,
            kept,
            placed,
            after: FAMILY.map(name => dialog(name, "Household", HOUSE)),
            settings: reads("SAM", "Household/Settings")
        }
    },
    then({saved, offers, before, refused, kept, placed, after, settings}) {
        saved.startsWith("error") == false
        offers == true
        before.every(({point, says}) => point === "-111.65 40.26" && says.includes("Approximate location — postal area")) == true
        before.map(({chooses}) => chooses).join() == "true,false,false"
        refused == "true,true"
        kept == "-111.65 40.26"
        placed.startsWith("error") == false
        after.map(({point}) => point).join() == "-111.66 40.27,-111.66 40.27,-111.66 40.27"
        after.some(({says}) => says.includes("Approximate")) == false
        // the address itself is as Bob wrote it
        settings.includes("12 Elm Street") == true
        settings.includes("84604") == true
    }
})

feature("their dentist is on the map under every app of HOME; Carol chooses the place, and Sam sees it and changes nothing", {
    when() {
        const practice = addressOf("PRACTICE")
        const seen = ROOTS.map(app => dialog("SAM", app, practice))
        const {version, chooses} = dialog("CAROL", "HomeCommons", practice)
        const refused = choose("SAM", "HomeCommons", practice, version, 1, 1)
        const kept = dialog("SAM", "HomeCommons", practice).point
        choose("CAROL", "HomeCommons", practice, version, -111.62, 40.24)
        return {seen, chooses, refused, kept, after: dialog("SAM", "Today", practice).point}
    },
    then({seen, chooses, refused, kept, after}) {
        seen.map(({point, chooses}) => point + " " + chooses).join() == Array(5).fill("-111.65 40.26 false").join()
        chooses == true
        refused.startsWith("error") == true
        kept == "-111.65 40.26"
        after == "-111.62 40.24"
    }
})

feature("nothing of the business or of another family is on any map of theirs, and no page of the business or the server opens", {
    when() {
        const others = [office, addressOf("CLIENTS"), {...HOUSE, recordKey: JSON.stringify({partyId: id("SMITH")})}]
        const unavailable = ROOTS.flatMap(app => others.map(record => dialog("BOB", app, record)))
        // the same asked of Maps itself, whose layers of places and things a household's profile has not
        const asked = others.map(record => browse("BOB", "getConfig", record))
        const layers = browse("BOB", "getConfig", {
            layerIds: "MANTLE_FACILITIES,MANTLE_ASSETS",
            featuresExtent: "-112,40,-111,41"
        })
        const closed = [
            "Commons",
            "Commons/LocalMap",
            "Admin/LocalMap",
            "system",
            "maps/Configuration",
            "maps/Configuration/Settings"
        ]
        return {
            unavailable,
            asked,
            layers: JSON.stringify(layers),
            found: FAMILY.map(name => found(name, "office")).join(),
            closed: FAMILY.flatMap(name => closed.map(path => page(name, path))),
            lee: dialog("LEE", "Household", {...HOUSE, householdPartyId: id("SMITH")})
        }
    },
    then({unavailable, asked, layers, found, closed, lee}) {
        unavailable.every(({says, point}) => says.includes("This record's place is not available") && point === "") == true
        asked.every(({points, layerErrors}) => !points.length && layerErrors[0].reasonCode === "RECORD_UNAVAILABLE") == true
        layers.includes("Consulting office") == false
        found == ",,"
        closed.every(text => /^error: .* is not authorized for AT_/.test(text)) == true
        lee.says.includes("This record's place is not available") == true
    }
})

feature("each opens Maps from the App List with the household's profile, and what Sam keeps there is Sam's", {
    when() {
        const links = FAMILY.map(name => page(name, "AppList", {mode: "qvt"}).match(/\/apps\/maps[^"'\s]*/g) || [])
        const profiles = FAMILY.map(name => browse(name, "getConfig").profileId)
        const kept = [
            does("SAM", "savePlace", {label: "Tree house", ...near(-111.7, 40.3)}),
            does("SAM", "saveView", {
                description: "Tree house walk",
                profileId: "HOME",
                view: JSON.stringify({center: [-111.7, 40.3], zoom: 14})
            })
        ]
        does("SAM", "rememberView", {lastView: JSON.stringify({center: [-111.7, 40.3], zoom: 15})})
        // a code of the server's own postal data is there for everybody, and with no address search set nothing goes outside
        const search = browse("CAROL", "search", {q: "84604", country: "USA"})
        return {
            links,
            profiles,
            kept: kept.every(({applied}) => applied),
            found: FAMILY.map(name => found(name, "tree house")),
            places: ["BOB", "CAROL"].map(
                name => browse(name, "savedPlaces").places.length + browse(name, "savedViews").savedViewList.length
            ),
            opens: ["BOB", "CAROL"].map(name => JSON.stringify(browse(name, "getConfig"))),
            search
        }
    },
    then({links, profiles, kept, found, places, opens, search}) {
        links.map(list => list.join()).join(" ") == Array(3).fill("/apps/maps/Browse?profileId=HOME&amp;routeApp=home").join(" ")
        profiles.join() == "HOME,HOME,HOME"
        kept == true
        found == ["", "", "Tree house,Tree house walk"]
        places == [0, 0]
        opens.some(text => text.includes("-111.7,40.3") || text.includes("Tree house")) == false
        search.results.map(row => row.label).join() == "84604"
        search.geocoder == null
    }
})

feature("Carol shares the places she collects with the household, which has them until the share is ended", {
    when() {
        for (const [label, longitude, latitude] of [
            ["Swimming pool", -111.67, 40.28],
            ["Library", -111.66, 40.23]
        ])
            does("CAROL", "savePlace", {label, ...near(longitude, latitude)})
        const has = () =>
            ["BOB", "SAM"].map(name =>
                browse(name, "savedPlaces")
                    .places.map(place => place.label + " " + place.isOwn)
                    .sort()
                    .join()
            )
        const before = has()
        // in Files of Commons, where the places are a file of Carol's
        const [{driveId}] = rows("moqui.resource.ResourceDrive", {ownerUserId: id("CAROL")})
        const file = {driveId, path: "Maps/places.geojson"}
        const [household] = Array.from(json("CAROL", "HomeCommons/Files/shareTargets", {term: "Jones House", ...file}))
        const {shareId} = json("CAROL", "HomeCommons/Files/share", {...file, shareWith: household.value}, true)
        const shared = has()
        const sams = json("SAM", "maps/Browse/removePlace", {placeId: browse("CAROL", "savedPlaces").places[0].placeId}, true)
        const guest = [page("DAN", "maps/Browse", {mode: "tui"}), page("DAN", "maps/Browse/savedPlaces")]
        json("CAROL", "HomeCommons/Files/revokeShare", {shareId}, true)
        return {
            before,
            household: household.label,
            shared,
            sams,
            guest,
            left: browse("CAROL", "savedPlaces").places.length,
            after: has()
        }
    },
    then({before, household, shared, sams, guest, left, after}) {
        // Sam's own from before
        before == ["", "Tree house true"]
        household.includes("Jones Household") == true
        shared == ["Library false,Swimming pool false", "Library false,Swimming pool false,Tree house true"]
        sams.applied == false
        // Dan was given nothing, and has no Maps
        guest.every(text => /^error: .* is not authorized for AT_/.test(text)) == true
        left == 2
        after == before
    }
})

feature("Carol shares a live location with the household for an hour: Bob and Sam see it, and nobody else does", {
    when() {
        const {groups} = browse("CAROL", "shareTargets")
        steps.group = groups[0].userGroupId
        const start = does("CAROL", "createShare", {
            audience: JSON.stringify([{audienceTypeEnumId: "LsaUserGroup", userGroupId: steps.group}]),
            thruDate: String(Date.now() + 3600000)
        })
        steps.shareId = start.shareId
        const [mine] = browse("CAROL", "locationShares").locationShares
        const told = does("CAROL", "reportPosition", {
            shareId: start.shareId,
            audienceVersion: String(mine.audienceVersion),
            observedDate: String(Date.now()),
            ...near(-111.61, 40.21)
        })
        // Bob, who organizes the household, may neither end it nor change with whom it is
        const bobs = [
            does("BOB", "stopShare", {shareId: start.shareId}),
            does("BOB", "addGroupAgain", {shareId: start.shareId, userGroupId: steps.group})
        ]
        return {
            groups,
            start,
            mine,
            told,
            bobs,
            seen: ["BOB", "SAM", "LEE"].map(live),
            guest: page("DAN", "maps/Browse/locationShares")
        }
    },
    then({groups, start, mine, told, bobs, seen, guest}) {
        groups.map(group => group.label).join() == "Jones Household"
        start.applied == true
        start.linkUrl == null
        mine.audience[0].name == "Jones Household"
        !!mine.audience[0].peopleText.match(/^2 people, as of /) == true
        told.statusCode == 200
        bobs.map(({applied}) => applied).join() == "false,false"
        seen == ["Carol Jones -111.61 40.21", "Carol Jones -111.61 40.21", ""]
        guest.startsWith("error") == true
    }
})

feature(
    "Dot, who joins meanwhile, sees Carol only once Carol adds the household again, and nobody does after the share is stopped",
    {
        when() {
            system(() => joins("DOT", "JONES", "Member", "MEMBER"))
            const joined = live("DOT")
            const again = does("CAROL", "addGroupAgain", {shareId: steps.shareId, userGroupId: steps.group})
            const [mine] = browse("CAROL", "locationShares").locationShares
            // not where Carol was before letting Dot in
            const past = live("DOT")
            // a phone tells the next place after some seconds, of which the walk waits one
            sleep(1100)
            const told = withConf("location@min-interval-seconds", "1", () =>
                does("CAROL", "reportPosition", {
                    shareId: steps.shareId,
                    audienceVersion: String(mine.audienceVersion),
                    observedDate: String(Date.now()),
                    ...near(-111.6, 40.2)
                })
            )
            const now = ["BOB", "SAM", "DOT"].map(live)
            const stopped = does("CAROL", "stopShare", {shareId: steps.shareId})
            return {
                joined,
                again,
                people: mine.audience[0].peopleText,
                past,
                told,
                now,
                stopped,
                after: ["BOB", "SAM", "DOT"].map(live)
            }
        },
        then({joined, again, people, past, told, now, stopped, after}) {
            joined == ""
            again.applied == true
            JSON.stringify(again.addedUserList).includes("Dot Jones") == true
            !!people.match(/^3 people, as of /) == true
            past == "Carol Jones  "
            told.statusCode == 200
            now == Array(3).fill("Carol Jones -111.6 40.2")
            stopped.applied == true
            after == ["", "", ""]
        }
    }
)

feature(
    "Carol chooses with whom to share by name: the household's people are there, and nobody of the business or another family",
    {
        when() {
            const people = values => browse("CAROL", "shareUsers", values)
            const offered = term => Array.from(people({term}), ({value}) => value).sort()
            const shareWith = name =>
                does("CAROL", "createShare", {
                    audience: JSON.stringify([{audienceTypeEnumId: "LsaUser", userId: id(name)}]),
                    thruDate: String(Date.now() + 3600000)
                })
            const sams = shareWith("SAM")
            const seen = ["SAM", "BOB"].map(live)
            does("CAROL", "stopShare", {shareId: sams.shareId})
            const refused = ["LEE", "PAT"].map(shareWith)
            return {
                offered: offered("HMW"),
                others: [offered("Smith"), offered("Ames")],
                sams,
                seen,
                refused,
                after: ["LEE", "SAM"].map(live)
            }
        },
        then({offered, others, sams, seen, refused, after}) {
            // Dan, a guest, is one of them
            offered == ["BOB", "DAN", "DOT", "SAM"].map(id)
            others == [[], []]
            sams.applied == true
            seen == ["Carol Jones  ", ""]
            refused.every(({applied, error}) => !!error || applied === false) == true
            after == ["", ""]
        }
    }
)
