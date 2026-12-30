// Media's Music (plan/design-media.md §1, §6; MusicServices.xml): the albums, songs, artists and playlists that a person sees as the grid and the player of the shell take
// them (mr-moqui docs/ui/Qvt-Client.md, "Media grid and viewer", "The player"), with the words of the pages. Whose they are, and what may be done with them, is said by
// Mantle's services of Media, each called as the person. The address of a file has its revision, and gives nothing to who may not have it. CC0 plus patent grant.
const {call} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {read} = ec.resource.script("component://framework/service/org/moqui/admin/AdminCalls.js")
const {L, say, countText, dateText, listText, readerNames, mayMake} = ec.resource.script(
    "component://mr-home/service/ironstone/home/Media.js"
)
const MUSIC = "mantle.media.MediaMusicServices."
const PLAYLISTS = "mantle.media.MediaPlaylistServices."
const COLLECTIONS = "mantle.media.MediaCollectionServices."
const PLAYLIST = "MctPlaylist"
const SIZES = [320, 960, 2048]

// ----- words -----
const lengthText = millis => {
    const seconds = Math.round((millis || 0) / 1000)
    const [minutes, rest] = [Math.floor(seconds / 60), String(seconds % 60).padStart(2, "0")]
    return minutes < 60 ? `${minutes}:${rest}` : `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:${rest}`
}
function longText(millis) {
    if (millis < 60000) return lengthText(millis)
    const minutes = Math.round((millis || 0) / 60000)
    if (minutes < 60) return countText(minutes, "${count} minute", "${count} minutes")
    return say("${hours} h ${minutes} min", {hours: Math.floor(minutes / 60), minutes: minutes % 60})
}
const songsText = count => countText(count, "${count} song", "${count} songs")
const joined = parts => parts.filter(Boolean).join(" · ")

// ----- as the pages have them -----
const address = ({mediaFileId, revision}, more = "") =>
    `/apps/mediaFile?mediaFileId=${encodeURIComponent(mediaFileId)}&revision=${encodeURIComponent(revision)}${more}`
const picturesOf = file => (file ? Object.fromEntries(SIZES.map(size => [size, address(file, "&size=" + size)])) : {})
function albumOf(row) {
    const artistText = row.artistName || L(row.isVarious ? "Various artists" : "Unknown artist")
    return {
        id: row.mediaItemId,
        title: row.title,
        line: artistText,
        label: joined([row.title, artistText, row.releaseYear]),
        artist: row.artist,
        artistName: row.artistName,
        artistText,
        year: row.releaseYear,
        aboutText: joined([row.releaseYear, songsText(row.trackCount), row.durationMs ? longText(row.durationMs) : null]),
        placeholder: row.placeholder,
        pictures: picturesOf(row.coverFile),
        isFavorite: row.isFavorite,
        mayChange: row.mayChange,
        note: row.isMissing ? L("Its files are not there.") : null
    }
}
const songOf = row => ({
    id: row.mediaItemId,
    title: row.title,
    artist: row.artist,
    artistName: row.artistName,
    albumId: row.albumId,
    albumTitle: row.albumTitle,
    discNum: row.discNum,
    trackNum: row.trackNum,
    lengthText: row.durationMs ? lengthText(row.durationMs) : "",
    placeholder: row.placeholder,
    pictures: picturesOf(row.coverFile),
    isFavorite: row.isFavorite,
    mayChange: row.mayChange,
    problem: row.isMissing ? L("Its file is not there.") : row.isUnreadable ? L("This sound file could not be read.") : null
})
// Who hears what is put into a playlist, for who may put something there
function heardText(readers) {
    if (!readers) return ""
    const names = readerNames(readers)
    if (!names.length) return L("Nobody else hears it")
    return say("What is in it, and what is added later, is heard by ${names}", {names: listText(names)})
}
const playlistOf = row => ({
    id: row.mediaCollectionId,
    title: row.collectionName,
    description: row.description,
    aboutText: joined([
        songsText(row.trackCount),
        row.durationMs ? longText(row.durationMs) : null,
        row.isMine ? null : row.ownerName && say("By ${name}", {name: row.ownerName})
    ]),
    coverList: Array.from(row.coverFileList, file => address(file, "&size=320")),
    count: row.trackCount,
    seenText: heardText(row.readers),
    isShared: readerNames(row.readers).length > 0,
    isMine: row.isMine,
    mayAdd: row.mayAdd,
    manages: row.manages
})

