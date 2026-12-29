// What a library makes of its folder's changes (plan/design-media.md §4, plan/impl-media.md MP8 MediaScanWalk): Bob Jones connects a folder of a disk, another
// program renames, moves, deletes, changes and copies files in it, one of them is broken, the disk is away and comes back, and a folder is emptied. After each look
// for changes the pages say what happened, an item stays the same one with its share, nothing goes without an answer, and the disk is as it was.
// Run and real: the pages, the scans and the disk, a folder below runtime/tmp that is moved aside while it is away.
// Run: ./moq accept mr-home --spec MediaScanWalk
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "MSW", call, login, signedInAgo})
const {id, make, rows, system, organization, person, joins} = kit
const {walk, has, hidden} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const TOP = "runtime://tmp/walk-media-scan"
const LIBS = "Media/Libraries/"
const at = {}
// what another program does on the disk
function change(work) {
    const {failures} = work(ec.resource.makeChangeSet(TOP)).commit(null)
    if (failures.length) throw new Error(JSON.stringify(failures))
}
const put = (path, text) => ec.resource.getLocationReference(TOP + "/disk/" + path).putText(text)
const page = name => visit("BOB", go => go.page(LIBS + name, {mediaLibraryId: at.library}))
// what is on the disk: every file with its size and time
const onDisk = () =>
    system(() => {
        if (!ec.resource.getStorageStatus("disk://mswdisk").available) return "away"
        const {fileList} = ec.resource.walkChanges("disk://mswdisk", {limit: 1000})
        const unlisted = Array.from(ec.resource.getUnlisted("disk://mswdisk/films"), row => row.name)
        return JSON.stringify([Array.from(fileList, ({path, tag}) => path + " " + tag), unlisted])
    })
function looks() {
    const before = onDisk()
    const {error} = visit("BOB", go =>
        go.post(LIBS + "LibraryDetail/lookForChanges", {mediaLibraryId: at.library, folderId: at.source})
    )
    if (error) throw new Error(error)
    ec.factory.waitWorkerPoolEmpty(200)
    if (onDisk() !== before) throw new Error("A look for changes wrote to the disk")
    return page("LibraryDetail")
}
const answer = (path, values) =>
    visit("BOB", go => go.post(LIBS + "Problems/" + path, {mediaLibraryId: at.library, ...values})).error || ""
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
// what a page of problems shows of a file, for a press on it
const shownKey = ({mediaFileId, contentTag, statusId}) => [mediaFileId, contentTag, statusId].map(encodeURIComponent).join(":")
const files = () => rows("mantle.media.MediaFile", {mediaSourceId: at.source})
const fileAt = path => files().find(file => file.path === path) || {}
const itemAt = path => rows("mantle.media.MediaEdition", {mediaEditionId: fileAt(path).mediaEditionId})[0]?.mediaItemId

