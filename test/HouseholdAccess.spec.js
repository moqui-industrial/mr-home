// HOME's groups follow the records (service/ironstone/home/HouseholdAccess.js, entity/HouseholdAccess.eecas.xml; plan/design-core-apps.md
// §1.1, §3.5): Bob organizes the Jones household with Carol, the child Sam and a guest, Dan; Smith is another household and
// Consulting a business.
// Run: ./moq test mr-home --spec HouseholdAccess
const S = "ironstone.home.AccessServices."
const {id, make, change, rows, open, system, organization, account, person, joins, memberId, groups, as} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HHA", call, login, signedInAgo})
const Access = () => ec.resource.script("component://mr-home/service/ironstone/home/HouseholdAccess.js")
const Apps = () => ec.resource.script("component://mr-home/service/ironstone/home/Apps.js")
const Household = () => ec.resource.script("component://mr-mantle/service/mantle/party/Household.js")
const MEMBER_APPS = "AND_AUTO,CHORES,COMMONS,COMMS,HOUSEHOLD,LAB,MAPS_USERS,MEDIA,USERS"
// a child has Home & Auto once an organizer turns it on
const CHILD_APPS = "CHILDREN," + MEMBER_APPS.replace("AND_AUTO,", "")
const day = 86400000

// their open memberships ended, as when somebody loses all they have
const endAll = name => {
    for (const {userGroupMemberId} of open(rows("moqui.security.UserGroupMember", {userId: id(name)})))
        change("moqui.security.UserGroupMember", {userGroupMemberId, thruDate: new Date().toISOString()})
}
const switchApp = (by, name, home, appKey, on) =>
    as(by, S + "store#MemberApp", {householdPartyId: id(home), householdMemberId: memberId(name, home), appKey, on}).error || ""
const capability = (by, name, userPermissionId, on, minutes) =>
    as(
        by,
        S + "store#MemberCapability",
        {householdPartyId: id("JONES"), householdMemberId: memberId(name, "JONES"), userPermissionId, on},
        minutes
    ).error || ""
const kind = (name, home, memberKindEnumId, bundle) =>
    as(
        "BOB",
        "mantle.party.HouseholdServices.change#MemberKind",
        {
            organizationPartyId: id(home),
            householdMemberId: memberId(name, home),
            memberKindEnumId: "Hmk" + memberKindEnumId,
            householdBundleId: "HOME_" + bundle
        }
    ).error || ""
const seat = (name, userGroupId, fields = {}) =>
    make("moqui.security.UserGroupMember", {userId: id(name), userGroupId, fromDate: 0, ...fields}).userGroupMemberId
const works = (name, fields = {}) =>
    make("mantle.party.PartyRelationship", {
        fromPartyId: id(name),
        toPartyId: id("CONSULTING"),
        relationshipTypeEnumId: "PrtEmployee",
        fromDate: 0,
        ...fields
    }).partyRelationshipId

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            organization("SMITH", true)
            organization("CONSULTING", false)
            for (const name of ["BOB", "CAROL"]) person(name, true)
            for (const name of ["SAM", "DAN", "ERIN", "FAY"]) person(name)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("DAN", "JONES", "Guest", "GUEST")
        })
    }
})

feature("who comes into a household has the apps of their bundle, and a guest or a child the mark of one", {
    expect() {
        groups("BOB") == MEMBER_APPS
        groups("CAROL") == MEMBER_APPS
        groups("SAM") == CHILD_APPS
        groups("DAN") == "COMMONS,COMMS,GUESTS,USERS"
        groups("ERIN") == ""
    }
})

