// A library on each kind of storage that a home has (plan/design-media.md §3, plan/impl-media.md MP8 MediaBackendsWalk): Bob Jones, who organizes the household
// and looks after the server, makes one by the steps of the pages in his own files, in HOME, in HOME with full history (git in the database), on the server's
// disk with full history (git in a folder) and in a folder of a disk that the operator's page offers. A photo, a track, a book, an audiobook and a film are put in
// each and show after a look for changes, Bob and Carol open each by its address, whole and a part of it, the film of a git drive from its LFS content, and
// Carol, who lives there, has those of the household and not his own. One that goes is asked about.
// Run and real: the pages, the scans, the bytes, the stores of git and the disk, which is a folder below runtime/tmp. The files are small ones made for tests, and
// are put there as another program would.
// Run: ./moq accept mr-home --spec MediaBackendsWalk
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "MBW", call, login, signedInAgo})
const {id, make, rows, system, organization, person, joins} = kit
const {walk, has, hidden} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const LIBS = "Media/Libraries/"
// what is put in each library, of the fixtures here and of the framework
const [OWN, FRAMEWORK] = ["component://mr-home/test/fixtures/media/", "component://framework/test/fixtures/media/"]
// not the song alone in a folder, as one that is empty all at once is asked about in another way
const FILES = {
    "Trip/lake.jpg": [OWN + "lake.jpg", "MitPhoto"],
    "tone.mp3": [FRAMEWORK + "tone.mp3", "MitTrack"],
    "Books/Rivers.epub": [OWN + "Rivers.epub", "MitBook"],
    "Listen/Rivers.m4b": [OWN + "Rivers.m4b", "MitBook"],
    "Films/Test clip.webm": [FRAMEWORK + "clip.webm", "MitVideo"]
}
const [SONG, FILM] = ["tone.mp3", "Films/Test clip.webm"]
const at = {}
const libraryOf = libraryName => rows("mantle.media.MediaLibrary", {libraryName})[0] || {}
const sourceOf = libraryName => rows("mantle.media.MediaSource", {mediaLibraryId: libraryOf(libraryName).mediaLibraryId})[0] || {}
// what another program does in the folder of a library
const change = (libraryName, work) =>
    system(() => {
        const {locationOf} = ec.resource.script("component://mr-mantle/service/mantle/media/MediaLibraries.js")
        const {failures} = work(ec.resource.makeChangeSet(locationOf(sourceOf(libraryName)))).commit("by another program")
        if (failures.length) throw new Error(JSON.stringify(failures))
    })
// Bob makes a library by the steps, and is told what is wrong with one
function makes(libraryName, whose, place) {
    return visit("BOB", go => {
        const post = (path, values) => go.post(LIBS + "AddLibrary/" + path, values).error || ""
        const errors = [
            post("What/what", {libraryName, mediaKindEnumId: "MlkMixed", whose}),
            post("Where/where", {place}),
            place.startsWith("offer:") ? post("Folder/folder", {chosenPath: "films"}) : "",
            whose === "household" ? post("Who/who", {seenBy: "all", showLocation: "Y"}) : ""
        ]
        const summary = go.page(LIBS + "AddLibrary/Summary")
        errors.push(post("Summary/make", {shownMark: hidden(summary, "shownMark")}))
        return {error: errors.join(""), summary}
    })
}
// Look for changes now, and what the page of the library says then
function looks(libraryName) {
    const values = {mediaLibraryId: libraryOf(libraryName).mediaLibraryId, folderId: sourceOf(libraryName).mediaSourceId}
    const error = visit("BOB", go => go.post(LIBS + "LibraryDetail/lookForChanges", values)).error || ""
    ec.factory.waitWorkerPoolEmpty(200)
    return error + visit("BOB", go => go.page(LIBS + "LibraryDetail", {mediaLibraryId: values.mediaLibraryId}))
}
const filesOf = libraryName => rows("mantle.media.MediaFile", {mediaSourceId: sourceOf(libraryName).mediaSourceId})
const fileAt = (libraryName, path) =>
    filesOf(libraryName).find(file => file.path === path || file.path.endsWith("/" + path)) || {}
// The address of a file as the browser of a person asks it: the status and the length of what is sent, and of a part of it the range
function sent(name, {mediaFileId, contentTag, quickTag}, range = null) {
    const {revisionOf} = ec.resource.script("component://mr-mantle/service/mantle/media/MediaBytes.js")
    const revision = revisionOf({contentTag, quickTag})
    login(id(name), kit.PASSWORD)
    try {
        const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml")
        if (range) test.header("Range", range)
        const out = test.render("apps/mediaFile", {mediaFileId, revision}, "get")
        if (![200, 206].includes(out.status)) return String(out.status)
        return [out.status, out.header(range ? "Content-Range" : "Content-Length")].join()
    } finally {
        ec.message.clearErrors()
        login("john.doe")
    }
}
const NAMES = {
    "MBW mine": ["mine", "mine", "In a new folder of My files"],
    "MBW plain": ["household", "home", "In HOME"],
    "MBW history": ["household", "homeHistory", "In HOME, with full history"],
    "MBW git disk": ["household", "diskHistory", "On this server's disk, with full history"]
}

