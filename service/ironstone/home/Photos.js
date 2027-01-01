// Media's Photos (plan/design-media.md §1, §6; PhotoServices.xml): the photos and videos that a person sees as the grid and the viewer of the shell take them (mr-moqui docs/ui/
// Qvt-Client.md, "Media grid and viewer"), with the words of the page. Whose they are, and what may be done with them, is said by Mantle's services of
// Media, each called as the person. The address of a file has its revision, and gives nothing to who may not have it. CC0 plus patent grant.
const {call} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {read} = ec.resource.script("component://framework/service/org/moqui/admin/AdminCalls.js")
const {sizeText} = ec.resource.script("component://mr-boss/service/ironstone/commons/TerminalFile.js")
const {L, say, countText, dateText} = ec.resource.script("component://mr-home/service/ironstone/home/Media.js")
const ITEMS = "mantle.media.MediaItemServices."
const NO_DATE = "none"

// ----- days -----
// A day, or a time of the clock with no zone, is read as it is, wherever the person is
const inUtc = (text, pattern) => ec.l10n.format(new Date(text), pattern, null, "UTC")
const wholeDayText = day => inUtc(day + "T00:00:00Z", L("EEEE, MMMM d, yyyy"))
const timeText = local => inUtc(String(local).slice(0, 19) + "Z", L("h:mm a"))
const whenText = ({takenDay, takenLocal}) =>
    !takenDay
        ? L("No date")
        : takenLocal
          ? say("${day} at ${time}", {day: wholeDayText(takenDay), time: timeText(takenLocal)})
          : wholeDayText(takenDay)
const DATED_BY = {
    MtsCamera: "The camera said so",
    MtsName: "By the name of the file",
    MtsFile: "By the time of the file, as nothing else says it",
    MtsPerson: "Set by a person"
}
const datedBy = ({takenSourceEnumId, isZoneAssumed}) =>
    isZoneAssumed
        ? "The camera said so, and not in which time zone: that was assumed"
        : DATED_BY[takenSourceEnumId] || DATED_BY.MtsFile
const monthText = groupId => (groupId === NO_DATE ? L("No date") : inUtc(groupId + "-01T00:00:00Z", L("MMMM yyyy")))

// ----- an item for the grid and the viewer -----
const address = ({mediaFileId, revision}, more = "") =>
    `/apps/mediaFile?mediaFileId=${encodeURIComponent(mediaFileId)}&revision=${encodeURIComponent(revision)}${more}`
const SIZES = [320, 960, 2048]
// Why there is no picture of it, or nothing that plays
function problemOf({isVideo, isRaw, isUnreadable, missingDate, pictureFile, videoFile}) {
    if (missingDate) return say("File not found since ${day}", {day: dateText(missingDate)})
    if (isRaw) return L("This is a camera's raw file, which cannot be shown here.")
    if (isUnreadable) return L(isVideo ? "This video could not be read." : "This photo could not be read.")
    return pictureFile || videoFile ? null : L("Its file is not there.")
}
function photoOf(row) {
    const {mediaItemId, isVideo, pictureFile, videoFile, motionFile, originalFile, takenDay} = row
    return {
        id: mediaItemId,
        width: row.width,
        height: row.height,
        day: takenDay,
        title: row.title,
        line: whenText(row),
        ...(isVideo ? {kind: "video", duration: (row.durationMs || 0) / 1000} : {}),
        isFavorite: row.isFavorite,
        isMotion: !!motionFile,
        placeholder: row.placeholder,
        pictures: pictureFile ? Object.fromEntries(SIZES.map(size => [size, address(pictureFile, "&size=" + size)])) : {},
        // a photo of which no picture can be made is shown by the browser itself, where it can be
        original: originalFile && !isVideo ? address(originalFile) : null,
        video: videoFile ? address(videoFile) : null,
        motion: motionFile ? address(motionFile) : null,
        download: originalFile ? address(originalFile, "&download=true") : null,
        problem: problemOf(row),
        // for who may take it away: what was shown, which goes along when it is
        shownList: row.shownList
    }
}

