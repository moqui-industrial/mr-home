// Audiobooks in HOME's Media (plan/design-media.md §4, §6, §7; AudiobookServices.xml): one as its page shows it and as the player of the shell takes it (mr-moqui docs/ui/Qvt-Client.md,
// "The player"), the bookmarks and notes that a person has at a time of it, and "It is a book" and "It is music" of an album. Who has what, where a person is and what they marked is said by Mantle's services
// of Media, each called as the person, and told to nobody else. CC0 plus patent grant.
const {call} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {read} = ec.resource.script("component://framework/service/org/moqui/admin/AdminCalls.js")
const {L, say, countText, dateText} = ec.resource.script("component://mr-home/service/ironstone/home/Media.js")
const {lengthText} = ec.resource.script("component://mr-home/service/ironstone/home/Music.js")
const AUDIOBOOKS = "mantle.media.MediaAudiobookServices."
const PROGRESS = "mantle.media.MediaProgressServices."
const NOT_THERE = "This book is not available to you."
const seconds = millis => (millis == null ? null : Number(millis) / 1000)

// ----- words -----
// A length as people say it: 11 h 20 min
function spanText(millis) {
    const minutes = Math.round((Number(millis) || 0) / 60000)
    if (minutes < 1) return L("less than a minute")
    if (minutes < 60) return say("${minutes} min", {minutes})
    return say("${hours} h ${minutes} min", {hours: Math.floor(minutes / 60), minutes: minutes % 60})
}
// What is left at the speed that the person listens at, as the player says it
function leftText({fraction, playbackRate}, durationMs) {
    if (fraction == null || !(durationMs > 0)) return ""
    const left = (Number(durationMs) * Math.max(0, 1 - Number(fraction))) / (Number(playbackRate) || 1)
    return say("${time} left", {time: spanText(left)})
}
// What stands in a list where a person goes on: a place is known by the part of the book, so of the whole it is said how much is left
const goingText = place => leftText(place, place.durationMs) || L("You began it")
// A time in all of it, with the chapter there
function timeText({wholeMs, offsetMs, chapterNum, chapterTitle}) {
    const time = lengthText(wholeMs ?? offsetMs)
    if (!chapterNum) return time
    const values = {time, chapter: chapterNum, title: chapterTitle}
    return chapterTitle ? say("${time}, chapter ${chapter}: ${title}", values) : say("${time}, chapter ${chapter}", values)
}
// The book was put together anew since the person was in it. The place is kept until they move
function changedText({isChanged, isFound, fraction}) {
    if (!isChanged) return ""
    if (isFound) return L("This audiobook changed since you last listened to it. Your place is in the same part as before.")
    const percent = Math.floor((Number(fraction) || 0) * 100)
    return say(
        "This audiobook changed since you last listened to it, and the part that you were in is not there any more. You were about ${percent}% through.",
        {percent}
    )
}

// ----- one -----
const address = ({mediaFileId, revision}, more = "") =>
    `/apps/mediaFile?mediaFileId=${encodeURIComponent(mediaFileId)}&revision=${encodeURIComponent(revision)}${more}`
// open#MediaAudiobook by any of its ids, or null for what is not there and what is not theirs alike
function opened({mediaItemId, mediaEditionId, mediaFileId}) {
    const {out} = read(AUDIOBOOKS + "open#MediaAudiobook", {mediaItemId, mediaEditionId, mediaFileId})
    return out?.audiobook ? out : null
}
const partName = ({title, partNum}) => title || say("Part ${number}", {number: partNum})
const isOver = progress => progress?.stateEnumId === "MpsFinished"
// Where they go on: {id, position}, or null for the beginning
const startOf = ({progress, place}) =>
    place?.isFound && !isOver(progress) ? {id: place.mediaFileId, position: seconds(place.offsetMs)} : null