spec({
    stepwise: true,
    setupSpec() {
        setConf("resource-facade/disk-root[mbwdisk]@path", ec.factory.getRuntimePath() + "/tmp/walk-media-backends")
        setConf("resource-facade/disk-root[mbwdisk]@read-only", "false")
        ec.resource.getLocationReference("runtime://tmp/walk-media-backends/films/kept.txt").putText("not a film")
        system(() => {
            organization("JONES", true)
            for (const name of ["BOB", "CAROL"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            make("moqui.security.UserGroupMember", {userGroupId: "HOME_LAB_OPERATORS", userId: id("BOB"), fromDate: 0})
        })
    },
    cleanupSpec() {
        ec.resource.makeChangeSet("runtime://tmp").delete("walk-media-backends").commit(null)
    }
})

feature("a library is made on each kind of storage by the same steps, and the summary says where its files are", {
    when() {
        const offered = visit("BOB", go =>
            go.post("HomeLab/MediaOffer/offer", {
                place: "disk:mbwdisk",
                chosenPath: "",
                label: "Video disk",
                forHouseholdId: id("JONES"),
                canWrite: "Y"
            })
        )
        const [{mediaSourceOfferId} = {}] = rows("mantle.media.MediaSourceOffer", {
            label: "Video disk",
            organizationPartyId: id("JONES")
        })
        NAMES["MBW disk"] = ["household", "offer:" + mediaSourceOfferId, "In Video disk, offered by who runs this server: films"]
        const made = Object.entries(NAMES).map(([name, [whose, place, words]]) => {
            const {error, summary} = makes(name, whose, place)
            // a long text goes on in the next line of a terminal's cell
            return error || has(summary.replace(/[\s│]+/g, " "), words) || summary
        })
        return {offered: offered.error || "", made, words: Object.values(NAMES).map(([, , words]) => words)}
    },
    then({offered, made, words}) {
        offered == ""
        made == words
    }
})

feature("what another program puts in each shows after a look for changes, and one that it takes out is asked about", {
    when() {
        const names = (at.names = Object.keys(NAMES))
        const read = names.map(name => {
            change(name, set => {
                for (const [path, [location]] of Object.entries(FILES))
                    set.write(path, ec.resource.getLocationReference(location).openStream().readAllBytes(), {isNew: true})
                return set
            })
            return has(looks(name), "5 items", "Connected", "was not found")
        })
        const kinds = names.map(name =>
            Object.keys(FILES).map(path => {
                const [edition] = rows("mantle.media.MediaEdition", {mediaEditionId: fileAt(name, path).mediaEditionId || "none"})
                return rows("mantle.media.MediaItem", {mediaItemId: edition?.mediaItemId || "none"})[0]?.itemTypeEnumId
            })
        )
        // where the bytes of the film are, by the storage
        const stored = names.map(name =>
            system(() => {
                const {driveId, path, versionName} = fileAt(name, FILM)
                const {rootLocation} = ec.entity.find("moqui.resource.ResourceDrive").condition({driveId}).one()
                return ec.resource.getContentAddress(rootLocation + "/" + path + (versionName ? "#" + versionName : "")).kind
            })
        )
        return {read, kinds, stored}
    },
    then({read, kinds, stored}) {
        read == at.names.map(() => "5 items,Connected")
        kinds == at.names.map(() => Object.values(FILES).map(([, itemTypeEnumId]) => itemTypeEnumId))
        stored == ["digest", "digest", "git-lfs", "git-lfs", "file-time"]
    }
})

feature("each file opens by its address, whole and a part of it, for who has the library, and Bob's own for nobody else", {
    when() {
        const opened = (who, range) => at.names.map(name => Object.keys(FILES).map(path => sent(who, fileAt(name, path), range)))
        const list = visit("CAROL", go => go.page(LIBS + "List"))
        const detail = visit("CAROL", go =>
            go.page(LIBS + "LibraryDetail", {mediaLibraryId: libraryOf("MBW disk").mediaLibraryId})
        )
        return {
            bob: opened("BOB"),
            carol: opened("CAROL"),
            parts: opened("CAROL", "bytes=10-19"),
            list: has(list, ...at.names),
            detail: has(detail, "What you can do", "Video disk", "Look for changes now")
        }
    },
    then({bob, carol, parts, list, detail}) {
        const sizes = Object.values(FILES).map(([location]) => ec.resource.getLocationReference(location).getSize())
        const whole = sizes.map(size => `200,${size}`)
        const none = sizes.map(() => "404")
        bob == at.names.map(() => whole)
        carol == [none, whole, whole, whole, whole]
        parts == [none, ...at.names.slice(1).map(() => sizes.map(size => `206,bytes 10-19/${size}`))]
        list == "MBW plain,MBW history,MBW git disk,MBW disk"
        detail == "What you can do"
    }
})

feature("a file that another program takes out of each is asked about", {
    when() {
        return {
            gone: at.names.map(name => {
                change(name, set => set.delete(SONG))
                return has(looks(name), "5 items", "1 file was not found")
            })
        }
    },
    then({gone}) {
        gone == at.names.map(() => "5 items,1 file was not found")
    }
})
