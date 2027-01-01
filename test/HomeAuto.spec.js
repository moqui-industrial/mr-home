// What Home & Auto gives a household as it is first turned on, what each kind of person may do with it, and who is called about a place
// (plan/design-home-auto.md §1.1, §5.1, §8.1, §11; service/ironstone/home/HomeAuto.js). The places themselves are mr-mantle's Places. Bob organizes the
// Jones household and works at Bob Jones Consulting, Carol is a member of it and organizes the Smiths', Sam is a child, Gus a guest, Pat works with Bob and is of no
// household, and Ada runs the server and is of no organization.
// Run: ./moq test mr-home --spec HomeAuto
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HHO", call, login, signedInAgo})
const {id, make, change, rows, system, organization, person, joins, groups, doing, as, open} = kit
const {enterHousehold} = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const [FACILITY, MEMBER_APP, PERMISSION] = [
    "mantle.facility.Facility",
    "mantle.party.HouseholdMemberApp",
    "mantle.party.OrganizationPermission"
]
const [AUTO, PLACES] = ["ironstone.home.HomeAutoServices.", "mantle.facility.PlaceServices."]
const POLICY = "mantle.work.maintenance.MaintenancePolicy"
const at = {}
const code = error => /\b([A-Z]+_[A-Z_]+):/.exec(error || "")?.[1] || error || ""
const homesOf = name => rows(FACILITY, {ownerPartyId: id(name)})
const policiesOf = name => rows(POLICY, {organizationPartyId: id(name)}).map(row => row.closurePolicyEnumId)
const setUp = name => system(() => call(AUTO + "setUp#Household", {householdPartyId: id(name)}))
const zoned = (name, settingValue) =>
    make("mantle.party.PartySetting", {partyId: id(name), partySettingTypeId: "OrganizationTimeZone", settingValue})
function addressed(name, address1) {
    const contactMechId = id(name + "_AT")
    make("mantle.party.contact.ContactMech", {contactMechId, contactMechTypeEnumId: "CmtPostalAddress"})
    make("mantle.party.contact.PostalAddress", {contactMechId, address1, city: "Springfield", countryGeoId: "USA"})
    make("mantle.party.contact.PartyContactMech", {
        partyId: id(name),
        contactMechId,
        contactMechPurposeId: "PostalPrimary",
        fromDate: 0
    })
}
const addressesOf = facilityId =>
    open(rows("mantle.facility.FacilityContactMech", {facilityId, contactMechPurposeId: "PostalPrimary"})).map(
        ({contactMechId}) => rows("mantle.party.contact.PostalAddress", {contactMechId})[0].address1
    )
// what the person holds in a household of Home & Auto's capabilities, without the first word
const CAPABILITY = /^(MAINTENANCE|FACILITY_EDIT|HOUSEHOLD_VALUE)/
const holds = (name, home = "JONES") =>
    open(rows(PERMISSION, {userId: id(name), organizationPartyId: id(home)}))
        .map(row => row.userPermissionId)
        .filter(permission => CAPABILITY.test(permission))
        .map(permission => permission.replace("MAINTENANCE_", ""))
        .sort()
        .join()
const switches = (by, name, home, appKey, on) =>
    as(by, "ironstone.home.AccessServices.store#MemberApp", {
        householdPartyId: id(home),
        householdMemberId: kit.memberId(name, home),
        appKey,
        on
    }).error || ""
const gives = (by, name, home, userPermissionId, on = true) =>
    as(by, "ironstone.home.AccessServices.store#MemberCapability", {
        ...{householdPartyId: id(home), householdMemberId: kit.memberId(name, home), userPermissionId, on}
    }).error || ""
