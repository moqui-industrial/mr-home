// Albums of Media, what was shared with a person, who sees what, and Media in the search, in a home's words (plan/design-media.md §1, §2, §6, §8; AlbumServices.xml). Who has
// what, and may do what with it, is said by Mantle's services of Media, each called as the person; nothing here opens anything. What is not there and what is not the
// person's have one answer. CC0 plus patent grant.
const {call} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {read} = ec.resource.script("component://framework/service/org/moqui/admin/AdminCalls.js")
const routes = ec.resource.script("component://mr-mantle/service/mantle/record/RecordRoutes.js")
const {text, unique, yes} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const home = ec.resource.script("component://mr-home/service/ironstone/home/Media.js")
const {
    L,
    say,
    countText,
    dateText,
    lastDayText,
    withoutMedia,
    withoutMediaText,
    childElsewhereText,
    openedLines,
    iconOf,
    stillOpen,
    mayTextOf,
    takesPlaceOut
} = home
const {listText, guestText, childText, readerNames, mayMake} = home
const {photoOf, address, inUtc} = ec.resource.script("component://mr-home/service/ironstone/home/Photos.js")
const books = ec.resource.script("component://mr-home/service/ironstone/home/BookWords.js")
const COLLECTIONS = "mantle.media.MediaCollectionServices."
const ACCESS = "mantle.media.MediaAccessServices."
const ITEMS = "mantle.media.MediaItemServices."
const ALBUM = "MctAlbum"
const PLAYLIST = "MctPlaylist"
const MUSIC = "MlkMusic"
const FILMS = "MlkVideos"
const [SHELF, BOOKS] = ["MctBookshelf", "MlkBooks"]
const NOT_THERE = "This is not available to you. It may not be shared any more, or it is gone."

const joined = parts => parts.filter(Boolean).join(" · ")

// ----- words -----
// What is said of an album or a library of photos, and beside it what is said of a playlist or a library of music: both where the sentence is made, so that neither is changed
// without the other. Of books it is said as of photos, but for what BookWords.js has: there an empty sentence is one that is not said
const wordsOf =
    ({isMusic, isBooks}) =>
    (ofPhotos, ofMusic, values) =>
        say(isMusic ? ofMusic : isBooks ? (books.OF_BOOKS[ofPhotos] ?? ofPhotos) : ofPhotos, values)
const daysText = ({firstDay, lastDay}) => {
    if (!firstDay) return ""
    const month = day => inUtc(day + "T00:00:00Z", "MMM yyyy")
    const [first, last] = [month(firstDay), month(lastDay)]
    return first === last ? first : first + " – " + last
}
const SORTS = {
    MctsOrder: "As you arrange it",
    MctsTaken: "By the day they were taken",
    MctsAdded: "By the day they were added",
    MctsTitle: "By title"
}
const pictureOf = file => (file ? address(file, "&size=320") : null)
function albumOf(row) {
    const names = readerNames(row.readers)
    const isMusic = row.collectionTypeEnumId === PLAYLIST
    const isBooks = row.collectionTypeEnumId === SHELF
    const countWords = isMusic
        ? ["${count} song", "${count} songs"]
        : isBooks
          ? ["${count} book", "${count} books"]
          : ["${count} photo or video", "${count} photos and videos"]
    const seenWords = isMusic
        ? "What is in it, and what is added later, is heard by ${names}"
        : "What is in it, and what is added later, is seen by ${names}"
    return {
        id: row.mediaCollectionId,
        kind: "collection",
        typeEnumId: row.collectionTypeEnumId,
        name: row.collectionName,
        description: row.description,
        count: row.itemCount,
        version: row.version,
        countText: row.itemCount ? countText(row.itemCount, ...countWords) : L("Nothing yet"),
        isMusic,
        isBooks,
        daysText: daysText(row),
        // that of a playlist is a cover of its songs, not of the first file in it (playlistCovers)
        picture: isMusic ? null : pictureOf(row.coverFile),
        placeholder: row.placeholder,
        coverItemId: row.coverItemId,
        sortEnumId: row.sortEnumId,
        isMine: row.isMine,
        mayAdd: row.mayAdd,
        manages: row.manages,
        whoseText: row.isMine ? L("Yours") : say("From ${name}", {name: row.ownerName || L("somebody")}),
        // before something is put in it: who sees it then
        seenText: !row.readers
            ? ""
            : names.length
              ? say(seenWords, {names: listText(names)})
              : L(isMusic ? "Nobody else hears it" : "Nobody else sees it"),
        isShared: names.length > 0,
        hasGuest: !!row.readers?.hasGuest
    }
}

