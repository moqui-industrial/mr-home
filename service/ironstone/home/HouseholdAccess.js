// Which user groups of HOME an account is in, by what the records of its person say (plan/design-core-apps.md §1.1, §3.5): the root
// groups of the apps that are on for them in any household, HOME_CHILDREN for a child in any, and HOME_GUESTS for somebody from
// outside. A group opens an app's root, or marks the account; what its person may do in a household is a scoped permission that Mantle
// keeps (mantle.party.HouseholdServices, the one writer of who is in a household). Mantle knows none of these groups, so rules on
// the entities call update here in the transaction of each write that matters (entity/HouseholdAccess.eecas.xml).
//
// Every write goes through the framework's rules of a membership (Security.eecas.xml): they hold with authorization disabled too, so
// a group of HOME that somebody gave a sealed permission is not handed out here. The groups are those of Apps.js alone. A
// membership that HOME did not write (byHousehold, of Mantle's UserGroupMember) is neither ended nor doubled, and one that is given while
// HOME's is open takes its place (makeRoom). HOME's own, ended or changed by anybody else, is put back as the records say.
// CC0 plus patent grant.
const {APPS, GUESTS, CHILDREN, STAFF_GROUPS, GROUPS, appOf, titleOf, neededBy} = ec.resource.script(
    "component://mr-home/service/ironstone/home/Apps.js"
)
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const childAccount = () => ec.resource.script("component://mr-home/service/ironstone/home/ChildAccount.js")
const {text, yes: truthy, nowMillis} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const {find, one, rows, active, ms, denied, call, uncheckedCall} = lib

const ACCOUNT = "moqui.security.UserAccount"
const SEAT = "moqui.security.UserGroupMember"
const MEMBER = "mantle.party.HouseholdMember"
const APP = "mantle.party.HouseholdMemberApp"
const [GUEST, CHILD] = ["HmkGuest", "HmkChild"]

// ===== periods, [from, thru) in milliseconds =====
const period = row => ({from: ms(row.fromDate) ?? -Infinity, thru: ms(row.thruDate) ?? Infinity})
const ALWAYS = () => ({from: nowMillis(), thru: Infinity})
// The stretches of a wanted period that none of the others covers, in their order
function uncovered(wanted, others) {
    const found = []
    let at = wanted.from
    for (const other of others.filter(other => other.thru > other.from).sort((a, b) => a.from - b.from)) {
        if (other.from > at) found.push({from: at, thru: Math.min(other.from, wanted.thru)})
        at = Math.max(at, other.thru)
        if (at >= wanted.thru) break
    }
    return at < wanted.thru ? found.concat({from: at, thru: wanted.thru}) : found
}

// ===== what the records say =====
// When somebody works for a business of this server, or is staff or runs it by a group: now and later
function staffPeriods(partyId, userId) {
    const businesses = new Set(households.businessIds())
    const works = Array.from(
        find("mantle.party.PartyRelationship", {fromPartyId: partyId})
            .condition("relationshipTypeEnumId", "in", ["PrtAgent", "PrtEmployee", "PrtMember"])
            .useCache(false)
            .list()
    ).filter(row => businesses.has(row.toPartyId))
    const groups = Array.from(find(SEAT, {userId}).condition("userGroupId", "in", STAFF_GROUPS).useCache(false).list())
    return works.concat(groups).map(period)
}
// The periods each group is wanted for from now, none for a group not wanted.
// Who has left every household stays what they last were there: leaving does not make a child's account an ordinary one, nor a guest
// somebody of the server's own. A guest's place, had before or taken after, changes nothing for a child. A place as a member does,
// and for a guest or a former child one in a business, while they have it.
function wantedOf(partyId, userId) {
    const wanted = new Map()
    const all = partyId ? Array.from(find(MEMBER, {partyId}).useCache(false).list()) : []
    if (!all.length) return wanted
    const here = all.filter(row => active(row))
    // the kinds they are now, or were last, by the rows given; none for no row
    const kindsOf = places => {
        const last = Math.max(...places.map(row => period(row).thru))
        const now = places.filter(row => active(row))
        return (now.length ? now : places.filter(row => period(row).thru === last)).map(row => row.memberKindEnumId)
    }
    const outside = () => uncovered(ALWAYS(), staffPeriods(partyId, userId))
    if (kindsOf(all.filter(row => row.memberKindEnumId !== GUEST)).includes(CHILD))
        wanted.set(CHILDREN, here.some(row => row.memberKindEnumId === CHILD) ? [ALWAYS()] : outside())
    if (kindsOf(all).every(kind => kind === GUEST)) wanted.set(GUESTS, outside())
    const on = new Set(here.flatMap(({householdMemberId}) => appsOf(householdMemberId)))
    for (const {key, group, everyone} of APPS) if (everyone || on.has(key)) wanted.set(group, [ALWAYS()])
    return wanted
}
const appsOf = householdMemberId =>
    Array.from(find(APP, {householdMemberId}).useCache(false).list())
        .filter(row => active(row))
        .map(row => row.appKey)

