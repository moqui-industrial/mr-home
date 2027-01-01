// Maps for a person who works and lives on one server (plan/design-core-apps.md §8, §8.4; initial-design.md §7 MapsDualSuiteWalk). Bob Jones works at
// Bob Jones Consulting and organizes the Jones household; Pat Ames works there and has nothing of HOME; Carol Jones lives there and has nothing of
// BOSS. Bob puts a client on the map at work and, with the business still the active organization in that tab, the family's dentist
// at home; then Maps by both of its entries.
// Each step is a page or an act of a page as that person's browser asks for it, but the making of the people and records, and Bob's active
// organization, which BOSS's own choice of it keeps as this preference. No map server and no address search is asked: none is set, and a run of the
// specs is closed to the network.
// To come with Home & Auto: a household's places and belongings as layers of HOME's map.
// Run: ./moq accept mr-home --spec MapsDualSuiteWalk
const {id, make, change, rows, system, organization, person, joins, doing, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HDM", call, login, signedInAgo})
const {pages, near} = ec.resource.script("component://mr-home/test/HomePagesLib.js")
const [HOME, WORK] = [id("JONES"), id("WORK")]
const {page, json, post, dialog, choose} = pages({id, login, PASSWORD, home: HOME})
const CONTACT = "mantle.party.contact."
const EVERYWHERE = "-112,40,-111,41"

const addressOf = name => ({adapterKey: "postalAddress", recordKey: JSON.stringify({contactMechId: id(name)})})
const facility = name => ({adapterKey: "facility", recordKey: JSON.stringify({facilityId: id(name)})})
const asset = name => ({adapterKey: "asset", recordKey: JSON.stringify({assetId: id(name)})})
const [CLIENT, OFFICE, DENTIST, CABIN] = [addressOf("CLIENT"), facility("OFFICE"), addressOf("DENTIST"), facility("CABIN")]
const none = answer => !!answer.error || (answer.says.includes("This record's place is not available") && answer.point === "")
const browse = (name, transition, values) => json(name, "maps/Browse/" + transition, values)
const does = (name, transition, values) => json(name, "maps/Browse/" + transition, values, true)
// what a map has of records, by name, and which layers of them it lists
function map(name, profileId) {
    const {profileId: shown, recordLayers, features} = browse(name, "getConfig", {profileId, featuresExtent: EVERYWHERE})
    return [
        shown,
        Array.from(recordLayers || [], layer => layer.id + " " + layer.visible),
        Array.from(features?.features || [], row => row.properties.label).sort()
    ]
        .map(String)
        .join(" | ")
}
const found = (name, q, values) =>
    browse(name, "search", {q, extent: EVERYWHERE, ...values})
        .results.map(row => row.label)
        .join()
const pointOf = name => {
    const {geoPointId} = rows(CONTACT + "PostalAddress", {contactMechId: id(name)})[0]
    return geoPointId
        ? rows("moqui.basic.GeoPoint", {geoPointId})
              .map(row => Number(row.longitude) + " " + Number(row.latitude))
              .join()
        : ""
}
// the others whose location a person's map has
const live = name =>
    Array.from(browse(name, "locationShares").locationShares || [])
        .filter(row => row.role === "viewer")
        .map(row => row.ownerName)
        .join()

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            organization("WORK", false)
            change("mantle.party.Organization", {partyId: HOME, organizationName: "Jones Household"})
            change("mantle.party.Organization", {partyId: WORK, organizationName: "Bob Jones Consulting"})
            for (const [name, firstName, lastName] of [
                ["BOB", "Bob", "Jones"],
                ["CAROL", "Carol", "Jones"],
                ["PAT", "Pat", "Ames"]
            ]) {
                person(name, true)
                change("mantle.party.Person", {partyId: id(name), firstName, lastName})
                change("moqui.security.UserAccount", {userId: id(name), userFullName: firstName + " " + lastName})
            }
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            // who works there, and may change places there
            make("moqui.security.UserGroup", {userGroupId: id("PLACES"), description: "Places of the business"})
            for (const userPermissionId of ["PARTY_LOCATION_EDIT", "FACILITY_EDIT"])
                make("moqui.security.UserGroupPermission", {userGroupId: id("PLACES"), userPermissionId, fromDate: 0})
            for (const name of ["BOB", "PAT"]) {
                make("mantle.party.PartyRelationship", {
                    relationshipTypeEnumId: "PrtEmployee",
                    fromPartyId: id(name),
                    fromRoleTypeId: "Employee",
                    toPartyId: WORK,
                    toRoleTypeId: "OrgInternal",
                    fromDate: 0
                })
                for (const userGroupId of ["BOSS_USERS", id("PLACES")])
                    make("moqui.security.UserGroupMember", {userGroupId, userId: id(name), fromDate: 0})
            }
            make("moqui.security.UserGroupMember", {userGroupId: "MAPS_USERS", userId: id("PAT"), fromDate: 0})
            // a contact and a place of each
            for (const [contactMechId, ownerPartyId, address1] of [
                [id("CLIENT"), WORK, "8 Client Lane"],
                [id("DENTIST"), HOME, "4 Tooth Lane"]
            ]) {
                make("mantle.party.Party", {partyId: contactMechId, partyTypeEnumId: "PtyPerson", ownerPartyId})
                make("mantle.party.Person", {partyId: contactMechId, firstName: "Kim", lastName: address1})
                make(CONTACT + "ContactMech", {contactMechId, contactMechTypeEnumId: "CmtPostalAddress"})
                make(CONTACT + "PostalAddress", {
                    contactMechId,
                    address1,
                    city: "Provo",
                    stateProvinceGeoId: "USA_UT",
                    countryGeoId: "USA"
                })
                make(CONTACT + "PartyContactMech", {
                    partyId: contactMechId,
                    contactMechId,
                    contactMechPurposeId: "PostalWork",
                    fromDate: 0
                })
            }
            for (const [facilityId, ownerPartyId, facilityName, latitude] of [
                [id("OFFICE"), WORK, "Bob's office", 40.25],
                [id("CABIN"), HOME, "Bob's cabin", 40.26]
            ]) {
                make("moqui.basic.GeoPoint", {
                    geoPointId: facilityId,
                    geoPointTypeEnumId: "GPT_RECORD_LOCATION",
                    latitude,
                    longitude: -111.64
                })
                make("mantle.facility.Facility", {
                    facilityId,
                    facilityName,
                    facilityTypeEnumId: "FcTpBuilding",
                    ownerPartyId,
                    geoPointId: facilityId
                })
            }
            // a thing at each place, and the page of a place in BOSS for Bob
            for (const [assetId, ownerPartyId, facilityId] of [
                [id("VAN"), WORK, id("OFFICE")],
                [id("CAR"), HOME, id("CABIN")]
            ])
                make("mantle.product.asset.Asset", {
                    assetId,
                    assetName: "Bob's car",
                    assetTypeEnumId: "AstTpEquipment",
                    ownerPartyId,
                    facilityId
                })
            make("moqui.security.UserGroupMember", {userGroupId: "BOSS_WAREHOUSE", userId: id("BOB"), fromDate: 0})
            // a map that the administrator made for the business, with its places
            make("moqui.maps.MapProfile", {
                mapProfileId: id("MAP"),
                profileName: "Consulting",
                externalAccess: "N",
                allowedOverrides: "layers"
            })
            make("moqui.maps.MapProfileLayer", {
                mapProfileId: id("MAP"),
                layerId: "MANTLE_FACILITIES",
                sequenceNum: 1,
                defaultVisible: "Y"
            })
        })
        const {isComplete, error} = doing("BOB", () => {
            ec.resource.script("component://mr-mantle/service/mantle/Access.js").enterHousehold(HOME)
            return ec.service
                .sync()
                .name("mantle.party.HouseholdServices.make#SharedThings")
                .parameters({organizationPartyId: HOME})
                .call()
        })
        if (!isComplete) throw new Error(error || "The household's things were not made")
        login(id("BOB"), PASSWORD)
        ec.user.setPreference("ACTIVE_ORGANIZATION", WORK)
        login("john.doe")
    }
})

