// Media's libraries in HOME (plan/design-media.md §1, §4, §8; service/ironstone/home/Media.js, MediaStorage.js): the steps that make one, what each is told of it, that
// every change on its page is refused to who sees it alone, and what who runs the server learns. What the services of Media do is mr-mantle's MediaLibraries,
// MediaScan and MediaAccess. Bob organizes the Jones household, Carol and the child Sam live there, Gus is a guest; Fay looks after the server and is of no household.
// Run: ./moq test mr-home --spec HomeMedia
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HMD", call, login, signedInAgo})
const {id, make, rows, system, organization, person, joins} = kit
const {walk, has, hidden} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const DISK = "runtime://tmp/spec-home-media"
const [LIBS, LAB] = ["Media/Libraries/", "HomeLab/"]
const at = {}
const code = error => /\b([A-Z]+_[A-Z_]+):/.exec(error || "")?.[1] || error || ""
const libraryOf = libraryName => rows("mantle.media.MediaLibrary", {libraryName})[0] || {}

spec({
    stepwise: true,
    setupSpec() {
        setConf("resource-facade/disk-root[hmddisk]@path", ec.factory.getRuntimePath() + "/tmp/spec-home-media")
        ec.resource.getLocationReference(DISK + "/films/Heat (1995).mkv").putText("a film")
        system(() => {
            organization("JONES", true)
            for (const name of ["BOB", "CAROL", "SAM", "GUS", "FAY"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("GUS", "JONES", "Guest", "GUEST")
            make("moqui.security.UserGroupMember", {userGroupId: "HOME_LAB_OPERATORS", userId: id("FAY"), fromDate: 0})
        })
    },
    cleanupSpec() {
        ec.resource.makeChangeSet("runtime://tmp").delete("spec-home-media").commit(null)
    }
})

feature("who looks after the server offers a folder of a disk by its name, and an organizer makes a library of it in steps", {
    when() {
        const offer = name =>
            visit(
                name,
                go =>
                    go.post(LAB + "MediaOffer/offer", {
                        place: "disk:hmddisk",
                        chosenPath: "films",
                        label: "Video disk",
                        forHouseholdId: id("JONES"),
                        untilDay: "2049-07-04"
                    }).error,
                name === "FAY" ? null : id("JONES")
            )
        const markOf = go => hidden(go.page(LIBS + "AddLibrary/Summary"), "shownMark")
        const refused = code(offer("BOB"))
        const offered = offer("FAY") || ""
        const [{mediaSourceOfferId} = {}] = rows("mantle.media.MediaSourceOffer", {
            label: "Video disk",
            organizationPartyId: id("JONES")
        })
        const steps = visit("BOB", go => {
            const post = (path, values) => go.post(LIBS + "AddLibrary/" + path, values).error || ""
            return [
                post("What/what", {libraryName: "HMD films", mediaKindEnumId: "MlkVideos", whose: "household"}),
                post("Where/where", {place: "offer:" + mediaSourceOfferId}),
                post("Folder/folder", {chosenPath: ""}),
                post("Who/who", {seenBy: "all"}),
                // what is made is what the summary showed
                post("Summary/make", {shownMark: "of another answer"}),
                libraryOf("HMD films").mediaLibraryId ? "made what was not shown" : "",
                post("Summary/make", {shownMark: markOf(go)})
            ].join("")
        })
        at.films = libraryOf("HMD films").mediaLibraryId
        at.source = rows("mantle.media.MediaSource", {mediaLibraryId: at.films})[0]?.mediaSourceId
        // a child asks for one of the household and gets their own
        visit("SAM", go => {
            go.post(LIBS + "AddLibrary/What/what", {libraryName: "HMD Sam's", mediaKindEnumId: "MlkBooks", whose: "household"})
            go.post(LIBS + "AddLibrary/Where/where", {place: "mine"})
            go.post(LIBS + "AddLibrary/Summary/make", {shownMark: markOf(go)})
        })
        const {organizationPartyId, ownerUserId} = libraryOf("HMD Sam's")
        return {refused, offered, steps, isMade: !!at.films && !!at.source, sams: [organizationPartyId || "", ownerUserId].join()}
    },
    then({refused, offered, steps, isMade, sams}) {
        refused == "PERMISSION_DENIED"
        offered == ""
        steps == ""
        isMade == true
        sams == "," + id("SAM")
    }
})

feature("who manages a library has its folder and who sees it, who sees it alone neither, and a guest has no Media", {
    when() {
        const capture = ec.factory.getTool("NotificationCapture")
        capture.enable()
        capture.clear()
        visit("BOB", go => go.post(LIBS + "LibraryDetail/lookForChanges", {mediaLibraryId: at.films, folderId: at.source}))
        ec.factory.waitWorkerPoolEmpty(100)
        const homes = Array.from(capture.getMessages("BackgroundRun"), row => row.message.organizationPartyId)
        capture.disable()
        capture.clear()
        const read = name =>
            kit.doing(
                name,
                () => {
                    call("ironstone.home.ContextServices.get#HouseholdContext", {householdPartyId: id("JONES"), appKey: "Media"})
                    const {library, folderList, audience} = call("ironstone.home.MediaServices.get#Library", {
                        mediaLibraryId: at.films
                    })
                    return {told: [library.level, library.itemCount, folderList.length, !!audience].join()}
                },
                0,
                "Media"
            ).told
        const page = visit("BOB", go => go.page(LIBS + "LibraryDetail", {mediaSourceId: at.source}))
        const list = visit("SAM", go => go.page(LIBS + "List"))
        return {
            homes,
            told: [read("BOB"), read("CAROL")],
            page: has(
                page,
                "HMD films",
                "Video disk",
                "Everyone in JONES HMD",
                "Stop sharing",
                "hmddisk",
                "Media/Videos/List?",
                "Media/Books/List?"
            ),
            list: has(list, "HMD films", "HMD Sam's", "Video disk"),
            guest: visit("GUS", go => go.page("Media/Home")).startsWith("error")
        }
    },
    then({homes, told, page, list, guest}) {
        homes == [id("JONES")]
        told == ["3,1,1,true", "1,1,0,false"]
        page == "HMD films,Video disk,Everyone in JONES HMD,Stop sharing,Media/Videos/List?"
        list == "HMD films,HMD Sam's"
        guest == true
    }
})

feature("who manages a library is told who has no Media, and what else opens it to somebody whose share ends", {
    when() {
        const asBob = work =>
            kit.doing(
                "BOB",
                () => {
                    call("ironstone.home.ContextServices.get#HouseholdContext", {householdPartyId: id("JONES"), appKey: "Media"})
                    return work()
                },
                0,
                "Media"
            )
        const [{householdMemberId}] = rows("mantle.party.HouseholdMember", {partyId: id("CAROL")})
        const switched = on =>
            visit("BOB", go => go.post("Household/Access/switchApp", {householdMemberId, switchKey: "Media", on})).error || ""
        const off = switched("N")
        const {mediaShareId, lines, endText} = asBob(() => {
            const {mediaShareId} = call("mantle.media.MediaAccessServices.share#Media", {
                mediaLibraryId: at.films,
                userId: id("CAROL")
            })
            const {audience} = call("ironstone.home.MediaServices.get#Library", {mediaLibraryId: at.films})
            const {endText} = Array.from(audience.peopleList).find(row => row.mediaShareId === mediaShareId)
            return {mediaShareId, endText, lines: Array.from(audience.lineList, line => line.text).join(" ")}
        })
        const {stillList} = asBob(() =>
            call("ironstone.home.MediaServices.end#LibraryShare", {mediaLibraryId: at.films, mediaShareId})
        )
        return {
            switched: off + switched("Y"),
            told: has(lines, "Media is not turned on for"),
            endText: has(endText, "sees it still, as everyone in", "do not see it"),
            still: Array.from(stillList || []).length
        }
    },
    then({switched, told, endText, still}) {
        switched == ""
        told == "Media is not turned on for"
        endText == "sees it still, as everyone in"
        still == 1
    }
})

feature("two devices of one person are asked where to go on, Home has what can be opened, and Settings forgets it", {
    when() {
        const home = {householdPartyId: id("JONES"), appKey: "Media"}
        const as = (name, work) =>
            kit.doing(
                name,
                () => {
                    call("ironstone.home.ContextServices.get#HouseholdContext", home)
                    return work()
                },
                0,
                "Media"
            )
        const {mediaItemId} = rows("mantle.media.MediaItem", {mediaLibraryId: at.films})[0]
        const {mediaEditionId} = rows("mantle.media.MediaEdition", {mediaItemId})[0]
        const {mediaFileId} = rows("mantle.media.MediaFile", {mediaEditionId, fileRoleEnumId: "MfrContent"})[0]
        const post = values => call("ironstone.home.ProgressServices.save#Place", {id: mediaFileId, ...values})
        const Progress = () => ec.resource.script("component://mr-home/service/ironstone/home/Progress.js")
        const opens = [{itemTypeEnumId: "MitVideo", url: "x", parametersOf: row => ({mediaItemId: row.mediaItemId})}]
        const going = name =>
            as(name, () => ({list: Array.from(Progress().going({opens}).goingList, row => [row.title, row.placeText].join())}))
                .list
        const said = as("CAROL", () => {
            const first = post({position: 60, event: "start", device: "phone", at: 1}).revision
            post({position: 3725.4, event: "pause", device: "desk", deviceName: "Desk", at: 1, revision: first})
            const step = post({position: 90, event: "progress", device: "phone", at: 2, revision: first})
            const {conflict} = post({position: 90, event: "start", device: "phone", at: 3, revision: first})
            const open = () => call("ironstone.home.ProgressServices.open#Place", {mediaFileId, device: "desk"})
            const [opened, again] = [open(), open()]
            return {
                step: step.conflict ?? null,
                asked: [conflict.id === mediaFileId, conflict.position, conflict.text].join(),
                opened: [opened.start.position, opened.offer.text, again.offer].join("|")
            }
        })
        const before = [going("CAROL"), going("BOB")]
        const page = visit("CAROL", go => has(go.page("Media/Home"), "HMD films", "ContinueList"))
        const error = visit("CAROL", go => go.post("Media/Settings/forgetHistory", {})).error || ""
        return {...said, before, page, error, after: going("CAROL")}
    },
    then({step, asked, opened, before, page, error, after}) {
        step == null
        asked == "true,3725.4,On your device Desk you were at 1:02:05."
        opened == "3725.4|On another device you were at 1:30.|"
        before == [["Heat,You are at 1:02:05"], []]
        page == "HMD films,ContinueList"
        error == ""
        after == []
    }
})

feature("every change on the page of a library is refused to who sees it alone", {
    when() {
        const [share] = rows("mantle.media.MediaShare", {mediaLibraryId: at.films, permissionEnumId: "MshView"})
        const values = {mediaLibraryId: at.films, folderId: at.source, libraryName: "Mine", mediaShareId: share.mediaShareId}
        const writes =
            "saveLibrary closeLibrary reopenLibrary lookForChanges pauseFolder saveFolder removeFolder connectAgain confirmEmpty endShare"
        const answers = visit("CAROL", go => [
            ...writes
                .split(" ")
                .map(name => [name, go.post(LIBS + "LibraryDetail/" + name, {...values, scanEveryMinutes: "60"}).error]),
            ["connect", go.post(LIBS + "AddFolder/connect", {...values, place: "drive:none"}).error],
            ["problems", go.post(LIBS + "Problems/confirmEmpty", values).error],
            ["page", go.page(LIBS + "Problems", values).includes("HMD films") ? "" : "refused"]
        ])
        const {libraryName, closedDate} = libraryOf("HMD films")
        return {open: answers.filter(([, error]) => !error).map(([name]) => name), libraryName, closedDate: closedDate ?? null}
    },
    then({open, libraryName, closedDate}) {
        open == []
        libraryName == "HMD films"
        closedDate == null
    }
})

feature(
    "who looks after the server learns the names of offers and counts, and no library, title or path, and nobody else opens the page",
    {
        when() {
            const [page, folders] = visit(
                "FAY",
                go => [go.page(LAB + "MediaStorage"), go.page(LAB + "MediaOffer", {place: "disk:hmddisk"})],
                null
            )
            const {offerList} = kit.doing(
                "FAY",
                () => call("mantle.media.MediaLibraryServices.get#MediaStorage", {}),
                0,
                "HomeLab"
            )
            return {
                page: has(
                    page,
                    "hmddisk",
                    "Video disk",
                    "JONES HMD",
                    "1 file",
                    "Jul 4, 2049",
                    "HMD films",
                    "Heat",
                    "spec-home-media",
                    "256.0 MB"
                ),
                folders: has(folders, "films (offered already)", "Heat"),
                count: Array.from(offerList)
                    .filter(row => row.label === "Video disk")
                    .map(row => [row.fileCount, row.isConnected].join())
                    .join(),
                bob: has(
                    visit("BOB", go => go.page(LAB + "MediaStorage")),
                    "hmddisk",
                    "Video disk"
                )
            }
        },
        then({page, folders, count, bob}) {
            page == "hmddisk,Video disk,JONES HMD,1 file,Jul 4, 2049,256.0 MB"
            folders == "films (offered already)"
            count == "1,true"
            bob == ""
        }
    }
)
