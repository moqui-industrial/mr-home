// Media's Books (plan/design-media.md §1, §2, §3, §6; BookServices.xml): the books, authors, series and shelves that a person sees, one book with its editions, what the reader of the shell
// is opened with (mr-moqui docs/ui/Qvt-Client.md, "Book reader"), and what a person marked in it, in the words of the pages. Whose they are, and what may be done with them, is
// said by Mantle's services of Media, each called as the person. Where they are, what they marked and how many stars they gave is asked for the person alone. CC0 plus patent grant.
const {call} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {read} = ec.resource.script("component://framework/service/org/moqui/admin/AdminCalls.js")
const {text, unique} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const {L, say, countText, dateText, listText, readerNames, mayMake} = ec.resource.script(
    "component://mr-home/service/ironstone/home/Media.js"
)
const progress = ec.resource.script("component://mr-home/service/ironstone/home/Progress.js")
const heard = ec.resource.script("component://mr-home/service/ironstone/home/Audiobooks.js")
const BOOKS = "mantle.media.MediaBookServices."
const COLLECTIONS = "mantle.media.MediaCollectionServices."
const PROGRESS = "mantle.media.MediaProgressServices."
const SHELF = "MctBookshelf"
const SIZES = [320, 960, 2048]
const FORMATS = {MetEpub: "epub", MetPdf: "pdf"}
const MOST = 1000
const MOST_APART = 60
const NOT_THERE = "This book is not available to you."

// ----- words -----
const joined = parts => parts.filter(Boolean).join(" · ")
const booksText = count => countText(count, "${count} book", "${count} books")
const languageText = tag => {
    const code = text(tag).split("-")[0].toLowerCase()
    const names = {
        ar: "Arabic",
        cs: "Czech",
        da: "Danish",
        de: "German",
        el: "Greek",
        en: "English",
        es: "Spanish",
        fi: "Finnish",
        fr: "French",
        he: "Hebrew",
        hi: "Hindi",
        hu: "Hungarian",
        it: "Italian",
        ja: "Japanese",
        ko: "Korean",
        la: "Latin",
        nl: "Dutch",
        no: "Norwegian",
        pl: "Polish",
        pt: "Portuguese",
        ro: "Romanian",
        ru: "Russian",
        sv: "Swedish",
        tr: "Turkish",
        uk: "Ukrainian",
        zh: "Chinese"
    }
    return names[code] ? L(names[code]) : code
}
const percentOf = fraction => Math.floor(Number(fraction || 0) * 100)
function stateText({stateEnumId, fraction, placeTypeEnumId}) {
    if (stateEnumId === "MpsFinished") return L("Finished##Book")
    if (!stateEnumId) return ""
    return fraction == null ? L("Begun") : say(placeTypeEnumId === "MetAudiobook" ? "${percent}% heard" : "${percent}% read", {percent: percentOf(fraction)})
}
const seriesLine = ({seriesName, seriesText}) =>
    !seriesName ? "" : seriesText ? say("${series}, book ${number}", {series: seriesName, number: seriesText}) : seriesName

// ----- as the pages have them -----
const address = ({mediaFileId, revision}, more = "") =>
    `/apps/mediaFile?mediaFileId=${encodeURIComponent(mediaFileId)}&revision=${encodeURIComponent(revision)}${more}`