// ----- albums -----
// get#Albums
function albums({onlyToAdd, limit}) {
    const out = call(COLLECTIONS + "get#MediaCollections", {
        collectionTypeEnumId: ALBUM,
        onlyToAdd: !!onlyToAdd,
        limit: limit || 200
    })
    return {albumList: Array.from(out.collectionList, albumOf), hasMore: out.hasMore, mayMake: mayMake()}
}
// get#DeletedAlbums
const deletedAlbums = () => ({
    albumList: Array.from(call(COLLECTIONS + "get#DeletedCollections", {collectionTypeEnumId: ALBUM}).collectionList, row => ({
        id: row.mediaCollectionId,
        name: row.collectionName,
        untilText: say("It can be had back until ${day}", {day: dateText(row.endDate)})
    }))
})
// change#Album: what the page does with one, with what it sends to take it back
function change({action, albumId, fields}) {
    const mediaCollectionId = albumId || null
    const given = fields || {}
    const pick = names => Object.fromEntries(names.filter(name => given[name] !== undefined).map(name => [name, given[name]]))
    const done = (service, parameters = {}) => call(COLLECTIONS + service, {mediaCollectionId, ...parameters}) || {}
    const acts = {
        create: () => {
            const {idList = [], ...more} = pick(["collectionName", "description", "idList"])
            const made = done("create#MediaCollection", {...more, mediaCollectionId: undefined, collectionTypeEnumId: ALBUM})
            const put = idList.length
                ? call(COLLECTIONS + "add#CollectionItems", {mediaCollectionId: made.mediaCollectionId, mediaItemIdList: idList})
                : {}
            return {albumId: made.mediaCollectionId, doneCount: put.addedCount || 0, unsharedCount: 0, undoList: []}
        },
        add: () => {
            const {addedCount: doneCount, ...more} = done("add#CollectionItems", {mediaItemIdList: given.idList})
            const {alreadyCount, nowSharedCount, unsharedCount, hiddenCount, undoList} = more
            return {doneCount, alreadyCount, nowSharedCount, unsharedCount, hiddenCount, undoList}
        },
        takeOut: () => {
            const {removedCount, leftCount, removalId} = done("remove#CollectionItems", {entryList: given.entryList})
            return {doneCount: removedCount, leftCount, removalId}
        },
        putBack: () => {
            const {restoredCount, leftCount} = done("restore#CollectionItems", pick(["removalId"]))
            return {doneCount: restoredCount, leftCount}
        },
        move: () => {
            const names = ["itemSeqIdList", "beforeItemSeqId", "backList", "sortEnumId"]
            const {movedCount, leftCount, undoList, sortEnumId} = done("move#CollectionItems", pick(names))
            return {doneCount: movedCount, leftCount, undoList, sortEnumId}
        },
        update: () => done("update#MediaCollection", pick(["collectionName", "description", "coverItemId", "sortEnumId"])),
        delete: () => done("delete#MediaCollection"),
        restore: () => done("restore#MediaCollection")
    }
    if (!Object.hasOwn(acts, action)) throw new Error("Unknown action " + action)
    return acts[action]()
}