feature("a root grant opens navigation alone, is bound to both filter sets, and is nobody's by rank", {
    when() {
        const {APPS, GROUPS} = Apps()
        const own = GROUPS.filter(group => group.startsWith("HOME_"))
        const roots = own.filter(group => rows("moqui.security.ArtifactGroup", {artifactGroupId: group}).length)
        const grants = roots.flatMap(artifactGroupId => rows("moqui.security.ArtifactAuthz", {artifactGroupId}))
        const filters = grants.map(({artifactAuthzId}) =>
            rows("moqui.security.ArtifactAuthzFilter", {artifactAuthzId})
                .map(row => row.entityFilterSetId)
                .sort()
                .join()
        )
        const keys = rows("mantle.party.HouseholdBundleApp", {}).filter(row => row.householdBundleId.startsWith("HOME_"))
        return {APPS, GROUPS, roots, grants, filters, keys}
    },
    then(it) {
        it.roots.length == 8
        it.grants.every(row => row.authzTypeEnumId === "AUTHZT_ALLOW") == true
        // each root is its own group's, and Home Lab also of who looks after the server
        it.grants.filter(row => row.userGroupId !== row.artifactGroupId).map(row => row.userGroupId + " " + row.artifactGroupId).join() == "HOME_LAB_OPERATORS HOME_LAB"
        it.filters.every(sets => sets === "MANTLE_PRIVATE_CONTACT,MANTLE_USER_ORG") == true
        it.roots.every(userGroupId => !rows("moqui.security.UserGroupPermission", {userGroupId}).length) == true
        it.keys.every(row => it.APPS.some(app => app.key === row.appKey)) == true
        // a child whose account is in these alone can be given a sign-in code
        ec.factory.getConfValue("mantle@household-account-groups").split(",").sort().join() == it.GROUPS.slice().sort().join()
    }
})

feature("an organizer turns an app on and off for a person, who is told", {
    when() {
        const notices = () =>
            rows("moqui.security.user.NotificationMessageUser", {userId: id("CAROL")}).filter(
                row => rows("moqui.security.user.NotificationMessage", {notificationMessageId: row.notificationMessageId})[0].topic === "HouseholdAccessChanged"
            ).length
        const off = switchApp("BOB", "CAROL", "JONES", "HomeLab", false)
        const without = groups("CAROL")
        const on = switchApp("BOB", "CAROL", "JONES", "HomeLab", true)
        return {off, without, on, told: notices()}
    },
    then(it) {
        it.off + it.on == ""
        it.without == "AND_AUTO,CHORES,COMMONS,COMMS,HOUSEHOLD,MAPS_USERS,MEDIA,USERS"
        groups("CAROL") == MEMBER_APPS
        it.told == 2
    }
})

feature("only an organizer does, only an app of the person's kind, and never the one everybody has", {
    expect() {
        switchApp("CAROL", "SAM", "JONES", "HomeLab", false).includes("PERMISSION_DENIED") == true
        switchApp("BOB", "DAN", "JONES", "HomeLab", true).includes("APP_UNAVAILABLE") == true
        switchApp("BOB", "CAROL", "JONES", "NoSuchApp", true).includes("APP_UNAVAILABLE") == true
        switchApp("BOB", "CAROL", "JONES", "Today", false).includes("APP_FOR_EVERYONE") == true
        // who organizes it does not shut themself out
        switchApp("BOB", "BOB", "JONES", "Household", false).includes("APP_NEEDED") == true
        groups("DAN") == "COMMONS,COMMS,GUESTS,USERS"
    }
})

feature("an app stays open while it is on in another household", {
    when() {
        system(() => joins("CAROL", "SMITH", "Member", "ORGANIZER"))
        switchApp("BOB", "CAROL", "JONES", "HomeLab", false)
        const inOne = groups("CAROL")
        switchApp("CAROL", "CAROL", "SMITH", "HomeLab", false)
        return {inOne, inNone: groups("CAROL")}
    },
    then(it) {
        it.inOne == MEMBER_APPS
        it.inNone == "AND_AUTO,CHORES,COMMONS,COMMS,HOUSEHOLD,MAPS_USERS,MEDIA,USERS"
    }
})

feature("a child in one household and a member of another stays a child, until they are one nowhere", {
    when() {
        system(() => joins("SAM", "SMITH", "Member", "MEMBER"))
        const inBoth = groups("SAM").includes("CHILDREN")
        const refused = kind("SAM", "JONES", "Member", "MEMBER")
        return {inBoth, refused}
    },
    then(it) {
        it.inBoth == true
        it.refused == ""
        groups("SAM") == MEMBER_APPS
    }
})

feature("a guest who becomes a member is no outsider any more", {
    expect() {
        kind("DAN", "JONES", "Member", "MEMBER") == ""
        groups("DAN") == MEMBER_APPS
    }
})