// ===== writing =====
// Whether a write of a membership is this file's own, which asks for no other look at the account
const OWN = "homeGroupsWritten"
const writing = () => ec.context.sharedMap[OWN] === true
function own(action) {
    const shared = ec.context.sharedMap
    const before = shared[OWN]
    const were = ec.artifactExecution.disableAuthz()
    shared[OWN] = true
    try {
        return action()
    } finally {
        shared[OWN] = before
        if (!were) ec.artifactExecution.enableAuthz()
    }
}
// The account, for this transaction alone until it ends, so that of two changes at once, in two households, the second sees the first.
// By the name of a membership and not on the account's row, which a step of the same operation may write in a transaction of its
// own (the end of its sessions, Mantle's Lifecycle.js) and would wait for this one
function held(userId) {
    ec.entity.lockGrantPeriods(SEAT, GUESTS, userId)
    return find(ACCOUNT, {userId}).useCache(false).one()
}
// past the cache, which still has a row as it was before the write that a rule follows
const seatsOf = (userGroupId, userId) => Array.from(find(SEAT, {userGroupId, userId}).useCache(false).list())
const stamp = millis => (Number.isFinite(millis) ? new Date(millis).toISOString() : null)
// Put the account's memberships of one group in step: HOME's own rows for the periods wanted, where no membership of others covers them
function settle(userId, userGroupId, wanted) {
    const now = nowMillis()
    const seats = seatsOf(userGroupId, userId)
    const others = seats.filter(row => row.byHousehold !== "Y").map(period)
    const mine = seats.filter(row => row.byHousehold === "Y" && period(row).thru >= now && period(row).thru > period(row).from)
    // the end of each row that goes on, by its id, and the periods that have no row
    const kept = new Map()
    const missing = []
    for (const due of wanted.flatMap(each => uncovered(each, others))) {
        const row = mine.find(row => {
            const {from, thru} = period(row)
            const begins = from === due.from || (due.from <= now && from <= due.from)
            return begins && thru >= due.from && !kept.has(row.userGroupMemberId)
        })
        if (row) kept.set(row.userGroupMemberId, due.thru)
        else missing.push(due)
    }
    const endAt = (row, thru) => {
        if (thru === period(row).thru) return
        row.set("thruDate", stamp(thru))
        row.update()
    }
    const [going, ending] = [true, false].map(keeps => mine.filter(row => kept.has(row.userGroupMemberId) === keeps))
    // first those that end, as two rows may not be of one time; one that has not begun ends as it begins
    for (const row of ending) endAt(row, Math.min(period(row).thru, Math.max(now, period(row).from)))
    for (const row of going) endAt(row, kept.get(row.userGroupMemberId))
    for (const {from, thru} of missing) {
        const row = ec.entity.makeValue(SEAT)
        row.setFields({userGroupId, userId, fromDate: stamp(from), thruDate: stamp(thru), byHousehold: "Y"}, true, null, null)
        row.create()
    }
}
// A membership of a group of HOME that somebody else gives, or moves: HOME's own ends where it begins, so that both are not of one time,
// which the framework refuses. Before the write; what is wanted after the end of the given one is written after it (update).
function makeRoom(given, stored) {
    const value = field => (!stored || given.isFieldGiven(field) ? given[field] : stored[field])
    const wanted = period({fromDate: value("fromDate"), thruDate: value("thruDate")})
    const meets = row => period(row).from < wanted.thru && wanted.from < period(row).thru && period(row).from < period(row).thru
    const [userId, userGroupId] = [value("userId"), value("userGroupId")]
    if (!userId || !userGroupId || wanted.from >= wanted.thru) return
    own(() => {
        const read = () =>
            seatsOf(userGroupId, userId).filter(
                row => row.userGroupMemberId !== given.userGroupMemberId && meets(row)
            )
        if (!read().some(row => row.byHousehold === "Y")) return
        held(userId)
        const met = read()
        // one that meets another given one is refused, and leaves HOME's
        if (met.some(row => row.byHousehold !== "Y")) return
        for (const row of met) {
            row.set("thruDate", stamp(Math.max(wanted.from, period(row).from)))
            row.update()
        }
    })
}
// A membership of a group of HOME, or of who works here, was written: by this file, or by somebody else
function membershipChanged({userId}) {
    if (!writing()) update({userId})
}
// Put the groups of a person's accounts, or of one account, in step with the records. A closed account too: it may be opened again.
function update({partyId, userId}) {
    if (!partyId && !userId) return
    const accounts = rows(ACCOUNT, userId ? {userId} : {partyId})
    // somebody no household ever had, and an account that has nothing of HOME's
    const known = accounts.filter(
        account =>
            (account.partyId && find(MEMBER, {partyId: account.partyId}).useCache(false).limit(1).list().length) ||
            find(SEAT, {userId: account.userId, byHousehold: "Y"}).useCache(false).limit(1).list().length
    )
    if (!known.length) return
    own(() => {
        for (const {userId: id} of known) {
            const wanted = wantedOf(held(id).partyId, id)
            for (const group of GROUPS) settle(id, group, wanted.get(group) || [])
        }
    })
}