// A service as the person, on a page of Home & Auto in a household; of Today for the guest, for whom that root does not open
function page(name, service, parameters, home = "JONES") {
    const act = () => {
        if (!enterHousehold(home ? id(home) : null)) throw new Error("NOT_IN_HOUSEHOLD: " + name)
        return ec.service.sync().name(service).parameters(parameters).call() || {}
    }
    try {
        return doing(name, act, 0, name === "GUS" ? "Today" : "HomeAndAuto")
    } catch (error) {
        login("john.doe")
        return {error: "ROOT_CLOSED: " + error.message}
    }
}
function contact(name, more = {}) {
    const partyId = id(name)
    make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyOrganization", ownerPartyId: id("JONES"), ...more})
    make("mantle.party.Organization", {partyId, organizationName: name + " Inc"})
}

spec({
    setupSpec() {
        system(() => {
            for (const name of ["JONES", "SMITH", "BARE", "READY", "LATER", "SHUT", "ATONCE"]) organization(name, true)
            organization("CONSULTING", false)
            zoned("JONES", "America/Chicago")
            addressed("JONES", "12 Elm St")
            for (const name of ["BOB", "CAROL", "SAM", "GUS", "PAT", "ADA"]) person(name, true)
            make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id("PAT"), fromDate: 0})
            make("moqui.security.UserGroupMember", {userGroupId: "ADMIN", userId: id("ADA"), fromDate: 0})
            at.before = homesOf("JONES").length
            joins("BOB", "JONES", "Member", "ORGANIZER")
            at.first = homesOf("JONES")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("GUS", "JONES", "Guest", "GUEST")
            joins("CAROL", "SMITH", "Member", "ORGANIZER")
            at.home = at.first[0].facilityId
        })
    },
    cleanup() {
        ec.message.clearErrors()
    }
})

feature(
    "the first person with the app finds one home, with the household's address and time zone, and a repair that is done is closed",
    {
        expect() {
            at.before == 0
            at.first.map(({facilityName, facilityTypeEnumId, ownerPartyId, timeZone}) =>
                [facilityName, facilityTypeEnumId, ownerPartyId, timeZone].join()
            ) == ["Home,FcTpHome," + id("JONES") + ",America/Chicago"]
            addressesOf(at.home) == ["12 Elm St"]
            policiesOf("JONES") == ["MclOnComplete"]
            // three more came
            homesOf("JONES").length == 1
            // with neither an address nor a zone
            homesOf("SMITH").map(row => [row.facilityName, row.timeZone ?? "none"].join()) == ["Home,none"]
            addressesOf(homesOf("SMITH")[0].facilityId) == []
        }
    }
)

feature(
    "it is made once: not as the app is turned on again, as somebody made a home before, for a business or for a closed household",
    {
        when() {
            const turned = [false, true].map(on => switches("BOB", "BOB", "JONES", "HomeAndAuto", on))
            system(() =>
                make(FACILITY, {
                    facilityId: id("LODGE"),
                    facilityName: "Lodge",
                    ownerPartyId: id("READY"),
                    closedDate: 1000000000000
                })
            )
            system(() =>
                change("mantle.party.HouseholdProfile", {organizationPartyId: id("SHUT"), closedDate: ec.user.nowTimestamp})
            )
            for (const name of ["READY", "READY", "CONSULTING", "SHUT", "BARE", "BARE"]) setUp(name)
            // the household of somebody who set it up with no address yet
            setUp("LATER")
            const [later] = homesOf("LATER")
            const none = addressesOf(later.facilityId)
            system(() => addressed("LATER", "9 Oak Ave"))
            setUp("LATER")
            const given = addressesOf(later.facilityId)
            system(() => {
                const [link] = rows("mantle.facility.FacilityContactMech", {facilityId: later.facilityId})
                change("mantle.facility.FacilityContactMech", {
                    facilityContactMechId: link.facilityContactMechId,
                    thruDate: ec.user.nowTimestamp
                })
            })
            // somebody took it away
            setUp("LATER")
            return {turned, none, given, gone: addressesOf(later.facilityId)}
        },
        then(it) {
            it.turned == ["", ""]
            homesOf("JONES").length == 1
            policiesOf("JONES") == ["MclOnComplete"]
            homesOf("READY").map(row => row.facilityName) == ["Lodge"]
            policiesOf("READY") == ["MclOnComplete"]
            homesOf("CONSULTING").length + policiesOf("CONSULTING").length == 0
            homesOf("SHUT").length + policiesOf("SHUT").length == 0
            homesOf("BARE").length == 1
            it.none == []
            it.given == ["9 Oak Ave"]
            it.gone == []
        }
    }
)