// ----- a thing that was shared, by its address -----
const FIELDS = {library: "mediaLibraryId", collection: "mediaCollectionId", item: "mediaItemId"}
const kindOf = asked => Object.keys(FIELDS).find(kind => text(asked[FIELDS[kind]])) || null
const incoming = () => Array.from(call(ACCESS + "get#MediaShares").incomingList || [])
// What a share lets the person do, and until when, with who shared it
function shareWords(share) {
    if (!share) return {}
    return {
        fromText: say("Shared by ${name}", {name: share.byName || L("somebody")}),
        untilText: share.thruDate ? say("Until ${day}", {day: lastDayText(share.thruDate)}) : "",
        // a person ends what is shared with them by name; what is for the whole household is not theirs to end
        shareId: share.userId === ec.user.userId ? share.mediaShareId : null
    }
}
// get#SharedThing: a library, an album or one photo by its address, for who may see it. failure says the same of one that is gone and one that is not theirs
function sharedThing(asked) {
    const kind = kindOf(asked)
    const id = kind && text(asked[FIELDS[kind]])
    const failure = {failure: L(NOT_THERE)}
    if (!kind) return failure
    const share = () => shareWords(incoming().find(row => row.targetKind === kind && row[FIELDS[kind]] === id))
    if (kind === "item") {
        const {out} = read(ITEMS + "get#MediaItem", {mediaItemId: id})
        const item = out?.item
        if (item?.itemTypeEnumId === "MitBook")
            return {thing: {id, kind, name: item.title, isBooks: true, count: 1, ...share(), ...placesOf(kind, id, "books")}}
        const isVideo = item?.itemTypeEnumId === "MitVideo"
        const isVideos = isVideo && isWatched(Array.from(call(ITEMS + "get#MediaItemList", {mediaItemIdList: [id]}).itemList)[0])
        return ["MitPhoto", "MitVideo"].includes(item?.itemTypeEnumId)
            ? {
                  thing: {
                      id,
                      kind,
                      name: item.title,
                      isVideo,
                      isVideos,
                      count: 1,
                      ...share(),
                      ...placesOf(kind, id, isVideos && "videos")
                  }
              }
            : failure
    }
    if (kind === "library") {
        const {out} = read("mantle.media.MediaLibraryServices.get#MediaLibrary", {mediaLibraryId: id})
        const row = out?.library
        if (!row || row.closedDate) return failure
        const {libraryName: name, description, mediaKindEnumId} = row
        const isMusic = mediaKindEnumId === MUSIC
        const isVideos = mediaKindEnumId === FILMS
        const isBooks = mediaKindEnumId === BOOKS
        return {
            thing: {
                id,
                kind,
                name,
                description,
                isMusic,
                isBooks,
                isVideos,
                ...share(),
                ...placesOf(kind, id, whatOf({isMusic, isBooks, isVideos}))
            }
        }
    }
    const {out} = read(COLLECTIONS + "get#MediaCollection", {mediaCollectionId: id})
    return out?.collection
        ? {
              thing: {
                  ...albumOf(out.collection),
                  sortList: Object.entries(SORTS).map(([value, words]) => ({value, label: L(words)})),
                  ...share(),
                  ...placesOf(kind, id, whatOf(albumOf(out.collection)))
              }
          }
        : failure
}
// Its page in Media, for who has Media
const PAGES = {
    photos: {library: "page.mediaLibrary", collection: "page.mediaAlbum", item: "page.mediaPhoto"},
    music: {library: "page.mediaMusic", collection: "page.mediaPlaylist"},
    videos: {library: "page.mediaVideos", item: "page.mediaVideo"},
    books: {library: "page.mediaBooks", collection: "page.mediaShelf", item: "page.mediaBook"}
}
// A film, or a video as long as one, has the page of a video, where the place in it is kept. Any other is shown as photos are
const LONG_MS = 600000
const isWatched = row => !!row?.isVideo && (row.isFilm || row.durationMs >= LONG_MS)
const urlOf = (kind, id, what) => routes.page(PAGES[what || "photos"][kind], {[FIELDS[kind]]: id})?.url || null
// Which pages a thing has, by what is said of it here, or by the kind of a library; photos have those of the others
const whatOf = ({isMusic, isBooks, isVideos}) => (isMusic ? "music" : isBooks ? "books" : isVideos ? "videos" : null)
const OF_KIND = {[MUSIC]: "music", [FILMS]: "videos", [BOOKS]: "books"}
// Its page in Media, and that of music, videos or books under the page of what was shared (MediaOpen.xml)
const OPEN_PATHS = {
    music: {library: "Music/List?tab=songs&mediaLibraryId=", collection: "Music/PlaylistDetail?mediaCollectionId="},
    videos: {library: "Videos/List?mediaLibraryId=", item: "Videos/VideoDetail?mediaItemId="},
    books: {
        library: "Books/List?mediaLibraryId=",
        collection: "Books/ShelfDetail?mediaCollectionId=",
        item: "Books/BookDetail?mediaItemId="
    }
}
const placesOf = (kind, id, what) => ({
    url: urlOf(kind, id, what),
    openPath: what ? OPEN_PATHS[what][kind] + encodeURIComponent(id) : null
})
// Its page anywhere: in Media, or where a guest finds what was shared
const openUrl = (kind, id, what) => urlOf(kind, id, what) || routes.page("page.mediaShared", {[FIELDS[kind]]: id})?.url || null
// Books as the list of what was shared takes them, by their ids
const BOOK_SERVICES = "mantle.media.MediaBookServices."
const booksOf = ({bookList}) => {
    const {bookOf} = ec.resource.script("component://mr-home/service/ironstone/home/Books.js")
    return Array.from(bookList, row => [row.mediaItemId, {...bookOf(row), kind: "book"}])
}
// A cover of the songs of each playlist
function playlistCovers(albums) {
    if (!albums.some(album => album.isMusic)) return new Map()
    const {playlistList} = call("mantle.media.MediaPlaylistServices.get#MediaPlaylists")
    return new Map(Array.from(playlistList, row => [row.mediaCollectionId, pictureOf(Array.from(row.coverFileList)[0])]))
}
// get#SharedWithMe: what others shared with the person in the household in use, by name or with everyone there, the last first and each once
function sharedWithMe({limit}) {
    const seen = new Set()
    const shares = incoming().filter(row => {
        const key = row.targetKind + " " + row[FIELDS[row.targetKind]]
        return !seen.has(key) && seen.add(key)
    })
    const some = shares.slice(0, Math.max(1, Number(limit) || 200))
    const albumsById = new Map(
        some.some(row => row.targetKind === "collection")
            ? Array.from(call(COLLECTIONS + "get#MediaCollections", {limit: 500}).collectionList, row => [
                  row.mediaCollectionId,
                  albumOf(row)
              ])
            : []
    )
    const covers = playlistCovers(Array.from(albumsById.values()))
    // the icon of a library says its kind
    const libraryIcons = new Map(
        some.some(row => row.targetKind === "library")
            ? Array.from(call("mantle.media.MediaLibraryServices.get#MediaLibraries").libraryList, row => [
                  row.mediaLibraryId,
                  iconOf(row.mediaKindEnumId)
              ])
            : []
    )
    const itemIds = some.filter(row => row.targetKind === "item").map(row => row.mediaItemId)
    const itemsById = new Map(
        itemIds.length
            ? [
                  ...Array.from(call(ITEMS + "get#MediaItemList", {mediaItemIdList: itemIds}).itemList, row => [
                      row.mediaItemId,
                      photoOf(row)
                  ]),
                  ...booksOf(call(BOOK_SERVICES + "get#BookList", {mediaItemIdList: itemIds}))
              ]
            : []
    )
    const KINDS = {library: "Library", collection: "Album", item: "Photo"}
    return {
        thingList: some
            .map(share => {
                const kind = share.targetKind
                const id = share[FIELDS[kind]]
                const album = albumsById.get(id)
                const item = itemsById.get(id)
                return {
                    id,
                    kind,
                    field: FIELDS[kind],
                    name: share.targetName || L("(no title)"),
                    kindText: L(
                        item?.kind === "video"
                            ? "Video"
                            : item?.kind === "book"
                              ? "Book##Media"
                              : album?.isMusic
                                ? "Playlist"
                                : album?.isBooks
                                  ? "Bookshelf"
                                  : KINDS[kind]
                    ),
                    isMusic: !!album?.isMusic,
                    isBooks: !!album?.isBooks || item?.kind === "book",
                    icon: libraryIcons.get(id) || null,
                    countText: album?.countText || "",
                    picture: album?.picture || covers.get(id) || item?.pictures[320] || null,
                    placeholder: album?.placeholder || item?.placeholder || null,
                    ...shareWords(share)
                }
            })
            .filter(
                row => (row.kind !== "collection" || albumsById.has(row.id)) && (row.kind !== "item" || itemsById.has(row.id))
            ),
        hasMore: shares.length > some.length
    }
}
// get#AlbumStrips: albums, and what was shared last, as strips of Media's Home. path is under Media
function strips() {
    const kindIcons = {library: "sym_o_photo_library", collection: "sym_o_photo_album", item: "sym_o_image"}
    const {albumList} = albums({limit: 12})
    const {thingList} = sharedWithMe({limit: 12})
    const asCard = (row, values) => ({
        id: row.id,
        title: row.name,
        pictures: {320: row.picture},
        placeholder: row.placeholder,
        note: row.name,
        ...values
    })
    return {
        stripList: [
            {
                key: "albums",
                title: L("Albums"),
                path: "Collections/List",
                photoList: albumList.map(row =>
                    asCard(row, {
                        line: row.countText,
                        icon: kindIcons.collection,
                        path: "Collections/CollectionDetail?mediaCollectionId=" + row.id
                    })
                )
            },
            {
                key: "shared",
                title: L("Shared with you"),
                path: "MediaOpen",
                photoList: thingList.map(row =>
                    asCard(row, {
                        line: [row.kindText, row.fromText].filter(Boolean).join(", "),
                        icon: row.icon || (row.isMusic ? "sym_o_queue_music" : row.isBooks ? "sym_o_menu_book" : kindIcons[row.kind]),
                        path: "MediaOpen?" + row.field + "=" + row.id
                    })
                )
            }
        ].filter(strip => strip.photoList.length)
    }
}
// get#AlbumPhotos: entryId is the place in the album
function albumPhotos({mediaCollectionId, from, count}) {
    const {itemList} = call(COLLECTIONS + "get#MediaCollectionItems", {mediaCollectionId, from, count})
    return {photoList: Array.from(itemList, row => ({...photoOf(row), entryId: row.itemSeqId, mayTakeOut: row.mayTakeOut}))}
}

