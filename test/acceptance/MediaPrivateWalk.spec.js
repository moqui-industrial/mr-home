// Somebody's own media library stays closed to everybody they have not shared it with (plan/design-media.md §8, §12). In Jones Household Bob Jones organizes, Dot
// organizes too and runs the server, and Carol and the child Sam each keep a library of their own, an album and what they read. Everything of theirs has the word
// Quillwort in its name, and nobody else finds the word: not on the pages of the household, of the server or of its administrator, in no search, no
// notice and no count, and no file at any address. Then Carol shares one photo with Bob, and then all of it with the household; ends it; and leaves.
// Media's own pages are to come here with them: until then what they ask is asked of its services, as the person, in the household.
// Run: ./moq accept mr-home --spec MediaPrivateWalk
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "MPW", call, login, signedInAgo})
const {id, change, rows, make, system, organization, person, joins, memberId, doing} = kit
const {walk, listed} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const JONES = id("JONES")
const {visit, phone, named, furnish} = walk({...kit, login, logout, call, home: JONES})
const WORD = /quillwort/i
const M = "mantle.media."
const [LIBRARIES, SHARING] = [M + "MediaLibraryServices.", M + "MediaAccessServices."]
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
const own = {}
const phones = {}

// a service of Media as the person at a page of the household, or of HOME with none: its answer, or {error}
const asked = (name, service, parameters, home = JONES) =>
    doing(
        name,
        () => {
            ec.resource.script("component://mr-mantle/service/mantle/Access.js").enterHousehold(home)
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
const RECORDS = [
    "Library",
    "Collection",
    "Item",
    "Edition",
    "File",
    "Source",
    "Share",
    "Progress",
    "Bookmark",
    "ItemUser",
    "Tag",
    "ItemTag"
]
const UNSHARED = RECORDS.filter(name => name !== "Share").join()
// How many records of somebody's library a person finds, by the names of these that they find any of
const finds = (name, whose, home = JONES) =>
    doing(
        name,
        () => {
            ec.resource.script("component://mr-mantle/service/mantle/Access.js").enterHousehold(home)
            const {library, album, photos, editions, files, source, tag} = own[whose]
            const items = {mediaItemId: photos}
            const keys = {
                Library: {mediaLibraryId: library},
                Collection: {mediaCollectionId: album},
                Item: items,
                Edition: items,
                File: {mediaFileId: files},
                Source: {mediaSourceId: source},
                Share: {mediaLibraryId: library},
                Progress: {mediaEditionId: editions},
                Bookmark: {mediaEditionId: editions},
                ItemUser: items,
                Tag: {mediaTagId: tag},
                ItemTag: items
            }
            const count = record => {
                const query = ec.entity.find(M + "Media" + record)
                for (const [field, value] of Object.entries(keys[record]))
                    query.condition(field, Array.isArray(value) ? "in" : "equals", value)
                return Number(query.useCache(false).count())
            }
            return {found: RECORDS.filter(record => count(record) > 0).join()}
        },
        0,
        "Today"
    ).found
// What the address of each photo of somebody answers a person, and what their level is in Files
const address = (name, whose) =>
    visit(name, () =>
        own[whose].files.map(mediaFileId => {
            const [{contentTag: revision}] = rows(M + "MediaFile", {mediaFileId})
            const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml")
            const {status} = test.render("apps/mediaFile", {mediaFileId, revision}, "get")
            ec.message.clearErrors()
            return status
        })
    )
const levels = (name, whose) =>
    own[whose].paths.map(path =>
        Number(asked(name, "org.moqui.resource.FileServices.get#DriveAccess", {driveId: own[whose].drive, path}).level)
    )
// The pages that a person opens which say the word, and those that could not be asked
const HOUSEHOLD = ["Household/People/List", "Household/SharedOutside", "HomeLab/Storage", "HomeLab/Status", "HomeCommons/Files"]
const says = (name, pages) =>
    visit(name, go => {
        const found = pages.filter(([path, values]) => WORD.test(go.page(path, values))).map(([path]) => path)
        if (WORD.test(JSON.stringify(go.json("/shellSearch", {text: "Quillwort", limit: 20}).groups || []))) found.push("search")
        if (WORD.test(JSON.stringify(go.json("Today/Home/day")))) found.push("today")
        return found
    })
const householdPages = () => [
    ...HOUSEHOLD.map(path => [path]),
    ...["CAROL", "SAM"].map(name => ["Household/People/MemberDetail", {householdMemberId: memberId(name, "JONES")}])
]
const notices = name =>
    rows("moqui.security.user.NotificationMessageUser", {userId: id(name)})
        .map(row => rows("moqui.security.user.NotificationMessage", {notificationMessageId: row.notificationMessageId})[0])
        .filter(row => WORD.test(row.messageJson + " " + row.title)).length

// A library of one's own with two photos in My files, an album, a tag, and what its person did with them
function keeps(name) {
    const values = {libraryName: "Quillwort of " + name, mediaKindEnumId: "MlkPhotos", storage: "folder"}
    const {mediaLibraryId: library, mediaSourceId: source} = done(name, LIBRARIES + "create#MediaLibrary", values)
    const [{driveId: drive, path}] = rows(M + "MediaSource", {mediaSourceId: source})
    const [{rootLocation}] = rows("moqui.resource.ResourceDrive", {driveId: drive})
    const paths = ["one", "two"].map(which => path + "/Quillwort " + which + ".png")
    system(() => {
        for (const file of paths)
            ec.resource.getLocationReference(rootLocation + "/" + file).putBytes(StringUtilities.base64Decode(PNG))
    })
    done(name, LIBRARIES + "scan#MediaSource", {mediaSourceId: source})
    const photos = rows(M + "MediaItem", {mediaLibraryId: library}).map(row => row.mediaItemId)
    const editions = photos.flatMap(mediaItemId => rows(M + "MediaEdition", {mediaItemId}).map(row => row.mediaEditionId))
    const files = editions.flatMap(mediaEditionId => rows(M + "MediaFile", {mediaEditionId}).map(row => row.mediaFileId))
    system(() => {
        const userId = id(name)
        const [mediaItemId, mediaEditionId] = [photos[0], editions[0]]
        const collection = {collectionTypeEnumId: "MctAlbum", collectionName: "Quillwort album", ownerUserId: userId}
        const album = make(M + "MediaCollection", {...collection, organizationPartyId: JONES}).mediaCollectionId
        const tag = make(M + "MediaTag", {mediaLibraryId: library, tagTypeEnumId: "MttKeyword", tagName: "Quillwort tag"}).mediaTagId
        make(M + "MediaItemTag", {mediaItemId, mediaTagId: tag})
        make(M + "MediaProgress", {userId, mediaEditionId})
        make(M + "MediaBookmark", {userId, mediaEditionId, noteText: "Quillwort note"})
        make(M + "MediaItemUser", {userId, mediaItemId, isFavorite: "Y"})
        own[name] = {library, source, drive, paths, photos, editions, files, album, tag}
    })
}

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            change("mantle.party.Organization", {partyId: JONES, organizationName: "Jones Household"})
            for (const name of ["BOB", "CAROL", "SAM", "DOT"]) person(name, true)
            named({BOB: "Bob Jones", CAROL: "Carol Jones", SAM: "Sam Jones", DOT: "Dot Jones"})
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("DOT", "JONES", "Member", "ORGANIZER")
            make("moqui.security.UserGroupMember", {userId: id("DOT"), userGroupId: "ADMIN", fromDate: 0})
        })
        furnish("BOB", JONES)
        for (const name of ["BOB", "CAROL"]) phones[name] = phone(name, "HomeLab/Sync")
        for (const name of ["CAROL", "SAM"]) keeps(name)
    }
})

