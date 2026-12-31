// Media's Videos (plan/design-media.md §2, §6; VideoServices.xml): the films, series and home videos that a person sees as the grid and the player of the shell take them (mr-moqui
// docs/ui/Qvt-Client.md, "Media grid and viewer", "The player"), with the words of the pages. Whose they are, and what may be done with them, is said by Mantle's services of
// Media, each called as the person. The address of a file has its revision, and gives nothing to who may not have it. CC0 plus patent grant.
const {call} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {read} = ec.resource.script("component://framework/service/org/moqui/admin/AdminCalls.js")
const {sizeText} = ec.resource.script("component://mr-boss/service/ironstone/commons/TerminalFile.js")
const {L, say, countText, dateText} = ec.resource.script("component://mr-home/service/ironstone/home/Media.js")
const {lengthText, longText, address, picturesOf, marked} = ec.resource.script(
    "component://mr-home/service/ironstone/home/Music.js"
)
const progress = ec.resource.script("component://mr-home/service/ironstone/home/Progress.js")
const VIDEOS = "mantle.media.MediaVideoServices."
const ITEMS = "mantle.media.MediaItemServices."
// Of a film this long somebody is asked whether to go on where they were
const ASKS_FROM_MS = 600000
const joined = parts => parts.filter(Boolean).join(" · ")
const seconds = millis => (millis == null ? null : millis / 1000)

// ----- as the pages have them -----
const seasonText = season => (season === "0" ? L("Specials") : season == null ? L("Episodes") : say("Season ${season}", {season}))
// "Season 1, episode 2", in a few letters where there is little room
function numberText({season, episodeText}) {
    if (!episodeText) return season == null ? "" : seasonText(season)
    const values = {season, episode: episodeText}
    if (season == null) return say("Episode ${episode}", values)
    return season === "0" ? say("Special ${episode}", values) : say("Season ${season}, episode ${episode}", values)
}
function aboutText(row) {
    const length = row.durationMs ? longText(row.durationMs) : null
    if (row.kind === "episode") return joined([row.seriesName, numberText(row)])
    if (row.kind === "home") return joined([row.takenDay ? dateText(row.takenDay) : null, length])
    return joined([row.releaseYear, length])
}
const problemOf = row =>
    row.isMissing ? L("Its file is not there.") : row.isUnreadable ? L("This video could not be read.") : null
const videoOf = row => ({
    id: row.mediaItemId,
    kind: "video",
    type: row.kind,
    title: row.title,
    line: aboutText(row),
    label: joined([row.title, aboutText(row), row.isFinished ? L("Watched") : null]),
    duration: seconds(row.durationMs),
    lengthText: row.durationMs ? longText(row.durationMs) : "",
    numberText: numberText(row),
    episodeText: row.episodeText,
    mediaSeriesId: row.mediaSeriesId,
    seriesName: row.seriesName,
    placeholder: row.placeholder,
    pictures: picturesOf(row.pictureFile),
    isPoster: row.isPoster,
    isFavorite: row.isFavorite,
    isFinished: row.isFinished,
    // how much of it the person saw, once they began it and are not through
    percent: row.fraction > 0 && !row.isFinished ? Math.max(2, Math.floor(row.fraction * 100)) : null,
    mayChange: row.mayChange,
    problem: problemOf(row)
})
const seriesOf = row => ({
    id: row.mediaSeriesId,
    title: row.seriesName,
    line: joined([
        row.seasonCount > 1 ? countText(row.seasonCount, "${count} season", "${count} seasons") : null,
        countText(row.episodeCount, "${count} episode", "${count} episodes")
    ]),
    label: row.seriesName,
    placeholder: row.placeholder,
    pictures: picturesOf(row.pictureFile),
    isPoster: row.isPoster
})

