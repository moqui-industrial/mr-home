// What a guest has of Media is what was shared with them, and nothing beside it (plan/design-media.md §8, §11). Bob Jones makes a library of Jones Household whose drive keeps its history in git,
// with a photo of a lake whose file says where it was taken, one of a harbor and one that stays out of the album. He shares the album with Gus, a guest, who may save the files and is not shown
// places. Gus opens it from the notice's address, and finds no neighbor of the photos, no library, folder or drive: not on a page, in a search, on a map, in Files, over WebDAV, nor by ids that
// Gus could have guessed. Then the share ends, and each address of before answers as if nothing had been there.
// Run and real: the pages, the scan, the stores, the bytes and WebDAV. SFTP and git are asked by what their servers ask of a person (get#DriveAccess, get#GitRepositoryAccess), as no socket is
// open in a server spec. Gus lives in no other household, so has no drive of their own.
// Run: ./moq accept mr-home --spec MediaSharingWalk
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "MSW", call, login, signedInAgo})
const {id, make, rows, system, organization, person, joins, doing} = kit
const {walk, has} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const JONES = id("JONES")
const {visit, phone, named, furnish} = walk({...kit, login, logout, call, home: JONES})
const M = "mantle.media."
const LAKE = "component://mr-home/test/fixtures/media/lake.jpg"
const OPEN = "Today/MediaOpen/"
const its = {}
// a service as the person at a page of the household: its answer, or {error}
const asked = (name, service, parameters) =>
    doing(
        name,
        () => {
            ec.resource.script("component://mr-mantle/service/mantle/Access.js").enterHousehold(JONES)
            return ec.service.sync().name(service).parameters(parameters).call()
        },
        0,
        "Today"
    )
const done = (...values) => {
    const out = asked(...values)
    if (out.error) throw new Error(values[1] + ": " + out.error)
    return out
}
const {revisionOf} = ec.resource.script("component://mr-mantle/service/mantle/media/MediaBytes.js")
// What the address of a file answers a browser that asks it: the status
const sent = (name, title, {range, ...more} = {}) =>
    visit(name, () => {
        const {mediaFileId, contentTag, quickTag} = its.files[title]
        const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml")
        if (range) test.header("Range", range)
        const {status} = test.render(
            "apps/mediaFile",
            {mediaFileId, revision: revisionOf({contentTag, quickTag}), ...more},
            "get"
        )
        ec.message.clearErrors()
        return status
    })
// Whether the file that is sent to a person for keeping has a word in it
function savedHas(name, title, word) {
    const {mediaFileId, contentTag, quickTag} = its.files[title]
    const {location} = done(name, M + "MediaItemServices.open#MediaFile", {
        mediaFileId,
        revision: revisionOf({contentTag, quickTag}),
        download: true
    })
    const bytes = system(() => ec.resource.getLocationReference(location).openStream().readAllBytes())
    if (!bytes.length) throw new Error("nothing at " + location)
    return String.fromCharCode(...bytes).includes(word)
}
const statuses = (name, title) => [{}, {size: "320"}, {range: "bytes=0-9"}].map(more => sent(name, title, more))

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            for (const name of ["BOB", "CAROL", "GUS"]) person(name, true)
            named({BOB: "Bob Jones", CAROL: "Carol Jones", GUS: "Gus Miller"})
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("GUS", "JONES", "Guest", "GUEST")
        })
        furnish("BOB", JONES)
        its.phone = phone("GUS", "HomeCommons/Settings/Sync")
        const values = {
            libraryName: "Family Quillwort",
            mediaKindEnumId: "MlkPhotos",
            storage: "gitDb",
            organizationPartyId: JONES,
            showLocation: true
        }
        Object.assign(its, done("BOB", M + "MediaLibraryServices.create#MediaLibrary", values))
        system(() => {
            const [source] = rows(M + "MediaSource", {mediaSourceId: its.mediaSourceId})
            its.driveId = source.driveId
            const {locationOf} = ec.resource.script("component://mr-mantle/service/mantle/media/MediaLibraries.js")
            const changes = ec.resource.makeChangeSet(locationOf(source))
            const lake = ec.resource.getLocationReference(LAKE).openStream().readAllBytes()
            // each a file of its own: what comes after the end of a picture is none of it
            for (const [index, name] of ["Lake", "Harbor", "Attic"].entries()) {
                const bytes = new Uint8Array(lake.length + index)
                bytes.set(lake)
                changes.write(name + ".jpg", bytes, {isNew: true})
            }
            const {failures} = changes.commit("photos")
            if (failures.length) throw new Error(JSON.stringify(failures))
        })
        done("BOB", M + "MediaLibraryServices.scan#MediaSource", {mediaSourceId: its.mediaSourceId})
        system(() => call(M + "MediaWorkServices.drain#MediaWork", {mostSeconds: 20}))
        its.files = {}
        for (const {mediaItemId, title} of rows(M + "MediaItem", {mediaLibraryId: its.mediaLibraryId})) {
            const [{mediaEditionId}] = rows(M + "MediaEdition", {mediaItemId})
            const [{mediaFileId, contentTag, quickTag}] = rows(M + "MediaFile", {mediaEditionId})
            its.files[title] = {mediaItemId, mediaFileId, contentTag, quickTag}
        }
    }
})

