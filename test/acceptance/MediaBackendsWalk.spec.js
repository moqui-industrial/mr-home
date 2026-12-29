// A library on each kind of storage that a home has (plan/design-media.md §3, plan/impl-media.md MP8 MediaBackendsWalk): Bob Jones, who organizes the household
// and looks after the server, makes one by the steps of the pages in his own files, in HOME, in HOME with full history (git in the database), on the server's
// disk with full history (git in a folder) and in a folder of a disk that the operator's page offers. A file is put in each and shows after a look for changes,
// one is taken out and is asked about, and Carol, who lives there, has those of the household and not his own.
// Run and real: the pages, the scans, the stores of git and the disk, which is a folder below runtime/tmp. The files are put there as another program would.
// Run: ./moq accept mr-home --spec MediaBackendsWalk
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "MBW", call, login, signedInAgo})
const {id, make, rows, system, organization, person, joins} = kit
const {walk, has} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const LIBS = "Media/Libraries/"
const [FILM, SONG] = ["Heat (1995).mkv", "Rain.mkv"]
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
            post("What/what", {libraryName, mediaKindEnumId: "MlkVideos", whose}),
            post("Where/where", {place}),
            place.startsWith("offer:") ? post("Folder/folder", {chosenPath: "films"}) : "",
            whose === "household" ? post("Who/who", {seenBy: "all"}) : ""
        ]
        const summary = go.page(LIBS + "AddLibrary/Summary")
        errors.push(post("Summary/make"))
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
// a service as the person has it on a page of Media: {level}, or {error}
const inHome = (name, service, parameters) =>
    kit.doing(
        name,
        () => {
            call("ironstone.home.ContextServices.get#HouseholdContext", {householdPartyId: id("JONES"), appKey: "Media"})
            return {level: call("mantle.media.MediaAccessServices." + service, parameters)?.level}
        },
        0,
        "Media"
    )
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

feature("a file that another program puts in each shows after a look for changes, and one that it takes out is asked about", {
    when() {
        const names = Object.keys(NAMES)
        const read = names.map(name => {
            change(name, set =>
                set.write(FILM, "a film in " + name, {isNew: true}).write(SONG, "a clip in " + name, {isNew: true})
            )
            return has(looks(name), "2 videos", "Connected", "was not found")
        })
        const gone = names.map(name => {
            change(name, set => set.delete(SONG))
            return has(looks(name), "2 videos", "1 file was not found")
        })
        at.names = names
        return {read, gone}
    },
    then({read, gone}) {
        read == at.names.map(() => "2 videos,Connected")
        gone == at.names.map(() => "2 videos,1 file was not found")
    }
})

feature("Carol has the libraries of the household and not Bob's own, and opens a file of each by the library", {
    when() {
        const list = visit("CAROL", go => go.page(LIBS + "List"))
        const opened = at.names.map(name => {
            const {mediaLibraryId} = libraryOf(name)
            const [item] = rows("mantle.media.MediaItem", {mediaLibraryId})
            return inHome("CAROL", "get#MediaAccess", {mediaItemId: item.mediaItemId}).level
        })
        const detail = visit("CAROL", go =>
            go.page(LIBS + "LibraryDetail", {mediaLibraryId: libraryOf("MBW disk").mediaLibraryId})
        )
        return {
            list: has(list, ...at.names),
            opened,
            detail: has(detail, "What you can do", "Video disk", "Look for changes now")
        }
    },
    then({list, opened, detail}) {
        list == "MBW plain,MBW history,MBW git disk,MBW disk"
        opened == [0, 1, 1, 1, 1]
        detail == "What you can do"
    }
})
