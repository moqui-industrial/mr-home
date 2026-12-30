// The address of a file of Media (screen-extend/webroot/screen/webroot/apps.xml mediaFile; plan/design-media.md §8), which is of no app and names no
// household: it sends a photo to who may have it, and one answer for what is not there and what is not theirs. What each may have is mr-mantle's
// MediaAccess.spec.js's. Bob's photo is shared with Gus, a guest of the Jones household, who lives in the Smith household.
// Run: ./moq test mr-home --spec HomeMediaFile
const {id, make, change, system, organization, person, joins, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HMF", call, login, signedInAgo})
const M = "mantle.media."
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="

const Access = () => ec.resource.script("component://mr-mantle/service/mantle/Access.js")

feature("a photo is sent to who may have it, until its share ends", {
    when() {
        const {revision, mediaShareId} = system(() => {
            for (const home of ["JONES", "SMITH"]) organization(home, true)
            for (const name of ["BOB", "CAROL", "GUS"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("GUS", "JONES", "Guest", "GUEST")
            joins("GUS", "SMITH", "Member", "MEMBER")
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
            make(M + "MediaSource", {
                mediaSourceId: id("BOBS"),
                ...library,
                driveId,
                path: "Media",
                statusId: "MsoActive",
                connectedByUserId: id("BOB")
            })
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
            // two photos of the household's own library, one of which is shared with Gus
            const family = {mediaLibraryId: id("FAMILY")}
            make(M + "MediaLibrary", {
                ...family,
                libraryName: "Family",
                mediaKindEnumId: "MlkPhotos",
                organizationPartyId: id("JONES")
            })
            make(M + "MediaSource", {
                mediaSourceId: id("FAMILY"),
                ...family,
                driveId,
                path: "Media",
                statusId: "MsoActive",
                connectedByUserId: id("BOB")
            })
            for (const name of ["HALL", "ROOM"]) {
                const item = {mediaItemId: id(name)}
                make(M + "MediaItem", {...item, ...family, itemTypeEnumId: "MitPhoto", title: name})
                make(M + "MediaEdition", {mediaEditionId: id(name), ...item, editionTypeEnumId: "MetOriginal"})
                make(M + "MediaFile", {
                    mediaFileId: id(name),
                    mediaEditionId: id(name),
                    mediaSourceId: id("FAMILY"),
                    driveId,
                    path,
                    pathHash: name,
                    statusId: "MfilPresent",
                    contentType: "image/png",
                    versionName,
                    contentTag: tag,
                    fileSize: size
                })
            }
            login(id("BOB"), PASSWORD)
            const seen = {permissionEnumId: "MshView", mayDownload: "Y", showLocation: "Y", fromDate: 0}
            make(M + "MediaShare", {...family, ...seen, userId: id("BOB"), permissionEnumId: "MshManage"})
            make(M + "MediaShare", {mediaItemId: id("HALL"), ...seen, userId: id("GUS")})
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
        const sent = (viewer, more = {}, home = null) => {
            login(id(viewer), PASSWORD)
            try {
                if (home && !Access().enterHousehold(id(home))) throw new Error(viewer + " is not in " + home)
                const asked = {mediaFileId: id("LAKE"), revision, ...more}
                return ec.screen
                    .makeTest()
                    .rootScreen("component://webroot/screen/webroot.xml")
                    .render("apps/mediaFile", asked, "get").status
            } finally {
                ec.message.clearErrors()
                for (const key of ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"])
                    ec.user.context.remove(key)
                login("john.doe")
            }
        }
        const statuses = [
            sent("BOB"),
            sent("GUS"),
            sent("CAROL"),
            sent("CAROL", {mediaFileId: "NONE"}),
            sent("BOB", {revision: "old"}),
            // a picture of it, by the same right, in the sizes that there are
            sent("GUS", {size: "320"}),
            sent("CAROL", {size: "320"}),
            sent("GUS", {size: "123"}),
            // a copy to play is of a sound or a film
            sent("BOB", {playable: "true"})
        ]
        // from a page of either household: the address names none
        const elsewhere = ["JONES", "SMITH"].flatMap(home =>
            ["HALL", "ROOM"].map(name => sent("GUS", {mediaFileId: id(name)}, home))
        )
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
        return {statuses, elsewhere, copy, ended: sent("GUS")}
    },
    then({statuses, elsewhere, copy, ended}) {
        statuses == [200, 200, 404, 404, 409, 200, 404, 404, 404]
        elsewhere == [200, 404, 200, 404]
        copy == 200
        ended == 404
    }
})
