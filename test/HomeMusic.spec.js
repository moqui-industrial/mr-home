// Music of HOME's Media (plan/design-media.md §1, §6; screen/Media/Music.xml, service/ironstone/home/Music.js): what a page asks for and does, and what the player is told, as a
// person of the household. What each may see and change is said by mr-mantle's MediaMusic.spec.js. The library is Bob's own, of which Carol has one album; Sam, a child, has none, and Dan, a guest, who has no Media, a playlist.
// Run: ./moq test mr-home --spec HomeMusic
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HMX", call, login, signedInAgo})
const {id, make, system, organization, person, joins} = kit
const HOME = id("JONES")
const {visit} = ec.resource.script("component://mr-home/test/HomeWalkLib.js").walk({...kit, login, logout, call, home: HOME})
const M = "mantle.media."
const MUSIC = "Media/Music/"
const at = {}
const titles = list => Array.from(list, row => row.title)

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            for (const name of ["BOB", "CAROL", "SAM", "DAN"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("DAN", "JONES", "Guest", "GUEST")
            const library = {mediaLibraryId: id("BOBS")}
            make(M + "MediaLibrary", {...library, libraryName: "HMX Bob's", mediaKindEnumId: "MlkMusic", ownerUserId: id("BOB")})
            const {driveId} = make("moqui.resource.ResourceDrive", {
                driveId: id("DRIVE"),
                driveName: "HMX",
                driveKindEnumId: "RdkShared",
                rootLocation: "dbresource://spec/HMX"
            })
            make(M + "MediaSource", {mediaSourceId: id("BOBS"), ...library, driveId, canWrite: "Y", statusId: "MsoActive"})
            make(M + "MediaCreator", {mediaCreatorId: id("ANN"), ...library, creatorName: "Ann Lee", sortName: "ann lee"})
            const item = (name, values) => {
                const mediaItemId = id(name)
                const own = {
                    mediaSourceId: id("BOBS"),
                    addedByUserId: id("BOB"),
                    title: "HMX " + name,
                    sortTitle: "hmx " + name.toLowerCase()
                }
                make(M + "MediaItem", {mediaItemId, ...library, ...own, ...values})
                const roleEnumId = values.parentItemId ? "McroArtist" : "McroAlbumArtist"
                make(M + "MediaItemCreator", {mediaItemId, mediaCreatorId: id("ANN"), roleEnumId, sequenceNum: 1})
            }
            const song = (name, album, trackNum) => {
                const mediaItemId = id(name)
                item(name, {itemTypeEnumId: "MitTrack", parentItemId: id(album), trackNum, durationMs: 65000})
                make(M + "MediaEdition", {mediaEditionId: mediaItemId, mediaItemId, editionTypeEnumId: "MetOriginal"})
                make(M + "MediaFile", {
                    mediaFileId: mediaItemId,
                    mediaEditionId: mediaItemId,
                    mediaSourceId: id("BOBS"),
                    driveId,
                    path: name + ".mp3",
                    pathHash: ec.resource.digestText(name),
                    fileRoleEnumId: "MfrContent",
                    statusId: "MfilPresent",
                    contentType: "audio/mpeg",
                    contentTag: "tag-" + name
                })
            }
            item("BLUE", {itemTypeEnumId: "MitMusicAlbum", releaseYear: 1999})
            item("RED", {itemTypeEnumId: "MitMusicAlbum"})
            song("RAIN", "BLUE", 1)
            song("SNOW", "BLUE", 2)
            song("SUN", "RED", 1)
        })
        kit.doing("BOB", () =>
            make(M + "MediaShare", {mediaItemId: id("BLUE"), userId: id("CAROL"), permissionEnumId: "MshView", fromDate: 0})
        )
    }
})