// Its group in the player's queue: a name that is none of a file, whose ids are numbers as those of editions are, or play would begin at that file
const groupIdOf = audiobook => "book-" + audiobook.mediaEditionId
const lengthOf = partList => partList.reduce((sum, part) => sum + part.durationMs, 0)
// get#Audiobook: for its page
function page(asked) {
    const found = opened(asked)
    if (!found) return {failure: L(NOT_THERE)}
    const {audiobook, progress, place} = found
    const [partList, chapterList] = [Array.from(found.partList), Array.from(found.chapterList)]
    const wholeMs = lengthOf(partList)
    const goneCount = partList.filter(part => !part.isThere).length
    const current = startOf(found) && place.chapterNum
    const {bookmarkList} = call(PROGRESS + "find#MediaBookmarks", {mediaEditionId: audiobook.mediaEditionId})
    return {
        audiobook: {
            id: audiobook.mediaEditionId,
            itemId: audiobook.mediaItemId,
            groupId: groupIdOf(audiobook),
            title: audiobook.title,
            lengthText: spanText(wholeMs),
            partsText: partList.length > 1 ? countText(partList.length, "${count} part", "${count} parts") : "",
            openText: L(isOver(progress) ? "Listen again" : startOf(found) ? "Go on listening" : "Listen"),
            placeText: startOf(found) ? say("You are at ${place}", {place: timeText(place)}) : "",
            leftText: startOf(found) ? leftText(progress, wholeMs) : "",
            speedText:
                Number(progress?.playbackRate || 1) === 1
                    ? ""
                    : say("At ${speed} times the speed", {speed: Number(progress.playbackRate)}),
            changedText: place && !isOver(progress) ? changedText(place) : "",
            goneText: !goneCount
                ? ""
                : goneCount === partList.length
                  ? L("Its files are not there.")
                  : countText(goneCount, "The file of ${count} part is not there.", "The files of ${count} parts are not there."),
            canPlay: goneCount < partList.length
        },
        chapterList: chapterList.map(row => ({
            key: row.chapterNum,
            title: row.title || say("Chapter ${number}", {number: row.chapterNum}),
            id: row.mediaFileId,
            position: seconds(row.startMs),
            atText: lengthText(row.wholeMs),
            lengthText: lengthText(row.durationMs),
            isCurrent: row.chapterNum === current
        })),
        partList: partList.map(part => ({
            key: part.mediaFileId,
            title: partName(part),
            lengthText: lengthText(part.durationMs),
            note: part.isThere ? "" : L("Its file is not there."),
            download: part.mayDownload && part.isThere ? address(part, "&download=true") : null
        })),
        markList: Array.from(bookmarkList, markOf).sort((left, right) => left.wholeMs - right.wholeMs)
    }
}
const markOf = row => ({
    id: row.mediaBookmarkId,
    fileId: row.mediaFileId,
    position: seconds(row.offsetMs),
    wholeMs: row.wholeMs ?? 0,
    // its part went since
    isGone: row.wholeMs == null,
    fraction: row.fraction,
    chapter: row.chapterTitle,
    timeText: timeText(row),
    dayText: dateText(row.createdDate),
    note: row.noteText || ""
})
// start#Audiobook: the parts for the queue of the player, which asks source for each, and what another device had that was not taken, told this once
function start({device, ...asked}) {
    const found = opened(asked)
    if (!found) return {failure: L(NOT_THERE)}
    const {audiobook, place, progress} = found
    const [partList, chapterList] = [Array.from(found.partList), Array.from(found.chapterList)]
    if (!partList.some(part => part.isThere)) return {failure: L("Its files are not there.")}
    const {elsewhereText} = ec.resource.script("component://mr-home/service/ironstone/home/Progress.js")
    const of = {mediaEditionId: audiobook.mediaEditionId}
    const {place: other} = progress ? call(PROGRESS + "offer#DevicePlace", {...of, deviceKey: device || null}) : {}
    const group = {
        id: groupIdOf(audiobook),
        title: audiobook.title,
        count: partList.length,
        length: seconds(lengthOf(partList))
    }
    // where the files have no chapters each part is one, which the player makes of the parts
    const chaptersOf = ({mediaFileId}) =>
        audiobook.chapterSourceCode === "file" ? chapterList.filter(row => row.mediaFileId === mediaFileId) : []
    return {
        itemList: partList.map((part, index) => ({
            id: part.mediaFileId,
            kind: "book",
            title: partName(part),
            line: Array.from(audiobook.authorList).join(", "),
            length: seconds(part.durationMs),
            chapters: chaptersOf(part).map(row => ({title: row.title || "", start: seconds(row.startMs)})),
            group: {...group, index, offset: seconds(part.offsetMs)}
        })),
        startId: group.id,
        changedText: place && !isOver(progress) ? changedText(place) : "",
        offer: other ? {id: other.mediaFileId, position: seconds(other.offsetMs), text: elsewhereText(other)} : null
    }
}
// get#AudiobookSource: where the file of a part is, as the player asks before it loads it, and where the person goes on. A part that a browser would play wrong, or not at all, is asked for as a copy, which
// the media helper makes
function source({mediaFileId, isUnplayed}) {
    const found = opened({mediaFileId: mediaFileId || "-"})
    if (!found) return {failure: L("It is not available to you any more.")}
    const {audiobook, progress, revision} = found
    const part = Array.from(found.partList).find(row => row.mediaFileId === mediaFileId)
    if (!part.isThere) return {failure: L("Its file is not there.")}
    return {
        url: address(part, part.isCopy || isUnplayed === "true" ? "&playable=true" : ""),
        title: partName(part),
        line: Array.from(audiobook.authorList).join(", "),
        artwork: audiobook.coverFile ? address(audiobook.coverFile, "&size=960") : null,
        length: seconds(part.durationMs) || null,
        start: startOf(found),
        speed: progress?.playbackRate ?? null,
        revision
    }
}
// keep#AudiobookMark: a bookmark at a time, of the player's button or of the page with a note. clientRef is its own key, so that one which is sent twice is one;
// wasList is what the page sent of it before without an answer, so that another text is taken for a change of its own
function keep({mediaFileId, position, fraction, chapter, clientRef, note, wasList}) {
    const out = call(PROGRESS + "save#MediaBookmark", {
        mediaFileId: mediaFileId || "-",
        offsetMs: Math.max(0, Math.round(Number(position) * 1000)) || 0,
        fraction: fraction === "" ? null : fraction,
        chapterTitle: chapter,
        clientRef,
        ...(note === undefined || note === null ? {} : {noteText: note}),
        wasList: Array.from(wasList || [], was => ({noteText: was.note, color: was.color}))
    })
    return {id: out.mediaBookmarkId, isRemoved: out.isRemoved, isChangedElsewhere: out.isChangedElsewhere, note: out.noteText}
}

