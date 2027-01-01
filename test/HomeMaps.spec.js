// Maps in HOME (plan/design-core-apps.md §8, §12.6): HOME's map profile and its item on the App List, the map of a contact's address and of an
// event under HomeCommons with who may choose the place, the links of a record on a map, the household in a location share, and what of a
// household the map of a business has. Bob Jones is in both suites and organizes the Jones household, Carol lives there, Sam is a child of it, Gus
// is a guest, Lee is of another household, and Max of none.
// Run: ./moq test mr-home --spec HomeMaps
const {id, make, rows, system, organization, person, joins, doing, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HMP", call, login, signedInAgo})
const Access = () => ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const CONTACT = "mantle.party.contact."
const EVENT = "mantle.work.effort.WorkEffort"
const HOME = id("JONES")
const SHARE = "org.moqui.maps.LocationServices."
const KEYS = ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"]
const homeOf = name => (name === "LEE" ? id("SMITH") : HOME)

// a request of the person's to a page of HomeCommons in their household
function page(name, path, parameters = {}, method = null, mode = null) {
    login(id(name), PASSWORD)
    try {
        const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml")
        if (mode) test.renderMode(mode)
        const {output, errorMessages} = test.render(
            "apps/HomeCommons/" + path,
            {...(mode ? {lastStandalone: "true"} : {}), householdPartyId: homeOf(name), ...parameters},
            method
        )
        return errorMessages.length ? "error: " + errorMessages.join(" | ") : String(output || "")
    } finally {
        ec.message.clearAll()
        for (const key of KEYS) ec.user.context.remove(key)
        login("john.doe")
    }
}
// a service as one of them in their household, called by a page of HomeCommons
const run = (name, service, parameters) =>
    doing(
        name,
        () => {
            if (!Access().enterHousehold(homeOf(name))) throw new Error(name + " is not in the household")
            return ec.service.sync().name(service).parameters(parameters).call()
        },
        0,
        "HomeCommons"
    )
// a service of the framework's Maps as somebody of no household, on its page
function inMaps(name, service) {
    login(id(name), PASSWORD)
    ec.artifactExecution.push("component://tools/screen/Maps.xml", "AT_XML_SCREEN", "AUTHZA_VIEW", true)
    try {
        return ec.service.sync().name(service).call()
    } finally {
        ec.artifactExecution.pop()
        login("john.doe")
    }
}
// what the map dialog reads of a record: {place, may, links}, or the reason there is none
function seen(name, adapterKey, recordKey) {
    const {config, error} = run(name, "org.moqui.maps.MapServices.get#EffectiveConfig", {
        profileId: "HOME",
        routeApp: "home",
        adapterKey,
        recordKey: JSON.stringify(recordKey)
    })
    if (error) return {error}
    const {record, points, layerErrors} = config
    if (!record) return {error: Array.from(layerErrors, row => row.reasonCode).join()}
    return {
        profileId: config.profileId,
        version: record.recordVersion,
        may: Array.from(record.permittedActions).includes("chooseLocation"),
        place: Array.from(points || [], point => [point.lon, point.lat].join(" ")).join(),
        links: Array.from(record.resolvedLinks || [], link => link.url).join()
    }
}
const choose = (name, adapterKey, recordKey, longitude, latitude) =>
    page(
        name,
        "LocalMap/storeLocation",
        {adapterKey, recordKey: JSON.stringify(recordKey), recordVersion: seen(name, adapterKey, recordKey).version || "0", longitude, latitude},
        "post"
    )
const address = (name, partyId, contactMechPurposeId, geoPointId = null) => {
    const contactMechId = id(name)
    make(CONTACT + "ContactMech", {contactMechId, contactMechTypeEnumId: "CmtPostalAddress"})
    make(CONTACT + "PostalAddress", {contactMechId, address1: "4 " + name + " Lane", city: "Orem", geoPointId})
    make(CONTACT + "PartyContactMech", {partyId, contactMechId, contactMechPurposeId, fromDate: 0})
}
const ids = {}

spec({
    setupSpec() {
        system(() => {
            organization("JONES", true)
            organization("SMITH", true)
            for (const name of ["BOB", "CAROL", "SAM", "GUS", "LEE", "MAX"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("GUS", "JONES", "Guest", "GUEST")
            joins("LEE", "SMITH", "Member", "ORGANIZER")
            for (const userGroupId of ["BOSS_USERS", "MAPS_USERS"]) make("moqui.security.UserGroupMember", {userGroupId, userId: id("BOB"), fromDate: 0})
            for (const name of ["CAROL", "MAX"]) make("moqui.security.UserGroupMember", {userGroupId: "MAPS_USERS", userId: id(name), fromDate: 0})
            // the household's dentist, at home and at work
            make("mantle.party.Party", {partyId: id("DENTIST"), partyTypeEnumId: "PtyPerson", ownerPartyId: HOME})
            make("mantle.party.Person", {partyId: id("DENTIST"), firstName: "HMP", lastName: "Dentist"})
            address("HOUSE", id("DENTIST"), "PostalHome")
            address("CAROLS", id("CAROL"), "PostalHome")
            // Carol sees the places and things of the household, which an app is to give; Sam does not
            make("mantle.party.OrganizationPermission", {
                organizationPermissionId: id("RESOURCES"),
                userId: id("CAROL"),
                organizationPartyId: HOME,
                userPermissionId: "MAINTENANCE_RESOURCE_VIEW",
                fromDate: 0
            })
            // a cabin of the household's, on the map
            make("moqui.basic.GeoPoint", {geoPointId: id("SPOT"), geoPointTypeEnumId: "GPT_RECORD_LOCATION", latitude: 61.5, longitude: 7.5})
            make("mantle.facility.Facility", {facilityId: id("CABIN"), facilityName: "HMP Cabin", facilityTypeEnumId: "FcTpBuilding", ownerPartyId: HOME, geoPointId: id("SPOT")})
            // and a shed there, whose place has no owner of its own
            make("mantle.facility.Facility", {facilityId: id("SHED"), facilityName: "HMP Shed", facilityTypeEnumId: "FcTpBuilding", parentFacilityId: id("CABIN"), geoPointId: id("SPOT")})
            make("mantle.product.asset.Asset", {assetId: id("BOAT"), assetName: "HMP Boat", ownerPartyId: HOME, facilityId: id("CABIN"), geoPointId: id("SPOT"), statusId: "AstAvailable"})
        })
        const {isComplete, error} = run("BOB", "mantle.party.HouseholdServices.make#SharedThings", {organizationPartyId: HOME})
        if (!isComplete) throw new Error(error || "The household's things were not made")
        ids.calendar = rows("mantle.party.HouseholdProfile", {organizationPartyId: HOME})[0].calendarId
        ids.audience = rows("mantle.party.HouseholdProfile", {organizationPartyId: HOME})[0].audienceUserGroupId
        // an event as Commons makes it
        const day = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
        const made = page("BOB", "QuickCreate/createEvent", {title: "HMP Party", startDate: day + " 18:00", endDate: day + " 19:00", calendarId: ids.calendar}, "post")
        ids.event = JSON.parse(made).workEffortId
        system(() => {
            ec.entity.makeValue(EVENT).setAll({workEffortId: ids.event, location: "4 Garden Lane"}).update()
            // an event of Bob's own that Carol is asked to
            const workEffortId = id("PICNIC")
            make(EVENT, {workEffortId, workEffortTypeEnumId: "WetEvent", workEffortName: "HMP Picnic", statusId: "WeApproved", ownerPartyId: id("BOB"),
                estimatedStartDate: new Date(Date.now() + 86400000), estimatedCompletionDate: new Date(Date.now() + 90000000), location: "4 Garden Lane"})
            make(EVENT + "Party", {workEffortId, partyId: id("CAROL"), roleTypeId: "Attendee", fromDate: 0})
        })
    }
})

feature("the App List opens Maps with HOME's profile for who has HOME alone, and beside the business's own for who has both", {
    when() {
        const Launcher = ec.resource.script("component://mr-home/screen/Shared/Launcher.js")
        const maps = names => {
            const all = {
                maps: {name: "maps", title: "Maps", component: "tools", url: "/apps/maps"},
                boss: {name: "Commons", title: "Commons", component: "mr-boss"},
                home: {name: "Today", title: "Today", component: "mr-home"}
            }
            const items = names.map(name => all[name])
            Launcher.arrange(items, [], "/apps/Household/SetUp", "/apps/maps/Browse")
            return items
                .filter(item => /maps/.test(item.url || ""))
                .map(item => [item.component, item.title, item.url].join(" "))
                .join()
        }
        return {home: maps(["maps", "home"]), both: maps(["maps", "boss", "home"]), work: maps(["maps", "boss"]), none: maps(["home"])}
    },
    then({home, both, work, none}) {
        home == "mr-home Maps /apps/maps/Browse?profileId=HOME"
        both == "tools Maps /apps/maps,mr-home Maps (Home) /apps/maps/Browse?profileId=HOME"
        work == "tools Maps /apps/maps"
        none == ""
    }
})

feature("a contact's address is on the map for the household, and who may change addresses there chooses its place", {
    when() {
        const key = {contactMechId: id("HOUSE")}
        const before = Object.fromEntries(["BOB", "CAROL", "SAM", "GUS", "LEE"].map(name => [name, seen(name, "postalAddress", key)]))
        const refused = ["SAM", "GUS", "LEE"].map(name => choose(name, "postalAddress", key, 5, 60).startsWith("error")).join()
        const kept = seen("BOB", "postalAddress", key).place
        choose("CAROL", "postalAddress", key, 5, 60)
        return {
            before,
            refused,
            kept,
            after: seen("BOB", "postalAddress", key).place,
            party: seen("CAROL", "party", {partyId: id("DENTIST")}),
            // what somebody of the household keeps to themselves there is not on the map either
            carols: seen("BOB", "postalAddress", {contactMechId: id("CAROLS")}).error
        }
    },
    then({before, refused, kept, after, party, carols}) {
        before.BOB.profileId == "HOME"
        ["BOB", "CAROL", "SAM"].map(name => before[name].may).join() == "true,true,false"
        ["GUS", "LEE"].map(name => before[name].error).join() == "RECORD_UNAVAILABLE,RECORD_UNAVAILABLE"
        refused == "true,true,true"
        kept == ""
        after == "5 60"
        party.place == "5 60"
        carols == "RECORD_UNAVAILABLE"
    }
})

feature("an event is on the map where its location says, for who sees it, and its place is chosen by who may change it", {
    when() {
        const key = {workEffortId: ids.event}
        const before = Object.fromEntries(["BOB", "CAROL", "SAM", "LEE"].map(name => [name, seen(name, "event", key)]))
        choose("CAROL", "event", key, 6, 61)
        const chosen = seen("SAM", "event", key).place
        choose("BOB", "event", key, 6.5, 61)
        const again = seen("SAM", "event", key).place
        const links = () => rows("mantle.work.effort.WorkEffortContactMech", key).map(row => (row.thruDate == null ? "now" : "ended")).sort().join()
        const kept = links()
        system(() => ec.entity.makeValue(EVENT).setAll({...key, location: "The beach"}).update())
        const moved = seen("SAM", "event", key)
        const picnic = ["BOB", "CAROL"].map(name => seen(name, "event", {workEffortId: id("PICNIC")}))
        return {before, chosen, again, kept, moved, picnic}
    },
    then({before, chosen, again, kept, moved, picnic}) {
        // Carol sees the event that she is asked to, and it is Bob's to change
        picnic.map(event => event.error || event.may).join() == "true,false"
        ["BOB", "CAROL", "SAM"].map(name => before[name].may).join() == "true,true,false"
        before.LEE.error == "RECORD_UNAVAILABLE"
        chosen == "6 61"
        again == "6.5 61"
        kept == "ended,now"
        moved.place == ""
    }
})

feature("the page of an event offers its map in HOME, and the dialog's way to Maps has the place and not the record", {
    when() {
        // a route of HOME's for the place that the boat is at, which it has none of yet
        system(() => make("moqui.maps.MapRoute", {mapRouteId: id("ROUTE"), routeKey: "facilityDetail", routeApp: "home", componentName: "mr-home",
            screenLocation: "component://mr-home/screen/HomeCommons.xml", urlTemplate: "/apps/HomeCommons/Place?id={facilityId}"}))
        return {
            event: page("CAROL", "Calendar/EventDetail", {workEffortId: ids.event}, null, "qvt"),
            dialog: page("CAROL", "LocalMap", {adapterKey: "asset", recordKey: JSON.stringify({assetId: id("BOAT")})}, null, "tui"),
            without: seen("SAM", "asset", {assetId: id("BOAT")})
        }
    },
    cleanup() {
        system(() => ec.entity.find("moqui.maps.MapRoute").condition("mapRouteId", id("ROUTE")).disableAuthz().deleteAll())
    },
    then({event, dialog, without}) {
        event.includes("/HomeCommons/LocalMap") == true
        event.includes("View map") == true
        const [open] = dialog.match(/[^"]*maps\/Browse[^"]*/) || []
        open.includes("profileId=HOME") == true
        open.includes("longitude=7.5") == true
        // and its links to the record are HOME's
        dialog.includes("/apps/HomeCommons/Place?id=" + id("CABIN")) == true
        open.includes(id("BOAT")) == false
        // a thing is for who sees the household's places and things
        without.error == "RECORD_UNAVAILABLE"
    }
})

feature("a link on a map opens HOME's page of a contact and of an event, in the household of the record", {
    when() {
        const {fillTemplate} = ec.resource.script("component://framework/service/org/moqui/maps/MapRoutes.js")
        const urlOf = (routeKey, parameters) =>
            rows("moqui.maps.MapRoute", {routeKey, routeApp: "home"}).map(row => fillTemplate(row.urlTemplate, parameters)).join()
        return {party: urlOf("partyDetail", {partyId: "A 1"}), event: urlOf("eventDetail", {workEffortId: "E1"}), later: urlOf("facilityDetail", {facilityId: "F1"})}
    },
    then({party, event, later}) {
        party == "/apps/Today/openRecord?recordEntityName=mantle.party.Party&id=A%201"
        event == "/apps/Today/openRecord?recordEntityName=mantle.work.effort.WorkEffort&id=E1"
        later == ""
    }
})

feature("a location is shared with the household by its name, and with no group that opens an app of every household", {
    when() {
        const groups = Array.from(run("CAROL", SHARE + "find#ShareGroups", {}).groupList, group => group.groupName).join()
        const share = userGroupId =>
            run("CAROL", SHARE + "create#Share", {
                audienceList: [{audienceTypeEnumId: "LsaUserGroup", userGroupId}],
                thruDate: new Date(Date.now() + 3600000)
            })
        const refused = share("MAPS_USERS").error
        const {shareId, error} = share(ids.audience)
        const [mine] = Array.from(run("CAROL", SHARE + "find#MyShares", {}).shareList || [])
        run("CAROL", SHARE + "stop#Share", {shareId})
        return {groups, refused, error, entry: mine?.audienceList[0]}
    },
    then({groups, refused, error, entry}) {
        groups == "JONES HMP"
        refused == "Share with a group only when you are in it"
        error == null
        entry.groupName == "JONES HMP"
        /^2 people, as of \d\d:\d\d$/.test(entry.peopleText) == true
    }
})

feature("a saved view that somebody of a household shares is there for its people, and for no other household or business", {
    when() {
        const VIEWS = "org.moqui.maps.MapServices."
        const listed = name =>
            Array.from(run(name, VIEWS + "find#SavedViews", {}).savedViewList || [], view => view.description)
                .filter(text => text.startsWith("HMP"))
                .sort()
                .join()
        for (const name of ["CAROL", "LEE"])
            run(name, VIEWS + "store#SavedView", {description: "HMP " + name, isShared: "Y", view: {center: [5, 60], zoom: 9}})
        // as many as a list has of others' at work, whose names come first
        const others = Array.from({length: 200}, (_, at) => id("V" + at))
        system(() => {
            for (const mapSavedViewId of others)
                make("moqui.maps.MapSavedView", {mapSavedViewId, ownerUserId: ec.user.userId, description: "A view", isShared: "Y", viewJson: "{}"})
        })
        login("john.doe")
        const {savedViewList} = ec.service.sync().name(VIEWS + "find#SavedViews").call()
        const offers = ({profileOptions}) => Array.from(profileOptions, option => option.profileId).includes("HOME")
        const profiles = [
            inMaps("MAX", VIEWS + "get#Preferences"),
            run("CAROL", VIEWS + "get#Preferences", {})
        ].map(offers)
        return {
            profiles,
            bob: listed("BOB"),
            carol: listed("CAROL"),
            lee: listed("LEE"),
            john: Array.from(savedViewList, view => view.description).filter(text => text.startsWith("HMP")).length
        }
    },
    cleanup() {
        system(() => ec.entity.find("moqui.maps.MapSavedView").condition("mapSavedViewId", "like", id("V") + "%").disableAuthz().deleteAll())
    },
    then({profiles, bob, carol, lee, john}) {
        // HOME's map profile is a choice of who has a household, and Max has none
        profiles == [false, true]
        bob == "HMP CAROL"
        carol == "HMP CAROL"
        lee == "HMP LEE"
        john == 0
    }
})

feature("the map of a business has no place or thing of a household, for who runs the server too", {
    when() {
        const extent = {west: 7, south: 61, east: 8, north: 62}
        const listed = service => {
            login("john.doe")
            const {features} = ec.service.sync().name("mantle.other.MapPlaceServices." + service).parameters({extent, limit: 50}).call()
            return Array.from(features, row => row.label).filter(label => label.startsWith("HMP")).join()
        }
        const place = (service, recordKey) => {
            login("john.doe")
            return ec.service.sync().name("mantle.other.MapPlaceServices." + service).parameters({recordKey}).call().reasonCode
        }
        return {
            facilities: listed("find#FacilityPlaces"),
            assets: listed("find#AssetPlaces"),
            facility: place("get#FacilityPlace", {facilityId: id("CABIN")}),
            asset: place("get#AssetPlace", {assetId: id("BOAT")}),
            event: place("get#EventPlace", {workEffortId: ids.event})
        }
    },
    then({facilities, assets, facility, asset, event}) {
        facilities == ""
        assets == ""
        [facility, asset, event].join() == "RECORD_UNAVAILABLE,RECORD_UNAVAILABLE,RECORD_UNAVAILABLE"
    }
})