feature("Music has the albums, songs and artists of who asks, and says of an album of others what it says of none", {
    when() {
        const asked = who =>
            visit(who, go => ({
                albums: titles(go.json(MUSIC + "albums", {from: 0, count: 10}).albumList),
                songs: titles(go.json(MUSIC + "songs", {from: 0, count: 10}).songList),
                artists: Array.from(
                    go.json(MUSIC + "artists", {from: 0, count: 10}).artistList,
                    row => row.title + ": " + row.aboutText
                ),
                blue: go.json(MUSIC + "album", {mediaItemId: id("BLUE")}),
                red: go.json(MUSIC + "album", {mediaItemId: id("RED")}),
                none: go.json(MUSIC + "album", {mediaItemId: "HMX_NONE"})
            }))
        return {bob: asked("BOB"), carol: asked("CAROL"), sam: asked("SAM")}
    },
    then({bob, carol, sam}) {
        bob.albums == ["HMX BLUE", "HMX RED"] && bob.songs == ["HMX RAIN", "HMX SNOW", "HMX SUN"]
        bob.artists == ["Ann Lee: 2 albums · 3 songs"]
        bob.blue.album.aboutText == "1999 · 2 songs · 2 minutes" && bob.blue.album.mayChange
        bob.blue.songList.map(row => [row.trackNum, row.title, row.lengthText]) ==
            [
                [1, "HMX RAIN", "1:05"],
                [2, "HMX SNOW", "1:05"]
            ]
        carol.albums == ["HMX BLUE"] && carol.songs == ["HMX RAIN", "HMX SNOW"]
        carol.artists == ["Ann Lee: 1 album · 2 songs"]
        !carol.blue.album.mayChange && carol.blue.album.libraryName == null
        carol.red.failure == "This album is not available to you." && carol.red == carol.none
        sam.albums == [] && sam.songs == [] && sam.artists == [] && sam.blue == sam.none
    }
})

feature(
    "the player is given the songs of an album from the one that was pressed, and asks for the file of each as who plays it",
    {
        when() {
            const asked = (who, mediaItemId) => visit(who, go => go.post(MUSIC + "playSource", {id: mediaItemId, kind: "music"}))
            const queue = visit("CAROL", go => go.post(MUSIC + "queue", {albumId: id("BLUE"), startItemId: id("SNOW")}))
            return {queue, hers: asked("CAROL", id("SNOW")), others: asked("CAROL", id("SUN")), none: asked("CAROL", "HMX_NONE")}
        },
        then({queue, hers, others, none}) {
            queue.itemList.map(item => [item.id, item.kind, item.length]) ==
                [
                    [id("RAIN"), "music", 65],
                    [id("SNOW"), "music", 65]
                ]
            queue.startIndex == 1 && queue.itemCount == 2
            hers.url.startsWith("/apps/mediaFile?mediaFileId=HMX_SNOW&revision=")
            hers.line == "Ann Lee · HMX BLUE" && hers.length == 65
            !others.url && others.errorCode == 404 && others == none
        }
    }
)