feature("two people who turn it on at one moment get one home and one rule", {
    when() {
        const answers = parallel(
            2,
            (threadNum, {service, householdPartyId}) => {
                const state = ec.cache.getCache("home.spec.homeAuto")
                login("john.doe")
                ec.artifactExecution.disableAuthz()
                state.put(householdPartyId + threadNum, "here")
                for (let i = 0; i < 300 && !(state.get(householdPartyId + "0") && state.get(householdPartyId + "1")); i++)
                    sleep(5)
                try {
                    ec.transaction.runRequireNew(30, "Not set up", () => {
                        ec.service.sync().name(service).parameters({householdPartyId}).disableAuthz().call()
                        if (ec.message.hasError()) throw new Error(ec.message.getErrorsString())
                    })
                    return ""
                } catch (error) {
                    return String(error.message)
                } finally {
                    ec.message.clearErrors()
                }
            },
            {service: AUTO + "setUp#Household", householdPartyId: id("ATONCE")}
        )
        return {answers: Array.from(answers).join()}
    },
    then({answers}) {
        answers == ","
        homesOf("ATONCE").length == 1
        policiesOf("ATONCE") == ["MclOnComplete"]
    }
})

feature("nobody calls the set-up, and where it fails the person has no half of the app", {
    when() {
        const asked = page("BOB", AUTO + "setUp#Household", {householdPartyId: id("JONES")}).error
        const {APPS} = ec.resource.script("component://mr-home/service/ironstone/home/Apps.js")
        const app = APPS.find(each => each.key === "HomeAndAuto")
        const access = ec.resource.script("component://mr-home/service/ironstone/home/HouseholdAccess.js")
        system(() => organization("FAILS", true))
        let error = ""
        try {
            system(() =>
                ec.transaction.runRequireNew(null, "spec", () => {
                    const {householdMemberId} = make("mantle.party.HouseholdMember", {
                        ...{organizationPartyId: id("FAILS"), partyId: id("PAT"), memberKindEnumId: "HmkMember", fromDate: 0}
                    })
                    const {householdMemberAppId} = make(MEMBER_APP, {householdMemberId, appKey: "Chores", fromDate: 0})
                    const [row] = rows(MEMBER_APP, {householdMemberAppId})
                    access.setUpOnce(
                        {...row.getMap(), appKey: "HHO_NONE"},
                        {...app, setUp: "ironstone.home.HomeAutoServices.setUp#Nothing"}
                    )
                })
            )
        } catch (failure) {
            error = failure.message
        }
        return {asked, error, left: rows("mantle.party.HouseholdMember", {organizationPartyId: id("FAILS")}).length}
    },
    then(it) {
        code(it.asked) == "PERMISSION_DENIED"
        it.error.includes("setUp#Nothing") == true
        it.left == 0
    }
})