feature("at work Bob has the business's client and office on the map, and nothing of home, and puts the client at its place", {
    when() {
        const seen = [CLIENT, OFFICE, DENTIST, CABIN].map(record => dialog("BOB", "Commons", record))
        const refused = choose("BOB", "Commons", DENTIST, "0", 1, 1)
        const chosen = choose("BOB", "Commons", CLIENT, seen[0].version, -111.62, 40.24)
        return {
            seen,
            refused,
            chosen,
            client: pointOf("CLIENT"),
            dentist: pointOf("DENTIST"),
            cars: ["VAN", "CAR"].map(name => dialog("BOB", "Commons", asset(name)))
        }
    },
    then({seen, refused, chosen, client, dentist, cars}) {
        const [clients, office, dentists, cabin] = seen
        const [van, car] = cars
        // the van is where the office is, whose page of BOSS its map leads to
        van.point == "-111.64 40.25"
        van.links == "/qapps/Warehouse/Locations/FacilityDetail?facilityId=" + id("OFFICE")
        none(car) == true
        clients.says.includes("8 Client Lane") == true
        clients.chooses == true
        office.point == "-111.64 40.25"
        // Maps is opened on the record, as BOSS's own
        !!office.opens.match(/routeApp=boss/) == true
        office.opens.includes("profileId=HOME") == false
        none(dentists) == true
        none(cabin) == true
        refused.startsWith("error") == true
        chosen.startsWith("error") == false
        client == "-111.62 40.24"
        dentist == ""
    }
})