feature("Bob makes an album of two photos and shares it with Gus, reading first what that does", {
    when() {
        const idOf = title => its.files[title].mediaItemId
        return visit("BOB", go => {
            const fields = {collectionName: "Summer", idList: [idOf("Lake"), idOf("Harbor")]}
            const {albumId} = go.post("Media/Collections/changeAlbum", {action: "create", fieldsJson: JSON.stringify(fields)})
            its.album = {mediaCollectionId: albumId}
            const form = {...its.album, whom: id("GUS"), permissionEnumId: "MshView", mayDownload: "Y"}
            const page = go.page("Media/Share/Body", its.album)
            const error = go.post("Media/Share/Body/share", form).error || ""
            const place = go.json("Media/Photos/photo", {mediaItemId: idOf("Lake")}).details.placeText
            return {
                titles: Object.keys(its.files).sort().join(),
                page,
                error,
                place,
                seen: go.json("Media/Collections/thing", its.album).thing.seenText
            }
        })
    },
    then({titles, page, error, place, seen}) {
        titles == "Attic,Harbor,Lake"
        has(page, "Gus Miller (guest)", "Carol Jones") == "Gus Miller (guest),Carol Jones"
        error == ""
        place == "39.5000° N, 105.2500° W"
        seen == "What is in it, and what is added later, is seen by Gus Miller (guest)"
    }
})

feature("Gus opens the album from the notice, looks at its photos and saves one, whose file no longer says where it was", {
    when() {
        const [note] = rows("moqui.security.user.NotificationMessageUser", {userId: id("GUS")})
            .map(row => rows("moqui.security.user.NotificationMessage", {notificationMessageId: row.notificationMessageId})[0])
            .filter(row => row.topic === "MediaShared")
        const seen = visit("GUS", go => ({
            shared: Array.from(go.json(OPEN + "shared").thingList, row => row.name).join(),
            photos: Array.from(go.json(OPEN + "photos", {...its.album, from: 0, count: 9}).photoList, row => row.title).join(),
            lake: JSON.stringify(go.json(OPEN + "photo", {mediaItemId: its.files.Lake.mediaItemId})),
            text: go.page(OPEN + "Tui", its.album)
        }))
        const saved = ["BOB", "GUS"].map(name => [sent(name, "Lake", {download: "true"}), savedHas(name, "Lake", "Exif")])
        return {note, seen, statuses: statuses("GUS", "Lake"), saved}
    },
    then({note, seen, statuses: answered, saved}) {
        JSON.parse(note.messageJson).mediaCollectionId == its.album.mediaCollectionId
        // it may be read on a lock screen by others
        !/Summer|Lake/.test(note.title + note.messageJson)
        seen.shared == "Summer"
        seen.photos == "Lake,Harbor"
        !/39\.5|105\.25|Quillwort|"path":"[^"]/.test(seen.lake)
        has(seen.text, "Summer", "Lake", "Harbor", "Attic") == "Summer,Lake,Harbor"
        answered == [200, 200, 206]
        saved ==
            [
                [200, true],
                [200, false]
            ]
    }
})