feature("a person corrects what is said of songs and takes it back, and has playlists of their own", {
    when() {
        const ids = (...names) => JSON.stringify(names.map(name => id(name)))
        const bob = visit("BOB", go => {
            const change = (action, idsJson, fields = {}) =>
                go.post(MUSIC + "change", {action, idsJson, fieldsJson: JSON.stringify(fields)})
            const songOf = name => go.json(MUSIC + "song", {mediaItemId: id(name)}).song
            const out = {form: go.post(MUSIC + "correction", {idsJson: ids("RAIN", "SNOW"), isAlbum: "false"})}
            const {undoList} = change("correct", ids("RAIN"), {title: "HMX Storm", trackNum: "7"})
            out.corrected = [songOf("RAIN").title, songOf("RAIN").trackNum]
            change("takeBack", "[]", {undoList})
            out.back = [songOf("RAIN").title, songOf("RAIN").trackNum]
            const {mediaCollectionId} = change("createPlaylist", ids("BLUE", "SUN"), {title: "HMX Trip"})
            const listed = () => Array.from(go.json(MUSIC + "playlist", {mediaCollectionId}).songList)
            const [first, , last] = listed()
            const move = fields => change("move", "[]", {mediaCollectionId, ...fields})
            const toStart = () => move({itemSeqIdList: [last.itemSeqId], beforeItemSeqId: first.itemSeqId})
            const moved = toStart()
            move({undoList: moved.undoList, sortEnumId: moved.sortEnumId})
            out.unmoved = titles(listed())
            toStart()
            out.order = titles(listed())
            const entryList = [{itemSeqId: first.itemSeqId, mediaItemId: first.id}]
            const {removalId} = change("takeOut", "[]", {mediaCollectionId, entryList})
            out.without = titles(listed())
            change("putBack", "[]", {mediaCollectionId, removalId})
            out.again = titles(listed())
            out.file = go.json(MUSIC + "playlistFile", {mediaCollectionId})
            out.made = go.post(MUSIC + "importPlaylist", {
                m3uText: out.file.m3uText + "\nElsewhere/Gone.mp3\nPhone/SUN.mp3",
                fileName: "Trip.m3u8"
            })
            change("deletePlaylist", "[]", {mediaCollectionId})
            const listNow = () => go.json(MUSIC + "playlists")
            out.deleted = [titles(listNow().playlistList), titles(listNow().deletedList)]
            change("restorePlaylist", "[]", {mediaCollectionId})
            out.restored = [titles(listNow().playlistList).length, listNow().deletedList.length]
            at.playlist = mediaCollectionId
            return {...out, mediaCollectionId}
        })
        const {mediaCollectionId} = bob
        return {
            bob,
            carol: visit("CAROL", go => ({
                refused: go.post(MUSIC + "change", {action: "correct", idsJson: ids("RAIN"), fieldsJson: '{"title": "Mine"}'}),
                form: go.post(MUSIC + "correction", {idsJson: ids("RAIN"), isAlbum: "false"}),
                playlist: go.json(MUSIC + "playlist", {mediaCollectionId}),
                playlists: go.json(MUSIC + "playlists").playlistList
            }))
        }
    },
    then({bob, carol}) {
        bob.form.values.albumTitle == "HMX BLUE" && bob.form.values.artistName == "Ann Lee"
        bob.form.mixedList == ["title", "trackNum"]
        bob.corrected == ["HMX Storm", 7] && bob.back == ["HMX RAIN", 1]
        bob.unmoved == ["HMX RAIN", "HMX SNOW", "HMX SUN"]
        bob.order == ["HMX SUN", "HMX RAIN", "HMX SNOW"]
        bob.without == ["HMX SUN", "HMX SNOW"] && bob.again == bob.order
        bob.file.fileName == "HMX Trip.m3u8" && bob.file.m3uText.startsWith("#EXTM3U")
        bob.made.addedCount == 3 && bob.made.notFoundList == ["Elsewhere/Gone.mp3"]
        bob.made.perhapsList.map(row => [row.said, row.title]) == [["Phone/SUN.mp3", "HMX SUN"]]
        bob.deleted == [["HMX Trip"], ["HMX Trip"]] && bob.restored == [2, 0]
        !!carol.refused.error && carol.form.idList == []
        carol.playlist.failure == "This playlist is not available to you." && carol.playlists == []
    }
})