feature(
    "in another tab, at home, with the business still active, the dentist's map opens and the place chosen is the dentist's",
    {
        when() {
            const seen = [CLIENT, OFFICE, DENTIST, CABIN].map(record => dialog("BOB", "HomeCommons", record))
            const refused = choose("BOB", "HomeCommons", CLIENT, "0", 1, 1)
            const chosen = choose("BOB", "HomeCommons", DENTIST, seen[2].version, -111.6, 40.3)
            login(id("BOB"), PASSWORD)
            const active = ec.user.getPreference("ACTIVE_ORGANIZATION")
            login("john.doe")
            return {
                seen,
                refused,
                chosen,
                active,
                client: pointOf("CLIENT"),
                dentist: pointOf("DENTIST"),
                carols: dialog("CAROL", "HomeCommons", DENTIST).point,
                work: dialog("BOB", "Commons", CLIENT).point,
                cars: ["VAN", "CAR"].map(name => dialog("BOB", "HomeCommons", asset(name)))
            }
        },
        then({seen, refused, chosen, active, client, dentist, carols, work, cars}) {
            const [clients, office, dentists, cabin] = seen
            const [van, car] = cars
            none(van) == true
            // the family's car is at the cabin, which its map opens in HOME, and nothing there leads to a page of BOSS
            car.point == "-111.64 40.26"
            car.links == "/apps/Today/openRecord?recordEntityName=mantle.facility.Facility&id=" + id("CABIN")
            none(clients) == true
            none(office) == true
            dentists.says.includes("4 Tooth Lane") == true
            dentists.chooses == true
            cabin.point == "-111.64 40.26"
            // Maps is opened on the place alone, with the household's map
            cabin.opens.includes("profileId=HOME") == true
            !!cabin.opens.match(/recordKey|boss/) == false
            refused.startsWith("error") == true
            chosen.startsWith("error") == false
            dentist == "-111.6 40.3"
            carols == "-111.6 40.3"
            client == "-111.62 40.24"
            work == "-111.62 40.24"
            // and at work all is as it was
            active == WORK
        }
    }
)