// ----- the pages -----
const filterOf = ({mediaLibraryId, favorites, search}) => ({
    mediaLibraryId: mediaLibraryId || null,
    isFavorite: favorites === "Y",
    search: search || null
})
function videos({kind, orderBy, from, count, ...parameters}) {
    const order = orderBy || (kind === "home" ? "taken" : null)
    const out = call(VIDEOS + "find#Videos", {...filterOf(parameters), kind: kind || null, orderBy: order, from, count})
    return {videoList: Array.from(out.videoList, videoOf), itemCount: out.itemCount}
}
function seriesList({orderBy, from, count, ...parameters}) {
    const out = call(VIDEOS + "find#VideoSeries", {...filterOf(parameters), orderBy, from, count})
    return {seriesList: Array.from(out.seriesList, seriesOf), itemCount: out.itemCount}
}
const choices = () => ({...call(VIDEOS + "get#VideoChoices"), goingList: going()})
// What the person began and did not end, the last one first
function going() {
    const {goingList} = call("mantle.media.MediaProgressServices.find#MediaToContinue", {
        itemTypeEnumIdList: ["MitVideo"],
        count: 12
    })
    const mediaItemIdList = Array.from(goingList, row => row.mediaItemId)
    if (!mediaItemIdList.length) return []
    const {videoList} = call(VIDEOS + "find#Videos", {mediaItemIdList, count: mediaItemIdList.length})
    const byId = new Map(Array.from(videoList, row => [row.mediaItemId, videoOf(row)]))
    return mediaItemIdList.map(mediaItemId => byId.get(mediaItemId)).filter(row => row && !row.problem)
}
// A refusal, for what is not there and what is not theirs alike, is failure
function series({mediaSeriesId}) {
    const {out} = read(VIDEOS + "get#VideoSeries", {mediaSeriesId: mediaSeriesId || "-"})
    if (!out?.series) return {failure: L("This series is not available to you.")}
    const seasons = Array.from(out.seasonList)
    const all = seasons.flatMap(one => Array.from(one.episodeList))
    const next = all.find(row => row.mediaItemId === out.series.nextItemId)
    const first = all.find(row => row.isPoster) || next
    return {
        series: {
            id: out.series.mediaSeriesId,
            title: out.series.seriesName,
            line: joined([countText(all.length, "${count} episode", "${count} episodes"), out.series.libraryName]),
            pictures: picturesOf(first.pictureFile),
            isPoster: first.isPoster,
            placeholder: first.placeholder,
            next: next && {
                id: next.mediaItemId,
                title: next.title,
                numberText: numberText(next),
                isBegun: next.fraction > 0 && !next.isFinished
            }
        },
        seasonList: seasons.map(({season, episodeList}) => ({
            id: season ?? "none",
            title: seasonText(season),
            episodeList: Array.from(episodeList, videoOf)
        }))
    }
}

// ----- one -----
const CODECS = {
    h264: "H.264",
    hevc: "HEVC",
    vp9: "VP9",
    vp8: "VP8",
    av1: "AV1",
    mpeg4: "MPEG-4",
    mpeg2video: "MPEG-2",
    aac: "AAC",
    ac3: "Dolby Digital",
    eac3: "Dolby Digital Plus",
    dts: "DTS",
    opus: "Opus",
    vorbis: "Vorbis",
    flac: "FLAC",
    mp3: "MP3"
}
const codecText = name => CODECS[String(name || "").toLowerCase()] || (name ? String(name).toUpperCase() : null)
const channelText = count => ({1: L("mono"), 2: L("stereo"), 6: "5.1", 8: "7.1"})[count] || null
const sizeOf = video => (video?.height ? `${video.width} × ${video.height}` : null)
const soundText = ({name, codec, channels}) =>
    joined([name, [codecText(codec), channelText(channels)].filter(Boolean).join(" ")]) || L("Sound")