feature("Carol and Sam have all of what is theirs", {
    when() {
        const people = ["CAROL", "SAM"]
        return {
            found: people.map(name => finds(name, name)),
            sent: people.map(name => address(name, name).join()),
            levels: people.map(name => levels(name, name).join())
        }
    },
    then({found, sent, levels: held}) {
        found == [UNSHARED, UNSHARED]
        sent == ["200,200", "200,200"]
        held == ["3,3", "3,3"]
    }
})

feature("neither organizer, nor who runs the server, finds a record, a file or a word of it on any page", {
    when() {
        const server = ["HomeLab/Server", "HomeLab/Backups", "system/Resource", "system/Monitor"].map(path => [path])
        // no entity of Media is there, nor does a drive or a notice say anything. The names of files that are kept in the database are, in DbResource, those of Files
        // as well (docs/security/Attack-Surface-Apps-HOME.md), so that one is not among these
        const entities = [
            ...RECORDS.map(name => M + "Media" + name),
            "moqui.resource.ResourceDrive",
            "moqui.security.user.NotificationMessage"
        ]
        const browse = entities.map(name => ["tools/Data/Browse/AutoFind", {selectedEntity: name, aen: name}])
        const others = ["BOB", "DOT"].flatMap(name => ["CAROL", "SAM"].map(whose => [name, whose]))
        return {
            found: others.map(([name, whose]) => finds(name, whose)).join(""),
            sent: others.flatMap(([name, whose]) => address(name, whose)),
            levels: others.flatMap(([name, whose]) => levels(name, whose)),
            refused: others.flatMap(([name, whose]) =>
                ["share#Media", "get#MediaShares", "get#MediaAudience"].map(service =>
                    /RECORD_UNAVAILABLE/.test(
                        asked(name, SHARING + service, {mediaLibraryId: own[whose].library, withHousehold: true}).error
                    )
                )
            ),
            pages: [says("BOB", householdPages()), says("DOT", [...householdPages(), ...server, ...browse])],
            phone: phones.BOB.files(),
            notices: ["BOB", "DOT"].map(notices)
        }
    },
    then(it) {
        it.found == ""
        it.sent.every(status => status === 404) == true
        it.levels.every(level => level === 0) == true
        it.refused.every(Boolean) == true
        it.pages == [[], []]
        it.phone.includes("Quillwort") == false
        it.notices == [0, 0]
    }
})

