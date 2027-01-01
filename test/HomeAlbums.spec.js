// Albums, sharing and what was shared, in HOME's Media (plan/design-media.md §2, §6, §8, §9; service/ironstone/home/Albums.js): what the pages ask for and do as a person of the household, and
// as a guest, who has no Media. Who may see and do what is said by mr-mantle's MediaCollections, MediaAccess and MediaFinding. The library is Bob's own; Dan is a guest.
// Run: ./moq test mr-home --spec HomeAlbums
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HAX", call, login, signedInAgo})
const {id, make, system, organization, person, joins} = kit
const HOME = id("JONES")
const {walk, has} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: HOME})
const M = "mantle.media."
const ALBUM = "Media/Collections/"
const OPEN = "Today/MediaOpen/"
const kept = {}
const change = (go, action, fields = {}, albumId = kept.album) =>
    go.post(ALBUM + "changeAlbum", {action, albumId, fieldsJson: JSON.stringify(fields)})
const inside = (go, base = ALBUM) =>
    Array.from(go.json(base + "photos", {mediaCollectionId: kept.album, from: 0, count: 10}).photoList || [])
const Access = () => ec.resource.script("component://mr-mantle/service/mantle/Access.js")
// as somebody does whose clock is that of another zone
const inZone = (zone, body) => {
    const {timeZone} = ec.user
    ec.user.setTimeZone(zone)
    try {
        return body()
    } finally {
        ec.user.setTimeZone(timeZone)
    }
}
// what the palette of the shell shows for the words, in the household in use
const found = (who, text, limit = 5) => {
    login(id(who), kit.PASSWORD)
    try {
        const search = () =>
            ec.service.sync().name("ironstone.home.AlbumServices.search#Found").parameters({text, limit}).disableAuthz().call()
        return Array.from(Access().inHousehold(HOME, search).rows, row => row.title + " " + row.url.split("?")[0])
    } finally {
        logout()
    }
}

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            make("mantle.party.PartySetting", {
                ...{partyId: HOME, partySettingTypeId: "OrganizationTimeZone", settingValue: "America/Chicago"}
            })
            for (const name of ["BOB", "CAROL", "DAN"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("DAN", "JONES", "Guest", "GUEST")
            const library = {mediaLibraryId: id("BOBS")}
            make(M + "MediaLibrary", {...library, libraryName: "HAX Bob's", mediaKindEnumId: "MlkPhotos", ownerUserId: id("BOB")})
            for (const [name, takenDay] of [
                ["HARBOR", "2026-07-04"],
                ["LANTERN", "2026-07-01"]
            ]) {
                const mediaItemId = id(name)
                const its = {itemTypeEnumId: "MitPhoto", addedByUserId: id("BOB"), title: "HAX " + name, takenDay}
                make(M + "MediaItem", {mediaItemId, ...library, ...its})
                make(M + "MediaItemPlace", {mediaItemId, latitude: 40.7, longitude: -111.9})
            }
        })
    }
})

feature("an album is made of chosen photos, ordered, and put back as it was, by who has it", {
    when() {
        return visit("BOB", go => {
            kept.album = change(go, "create", {collectionName: "HAX Summer", idList: [id("HARBOR"), id("LANTERN")]}, null).albumId
            const names = () =>
                inside(go)
                    .map(photo => photo.title)
                    .join()
            const out = {thing: go.json(ALBUM + "thing", {mediaCollectionId: kept.album}).thing, orders: [names()]}
            const [first, last] = inside(go)
            const moved = change(go, "move", {itemSeqIdList: [last.entryId], beforeItemSeqId: first.entryId})
            out.orders.push(names())
            change(go, "move", {backList: moved.undoList, sortEnumId: moved.sortEnumId})
            const {removalId} = change(go, "takeOut", {entryList: [{itemSeqId: first.entryId, mediaItemId: first.id}]})
            out.orders.push(names())
            change(go, "putBack", {removalId})
            out.orders.push(names())
            return out
        })
    },
    then({thing, orders}) {
        thing.name == "HAX Summer" && thing.countText == "2 photos and videos" && thing.manages
        thing.seenText == "Nobody else sees it"
        orders == ["HAX HARBOR,HAX LANTERN", "HAX LANTERN,HAX HARBOR", "HAX LANTERN", "HAX HARBOR,HAX LANTERN"]
    }
})

