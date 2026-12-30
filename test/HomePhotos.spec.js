// Photos of HOME's Media (plan/design-media.md §1, §6; screen/Media/Photos.xml, service/ironstone/home/Photos.js): what a page asks for and does, as a person of the
// household. What each may see and change is said by mr-mantle's MediaTimeline.spec.js. The library is Bob's own, of which Carol has one photo; Sam, a child, has none.
// Run: ./moq test mr-home --spec HomePhotos
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HPX", call, login, signedInAgo})
const {id, make, system, organization, person, joins} = kit
const HOME = id("JONES")
const {visit} = ec.resource.script("component://mr-home/test/HomeWalkLib.js").walk({...kit, login, logout, call, home: HOME})
const M = "mantle.media."
const PHOTOS = "Media/Photos/"

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            for (const name of ["BOB", "CAROL", "SAM"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            const library = {mediaLibraryId: id("BOBS")}
            make(M + "MediaLibrary", {...library, libraryName: "HPX Bob's", mediaKindEnumId: "MlkPhotos", ownerUserId: id("BOB")})
            const {driveId} = make("moqui.resource.ResourceDrive", {
                driveId: id("DRIVE"),
                driveName: "HPX",
                driveKindEnumId: "RdkShared",
                rootLocation: "dbresource://spec/HPX"
            })
            make(M + "MediaSource", {mediaSourceId: id("BOBS"), ...library, driveId, canWrite: "Y", statusId: "MsoActive"})
            const photo = (name, takenDay, item = {}, file = {}) => {
                const [mediaItemId, path] = [id(name), name + ".jpg"]
                const own = {mediaSourceId: id("BOBS"), takenDay, title: "HPX " + name}
                make(M + "MediaItem", {
                    mediaItemId,
                    ...library,
                    itemTypeEnumId: "MitPhoto",
                    addedByUserId: id("BOB"),
                    ...own,
                    ...item
                })
                make(M + "MediaEdition", {mediaEditionId: mediaItemId, mediaItemId, editionTypeEnumId: "MetOriginal"})
                make(M + "MediaFile", {
                    mediaFileId: mediaItemId,
                    mediaEditionId: mediaItemId,
                    mediaSourceId: id("BOBS"),
                    driveId,
                    path,
                    pathHash: ec.resource.digestText(path),
                    fileRoleEnumId: "MfrContent",
                    statusId: "MfilPresent",
                    contentType: "image/jpeg",
                    contentTag: "tag-" + name,
                    ...file
                })
            }
            photo("LAKE", "2026-07-04", {takenLocal: "2026-07-04T18:30:05", cameraName: "Pocket 3"})
            photo("BOAT", "2026-07-01", {itemTypeEnumId: "MitVideo", durationMs: 65000}, {contentType: "video/mp4"})
            photo("LOST", "2025-03-09", {missingDate: Date.UTC(2026, 2, 3, 12)}, {statusId: "MfilMissing"})
        })
        kit.doing("BOB", () =>
            make(M + "MediaShare", {mediaItemId: id("LAKE"), userId: id("CAROL"), permissionEnumId: "MshView", fromDate: 0})
        )
    }
})

feature("Photos has the months and the photos of who asks, with why there is no picture of one", {
    when() {
        const asked = who =>
            visit(who, go => {
                const months = Array.from(go.json(PHOTOS + "months").groupList, row => row.label + " " + row.count)
                const photos = groupId => Array.from(go.json(PHOTOS + "photos", {groupId, from: 0, count: 10}).photoList)
                return {months, july: photos("2026-07"), march: photos("2025-03")}
            })
        return {bob: asked("BOB"), carol: asked("CAROL"), sam: asked("SAM")}
    },
    then({bob, carol, sam}) {
        bob.months == ["July 2026 2", "March 2025 1"]
        bob.july.map(row => [row.id, row.kind, row.duration, row.line]) ==
            [
                [id("LAKE"), undefined, undefined, "Saturday, July 4, 2026 at 6:30 PM"],
                [id("BOAT"), "video", 65, "Wednesday, July 1, 2026"]
            ]
        bob.july[0].pictures["320"].startsWith("/apps/mediaFile?mediaFileId=HPX_LAKE&revision=")
        bob.march[0].problem == "File not found since Mar 3, 2026"
        carol.months == ["July 2026 1"]
        carol.july.map(row => row.id) == [id("LAKE")]
        sam.months == []
    }
})

