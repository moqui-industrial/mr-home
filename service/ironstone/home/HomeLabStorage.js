// Home Lab's Storage (plan/design-core-apps.md §10.3; HomeLabServices.xml get#StorageUse): what a person's own things take, by where they are, against what
// they may have; what the household's drive takes, for its members and children; and for who looks after the server its disks. Nobody is told of another
// person's use, an organizer neither, and not that there is any. The drives are those that the framework answers to the person in this household
// (HouseholdFiles.js), asked before a kept count is read; mail and messages are counted by the person's own account. CC0 plus patent grant.
const {call} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {shared: householdDrive} = ec.resource.script("component://mr-mantle/service/mantle/party/HouseholdFiles.js")
const {treeBytes, inTrash, reachable} = ec.resource.script("component://framework/service/org/moqui/resource/DrivePaths.js")
const {nowMillis} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const {sizeText} = ec.resource.script("component://mr-boss/service/ironstone/commons/TerminalFile.js")
const appPaths = ec.resource.script("component://mr-boss/service/ironstone/shared/AppPaths.js")
const {isOperator, momentText} = ec.resource.script("component://mr-home/service/ironstone/home/HomeLab.js")
const {page} = ec.resource.script("component://mr-mantle/service/mantle/record/RecordRoutes.js")
const L = text => ec.l10n.localize(text)
const say = (words, values) => ec.resource.expand(words, "", values)

// ----- The files of a drive -----
// A drive of 100,000 files takes most of a second to count. What took longer than SLOW is kept for a short while (the cache's own time, MoquiConf.xml), by the
// drive and so the same for whoever has it; a quick count is made anew, so that who empties the trash sees the room at once
const CACHE = "ironstone.home.storage"
const [SLOW, LIMIT, MOST_FOLDERS] = [500, 10000, 5]

// The bytes of a drive's files, as its quota counts them, by the folders at its top. What is not counted by `until`, or cannot be read, is left out, and
// isWhole says so
function count(drive, until) {
    const root = drive.rootLocation.replace(/\/+$/, "")
    const parts = []
    let [loose, isWhole] = [0, true]
    // the folder is made with the first file
    const children = ec.resource.getLocationReference(root).getExists() ? Array.from(ec.resource.getChildChanges(root)) : []
    for (const child of children) {
        if (child.isFile) {
            loose += Number(child.size || 0)
            continue
        }
        const left = until - Date.now()
        const bytes = left > 0 && reachable(child) ? treeBytes({...drive, rootLocation: root + "/" + child.name}, left) : null
        if (bytes == null) isWhole = false
        else parts.push({kind: inTrash(child.name) ? "trash" : "folder", name: child.name, bytes})
    }
    parts.push({kind: "loose", name: "", bytes: loose})
    return {
        bytes: parts.reduce((sum, part) => sum + part.bytes, 0),
        isWhole,
        parts: parts
            .filter(part => part.bytes > 0)
            .sort((a, b) => b.bytes - a.bytes)
            .slice(0, MOST_FOLDERS),
        fileCount: drive.quotaFiles != null && isWhole ? Number(ec.resource.getTreeFileCount(root)) : null
    }
}
function counted(drive, until) {
    const cache = ec.cache.getCache(CACHE)
    const kept = cache.get(drive.driveId)
    if (kept) return JSON.parse(kept)
    const began = Date.now()
    let found = {bytes: 0, isWhole: false, parts: [], fileCount: null}
    try {
        found = count(drive, until)
    } catch (error) {
        // the other drives are counted all the same
        ec.logger.error(`Drive ${drive.driveId} was not counted for Home Lab's Storage: ${error.message}`)
    }
    if (Date.now() - began > SLOW) cache.put(drive.driveId, JSON.stringify({...found, countedDate: nowMillis()}))
    return found
}