const picturesOf = file => (file ? Object.fromEntries(SIZES.map(size => [size, address(file, "&size=" + size)])) : {})
function bookOf(row) {
    const authorText = row.authorName || L("Unknown author")
    const state = stateText(row)
    return {
        id: row.mediaItemId,
        title: row.title,
        line: joined([authorText, state]),
        label: joined([row.title, authorText, seriesLine(row), state]),
        authorText,
        authorList: Array.from(row.authorList, ({author, authorName}) => ({author, authorName})),
        series: row.series,
        seriesLine: seriesLine(row),
        year: row.releaseYear,
        stateText: state,
        placeholder: row.placeholder,
        pictures: picturesOf(row.coverFile),
        isFavorite: row.isFavorite,
        rating: row.rating,
        mayRead: Array.from(row.editionTypeList).some(type => FORMATS[type]),
        mayChange: row.mayChange,
        mayShare: !!row.mayShare,
        note: row.isMissing ? L("Its file is not there.") : row.isUnreadable ? L("Its file could not be read.") : null
    }
}
// Who sees what is put on a shelf, for who may put something there
function seenText(readers) {
    if (!readers) return ""
    const names = readerNames(readers)
    if (!names.length) return L("Nobody else sees it")
    return say("What is in it, and what is added later, is seen by ${names}", {names: listText(names)})
}
const shelfOf = row => ({
    id: row.mediaCollectionId,
    title: row.collectionName,
    description: row.description,
    count: row.itemCount,
    aboutText: joined([booksText(row.itemCount), row.isMine ? null : row.ownerName && say("By ${name}", {name: row.ownerName})]),
    pictures: picturesOf(row.coverFile),
    placeholder: row.placeholder,
    seenText: seenText(row.readers),
    isShared: readerNames(row.readers).length > 0,
    isMine: row.isMine,
    mayAdd: row.mayAdd,
    manages: row.manages
})

// ----- the pages -----
const NAMES = ["mediaLibraryId", "author", "series", "genre", "language", "kind", "state", "search"]
function books({favorites, orderBy, from, count, ...parameters}) {
    const asked = Object.fromEntries(NAMES.map(name => [name, parameters[name] || null]))
    const {bookList, itemCount} = call(BOOKS + "find#Books", {...asked, isFavorite: favorites === "Y", orderBy, from, count})
    return {bookList: Array.from(bookList, bookOf), itemCount}
}
const authors = ({mediaLibraryId, search, from, count}) => {
    const {authorList, itemCount} = call(BOOKS + "find#BookAuthors", {mediaLibraryId, search, from, count})
    return {
        itemCount,
        rowList: Array.from(authorList, row => ({id: row.author, title: row.authorName, aboutText: booksText(row.bookCount)}))
    }
}
const series = ({mediaLibraryId, search, from, count}) => {
    const {seriesList, itemCount} = call(BOOKS + "find#BookSeries", {mediaLibraryId, search, from, count})
    return {
        itemCount,
        rowList: Array.from(seriesList, row => ({id: row.series, title: row.seriesName, aboutText: booksText(row.bookCount)}))
    }
}
function choices({mediaLibraryId, author, series: ofSeries}) {
    const out = call(BOOKS + "get#BookChoices", {mediaLibraryId, author, series: ofSeries})
    return {
        ...out,
        languageList: Array.from(out.languageList, language => ({language, text: languageText(language)})),
        mayMake: mayMake()
    }
}
// get#Book. A refusal, for what is not there and what is not theirs alike, is failure
function book({mediaItemId}) {
    const {out} = read(BOOKS + "get#Book", {mediaItemId: mediaItemId || "-"})
    if (!out?.book) return {failure: L(NOT_THERE)}
    const {book: found} = out
    const editionList = editionsOf(out)
    const mine = editionList.filter(edition => edition.isRead || edition.listenText)
    const last = lastRead(mine) || mine.find(edition => !edition.problem) || mine[0] || null
    const [toRead, toHear] = last && !last.problem ? [last.isRead, !last.isRead] : [false, false]
    const {nextBook} = found
    return {
        book: {
            ...bookOf(found),
            description: found.description,
            genreText: Array.from(found.genreList).join(", "),
            narratorText: Array.from(found.narratorList, one => one.authorName).join(", "),
            libraryName: found.libraryName,
            isCorrected: Array.from(found.heldFieldList).length > 0,
            nextBook: nextBook && {
                id: nextBook.mediaItemId,
                title: nextBook.title,
                text: say("Next in the series: ${title}", {title: nextBook.title})
            },
            openId: toRead ? last.id : null,
            openText: toRead ? L(last.hasPlace ? "Go on reading" : "Read##Book") : null,
            // its audiobook, where that is what they had last, or all that there is
            listenId: toHear ? last.id : null,
            listenText: toHear ? L(last.isFinished ? "Listen again" : last.hasPlace ? "Go on listening" : "Listen") : null,
            musicLibraryId: found.musicLibraryId
        },
        editionList
    }
}
const millisOf = value => Number(value) || 0
const lastRead = editions =>
    editions
        .filter(edition => edition.savedAt)
        .reduce((last, edition) => (!last || edition.savedAt > last.savedAt ? edition : last), null)