feature("each kind of person has what the app gives them, no more, and it ends with the app", {
    when() {
        const ALL = "ASSIGNED_VIEW,EXECUTE,PLAN,REQUEST,REQUEST_VIEW_OWN,RESOURCE_EDIT,RESOURCE_VIEW,SETTINGS_EDIT,SUPERVISE,VIEW"
        const start = ["BOB", "CAROL", "SAM", "GUS"].map(name => holds(name))
        const isIn = name => groups(name).split(",").includes("AND_AUTO")
        const roots = ["BOB", "CAROL", "SAM", "GUS", "PAT", "ADA"].filter(isIn).join()
        // what an organizer adds for a child, and what no child or guest may have
        const noApp = gives("BOB", "SAM", "JONES", "MAINTENANCE_RESOURCE_EDIT")
        system(() => {
            for (const row of open(rows(PERMISSION, {userId: id("SAM"), userPermissionId: "MAINTENANCE_RESOURCE_EDIT"})))
                change(PERMISSION, {organizationPermissionId: row.organizationPermissionId, thruDate: ec.user.nowTimestamp})
        })
        const on = switches("BOB", "SAM", "JONES", "HomeAndAuto", true)
        const sam = holds("SAM")
        const refused = ["FACILITY_EDIT", "HOUSEHOLD_VALUE_VIEW", "MAINTENANCE_SETTINGS_EDIT"].map(permission =>
            code(gives("BOB", "SAM", "JONES", permission))
        )
        const added = ["MAINTENANCE_ASSIGNED_VIEW", "MAINTENANCE_EXECUTE"]
            .map(permission => gives("BOB", "SAM", "JONES", permission))
            .join("")
        const more = holds("SAM")
        const guest = [
            switches("BOB", "GUS", "JONES", "HomeAndAuto", true),
            gives("BOB", "GUS", "JONES", "MAINTENANCE_RESOURCE_VIEW")
        ].map(code)
        const edit = gives("BOB", "CAROL", "JONES", "FACILITY_EDIT")
        const carol = holds("CAROL")
        const off = switches("BOB", "CAROL", "JONES", "HomeAndAuto", false)
        const left = [holds("CAROL"), holds("CAROL", "SMITH") !== "", isIn("CAROL")]
        switches("BOB", "CAROL", "JONES", "HomeAndAuto", true)
        return {ALL, start, roots, noApp, on, sam, refused, added, more, guest, edit, carol, off, left}
    },
    then(it) {
        it.start[0] == "ASSIGNED_VIEW,EXECUTE,FACILITY_EDIT,HOUSEHOLD_VALUE_VIEW," + it.ALL.split(",").slice(2).join()
        it.start[1] == "EXECUTE,HOUSEHOLD_VALUE_VIEW,PLAN,REQUEST,REQUEST_VIEW_OWN,RESOURCE_EDIT,RESOURCE_VIEW,SUPERVISE,VIEW"
        it.start[2] == ""
        it.start[3] == ""
        it.roots == "BOB,CAROL"
        it.on == ""
        it.sam == "REQUEST,REQUEST_VIEW_OWN,RESOURCE_VIEW"
        it.refused == ["PERMISSION_UNAVAILABLE", "PERMISSION_UNAVAILABLE", "PERMISSION_UNAVAILABLE"]
        it.added == ""
        it.more == "ASSIGNED_VIEW,EXECUTE,REQUEST,REQUEST_VIEW_OWN,RESOURCE_VIEW"
        it.guest == ["APP_UNAVAILABLE", "PERMISSION_UNAVAILABLE"]
        it.edit == ""
        it.carol.includes("FACILITY_EDIT") == true
        it.off == ""
        // what was given by hand stays, the other household's stays, and the root opens by that one
        it.left == ["FACILITY_EDIT", true, true]
    }
})