// ----- In words -----
const usedText = (used, most, isWhole = true) => {
    const size = isWhole ? sizeText(used) : used > 0 ? say("more than ${used}", {used: sizeText(used)}) : L("Not known now")
    return most == null ? size : say("${used} of ${most}", {used: size, most: sizeText(most)})
}
// Nearly full from where the bar of Files changes its color
const NEARLY = 0.9
const FILES_WORDS = {
    own: ["Your files are full: ${used} of ${most}. Nothing more is taken.", "Your files are nearly full: ${used} of ${most}."],
    household: [
        "The household's files are full: ${used} of ${most}. Nothing more is taken.",
        "The household's files are nearly full: ${used} of ${most}."
    ],
    other: ["${name} is full: ${used} of ${most}. Nothing more is taken.", "${name} is nearly full: ${used} of ${most}."]
}
// The sentence for what is full or nearly so, null for what has room or no limit
function fullness([full, nearly], used, most, toText, name) {
    if (most == null || used == null || used < most * NEARLY) return null
    return say(used >= most ? full : nearly, {name, used: toText(used), most: toText(most)})
}
const countText = value => say("${count} files", {count: ec.l10n.format(value, "#,##0")})
const driveWarnings = (words, drive, bytes, fileCount) =>
    [
        fullness(words, bytes, drive.quotaBytes, sizeText, drive.driveName),
        fullness(words, fileCount, drive.quotaFiles, countText, drive.driveName)
    ].filter(Boolean)

const place = (drive, more) => appPaths.path("files", {drive: drive.driveId, ...more})
const foldersOf = (drive, {parts}) =>
    parts.map(({kind, name, bytes}) => ({
        name: kind === "trash" ? L("Trash") : kind === "loose" ? L("Not in a folder") : name,
        sizeText: sizeText(bytes),
        link: place(drive, kind === "trash" ? {view: "trash"} : kind === "folder" ? {path: name} : {})
    }))
const keptText = ({countedDate}) =>
    countedDate
        ? say("Counted ${when}. What changed since then shows within a few minutes.", {when: momentText(countedDate)})
        : ""

// ----- Mail and messages, by the sums of the sizes that their rows have -----
const own = (entity, conditions) => ec.entity.find(entity).condition(conditions).disableAuthz()
// The person's own mail accounts, each with an address by what it keeps; a shared one is nobody's own. Only one that gets its mail here is held to a quota
function mailRows() {
    const accounts = own("moqui.basic.email.EmailAccount", {ownerUserId: ec.user.userId})
        .condition("accountKindEnumId", "not-equals", "EakShared")
        .orderBy("emailAccountId")
        .list()
    return Array.from(accounts, account => {
        const used =
            toNumber(own("moqui.basic.email.EmailAccountBytes", {emailAccountId: account.emailAccountId}).one()?.totalBytes) || 0
        const isHosted =
            account.accountKindEnumId === "EakHosted" &&
            !own("moqui.basic.email.EmailServer", {emailServerId: account.emailServerId}).one()?.storeHost
        const most = isHosted
            ? toNumber(account.quotaBytes) || toNumber(ec.factory.getConfValue("email-client@mailbox-quota")) || null
            : null
        const name = account.emailAddress || account.accountName || ""
        return {title: L("Mail"), note: name, used, most, warning: fullness(MAIL_WORDS, used, most, sizeText, name)}
    }).filter(row => row.used > 0)
}
const MAIL_WORDS = [
    "The mail of ${name} is full: ${used} of ${most}. New mail waits or goes back to who sent it.",
    "The mail of ${name} is nearly full: ${used} of ${most}."
]
function messageBytes() {
    const sum = own("moqui.chat.ChatAttachmentBytes", {uploadedByUserId: ec.user.userId}).one()
    return ["fileBytes", "renditionBytes", "mediaBytes"].reduce((total, name) => total + (toNumber(sum?.[name]) || 0), 0)
}

// ----- The server's disks, for who looks after it: the levels of the conf's resource-watch, as Today and the framework's Monitor have them -----
const LEVELS = {
    ok: ["Enough room", "positive"],
    warning: ["Nearly full", "warning"],
    critical: ["Nearly full", "negative"]
}
const disks = () =>
    Array.from((ec.factory.getStatusMap(false) || {}).Resources?.Filesystems || [], row => {
        const [text, color] = LEVELS[row.level] || ["Not known", "grey-7"]
        return {
            title: row.mountPoint,
            holdsText: Array.from(row.holds || []).join(", "),
            roomText: say("${free} left of ${most}", {free: sizeText(row.availableBytes), most: sizeText(row.totalBytes)}),
            stateText: L(text),
            stateColor: color
        }
    })