feature(
    "nothing beside the album is there for Gus: a neighbor, the library, a place, the drive, the folder, the repository, or a guessed id",
    {
        when() {
            const {mediaItemId} = its.files.Attic
            const get = (path, values) => visit("GUS", go => go.json(path, values))
            const none = values => ({thing: get(OPEN + "thing", values), photo: get(OPEN + "photo", values).failure})
            const map = (service, parameters) => asked("GUS", M + "MediaMapServices." + service, parameters)
            const [{rootLocation}] = rows("moqui.resource.ResourceDrive", {driveId: its.driveId})
            const repository = rows("moqui.resource.GitRepository", {}).find(row => rootLocation.includes(row.repositoryId))
            const guess = String(Number(its.album.mediaCollectionId) + 1)
            return {
                neighbor: [statuses("GUS", "Attic"), none({mediaItemId}), none({mediaItemId: "MSW_NONE"})],
                library: get(OPEN + "thing", {mediaLibraryId: its.mediaLibraryId}),
                guessed: get(OPEN + "thing", {mediaCollectionId: guess}),
                months: Array.from(
                    get(OPEN + "photos", {mediaLibraryId: its.mediaLibraryId, groupId: "2026-07", from: 0, count: 9}).photoList ||
                        [],
                    row => row.title
                ).join(),
                media: visit("GUS", go => go.json("Media/Photos/months").error || go.page("Media/Photos/ListTui")),
                search: visit("GUS", go => JSON.stringify(go.json("/shellSearch", {text: "Quillwort", limit: 20}).groups || [])),
                found: visit("GUS", go => JSON.stringify(go.json("/shellSearch", {text: "Attic", limit: 20}).groups || [])),
                places: [
                    Array.from(
                        map("find#PhotoPlaces", {extent: {west: -180, south: -90, east: 180, north: 90}, limit: 9}).features
                    ).length,
                    map("get#PhotoPlace", {recordKey: {mediaItemId: its.files.Lake.mediaItemId}}).reasonCode
                ],
                // WebDAV is asked as a phone asks it; SFTP and git by the answer that their servers go by
                dav: [its.phone.files(), its.phone.files("Family Quillwort"), its.phone.read("Family Quillwort/Attic.jpg")],
                drive: ["", "Attic.jpg", "Lake.jpg"].map(path =>
                    Number(asked("GUS", "org.moqui.resource.FileServices.get#DriveAccess", {driveId: its.driveId, path}).level)
                ),
                git:
                    repository &&
                    asked("GUS", "org.moqui.git.GitServices.get#GitRepositoryAccess", {repositoryId: repository.repositoryId}),
                files: visit("GUS", go => go.page("HomeCommons/Files"))
            }
        },
        then(it) {
            it.neighbor[0] == [404, 404, 404]
            it.neighbor[1] == it.neighbor[2]
            it.neighbor[1].photo == "This photo is not available to you."
            it.library.failure != null && it.library == it.guessed
            // the library is not theirs, so nothing says that the photos they have are of it
            it.months == ""
            !/Attic|Quillwort|Lake/.test(it.media)
            !/Quillwort/.test(it.search)
            !/Attic\b.*Media/.test(it.found.replace(/"(text|query)":"Attic"/g, ""))
            it.places == [0, "RECORD_UNAVAILABLE"]
            !it.dav.join().includes("Quillwort") && it.dav[1] == "404" && it.dav[2] == "404"
            it.drive == [0, 0, 0]
            !!it.git && !it.git.canView
            !/Quillwort|Attic/.test(it.files)
        }
    }
)

feature("when Bob ends it, each address of before is as one that never was", {
    when() {
        const [{mediaShareId}] = Array.from(asked("BOB", M + "MediaAccessServices.get#MediaAudience", its.album).shareList)
        const error = visit("BOB", go => go.post("Media/Share/Body/endShare", {...its.album, mediaShareId})).error || ""
        return {
            error,
            statuses: [...statuses("GUS", "Lake"), sent("GUS", "Harbor", {download: "true"})],
            pages: visit("GUS", go => ({
                shared: Array.from(go.json(OPEN + "shared").thingList).length,
                album: go.json(OPEN + "thing", its.album),
                none: go.json(OPEN + "thing", {mediaCollectionId: "MSW_NONE"}),
                photo: go.json(OPEN + "photo", {mediaItemId: its.files.Lake.mediaItemId}).failure
            })),
            bob: statuses("BOB", "Lake")
        }
    },
    then({error, statuses: answered, pages, bob}) {
        error == ""
        answered == [404, 404, 404, 404]
        pages.shared == 0
        pages.album == pages.none && pages.album.failure != null
        pages.photo == "This photo is not available to you."
        bob == [200, 200, 206]
    }
})
