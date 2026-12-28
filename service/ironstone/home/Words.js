// What a permission in a household lets a person do, in the words of HOME's pages for the person themself ("You can ..."). One with no
// words here is told by its own description. CC0 plus patent grant.
const permissionWords = {
    HOUSEHOLD_VIEW: "see who is in the household",
    HOUSEHOLD_SETTINGS_MANAGE: "change its name, address and settings",
    HOUSEHOLD_MEMBER_MANAGE: "invite and add people, and end their place",
    HOUSEHOLD_ACCESS_MANAGE: "decide what each person uses and may do",
    HOUSEHOLD_GUEST_INVITE: "invite guests",
    HOUSEHOLD_LINK_SHARE: "share something by a link that works without an account",
    HOUSEHOLD_CONTACTS_EDIT: "change the household's contacts",
    HOUSEHOLD_ASSIST_MANAGE: "decide what Child Assist may do, once there is one",
    PARTY_LOCATION_EDIT: "change addresses on the map",
    PERSONAL_FINANCE_MANAGE: "look after the household's money"
}
function permissionText(userPermissionId) {
    const words = permissionWords[userPermissionId]
    if (words) return ec.l10n.localize(words)
    const row = ec.entity.find("moqui.security.UserPermission").condition({userPermissionId}).useCache(true).disableAuthz().one()
    return row?.description || userPermissionId
}

;({permissionText})