// ----- the pages -----
// What the page was asked to show, by the names of its address
const filterOf = ({mediaLibraryId, favorites, kind, year, addedByUserId}) => ({
    mediaLibraryId: mediaLibraryId || null,
    isFavorite: favorites === "Y",
    kind: kind || null,
    year: year || null,
    addedByUserId: addedByUserId || null
})
// get#PhotoMonths
function months(parameters) {
    const {groupList, itemCount} = call(ITEMS + "get#MediaTimeline", filterOf(parameters))
    return {
        itemCount,
        groupList: Array.from(groupList, ({groupId, itemCount: count, version}) => ({
            id: groupId,
            count,
            version,
            label: monthText(groupId),
            year: groupId === NO_DATE ? "" : groupId.slice(0, 4)
        }))
    }
}
// get#Photos
function photos({groupId, from, count, ...parameters}) {
    const {itemList} = call(ITEMS + "get#MediaTimelineItems", {...filterOf(parameters), groupId, from, count})
    return {photoList: Array.from(itemList, photoOf)}
}
// get#PhotoChoices
function choices({mediaLibraryId}) {
    const {libraryList, yearList, addedByList} = call(ITEMS + "get#MediaTimelineChoices", {
        mediaLibraryId: mediaLibraryId || null
    })
    const uploads = call(ITEMS + "get#MediaUploadLibraries")
    return {
        libraryList,
        yearList,
        addedByList,
        uploadList: uploads.libraryList,
        closedList: uploads.closedList,
        extensionList: uploads.extensionList
    }
}

const FILE_KINDS = {MetOriginal: "Original##Photo", MetEdited: "Edited", MetMotion: "Motion##Photo", MetAlternate: "Another version"}
const typeText = (contentType, isVideo) => {
    const name = String(contentType || "").split("/")[1] || ""
    const plain = name.replace(/^x-raw-|^x-/, "").toUpperCase()
    return plain || L(isVideo ? "Video" : "Photo")
}
const degrees = (value, positive, negative) =>
    ec.l10n.format(Math.abs(value), "0.0000") + "° " + L(value >= 0 ? positive : negative)
