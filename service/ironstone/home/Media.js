// Media's pages about libraries (plan/design-media.md §2, §4, §6, §8; MediaServices.xml): what Mantle's services of Media answer, in a home's words, the choices of the
// steps that make a library, and the library with its folder and its share as one. Who may see or do something is said by those services, each called as the
// person. CC0 plus patent grant.
const {call, uncheckedCall, denied, find, one, partyName} = ec.resource.script(
    "component://mr-mantle/service/mantle/ledger/EntityLib.js"
)
const households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
const {householdOf} = ec.resource.script("component://mr-mantle/service/mantle/party/HouseholdShares.js")
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const {read} = ec.resource.script("component://framework/service/org/moqui/admin/AdminCalls.js")
const {toMillis, nowMillis, rowsIn} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const {sizeText} = ec.resource.script("component://mr-boss/service/ironstone/commons/TerminalFile.js")
const {momentText} = ec.resource.script("component://mr-home/service/ironstone/home/HomeLab.js")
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
// The last day of what ends at a moment, for whoever reads it: a share that ends as July 5 begins has July 4
const lastDayText = end => (end ? dateText(toMillis(end) - 1) : "")

// ----- what a library is of -----
const KINDS = {
    MlkPhotos: ["Photos and family videos", "sym_o_photo_library", "${count} photo or video", "${count} photos and videos"],
    MlkMusic: ["Music", "sym_o_library_music", "${count} album or song", "${count} albums and songs"],
    MlkVideos: ["Films and videos", "sym_o_movie", "${count} video", "${count} videos"],
    MlkBooks: ["Books and audiobooks", "sym_o_menu_book", "${count} book", "${count} books"],
    MlkMixed: ["Some of everything", "sym_o_perm_media", "${count} item", "${count} items"]
}
const kindOf = enumId => KINDS[enumId] || KINDS.MlkMixed
const iconOf = enumId => kindOf(enumId)[1]
const kindOptions = () => Object.entries(KINDS).map(([key, [text]]) => ({key, text: L(text)}))