// ----- the pages -----
const filterOf = ({mediaLibraryId, artist, genre, favorites, search}) => ({
    mediaLibraryId: mediaLibraryId || null,
    artist: artist || null,
    genre: genre || null,
    isFavorite: favorites === "Y",
    search: search || null
})
function albums({orderBy, from, count, ...parameters}) {
    const {albumList, itemCount} = call(MUSIC + "find#MusicAlbums", {...filterOf(parameters), orderBy, from, count})
    return {albumList: Array.from(albumList, albumOf), itemCount}
}
function songs({orderBy, from, count, ...parameters}) {
    const {trackList, itemCount} = call(MUSIC + "find#MusicTracks", {...filterOf(parameters), orderBy, from, count})
    return {songList: Array.from(trackList, songOf), itemCount}
}
function artists({mediaLibraryId, search, from, count}) {
    const {artistList, itemCount} = call(MUSIC + "find#MusicArtists", {
        mediaLibraryId: mediaLibraryId || null,
        search: search || null,
        from,
        count
    })
    const aboutText = ({albumCount, trackCount}) =>
        joined([
            albumCount ? countText(albumCount, "${count} album", "${count} albums") : null,
            trackCount ? songsText(trackCount) : null
        ])
    return {
        itemCount,
        artistList: Array.from(artistList, row => ({id: row.artist, title: row.artistName, aboutText: aboutText(row)}))
    }
}
// artistName: of the artist whose music is shown, if any
function choices({mediaLibraryId, artist}) {
    const {libraryList, genreList} = call(MUSIC + "get#MusicChoices", {mediaLibraryId: mediaLibraryId || null})
    const {artistName} = artist ? call(MUSIC + "get#MusicArtist", {artist}) : {artistName: null}
    return {libraryList, genreList, artistName, mayMake: mayMake()}
}
// get#MusicAlbum. A refusal, for what is not there and what is not theirs alike, is failure
function album({mediaItemId}) {
    const {out} = read(MUSIC + "get#MusicAlbum", {mediaItemId: mediaItemId || "-"})
    if (!out?.album) return {failure: L("This album is not available to you.")}
    const {genreList, libraryName} = out.album
    return {
        album: {...albumOf(out.album), genreText: Array.from(genreList).join(", "), libraryName, managedLibraryId: out.album.managedLibraryId},
        songList: Array.from(out.trackList, songOf)
    }
}
// deletedList: the person's own that can be had back
const playlists = ({onlyToAdd}) => ({
    playlistList: Array.from(call(PLAYLISTS + "get#MediaPlaylists", {onlyToAdd: onlyToAdd === "Y"}).playlistList, playlistOf),
    mayMake: mayMake(),
    deletedList:
        onlyToAdd === "Y"
            ? []
            : Array.from(
                  call(COLLECTIONS + "get#DeletedCollections", {collectionTypeEnumId: PLAYLIST}).collectionList,
                  ({mediaCollectionId, collectionName, endDate}) => ({
                      id: mediaCollectionId,
                      title: collectionName,
                      untilText: say("It can be had back until ${day}", {day: dateText(endDate)})
                  })
              )
})
function playlist({mediaCollectionId}) {
    const {out} = read(PLAYLISTS + "get#MediaPlaylist", {mediaCollectionId: mediaCollectionId || "-"})
    if (!out?.playlist) return {failure: L("This playlist is not available to you.")}
    return {
        playlist: playlistOf(out.playlist),
        songList: Array.from(out.trackList, row => ({...songOf(row), itemSeqId: row.itemSeqId, mayTakeOut: row.mayTakeOut}))
    }
}
const playlistFile = ({mediaCollectionId}) => call(PLAYLISTS + "export#MediaPlaylist", {mediaCollectionId})