function placeText(mediaItemId) {
    const [place] = Array.from(call(ITEMS + "get#MediaPlaces", {mediaItemIdList: [mediaItemId]}).placeList)
    if (!place) return null
    return [
        degrees(Number(place.latitude), "N##Compass", "S##Compass"),
        degrees(Number(place.longitude), "E##Compass", "W##Compass")
    ].join(", ")
}
// Who can see it, as who adds to its library may know
function seenBy(mediaItemId) {
    const {audienceText, shareList} = call("mantle.media.MediaAccessServices.get#MediaAudience", {mediaItemId})
    const others = Array.from(shareList || []).filter(row => row.userId !== ec.user.userId && row.withKind !== "household")
    const named = Array.from(new Set(others.map(row => row.withName)))
    return {audienceText, nameList: named}
}
// get#Photo: one photo with its details, and where it is in the list that the page shows. A refusal, for what is not there and what is not theirs alike, is failure
function photo({mediaItemId, ...parameters}) {
    const {out} = read(ITEMS + "get#MediaItem", {mediaItemId: mediaItemId || "-"})
    const item = out?.item
    if (!["MitPhoto", "MitVideo"].includes(item?.itemTypeEnumId)) return {failure: L("This photo is not available to you.")}
    const {groupId, itemIndex} = call(ITEMS + "get#MediaTimelinePlace", {...filterOf(parameters), mediaItemId})
    const files = Array.from(out.fileList).filter(row => row.fileRoleEnumId === "MfrContent")
    const held = new Set(Array.from(item.heldFieldList))
    const size = item.width && item.height ? `${item.width} × ${item.height}` : null
    return {
        photo: photoOf(item),
        groupId: groupId ?? null,
        itemIndex: itemIndex ?? null,
        details: {
            id: item.mediaItemId,
            title: item.title,
            description: item.description,
            whenText: whenText(item),
            whenNote: item.takenDay ? L(datedBy(item)) : null,
            takenDay: item.takenDay,
            takenTime: item.takenLocal ? String(item.takenLocal).slice(11, 16) : null,
            placeText: out.seesPlace ? placeText(item.mediaItemId) : null,
            cameraText: item.cameraName,
            lensText: [item.lensName, item.exposureText].filter(Boolean).join(" · ") || null,
            fileList: files.map(row => ({
                kindText: L(FILE_KINDS[row.editionTypeEnumId] || FILE_KINDS.MetAlternate),
                text: [
                    typeText(row.contentType, item.isVideo),
                    row.fileSize == null ? null : sizeText(row.fileSize),
                    row.editionTypeEnumId === "MetOriginal" ? size : null
                ]
                    .filter(Boolean)
                    .join(" · "),
                path: row.path ?? null,
                note: row.workMessage ? L(row.workMessage) : row.isThere ? null : L("Its file is not there.")
            })),
            libraryText: item.libraryName,
            addedText: item.addedDate
                ? item.addedByName
                    ? say("Added ${day} by ${name}", {day: dateText(item.addedDate), name: item.addedByName})
                    : say("Added ${day}", {day: dateText(item.addedDate)})
                : null,
            albumList: Array.from(out.collectionList, row => ({
                id: row.mediaCollectionId,
                name: row.collectionName
            })),
            mayShare: out.mayShare,
            seenBy: out.mayShare ? seenBy(item.mediaItemId) : null,
            mayChange: item.mayChange,
            mayTrash: item.mayTrash,
            mayDownload: out.mayDownload,
            isTitleHeld: held.has("title"),
            isDescriptionHeld: held.has("description"),
            isDayHeld: held.has("takenDay")
        }
    }
}
// get#PhotoRights: of what was chosen, what the person may do with each, before it is done
function rights({idList}) {
    const {itemList} = call(ITEMS + "get#MediaItemList", {mediaItemIdList: idList})
    const rows = Array.from(itemList)
    const idsOf = test => rows.filter(test).map(row => row.mediaItemId)
    return {
        foundCount: rows.length,
        changeIdList: idsOf(row => row.mayChange),
        trashIdList: idsOf(row => row.mayTrash),
        downloadList: rows
            .filter(row => row.originalFile)
            .map(row => ({id: row.mediaItemId, title: row.title, url: address(row.originalFile, "&download=true")}))
    }
}

// get#PhotoHome: what Media's Home shows of them
function home() {
    const {recentList, onThisDayList, favoriteList} = call(ITEMS + "get#MediaHighlights", {limit: 12})
    const [recent, onThisDay, favorites] = [recentList, onThisDayList, favoriteList].map(rows => Array.from(rows))
    const thisYear = Number(ec.l10n.format(ec.user.nowTimestamp, "yyyy"))
    const agoText = ({takenDay}) => countText(thisYear - Number(takenDay.slice(0, 4)), "${count} year ago", "${count} years ago")
    return {
        stripList: [
            {key: "recent", title: L("Added last"), photoList: recent.map(photoOf), query: ""},
            {
                key: "onThisDay",
                title: L("On this day"),
                photoList: onThisDay.map(row => ({...photoOf(row), note: agoText(row)})),
                // no list has these alone
                query: null
            },
            {key: "favorites", title: L("Your favorites"), photoList: favorites.map(photoOf), query: "favorites=Y"}
        ].filter(strip => strip.photoList.length),
        mayAdd: call(ITEMS + "get#MediaUploadLibraries").libraryList.length > 0
    }
}