// The app's own service makes what a household needs for it, as the app is on for the first person there
function setUpOnce(row, app) {
    if (!app?.setUp) return
    const householdPartyId = one(MEMBER, {householdMemberId: row.householdMemberId}).organizationPartyId
    const people = rows(MEMBER, {organizationPartyId: householdPartyId}).map(member => member.householdMemberId)
    const before = Array.from(
        find(APP, {appKey: row.appKey}).condition("householdMemberId", "in", people).useCache(false).limit(2).list()
    ).some(other => other.householdMemberAppId !== row.householdMemberAppId)
    if (!before) uncheckedCall(app.setUp, {householdPartyId})
}
// A row of an app for a member was made, or changed: also what counts of the app on their badge (Apps.js count)
function appChanged(row, made) {
    const member = one(MEMBER, {householdMemberId: row.householdMemberId})
    const app = appOf(row.appKey)
    if (member) update({partyId: member.partyId})
    if (member && app?.count)
        uncheckedCall("mantle.party.PartyServices.publish#PartyShellCounts", {partyIdList: [member.partyId]})
    if (made) setUpOnce(row, app)
}

// ===== the services =====
// Mantle's are called with the caller's authorization: one disabled here would answer the recent sign-in they ask for
const HOUSEHOLDS = "mantle.party.HouseholdServices."
const inHousehold = p => ({organizationPartyId: p.householdPartyId, householdMemberId: p.householdMemberId})
// store#MemberApp: Mantle's store#MemberApps for one app of HOME's, whose rules hold (Household.js storeApps)
function storeApp(p) {
    const app = appOf(text(p.appKey))
    if (!app) denied("APP_UNAVAILABLE", "That app is not for a person of this kind")
    if (app.everyone && !truthy(p.on)) denied("APP_FOR_EVERYONE", app.title + " is on for everyone")
    if (app.organizing && !truthy(p.on)) {
        const {member} = call(HOUSEHOLDS + "get#Member", {organizationPartyId: p.householdPartyId, householdMemberId: p.householdMemberId})
        if (neededBy(member, app)) denied("APP_NEEDED", "Who organizes the household needs this app")
    }
    call(HOUSEHOLDS + "store#MemberApps", {...inHousehold(p), appList: [{appKey: app.key, on: truthy(p.on)}]})
}
// store#MemberCapability: Mantle's store#MemberPermissions for one (Household.js storePermissions). A child's links are a switch of their account
function storeCapability(p) {
    const {LINK, LINKS, store} = childAccount()
    const userPermissionId = text(p.userPermissionId)
    if (userPermissionId === LINK && one(MEMBER, {householdMemberId: p.householdMemberId})?.memberKindEnumId === CHILD)
        return store({...p, switchKey: LINKS})
    call(HOUSEHOLDS + "store#MemberPermissions", {...inHousehold(p), permissionList: [{userPermissionId, on: truthy(p.on)}]})
}
// get#AccessGrid: the household's people by app and capability, for who organizes it. An app or capability that a person's kind never
// has is not in their maps; the ones that differ from their bundle are counted, so the page can say who differs.
function accessGrid(p) {
    const {householdPartyId} = p
    const {memberList} = call(HOUSEHOLDS + "find#Members", {organizationPartyId: householdPartyId})
    if (!access.hasIn("HOUSEHOLD_ACCESS_MANAGE", householdPartyId))
        denied("PERMISSION_DENIED", "An organizer of the household does that, or gives you leave to")
    const byKey = (list, field) =>
        Object.fromEntries(Array.from(list, ({[field]: key, ...row}) => [key, {...row, differs: row.on !== row.fromBundle}]))
    const people = Array.from(memberList, member => {
        const {appList, permissionList} = call(HOUSEHOLDS + "get#Member", {
            organizationPartyId: householdPartyId,
            householdMemberId: member.householdMemberId
        })
        const apps = byKey(appList, "appKey")
        const capabilities = member.hasAccount ? byKey(permissionList, "userPermissionId") : {}
        const {LINK, linksOn} = childAccount()
        // a child's links as their own page has them
        if (member.memberKindEnumId === CHILD && capabilities[LINK]) {
            const on = linksOn(member.partyId)
            capabilities[LINK] = {...capabilities[LINK], on, differs: on !== capabilities[LINK].fromBundle}
        }
        for (const app of APPS) if (apps[app.key]) apps[app.key].needed = neededBy(member, app)
        const differCount = [apps, capabilities].flatMap(map => Object.values(map)).filter(state => state.differs).length
        return {...member, bundleName: one("mantle.party.HouseholdBundle", {householdBundleId: member.householdBundleId})?.description, apps, capabilities, differCount}
    })
    const permissionIds = new Set(people.flatMap(person => Object.keys(person.capabilities)))
    return {
        appList: APPS.filter(app => people.some(person => person.apps[app.key])).map(({key, everyone}) => ({
            appKey: key,
            title: titleOf(key),
            switched: !everyone
        })),
        capabilityList: Array.from(permissionIds, userPermissionId => ({
            userPermissionId,
            description: one("moqui.security.UserPermission", {userPermissionId})?.description || userPermissionId
        })),
        memberList: people
    }
}

;({update, makeRoom, membershipChanged, appChanged, setUpOnce, storeApp, storeCapability, accessGrid})