// ----- playing -----
// get#MusicQueue: the items for moqui.media.play, and which of them is the one that was pressed
function queue({mediaCollectionId, itemSeqId, albumId, startItemId, mixed, orderBy, idList, ...parameters}) {
    if (mediaCollectionId) {
        const {entryList, itemSeqIdList, itemCount} = call(PLAYLISTS + "get#PlaylistQueue", {mediaCollectionId})
        return {itemList: entryList, startIndex: Math.max(0, Array.from(itemSeqIdList).indexOf(itemSeqId)), itemCount}
    }
    const {entryList, itemCount} = call(MUSIC + "get#MusicQueue", {
        ...filterOf(parameters),
        mediaItemIdList: idList || null,
        albumId: albumId || null,
        startItemId: startItemId || null,
        isMixed: mixed === "Y",
        orderBy: orderBy || null
    })
    const startIndex = Math.max(
        0,
        Array.from(entryList).findIndex(entry => entry.id === startItemId)
    )
    return {itemList: entryList, startIndex, itemCount}
}
// get#MusicSource: what the player is told of a song just before it plays; failure for one that does not
function source({mediaItemId, isUnplayed}) {
    const {track, file, isCopy, reasonCode} = call(MUSIC + "get#MusicSource", {mediaItemId, isUnplayed: isUnplayed === "true"})
    if (!file) return {failure: L(reasonCode === "missing" ? "Its file is not there." : "It is not available to you any more.")}
    const {title, artistName, albumTitle, coverFile, durationMs} = track
    return {
        url: address(file, isCopy ? "&playable=true" : ""),
        title,
        line: joined([artistName, albumTitle]),
        artwork: coverFile ? address(coverFile, "&size=960") : null,
        length: durationMs == null ? null : durationMs / 1000
    }
}
function song({mediaItemId}) {
    const {trackList} = call(MUSIC + "get#MusicTrackList", {mediaItemIdList: [mediaItemId || "-"]})
    const [track] = Array.from(trackList, songOf)
    return {song: track || null}
}

// ----- corrections -----
const SONG_FIELDS = {
    title: row => row.title,
    artistName: row => String(row.artistName || "").replaceAll(", ", "; "),
    albumTitle: row => row.albumTitle,
    trackNum: row => row.trackNum,
    discNum: row => row.discNum,
    releaseYear: row => row.releaseYear,
    genre: row => Array.from(row.genreList || []).join("; ")
}
const HELD = {creators: "artistName", parentItemId: "albumTitle", tags: "genre"}
// get#MusicCorrection: of songs or albums that were chosen those that the person may correct, what is said of all of them, and the fields that they differ in
function correction({idList, isAlbum}) {
    const ids = Array.from(idList || [])
    const rows = isAlbum
        ? Array.from(call(MUSIC + "get#MusicAlbumList", {mediaItemIdList: ids}).albumList)
        : Array.from(call(MUSIC + "get#MusicTrackList", {mediaItemIdList: ids}).trackList)
    const own = rows.filter(row => row.mayChange)
    const names = isAlbum ? ["title", "artistName", "releaseYear", "genre"] : Object.keys(SONG_FIELDS)
    const values = {}
    const mixedList = []
    for (const name of names) {
        const all = new Set(own.map(row => String(SONG_FIELDS[name](row) ?? "")))
        values[name] = all.size === 1 ? Array.from(all)[0] : ""
        if (all.size > 1) mixedList.push(name)
    }
    const ownIds = own.map(row => row.mediaItemId)
    const {albumList, artistList} = isAlbum || !ownIds.length ? {} : call(MUSIC + "get#SharedAlbums", {mediaItemIdList: ownIds})
    const held = isAlbum ? [] : own.flatMap(row => Array.from(row.heldFieldList)).map(name => HELD[name] || name)
    return {
        foundCount: rows.length,
        idList: ownIds,
        keptList: Array.from(albumList || [], ({title, artistName, keptText}) => ({title, artistName, keptText})),
        albumArtistList: Array.from(artistList || []),
        values,
        mixedList,
        heldList: Array.from(new Set(held)).filter(name => names.includes(name))
    }
}