feature("a guest who works for a business of the server is not from outside while they do", {
    when() {
        const found = {}
        const guests = () =>
            open(rows("moqui.security.UserGroupMember", {userId: id("ERIN"), userGroupId: "HOME_GUESTS"})).map(row => Number(row.fromDate))
        system(() => {
            const partyRelationshipId = works("ERIN")
            joins("ERIN", "JONES", "Guest", "GUEST")
            found.employed = groups("ERIN")
            const last = Date.now() + 7 * day
            change("mantle.party.PartyRelationship", {partyRelationshipId, thruDate: new Date(last).toISOString()})
            found.later = guests().join() === String(last) && !groups("ERIN").includes("GUESTS")
            change("mantle.party.PartyRelationship", {partyRelationshipId, thruDate: new Date(Date.now() - 1000).toISOString()})
            found.ended = groups("ERIN")
            const userGroupMemberId = seat("ERIN", "BOSS_USERS")
            found.staff = groups("ERIN")
            call("delete#moqui.security.UserGroupMember", {userGroupMemberId})
            found.none = groups("ERIN")
        })
        return found
    },
    then(it) {
        it.employed == "COMMONS,COMMS,USERS"
        it.later == true
        it.ended == "COMMONS,COMMS,GUESTS,USERS"
        it.staff == "COMMONS,COMMS,USERS"
        it.none == "COMMONS,COMMS,GUESTS,USERS"
    }
})

feature("an account made later has what the person has in the household by then", {
    when() {
        const {householdMemberId, partyId} = as(
            "BOB",
            "mantle.party.HouseholdServices.add#Member",
            {
                organizationPartyId: id("JONES"),
                firstName: "Gus",
                memberKindEnumId: "HmkChild",
                householdBundleId: "HOME_CHILD"
            }
        )
        const lab = {householdPartyId: id("JONES"), householdMemberId, appKey: "HomeLab", on: false}
        as("BOB", S + "store#MemberApp", lab)
        system(() => account("GUS", partyId))
        const audience = rows("mantle.party.HouseholdProfile", {organizationPartyId: id("JONES")})[0].audienceUserGroupId
        return {
            permissions: rows("mantle.party.OrganizationPermission", {userId: id("GUS")}).length,
            seats: rows("moqui.security.UserGroupMember", {userId: id("GUS"), userGroupId: audience}).length
        }
    },
    then(it) {
        groups("GUS") == "CHILDREN,CHORES,COMMONS,COMMS,HOUSEHOLD,MAPS_USERS,MEDIA,USERS"
        it.permissions == 4
        it.seats == 1
    }
})

feature("an account that becomes another person's leaves all of it behind", {
    when() {
        system(() => change("moqui.security.UserAccount", {userId: id("GUS"), partyId: id("FAY")}))
    },
    then(it) {
        groups("GUS") == ""
        open(rows("mantle.party.OrganizationPermission", {userId: id("GUS")})).length == 0
    }
})

feature("a membership that a server administrator gave is neither ended nor doubled", {
    when() {
        const found = {}
        const maps = () => open(rows("moqui.security.UserGroupMember", {userId: id("FAY"), userGroupId: "MAPS_USERS"})).length
        const [operators, byHand] = system(() => [seat("FAY", "HOME_LAB_OPERATORS"), seat("FAY", "MAPS_USERS")])
        system(() => joins("FAY", "JONES", "Member", "MEMBER"))
        found.one = maps()
        switchApp("BOB", "FAY", "JONES", "maps", false)
        found.kept = maps()
        switchApp("BOB", "FAY", "JONES", "maps", true)
        // with the administrator's gone, the household's takes its place
        system(() => change("moqui.security.UserGroupMember", {userGroupMemberId: byHand, thruDate: new Date().toISOString()}))
        found.taken = maps()
        switchApp("BOB", "FAY", "JONES", "maps", false)
        found.off = maps()
        found.operator = open(rows("moqui.security.UserGroupMember", {userGroupMemberId: operators})).length
        return found
    },
    then(it) {
        [it.one, it.kept, it.taken, it.off, it.operator].join() == "1,1,1,0,1"
    }
})