function editionsOf({book: found, editionList}) {
    const rows = Array.from(editionList)
    const apart = apartOf(rows, found.title)
    return rows.map(row => editionOf(row, apart.get(row.mediaEditionId)))
}
// What tells editions of one kind and language apart, by the edition: its own title, else its year, its publisher or its file's name, whichever each of them has another of, else a number
function apartOf(rows, title) {
    const apart = new Map()
    const ways = [row => row.editionName || title, row => row.publishedYear, row => row.publisher, row => row.fileName]
    for (const same of Map.groupBy(rows, row => [row.editionTypeEnumId, row.languageTag].join()).values()) {
        if (same.length < 2) continue
        const saidBy = way => same.map(row => text(way(row)).slice(0, MOST_APART))
        const said = ways.map(saidBy).find(words => words.every(Boolean) && new Set(words).size === same.length)
        for (const [index, row] of same.entries()) apart.set(row.mediaEditionId, said ? ", " + said[index] : " " + (index + 1))
    }
    return apart
}
// kind: where there are several
function listenText({durationMs}, kind) {
    const length = durationMs ? heard.spanText(durationMs) : ""
    if (kind) return length ? say("Listen (${kind}), ${length}", {kind, length}) : say("Listen (${kind})", {kind})
    return length ? say("Listen, ${length}", {length}) : L("Listen")
}
function editionOf(row, apart = "") {
    const format = FORMATS[row.editionTypeEnumId] || null
    const place = row.progress
    const kind = ({MetEpub: "EPUB", MetPdf: "PDF"}[row.editionTypeEnumId] || L("Audiobook")) + apart
    const problem = row.isMissing
        ? L("Its file is not there.")
        : row.isUnreadable
          ? row.problemText || L("Its file could not be read.")
          : null
    return {
        id: row.mediaEditionId,
        isRead: !!format,
        kindText: kind,
        readText: format ? say("Read (${kind})", {kind}) : null,
        listenText: format ? null : listenText(row, apart && kind),
        aboutText: joined([
            row.languageTag ? languageText(row.languageTag) : null,
            row.publisher,
            row.publishedYear,
            row.pageCount ? countText(row.pageCount, "${count} page", "${count} pages") : null,
            row.identifier ? say("ISBN ${number}", {number: row.identifier}) : null
        ]),
        problem,
        download: row.mayDownload && row.file ? address(row.file, "&download=true") : null,
        // the person's own
        hasPlace: !!place?.hasPlace,
        isFinished: place?.stateEnumId === "MpsFinished",
        placeText: !place
            ? ""
            : place.stateEnumId === "MpsFinished"
              ? say("Finished on ${day}", {day: dateText(place.finishedDate)})
              : !format
                ? heard.leftText(place, row.durationMs)
                : place.hasPlace
                  ? say("You are at ${place}", {place: progress.placeText(place)})
                : "",
        savedAt: millisOf(place?.savedDate)
    }
}
// get#Shelves. deletedList: the person's own that can be had back
function shelves({onlyToAdd}) {
    const out = call(COLLECTIONS + "get#MediaCollections", {
        collectionTypeEnumId: SHELF,
        onlyToAdd: onlyToAdd === "Y",
        limit: 500
    })
    return {
        shelfList: Array.from(out.collectionList, shelfOf),
        mayMake: mayMake(),
        deletedList:
            onlyToAdd === "Y"
                ? []
                : Array.from(
                      call(COLLECTIONS + "get#DeletedCollections", {collectionTypeEnumId: SHELF}).collectionList,
                      ({mediaCollectionId, collectionName, endDate}) => ({
                          id: mediaCollectionId,
                          title: collectionName,
                          untilText: say("It can be had back until ${day}", {day: dateText(endDate)})
                      })
                  )
    }
}
// get#Shelf: with its books in its order, itemSeqId being the place of each
function shelf({mediaCollectionId}) {
    const {out} = read(COLLECTIONS + "get#MediaCollection", {mediaCollectionId: mediaCollectionId || "-"})
    const row = out?.collection
    if (row?.collectionTypeEnumId !== SHELF) return {failure: L("This shelf is not available to you.")}
    const entries = []
    for (let from = 0; from < MOST; from += 500) {
        const {itemList} = call(COLLECTIONS + "get#MediaCollectionItems", {mediaCollectionId, from, count: 500})
        entries.push(...Array.from(itemList))
        if (itemList.length < 500) break
    }
    const ids = entries.map(entry => entry.mediaItemId)
    const found = new Map(
        (ids.length ? Array.from(call(BOOKS + "get#BookList", {mediaItemIdList: ids}).bookList) : []).map(one => [
            one.mediaItemId,
            bookOf(one)
        ])
    )
    return {
        shelf: {
            ...shelfOf(row),
            moreText: row.itemCount > MOST ? say("The first ${count} of them are shown.", {count: MOST}) : null
        },
        bookList: entries
            .filter(entry => found.has(entry.mediaItemId))
            .map(({mediaItemId, itemSeqId, mayTakeOut}) => ({...found.get(mediaItemId), itemSeqId, mayTakeOut}))
    }
}

