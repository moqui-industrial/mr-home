// Where a person is in a video, an audiobook or a book, in the words of Media's pages (plan/design-media.md §7; ProgressServices.xml): what the player and a reader of the shell post
// (mr-moqui docs/ui/Qvt-Client.md, "A place that is kept"), the question when two devices were at two places, and what Home has to go on with. Whose place
// it is, and which counts, is said by Mantle's MediaProgressServices, each called as the person. CC0 plus patent grant.
const {call} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {text, yes} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const {L, say} = ec.resource.script("component://mr-home/service/ironstone/home/Media.js")
const {lengthText} = ec.resource.script("component://mr-home/service/ironstone/home/Music.js")
const PROGRESS = "mantle.media.MediaProgressServices."
// The pages that open something at its place, each {itemTypeEnumId, editionTypeEnumIds, url, parametersOf(row), placeOf(row): what is said of where they are}. A phase that makes one names it here, and Home shows
// what is to go on with there: videos (MP19), books (MP23), audiobooks (MP24)
const OPENS = [
    {
        itemTypeEnumId: "MitVideo",
        editionTypeEnumIds: null,
        url: "../Videos/Watch",
        parametersOf: ({mediaItemId}) => ({mediaItemId})
    },
    {
        itemTypeEnumId: "MitBook",
        editionTypeEnumIds: ["MetEpub", "MetPdf"],
        url: "../Books/Read",
        parametersOf: ({mediaItemId, mediaEditionId}) => ({mediaItemId, mediaEditionId})
    },
    // on the page of the book, where Go on listening is: no address begins to play by itself
    {
        itemTypeEnumId: "MitBook",
        editionTypeEnumIds: ["MetAudiobook"],
        url: "../Books/BookDetail",
        parametersOf: ({mediaItemId}) => ({mediaItemId}),
        placeOf: row => ec.resource.script("component://mr-home/service/ironstone/home/Audiobooks.js").goingText(row)
    }
]

const percentOf = fraction => (fraction == null ? null : Math.floor(fraction * 100))
// A place in a few words, to stand after "at"
function placeText({locatorTypeEnumId, offsetMs, locator, chapterNum, chapterTitle, fraction}) {
    if (locatorTypeEnumId === "MlocTime" && chapterNum) {
        const values = {chapter: chapterNum, title: chapterTitle, time: lengthText(offsetMs)}
        return chapterTitle ? say("chapter ${chapter}, ${title}", values) : say("chapter ${chapter}", values)
    }
    if (locatorTypeEnumId === "MlocTime") return lengthText(offsetMs)
    if (locatorTypeEnumId === "MlocPage") return say("page ${page}", {page: locator.page})
    if (fraction == null) return chapterTitle || L("another place")
    return chapterTitle
        ? say("${title}, ${percent}%", {title: chapterTitle, percent: percentOf(fraction)})
        : say("${percent}%", {percent: percentOf(fraction)})
}
// Where another device was, in a sentence. A browser has no name
function elsewhereText(place) {
    const values = {device: place.deviceName, place: placeText(place)}
    if (place.isThisDevice) return say("On this device you were at ${place} when the connection was lost.", values)
    return place.deviceName
        ? say("On your device ${device} you were at ${place}.", values)
        : say("On another device you were at ${place}.", values)
}
// As the page goes there: the file and the seconds in it, or the place in the text
const targetOf = place => ({
    id: place.mediaFileId || place.mediaEditionId,
    position: place.offsetMs == null ? null : place.offsetMs / 1000,
    locator: place.locator,
    quoteText: place.quoteText,
    fraction: place.fraction,
    structureTag: place.structureTag
})

// save#Place: a post of the player, whose entry has the id of a video or of a file of an audiobook, or of a reader, with the id of the edition
function save(parameters) {
    const mediaItemId = parameters.kind === "video" ? text(parameters.id) : null
    const {id, mediaEditionId, event, position, speed, moved, waited, revision, device, deviceName, at} = parameters
    const isTime = position != null && position !== ""
    const page = Number(parameters.page) || null
    const out = call(PROGRESS + "save#MediaProgress", {
        mediaItemId,
        mediaEditionId: text(mediaEditionId) || null,
        mediaFileId: (!mediaItemId && text(id)) || null,
        offsetMs: isTime ? Math.round(Number(position) * 1000) : null,
        locator: isTime ? null : {cfi: parameters.cfi, memberPath: parameters.memberPath, page, top: parameters.top},
        fraction: parameters.fraction,
        quoteText: parameters.text,
        chapterTitle: parameters.chapter,
        structureTag: parameters.structureTag,
        baseRevision: revision,
        deviceKey: device,
        deviceName,
        savedAt: at,
        // who presses play is there on purpose
        isMoved: yes(moved) || event === "start",
        isLate: yes(waited),
        isEnd: event === "end",
        playbackRate: speed
    })
    if (out.isTaken || !out.place) return {revision: out.revision ?? null}
    // while they go on without a press nothing is asked, and their place is offered when it is opened again
    if (!out.isAsked) return {}
    const target = targetOf(out.place)
    return {revision: out.revision, conflict: {...target, id: mediaItemId || target.id, text: elsewhereText(out.place)}}
}
// open#Place: where to begin, for a page or the source of an entry, and what another device had that was not taken, which is told this once
function open({mediaItemId, mediaEditionId, mediaFileId, device}) {
    const of = {mediaItemId, mediaEditionId, mediaFileId}
    const {progress, revision} = call(PROGRESS + "open#MediaProgress", of)
    const {place} = progress ? call(PROGRESS + "offer#DevicePlace", {...of, deviceKey: device}) : {}
    return {
        revision,
        start: progress?.hasPlace ? targetOf(progress) : null,
        speed: progress?.playbackRate ?? null,
        isFinished: progress?.stateEnumId === "MpsFinished",
        isChanged: !!progress?.isChanged,
        offer: place ? {...targetOf(place), text: elsewhereText(place)} : null
    }
}
// get#ToContinue: for Media's Home, of what has a page that opens it
function going({opens = OPENS, count = 6}) {
    if (!opens.length) return {goingList: []}
    const pageOf = row =>
        opens.find(
            page =>
                page.itemTypeEnumId === row.itemTypeEnumId &&
                (!page.editionTypeEnumIds || page.editionTypeEnumIds.includes(row.editionTypeEnumId))
        )
    const editions = opens.every(page => page.editionTypeEnumIds) ? opens.flatMap(page => page.editionTypeEnumIds) : null
    const {goingList} = call(PROGRESS + "find#MediaToContinue", {
        itemTypeEnumIdList: opens.map(page => page.itemTypeEnumId),
        editionTypeEnumIdList: editions,
        count
    })
    return {
        goingList: Array.from(goingList)
            .filter(pageOf)
            .map(row => {
                const page = pageOf(row)
                return {
                    title: row.title,
                    url: page.url,
                    parameters: page.parametersOf(row),
                    placeText: page.placeOf ? page.placeOf(row) : row.hasPlace ? say("You are at ${place}", {place: placeText(row)}) : L("From the start")
                }
            })
    }
}

;({save, open, going, placeText, elsewhereText, OPENS})