feature("the page that shares says with whom and what it does, before it is done", {
    when() {
        return visit("BOB", go => {
            const target = {mediaCollectionId: kept.album}
            const form = {...target, whom: id("DAN"), permissionEnumId: "MshView", showLocation: "", mayDownload: "Y"}
            const out = {page: go.page("Media/Share/Body", target)}
            out.words = String(
                ec.service
                    .sync()
                    .name("ironstone.home.AlbumServices.get#ShareWords")
                    .parameters(form)
                    .disableAuthz()
                    .call()
                    .lineList.join(" ")
            )
            out.error = go.post("Media/Share/Body/share", form).error
            // the household is in Chicago. Bob shares it from Tokyo, until the household's Jul 4, and reads that there and at home
            const day = "Jul 4, 2049"
            const shareWords = () =>
                ec.service
                    .sync()
                    .name("ironstone.home.AlbumServices.get#ShareWords")
                    .parameters({...form, thruDate: "2049-07-04"})
                    .disableAuthz()
                    .call()
                    .lineList.join(" ")
            out.lastDays = inZone("Asia/Tokyo", () => {
                const says = has(shareWords(), `It ends by itself after ${day}.`)
                go.post("Media/Share/Body/share", {...form, thruDate: "2049-07-04"})
                const [{thruDate}] = kit
                    .rows(M + "MediaShare", {...target, userId: id("DAN")})
                    .filter(row => row.thruDate > Date.now())
                return [says, new Date(Number(thruDate)).toISOString()]
            })
            const read = () => has(go.page("Media/Share/Body", target), `Until ${day}`)
            out.lastDays.push(...["Asia/Tokyo", "America/Chicago"].map(zone => inZone(zone, read)))
            out.after = go.json(ALBUM + "thing", target).thing.seenText
            return out
        })
    },
    then({page, words, error, lastDays, after}) {
        has(page, "HAX Summer", "Everyone in", "(guest)") == "HAX Summer,Everyone in,(guest)"
        has(
            words,
            "gives them this, and nothing beside it",
            "what is added to it later",
            "do not say where they were taken",
            "until you end it"
        ) == "gives them this, and nothing beside it,what is added to it later,do not say where they were taken,until you end it"
        error == undefined
        // the last day is the household's, as that of a guest is, whoever chooses or reads it and wherever they are
        lastDays == ["It ends by itself after Jul 4, 2049.", "2049-07-05T05:00:00.000Z", ...Array(2).fill("Until Jul 4, 2049")]
        after == "What is in it, and what is added later, is seen by DAN Jones (guest)"
    }
})

feature("a guest finds what was shared at its one address, with no place, and nothing beside it", {
    when() {
        const album = {mediaCollectionId: kept.album}
        const asGuest = visit("DAN", go => ({
            shared: Array.from(go.json(OPEN + "shared").thingList || [], row => row.name),
            photos: inside(go, OPEN).map(photo => photo.id),
            place: go.json(OPEN + "photo", {mediaItemId: id("HARBOR")}).details?.placeText,
            library: go.json(OPEN + "thing", {mediaLibraryId: id("BOBS")}),
            none: go.json(OPEN + "thing", {mediaLibraryId: "HAX_NONE"}),
            changed: change(go, "update", {collectionName: "Mine"}).error,
            media: go.json(ALBUM + "thing", album).thing,
            text: inZone("Asia/Tokyo", () => go.page(OPEN + "Tui", album))
        }))
        return {
            ...asGuest,
            hits: found("DAN", "HAX"),
            hers: found("CAROL", "HAX"),
            his: found("BOB", "Harbor"),
            blank: found("BOB", "  ")
        }
    },
    then({shared, photos, place, library, none, changed, media, text, hits, hers, his, blank}) {
        shared == ["HAX Summer"]
        photos == [id("HARBOR"), id("LANTERN")]
        place == null
        library.failure != null && library == none
        changed != undefined
        media == undefined
        const parts = ["HAX Summer", "HAX HARBOR", "Until Jul 4, 2049", "Stop seeing it"]
        has(text, ...parts) == parts.join()
        hits == ["HAX Summer", "HAX HARBOR", "HAX LANTERN"].map(title => title + " /qapps/Today/MediaOpen")
        hers == []
        his == ["HAX HARBOR /qapps/Media/Photos/View"]
        blank == []
    }
})