// ----- the share dialog -----
// What a share gives, by what is shared: the words of its choices, of photos and of music
const PERMISSIONS = {
    library: [
        ["MshView", "Look at what is in it", "Listen to what is in it"],
        ["MshContribute", "Look, add files, and share single items", "Listen, add files, and share single songs"],
        ["MshManage", "Manage it: its folders, and who can see it", "Manage it: its folders, and who can hear it"]
    ],
    collection: [
        ["MshView", "Look at what is in it", "Listen to what is in it"],
        ["MshContribute", "Look, and add photos of their own", "Listen, and add songs of their own"],
        [
            "MshManage",
            "Look, add, and change the album and who can see it",
            "Listen, add, and change the playlist and who can hear it"
        ]
    ],
    item: [["MshView", "Look at it", "Listen to it"]]
}
function targetOf(asked) {
    const kind = kindOf(asked)
    const id = kind && text(asked[FIELDS[kind]])
    if (!kind) return null
    const {thing} = sharedThing(asked)
    if (!thing) return null
    const {name, isVideo, isMusic, isBooks} = thing
    return {kind, id, name, isVideo, isMusic: !!isMusic, isBooks: !!isBooks, ids: {[FIELDS[kind]]: id}}
}
const trustedGuests = () => ec.resource.script("component://mr-mantle/service/mantle/party/TrustedGuests.js")
// get#ShareDialog
function shareDialog(asked) {
    const target = targetOf(asked)
    const {out: choices} = target ? read(ACCESS + "get#MediaShareChoices", target.ids) : {}
    if (!choices) return {failure: L("You cannot share this, or it is not there any more.")}
    const people = Array.from(choices.personList)
    const isGuest = person => person.memberKindEnumId === "HmkGuest"
    const nameOf = person =>
        isGuest(person) ? guestText(person.name) : person.memberKindEnumId === "HmkChild" ? childText(person.name) : person.name
    const whomList = [
        ...(choices.withHousehold
            ? [{key: "household", text: say("Everyone in ${householdName}", {householdName: choices.householdName})}]
            : []),
        ...people.map(person => ({key: person.userId, text: nameOf(person)})),
        // whom a child may ask in as a guest, by sharing something of their own
        ...(choices.isOwn && target.kind !== "item"
            ? trustedGuests()
                  .offered()
                  .map(person => ({key: person.userId, text: person.label}))
            : [])
    ]
    const {out: audience} = read(ACCESS + "get#MediaAudience", target.ids)
    const guests = new Set(people.filter(isGuest).map(person => person.userId))
    const of = wordsOf(target)
    return {
        target: {
            kind: target.kind,
            id: target.id,
            name: target.name || L("(no title)"),
            field: FIELDS[target.kind],
            isMusic: target.isMusic,
            isBooks: target.isBooks
        },
        householdName: choices.householdName,
        whomList,
        permissionList: PERMISSIONS[target.kind].map(([key, ...words]) => ({key, text: of(...words)})),
        peopleList: Array.from(audience?.shareList || [], share => {
            const isMe = share.userId === ec.user.userId
            const isHere = share.via === target.kind
            const still = isMe || !isHere ? [] : stillOpen(share, audience)
            return {
                mediaShareId: share.mediaShareId || null,
                withName: isMe
                    ? say("${name} (you)", {name: share.withName})
                    : guests.has(share.userId)
                      ? guestText(share.withName)
                      : share.userId
                        ? share.withName
                        : say("Everyone in ${householdName}", {householdName: share.withName}),
                plainName: share.withName,
                mayText: sayMay(share, target.isMusic),
                viaText: isHere
                    ? ""
                    : L(
                          {
                              library: "By its library",
                              album: "By its album",
                              collection: target.isMusic
                                  ? "By a playlist it is in"
                                  : target.isBooks
                                    ? "By a shelf it is on"
                                    : "By an album it is in"
                          }[share.via]
                      ),
                shutText: share.isShut ? L("Does not open for them now") : "",
                untilText: share.thruDate ? say("Until ${day}", {day: lastDayText(share.thruDate)}) : "",
                endText: still.length
                    ? say("${what}.", {what: still.join(". ")})
                    : of("They do not see it from their next click on.", "They do not hear it from their next click on."),
                canEnd: isHere && !isMe && !!share.mediaShareId
            }
        }),
        ownerName: audience?.ownerUserId && audience.ownerUserId !== ec.user.userId ? audience.ownerName : null,
        lineList: linesOf(target, choices, audience),
        mayShareOutside: choices.mayShareOutside,
        // a child may with those of a household that theirs trusts
        hasGuest: guests.size > 0,
        // with who is no guest yet: an invitation, which an organizer sends
        inviteUrl: choices.mayShareOutside && target.kind !== "item" ? inviteUrl() : null
    }
}
// A share of an album gives files and places of what is in libraries that who made it may add to, and to look at the rest: of how many, where that is not all
function sayMay(share, isMusic) {
    const {mayDownload, showLocation, itemCount: total, makerCount: count} = share
    const what = mayTextOf(share, showLocation === true, isMusic)
    if (!(mayDownload || showLocation) || !(count < total)) return what
    return say(
        mayDownload && showLocation
            ? "${what} (files and places of ${count} of the ${total})"
            : mayDownload
              ? "${what} (files of ${count} of the ${total})"
              : "${what} (places of ${count} of the ${total})",
        {what, count, total}
    )
}
// Whose photos are in an album beside the person's own, as names in a list, a child first
function giverNames(content) {
    const names = Array.from(content?.giverList || [], ({name, memberKindEnumId}) =>
        memberKindEnumId === "HmkChild" ? childText(name) : name
    )
    return content?.hasOtherGivers ? names.concat(L("others whom you do not know")) : names
}
// What a guest has of an album of what others put there, and what stays hidden from them, in sentences
function guestLines({content, isByTrust}, guest, of) {
    const givers = giverNames(content)
    const hidden = Array.from(content.hiddenList || [], ({userId, name: giver, memberKindEnumId, itemCount: count}) => {
        const values = {count, guest, name: memberKindEnumId === "HmkChild" ? childText(giver) : giver}
        const isMine = userId === ec.user.userId
        if (isMine && count === 1)
            return of(
                "One photo that you added stays hidden from ${guest}.",
                "One song that you added stays hidden from ${guest}.",
                values
            )
        if (isMine)
            return of(
                "${count} photos that you added stay hidden from ${guest}.",
                "${count} songs that you added stay hidden from ${guest}.",
                values
            )
        return count === 1
            ? of("One photo of ${name} stays hidden from ${guest}.", "One song of ${name} stays hidden from ${guest}.", values)
            : of(
                  "${count} photos of ${name} stay hidden from ${guest}.",
                  "${count} songs of ${name} stay hidden from ${guest}.",
                  values
              )
    })
    if (content.hasOtherHidden)
        hidden.push(
            of(
                "Photos of somebody whom you do not know stay hidden from ${guest}.",
                "Songs of somebody whom you do not know stay hidden from ${guest}.",
                {guest}
            )
        )
    if (hidden.length) hidden.push(L("A guest is shown only what may be shared with them by who added it."))
    const shown = givers.length
        ? [
              of(
                  "In it are photos that ${names} added. They go to ${guest} too.",
                  "In it are songs that ${names} added. They go to ${guest} too.",
                  {names: listText(givers), guest}
              )
          ]
        : []
    // a child's word is for what is their own alone
    const own = isByTrust
        ? [
              of(
                  "${guest} can see what is in it from your own library.",
                  "${guest} can hear what is in it from your own library.",
                  {guest}
              )
          ]
        : []
    return shown.concat(own, hidden)
}
// For who may invite a guest, and has the page that does
function inviteUrl() {
    const {hasIn, household} = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
    const mayInvite = ["HOUSEHOLD_GUEST_INVITE", "HOUSEHOLD_MEMBER_MANAGE"].some(permission => hasIn(permission, household()))
    return mayInvite ? routes.page("page.addPerson")?.url || null : null
}
// What is open beside these shares, and what a share means, in sentences
function linesOf(target, choices, audience) {
    const of = wordsOf(target)
    const lines = []
    for (const {text: words, nameList} of Array.from(audience?.driveList || []))
        lines.push(
            say("${text}: ${names}. They open its files in Files, whatever is said here.", {
                text: words,
                names: Array.from(nameList).join(", ")
            })
        )
    for (const {isLink, withName} of Array.from(audience?.fileShareList || []))
        lines.push(
            isLink
                ? L("There is a link to it in Files, and who has the link opens it.")
                : say("${name} opens it in Files, by a share made there.", {name: withName || L("somebody")})
        )
    // whose photos a guest has by the album now
    const hasIt = new Set(Array.from(audience?.shareList || [], share => share.userId))
    for (const person of Array.from(choices.personList))
        if (hasIt.has(person.userId)) {
            if (person.content) lines.push(...guestLines(person, guestText(person.name), of))
            if (person.isChildElsewhere) lines.push(childElsewhereText(person))
        }
    if (audience?.hasOthers)
        lines.push(
            of(
                "Somebody whom you do not know sees it too. Who manages the library is told who.",
                "Somebody whom you do not know hears it too. Who manages the library is told who."
            )
        )
    return lines
}
// What else opens the thing to whom a share would be with, beside the share it takes the place of: {text: by what, name: of one person, for a share with all, files, places}
function othersFor(target, {personList, endsOthers}, audience, whom) {
    const isAll = whom === "household"
    const people = new Map(Array.from(personList, person => [person.userId, person]))
    const livesHere = userId => !!people.get(userId) && people.get(userId).memberKindEnumId !== "HmkGuest"
    const isReplaced = share =>
        share.via === target.kind &&
        (isAll ? share.withKind === "household" : share.userId === whom) &&
        (endsOthers || share.createdByUserId === ec.user.userId)
    const isTheirs = share =>
        share.withKind === "household" ? isAll || livesHere(whom) : isAll ? livesHere(share.userId) : share.userId === whom
    return Array.from(audience?.shareList || [])
        .filter(share => !isReplaced(share) && isTheirs(share))
        .map(share => {
            const adds = share.via === "library" && share.permissionEnumId !== "MshView"
            const counts = share.makerCount !== 0
            return {
                text:
                    share.via !== target.kind
                        ? L({library: "its library", album: "its album", collection: "an album it is in"}[share.via])
                        : share.withKind === "household"
                          ? say("the share with everyone in ${householdName}", {householdName: share.withName})
                          : L("another share of it"),
                name: isAll && share.userId ? share.withName : null,
                files: adds || (share.mayDownload && counts),
                places: adds || (share.showsPlace && counts)
            }
        })
}
// Those of others that a rule of a share does not hold for, each named: they, by, which gives more, and people by a share of their own
function moreLines(others, field, theirWords, ownWords) {
    const some = others.filter(other => other[field])
    const by = unique(some.filter(other => !other.name).map(other => other.text))
    const names = unique(some.map(other => other.name).filter(Boolean))
    return [
        ...(by.length ? [say(theirWords, {what: listText(by)})] : []),
        ...(names.length ? [say(ownWords, {names: listText(names)})] : [])
    ]
}
// get#ShareWords: what a share that was filled in and not made yet would do, in plain sentences. The page shows them above Share
function shareSays({whom, permissionEnumId, mayDownload, showLocation, thruDate, ...asked}) {
    const target = targetOf(asked)
    const {out: choices} = target ? read(ACCESS + "get#MediaShareChoices", target.ids) : {}
    if (!choices || !text(whom)) return {lineList: []}
    const of = wordsOf(target)
    const households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
    const {organizationPartyId: home, householdName} = choices
    const isAll = whom === "household"
    const person = Array.from(choices.personList).find(row => row.userId === whom)
    if (!isAll && !person) {
        const asked = trustedGuests()
            .offered()
            .find(row => row.userId === whom)
        if (!asked) return {lineList: []}
        if ((text(permissionEnumId) || "MshView") !== "MshView")
            return {lineList: [say("${text}.", {text: L("A guest sees what is shared with them, and changes nothing")})]}
        const lines = [
            "${name} is asked to be a guest of ${householdName} first. An organizer is told when they agree.",
            target.isMusic
                ? "Then they hear what is in it, and what is added to it later."
                : "Then they see what is in it, and what is added to it later.",
            yes(mayDownload) ? "They can save the files." : "They cannot save the files.",
            ...(target.isMusic || target.isBooks
                ? []
                : [yes(showLocation) ? "They see where photos were taken." : "They do not see where photos were taken."])
        ]
        return {lineList: lines.map(line => say(line, {name: asked.name, householdName}))}
    }
    if (person?.keptText) return {lineList: [say("${text}.", {text: person.keptText})]}
    const isGuest = person?.memberKindEnumId === "HmkGuest"
    const {out: audience} = read(ACCESS + "get#MediaAudience", target.ids)
    const others = othersFor(target, choices, audience, whom)
    const level = ["MshView", "MshContribute", "MshManage"].indexOf(text(permissionEnumId) || "MshView")
    // who adds to a library or manages it has its files as they are
    const adds = level > 0 && target.kind === "library" && !isGuest
    const [saves, places] = [adds || yes(mayDownload), adds || yes(showLocation)]
    const content = person?.content || choices.content
    return {
        lineList: [
            ...whomLines(),
            ...(target.kind === "collection" ? albumLines() : []),
            ...(target.kind === "library"
                ? [
                      of(
                          "They see everything that is in the library, and all that is added later.",
                          "They hear everything that is in the library, and all that is added later."
                      )
                  ]
                : []),
            ...fileLines(),
            ...(saves
                ? []
                : moreLines(
                      others,
                      "files",
                      "By ${what} they can save the files.",
                      "By a share of their own ${names} can save the files."
                  )),
            ...(places
                ? []
                : moreLines(
                      others,
                      "places",
                      ...(target.isMusic
                          ? [
                                "By ${what} they get what a file says of where it was recorded.",
                                "By a share of their own ${names} get what a file says of where it was recorded."
                            ]
                          : [
                                "By ${what} they can see where photos were taken.",
                                "By a share of their own ${names} can see where photos were taken."
                            ])
                  )),
            ...(target.isBooks ? [L(books.PRIVATE)] : []),
            ...endLines()
        ].filter(Boolean)
    }

    function whomLines() {
        const lines = []
        if (isAll) {
            const all = namesIn(households, home)
            lines.push(
                of(
                    "Everyone in ${householdName} sees it, children too: ${names}. Whoever joins the household later does as well, and its guests do not.",
                    "Everyone in ${householdName} hears it, children too: ${names}. Whoever joins the household later does as well, and its guests do not.",
                    {householdName, names: listText(all)}
                )
            )
            lines.push(...openedLines(home))
        } else if (isGuest) {
            lines.push(
                say("${name} is a guest of the household. This share gives them this, and nothing beside it.", {
                    name: person.name
                })
            )
            if (person.isByTrust && target.kind !== "collection")
                lines.push(
                    of("${name} can see what is in your own library.", "${name} can hear what is in your own library.", {
                        name: person.name
                    })
                )
            if (person.isChildElsewhere) lines.push(childElsewhereText(person))
        } else if (person.isChildElsewhere) lines.push(childElsewhereText(person))
        else {
            lines.push(of("${name} sees it.", "${name} hears it.", {name: person.name}))
            const without = withoutMedia(home).filter(row => row.partyId === person.partyId)
            if (without.length) lines.push(withoutMediaText(without))
        }
        const hasIt = Array.from(audience?.shareList || []).some(
            share => share.via === target.kind && (isAll ? share.withKind === "household" : share.userId === whom)
        )
        // nor is a notice promised of what a child may not be able to open
        if (person?.isChildElsewhere && !hasIt) return lines
        // share#Media tells nobody of another share of what they have by one already
        lines.push(
            L(
                hasIt
                    ? "It is shared with them already, so no notice tells of this."
                    : isAll
                      ? "A notice tells those who have no share of their own that you shared something, and not what it is. While one from you of the last hour is unread, no other is sent."
                      : "A notice tells them that you shared something, and not what it is. While one from you of the last hour is unread, no other is sent."
            )
        )
        return lines
    }
    function albumLines() {
        if (person?.content)
            return [
                of(
                    "They see what is in the album, and what is added to it later, of those who may share it with them.",
                    "They hear what is in the playlist, and what is added to it later, of those who may share it with them."
                ),
                ...guestLines(person, person.name, of),
                ...(isGuest
                    ? [
                          of(
                              "While ${name} has the album, only who may share with them adds photos of their own to it.",
                              "While ${name} has the playlist, only who may share with them adds songs of their own to it.",
                              {name: person.name}
                          )
                      ]
                    : [])
            ]
        return [
            of(
                "They see every photo and video that is in the album, and each that is added later, as long as who added it may share it.",
                "They hear every song that is in the playlist, and each that is added later, as long as who added it may share it."
            ),
            ...(level > 0
                ? [
                      of(
                          "What they add, everybody sees who has the album, as long as they may share it. A guest sees it only if they may share with that guest too.",
                          "What they add, everybody hears who has the playlist, as long as they may share it. A guest hears it only if they may share with that guest too."
                      )
                  ]
                : [])
        ]
    }
    function fileLines() {
        if (adds)
            return [
                of(
                    "They can save the files, and see where photos were taken.",
                    "They can save the files as they are, with all that is written in them."
                )
            ]
        const {itemCount = 0, sharerCount = 0} = content || {}
        const isAlbum = target.kind === "collection"
        const lines = [
            !saves
                ? of(
                      "By this share they look at it here, and are offered no file to save. A picture on a screen can always be copied.",
                      "By this share they listen to it here, and are offered no file to save. What is played can always be recorded."
                  )
                : places
                  ? of(
                        "They can save the files as they are, with all that the camera wrote in them.",
                        "They can save the files as they are, with all that is written in them."
                    )
                  : of(
                        "They can save copies. Of photos and videos these do not say where they were taken, nor with which camera.",
                        "They can save copies, which do not say where something was recorded."
                    ),
            places
                ? of(
                      "They see where photos were taken, on a map too.",
                      "What a file says of where it was recorded, they get too."
                  )
                : of(
                      "By this share they are not shown where photos were taken, here or on a map.",
                      "By this share they are not told where something was recorded."
                  )
        ]
        if (isAlbum && (saves || places))
            lines.push(
                saves && places
                    ? of(
                          "This gives files and places only of what is in libraries that you may add to. The rest they look at.",
                          "This gives files and places only of what is in libraries that you may add to. The rest they listen to."
                      )
                    : saves
                      ? of(
                            "This gives files only of what is in libraries that you may add to. The rest they look at.",
                            "This gives files only of what is in libraries that you may add to. The rest they listen to."
                        )
                      : of(
                            "This shows places only of what is in libraries that you may add to.",
                            "This tells places only of what is in libraries that you may add to."
                        ),
                ...(itemCount
                    ? [
                          of(
                              "In the album now these are ${count} of ${total}.",
                              "In the playlist now these are ${count} of ${total}.",
                              {count: sharerCount, total: itemCount}
                          )
                      ]
                    : [])
            )
        // these are read in the page itself, so also by who is offered no file
        if (target.isBooks ? !saves : !(saves && places) && target.kind === "library" && !target.isMusic)
            lines.push(
                L("PDF and EPUB files are given as they are, with what is written in them, as the names of who made them.")
            )
        // who is not to see the place has a video by a copy without it, which this server may not be able to make
        if (target.isBooks) return lines
        const isHidden = target.kind === "item" ? target.isVideo && !places : !places || isAlbum
        if (isHidden && !takesPlaceOut())
            lines.push(
                target.kind === "library"
                    ? of(
                          "By this share videos and music do not play for them, as this server has no media helper that can take the place out of the file.",
                          "By this share songs do not play for them, as this server has no media helper that can take what else a file may say out of it."
                      )
                    : target.kind === "item"
                      ? L(
                            "By this share it does not play for them, as this server has no media helper that can take the place out of the file."
                        )
                      : places
                        ? of(
                              "A video from a library that you may not add to does not play for them by this share, as this server has no media helper that can take the place out of the file.",
                              "A song from a library that you may not add to does not play for them by this share, as this server has no media helper that can take what else a file may say out of it."
                          )
                        : of(
                              "By this share videos do not play for them, as this server has no media helper that can take the place out of the file.",
                              "By this share songs do not play for them, as this server has no media helper that can take what else a file may say out of it."
                          )
            )
        return lines
    }
    function endLines() {
        const withName = isAll ? householdName : person.name
        const {driveList, fileShareList} = audience || {}
        const inFiles = stillOpen({userId: isAll ? null : whom, withName}, {shareList: [], driveList, fileShareList})
        return [
            text(thruDate)
                ? say("It ends by itself after ${day}.", {day: inUtc(text(thruDate).slice(0, 10) + "T00:00:00Z", "MMM d, yyyy")})
                : L(
                      person?.isByTrust
                          ? "It goes on until you end it, or your household trusts theirs no more."
                          : "It goes on until you end it."
                  ),
            of(
                "When it ends, they see it by this share no more, from their next click on.",
                "When it ends, they hear it by this share no more, from their next click on."
            ),
            ...moreLines(
                others.map(other => ({...other, isOpen: true})),
                "isOpen",
                "They have it still by ${what}.",
                target.isMusic
                    ? "${names} can hear it still, by a share of their own."
                    : "${names} can see it still, by a share of their own."
            ),
            ...inFiles.map(line => say("${what}.", {what: line})),
            L("A file that somebody saved stays with them, and what a browser has shown may stay in it for a day.")
        ]
    }
}
function namesIn(households, home) {
    const {partyName} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
    return households.peopleOf(home).map(partyId => partyName(partyId, {stored: true}))
}
// share#Thing: as the form has it. thruDate is the last day of it
function shareThing({whom, permissionEnumId, mayDownload, showLocation, thruDate, ...asked}) {
    const kind = kindOf(asked)
    if (!kind) return
    const day = text(thruDate).slice(0, 10)
    // somebody whom a child may ask in as a guest is asked first
    const message =
        whom !== "household" && kind !== "item"
            ? trustedGuests().ask({
                  userId: text(whom),
                  thingKey: kind + ":" + text(asked[FIELDS[kind]]),
                  permissionEnumId: text(permissionEnumId) || "MshView",
                  mayDownload: yes(mayDownload),
                  showLocation: yes(showLocation),
                  thruDate: day ? endOf(day) : null
              })
            : null
    if (message) return {message}
    call(ACCESS + "share#Media", {
        [FIELDS[kind]]: text(asked[FIELDS[kind]]),
        ...(whom === "household" ? {withHousehold: true} : {userId: text(whom) || null}),
        permissionEnumId: text(permissionEnumId) || "MshView",
        mayDownload: yes(mayDownload),
        showLocation: yes(showLocation),
        thruDate: day ? endOf(day) : null
    })
    return {message: L("It is shared")}
}
// The end of a day where the person is
function endOf(day) {
    const next = new Date(day + "T00:00:00Z")
    if (!Number.isFinite(next.getTime())) return null
    next.setUTCDate(next.getUTCDate() + 1)
    return ec.l10n.parseTimestamp(next.toISOString().slice(0, 10) + " 00:00:00", "yyyy-MM-dd HH:mm:ss")
}

