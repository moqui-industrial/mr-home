// People, households and a business for the specs of mr-home, made by their prefix, and a service of HOME's as one of them. The bundles, groups and
// grants are HOME's own seed data. CC0.
const PASSWORD = "Lantern-quartz-41!"
const Household = () => ec.resource.script("component://mr-mantle/service/mantle/party/Household.js")
function lib({prefix, call, login, signedInAgo}) {
    const id = name => prefix + "_" + name
    const make = (entity, values) => call("create#" + entity, values)
    const change = (entity, values) => call("update#" + entity, values)
    const rows = (entity, conditions) =>
        Array.from(ec.entity.find(entity).condition(conditions).useCache(false).disableAuthz().list())
    // the group of an app opens a root of the tests; once, as the specs of a run share the database
    const opens = (artifactGroupId, artifactName) => {
        const row = {artifactGroupId, artifactName, artifactTypeEnumId: "AT_XML_SCREEN"}
        if (!rows("moqui.security.ArtifactGroupMember", row).length)
            make("moqui.security.ArtifactGroupMember", {...row, inheritAuthz: "Y"})
    }
    const open = list => list.filter(row => row.thruDate == null || Number(row.thruDate) > Date.now())
    function system(action) {
        login("john.doe")
        const was = ec.artifactExecution.disableAuthz()
        try {
            return action()
        } finally {
            if (!was) ec.artifactExecution.enableAuthz()
        }
    }
    function organization(name, household) {
        const partyId = id(name)
        make("mantle.party.Party", {partyId, partyTypeEnumId: "PtyOrganization", ownerPartyId: partyId})
        make("mantle.party.Organization", {partyId, organizationName: name + " " + prefix})
        for (const roleTypeId of household ? ["OrgInternal", "OrgHousehold"] : ["OrgInternal"])
            make("mantle.party.PartyRole", {partyId, roleTypeId})
        if (household) make("mantle.party.HouseholdProfile", {organizationPartyId: partyId})
    }
    // signsIn: with a password, for the ones the spec acts as
    function account(name, partyId = id(name), signsIn = false) {
        make("moqui.security.UserAccount", {userId: id(name), username: id(name), partyId})
        if (!signsIn) return
        call("org.moqui.impl.UserServices.update#PasswordInternal", {
            userId: id(name),
            newPassword: PASSWORD,
            newPasswordVerify: PASSWORD,
            requirePasswordChange: "N"
        })
    }
    function person(name, signsIn = false) {
        make("mantle.party.Party", {partyId: id(name), partyTypeEnumId: "PtyPerson"})
        make("mantle.party.Person", {partyId: id(name), firstName: name, lastName: "Jones"})
        account(name, id(name), signsIn)
    }
    // as an accepted invitation brings a person in; the new row's id
    const joins = (name, home, kind, bundle) =>
        Household().join({
            organizationPartyId: id(home),
            partyId: id(name),
            memberKindEnumId: "Hmk" + kind,
            householdBundleId: "HOME_" + bundle
        }).householdMemberId
    const memberId = (name, home) =>
        open(rows("mantle.party.HouseholdMember", {partyId: id(name), organizationPartyId: id(home)}))[0]?.householdMemberId
    // the groups of HOME an account is in now
    const groups = name =>
        open(rows("moqui.security.UserGroupMember", {userId: id(name)}))
            .filter(row => Number(row.fromDate) <= Date.now())
            .map(row => row.userGroupId)
            .filter(group => /^(HOME|MAPS)_/.test(group))
            .map(group => group.replace("HOME_", ""))
            .sort()
            .join()
    // Something done as the user with authorization on, under the grant of HOME's Household root or of a page of it: its answer, or {error}. They
    // signed in this many minutes ago
    function doing(name, body, minutes = 0, page = "Household") {
        login(id(name), PASSWORD)
        signedInAgo(minutes)
        ec.artifactExecution.push("component://mr-home/screen/" + page + ".xml", "AT_XML_SCREEN", "AUTHZA_ALL", true)
        try {
            const out = body() || {}
            return ec.message.hasError() ? {error: ec.message.getErrorsString()} : out
        } catch (error) {
            return {error: String(error.message)}
        } finally {
            ec.message.clearErrors()
            ec.artifactExecution.pop()
            for (const key of ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"])
                ec.user.context.remove(key)
            login("john.doe")
        }
    }
    const as = (name, service, parameters, minutes) => doing(name, () => ec.service.sync().name(service).parameters(parameters).call(), minutes)
    return {id, make, change, rows, opens, open, system, organization, account, person, joins, memberId, groups, doing, as, PASSWORD}
}
;({lib})