// ----- the reader -----
// The edition that the person reads: the one that is asked for, else the one they read last, else the EPUB before the PDF
function readable({mediaItemId, mediaEditionId}) {
    const {out} = read(BOOKS + "get#Book", {mediaItemId: mediaItemId || "-"})
    const editions = Array.from(out?.editionList || []).filter(row => FORMATS[row.editionTypeEnumId])
    const asked = text(mediaEditionId)
    const there = editions.filter(row => row.file && !row.isUnreadable)
    const last = lastRead(there.map(row => ({row, savedAt: millisOf(row.progress?.savedDate)})))?.row
    const edition = asked ? editions.find(row => row.mediaEditionId === asked) : last || there[0] || editions[0]
    return {found: out?.book, edition, editions, shownList: out?.book ? editionsOf(out) : []}
}
// open#Book: what the reader page begins with. The place that is answered is the person's, and what another device had that was not taken is told this once
function open({mediaItemId, mediaEditionId, device}) {
    const {found, edition, editions, shownList} = readable({mediaItemId, mediaEditionId})
    if (!edition) return {failure: L(found ? "There is nothing to read of this book." : NOT_THERE)}
    if (!edition.file || edition.isUnreadable)
        return {failure: edition.problemText || L("Its file is not there."), title: found.title}
    const {mediaEditionId: id} = edition
    return {
        title: found.title,
        mediaEditionId: id,
        format: FORMATS[edition.editionTypeEnumId],
        file: {mediaFileId: edition.file.mediaFileId, revision: edition.file.revision},
        otherList: editions
            .filter(row => row !== edition && row.file && !row.isUnreadable)
            .map(row => ({id: row.mediaEditionId, text: shownList.find(shown => shown.id === row.mediaEditionId).readText})),
        ...progress.open({mediaEditionId: id, device}),
        ...marks({mediaEditionId: id})
    }
}
// get#BookMarks: the person's bookmarks, highlights and notes in one edition as the reader takes them
function marks({mediaEditionId}) {
    const {bookmarkList} = call(PROGRESS + "find#MediaBookmarks", {mediaEditionId})
    const all = Array.from(bookmarkList, row => ({
        id: row.mediaBookmarkId,
        cfi: row.locator?.cfi ?? null,
        memberPath: row.locator?.memberPath ?? null,
        pageNumber: row.locator?.page ?? null,
        y: row.locator?.top ?? null,
        text: row.quoteText,
        chapter: row.chapterTitle,
        fraction: row.fraction,
        structureTag: row.structureTag,
        color: row.color,
        note: row.noteText,
        placeText: markText(row),
        dayText: dateText(row.createdDate)
    }))
    return {highlightList: all.filter(row => row.color), bookmarkList: all.filter(row => !row.color)}
}
// Of an audiobook the time in all of it, with the chapter there
const markText = row => (row.offsetMs == null ? progress.placeText(row) : heard.timeText(row))
// change#BookMark: what the reader or the page of the book does with one. ref is the page's own key of a new one, so that a post which comes twice makes one
function changeMark({action, mediaBookmarkId, mediaEditionId, fields}) {
    const given = fields || {}
    const has = name => given[name] !== undefined
    // what the page knew its note and color as
    const wasList = Array.from(given.wasList || [], was => ({noteText: was.note, color: was.color}))
    const now = out => ({isChangedElsewhere: out.isChangedElsewhere, note: out.noteText, color: out.color})
    if (action === "remove" || action === "putBack") {
        // one whose answer never came is known by the page's own key
        const which = mediaBookmarkId ? {mediaBookmarkId} : {clientRef: given.ref}
        const out = call(PROGRESS + "remove#MediaBookmark", {...which, isBack: action === "putBack", wasList})
        return {id: mediaBookmarkId || given.ref, ...now(out)}
    }
    if (action !== "save") throw new Error("Unknown action " + action)
    const page = Number(given.pageNumber) || null
    const place = mediaBookmarkId
        ? {}
        : {
              mediaEditionId,
              clientRef: given.ref,
              locator: page
                  ? {page, top: given.y}
                  : {cfi: given.cfi, memberPath: given.memberPath},
              fraction: given.fraction,
              quoteText: given.text,
              chapterTitle: given.chapter,
              structureTag: given.structureTag
          }
    const out = call(PROGRESS + "save#MediaBookmark", {
        ...(mediaBookmarkId ? {mediaBookmarkId} : place),
        ...(has("note") ? {noteText: given.note} : {}),
        ...(has("color") ? {color: given.color} : {}),
        wasList
    })
    return {id: out.mediaBookmarkId, isRemoved: out.isRemoved, ...now(out)}
}