feature(
    "Bob's two entries of Maps open two maps: the office is on the business's, whose layer goes and comes with home's as it is",
    {
        when() {
            const entries = ["BOB", "PAT", "CAROL"].map(name =>
                (page(name, "AppList", {mode: "qvt"}).match(/\/apps\/maps[^"'\s]*/g) || []).sort().join()
            )
            const both = () => [map("BOB", id("MAP")), map("BOB", "HOME")]
            const start = both()
            const searched = [found("BOB", "bob's", {profileId: id("MAP")}), found("BOB", "bob's", {profileId: "HOME"})]
            const layer = shownLayers =>
                post("BOB", "maps/Preferences/storePreferences", {allLayerIds: "MANTLE_FACILITIES", shownLayers})
            layer("")
            const hidden = both()
            layer("MANTLE_FACILITIES")
            return {entries, start, searched, hidden, shown: both()}
        },
        then({entries, start, searched, hidden, shown}) {
            entries ==
                [
                    "/apps/maps,/apps/maps/Browse?profileId=HOME&amp;routeApp=home",
                    "/apps/maps",
                    "/apps/maps/Browse?profileId=HOME&amp;routeApp=home"
                ]
            start == [id("MAP") + " | MANTLE_FACILITIES true | Bob's office", "HOME | HOME_PHOTOS false,HOME_PLACES true,HOME_BELONGINGS false | Bob's cabin"]
            searched == ["Bob's office", "Bob's cabin"]
            hidden == [id("MAP") + " | MANTLE_FACILITIES false | ", "HOME | HOME_PHOTOS false,HOME_PLACES true,HOME_BELONGINGS false | Bob's cabin"]
            shown == start
        }
    }
)

feature("Pat, at the business, and Carol, at home, each have their own side and reach nothing of the other's by any way", {
    when() {
        const asked = (name, records) =>
            records
                .map(record => browse(name, "getConfig", record))
                .every(({points, layerErrors}) => !points.length && layerErrors.length === 1)
        const every = {layerIds: "MANTLE_FACILITIES,MANTLE_ASSETS"}
        return {
            pat: [CLIENT, OFFICE].map(record => dialog("PAT", "Commons", record).point),
            patAtHome: [DENTIST, CABIN].flatMap(record =>
                ["Commons", "HomeCommons", "Today"].map(app => none(dialog("PAT", app, record)))
            ),
            patAsked: asked("PAT", [DENTIST, CABIN]),
            patFound: found("PAT", "bob's", every),
            carol: [DENTIST, CABIN].map(record => dialog("CAROL", "HomeCommons", record).point),
            carolAtWork: [CLIENT, OFFICE].flatMap(record =>
                ["Commons", "HomeCommons", "Today"].map(app => none(dialog("CAROL", app, record)))
            ),
            carolAsked: asked("CAROL", [CLIENT, OFFICE]),
            carolFound: [found("CAROL", "bob's", every), found("CAROL", "bob's", {profileId: id("MAP")})]
        }
    },
    then({pat, patAtHome, patAsked, patFound, carol, carolAtWork, carolAsked, carolFound}) {
        pat == ["-111.62 40.24", "-111.64 40.25"]
        patAtHome.every(Boolean) == true
        patAsked == true
        patFound == "Bob's office"
        carol == ["-111.6 40.3", "-111.64 40.26"]
        carolAtWork.every(Boolean) == true
        carolAsked == true
        carolFound == ["", ""]
    }
})

feature("Bob shares a live location with a group of the business: Pat sees it until it is stopped, and Carol never", {
    when() {
        const groupsOf = name => Array.from(browse(name, "shareTargets").groups, ({label}) => label)
        const group = browse("BOB", "shareTargets").groups.find(({label}) => label === "Places of the business")
        const {applied, shareId} = does("BOB", "createShare", {
            audience: JSON.stringify([{audienceTypeEnumId: "LsaUserGroup", userGroupId: group.userGroupId}]),
            thruDate: String(Date.now() + 3600000)
        })
        const seen = ["CAROL", "PAT"].map(live)
        does("BOB", "stopShare", {shareId})
        return {
            applied,
            seen,
            after: ["CAROL", "PAT"].map(live),
            bobs: groupsOf("BOB"),
            carols: groupsOf("CAROL"),
            pats: groupsOf("PAT")
        }
    },
    then({applied, seen, after, bobs, carols, pats}) {
        applied == true
        seen == ["", "Bob Jones"]
        after == ["", ""]
        // the household is there by its name for its own people
        bobs.includes("Jones Household") == true
        carols == ["Jones Household"]
        pats.includes("Jones Household") == false
    }
})

feature("Carol chooses with whom to share by name: Bob is there as of the household, Pat is not, nor is Carol for Pat", {
    when() {
        const offered = name => Array.from(browse(name, "shareUsers", {term: "HDM"}), ({value}) => value).sort()
        const withPat = does("CAROL", "createShare", {
            audience: JSON.stringify([{audienceTypeEnumId: "LsaUser", userId: id("PAT")}]),
            thruDate: String(Date.now() + 3600000)
        })
        return {carols: offered("CAROL"), pats: offered("PAT"), withPat, seen: live("PAT")}
    },
    then({carols, pats, withPat, seen}) {
        carols == [id("BOB")]
        pats.includes(id("CAROL")) == false
        !!withPat.error || withPat.applied === false
        seen == ""
    }
})