// ----- an album that is a book, or a book that is music -----
const MOST_NAMED = 100
// The albums of a library that may be audiobooks, for its Problems
function possible({mediaLibraryId}) {
    const {albumList} = call(AUDIOBOOKS + "find#PossibleAudiobooks", {mediaLibraryId, limit: MOST_NAMED})
    return Array.from(albumList, row => ({
        mediaItemId: row.mediaItemId,
        title: row.title,
        path: row.path,
        whyText: L(row.reasonCode === "genre" ? "By its genre" : "By the length of its songs"),
        aboutText: [countText(row.trackCount, "${count} song", "${count} songs"), spanText(row.durationMs)].join(" · ")
    }))
}
const idsOf = ids => (typeof ids === "string" ? ids.split(",") : Array.from(ids || [], String)).filter(Boolean)
// {nameText, oneId}: one by its title, whichever it is now
function namedBy(ids) {
    if (ids.length !== 1) return {nameText: countText(ids.length, "${count} of them", "${count} of them"), oneId: null}
    const [mediaItemId] = ids
    const title =
        read("mantle.media.MediaMusicServices.get#MusicAlbum", {mediaItemId}).out?.album?.title ||
        read("mantle.media.MediaBookServices.get#Book", {mediaItemId}).out?.book?.title
    return {nameText: title || L("(no title)"), oneId: title ? mediaItemId : null}
}
// Of a book that is music, the bookmarks and notes: how many people have some, and whose they are only when they are one's own
function marksText({markedPeopleCount, hasOwnMarks}) {
    if (!markedPeopleCount)
        return hasOwnMarks ? L("Your bookmarks and notes in it are kept for a day. After that they are gone.") : null
    const count = markedPeopleCount + (hasOwnMarks ? 1 : 0)
    const words = hasOwnMarks
        ? "${count} people have bookmarks or notes in it, and you are one of them. They are kept for a day. After that they are gone."
        : "${count} people have bookmarks or notes in it. They are kept for a day. After that they are gone."
    return countText(
        count,
        "One other person has bookmarks or notes in it. They are kept for a day. After that they are gone.",
        words
    )
}
// get#AudiobookChange: what one answer would change, in sentences to read before it is given. Of other people's playlists, shelves, shares and notes only how many there are.
// isUndo: what taking an answer back would, isBook being what they would be again
function changes({mediaLibraryId, mediaItemIds, isBook, isUndo}) {
    const out = call(AUDIOBOOKS + "count#AudiobookChanges", {
        mediaLibraryId,
        mediaItemIdList: idsOf(mediaItemIds),
        isBook,
        isUndo
    })
    const {itemCount, playlistCount, bookshelfCount, songShareCount} = out
    const lines = isBook
        ? [
              countText(
                  itemCount,
                  "The album is a book from then on, under Books.",
                  "${count} albums are books from then on, under Books."
              ),
              L("Its songs are the parts of the book. Who has the album by a share has the book."),
              playlistCount &&
                  countText(
                      playlistCount,
                      "Songs of it leave ${count} playlist, yours or that of somebody else.",
                      "Songs of it leave ${count} playlists. Those of other people are counted too."
                  ),
              songShareCount &&
                  countText(
                      songShareCount,
                      "One share of a single song shows nothing from then on. Who has only that song does not have the book.",
                      "${count} shares of single songs show nothing from then on. Who has only such a song does not have the book."
                  )
          ]
        : [
              countText(
                  itemCount,
                  "The book is an album from then on, under Music.",
                  "${count} books are albums from then on, under Music."
              ),
              L(
                  "Its parts are songs. Who has the book by a share has the album. Where people are in it, and their bookmarks and notes, are kept for a day, and for them alone."
              ),
              marksText(out),
              bookshelfCount &&
                  countText(
                      bookshelfCount,
                      "It leaves ${count} bookshelf, yours or that of somebody else.",
                      "It leaves ${count} bookshelves. Those of other people are counted too."
                  )
          ]
    return {
        ...namedBy(isUndo ? Array.from(out.nowIdList) : idsOf(mediaItemIds)),
        itemCount,
        marksText: isBook ? null : marksText(out),
        backCount: out.backCount,
        lineList: lines.concat(L("For a day you can take this back.")).filter(Boolean)
    }
}
const atEndText = ({atEndCount, changedPlaylistCount}) =>
    atEndCount
        ? countText(
              atEndCount,
              "${count} song is at the end of its playlist, which was changed meanwhile.",
              "${count} songs are at the end of their playlists, which were changed meanwhile."
          )
        : null