// ----- corrections -----
const FIELDS = {
    title: row => row.title,
    authorName: row => Array.from(row.authorList, one => one.authorName).join("; "),
    seriesName: row => row.seriesName,
    seriesText: row => row.seriesText,
    releaseYear: row => row.releaseYear,
    languageTag: row => row.languageTag,
    genre: row => Array.from(row.genreList).join("; "),
    description: row => row.description
}
const HELD = {creators: ["authorName"], series: ["seriesName", "seriesText"], tags: ["genre"]}
// get#BookCorrection: of books that were chosen those that the person may correct, what is said of all of them, and the fields that they differ in
function correction({idList}) {
    const rows = Array.from(call(BOOKS + "get#BookList", {mediaItemIdList: Array.from(idList || [])}).bookList)
    const own = rows.filter(row => row.mayChange)
    const values = {}
    const mixedList = []
    for (const [name, valueOf] of Object.entries(FIELDS)) {
        const all = unique(own.map(row => String(valueOf(row) ?? "")))
        values[name] = all.length === 1 ? all[0] : ""
        if (all.length > 1) mixedList.push(name)
    }
    const held = own.flatMap(row => Array.from(row.heldFieldList)).flatMap(name => HELD[name] || [name])
    return {
        foundCount: rows.length,
        idList: own.map(row => row.mediaItemId),
        values,
        mixedList,
        heldList: unique(held).filter(name => Object.hasOwn(FIELDS, name))
    }
}

