// Media's pages about libraries (plan/design-media.md §2, §4, §6, §8; MediaServices.xml): what Mantle's services of Media answer, in a home's words, the choices of the
// steps that make a library, and the library with its folder and its share as one. Who may see or do something is said by those services, each called as the
// person. CC0 plus patent grant.
const {call, denied} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const {read} = ec.resource.script("component://framework/service/org/moqui/admin/AdminCalls.js")
const {toMillis, nowMillis} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const {sizeText} = ec.resource.script("component://mr-boss/service/ironstone/commons/TerminalFile.js")
const {momentText} = ec.resource.script("component://mr-home/service/ironstone/home/HomeLab.js")
const {revisionOf} = ec.resource.script("component://mr-mantle/service/mantle/media/MediaBytes.js")
const LIBRARIES = "mantle.media.MediaLibraryServices."
const FILES = "org.moqui.resource.FileServices."
const [VIEW, CONTRIBUTE, MANAGE] = [1, 2, 3]
const L = words => ec.l10n.localize(words)
const say = (words, values) => ec.resource.expand(words, "", values)
const numberText = value => ec.l10n.format(Number(value) || 0, "#,##0")
// one and many are whole sentences, each with ${count}
const countText = (value, one, many) => say(Number(value) === 1 ? one : many, {count: numberText(value)})
const DAY = 86400000
const dateText = value => (value ? ec.l10n.format(new Date(toMillis(value)), "MMM d, yyyy") : "")

// ----- what a library is of -----
const KINDS = {
    MlkPhotos: ["Photos and family videos", "sym_o_photo_library", "${count} photo or video", "${count} photos and videos"],
    MlkMusic: ["Music", "sym_o_library_music", "${count} album or song", "${count} albums and songs"],
    MlkVideos: ["Films and videos", "sym_o_movie", "${count} video", "${count} videos"],
    MlkBooks: ["Books and audiobooks", "sym_o_menu_book", "${count} book", "${count} books"],
    MlkMixed: ["Some of everything", "sym_o_perm_media", "${count} item", "${count} items"]
}
const kindOf = enumId => KINDS[enumId] || KINDS.MlkMixed
const kindOptions = () => Object.entries(KINDS).map(([key, [text]]) => ({key, text: L(text)}))

// ----- a library -----
const MAY = {1: "You can look", 2: "You can add files", 3: "You manage it"}
// What wants an answer of who manages it, each a sentence with where it is answered: the page of the library (folders) or its Problems
function attentionOf(row) {
    if (row.closedDate || !(row.level >= MANAGE)) return []
    const lines = [
        [row.awayCount, "folders", "${count} folder is not available", "${count} folders are not available"],
        [row.missingCount, "problems", "${count} file was not found", "${count} files were not found"],
        [row.unclearCount, "problems", "${count} new file needs an answer", "${count} new files need an answer"],
        [
            row.unreadableCount,
            "problems",
            "${count} file or folder could not be read",
            "${count} files and folders could not be read"
        ]
    ]
    return lines.filter(([count]) => count > 0).map(([count, place, one, many]) => ({place, text: countText(count, one, many)}))
}
// row: of get#MediaLibraries or get#MediaLibrary
function shown(row) {
    const [kindText, icon, one, many] = kindOf(row.mediaKindEnumId)
    const isHousehold = !!row.organizationPartyId
    const attention = attentionOf(row)
    return {
        ...row,
        kindText: L(kindText),
        icon,
        isHousehold,
        whoseText: isHousehold
            ? L("The household's##Whose")
            : row.isMine
              ? L("Yours")
              : say("Shared by ${name}", {name: row.ownerName || L("somebody")}),
        mayText: L(MAY[row.level] || MAY[VIEW]),
        itemsText: row.itemCount ? countText(row.itemCount, one, many) : L("Nothing yet"),
        // who sees it is for who manages it to know
        audienceText: row.audienceText || "",
        closedText: row.closedDate
            ? say("Closed ${day}. Until ${until} it can be opened again", {
                  day: dateText(row.closedDate),
                  until: dateText(toMillis(row.closedDate) + 30 * DAY)
              })
            : "",
        isGone: !!row.closedDate && toMillis(row.closedDate) + 30 * DAY < nowMillis(),
        attention,
        attentionText: attention.map(line => line.text).join(". ")
    }
}
// get#Libraries
function libraries({withSizes}) {
    const {libraryList} = call(LIBRARIES + "get#MediaLibraries", {withSizes: !!withSizes})
    const all = Array.from(libraryList || [], shown).filter(row => !row.isGone)
    return {
        libraryList: all.filter(row => !row.closedDate),
        closedList: all.filter(row => row.closedDate)
    }
}

