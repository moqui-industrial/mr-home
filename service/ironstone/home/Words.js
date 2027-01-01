// What a permission in a household lets a person do, and what a person is there, in the words of HOME's pages ("You can ...", "They can
// ..."). A permission with no words here is told by its own description. CC0 plus patent grant.
const permissionWords = {
    HOUSEHOLD_VIEW: "see who is in the household",
    HOUSEHOLD_SETTINGS_MANAGE: "change its name, address and settings",
    HOUSEHOLD_MEMBER_MANAGE: "invite and add people, and end their place",
    HOUSEHOLD_ACCESS_MANAGE: "decide what each person uses and may do",
    HOUSEHOLD_GUEST_INVITE: "invite guests",
    HOUSEHOLD_LINK_SHARE: "share something by a link that works without an account",
    HOUSEHOLD_CONTACTS_EDIT: "change the household's contacts",
    HOUSEHOLD_VAULT_USE: "keep passwords and codes in a vault",
    MEDIA_LIBRARY_ADD: "make libraries of the household in Media",
    MEDIA_SOURCE_USE: "connect a library in Media to storage that who runs this server offered",
    MEDIA_SHARE_OUTSIDE: "share photos and other media with guests",
    CHORE_VIEW: "see the household's chores and who has them",
    CHORE_DO: "do chores, and add some for oneself or for anyone",
    CHORE_EDIT: "change any chore and say who does it",
    CHORE_ACCEPT: "look at a chore that somebody else did, where it asks for that",
    MAINTENANCE_RESOURCE_VIEW: "see the household's places and belongings",
    MAINTENANCE_RESOURCE_EDIT: "add and change belongings",
    FACILITY_EDIT: "add and change homes and rooms, and who to call about them",
    MAINTENANCE_REQUEST: "report something that is broken",
    MAINTENANCE_REQUEST_VIEW_OWN: "follow what they reported",
    MAINTENANCE_VIEW: "see repairs and care",
    MAINTENANCE_ASSIGNED_VIEW: "see the repairs given to them",
    MAINTENANCE_PLAN: "plan repairs and care",
    MAINTENANCE_EXECUTE: "do repairs and care",
    MAINTENANCE_SUPERVISE: "say who does a repair",
    MAINTENANCE_SETTINGS_EDIT: "change the settings of Home & Auto",
    HOUSEHOLD_VALUE_VIEW: "see what belongings cost and are worth",
    HOUSEHOLD_ASSIST_MANAGE: "decide what Child Assist may do, once there is one",
    PARTY_LOCATION_EDIT: "change addresses on the map",
    PERSONAL_FINANCE_MANAGE: "look after the household's money"
}
// in the order the pages list them
const inOrder = (rows, idOf) => {
    const ids = Object.keys(permissionWords)
    const place = row => (ids.indexOf(idOf(row)) + ids.length + 1) % (ids.length + 1)
    return Array.from(rows).sort((a, b) => place(a) - place(b))
}
// Of a guest, who has less by the same one, and whose page is read by others alone
const guestWords = {CHORE_DO: "do the chores that name them"}
function permissionText(userPermissionId, memberKindEnumId = null) {
    const words = (memberKindEnumId === "HmkGuest" && guestWords[userPermissionId]) || permissionWords[userPermissionId]
    if (words) return ec.l10n.localize(words)
    const row = ec.entity.find("moqui.security.UserPermission").condition({userPermissionId}).useCache(true).disableAuthz().one()
    return row?.description || userPermissionId
}
// What an app lets somebody do, which comes and ends with it, and what of it was given by hand and stays, or null where there is neither; of
// an app of get#Member
function withAppText({permissionIds, byHandIds}, {memberKindEnumId, isSelf}) {
    const say = (words, ids) => {
        const list = inOrder(ids, id => id).map(id => permissionText(id, memberKindEnumId))
        return list.length ? ec.resource.expand(words, "", {list: list.join("; ")}) : null
    }
    const said = [
        say(isSelf ? "With it you can: ${list}." : "With it they can: ${list}.", permissionIds),
        say(
            isSelf
                ? "What was given to you by hand stays when it is turned off: ${list}."
                : "What was given to them by hand stays when it is turned off: ${list}.",
            byHandIds
        )
    ]
    return said.filter(Boolean).join(" ") || null
}
// What somebody is in a household, of a row of find#Members
const kinds = {HmkMember: "Member", HmkChild: "Child", HmkGuest: "Guest"}

// One thing a guest is invited to: "Folder: Trip (Household)"
function thingText({typeText, name, whereText, mayEdit, lessText}) {
    const what = (typeText ? typeText + ": " : "") + name + (whereText ? " (" + whereText + ")" : "")
    if (lessText) return what + ", " + lessText
    return mayEdit ? ec.resource.expand("${what}, to change too", "", {what}) : what
}

// What a guest is invited to, in one line; of what they were not or would not be given it says so
const thingsText = list =>
    Array.from(list || [], thing =>
        thing.isMissed ? ec.resource.expand("${what}, not given", "", {what: thingText(thing)}) : thingText(thing)
    ).join("; ")
// Of a link just made, what it does not give, as who made it may not
const missedText = list => thingsText(Array.from(list || []).filter(thing => thing.isMissed))

// A day of a service (yyyy-MM-dd) as the pages show it, the same one in the zone of whoever reads it
const noonOf = day => ec.l10n.parseTimestamp(day + " 12:00", "yyyy-MM-dd HH:mm", null, "UTC")
const lastDayText = day => (day ? ec.l10n.format(noonOf(day), ec.l10n.localize("MMM d, yyyy"), null, "UTC") : "")
function kindText(member) {
    if (member.untilDay) return ec.resource.expand("Guest until ${day}", "", {day: lastDayText(member.untilDay)})
    return ec.l10n.localize(member.isOrganizer ? "Organizer" : kinds[member.memberKindEnumId])
}
// What one guest reaches, in a line of a list of guests: the first of it, and how much more there is
const SHOWN = 6
function someThingsText(list) {
    const rest = list.length - SHOWN
    const first = thingsText(Array.from(list).slice(0, SHOWN))
    return rest > 0 ? first + "; " + ec.resource.expand("and ${count} more", "", {count: rest}) : first
}
// What a child who is a guest of another household does not have there while their own does not trust it, for who organizes theirs (design-core-apps.md §4.8)
const withoutTrustText = names =>
    [
        "While this household does not trust ${household}, ${name} and the people there write to each other and call only in the rooms with others that they share.",
        "To those of them who are guests of this household ${name} writes as to its other guests.",
        "Files, calendars, events, contacts and live locations that they share with ${name} by name do not arrive, nor photos unless ${name} has Media."
    ]
        .map(words => ec.resource.expand(words, "", names))
        .join(" ")

;({
    withoutTrustText,
    permissionText,
    withAppText,
    inOrder,
    kindText,
    thingText,
    thingsText,
    missedText,
    someThingsText,
    lastDayText
})
