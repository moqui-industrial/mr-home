// A child has Media as the others of the home do, but for sharing outside (plan/design-media.md §2, §8, §11). Sam Jones keeps photos of their own, makes an album of them and a playlist of
// a song of the household, reads a book that Bob shared, and shares a photo with the household; no adult is asked or told what Sam has. With a guest Sam cannot share, and reads why.
// Run: ./moq accept mr-home --spec MediaChildWalk
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "MCW", call, login, signedInAgo})
const {id, rows, system, organization, person, joins, doing} = kit
const {walk, has} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const JONES = id("JONES")
const {visit, named} = walk({...kit, login, logout, call, home: JONES})
const M = "mantle.media."
const [OWN, FRAMEWORK] = ["component://mr-home/test/fixtures/media/", "component://framework/test/fixtures/media/"]
const its = {}
const asked = (name, service, parameters) =>
    doing(
        name,
        () => {
            ec.resource.script("component://mr-mantle/service/mantle/Access.js").enterHousehold(JONES)
            return ec.service.sync().name(service).parameters(parameters).call()
        },
        0,
        "Media"
    )
const done = (...values) => {
    const out = asked(...values)
    if (out.error) throw new Error(values[1] + ": " + out.error)
    return out
}
// A library with files that another program put in its folder: its id, and the items by their kind
function library(name, values, files) {
    const {mediaLibraryId, mediaSourceId} = done(name, M + "MediaLibraryServices.create#MediaLibrary", {
        storage: "folder",
        ...values
    })
    system(() => {
        const {locationOf} = ec.resource.script("component://mr-mantle/service/mantle/media/MediaLibraries.js")
        const changes = ec.resource.makeChangeSet(locationOf(rows(M + "MediaSource", {mediaSourceId})[0]))
        for (const [path, from] of Object.entries(files))
            changes.write(path, ec.resource.getLocationReference(from).openStream().readAllBytes(), {isNew: true})
        const {failures} = changes.commit("files")
        if (failures.length) throw new Error(JSON.stringify(failures))
    })
    done(name, M + "MediaLibraryServices.scan#MediaSource", {mediaSourceId})
    const items = Object.fromEntries(rows(M + "MediaItem", {mediaLibraryId}).map(row => [row.itemTypeEnumId, row.mediaItemId]))
    return {mediaLibraryId, items}
}
const album = (go, action, fields, albumId) =>
    go.post("Media/Collections/changeAlbum", {action, albumId, fieldsJson: JSON.stringify(fields)})
const share = (go, target, whom) => go.post("Media/Share/Body/share", {...target, whom, permissionEnumId: "MshView"}).error || ""

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            for (const name of ["BOB", "SAM", "GUS"]) person(name, true)
            named({BOB: "Bob Jones", SAM: "Sam Jones", GUS: "Gus Miller"})
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("GUS", "JONES", "Guest", "GUEST")
        })
        its.home = library(
            "BOB",
            {libraryName: "Shelf", organizationPartyId: JONES},
            {"Rivers.epub": OWN + "Rivers.epub", "Songs/tone.mp3": FRAMEWORK + "tone.mp3"}
        )
        its.sams = library("SAM", {libraryName: "Sam's Quillwort", mediaKindEnumId: "MlkPhotos"}, {"lake.jpg": OWN + "lake.jpg"})
        done("BOB", M + "MediaAccessServices.share#Media", {
            mediaLibraryId: its.home.mediaLibraryId,
            withHousehold: true,
            permissionEnumId: "MshView"
        })
    }
})

feature("Sam makes an album and a playlist, and has the book that Bob shared", {
    when() {
        const [photo, song] = [its.sams.items.MitPhoto, its.home.items.MitTrack]
        const out = visit("SAM", go => {
            its.album = album(go, "create", {collectionName: "Sam's Quillwort days", idList: [photo]}).albumId
            return {albums: go.page("Media/Collections/List"), library: go.page("Media/Libraries/List")}
        })
        const made = done("SAM", M + "MediaCollectionServices.create#MediaCollection", {
            collectionTypeEnumId: "MctPlaylist",
            collectionName: "Sam's Quillwort songs",
            mediaItemIdList: [song]
        })
        const list = done("SAM", M + "MediaCollectionServices.get#MediaCollection", {
            mediaCollectionId: made.mediaCollectionId
        }).collection
        const [edition] = rows(M + "MediaEdition", {mediaItemId: its.home.items.MitBook})
        const [{mediaFileId, contentTag, quickTag}] = rows(M + "MediaFile", {mediaEditionId: edition.mediaEditionId})
        const {revisionOf} = ec.resource.script("component://mr-mantle/service/mantle/media/MediaBytes.js")
        // Sam may look and not save, so the reader has the book by its parts, and the file itself is not sent
        const of = {mediaFileId, revision: revisionOf({contentTag, quickTag})}
        const {bookPackage} = done("SAM", M + "MediaBookServices.read#BookPackage", of)
        return {...out, list, bookPackage, file: done("SAM", M + "MediaItemServices.open#MediaFile", of)}
    },
    then({albums, library: libraries, list, bookPackage, file}) {
        has(albums, "Sam's Quillwort days", "Nobody else sees it") == "Sam's Quillwort days,Nobody else sees it"
        has(libraries, "Sam's Quillwort", "Shelf") == "Sam's Quillwort,Shelf"
        list.itemCount == 1 && list.isMine
        !!bookPackage?.structureTag
        file.reasonCode == "notFound" && !file.location
    }
})

feature("no adult is asked, or shown what Sam has", {
    when() {
        return visit("BOB", go => ({
            pages: ["Media/Home", "Media/Collections/List", "Media/Libraries/List", "Household/People/List"]
                .map(path => go.page(path))
                .join(" "),
            search: JSON.stringify(go.json("/shellSearch", {text: "Quillwort", limit: 20}).groups || []),
            thing: go.json("Media/Collections/thing", {mediaCollectionId: its.album}).failure
        }))
    },
    then({pages, search, thing}) {
        !/Quillwort/.test(pages + search)
        thing != null
    }
})

feature("Sam shares a photo with the household by the page for it, and with a guest cannot, and reads why", {
    when() {
        const target = {mediaItemId: its.sams.items.MitPhoto}
        const sam = visit("SAM", go => ({
            page: go.page("Media/Share/Body", target),
            error: share(go, target, "household"),
            guest: share(go, target, id("GUS")),
            album: share(go, {mediaCollectionId: its.album}, id("GUS"))
        }))
        const photos = name => visit(name, go => Array.from(go.json("Today/MediaOpen/shared").thingList || [], row => row.id))
        return {sam, bob: photos("BOB"), gus: photos("GUS")}
    },
    then({sam, bob, gus}) {
        has(sam.page, "Everyone in", "Bob Jones", "Gus Miller", "ask an organizer of the household") ==
            "Everyone in,Bob Jones,ask an organizer of the household"
        sam.error == ""
        sam.guest.includes("An organizer of the household says who may share with a guest") == true
        sam.album.includes("An organizer of the household says who may share with a guest") == true
        bob == [its.sams.items.MitPhoto]
        gus == []
    }
})
