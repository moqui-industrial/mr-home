// The files that somebody who leaves a household shares with all of it (plan/design-core-apps.md §6.4; the leaving hook of Apps.js). They stay
// the person's, and the share ends with their place (Mantle's HouseholdThings.js); so they are asked, for each, whether the household keeps a copy
// in its own files. Who shared something with one person alone is not asked, as that is between the two of them. CC0 plus patent grant.
const {call, denied, one, partyName} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {rows, active} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const FILES = "org.moqui.resource.FileServices."
const DRIVE = "moqui.resource.ResourceDrive"
const L = words => ec.l10n.localize(words)
const says = (words, values) => ec.resource.expand(words, "", values)
const nameOf = path => path.slice(path.lastIndexOf("/") + 1)

// What the caller shares with the household's group, [{itemKey, driveId, path, name}]: whole drives of their own, and what is in them
function sharedBy(householdPartyId) {
    const {audienceUserGroupId: userGroupId, driveId: householdDriveId} =
        one("mantle.party.HouseholdProfile", {organizationPartyId: householdPartyId}) || {}
    if (!userGroupId) return []
    const isOwn = driveId => driveId !== householdDriveId && one(DRIVE, {driveId})?.ownerUserId === ec.user.userId
    // a drive that somebody from outside is on too is not known at home, and is copied by nobody
    const isKnown = driveId => call(FILES + "get#DriveAccess", {driveId}).level > 0
    const drives = rows("moqui.resource.ResourceDriveMember", {userGroupId})
        .filter(row => active(row) && isOwn(row.driveId) && isKnown(row.driveId))
        .map(({driveId}) => ({itemKey: "drive:" + driveId, driveId, path: "", name: one(DRIVE, {driveId}).driveName}))
    const whole = new Set(drives.map(({driveId}) => driveId))
    const shares = Array.from(call(FILES + "get#Shares", {}).outgoingList || [])
        .filter(row => row.sharedWithUserGroupId === userGroupId && row.path && row.state === "works")
        .filter(row => isOwn(row.driveId) && !whole.has(row.driveId))
        .map(({shareId, driveId, path}) => ({itemKey: "share:" + shareId, driveId, path, name: nameOf(path)}))
    return [...drives, ...shares]
}
// find#LeavingItems
const items = ({householdPartyId}) =>
    access.inHousehold(householdPartyId, () => ({
        itemList: sharedBy(householdPartyId).map(({itemKey, name}) => ({
            itemKey,
            title: name,
            text: L("You share it with the household"),
            choices: [
                {key: "copy", text: L("Leave a copy in the household's files")},
                {key: "none", text: L("Leave no copy")}
            ]
        }))
    }))

// The folder of the household's drive for what the person leaves: one with their name, made as the first copy goes in
function folderFor({driveId, partyId}) {
    const base = says("From ${name}", {name: partyName(partyId)})
        .replaceAll(/[/#]/g, " ")
        .trim()
    const taken = namesIn(driveId)
    let name = base
    for (let number = 2; taken.has(name); number++) name = `${base} (${number})`
    return call(FILES + "create#Folder", {driveId, name}).newPath
}
const namesIn = driveId => new Set(Array.from(call(FILES + "list#Folder", {driveId}).fileList || [], row => row.name))
// What a try to leave had copied when it failed, {householdMemberId, date, toPath, doneList}: for a day the next one goes on from there, in the same folder
const TRIED = "ironstone.home.leavingFiles"
const DAY = 24 * 60 * 60000
function triedBefore({householdMemberId, driveId}) {
    const kept = JSON.parse(ec.user.getPreference(TRIED) || "null")
    const isOfNow = kept?.householdMemberId === householdMemberId && Date.now() - kept.date < DAY
    return isOfNow && namesIn(driveId).has(nameOf(kept.toPath)) ? kept : null
}
// settle#LeavingItems: with no answers an organizer ended their place, and nothing of the person's is copied, as nobody asked them. Each file and folder is
// copied on its own and committed, in no transaction of the caller's: that would hold the drive while work of its own waits for it
function settle({householdPartyId, householdMemberId, partyId, answers}) {
    const chosen = Object.entries(answers || {})
        .filter(([, choice]) => choice === "copy")
        .map(([key]) => key)
    if (!chosen.length) return
    access.inHousehold(householdPartyId, () => {
        const toDriveId = one("mantle.party.HouseholdProfile", {organizationPartyId: householdPartyId})?.driveId
        if (!toDriveId) denied("DRIVE_UNAVAILABLE", "The household has no files to leave a copy in")
        const tried = triedBefore({householdMemberId, driveId: toDriveId}) || {
            householdMemberId,
            date: Date.now(),
            toPath: folderFor({driveId: toDriveId, partyId}),
            doneList: []
        }
        for (const {itemKey, driveId, path} of sharedBy(householdPartyId)) {
            if (!chosen.includes(itemKey)) continue
            const paths = path ? [path] : Array.from(call(FILES + "list#Folder", {driveId}).fileList || [], row => row.path)
            for (const each of paths) {
                const key = driveId + ":" + each
                if (tried.doneList.includes(key)) continue
                copyOne({driveId, path: each, toDriveId, toPath: tried.toPath})
                tried.doneList.push(key)
                ec.user.setPreference(TRIED, JSON.stringify(tried))
            }
        }
    })
}
function copyOne(place) {
    const {copiedList} = call(FILES + "copy#Resource", {...place, conflictPolicy: "keepBoth"})
    const [{outcome, error}] = Array.from(copiedList)
    if (outcome !== "failed") return
    const reason = error ? L(error) : L("It could not be copied")
    const words = "${name} could not be copied, so you are still in the household. What was copied is kept: ${reason}"
    denied("COPY_FAILED", says(words, {name: nameOf(place.path), reason}))
}

;({items, settle})