// ----- a library -----
const MAY = {1: "You can look", 2: "You can add files", 3: "You manage it"}
// What wants an answer of who manages it, each a sentence with where it is answered: the page of the library (folders) or its Problems
function attentionOf(row) {
    if (row.closedDate || !(row.level >= MANAGE)) return []
    const lines = [
        [row.awayCount, "folders", "${count} folder is not available", "${count} folders are not available"],
        [row.goneCount, "problems", "${count} folder is not connected any more", "${count} folders are not connected any more"],
        [row.missingCount, "problems", "${count} file was not found", "${count} files were not found"],
        [row.unclearCount, "problems", "${count} new file needs an answer", "${count} new files need an answer"],
        [row.audiobookCount, "problems", "${count} album may be an audiobook", "${count} albums may be audiobooks"],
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
        // answered on its page of problems, and not on its own
        hasProblems: attention.some(line => line.place === "problems"),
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
        "The files are on this server's disk, large ones too. That disk needs a backup of its own. What is removed stays in its history and goes on taking room."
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

// Of a folder that is not connected any more: since when, by whom or why, what the library still lists of it, and until when it can come back
function goneNote({statusMessage, disconnectedDate, disconnectedByName, goneDate, lostCount, mayConnect}) {
    const day = dateText(disconnectedDate)
    const why = statusMessage
        ? say("Disconnected on ${day}. ${why}.", {day, why: statusMessage})
        : disconnectedByName
          ? say("Disconnected on ${day} by ${name}.", {day, name: disconnectedByName})
          : say("Disconnected on ${day}.", {day})
    const lost = lostCount
        ? countText(
              lostCount,
              "The library lists ${count} item of it still, which cannot be opened.",
              "The library lists ${count} items of it still, which cannot be opened."
          )
        : ""
    const until = say(
        mayConnect
            ? "Until ${day} it can be connected again with all that the library knew of it."
            : "The library keeps what it knew of it until ${day}. Who may connect it can connect it again.",
        {day: dateText(goneDate)}
    )
    return [why, lost, until].filter(Boolean).join(" ")
}
// What a new folder waits for: its turn, as this server looks through a few at once
const turnText = ({waitingBefore}) =>
    waitingBefore
        ? countText(
              waitingBefore,
              "It waits for its turn, with ${count} folder of this server before it.",
              "It waits for its turn, with ${count} folders of this server before it."
          )
        : L("It is the next one to be looked through.")

// What a folder does now: {stateText, stateColor, stateNote}
function stateOf(row) {
    if (row.statusId === "MsoDisconnected") return {stateText: L("Not connected"), stateColor: "grey-7", stateNote: goneNote(row)}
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
    if (!row.lastScanDate) return {stateText: L("Connected"), stateColor: "info", stateNote: turnText(row)}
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
        offerText: row.offerThruDate ? say("Offered until ${day}", {day: lastDayText(row.offerThruDate)}) : "",
        excludeCount: String(row.excludePatterns || "")
            .split("\n")
            .filter(Boolean).length
    }
}

// ----- who sees it -----
const MAY_SHARE = {MshContribute: "Can add files", MshManage: "Manages it"}
// Of photos and of music
const LOOKS = {
    noFile: ["Can look, and not save the files", "Can listen, and not save the files"],
    files: ["Can look, and save the files", "Can listen, and save the files"],
    copies: [
        "Can look, and save copies that do not say where they were made",
        "Can listen, and save copies that do not say where they were made"
    ]
}
const mayTextOf = ({permissionEnumId, mayDownload}, seesPlace, isMusic = false) =>
    L(MAY_SHARE[permissionEnumId] || LOOKS[!mayDownload ? "noFile" : seesPlace ? "files" : "copies"][Number(isMusic)])
// The media helper: {state, isOld}. isOld: it answers, and is from before the copies without metadata
function helperState() {
    try {
        const {state, strips} = uncheckedCall("org.moqui.media.MediaServices.get#MediaStatus").status || {}
        return {state: state || "unavailable", isOld: state === "ready" && !strips}
    } catch (error) {
        ec.logger.warn(`The state of the media helper was not read: ${error.message}`)
        return {state: "unavailable", isOld: false}
    }
}
// What becomes of films and sound for who is not shown where they were made: any of their files may say it, an MP3 too, and the media helper alone makes a copy that does
// not, so without one that can, none of them plays. Of photos this server makes a copy itself
function takesPlaceOut() {
    const {state, isOld} = helperState()
    return ["ready", "starting"].includes(state) && !isOld
}
const hiddenText = () =>
    L(
        takesPlaceOut()
            ? "They have films and music without the place, which this server's media helper takes out."
            : "Films and music do not play for them, as this server has no media helper that can take the place out of the file. Once you show the place, they play."
    )
// The people of a household who do not have Media, but for its guests: what is shared with them, or with everyone there, they open at the address of guests
function withoutMedia(organizationPartyId) {
    const now = ec.user.nowTimestamp
    const inEffect = query => Array.from(query.conditionDate("fromDate", "thruDate", now).list())
    const people = inEffect(find("mantle.party.HouseholdMember", {organizationPartyId})).filter(
        row => row.memberKindEnumId !== "HmkGuest"
    )
    const accounts = new Set(
        rowsIn(
            "moqui.security.UserAccount",
            "partyId",
            people.map(row => row.partyId)
        ).map(row => row.partyId)
    )
    const isOn = ({householdMemberId}) =>
        inEffect(find("mantle.party.HouseholdMemberApp", {householdMemberId, appKey: "Media"})).length > 0
    return people
        .filter(row => accounts.has(row.partyId) && !isOn(row))
        .map(({partyId}) => ({partyId, name: partyName(partyId, {stored: true})}))
}
// What that is for them, in a sentence
const withoutMediaText = people =>
    say(
        people.length === 1
            ? "Media is not turned on for ${names}, who opens it under Today, Shared with you."
            : "Media is not turned on for ${names}, who open it under Today, Shared with you.",
        {names: people.map(person => person.name).join(", ")}
    )
// Of a child their own household decides whether they can open something, and who does not live there is not told what it chose
const childElsewhereText = ({name}) => say("Whether ${name} can open it is for their own household to decide.", {name})
const kindIn = (organizationPartyId, partyId) => households.membershipOf(organizationPartyId, partyId)?.memberKindEnumId
const livesThere = organizationPartyId => ["HmkMember", "HmkChild"].includes(kindIn(organizationPartyId, ec.user.partyId))
// What a share with a household as a whole is for who does not have Media there, in sentences
function openedLines(organizationPartyId) {
    const without = withoutMedia(organizationPartyId)
    if (livesThere(organizationPartyId)) return without.length ? [withoutMediaText(without)] : []
    const isChild = partyId => kindIn(organizationPartyId, partyId) === "HmkChild"
    const others = without.filter(({partyId}) => !isChild(partyId))
    const children = Array.from(households.peopleOf(organizationPartyId)).filter(isChild)
    return [
        ...(others.length ? [withoutMediaText(others)] : []),
        ...children.map(partyId => childElsewhereText({name: partyName(partyId, {stored: true})}))
    ]
}
// ----- who has an album or a playlist, and who may make one -----
const listText = names => {
    if (names.length < 2) return names.join("")
    return say("${names} and ${last}", {names: names.slice(0, -1).join(", "), last: names.at(-1)})
}
const guestText = name => say("${name} (guest)", {name})
const childText = name => say("${name} (child)", {name})
// Who has an album beside the person, as names in a list; empty for nobody
function readerNames(readers) {
    if (!readers) return []
    const people = Array.from(readers.personList)
    const guests = people.filter(person => person.isGuest).map(person => guestText(person.name))
    const others = readers.withHousehold
        ? [L("everyone in the household")]
        : people.filter(person => !person.isGuest).map(person => person.name)
    const all = others.concat(guests)
    return readers.hasOthers ? all.concat(L("others whom you do not know")) : all
}
// Whoever lives there; a guest keeps none
const mayMake = () => {
    const households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
    const mode = households.mode()
    return !!mode && (households.inside(mode) || !mode.householdPartyId)
}

// What else opens a library to whom one share of it is with, in sentences: ending that share does not shut them out then
function stillOpen(share, {shareList, driveList, fileShareList}) {
    const others = Array.from(shareList).filter(other => other.mediaShareId !== share.mediaShareId)
    const named = name => ({name: share.withName, ...name})
    const homeOf = ({userGroupId}) => (userGroupId ? householdOf(userGroupId) : null)
    const partyId = share.userId ? one("moqui.security.UserAccount", {userId: share.userId})?.partyId : null
    const livesIn = householdId => !!partyId && !!householdId && households.peopleOf(householdId).includes(partyId)
    const isIn = ({userGroupId}) =>
        livesIn(homeOf({userGroupId})) ||
        find("moqui.security.UserGroupMember", {userGroupId, userId: share.userId})
            .conditionDate("fromDate", "thruDate", ec.user.nowTimestamp)
            .list().length > 0
    const lines = []
    if (share.userId) {
        const group = others.find(other => other.userGroupId && isIn(other))
        if (others.some(other => other.userId === share.userId))
            lines.push(say("${name} sees it still, by another share", named()))
        else if (group) lines.push(say("${name} sees it still, as everyone in ${group} does", named({group: group.withName})))
    } else {
        const people = others.filter(other => other.userId && other.userId !== ec.user.userId).map(other => other.withName)
        if (people.length) lines.push(say("${names} see it still, by a share of their own", {names: people.join(", ")}))
    }
    const own = new Set([
        share.withName,
        ...others.filter(other => other.userGroupId && share.userId && isIn(other)).map(other => other.withName)
    ])
    for (const {driveName, nameList} of Array.from(driveList || []))
        if (!share.userId || Array.from(nameList).some(name => own.has(name)))
            lines.push(say("People of the drive ${driveName} open its files in Files still", {driveName}))
    for (const {path, withName, isLink} of Array.from(fileShareList || []))
        if (isLink) lines.push(say("Who has the link to ${path} in Files opens that still", {path: path || L("all of it")}))
        else if (!share.userId || own.has(withName))
            lines.push(
                say("${name} opens ${path} in Files still", {name: withName || L("somebody"), path: path || L("all of it")})
            )
    return lines
}
// end#LibraryShare
function endShare({mediaLibraryId, mediaShareId}) {
    const audience = call("mantle.media.MediaAccessServices.get#MediaAudience", {mediaLibraryId})
    const share = Array.from(audience.shareList).find(row => row.mediaShareId === mediaShareId)
    call("mantle.media.MediaAccessServices.end#MediaShare", {mediaShareId})
    return {stillList: share ? stillOpen(share, audience) : []}
}
// get#MediaAudience of a library in words: {audienceText, peopleList, lineList}. A line says what is open beside the library, or what a share opens
function audienceOf(mediaLibraryId, {isHousehold, showLocation, mediaKindEnumId}, sources) {
    const {out, failure} = read("mantle.media.MediaAccessServices.get#MediaAudience", {mediaLibraryId})
    if (!out) return {audienceText: failure, peopleList: [], lineList: []}
    const sees = share => share.showLocation ?? showLocation
    const isMusic = mediaKindEnumId === "MlkMusic"
    const peopleList = Array.from(out.shareList || [], share => {
        const isMe = share.userId === ec.user.userId
        const still = isMe ? [] : stillOpen(share, out)
        return {
            mediaShareId: share.mediaShareId,
            withName: isMe ? say("${name} (you)", {name: share.withName}) : share.withName,
            plainName: share.withName,
            mayText: mayTextOf(share, sees(share), isMusic),
            untilText: share.thruDate ? say("Until ${day}", {day: lastDayText(share.thruDate)}) : "",
            endText: still.length ? say("${what}.", {what: still.join(". ")}) : L("They do not see it from their next click on."),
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
    const home = Array.from(out.shareList || []).find(share => share.withKind === "household")
    if (home) {
        const organizationPartyId = householdOf(home.userGroupId)
        const isAtHome = livesThere(organizationPartyId)
        const words = isAtHome
            ? "The children of the household see it too. Its guests do not."
            : "The guests of the household do not see it by this."
        lineList.push(...[L(words), ...openedLines(organizationPartyId)].map(text => ({text})))
    }
    if (views.length) {
        const isHidden = !views.every(sees)
        lineList.push({
            text: L(
                !isHidden
                    ? "Who sees it is shown where photos, films and recordings were made."
                    : views.some(sees)
                      ? "Who sees it is shown where photos, films and recordings were made, but for a share that says otherwise."
                      : "Who can only look is not shown where photos, films and recordings were made."
            )
        })
        if (isHidden) lineList.push({text: hiddenText()})
        if (views.some(share => share.mayDownload && sees(share)))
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
// get#Problems, for who manages the library: {library, missingList, unclearList, replacedList, songList, spokenList, bookList, sameList, unreadableList, unreadList, moreText}. A picture is there
// for a file that is
const LISTED = 100
// What a press acts on is what was shown: a file with its content and its state then, as one word of a parameter, and those of several with a comma between
const shownKey = ({mediaFileId, contentTag, statusId}) =>
    [mediaFileId, contentTag, statusId].map(part => encodeURIComponent(part || "")).join(":")
const shownOf = keys =>
    (keys == null ? [] : typeof keys === "string" ? keys.split(",") : Array.from(keys, String)).filter(Boolean).map(key => {
        const [mediaFileId, contentTag, statusId] = key.split(":").map(decodeURIComponent)
        return {mediaFileId, contentTag, statusId: statusId || null}
    })
// For a field that chooses a file (find#LibraryFiles)
const fileOptions = fileList => Array.from(fileList || [], file => ({value: shownKey(file), label: file.path}))
const pictured = file => ({
    ...file,
    sizeText: sizeText(file.fileSize),
    picture:
        ["MitPhoto", "MitVideo"].includes(file.itemTypeEnumId) ||
        /\.(jpe?g|png|webp|gif|heic|heif|avif|tiff?|bmp)$/i.test(file.path)
            ? {mediaFileId: file.mediaFileId, revision: file.revision, size: 320}
            : null
})
function problems({mediaLibraryId}) {
    const {library: found, sourceList} = call(LIBRARIES + "get#MediaLibrary", {mediaLibraryId})
    const {problemList, unreadList, bookList} = call("mantle.media.MediaItemServices.get#MediaProblems", {mediaLibraryId, limit: LISTED})
    const folders = new Map(Array.from(sourceList || [], row => [row.mediaSourceId, folder(row)]))
    const goneList = Array.from(sourceList || []).filter(row => row.needsAnswer)
    const placed = row => {
        const at = folders.get(row.mediaSourceId)
        return {...row, shownKey: shownKey(row), folderText: at?.placeText || "", canTrash: !!at?.canWrite && !!at?.isOpen}
    }
    const ofKind = kind => Array.from(problemList || []).filter(row => row.problemKind === kind)
    const unclear = ofKind("unclear").map(row => ({
        ...pictured(placed(row)),
        candidateList: Array.from(row.candidateList || [], file => ({
            ...file,
            shownKeys: [row, file].map(shownKey).join(","),
            sinceText: dateText(file.missingDate)
        }))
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
        unclearList: unclear.filter(row => !row.isReplaced && !row.isForAlbum),
        replacedList: unclear.filter(row => row.isReplaced),
        songList: unclear.filter(row => row.isForAlbum),
        // albums that may be audiobooks
        spokenList: ec.resource.script("component://mr-home/service/ironstone/home/Audiobooks.js").possible({mediaLibraryId}),
        // books of one title and author in two folders
        bookList: Array.from(bookList || [], ({book, other}) => ({
            pairKey: [book.mediaItemId, other.mediaItemId].join(" "),
            title: [book.title, book.authorName].filter(Boolean).join(" · "),
            path: book.path,
            otherPath: other.path,
            sharedText:
                book.isShown || other.isShown ? L("Others have one of them by a share. If they are the same, they have both files.") : ""
        })),
        sameList: ofKind("duplicate").map(group => {
            const fileList = Array.from(group.fileList, file => pictured(placed(file)))
            const isOnly = file => file.isAlone && !!file.mediaItemId
            return {
                sizeText: sizeText(group.fileSize),
                // of one with more files than this nothing is taken away here, as all of it would go
                isPart: !fileList.some(isOnly),
                shownKeys: fileList.map(file => file.shownKey).join(","),
                fileList: fileList.map(file => {
                    const kept = fileList.find(other => other !== file)
                    return {
                        ...file,
                        canRemove: isOnly(file),
                        canTrash: file.canTrash && isOnly(file),
                        keptKey: kept.shownKey,
                        keptText: say("${folder}: ${path}", {folder: kept.folderText, path: kept.path})
                    }
                })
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

// ----- what was taken out, and the trash -----
// get#Removed, for who adds to the library: {library, removedList, trashedList, moreText}
function removed({mediaLibraryId}) {
    const {library: found, sourceList} = call(LIBRARIES + "get#MediaLibrary", {mediaLibraryId})
    const out = call("mantle.media.MediaItemServices.get#MediaRemoved", {mediaLibraryId, limit: LISTED})
    const folders = new Map(Array.from(sourceList || [], row => [row.mediaSourceId, placeText(row)]))
    const told = row => ({
        ...row,
        whereText: [folders.get(row.mediaSourceId), row.path].filter(Boolean).join(": "),
        countText: row.fileCount > 1 ? countText(row.fileCount, "${count} file", "${count} files") : ""
    })
    const {manages} = out.library
    return {
        library: {...shown(found), manages},
        removedList: Array.from(out.removedList, row => ({
            ...told(row),
            dateText: say("Taken out on ${day}", {day: dateText(row.removedDate)}),
            noteText: row.isThere ? "" : L("Its file is not there now. Put back, it is listed as not found.")
        })),
        trashedList: Array.from(out.trashedList, row => {
            const [day, name] = [dateText(row.trashedDate), row.trashedByName]
            return {
                ...told(row),
                dateText: name
                    ? say("In the trash since ${day}, by ${name}", {day, name})
                    : say("In the trash since ${day}", {day}),
                untilText: row.goneDate
                    ? say("Until ${day}, then it is deleted", {day: dateText(row.goneDate)})
                    : L("Until somebody deletes it"),
                noteText:
                    row.reasonText || (row.isPlaceTaken ? L("Another file is where it was, so it cannot be put back now.") : ""),
                // the files that are in the trash as the page is shown, which a press is about
                trashIds: Array.from(row.trashIdList).join(","),
                canRestore: row.isOpen && !row.isPlaceTaken,
                canDelete: row.isOpen && manages,
                deleteText: L(
                    row.hasHistory
                        ? "Its small pictures and everybody's place in it go too, and nothing brings those back. The history of the storage keeps the file, and goes on taking room."
                        : "The file, its small pictures and everybody's place in it go too, and nothing brings them back."
                )
            }
        }),
        moreText: out.hasMore ? say("Only the latest ${count} of each are listed.", {count: numberText(LISTED)}) : ""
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
        folderList: found.slice(0, MOST).map(({name, path, isOffered, isSomebodys}) => ({
            name,
            path,
            isOffered: !!isOffered,
            isSomebodys: !!isSomebodys
        })),
        isSomebodys: !!out?.isSomebodys,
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

// What is made of the answers, for the last step: {isReady, rows, noteText, othersText, mark}. mark says what was shown: with another one the page shows it again
function summaryOf(draft, {householdPartyId, householdName, isHousehold}) {
    const place = draft.libraryName
        ? placeOptions(householdPartyId, isHousehold).find(option => option.key === draft.place)
        : null
    // one of the household takes an answer to who can see it
    if (!place || (isHousehold && !draft.sharesWithAll))
        return {isReady: false, rows: [], noteText: "", othersText: null, mark: ""}
    const isShared = isHousehold && draft.sharesWithAll === "Y"
    const folderText = place.hasFolders ? ": " + (draft.path ? String(draft.path).split("/").join(" / ") : L("all of it")) : ""
    const rows = [
        ["Name", draft.libraryName],
        ["What is in it", kindOptions().find(kind => kind.key === draft.mediaKindEnumId)?.text],
        ["Whose", isHousehold ? householdName : L("Yours")],
        ["Files", place.text + folderText],
        [
            "Who can see it",
            isShared ? say("Everyone in ${householdName}, children too", {householdName}) : L("Only you, until you share it")
        ],
        ...(isShared
            ? [
                  [
                      "Where things were made",
                      L(draft.showLocation === "Y" ? "Shown to all who see it" : "Not shown to who can only look")
                  ]
              ]
            : [])
    ].map(([label, value]) => ({label: L(label), value}))
    const found = {isReady: true, rows, noteText: place.note, othersText: place.hasFolders ? othersIn(draft.place) : null}
    return {...found, mark: ec.resource.digestText(JSON.stringify([householdPartyId, isHousehold, draft, found]))}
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

const operations = {libraries, library, problems, removed, endShare, createLibrary}
;({
    execute: (name, parameters) => operations[name](parameters),
    kindOptions,
    iconOf,
    everyOptions,
    placeOptions,
    places,
    placeOf,
    targetOf,
    listing,
    browse,
    othersIn,
    summaryOf,
    helperState,
    takesPlaceOut,
    withoutMedia,
    withoutMediaText,
    childElsewhereText,
    openedLines,
    listText,
    guestText,
    childText,
    readerNames,
    mayMake,
    stillOpen,
    mayTextOf,
    shownOf,
    fileOptions,
    countText,
    numberText,
    dateText,
    lastDayText,
    L,
    say
})