feature("a playlist that was shared opens for a guest who has no Media, and whoever adds to it is told who hears that", {
    when() {
        const mediaCollectionId = at.playlist
        const OPEN = "Today/MediaOpen/"
        const words = visit("BOB", go => {
            const form = {mediaCollectionId, whom: id("DAN"), permissionEnumId: "MshView"}
            const page = go.page("Media/Share/Body", {mediaCollectionId})
            const wordsOf = parameters => {
                const asked = ec.service.sync().name("ironstone.home.AlbumServices.get#ShareWords").parameters(parameters)
                return Array.from(asked.disableAuthz().call().lineList)
            }
            const said = wordsOf(form).join(" ")
            // whatever is shared of music, with whom and how: no sentence is one of photos
            const lines = [{mediaCollectionId}, {mediaLibraryId: id("BOBS")}]
                .flatMap(target => [id("DAN"), id("SAM"), "household"].map(whom => ({...target, whom})))
                .flatMap(target => [
                    {...target, permissionEnumId: "MshView"},
                    {...target, permissionEnumId: "MshView", mayDownload: "Y"},
                    {...target, permissionEnumId: "MshView", showLocation: "Y"},
                    {...target, permissionEnumId: "MshContribute", mayDownload: "Y", showLocation: "Y"}
                ])
                .flatMap(wordsOf)
            const wrong = lines.filter(line => /\b(photos?|pictures?|videos?|camera|albums?|looks?|sees?)\b/i.test(line))
            go.post("Media/Share/Body/share", form)
            const [own] = Array.from(go.json(MUSIC + "playlists", {onlyToAdd: "Y"}).playlistList).filter(
                row => row.id === mediaCollectionId
            )
            const shared = go.page("Media/Share/Body", {mediaCollectionId})
            return {page, said, lineCount: lines.length, wrong, shared, seen: own.seenText}
        })
        const dan = visit("DAN", go => ({
            things: Array.from(go.json(OPEN + "shared").thingList, row => row.kindText + " " + row.name),
            thing: go.json(OPEN + "thing", {mediaCollectionId}).thing,
            songs: titles(go.json(OPEN + "Music/playlist", {mediaCollectionId}).songList),
            url: go.post(OPEN + "Music/playSource", {id: id("SUN"), kind: "music"}).url,
            mayMake: go.json(OPEN + "Music/choices").mayMake,
            page: go.page(OPEN + "Music/PlaylistTui", {mediaCollectionId})
        }))
        return {words, dan}
    },
    then({words, dan}) {
        words.page.includes("Listen, and add songs of their own")
        words.said.includes("They hear what is in the playlist") && words.lineCount > 100 && words.wrong == []
        words.shared.includes("Can listen, and not save the files")
        words.seen.includes("DAN") && words.seen.includes("(guest)")
        dan.things == ["Playlist HMX Trip"]
        dan.thing.isMusic && !dan.thing.url && dan.thing.openPath.startsWith("Music/PlaylistDetail?")
        dan.songs == ["HMX SUN", "HMX RAIN", "HMX SNOW"]
        dan.url.startsWith("/apps/mediaFile?mediaFileId=HMX_SUN") && !dan.mayMake
        dan.page.includes("HMX SUN")
    }
})

feature("a terminal has Music, an album and a playlist as text", {
    when() {
        return visit("BOB", go => {
            const [{id: mediaCollectionId}] = Array.from(go.json(MUSIC + "playlists").playlistList)
            const favorite = {mediaItemId: id("BLUE"), itemId: id("SNOW"), isFavorite: "Y"}
            return {
                marked: go.post(MUSIC + "AlbumTui/favorite", favorite).error || "",
                songs: go.page(MUSIC + "ListTui", {tab: "songs"}),
                album: go.page(MUSIC + "AlbumTui", {mediaItemId: id("BLUE")}),
                playlist: go.page(MUSIC + "PlaylistTui", {mediaCollectionId})
            }
        })
    },
    then({marked, songs, album, playlist}) {
        marked == "" && album.includes("Favorite no longer")
        songs.includes("HMX BLUE") && songs.includes("HMX RED")
        // a song's own artist is no filter of the list that comes back once it is marked
        !songs.includes(id("ANN"))
        album.includes("HMX SNOW") && album.includes("Ann Lee") && !album.includes("HMX SUN")
        playlist.includes("HMX SUN")
    }
})