// change#Audiobooks: the answer, and what takes it back. undoIds is for that
function settle({mediaLibraryId, mediaItemIds, isBook, isUndo}) {
    const of = {mediaLibraryId, mediaItemIdList: idsOf(mediaItemIds)}
    const lineOf = (count, one, many) => (count ? countText(count, one, many) : null)
    if (isUndo) {
        const out = call(AUDIOBOOKS + "restore#PossibleAudiobooks", {...of, isBook})
        return {
            doneText: lineOf(out.restoredCount, "It is as it was", "${count} are as they were"),
            warningList: [
                lineOf(
                    out.leftCount,
                    "One stays as it is: that was longer ago, or it was changed or has an edition to read since.",
                    "${count} stay as they are: that was longer ago, or they were changed or have an edition to read since."
                ),
                lineOf(
                    out.partedCount,
                    "The book that it was joined with is one of its own again.",
                    "The books that ${count} of them were joined with are books of their own again."
                ),
                atEndText(out)
            ].filter(Boolean),
            undoIds: null
        }
    }
    const out = call(AUDIOBOOKS + "settle#PossibleAudiobooks", {...of, isBook})
    return {
        doneText: isBook
            ? lineOf(out.settledCount, "It is a book now, under Books", "${count} are books now, under Books")
            : lineOf(out.settledCount, "It is music, and is not asked again", "${count} are music, and are not asked again"),
        warningList: [
            lineOf(
                out.changedCount,
                "One is something else by now, and was left alone.",
                "${count} are something else by now, and were left alone."
            ),
            atEndText(out)
        ].filter(Boolean),
        undoIds: out.settledCount ? Array.from(out.settledIdList).join(",") : null
    }
}

const operations = {page, start, source, keep, changes, settle}
;({
    execute: (name, parameters) => operations[name](parameters),
    possible,
    spanText,
    goingText,
    leftText,
    timeText
})