// ----- what is done -----
// change#Photos: how many were changed, with what the page sends to take it back (undoList). What is another now than that change left it stays then (leftCount)
function change({idList, action, fields}) {
    const ids = {mediaItemIdList: Array.from(idList || [])}
    const given = fields || {}
    // what the page showed goes along, so that one that it showed otherwise is not taken away
    const asShown = {...ids, shownList: given.shownList ? Array.from(given.shownList) : null}
    const backList = Array.from(given.undoList || [])
    const acts = {
        favorite: () => marked({...ids, isUndo: given.isUndo === true}, true),
        unfavorite: () => marked({...ids, isUndo: given.isUndo === true}, false),
        remove: () => {
            const {removedCount, undoList} = call(ITEMS + "remove#MediaItem", asShown)
            return {doneCount: removedCount, undoList}
        },
        putBack: () => {
            const {restoredCount, leftCount} = call(ITEMS + "restore#MediaItem", {backList})
            return {doneCount: restoredCount, leftCount}
        },
        trash: () => {
            const {trashedCount, undoList} = call(ITEMS + "trash#MediaOriginal", asShown)
            return {doneCount: trashedCount, undoList}
        },
        untrash: () => {
            const {restoredCount, leftCount} = call(ITEMS + "restore#MediaOriginal", {backList})
            return {doneCount: restoredCount, leftCount}
        },
        // the days and words as they were
        takeBack: () => {
            const {changedCount, leftCount} = call(ITEMS + "update#MediaItem", {backList})
            return {doneCount: changedCount, leftCount}
        },
        update: () => {
            const names = ["title", "description", "takenDay", "takenTime", "shiftMinutes", "fileFieldList"]
            const values = Object.fromEntries(names.filter(name => given[name] !== undefined).map(name => [name, given[name]]))
            const {changedCount, undoList} = call(ITEMS + "update#MediaItem", {...ids, ...values})
            return {doneCount: changedCount, undoList}
        }
    }
    if (!Object.hasOwn(acts, action)) throw new Error("Unknown action " + action)
    return acts[action]()
}
function marked(ids, isFavorite) {
    const {changedIdList, leftCount} = call(ITEMS + "set#MediaItemUser", {...ids, isFavorite})
    return {changedIdList, leftCount, doneCount: changedIdList.length}
}

// ----- on a map -----
const MAP = "mantle.media.MediaMapServices."
const MOST_PLACES = 1000
const WORLD = {west: -180, south: -90, east: 180, north: 90}
const NAMES = ["west", "south", "east", "north"]
const placesIn = area => call(MAP + "find#PhotoPlaces", {extent: area, limit: MOST_PLACES})
// The area that holds points, a little wider, as one place alone has no size
function areaOf(points, around) {
    const [lons, lats] = [0, 1].map(index => points.map(({geometry}) => Number(geometry.coordinates[index])))
    return {
        west: Math.max(-180, Math.min(...lons) - around),
        south: Math.max(-90, Math.min(...lats) - around),
        east: Math.min(180, Math.max(...lons) + around),
        north: Math.min(90, Math.max(...lats) + around)
    }
}
function photoPlaces({extent}) {
    let area = extent ? Object.fromEntries(NAMES.map(name => [name, Number(extent[name])])) : WORLD
    let found = placesIn(area)
    // Without an area, first the whole world, whose points each stand for many over some degrees, and then nearer, until they are in it as near as it shows them
    for (let look = 0; look < (extent ? 0 : 4) && found.features.length; look++) {
        const points = Array.from(found.features)
        // the degrees that a point stands for, as its id says (find#PhotoPlaces)
        area = areaOf(points, Math.max(0.02, 10 ** (1 - Number(points[0].featureId.split("_")[0]))))
        found = placesIn(area)
    }
    const list = Array.from(found.features)
    return {
        features: {
            type: "FeatureCollection",
            features: list.map(({featureId, label, geometry, itemCount}) => ({
                type: "Feature",
                id: featureId,
                geometry,
                properties: {label: itemCount === 1 ? label : itemCount.toLocaleString(), text: label, itemCount}
            }))
        },
        extent: list.length ? NAMES.map(name => area[name]) : null,
        truncated: found.truncated
    }
}
function placePhotos({placeId, from, count}) {
    const {itemList, itemCount} = call(MAP + "get#PhotosInArea", {featureId: placeId, from, count: count || 100})
    return {photoList: Array.from(itemList, photoOf), photoCount: itemCount}
}

const operations = {photoPlaces, placePhotos, months, photos, choices, photo, rights, home, change}
;({execute: (name, parameters) => operations[name](parameters), photoOf, address, inUtc})