feature("a map has the places of the person's photos, and the photos of one of them", {
    when() {
        return visit("BOB", go => {
            const {features, extent} = go.json("Media/Photos/places")
            const [point] = features.features
            const {photoList, photoCount} = go.json("Media/Photos/placePhotos", {placeId: point.id})
            const away = go.json("Media/Photos/places", {west: 0, south: 0, east: 20, north: 20}).features.features
            return {point, extent, photoCount, first: photoList[0].id, away: away.length}
        })
    },
    then({point, extent, photoCount, first, away}) {
        point.properties.itemCount == 2 && point.geometry.coordinates == [-111.9, 40.7]
        extent[0] < -111.9 && extent[2] > -111.9
        photoCount == 2
        first == id("HARBOR")
        away == 0
    }
})

feature("who does not live with a child is told that the child's own household decides, and of no notice", {
    when() {
        const library = {mediaLibraryId: id("DANS")}
        system(() => {
            person("TESS", true)
            const householdMemberId = joins("TESS", "JONES", "Child", "CHILD")
            for (const row of kit.rows("mantle.party.HouseholdMemberApp", {householdMemberId, appKey: "Media"}))
                row.setAll({thruDate: new Date(Date.now() - 1000)}).update()
            make("mantle.party.OrganizationPermission", {
                organizationPartyId: HOME,
                userId: id("DAN"),
                userPermissionId: "MEDIA_SHARE_OUTSIDE",
                fromDate: 0
            })
            make(M + "MediaLibrary", {...library, libraryName: "HAX Dan's", mediaKindEnumId: "MlkPhotos", ownerUserId: id("DAN")})
        })
        const words = (who, target) =>
            visit(who, go => {
                // which puts the household in use
                go.json(OPEN + "shared")
                const service = ec.service.sync().name("ironstone.home.AlbumServices.get#ShareWords")
                const form = {...target, whom: id("TESS"), permissionEnumId: "MshView"}
                return service.parameters(form).disableAuthz().call().lineList.join(" ")
            })
        return {guest: words("DAN", library), resident: words("BOB", {mediaLibraryId: id("BOBS")})}
    },
    then({guest, resident}) {
        const parts = ["for their own household to decide", "TESS Jones sees it", "Media is not turned on", "notice"]
        has(guest, ...parts) == "for their own household to decide"
        has(resident, ...parts) == "TESS Jones sees it,Media is not turned on,notice"
    }
})

feature("a library that was shared is answered with its own page, which says who can see it", {
    when() {
        const form = {mediaLibraryId: id("BOBS"), householdPartyId: HOME, whom: id("CAROL"), permissionEnumId: "MshView"}
        login(id("BOB"), kit.PASSWORD)
        try {
            const test = ec.screen
                .makeTest()
                .rootScreen("component://webroot/screen/webroot.xml")
                .header("Accept", "application/json")
            const {output, errorMessages} = test.render("apps/Media/Share/Body/share", form, "post")
            return {errors: errorMessages.join(), url: JSON.parse(String(output || "{}")).screenUrl || ""}
        } finally {
            logout()
        }
    },
    then({errors, url}) {
        errors == ""
        has(url, "Media/Libraries/LibraryDetail", "mediaLibraryId=" + id("BOBS"), "Share/Body") ==
            "Media/Libraries/LibraryDetail,mediaLibraryId=" + id("BOBS")
    }
})