// ----- the folder of a library, where it is and how it is -----
// Where a new library of the household keeps its files, by the storage that create#MediaLibrary takes, with what is to know of it
const PLACES = {
    home: ["In HOME", "Kept in this server's database, and in its backup. Earlier versions of a file are kept."],
    homeHistory: [
        "In HOME, with full history",
        "Kept in this server's database, and in its backup. What is removed stays in its history and goes on taking room."
    ],
    diskHistory: [
        "On this server's disk, with full history",
        "The disk needs a backup of its own. The large files are kept in this server's database, and in its backup."
    ]
}
const STORAGES = {home: "folder", homeHistory: "gitDb", diskHistory: "gitLocal"}
const DISK_NOTE = "The files stay where they are, on a disk of this server. That disk needs a backup of its own."
const FILES_NOTE = "The files stay where they are in Files, and are in the backup of this server's database."
function placeText({storageKind, placeName, path, isMine, ownerName}) {
    const top =
        storageKind === "offer"
            ? placeName || L("Offered storage")
            : storageKind !== "drive"
              ? L(PLACES[storageKind]?.[0] || PLACES.home[0])
              : placeName || (isMine ? L("My files") : say("The files of ${name}", {name: ownerName || L("somebody")}))
    return path ? top + " / " + String(path).split("/").join(" / ") : top
}
const noteOf = ({storageKind, isOnDisk}) => L(PLACES[storageKind]?.[1] || (isOnDisk ? DISK_NOTE : FILES_NOTE))
const HOUR = 60
const EVERY = {
    15: "Every 15 minutes",
    [HOUR]: "Every hour",
    [6 * HOUR]: "Every 6 hours",
    [24 * HOUR]: "Every day",
    [7 * 24 * HOUR]: "Every week"
}
const everyText = minutes => (EVERY[minutes] ? L(EVERY[minutes]) : say("Every ${count} minutes", {count: numberText(minutes)}))
// The choices of how often, with the one it has now
const everyOptions = (now = null) =>
    Array.from(new Set(Object.keys(EVERY).concat(now ? [String(now)] : [])), Number)
        .sort((left, right) => left - right)
        .map(minutes => ({key: String(minutes), text: everyText(minutes)}))

// What a folder does now: {stateText, stateColor, stateNote}
function stateOf(row) {
    if (row.statusId === "MsoDisconnected")
        return {
            stateText: L("Taken away"),
            stateColor: "grey-7",
            // of one that nobody took away, why it is gone and until when it is kept
            stateNote:
                row.statusMessage ||
                say("Until ${day} it can be connected again with all that the library knew of it.", {day: dateText(row.goneDate)})
        }
    if (!row.isOpen || row.statusId === "MsoUnavailable")
        return {stateText: L("Not available"), stateColor: "negative", stateNote: row.statusMessage || ""}
    if (row.statusId === "MsoPaused")
        return {
            stateText: L("Paused"),
            stateColor: "grey-7",
            stateNote: L("Nobody looks for changes in it. Its files are there as before.")
        }
    if (row.isUnderWay)
        return {
            stateText: L("Looking for changes"),
            stateColor: "info",
            stateNote: row.seenCount ? countText(row.seenCount, "${count} file so far", "${count} files so far") : ""
        }
    if (!row.lastScanDate)
        return {stateText: L("Connected"), stateColor: "info", stateNote: L("It is looked through within a minute.")}
    return {stateText: L("Connected"), stateColor: "positive", stateNote: row.statusMessage || ""}
}
const sizeOf = row =>
    row.fileCount
        ? say("${files}, ${size}", {
              files: countText(row.fileCount, "${count} file", "${count} files"),
              size: sizeText(row.fileBytes)
          })
        : L("No files yet")
function folder(row) {
    const isGone = row.statusId === "MsoDisconnected"
    return {
        ...row,
        placeText: placeText(row),
        noteText: noteOf(row),
        ...stateOf(row),
        isGone,
        isPaused: row.statusId === "MsoPaused",
        sizeText: isGone ? "" : sizeOf(row),
        everyText: isGone ? "" : everyText(row.scanEveryMinutes),
        everyList: everyOptions(row.scanEveryMinutes),
        lastText: row.lastScanDate && !isGone ? say("Looked through ${when}", {when: momentText(row.lastScanDate)}) : "",
        writeText: isGone ? "" : L(row.canWrite ? "Files can be added here" : "Files are only read here"),
        offerText: row.offerThruDate ? say("Offered until ${day}", {day: dateText(row.offerThruDate)}) : "",
        excludeCount: String(row.excludePatterns || "")
            .split("\n")
            .filter(Boolean).length
    }
}