feature("a membership given by hand takes the place of the household's, for as long as it is given", {
    when() {
        const found = {}
        const maps = () => rows("moqui.security.UserGroupMember", {userId: id("KAY"), userGroupId: "MAPS_USERS"}).filter(
            row => row.thruDate == null || Number(row.thruDate) > Number(row.fromDate)
        )
        const now = () => open(maps()).filter(row => Number(row.fromDate) <= Date.now())
        const marks = list => list.sort((a, b) => Number(a.fromDate) - Number(b.fromDate)).map(row => row.byHousehold || "N").join("")
        const byHand = system(() => {
            person("KAY")
            joins("KAY", "JONES", "Member", "MEMBER")
            found.before = marks(now())
            return seat("KAY", "MAPS_USERS", {fromDate: new Date().toISOString()})
        })
        found.given = marks(now())
        switchApp("BOB", "KAY", "JONES", "maps", false)
        found.off = marks(now())
        switchApp("BOB", "KAY", "JONES", "maps", true)
        system(() => {
            change("moqui.security.UserGroupMember", {userGroupMemberId: byHand, thruDate: new Date().toISOString()})
            found.again = marks(now())
            // for a week, later: the household's goes on before it and after
            const at = days => new Date(Date.now() + days * day).toISOString()
            seat("KAY", "MAPS_USERS", {fromDate: at(7), thruDate: at(14)})
        })
        found.later = marks(open(maps()))
        return found
    },
    then(it) {
        [it.before, it.given, it.off, it.again, it.later].join() == "Y,N,N,Y,YNY"
    }
})

feature("what the household gives goes on when somebody loses their other memberships, and nobody else ends it", {
    when() {
        const found = {}
        system(() => {
            person("LEO")
            seat("LEO", "BOSS_USERS")
            joins("LEO", "JONES", "Guest", "GUEST")
            found.works = groups("LEO")
            endAll("LEO")
            found.left = groups("LEO")
            person("MIA")
            joins("MIA", "JONES", "Child", "CHILD")
            endAll("MIA")
            found.child = groups("MIA")
            const mark = open(rows("moqui.security.UserGroupMember", {userId: id("MIA"), userGroupId: "HOME_CHILDREN"}))[0]
            call("delete#moqui.security.UserGroupMember", {userGroupMemberId: mark.userGroupMemberId})
            found.deleted = groups("MIA")
            // a closed account may be opened again
            change("moqui.security.UserAccount", {userId: id("MIA"), disabled: "Y"})
        })
        switchApp("BOB", "MIA", "JONES", "HomeLab", false)
        found.closed = groups("MIA")
        return found
    },
    then(it) {
        it.works == "COMMONS,COMMS,USERS"
        it.left == "COMMONS,COMMS,GUESTS,USERS"
        it.child == CHILD_APPS
        it.deleted == CHILD_APPS
        it.closed == "CHILDREN,CHORES,COMMONS,COMMS,HOUSEHOLD,MAPS_USERS,MEDIA,USERS"
    }
})

feature("a child who is a guest in another household stays a child when their own ends their place, and as a guest later", {
    when() {
        const end = name =>
            as("BOB", "mantle.party.HouseholdServices.end#Member", {
                organizationPartyId: id("JONES"),
                householdMemberId: memberId(name, "JONES"),
                endReason: "Moved"
            })
        const found = {}
        system(() => {
            for (const name of ["NED", "OLA"]) person(name)
            for (const name of ["NED", "OLA"]) joins(name, "JONES", "Child", "CHILD")
            joins("NED", "SMITH", "Guest", "GUEST")
        })
        found.both = groups("NED").split(",").filter(group => ["CHILDREN", "GUESTS"].includes(group)).join()
        end("NED")
        end("OLA")
        system(() => joins("OLA", "SMITH", "Guest", "GUEST"))
        found.before = groups("NED")
        found.after = groups("OLA")
        system(() => joins("OLA", "JONES", "Member", "MEMBER"))
        found.grown = groups("OLA")
        return found
    },
    then(it) {
        it.both == "CHILDREN"
        it.before == "CHILDREN,COMMONS,COMMS,GUESTS,USERS"
        it.after == "CHILDREN,COMMONS,COMMS,GUESTS,USERS"
        it.grown == MEMBER_APPS
    }
})

feature("a person whose two records are merged keeps their apps and a child's mark", {
    when() {
        system(() => {
            for (const name of ["PIA", "PIA2"]) person(name)
            joins("PIA", "JONES", "Child", "CHILD")
            call("mantle.party.DuplicateServices.merge#Parties", {toPartyId: id("PIA2"), fromPartyId: id("PIA")})
        })
    },
    then() {
        groups("PIA") == CHILD_APPS
        groups("PIA2") == CHILD_APPS
    }
})