function versionOf(row) {
    return {
        id: row.mediaFileId,
        mediaEditionId: row.mediaEditionId,
        name: row.editionName || L("This version"),
        aboutText: joined([
            sizeOf(row.video),
            codecText(row.pictureCodec),
            row.durationMs ? longText(row.durationMs) : null,
            row.fileSize ? sizeText(row.fileSize) : null
        ]),
        soundText: Array.from(row.soundList, soundText).join("; "),
        note: row.isThere === false ? L("Its file is not there.") : row.workMessage ? L(row.workMessage) : null,
        path: row.path ?? null,
        isMain: row.isMain === true,
        download: row.mayDownload && row.isThere !== false ? address(row, "&download=true") : null
    }
}
// "English (forced)", as in a menu
function subtitleText({languageName, title, isForced, isHearing}) {
    const more = [title, isForced ? L("what is said in other languages") : null, isHearing ? L("for who does not hear") : null]
    const extra = more.filter(Boolean).join(", ")
    return (languageName || L("Subtitles")) + (extra ? ` (${extra})` : "")
}
const subtitleOf = row => ({
    key: row.key,
    label: subtitleText(row),
    languageTag: row.languageTag,
    title: row.title,
    isForced: row.isForced,
    url: address(row, row.track == null ? "&subtitles=true" : "&track=" + row.track)
})
const chapterOf = row => ({
    number: row.number,
    title: row.title || say("Chapter ${number}", {number: row.number}),
    start: row.startMs / 1000,
    timeText: lengthText(row.startMs),
    picture: address(row, "&chapter=" + row.number)
})
function video({mediaItemId}) {
    const {out} = read(VIDEOS + "get#Video", {mediaItemId: mediaItemId || "-"})
    if (!out?.video) return {failure: L("This video is not available to you.")}
    const {video, versionList, subtitleList, chapterList, collectionList, previousVideo, nextVideo} = out
    const place = video.mediaEditionId ? placeOf(video.mediaEditionId) : null
    // a few seconds are the start
    const start = place?.hasPlace && !video.isFinished && place.offsetMs >= 5000 ? place.offsetMs : null
    return {
        video: {
            ...videoOf(video),
            aboutText: joined([
                video.kind === "episode" ? numberText(video) : null,
                video.kind === "home" && video.takenDay ? dateText(video.takenDay) : null,
                video.releaseYear ?? (video.kind === "film" ? L("Year not known") : null),
                video.durationMs ? longText(video.durationMs) : null
            ]),
            description: video.description,
            libraryName: video.libraryName,
            mayShare: video.mayShare,
            manages: video.manages,
            mayAssist: video.mayAssist,
            // who comes back to a longer one is asked whether to go on
            start: start && {text: lengthText(start), isAsked: video.durationMs >= ASKS_FROM_MS},
            placeText: video.isFinished
                ? L("You watched it")
                : start
                  ? say("You are at ${place}", {place: progress.placeText(place)})
                  : null
        },
        versionList: Array.from(versionList, versionOf),
        subtitleList: Array.from(subtitleList, subtitleOf),
        chapterList: Array.from(chapterList, chapterOf),
        collectionList: Array.from(collectionList, row => ({id: row.mediaCollectionId, title: row.collectionName})),
        previous: previousVideo && videoOf(previousVideo),
        next: nextVideo && videoOf(nextVideo)
    }
}
const placeOf = mediaEditionId => call("mantle.media.MediaProgressServices.get#MediaProgress", {mediaEditionId}).progress || null

// ----- playing -----
// What the player is told of a video just before it plays, and its page with it (about): the versions, of which the browser says which it plays, the subtitles, and where to begin. id is
// that of the video. failure for one that does not play
function source({mediaItemId, device}) {
    const out = call(VIDEOS + "get#VideoSource", {mediaItemId})
    const {video, placeFile, versionList, subtitleList, chapterList, nextVideo, previousVideo, reasonCode} = out
    if (reasonCode)
        return {failure: L(reasonCode === "missing" ? "Its file is not there." : "It is not available to you any more.")}
    const place = placeFile ? progress.open({mediaItemId, device: device || null}) : {}
    const {title, durationMs, pictureFile} = video
    // who is through begins anew
    const start = place.isFinished ? null : (place.start?.position ?? null)
    const [first] = Array.from(versionList)
    const chapters = Array.from(chapterList, chapterOf)
    return {
        files: Array.from(versionList, row => ({
            url: address(row),
            copyUrl: address(row, "&playable=true"),
            name: row.editionName || (row.video?.height ? row.video.height + "p" : ""),
            type: row.contentType,
            video: row.video,
            sound: row.sound
        })),
        title,
        line: video.kind === "episode" ? aboutText(video) : "",
        artwork: pictureFile ? address(pictureFile, "&size=960") : null,
        length: seconds(durationMs),
        chapters: chapters.map(({title, start}) => ({title, start})),
        start,
        speed: place.speed ?? null,
        revision: place.revision ?? null,
        about: {
            id: video.mediaItemId,
            // in the queue the id is that of the video
            offer: place.offer && {...place.offer, id: mediaItemId},
            subtitles: Array.from(subtitleList, subtitleOf),
            chapters,
            next: nextVideo && {
                id: nextVideo.mediaItemId,
                title: nextVideo.title,
                line: numberText(nextVideo),
                pictures: picturesOf(nextVideo.pictureFile)
            },
            previous: previousVideo && {id: previousVideo.mediaItemId, title: previousVideo.title},
            download: first.mayDownload ? address(first, "&download=true") : null
        }
    }
}