// ----- what is done -----
// change#Books: how many were changed, with what the page sends to take it back. What is another now than that change left it stays then (leftCount)
function change({action, idList, fields}) {
    const given = fields || {}
    const mediaItemIdList = Array.from(idList || [])
    const [mediaItemId] = mediaItemIdList
    const {mediaCollectionId, mediaEditionId} = given
    const list = name => (given[name] ? Array.from(given[name]) : null)
    const done = (service, parameters = {}) => call(COLLECTIONS + service, {mediaCollectionId, ...parameters}) || {}
    const put = id => {
        const {addedCount, unsharedCount, undoList} = call(COLLECTIONS + "add#CollectionItems", {
            mediaCollectionId: id,
            mediaItemIdList
        })
        return {doneCount: addedCount, unsharedCount, undoList}
    }
    const mark = isFavorite => {
        const {changedIdList, leftCount} = call("mantle.media.MediaItemServices.set#MediaItemUser", {
            mediaItemIdList,
            isFavorite,
            isUndo: given.isUndo === true
        })
        return {changedIdList, leftCount, doneCount: changedIdList.length}
    }
    const atEdition = service => {
        call(PROGRESS + service, {mediaEditionId})
        return {doneCount: 1}
    }
    const acts = {
        favorite: () => mark(true),
        unfavorite: () => mark(false),
        rate: () => ({doneCount: 1, wasRating: call(BOOKS + "rate#Book", {mediaItemId, rating: given.rating || null}).wasRating}),
        finish: () => atEdition("finish#MediaProgress"),
        restart: () => atEdition("restart#MediaProgress"),
        forget: () => atEdition("forget#MediaProgress"),
        correct: () => {
            const names = [...Object.keys(FIELDS), "fileFieldList"].filter(name => given[name] !== undefined)
            const values = Object.fromEntries(names.map(name => [name, given[name]]))
            const {changedCount, undoList} = call(BOOKS + "update#BookItems", {mediaItemIdList, ...values})
            return {doneCount: changedCount, undoList}
        },
        takeBack: () => {
            const {changedCount, leftCount} = call(BOOKS + "update#BookItems", {backList: list("undoList")})
            return {doneCount: changedCount, leftCount}
        },
        // two books that are one: the first stays, with the editions of both
        join: () => {
            const [kept, from] = mediaItemIdList
            const out = call("mantle.media.MediaItemServices.join#MediaEditions", {mediaItemId: kept, fromMediaItemId: from})
            return {doneCount: 1, joinedEditionId: out.joinedEditionId, mediaItemId: out.mediaItemId}
        },
        separate: () => {
            const out = call("mantle.media.MediaItemServices.separate#MediaEdition", {mediaEditionId, isUndo: given.isUndo === true})
            return {doneCount: 1, mediaItemId: out.mediaItemId}
        },
        createShelf: () => {
            const made = call(COLLECTIONS + "create#MediaCollection", {
                collectionTypeEnumId: SHELF,
                collectionName: given.title
            })
            return {...(mediaItemIdList.length ? put(made.mediaCollectionId) : {doneCount: 0}), mediaCollectionId: made.mediaCollectionId}
        },
        updateShelf: () => {
            const names = {title: "collectionName", description: "description"}
            const said = Object.keys(names).filter(name => given[name] !== undefined)
            done("update#MediaCollection", Object.fromEntries(said.map(name => [names[name], given[name]])))
            return {doneCount: 1}
        },
        deleteShelf: () => {
            done("delete#MediaCollection")
            return {doneCount: 1}
        },
        restoreShelf: () => {
            done("restore#MediaCollection")
            return {doneCount: 1}
        },
        addToShelf: () => put(mediaCollectionId),
        takeOut: () => {
            const {removedCount, leftCount, removalId} = done("remove#CollectionItems", {entryList: list("entryList")})
            return {doneCount: removedCount, leftCount, removalId}
        },
        putBack: () => {
            const {restoredCount, leftCount} = done("restore#CollectionItems", {removalId: given.removalId})
            return {doneCount: restoredCount, leftCount}
        },
        move: () => {
            const names = ["beforeItemSeqId", "sortEnumId"].filter(name => given[name] !== undefined)
            const {movedCount, leftCount, undoList, sortEnumId} = done("move#CollectionItems", {
                itemSeqIdList: list("itemSeqIdList"),
                backList: list("undoList"),
                ...Object.fromEntries(names.map(name => [name, given[name]]))
            })
            return {doneCount: movedCount, leftCount, undoList, sortEnumId}
        }
    }
    if (!Object.hasOwn(acts, action)) throw new Error("Unknown action " + action)
    return acts[action]()
}