feature("who left every household keeps their own page, and a child stays one", {
    when() {
        const found = {}
        system(() => {
            person("HAL")
            joins("HAL", "JONES", "Child", "CHILD")
        })
        as("BOB", "mantle.party.HouseholdServices.end#Member", {
            organizationPartyId: id("JONES"),
            householdMemberId: memberId("HAL", "JONES"),
            endReason: "Moved"
        })
        found.left = groups("HAL")
        system(() => joins("HAL", "SMITH", "Member", "MEMBER"))
        found.grown = groups("HAL")
        return found
    },
    then(it) {
        it.left == "CHILDREN,USERS"
        it.grown == MEMBER_APPS
    }
})

feature("every rule of a membership holds, and what it refuses leaves nothing changed", {
    when() {
        const {userGroupPermissionId} = system(() =>
            make("moqui.security.UserGroupPermission", {userGroupId: "HOME_LAB", userPermissionId: "SQL_RUNNER_WEB", fromDate: 0})
        )
        // who holds the sealed permission may give it: Bob does not, once he has the app no more
        switchApp("BOB", "BOB", "JONES", "HomeLab", false)
        const refused = switchApp("BOB", "CAROL", "JONES", "HomeLab", true)
        const on = open(rows("mantle.party.HouseholdMemberApp", {householdMemberId: memberId("CAROL", "JONES"), appKey: "HomeLab"})).length
        system(() => call("delete#moqui.security.UserGroupPermission", {userGroupPermissionId}))
        return {refused, on}
    },
    then(it) {
        it.refused.includes("sealed") == true
        it.on == 0
        groups("CAROL").includes("LAB") == false
        switchApp("BOB", "BOB", "JONES", "HomeLab", true) == ""
    }
})

feature("an app is set up in a household as the first person there has it", {
    when() {
        const app = {key: "HHA_APP", setUp: "ironstone.hometest.HomeTestServices.note#SetUp"}
        const count = home => rows("moqui.basic.EnumerationType", {description: "Set up " + id(home)}).length
        const found = system(() => {
            const turnOn = (name, home) => {
                const {householdMemberAppId} = make("mantle.party.HouseholdMemberApp", {
                    householdMemberId: memberId(name, home),
                    appKey: app.key,
                    fromDate: 0
                })
                Access().setUpOnce(rows("mantle.party.HouseholdMemberApp", {householdMemberAppId})[0], app)
                return count(home)
            }
            return [turnOn("BOB", "JONES"), turnOn("DAN", "JONES"), turnOn("CAROL", "SMITH")]
        })
        return {found}
    },
    then(it) {
        it.found.join() == "1,1,1"
    }
})

feature("the right over the money asks who the organizer is, an ordinary one does not, and one's own only goes down", {
    expect() {
        capability("BOB", "CAROL", "HOUSEHOLD_MEMBER_MANAGE", true, 10) == ""
        capability("BOB", "CAROL", "PERSONAL_FINANCE_MANAGE", true, 10).includes("Confirm it is you") == true
        capability("BOB", "CAROL", "PERSONAL_FINANCE_MANAGE", true) == ""
        // Carol holds it now, and gives it on
        capability("BOB", "BOB", "PERSONAL_FINANCE_MANAGE", true).includes("PERMISSION_DENIED") == true
        capability("BOB", "CAROL", "HOUSEHOLD_ACCESS_MANAGE", true).includes("PERMISSION_UNAVAILABLE") == true
        // the last organizer
        capability("BOB", "BOB", "HOUSEHOLD_ACCESS_MANAGE", false).includes("LAST_ORGANIZER") == true
    }
})

feature("the grid shows an organizer who differs from their bundle, and nobody else", {
    when() {
        const grid = as("BOB", S + "get#AccessGrid", {householdPartyId: id("JONES")})
        const carol = Array.from(grid.memberList).find(row => row.partyId === id("CAROL"))
        return {grid, carol, refused: as("CAROL", S + "get#AccessGrid", {householdPartyId: id("JONES")}).error}
    },
    then(it) {
        Array.from(it.grid.appList, app => app.appKey).join() == "Today,HomeCommons,HomeComms,maps,Media,Chores,HomeAndAuto,HomeLab,Household"
        it.carol.bundleName == "Member"
        it.carol.apps.HomeLab.on == false
        it.carol.apps.HomeLab.differs == true
        it.carol.apps.Today.differs == false
        // the lab, the members and the money
        it.carol.differCount == 3
        it.refused.includes("PERMISSION_DENIED") == true
    }
})