feature("a search has a few of each kind: artists, music albums, songs, films, series, episodes, books and authors of who asks", {
    when() {
        kit.doing("BOB", () => {
            const library = (name, kind) => {
                make(M + "MediaLibrary", {
                    mediaLibraryId: id(name),
                    libraryName: name,
                    mediaKindEnumId: "Mlk" + kind,
                    ownerUserId: id("BOB")
                })
                return (key, type, title, more = {}) =>
                    make(M + "MediaItem", {
                        mediaItemId: id(key),
                        mediaLibraryId: id(name),
                        itemTypeEnumId: "Mit" + type,
                        title,
                        sortTitle: title.toLowerCase(),
                        addedByUserId: id("BOB"),
                        ...more
                    })
            }
            const creator = (name, key, itemKeys, roleEnumId) => {
                const {mediaCreatorId} = make(M + "MediaCreator", {
                    mediaCreatorId: id(key),
                    mediaLibraryId: id(name),
                    creatorName: "Marigold " + key,
                    sortName: "marigold " + key.toLowerCase()
                })
                for (const itemKey of itemKeys)
                    make(M + "MediaItemCreator", {mediaItemId: id(itemKey), mediaCreatorId, roleEnumId, sequenceNum: 1})
            }
            const music = library("TUNES", "Music")
            music("RECORD", "MusicAlbum", "Marigold Record")
            music("SONG", "Track", "Marigold Song", {parentItemId: id("RECORD")})
            music("LONE", "Track", "Marigold Lone")
            creator("TUNES", "Band", ["RECORD", "SONG"], "McroArtist")
            const film = library("CINEMA", "Videos")
            film("FILM", "Video", "Marigold Film", {releaseYear: 1999})
            film("EPISODE", "Video", "Marigold Pilot")
            make(M + "MediaSeries", {mediaSeriesId: id("SHOW"), mediaLibraryId: id("CINEMA"), seriesName: "Marigold Show"})
            make(M + "MediaItemSeries", {
                mediaItemId: id("EPISODE"),
                mediaSeriesId: id("SHOW"),
                groupText: "1",
                sequenceText: "1",
                sequenceNum: 1
            })
            const book = library("NOVELS", "Books")
            book("BOOK", "Book", "Marigold Book")
            creator("NOVELS", "Writer", ["BOOK"], "McroAuthor")
            // Dan hears the music, and has no Media
            make(M + "MediaShare", {mediaLibraryId: id("TUNES"), userId: id("DAN"), permissionEnumId: "MshView", fromDate: 0})
        })
        return {
            bob: found("BOB", "Marigold", 50),
            few: found("BOB", "Marigold", 4),
            carol: found("CAROL", "Marigold", 50),
            dan: found("DAN", "Marigold", 50)
        }
    },
    then({bob, few, carol, dan}) {
        bob ==
            [
                "Marigold Band /qapps/Media/Music/List",
                "Marigold Show /qapps/Media/Videos/List",
                "Marigold Writer /qapps/Media/Books/List",
                "Marigold Record /qapps/Media/Music/AlbumDetail",
                "Marigold Film /qapps/Media/Videos/VideoDetail",
                "Marigold Book /qapps/Media/Books/BookDetail",
                "Marigold Pilot /qapps/Media/Videos/VideoDetail",
                "Marigold Lone /qapps/Media/Music/List",
                "Marigold Song /qapps/Media/Music/AlbumDetail"
            ]
        few.length == 4
        carol == []
        dan ==
            [
                "Marigold Band /qapps/Today/MediaOpen/Music/List",
                "Marigold Record /qapps/Today/MediaOpen/Music/AlbumDetail",
                "Marigold Lone /qapps/Today/MediaOpen/Music/List",
                "Marigold Song /qapps/Today/MediaOpen/Music/AlbumDetail"
            ]
    }
})