// ----- corrections -----
const FIELDS = {
    title: row => row.title,
    releaseYear: row => row.releaseYear,
    seriesName: row => row.seriesName,
    season: row => row.season,
    episodeText: row => row.episodeText
}
// get#VideoCorrection: of videos that were chosen those that the person may correct, what is said of all of them, and the fields that they differ in
function correction({idList}) {
    const all = Array.from(idList || [])
        .map(mediaItemId => read(VIDEOS + "get#Video", {mediaItemId}).out?.video)
        .filter(Boolean)
    const own = all.filter(row => row.mayChange)
    const values = {}
    const mixedList = []
    for (const [name, valueOf] of Object.entries(FIELDS)) {
        const said = new Set(own.map(row => String(valueOf(row) ?? "")))
        values[name] = said.size === 1 ? Array.from(said)[0] : ""
        if (said.size > 1) mixedList.push(name)
    }
    const held = new Set(own.flatMap(row => Array.from(row.heldFieldList)))
    return {
        foundCount: all.length,
        idList: own.map(row => row.mediaItemId),
        values,
        mixedList,
        heldList: ["title", "releaseYear", "series"].filter(name => held.has(name))
    }
}
// change#Videos: how many were changed, with what the page sends to take it back
function change({action, idList, fields}) {
    const given = fields || {}
    const mediaItemIdList = Array.from(idList || [])
    const acts = {
        favorite: () => marked({mediaItemIdList, isUndo: given.isUndo === true}, true),
        unfavorite: () => marked({mediaItemIdList, isUndo: given.isUndo === true}, false),
        correct: () => {
            const said = Object.keys(FIELDS)
                .concat("fileFieldList")
                .filter(name => given[name] !== undefined)
            const values = Object.fromEntries(said.map(name => [name, given[name]]))
            const {changedCount, undoList} = call(VIDEOS + "update#Videos", {mediaItemIdList, ...values})
            return {doneCount: changedCount, undoList}
        },
        takeBack: () => {
            const {changedCount, leftCount} = call(VIDEOS + "update#Videos", {backList: Array.from(given.undoList || [])})
            return {doneCount: changedCount, leftCount}
        },
        keep: () => {
            const {fileName} = call(VIDEOS + "keep#VideoVersion", {mediaItemId: mediaItemIdList[0]})
            return {doneCount: 1, fileName}
        },
        // a version becomes a film of its own, and with what that answers an Undo makes it a version again
        part: () => {
            const {mediaItemId, wasHeld} = call(ITEMS + "separate#MediaEdition", {mediaEditionId: given.mediaEditionId})
            return {doneCount: 1, partedId: mediaItemId, wasHeld}
        },
        join: () => {
            const [mediaItemId] = mediaItemIdList
            call(ITEMS + "join#MediaEditions", {mediaItemId, fromMediaItemId: given.partedId, holds: given.wasHeld !== false})
            return {doneCount: 1}
        },
        // of the person's own place alone
        forget: () => settled("forget", mediaItemIdList),
        finish: () => settled("finish", mediaItemIdList)
    }
    if (!Object.hasOwn(acts, action)) throw new Error("Unknown action " + action)
    return acts[action]()
}

function settled(verb, ids) {
    for (const mediaItemId of ids.slice(0, 1000)) call(`mantle.media.MediaProgressServices.${verb}#MediaProgress`, {mediaItemId})
    return {doneCount: ids.length}
}

// ----- how the person has it -----
// The size and the ground of subtitles, and whether the next episode begins by itself, for all of the person's devices
const LOOKS = {size: ["small", "normal", "large", "huge"], ground: ["shadow", "box", "none"]}
const LOOK = "ironstone.home.video"
function looks() {
    const kept = JSON.parse(ec.user.getPreference(LOOK) || "{}")
    const {size, ground} = Object.fromEntries(
        Object.entries(LOOKS).map(([name, all]) => [name, all.includes(kept[name]) ? kept[name] : null])
    )
    return {
        size: size || "normal",
        ground: ground || "shadow",
        startsNext: kept.startsNext === true,
        subtitles: kept.subtitles ?? null
    }
}
// subtitles: the choice that the person made last, a key of a film's list or "off", which the next film goes by
function keepLooks({looksJson}) {
    const said = JSON.parse(looksJson || "{}")
    const now = looks()
    for (const [name, all] of Object.entries(LOOKS)) if (all.includes(said[name])) now[name] = said[name]
    if (typeof said.startsNext === "boolean") now.startsNext = said.startsNext
    if (typeof said.subtitles === "string" && /^[A-Za-z0-9-]{1,40}$/.test(said.subtitles)) now.subtitles = said.subtitles
    ec.user.setPreference(LOOK, JSON.stringify(now))
    return {looks: now}
}

const operations = {
    videos,
    seriesList,
    choices,
    series,
    video,
    source,
    correction,
    change,
    looks: () => ({looks: looks()}),
    keepLooks
}
;({execute: (name, parameters) => operations[name](parameters)})