// ----- to take along -----
// Text of a book or a person in Markdown, where nothing of it is taken for a sign: no line of it is a heading, a list, a rule or code by how it begins
const inLine = value => value.replace(/([\\`*_[\]<>#|~&])/g, "\\$1")
const lineIn = line =>
    inLine(line.trimEnd())
        .replace(/^\s+/, space => "\u00a0".repeat(space.replace(/\t/g, "    ").length))
        .replace(/^(\u00a0*)([-+=])/, "$1\\$2")
        .replace(/^(\u00a0*\d+)([.)])/, "$1\\$2")
const plainIn = value => lineIn(text(value).replace(/\s+/g, " "))
// With its line breaks: two spaces at the end of a line are one
const linesIn = value => {
    const lines = String(value)
        .split(/\r\n?|\n/)
        .map(lineIn)
    return lines.map((line, n) => (line && lines[n + 1] ? line + "  " : line))
}
const quoted = value =>
    linesIn(value)
        .map(line => "> " + line)
        .join("\n")
// export#BookNotes: the person's bookmarks, highlights and notes as Markdown, by book, or of one. What they do not see any more has no title and no words of the book there
function notes({mediaItemId}) {
    const {bookmarkList} = call(PROGRESS + "export#MediaRecord")
    const its = mediaItemId ? read(BOOKS + "get#Book", {mediaItemId}).out : null
    if (mediaItemId && !its?.book) return {failure: L(NOT_THERE)}
    const editions = its && new Set(Array.from(its.editionList, row => row.mediaEditionId))
    const rows = Array.from(bookmarkList).filter(row => !editions || editions.has(row.mediaEditionId))
    // two books of one title are two, each with its authors
    const ids = unique(rows.map(row => row.mediaItemId).filter(Boolean))
    const about = new Map()
    for (let n = 0; n < ids.length; n += MOST)
        for (const row of call(BOOKS + "get#BookList", {mediaItemIdList: ids.slice(n, n + MOST)}).bookList) about.set(row.mediaItemId, row)
    const nameOf = ([mediaItemId, [{title}]]) => {
        if (!mediaItemId) return ""
        const authorName = about.get(mediaItemId)?.authorName
        return authorName ? say("${title}, by ${name}", {title: title || L("(no title)"), name: authorName}) : title || L("(no title)")
    }
    const byBook = Array.from(Map.groupBy(rows, row => row.mediaItemId || "")).map(entry => [nameOf(entry), entry[1]])
    byBook.sort(([left], [right]) => (left ? 0 : 1) - (right ? 0 : 1) || left.localeCompare(right))
    const partOf = row =>
        [
            "- " +
                [
                    markText(row),
                    dateText(row.createdDate),
                    row.color ? L("Highlight") : L("Bookmark")
                ]
                    .filter(Boolean)
                    .map(plainIn)
                    .join(" · "),
            row.quoteText ? indented(quoted(row.quoteText)) : null,
            row.noteText ? indented(linesIn(row.noteText).join("\n")) : null
        ]
            .filter(Boolean)
            .join("\n\n")
    const bookPart = ([bookName, own]) => {
        const sorted = own.sort((left, right) => (Number(left.fraction) || 0) - (Number(right.fraction) || 0))
        const name = bookName ? plainIn(bookName) : L("Books that you do not see any more")
        return [`## ${name}`, ...sorted.map(partOf)].join("\n\n")
    }
    const heading = its ? its.book.title : L("My bookmarks and notes")
    return {
        markdownText: [`# ${plainIn(heading)}`, ...(rows.length ? byBook.map(bookPart) : [L("There is nothing yet.")])].join("\n\n") + "\n",
        fileName: heading.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").trim().slice(0, 80) + ".md",
        markCount: rows.length
    }
}
const indented = value =>
    value
        .split("\n")
        .map(line => "  " + line)
        .join("\n")

// ----- for the terminal -----
// get#BookText: one chapter of an EPUB as plain text, by its number in the book
function chapterText({mediaItemId, mediaEditionId, chapterNum}) {
    const {found, edition, editions} = readable({mediaItemId, mediaEditionId})
    if (!edition?.file) return {failure: L(found ? "There is nothing to read of this book." : NOT_THERE)}
    const epub = edition.editionTypeEnumId === "MetEpub" ? edition : editions.find(row => row.editionTypeEnumId === "MetEpub" && row.file)
    if (!epub || (text(mediaEditionId) && epub !== edition)) return {title: found.title, failure: L("A PDF is read in the browser.")}
    const {file, mediaEditionId: id} = epub
    const {bookPackage, message} = call(BOOKS + "read#BookPackage", file)
    if (!bookPackage) return {title: found.title, failure: message || L("Its file could not be read.")}
    const spine = Array.from(bookPackage.spineList).filter(row => row.linear !== false)
    const kept = epub.progress?.locator?.memberPath
    const at = Math.max(0, spine.findIndex(row => row.path === kept))
    const number = Math.min(spine.length, Math.max(1, Math.floor(Number(chapterNum) || at + 1)))
    const {path: memberPath, cfi} = spine[number - 1] || {}
    const {member} = memberPath
        ? call(BOOKS + "get#BookMember", {...file, memberPath, structureTag: bookPackage.structureTag})
        : {}
    return {
        title: found.title,
        mediaEditionId: id,
        chapterNum: number,
        chapterCount: spine.length,
        aboutText: say("Part ${number} of ${count}", {number, count: spine.length}),
        paragraphList: paragraphsOf(member?.text),
        place: {cfi: cfi ? `epubcfi(${cfi}!/4)` : null, memberPath, structureTag: bookPackage.structureTag, fraction: (number - 1) / spine.length}
    }
}
const ENTITIES = {amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " "}
function paragraphsOf(markup) {
    const body = StringUtilities.stripStyleScript(String(markup || "").replace(/^[\s\S]*?<body[^>]*>/, ""), "")
    return StringUtilities.stripTags(body.replace(/<\/(?:p|h[1-6]|li|div|tr|blockquote|section|figcaption)>|<br\s*\/>/g, "\n"), "")
        .replace(/&(#x?[0-9a-f]+|\w+);/gi, (whole, name) => {
            if (name[0] !== "#") return ENTITIES[name] ?? whole
            const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10)
            return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ""
        })
        .split("\n")
        .map(line => line.replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .map(line => ({text: line}))
}

const operations = {books, authors, series, choices, book, shelves, shelf, open, marks, changeMark, correction, change, notes, chapterText}
;({
    execute: (name, parameters) => operations[name](parameters),
    bookOf,
    shelfOf,
    seriesLine
})