// ----- who sees it -----
const SHARES = {
    MshView: ["Can look, and save the files", "Can look, and not save the files"],
    MshContribute: ["Can add files", "Can add files"],
    MshManage: ["Manages it", "Manages it"]
}
const mayTextOf = ({permissionEnumId, mayDownload}) => L((SHARES[permissionEnumId] || SHARES.MshView)[mayDownload ? 0 : 1])
// get#MediaAudience of a library in words: {audienceText, peopleList, lineList}. A line says what is open beside the library, or what a share opens
function audienceOf(mediaLibraryId, {isHousehold, showLocation}, sources) {
    const {out, failure} = read("mantle.media.MediaAccessServices.get#MediaAudience", {mediaLibraryId})
    if (!out) return {audienceText: failure, peopleList: [], lineList: []}
    const peopleList = Array.from(out.shareList || [], share => {
        const isMe = share.userId === ec.user.userId
        return {
            mediaShareId: share.mediaShareId,
            withName: isMe ? say("${name} (you)", {name: share.withName}) : share.withName,
            plainName: share.withName,
            mayText: mayTextOf(share),
            untilText: share.thruDate ? say("Until ${day}", {day: dateText(share.thruDate)}) : "",
            // who made a library of the household has it by a share, and does not shut themself out here
            canEnd: !isMe
        }
    })
    const views = Array.from(out.shareList || []).filter(share => share.permissionEnumId === "MshView")
    const lineList = Array.from(out.driveList || [], ({text, nameList}) => ({
        isWider: true,
        text: say("${text}: ${names}. They open its files in Files, whatever the library says.", {
            text,
            names: Array.from(nameList).join(", ")
        })
    }))
    for (const {path, withName, isLink} of Array.from(out.fileShareList || []))
        lineList.push({
            isWider: true,
            text: say(
                isLink ? "Shared in Files by a link: ${path}. ${name} opens it." : "Shared in Files: ${path}, with ${name}.",
                {
                    path: path || L("all of it"),
                    name: withName || L("somebody")
                }
            )
        })
    if (Array.from(out.shareList || []).some(share => share.withKind === "household"))
        lineList.push({text: L("The children of the household see it too. Its guests do not.")})
    if (views.length) {
        lineList.push({
            text: L(
                showLocation || views.some(share => share.showLocation)
                    ? "Who sees it is shown where photos were taken, but for a share that says otherwise."
                    : "Who can only look is not shown where photos were taken."
            )
        })
        if (views.some(share => share.mayDownload && (share.showLocation ?? showLocation)))
            lineList.push({
                text: L(
                    "Who may save a file and see where it was taken opens it by its address in Files too, and no file beside it."
                )
            })
    }
    if (sources.length)
        lineList.push({
            text: L(
                "A folder that is connected opens the files that are in the library to all who see the library, and not the folder itself or any other file in it."
            )
        })
    if (isHousehold) lineList.push({text: L("An organizer who is not in this list does not see the library.")})
    return {audienceText: out.audienceText, peopleList, lineList}
}

// get#Library
function library(asked) {
    const out = call(LIBRARIES + "get#MediaLibrary", {mediaLibraryId: asked.mediaLibraryId, mediaSourceId: asked.mediaSourceId})
    const row = shown({...out.library, ...out.problems})
    const all = Array.from(out.sourceList || [], folder)
    const sources = all.filter(source => !source.isGone)
    const manages = row.level >= MANAGE
    return {
        library: {
            ...row,
            manages,
            adds: row.level >= CONTRIBUTE,
            waitingText: out.waitingCount
                ? countText(
                      out.waitingCount,
                      "${count} new file is being read. Its picture and details come by themselves.",
                      "${count} new files are being read. Their pictures and details come by themselves."
                  )
                : "",
            helperText: out.helperCount
                ? countText(
                      out.helperCount,
                      "Of ${count} video or sound file only the name is known: this server has no media helper to read more.",
                      "Of ${count} video and sound files only the names are known: this server has no media helper to read more."
                  )
                : "",
            isBusy: sources.some(source => source.isUnderWay)
        },
        folderList: sources,
        goneList: all.filter(source => source.isGone),
        audience: manages && !row.closedDate ? audienceOf(row.mediaLibraryId, row, sources) : null
    }
}

