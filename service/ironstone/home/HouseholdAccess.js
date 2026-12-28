// Which user groups of HOME an account is in, by what the records of its person say (plan/design-core-apps.md §1.1, §3.5): the root
// groups of the apps that are on for them in any household, HOME_CHILDREN for a child in any, and HOME_GUESTS for somebody from
// outside. A group opens an app's root, or marks the account; what its person may do in a household is a scoped permission that Mantle
// keeps (mantle.party.HouseholdServices, the one writer of who is in a household). Mantle knows none of these groups, so rules on
// the entities call update here in the transaction of each write that matters (entity/HouseholdAccess.eecas.xml).
//
// Every write goes through the framework's rules of a membership (Security.eecas.xml): they hold with authorization disabled too, so
// a group of HOME that somebody gave a sealed permission is not handed out here. The groups are those of Apps.js alone. A
// membership that HOME did not write (byHousehold) is neither ended nor doubled.
// CC0 plus patent grant.
const {APPS, GUESTS, CHILDREN, STAFF_GROUPS, GROUPS, appOf, titleOf} = ec.resource.script(
    "component://mr-home/service/ironstone/home/Apps.js"
)
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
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
// The first stretch of a wanted period that none of the others covers, or null
function uncovered(wanted, others) {
    let {from} = wanted
    const sorted = others.filter(other => other.thru > other.from).sort((a, b) => a.from - b.from)
    for (const other of sorted) if (other.from <= from && other.thru > from) from = other.thru
    const thru = Math.min(wanted.thru, ...sorted.map(other => other.from).filter(start => start > from))
    return from < thru ? {from, thru} : null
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
// The period each group is wanted for from now, none for a group not wanted.
// Who has left every household stays what they last were there: leaving does not make a child's account an ordinary one, nor a guest
// somebody of the server's own. A new place, or for a guest or a former child a place in a business, does.
function wantedOf(partyId, userId) {
    const wanted = new Map()
    const all = partyId ? Array.from(find(MEMBER, {partyId}).useCache(false).list()) : []
    if (!all.length) return wanted
    const here = all.filter(row => active(row))
    const last = Math.max(...all.map(row => period(row).thru))
    const kinds = (here.length ? here : all.filter(row => period(row).thru === last)).map(row => row.memberKindEnumId)
    const outside = () => uncovered(ALWAYS(), staffPeriods(partyId, userId))
    if (kinds.includes(CHILD)) wanted.set(CHILDREN, here.length ? ALWAYS() : outside())
    else if (kinds.every(kind => kind === GUEST)) wanted.set(GUESTS, outside())
    const on = new Set(here.flatMap(({householdMemberId}) => appsOf(householdMemberId)))
    for (const {key, group, everyone} of APPS) if (everyone || on.has(key)) wanted.set(group, ALWAYS())
    return wanted
}
const appsOf = householdMemberId =>
    Array.from(find(APP, {householdMemberId}).useCache(false).list())
        .filter(row => active(row))
        .map(row => row.appKey)

// ===== writing =====
const stamp = millis => (Number.isFinite(millis) ? new Date(millis).toISOString() : null)
// Put the account's memberships of one group in step: HOME's own row for the period wanted that no membership of others covers
function settle(userId, userGroupId, wanted) {
    const now = nowMillis()
    const seats = Array.from(find(SEAT, {userGroupId, userId}).useCache(false).list())
    const others = seats.filter(row => row.byHousehold !== "Y")
    const mine = seats.filter(row => row.byHousehold === "Y" && period(row).thru >= now && period(row).thru > period(row).from)
    const due = wanted && uncovered(wanted, others.map(period))
    const kept = due && mine.find(row => period(row).from <= due.from && period(row).thru >= due.from)
    for (const row of mine) {
        // one that has not begun ends as it begins
        const thru = row === kept ? due.thru : Math.max(now, period(row).from)
        if (thru === period(row).thru || (row !== kept && period(row).thru <= now)) continue
        row.set("thruDate", stamp(thru))
        row.update()
    }
    if (!due || kept) return
    const row = ec.entity.makeValue(SEAT)
    row.setFields({userGroupId, userId, fromDate: stamp(due.from), thruDate: stamp(due.thru), byHousehold: "Y"}, true, null, null)
    row.create()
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
    const were = ec.artifactExecution.disableAuthz()
    try {
        for (const {userId: id} of known) {
            // held until the transaction ends, so that of two changes at once, in two households, the second sees the first
            const account = find(ACCOUNT, {userId: id}).forUpdate(true).one()
            const wanted = wantedOf(account.partyId, id)
            for (const group of GROUPS) settle(id, group, wanted.get(group) || null)
        }
    } finally {
        if (!were) ec.artifactExecution.enableAuthz()
    }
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
// A row of an app for a member was made, or changed
function appChanged(row, made) {
    const member = one(MEMBER, {householdMemberId: row.householdMemberId})
    if (member) update({partyId: member.partyId})
    if (made) setUpOnce(row, appOf(row.appKey))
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
    call(HOUSEHOLDS + "store#MemberApps", {...inHousehold(p), appList: [{appKey: app.key, on: truthy(p.on)}]})
}
// store#MemberCapability: Mantle's store#MemberPermissions for one (Household.js storePermissions)
const storeCapability = p =>
    call(HOUSEHOLDS + "store#MemberPermissions", {
        ...inHousehold(p),
        permissionList: [{userPermissionId: text(p.userPermissionId), on: truthy(p.on)}]
    })
// get#AccessGrid: the household's people by app and capability, for who organizes it. An app or capability that a person's kind never
// has is not in their maps; the ones that differ from their bundle are counted, so the page can say who differs.
function accessGrid(p) {
    const {householdPartyId} = p
    const {memberList} = call(HOUSEHOLDS + "find#Members", {organizationPartyId: householdPartyId})
    if (!access.hasIn("HOUSEHOLD_ACCESS_MANAGE", householdPartyId))
        denied("PERMISSION_DENIED", "An organizer of the household does that, or gives you leave to")
    const byKey = (list, field) =>
        Object.fromEntries(Array.from(list, ({on, fromBundle, ...row}) => [row[field], {on, fromBundle, differs: on !== fromBundle}]))
    const people = Array.from(memberList, member => {
        const {appList, permissionList} = call(HOUSEHOLDS + "get#Member", {
            organizationPartyId: householdPartyId,
            householdMemberId: member.householdMemberId
        })
        const apps = byKey(appList, "appKey")
        const capabilities = member.hasAccount ? byKey(permissionList, "userPermissionId") : {}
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

;({update, appChanged, setUpOnce, storeApp, storeCapability, accessGrid})