spec({
    stepwise: true,
    setupSpec() {
        setConf("resource-facade/disk-root[mswdisk]@path", ec.factory.getRuntimePath() + "/tmp/walk-media-scan/disk")
        for (const name of ["Heat (1995)", "Ronin (1998)", "Alien (1979)"]) put("films/" + name + ".mkv", "the film " + name)
        put("films/Home/birthday.mkv", "a birthday")
        system(() => {
            organization("JONES", true)
            for (const name of ["BOB", "CAROL"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            make("moqui.security.UserGroupMember", {userGroupId: "HOME_LAB_OPERATORS", userId: id("BOB"), fromDate: 0})
        })
    },
    cleanupSpec() {
        ec.resource.makeChangeSet("runtime://tmp").delete("walk-media-scan").commit(null)
    }
})

feature("a folder with files in it is connected, and what is there shows", {
    when() {
        const error = visit("BOB", go => {
            const post = (path, values) => go.post(path, values).error || ""
            const offer = post("HomeLab/MediaOffer/offer", {
                place: "disk:mswdisk",
                chosenPath: "films",
                label: "Films",
                forHouseholdId: id("JONES")
            })
            const [{mediaSourceOfferId} = {}] = rows("mantle.media.MediaSourceOffer", {
                label: "Films",
                organizationPartyId: id("JONES")
            })
            return [
                offer,
                post(LIBS + "AddLibrary/What/what", {libraryName: "MSW films", mediaKindEnumId: "MlkMixed", whose: "household"}),
                post(LIBS + "AddLibrary/Where/where", {place: "offer:" + mediaSourceOfferId}),
                post(LIBS + "AddLibrary/Folder/folder", {chosenPath: ""}),
                post(LIBS + "AddLibrary/Who/who", {seenBy: "me"}),
                post(LIBS + "AddLibrary/Summary/make", {shownMark: hidden(go.page(LIBS + "AddLibrary/Summary"), "shownMark")})
            ].join("")
        })
        at.library = rows("mantle.media.MediaLibrary", {libraryName: "MSW films"})[0].mediaLibraryId
        at.source = rows("mantle.media.MediaSource", {mediaLibraryId: at.library})[0].mediaSourceId
        const detail = looks()
        at.heat = itemAt("Heat (1995).mkv")
        // Carol sees one of them alone
        const {error: shareError} = inHome("BOB", "share#Media", {mediaItemId: at.heat, userId: id("CAROL")})
        system(() => call("mantle.media.MediaWorkServices.hash#MediaFiles", {}))
        return {error: error + (shareError || ""), detail: has(detail, "4 items", "Connected", "Needs an answer from you")}
    },
    then({error, detail}) {
        error == ""
        detail == "4 items,Connected"
    }
})

feature("a file that is renamed and one that is moved stay what they were, with who has them", {
    when() {
        change(set =>
            set
                .move("disk/films/Heat (1995).mkv", "disk/films/Heat, the film.mkv")
                .move("disk/films/Ronin (1998).mkv", "disk/films/Home/Ronin (1998).mkv")
        )
        const detail = looks()
        const {level} = inHome("CAROL", "get#MediaAccess", {mediaItemId: at.heat})
        return {
            detail: has(detail, "4 items", "Needs an answer from you"),
            isSame: itemAt("Heat, the film.mkv") === at.heat,
            level,
            paths: files()
                .map(file => file.path + " " + file.statusId)
                .sort()
        }
    },
    then({detail, isSame, level, paths}) {
        detail == "4 items"
        isSame == true
        level == 1
        paths ==
            [
                "Alien (1979).mkv MfilPresent",
                "Heat, the film.mkv MfilPresent",
                "Home/Ronin (1998).mkv MfilPresent",
                "Home/birthday.mkv MfilPresent"
            ]
    }
})

feature("a file that is deleted stays in the library until it is taken out, and one that is back is there again", {
    when() {
        change(set => set.delete("disk/films/Alien (1979).mkv"))
        const missing = [has(looks(), "4 items", "1 file was not found"), has(page("Problems"), "Not found", "Alien (1979).mkv")]
        put("films/Alien (1979).mkv", "the film Alien (1979)")
        const back = has(looks(), "4 items", "was not found")
        change(set => set.delete("disk/films/Alien (1979).mkv"))
        looks()
        const values = {mediaItemId: itemAt("Alien (1979).mkv"), shownKeys: shownKey(fileAt("Alien (1979).mkv"))}
        const error = answer("takeOut", values)
        const removed = page("Removed")
        return {
            missing,
            back,
            error,
            after: [has(page("LibraryDetail"), "3 items", "was not found"), has(page("Problems"), "Alien")],
            removed: has(removed, "Alien (1979)", "Put it back")
        }
    },
    then({missing, back, error, after, removed}) {
        missing == ["4 items,1 file was not found", "Not found,Alien (1979).mkv"]
        back == "4 items"
        error == ""
        after == ["3 items", ""]
        removed == "Alien (1979),Put it back"
    }
})

feature("a file that is changed stays the same item, a copy is one more and is told of, and one that is broken stops no other", {
    when() {
        const ronin = itemAt("Home/Ronin (1998).mkv")
        const [{contentTag}] = files().filter(file => file.path === "Home/Ronin (1998).mkv")
        put("films/Home/Ronin (1998).mkv", "the film Ronin (1998), with its end")
        const photo = ec.resource
            .getLocationReference("component://mr-home/test/fixtures/media/lake.jpg")
            .openStream()
            .readAllBytes()
        for (const path of ["Trip/lake.jpg", "Trip/again.jpg"])
            ec.resource.getLocationReference(TOP + "/disk/films/" + path).putBytes(photo)
        put("films/Trip/broken.jpg", "not a picture")
        const detail = looks()
        system(() => {
            for (const name of ["drain#MediaWork", "hash#MediaFiles"]) call("mantle.media.MediaWorkServices." + name, {})
        })
        const problems = page("Problems")
        change(set =>
            set.delete("disk/films/Trip/lake.jpg").delete("disk/films/Trip/again.jpg").delete("disk/films/Trip/broken.jpg")
        )
        const state = path => [fileAt(path).statusId, fileAt(path).workStepEnumId].join()
        const read = ["Trip/lake.jpg", "Trip/broken.jpg"].map(state)
        looks()
        const keys = files()
            .filter(file => file.path.startsWith("Trip/"))
            .map(file => [itemAt(file.path), shownKey(file)])
        const errors = keys.map(([mediaItemId, shownKeys]) => answer("takeOut", {mediaItemId, shownKeys})).join("")
        return {
            isSame: itemAt("Home/Ronin (1998).mkv") === ronin && fileAt("Home/Ronin (1998).mkv").contentTag !== contentTag,
            detail: has(detail, "6 items", "was not found"),
            read,
            problems: has(problems, "Files that could not be read", "broken.jpg", "The same file more than once", "again.jpg"),
            errors
        }
    },
    then({isSame, detail, read, problems, errors}) {
        isSame == true
        detail == "6 items"
        read[0].startsWith("MfilPresent") == true
        read[1] == "MfilPresent,MwsUnreadable"
        problems == "Files that could not be read,broken.jpg,The same file more than once,again.jpg"
        errors == ""
    }
})

feature("a file that was renamed and edited is found by who manages the library, and stays what it was", {
    when() {
        change(set => set.delete("disk/films/Heat, the film.mkv"))
        put("films/Heat, longer.mkv", "the film Heat (1995), with its end")
        const detail = looks()
        const error = answer("sayWhich", {
            shownKeys: shownKey(fileAt("Heat, longer.mkv")),
            knownKey: shownKey(fileAt("Heat, the film.mkv"))
        })
        return {
            detail: has(detail, "4 items", "1 file was not found"),
            error,
            after: has(page("LibraryDetail"), "3 items", "was not found"),
            isSame: itemAt("Heat, longer.mkv") === at.heat,
            level: inHome("CAROL", "get#MediaAccess", {mediaItemId: at.heat}).level
        }
    },
    then({detail, error, after, isSame, level}) {
        detail == "4 items,1 file was not found"
        error == ""
        after == "3 items"
        isSame == true
        level == 1
    }
})

feature("while the disk is away nothing is taken for gone, and all is there when it is back", {
    when() {
        change(set => set.move("disk", "away"))
        const away = looks()
        const lab = visit("BOB", go => go.page("HomeLab/MediaStorage"))
        const home = visit("BOB", go => go.page("Media/Home"))
        change(set => set.move("away", "disk"))
        const back = looks()
        return {
            away: has(away, "3 items", "Not available", "was not found"),
            lab: has(lab, "Its folder is not on this server now"),
            home: has(home, "1 folder is not available"),
            back: has(back, "3 items", "Connected", "Not available", "was not found"),
            missing: files().filter(file => file.statusId === "MfilMissing").length
        }
    },
    then({away, lab, home, back, missing}) {
        away == "3 items,Not available"
        lab == "Its folder is not on this server now"
        home == "1 folder is not available"
        back == "3 items,Connected"
        missing == 0
    }
})

feature("a folder that is empty all at once is asked about, and only the answer makes its files missing", {
    when() {
        change(set => set.delete("disk/films/Home/Ronin (1998).mkv").delete("disk/films/Home/birthday.mkv"))
        ec.resource
            .makeChangeSet(TOP + "/disk/films")
            .mkdir("Home")
            .commit(null)
        const detail = looks()
        const problems = page("Problems")
        const error = answer("confirmEmpty", {folderId: at.source, path: "Home"})
        const confirmed = looks()
        return {
            detail: has(detail, "3 items", "was not found"),
            problems: has(problems, "This folder is empty. Is a disk not connected?", "It really is empty"),
            error,
            confirmed: has(confirmed, "3 items", "2 files were not found")
        }
    },
    then({detail, problems, error, confirmed}) {
        detail == "3 items"
        problems == "This folder is empty. Is a disk not connected?,It really is empty"
        error == ""
        confirmed == "3 items,2 files were not found"
    }
})