feature(
    "who to call about a place is a contact that the household shares, read by whoever sees the place and put there by who changes it",
    {
        when() {
            const facilityId = at.home
            const room = page("BOB", PLACES + "store#Place", {placeName: "Cellar", parentFacilityId: facilityId}).facilityId
            system(() => {
                contact("PLUMBER")
                contact("LANDLORD")
                contact("OLDCO", {disabled: "Y"})
                contact("DIARY", {privateOwnerUserId: id("BOB")})
                contact("THEIRS", {ownerPartyId: id("SMITH")})
                const contactMechId = id("PHONE")
                make("mantle.party.contact.ContactMech", {contactMechId, contactMechTypeEnumId: "CmtTelecomNumber"})
                make("mantle.party.contact.TelecomNumber", {contactMechId, areaCode: "555", contactNumber: "010-2030"})
                make("mantle.party.contact.PartyContactMech", {
                    partyId: id("PLUMBER"),
                    contactMechId,
                    contactMechPurposeId: "PhonePrimary",
                    fromDate: 0
                })
            })
            const store = (name, values, home) => page(name, AUTO + "store#PlaceContact", {facilityId, ...values}, home)
            const list = (name, place = facilityId, home = "JONES") =>
                page(name, AUTO + "find#PlaceContacts", {facilityId: place}, home)
            const names = out =>
                code(out.error) ||
                Array.from(out.contactList, row =>
                    [row.name, row.forWhat, row.placeName, row.phoneNumber].map(part => part || "-").join("/")
                ).join()
            const first = store("BOB", {partyId: id("PLUMBER"), forWhat: "Plumber"})
            const again = store("BOB", {partyId: id("PLUMBER"), forWhat: "Plumber"})
            store("BOB", {partyId: id("LANDLORD"), facilityId: room, forWhat: "The cellar"})
            const refused = ["DIARY", "THEIRS", "OLDCO", "SAM", "BOB", "PAT", "NOBODY"].map(name =>
                code(store("BOB", {partyId: id(name)}).error)
            )
            const choices = Array.from(page("BOB", AUTO + "find#SharedContacts", {}).contactList, row => row.name).join()
            const found = Array.from(
                page("BOB", AUTO + "find#SharedContacts", {term: "inc plumb"}).contactList,
                row => row.name
            ).join()
            const [row] = list("BOB").contactList
            sleep(3)
            const changed = store("BOB", {
                facilityPartyId: row.facilityPartyId,
                expectedRevision: row.revision,
                forWhat: "Water"
            }).error
            const stale = code(
                store("BOB", {facilityPartyId: row.facilityPartyId, expectedRevision: row.revision, forWhat: "Lost"}).error
            )
            const readers = {
                sam: names(list("SAM")),
                cellar: names(list("SAM", room)),
                gus: names(list("GUS")),
                ada: names(list("ADA", facilityId, null)),
                smith: names(list("CAROL", facilityId, "SMITH"))
            }
            const writers = ["SAM", "GUS"].map(name => code(store(name, {partyId: id("LANDLORD")}).error))
            const choosers = code(page("SAM", AUTO + "find#SharedContacts", {}).error)
            const [now] = list("BOB").contactList
            const off = {facilityPartyId: now.facilityPartyId, expectedRevision: now.revision, isEnded: "Y"}
            const ended = [store("BOB", off), store("BOB", off)].map(out => out.error || "").join("")
            const shared = names(list("BOB", room))
            // the household shares it no more
            system(() => change("mantle.party.Party", {partyId: id("LANDLORD"), disabled: "Y"}))
            return {
                first,
                again,
                refused,
                choices,
                found,
                changed,
                stale,
                readers,
                writers,
                choosers,
                ended,
                left: names(list("BOB")),
                shared,
                hidden: names(list("BOB", room))
            }
        },
        then(it) {
            !!it.first.facilityPartyId == true
            it.again.facilityPartyId == it.first.facilityPartyId
            it.refused == Array(7).fill("CONTACT_NOT_SHARED")
            it.choices == "LANDLORD Inc,PLUMBER Inc"
            it.found == "PLUMBER Inc"
            !it.changed == true
            it.stale == "REVISION_CHANGED"
            it.readers ==
                {
                    sam: "PLUMBER Inc/Water/-/555 010-2030",
                    cellar: "LANDLORD Inc/The cellar/-/-,PLUMBER Inc/Water/Home/555 010-2030",
                    gus: "RECORD_UNAVAILABLE",
                    ada: "ROOT_CLOSED",
                    smith: "RECORD_UNAVAILABLE"
                }
            it.writers == ["PERMISSION_DENIED", "RECORD_UNAVAILABLE"]
            it.choosers == "PERMISSION_DENIED"
            it.ended == ""
            it.left == ""
            it.shared == "LANDLORD Inc/The cellar/-/-"
            it.hidden == ""
        }
    }
)