// ----- what the looks for changes could not settle -----
// get#Problems, for who manages the library: {library, missingList, unclearList, replacedList, sameList, unreadableList, unreadList, moreText}. A picture is there
// for a file that is
const LISTED = 100
const pictured = file => ({
    ...file,
    sizeText: sizeText(file.fileSize),
    picture:
        ["MitPhoto", "MitVideo"].includes(file.itemTypeEnumId) ||
        /\.(jpe?g|png|webp|gif|heic|heif|avif|tiff?|bmp)$/i.test(file.path)
            ? {mediaFileId: file.mediaFileId, revision: revisionOf(file), size: 320}
            : null
})
function problems({mediaLibraryId}) {
    const {library: found, sourceList} = call(LIBRARIES + "get#MediaLibrary", {mediaLibraryId})
    const {problemList, unreadList} = call("mantle.media.MediaItemServices.get#MediaProblems", {mediaLibraryId, limit: LISTED})
    const folders = new Map(Array.from(sourceList || [], row => [row.mediaSourceId, folder(row)]))
    const goneList = Array.from(sourceList || []).filter(row => row.statusId === "MsoDisconnected" && row.statusMessage)
    const placed = row => {
        const at = folders.get(row.mediaSourceId)
        return {...row, folderText: at?.placeText || "", canTrash: !!at?.canWrite && !!at?.isOpen}
    }
    const ofKind = kind => Array.from(problemList || []).filter(row => row.problemKind === kind)
    const unclear = ofKind("unclear").map(row => ({
        ...pictured(placed(row)),
        candidateList: Array.from(row.candidateList || [], file => ({...file, sinceText: dateText(file.missingDate)}))
    }))
    const kinds = ["missing", "unclear", "unreadable", "duplicate"]
    return {
        library: shown(found),
        goneList: goneList.map(row => folders.get(row.mediaSourceId)),
        missingList: ofKind("missing").map(row => ({
            ...placed(row),
            sinceText: say("Not found since ${day}", {day: dateText(row.missingDate)}),
            canRemove: !!row.mediaItemId && row.isWholeMissing
        })),
        unclearList: unclear.filter(row => !row.isReplaced),
        replacedList: unclear.filter(row => row.isReplaced),
        sameList: ofKind("duplicate").map(group => {
            const fileList = Array.from(group.fileList, file => pictured(placed(file)))
            // two files of one item go together, so there is nothing to choose
            const isOneItem = new Set(fileList.map(file => file.mediaItemId)).size < fileList.length
            return {
                sizeText: sizeText(group.fileSize),
                isOneItem,
                idText: fileList.map(file => file.mediaFileId).join(","),
                fileList: fileList.map(file => ({
                    ...file,
                    canRemove: !isOneItem && !!file.mediaItemId,
                    canTrash: file.canTrash && !isOneItem && !!file.mediaItemId
                }))
            }
        }),
        unreadableList: ofKind("unreadable").map(row => ({
            ...placed(row),
            nextText: row.nextWorkDate
                ? say("Tried again on ${day}", {day: dateText(row.nextWorkDate)})
                : L("Tried again when the file changes")
        })),
        unreadList: Array.from(unreadList || [], row => ({
            ...placed(row),
            nameText: row.path || L("The folder itself"),
            reasonText: row.reason || L("It could not be read")
        })),
        moreText: kinds.some(kind => ofKind(kind).length >= LISTED)
            ? say("Only the first ${count} of each kind are listed. Answer them, and the next ones show.", {
                  count: numberText(LISTED)
              })
            : ""
    }
}