// ----- search -----
const ICONS = {photo: "sym_o_image", video: "sym_o_movie", album: "sym_o_photo_album", library: "sym_o_photo_library"}
const MOST_OF_A_KIND = 5
// Of music, films and books what has these words in its title or name, each kind by the service of its own pages: {rows, isMore} of each
function foundByTitle(search, count) {
    const [music, videos] = ["mantle.media.MediaMusicServices.", "mantle.media.MediaVideoServices."]
    const pageOf = (key, parameters) => routes.page(key, parameters)?.url || null
    const kind = (service, listName, rowOf, more = {}) => {
        const out = call(service, {search, count, ...more})
        return {rows: Array.from(out[listName], rowOf), isMore: out.itemCount > count}
    }
    return [
        kind(music + "find#MusicArtists", "artistList", row => ({
            title: row.artistName,
            subtitle: L("Artist"),
            icon: "sym_o_artist",
            url: pageOf("page.mediaArtist", {artist: row.artist})
        })),
        kind(videos + "find#VideoSeries", "seriesList", row => ({
            title: row.seriesName,
            subtitle: joined([L("Series##Videos"), countText(row.episodeCount, "${count} episode", "${count} episodes")]),
            icon: "sym_o_video_library",
            url: pageOf("page.mediaSeries", {mediaSeriesId: row.mediaSeriesId})
        })),
        kind(BOOK_SERVICES + "find#BookAuthors", "authorList", row => ({
            title: row.authorName,
            subtitle: L("Author"),
            icon: "sym_o_person_edit",
            url: pageOf("page.mediaAuthor", {author: row.author})
        })),
        kind(BOOK_SERVICES + "find#BookSeries", "seriesList", row => ({
            title: row.seriesName,
            subtitle: L("Series of books"),
            icon: "sym_o_auto_stories",
            url: pageOf("page.mediaBookSeries", {series: row.series})
        })),
        kind(music + "find#MusicAlbums", "albumList", row => ({
            title: row.title,
            subtitle: joined([L("Album##Music"), row.artistName]),
            icon: "sym_o_album",
            url: pageOf("page.mediaMusicAlbum", {mediaItemId: row.mediaItemId})
        })),
        kind(videos + "find#Videos", "videoList", row => filmRow(row, L("Film"), row.releaseYear), {kind: "film"}),
        kind(BOOK_SERVICES + "find#Books", "bookList", row => ({
            title: row.title,
            subtitle: joined([L("Book##Media"), row.authorName]),
            icon: "sym_o_menu_book",
            url: openUrl("item", row.mediaItemId, "books")
        })),
        kind(videos + "find#Videos", "videoList", row => filmRow(row, L("Episode"), row.seriesName), {kind: "episode"}),
        kind(music + "find#MusicTracks", "trackList", row => ({
            title: row.title,
            subtitle: joined([L("Song"), row.artistName, row.albumTitle]),
            icon: "sym_o_music_note",
            url: row.albumId ? pageOf("page.mediaMusicAlbum", {mediaItemId: row.albumId}) : pageOf("page.mediaSong", {search: row.title})
        }))
    ]
}
const filmRow = (row, kindText, more) => ({
    title: row.title,
    subtitle: joined([kindText, more]),
    icon: ICONS.video,
    url: openUrl("item", row.mediaItemId, "videos")
})
// As many as there is room for, a row of each kind in turn, so that none leaves the others out; those of a kind stand together
function dealt(kinds, most) {
    const taken = kinds.map(() => 0)
    for (let round = 0, left = most; left > 0 && kinds.some(rows => rows.length > round); round++)
        for (const [index, rows] of kinds.entries())
            if (left > 0 && rows.length > round) {
                taken[index]++
                left--
            }
    return kinds.flatMap((rows, index) => rows.slice(0, taken[index]))
}
// search#Found: rows for the palette and for Search, {title, subtitle, icon, url}, a few of each kind. Albums and libraries by their names go first
function search({text: asked, limit}) {
    const most = Math.min(50, Math.max(1, Number(limit) || 5))
    const words = text(asked)
    if (!words) return {rows: []}
    const found = call("mantle.media.MediaSearchServices.search#Media", {text: words, limit: most})
    const byTitle = foundByTitle(words, Math.min(most, MOST_OF_A_KIND))
    const kinds = [
        Array.from(found.collectionList)
            .map(row => {
                const isMusic = row.collectionTypeEnumId === PLAYLIST
                const isBooks = row.collectionTypeEnumId === SHELF
                const [mine, theirs] = isMusic
                    ? ["Your playlist", "Playlist from ${name}"]
                    : isBooks
                      ? ["Your bookshelf", "Bookshelf from ${name}"]
                      : ["Your album", "Album from ${name}"]
                return {
                    title: row.collectionName,
                    subtitle: row.isMine ? L(mine) : say(theirs, {name: row.ownerName || L("somebody")}),
                    icon: isMusic ? "sym_o_queue_music" : isBooks ? "sym_o_shelves" : ICONS.album,
                    url: openUrl("collection", row.mediaCollectionId, whatOf({isMusic, isBooks}))
                }
            }),
        Array.from(found.libraryList, row => ({
            title: row.libraryName,
            subtitle: L("Media library"),
            icon: ICONS.library,
            url: openUrl("library", row.mediaLibraryId, OF_KIND[row.mediaKindEnumId])
        })),
        ...byTitle.map(kind => kind.rows),
        Array.from(found.itemList, row => ({
            title: row.title || L("Photo"),
            subtitle: [L(row.isVideo ? "Video" : "Photo"), row.takenDay ? inUtc(row.takenDay + "T00:00:00Z", "MMM d, yyyy") : ""]
                .filter(Boolean)
                .join(" · "),
            icon: row.isVideo ? ICONS.video : ICONS.photo,
            url: openUrl("item", row.mediaItemId, isWatched(row) && "videos")
        }))
    ].map(rows => rows.filter(row => row.url))
    const isMore = found.hasMore || byTitle.some(kind => kind.isMore) || kinds.flat().length > most
    return {rows: dealt(kinds, most), moreUrl: isMore ? routes.page("page.search", {q: asked})?.url || null : null}
}

const operations = {
    strips,
    albums,
    deletedAlbums,
    change,
    sharedThing,
    sharedWithMe,
    albumPhotos,
    shareDialog,
    shareSays,
    shareThing,
    search
}
;({execute: (name, parameters) => operations[name](parameters)})