// ----- The household's libraries in Media that the person sees, by what their files take. One of the person's own is in their files -----
function libraries() {
    const {libraryList} = call("ironstone.home.MediaServices.get#Libraries", {withSizes: true})
    return Array.from(libraryList || [])
        .filter(row => row.isHousehold)
        .map(row => ({
            title: row.libraryName,
            note: countText(row.fileCount || 0),
            sizeText: sizeText(row.fileBytes || 0),
            link: page("page.mediaLibrary", {mediaLibraryId: row.mediaLibraryId})?.url || null
        }))
}

// get#StorageUse
function storageUse() {
    const until = Date.now() + LIMIT
    const {driveList, personalDriveId} = call("org.moqui.resource.FileServices.get#UserDrives", {skipPersonalCreation: true})
    const drives = Array.from(driveList)
    const householdDriveId = householdDrive()
    const personal = drives.find(({driveId}) => driveId === personalDriveId)
    const ofHousehold = householdDriveId && drives.find(({driveId}) => driveId === householdDriveId)
    // drives of one's own that others may be on. The household's has an owner too, and is everybody's
    const others = drives.filter(({driveId, isOwner, isPersonal}) => isOwner && !isPersonal && driveId !== householdDriveId)

    const rows = []
    const warnings = []
    const files = personal ? counted(personal, until) : {bytes: 0, isWhole: true, parts: []}
    // the recordings of one's calls count toward the quota of one's files
    const recordings = Number(
        ec.service
            .sync()
            .name("org.moqui.call.CallRecordingServices.get#RecordingBytes")
            .parameters({userId: ec.user.userId})
            .disableAuthz()
            .call()?.recordingBytes || 0
    )
    rows.push({
        title: L("My files"),
        note: "",
        sizeText: usedText(files.bytes, null, files.isWhole),
        link: personal ? place(personal) : null
    })
    if (recordings) rows.push({title: L("Recordings of my calls"), note: "", sizeText: sizeText(recordings), link: null})
    if (personal) warnings.push(...driveWarnings(FILES_WORDS.own, personal, files.bytes + recordings, files.fileCount))

    let household = null
    if (ofHousehold) {
        const found = counted(ofHousehold, until)
        warnings.push(...driveWarnings(FILES_WORDS.household, ofHousehold, found.bytes, found.fileCount))
        household = {
            sizeText: usedText(found.bytes, ofHousehold.quotaBytes, found.isWhole),
            keptText: keptText(found),
            folders: foldersOf(ofHousehold, found),
            link: place(ofHousehold)
        }
    }
    for (const drive of others) {
        const found = counted(drive, until)
        rows.push({
            title: drive.driveName,
            note: L("Files you share"),
            sizeText: usedText(found.bytes, drive.quotaBytes, found.isWhole),
            link: place(drive)
        })
        warnings.push(...driveWarnings(FILES_WORDS.other, drive, found.bytes, found.fileCount))
    }
    for (const {title, note, used, most, warning} of mailRows()) {
        rows.push({title, note, sizeText: usedText(used, most), link: null})
        if (warning) warnings.push(warning)
    }
    const sent = messageBytes()
    if (sent) rows.push({title: L("Messages"), note: L("Pictures and files you sent"), sizeText: sizeText(sent), link: null})

    const most = personal?.quotaBytes
    return {
        warnings,
        useList: rows,
        quotaText:
            most == null
                ? ""
                : say(
                      recordings
                          ? "Your files and recordings take ${used} of the ${most} you may have."
                          : "Your files take ${used} of the ${most} you may have.",
                      {
                          used: usedText(files.bytes + recordings, null, files.isWhole),
                          most: sizeText(most)
                      }
                  ),
        keptText: keptText(files),
        folders: personal ? foldersOf(personal, files) : [],
        household,
        libraryList: libraries(),
        isOperator: isOperator(),
        disks: isOperator() ? disks() : []
    }
}
;({storageUse, count})