feature("the address of a photo opens for who may see it, and says of another what it says of none", {
    when() {
        const get = (who, mediaItemId) => visit(who, go => go.json(PHOTOS + "photo", {mediaItemId}))
        return {
            bob: get("BOB", id("BOAT")),
            carol: get("CAROL", id("LAKE")),
            others: get("CAROL", id("BOAT")),
            none: get("CAROL", "HPX_NONE")
        }
    },
    then({bob, carol, others, none}) {
        const [its, hers] = [bob.details, carol.details]
        bob.groupId == "2026-07" && bob.itemIndex == 1
        its.libraryText == "HPX Bob's" && its.mayChange
        hers.cameraText == "Pocket 3" && !hers.mayChange
        // nothing of the library that it is in, nor who else has it
        hers.libraryText == null && hers.seenBy == null
        others.failure == "This photo is not available to you."
        others == none
    }
})

feature("a person is told what they may do with those they chose, and takes back what they did", {
    when() {
        const ids = (...names) => JSON.stringify(names.map(name => id(name)))
        const rights = visit("CAROL", go => go.post(PHOTOS + "rights", {idsJson: ids("LAKE", "BOAT")}))
        const done = visit("BOB", go => {
            const change = (action, idsJson, fields = {}) =>
                go.post(PHOTOS + "change", {action, idsJson, fieldsJson: JSON.stringify(fields)})
            const count = () => go.json(PHOTOS + "months").itemCount
            const dayOf = name => go.json(PHOTOS + "photo", {mediaItemId: id(name)}).details.takenDay
            const out = {}
            const shownList = Array.from(go.json(PHOTOS + "photos", {groupId: "2026-07", from: 0, count: 10}).photoList).flatMap(
                row => Array.from(row.shownList)
            )
            const other = shownList.map(file => ({...file, revision: "another"}))
            out.stale = !!change("remove", ids("LAKE", "BOAT"), {shownList: other}).error && count()
            const removed = change("remove", ids("LAKE", "BOAT"), {shownList})
            out.left = count()
            change("putBack", "[]", {undoList: removed.undoList})
            out.back = count()
            const {undoList} = change("update", ids("LAKE", "BOAT"), {shiftMinutes: 1440})
            out.moved = [dayOf("LAKE"), dayOf("BOAT")]
            change("takeBack", "[]", {undoList})
            out.days = [dayOf("LAKE"), dayOf("BOAT")]
            return out
        })
        return {rights, done, refused: visit("CAROL", go => go.post(PHOTOS + "change", {action: "remove", idsJson: ids("LAKE")}))}
    },
    then({rights, done, refused}) {
        rights.foundCount == 1
        rights.changeIdList.concat(rights.trashIdList) == []
        done.stale == 3 && done.left == 1 && done.back == 3
        done.moved == ["2026-07-05", "2026-07-02"]
        done.days == ["2026-07-04", "2026-07-01"]
        !!refused.error
    }
})

feature("a terminal has Photos and one photo as text, goes back to all months, and says what a photo is of", {
    when() {
        return visit("BOB", go => ({
            saved: go.post(PHOTOS + "ViewTui/save", {mediaItemId: id("LAKE"), title: "HPX LAKE", description: "The lake at dusk"}).error || "",
            months: go.page(PHOTOS + "ListTui"),
            july: go.page(PHOTOS + "ListTui", {groupId: "2026-07"}),
            photo: go.page(PHOTOS + "ViewTui", {mediaItemId: id("LAKE")})
        }))
    },
    then({saved, months, july, photo}) {
        saved == ""
        months.includes("July 2026") && months.includes("March 2025")
        july.includes("HPX LAKE") && !july.includes("HPX LOST")
        /"text":"All months","url":"([^"]*)"/.exec(july)?.[1].includes("groupId") == false
        photo.includes("The lake at dusk")
        photo.includes("Pocket 3") && photo.includes("Saturday, July 4, 2026 at 6:30 PM")
    }
})