// ----- making one -----
// Drives of Files in which the person manages, and so may connect a folder: {driveId, name, isMine, peopleText}
function drives() {
    const {driveList} = call(FILES + "get#UserDrives", {skipPersonalCreation: true})
    return Array.from(driveList || [])
        .filter(drive => drive.level >= 3 && drive.driveKindEnumId !== "RdkRecords")
        .map(({driveId, driveName, isPersonal, isOwner}) => ({
            driveId,
            isMine: !!isPersonal && !!isOwner,
            name: isPersonal ? L("My files") : driveName
        }))
}
// The places to choose a folder in, for a library of the person or of the household: {key, name, text, note, isWritable}. key is offer:<id> or drive:<id>
function places(organizationPartyId) {
    const offers =
        organizationPartyId && access.hasIn("MEDIA_SOURCE_USE", organizationPartyId)
            ? Array.from(call(LIBRARIES + "get#MediaSourceOffers", {organizationPartyId}).offerList || [])
            : []
    return offers
        .map(offer => ({
            key: "offer:" + offer.mediaSourceOfferId,
            name: offer.label,
            text: say("In ${name}, offered by who runs this server", {name: offer.label}),
            note: L(DISK_NOTE) + (offer.canWrite ? "" : " " + L("HOME only reads it: nothing is added to it or taken out.")),
            isWritable: offer.canWrite
        }))
        .concat(
            drives().map(({driveId, name}) => ({
                key: "drive:" + driveId,
                name,
                text: say("In a folder of ${name}, in Files", {name}),
                note: L(FILES_NOTE),
                isWritable: true
            }))
        )
}
// The choices of the step Where, {key, text, note, hasFolders}: the library's own place first, and then folders that are there already
function placeOptions(householdPartyId, isHousehold) {
    const own = isHousehold
        ? Object.entries(PLACES).map(([key, [text, note]]) => ({key, text: L(text), note: L(note)}))
        : [
              {
                  key: "mine",
                  text: L("In a new folder of My files"),
                  note: L(
                      "Kept in this server's database, and in its backup. The files count toward the room that your files may take."
                  )
              }
          ]
    return own.concat(places(isHousehold ? householdPartyId : null).map(place => ({...place, hasFolders: true})))
}
const placeOf = (key, organizationPartyId) => places(organizationPartyId).find(place => place.key === key) || null
const targetOf = key => {
    const [, kind, id] = /^(offer|drive):(.+)$/.exec(String(key || "")) || []
    return kind === "offer" ? {mediaSourceOfferId: id} : kind === "drive" ? {driveId: id} : null
}
// The service that answers the folders at a path of such a place, with its parameters
function listing(key, path) {
    const target = targetOf(key)
    if (!target) denied("STORAGE_UNKNOWN", L("Choose where the files are kept"))
    return [target.mediaSourceOfferId ? LIBRARIES + "get#OfferedFolders" : FILES + "list#Folder", {...target, path}]
}
// The folders at a path, for a page on which a person looks for one: {failure, folderList: {name, path}, moreText, parentPath, chosenText}. failure is a
// sentence, as a disk may be away. service: as listing answers it
const MOST = 200
function browse([service, parameters]) {
    const {out, failure} = read(service, parameters, L("That folder is not there"))
    const found = Array.from(out?.folderList || Array.from(out?.fileList || []).filter(row => row.isDirectory))
    const steps = String(parameters.path || "")
        .split("/")
        .filter(Boolean)
    return {
        failure,
        folderList: found.slice(0, MOST).map(({name, path, isOffered}) => ({name, path, isOffered: !!isOffered})),
        moreText: out?.hasMore || found.length > MOST ? L("Only the first 200 folders are listed.") : "",
        parentPath: steps.slice(0, -1).join("/"),
        chosenText: steps.join(" / ")
    }
}

// Who else opens the files of a chosen folder, whatever the library says: the people of its drive. Null for none, and for what was offered, of which
// nobody but who runs the server knows more
function othersIn(key) {
    const {driveId} = targetOf(key) || {}
    if (!driveId) return null
    const members = Array.from(call(FILES + "get#DriveMembers", {driveId}).memberList || []).filter(
        row => row.userId !== ec.user.userId
    )
    if (!members.length) return null
    return say(
        "Also open to people of the drive ${driveName}: ${names}. They open its files in Files, whatever the library says.",
        {
            driveName: drives().find(drive => drive.driveId === driveId)?.name || "",
            names: members.map(row => row.name).join(", ")
        }
    )
}

// create#Library: the library, the folder that it is connected to and its share with the household, or none of them
function createLibrary({householdPartyId, libraryName, mediaKindEnumId, whose, place, path, sharesWithAll, showLocation}) {
    const isHousehold = whose === "household"
    const storage = isHousehold ? STORAGES[place] : place === "mine" ? "folder" : null
    const target = storage ? null : targetOf(place)
    if (!storage && !target) denied("STORAGE_UNKNOWN", L("Choose where the files are kept"))
    const {mediaLibraryId} = call(LIBRARIES + "create#MediaLibrary", {
        libraryName,
        mediaKindEnumId,
        organizationPartyId: isHousehold ? householdPartyId : null,
        storage,
        showLocation: !!showLocation
    })
    if (target) call(LIBRARIES + "add#MediaSource", {mediaLibraryId, ...target, path})
    if (isHousehold && sharesWithAll)
        call("mantle.media.MediaAccessServices.share#Media", {mediaLibraryId, withHousehold: true, mayDownload: true})
    return {mediaLibraryId}
}

const operations = {libraries, library, problems, createLibrary}
;({
    execute: (name, parameters) => operations[name](parameters),
    kindOptions,
    everyOptions,
    placeOptions,
    places,
    placeOf,
    targetOf,
    listing,
    browse,
    othersIn,
    countText,
    numberText,
    dateText,
    L,
    say
})
