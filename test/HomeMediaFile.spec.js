// The address of a file of Media (screen-extend/webroot/screen/webroot/apps.xml mediaFile; plan/design-media.md §8), which is of no app and names no
// household: it sends a photo to who may have it, and one answer for what is not there and what is not theirs. What each may have is mr-mantle's
// MediaAccess.spec.js's. Bob's photo is shared with Gus, a guest of the Jones household.
// Run: ./moq test mr-home --spec HomeMediaFile
const {id, make, change, system, organization, person, joins, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HMF", call, login, signedInAgo})
const M = "mantle.media."
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="

feature("a photo is sent to who may have it, until its share ends", {
    when() {
        const {revision, mediaShareId} = system(() => {
            organization("JONES", true)
            for (const name of ["BOB", "CAROL", "GUS"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("GUS", "JONES", "Guest", "GUEST")
            const {driveId} = call("org.moqui.resource.FileServices.ensure#PersonalDrive", {userId: id("BOB")})
            const {rootLocation} = ec.entity.find("moqui.resource.ResourceDrive").condition({driveId}).one()
            const [path, location] = ["Media/lake.png", rootLocation + "/Media/lake.png"]
            ec.resource.getLocationReference(location).putBytes(StringUtilities.base64Decode(PNG))
            const {versionName} = ec.resource.getLastChange(location)
            const {tag, size} = ec.resource.getContentAddress(location + "#" + versionName)
            const [library, photo] = [{mediaLibraryId: id("BOBS")}, {mediaItemId: id("LAKE")}]
            make(M + "MediaLibrary", {
                ...library,
                libraryName: "Bob's photos",
                mediaKindEnumId: "MlkPhotos",
                ownerUserId: id("BOB")
            })
            make(M + "MediaSource", {mediaSourceId: id("BOBS"), ...library, driveId, path: "Media", statusId: "MsoActive"})
            make(M + "MediaItem", {...photo, ...library, itemTypeEnumId: "MitPhoto", title: "Lake"})
            make(M + "MediaEdition", {mediaEditionId: id("LAKE"), ...photo, editionTypeEnumId: "MetOriginal"})
            make(M + "MediaFile", {
                mediaFileId: id("LAKE"),
                mediaEditionId: id("LAKE"),
                mediaSourceId: id("BOBS"),
                driveId,
                path,
                pathHash: ec.resource.digestText(path),
                statusId: "MfilPresent",
                contentType: "image/png",
                versionName,
                contentTag: tag,
                fileSize: size
            })
            login(id("BOB"), PASSWORD)
            const share = {
                ...photo,
                userId: id("GUS"),
                permissionEnumId: "MshView",
                mayDownload: "Y",
                showLocation: "Y",
                fromDate: 0
            }
            return {revision: tag, mediaShareId: make(M + "MediaShare", share).mediaShareId}
        })
        const sent = (viewer, more = {}) => {
            login(id(viewer), PASSWORD)
            try {
                const asked = {mediaFileId: id("LAKE"), revision, ...more}
                return ec.screen
                    .makeTest()
                    .rootScreen("component://webroot/screen/webroot.xml")
                    .render("apps/mediaFile", asked, "get").status
            } finally {
                ec.message.clearErrors()
                login("john.doe")
            }
        }
        const statuses = [
            sent("BOB"),
            sent("GUS"),
            sent("CAROL"),
            sent("CAROL", {mediaFileId: "NONE"}),
            sent("BOB", {revision: "old"})
        ]
        // who is not told where it was taken has a copy, by the same address
        const copy = system(() => {
            login(id("BOB"), PASSWORD)
            const share = {
                mediaItemId: id("LAKE"),
                userId: id("CAROL"),
                permissionEnumId: "MshView",
                mayDownload: "Y",
                fromDate: 0
            }
            make(M + "MediaShare", share)
            return sent("CAROL")
        })
        system(() => change(M + "MediaShare", {mediaShareId, thruDate: 1}))
        return {statuses, copy, ended: sent("GUS")}
    },
    then({statuses, copy, ended}) {
        statuses == [200, 200, 404, 404, 409]
        copy == 200
        ended == 404
    }
})