feature("one photo that Carol shares with Bob is there for him alone, and nothing beside it or of what she did with it", {
    when() {
        const [mediaItemId] = own.CAROL.photos
        const share = {mediaItemId, userId: id("BOB"), permissionEnumId: "MshView", mayDownload: true, showLocation: true}
        own.one = done("CAROL", SHARING + "share#Media", share).mediaShareId
        return {
            bob: [address("BOB", "CAROL"), levels("BOB", "CAROL")],
            found: finds("BOB", "CAROL"),
            dot: [address("DOT", "CAROL"), levels("DOT", "CAROL")],
            sam: address("SAM", "CAROL")
        }
    },
    then(it) {
        it.bob ==
            [
                [200, 404],
                [1, 0]
            ]
        // its tag with it; not the library, the album, the file's path or anybody's place in it
        it.found == "Item,Edition,Tag,ItemTag"
        it.dot ==
            [
                [404, 404],
                [0, 0]
            ]
        it.sam == [404, 404]
    }
})

feature(
    "a library that is shared with the household is everybody's to see, and Sam's still nobody's; when that ends nobody has it",
    {
        when() {
            const target = {mediaLibraryId: own.CAROL.library}
            const all = done("CAROL", SHARING + "share#Media", {
                ...target,
                withHousehold: true,
                mayDownload: true,
                showLocation: true
            })
            const shared = ["BOB", "DOT", "SAM"].map(name => address(name, "CAROL").join())
            const place = finds("DOT", "CAROL")
            const sams = address("BOB", "SAM")
            for (const mediaShareId of [all.mediaShareId, own.one]) done("CAROL", SHARING + "end#MediaShare", {mediaShareId})
            return {
                shared,
                place,
                sams,
                ended: ["BOB", "DOT", "SAM"].map(name => address(name, "CAROL").join()),
                found: finds("BOB", "CAROL")
            }
        },
        then(it) {
            it.shared == ["200,200", "200,200", "200,200"]
            // and that it is shared with all of them
        it.place == "Library,Item,Edition,Share,Tag,ItemTag"
            it.sams == [404, 404]
            it.ended == ["404,404", "404,404", "404,404"]
            it.found == ""
        }
    }
)

feature("Carol shares it again and leaves: the household has it no more, and she has all of it as before", {
    when() {
        const target = {mediaLibraryId: own.CAROL.library}
        done("CAROL", SHARING + "share#Media", {...target, withHousehold: true, mayDownload: true, showLocation: true})
        const before = address("BOB", "CAROL")
        const page = visit("CAROL", go => ({
            text: go.page("Household/People/Leave"),
            error: go.post("Household/People/Leave/leave").error || ""
        }))
        return {
            before,
            page,
            others: ["BOB", "DOT", "SAM"].map(name => address(name, "CAROL").join() + finds(name, "CAROL")),
            carol: [address("CAROL", "CAROL"), finds("CAROL", "CAROL", null)],
            files: phones.CAROL.files("My files/Media/Quillwort of CAROL"),
            words: says(
                "BOB",
                HOUSEHOLD.map(path => [path])
            )
        }
    },
    then(it) {
        it.before == [200, 200]
        it.page.text.includes("Your own media libraries and albums go with you")
        it.page.error == ""
        it.others == ["404,404", "404,404", "404,404"]
        it.carol[0] == [200, 200]
        // the share that ended is hers to know of
        it.carol[1] == RECORDS.join()
        it.files == "Quillwort one.png,Quillwort two.png"
        it.words == []
    }
})