// ----- what is done -----
// change#Music: how many were changed, with what the page sends to take it back. What is another now than that change left it stays then (leftCount)
function change({action, idList, fields}) {
    const given = fields || {}
    const mediaItemIdList = Array.from(idList || [])
    const {mediaCollectionId} = given
    const list = name => (given[name] ? Array.from(given[name]) : null)
    const done = (service, parameters = {}) => call(COLLECTIONS + service, {mediaCollectionId, ...parameters}) || {}
    const added = ({addedCount, unsharedCount, undoList}) => ({doneCount: addedCount, unsharedCount, undoList})
    const put = id => call(PLAYLISTS + "add#PlaylistItems", {mediaCollectionId: id, mediaItemIdList})
    const acts = {
        favorite: () => marked({mediaItemIdList, isUndo: given.isUndo === true}, true),
        unfavorite: () => marked({mediaItemIdList, isUndo: given.isUndo === true}, false),
        correct: () => {
            const names = [...Object.keys(SONG_FIELDS), "albumArtistName", "fileFieldList"]
            const values = Object.fromEntries(names.filter(name => given[name] !== undefined).map(name => [name, given[name]]))
            const {changedCount, undoList} = call(MUSIC + "update#MusicItems", {mediaItemIdList, ...values})
            return {doneCount: changedCount, undoList}
        },
        takeBack: () => {
            const {changedCount, leftCount} = call(MUSIC + "update#MusicItems", {backList: list("undoList")})
            return {doneCount: changedCount, leftCount}
        },
        createPlaylist: () => {
            const made = call(COLLECTIONS + "create#MediaCollection", {
                collectionTypeEnumId: PLAYLIST,
                collectionName: given.title
            })
            const out = mediaItemIdList.length ? added(put(made.mediaCollectionId)) : {doneCount: 0}
            return {...out, mediaCollectionId: made.mediaCollectionId}
        },
        updatePlaylist: () => {
            const names = {title: "collectionName", description: "description"}
            const said = Object.keys(names).filter(name => given[name] !== undefined)
            done("update#MediaCollection", Object.fromEntries(said.map(name => [names[name], given[name]])))
            return {doneCount: 1}
        },
        deletePlaylist: () => {
            done("delete#MediaCollection")
            return {doneCount: 1}
        },
        restorePlaylist: () => {
            done("restore#MediaCollection")
            return {doneCount: 1}
        },
        addToPlaylist: () => added(put(mediaCollectionId)),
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
function marked(ids, isFavorite) {
    const {changedIdList, leftCount} = call("mantle.media.MediaItemServices.set#MediaItemUser", {...ids, isFavorite})
    return {changedIdList, leftCount, doneCount: changedIdList.length}
}
// import#MusicPlaylist. perhapsList: what a line of the file may be, for the person to say
function importPlaylist({m3uText, fileName, mediaCollectionId}) {
    const out = call(PLAYLISTS + "import#MediaPlaylist", {m3uText, fileName, mediaCollectionId: mediaCollectionId || null})
    return {
        ...out,
        title: out.collectionName,
        perhapsList: Array.from(out.perhapsList, ({said, mediaItemId, title, artistName, albumTitle}) => ({
            said,
            id: mediaItemId,
            title,
            line: joined([artistName, albumTitle])
        }))
    }
}

const operations = {
    albums,
    songs,
    artists,
    choices,
    album,
    playlists,
    playlist,
    playlistFile,
    queue,
    source,
    song,
    correction,
    change,
    importPlaylist
}
;({lengthText, longText, address, picturesOf, marked, execute: (name, parameters) => operations[name](parameters)})
