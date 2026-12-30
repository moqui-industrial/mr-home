// Videos of HOME's Media (plan/design-media.md §1, §6; screen/Media/Videos.xml, service/ironstone/home/Videos.js): what a page asks for and does, what the player is told, and where a
// person goes on. What each may see and change is said by mr-mantle's MediaVideos.spec.js. The library is Bob's own; Sam, a child, has one film of it, and Dan, a guest, who has no Media, the same film.
// Run: ./moq test mr-home --spec HomeVideos
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HVX", call, login, signedInAgo})
const {id, make, system, organization, person, joins} = kit
const HOME = id("JONES")
const {visit} = ec.resource.script("component://mr-home/test/HomeWalkLib.js").walk({...kit, login, logout, call, home: HOME})
const M = "mantle.media."
const VIDEOS = "Media/Videos/"
const OPEN = "Today/MediaOpen/"
const names = list => Array.from(list, row => row.title)
const watch = (go, base, name, values = {}) => go.post(base + "playSource", {id: id(name), kind: "video", ...values})

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            for (const name of ["BOB", "SAM", "DAN"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("DAN", "JONES", "Guest", "GUEST")
            const library = {mediaLibraryId: id("FILMS")}
            const inSource = {mediaSourceId: id("FILMS")}
            make(M + "MediaLibrary", {...library, libraryName: "HVX Films", mediaKindEnumId: "MlkVideos", ownerUserId: id("BOB")})
            const {driveId} = make("moqui.resource.ResourceDrive", {
                driveId: id("DRIVE"),
                driveName: "HVX",
                driveKindEnumId: "RdkShared",
                rootLocation: "dbresource://spec/HVX"
            })
            make(M + "MediaSource", {...inSource, ...library, driveId, canWrite: "Y", statusId: "MsoActive"})
            const edition = (name, item, height, values) => {
                const mediaEditionId = id(name)
                const video = {
                    index: 0,
                    kind: "video",
                    codec: "h264",
                    codecString: "avc1.640028",
                    width: (height * 16) / 9,
                    height
                }
                const audio = {index: 1, kind: "audio", codec: "aac", codecString: "mp4a.40.2", channels: 2}
                make(M + "MediaEdition", {mediaEditionId, mediaItemId: id(item), ...values})
                make(M + "MediaFile", {
                    mediaFileId: mediaEditionId,
                    mediaEditionId,
                    ...inSource,
                    driveId,
                    path: name + ".mp4",
                    pathHash: ec.resource.digestText(name),
                    fileRoleEnumId: "MfrContent",
                    statusId: "MfilPresent",
                    contentType: "video/mp4",
                    contentTag: "tag-" + name,
                    streamsSaid: JSON.stringify({container: "mp4", streams: [video, audio]})
                })
            }
            const film = (name, durationMs) => {
                make(M + "MediaItem", {
                    mediaItemId: id(name),
                    ...library,
                    ...inSource,
                    addedByUserId: id("BOB"),
                    itemTypeEnumId: "MitVideo",
                    title: "HVX " + name,
                    sortTitle: "hvx " + name.toLowerCase(),
                    durationMs
                })
                edition(name, name, 1080, {editionTypeEnumId: "MetOriginal", sequenceNum: 1, durationMs})
            }
            film("HEAT", 6000000)
            edition("HEAT4K", "HEAT", 2160, {
                editionTypeEnumId: "MetAlternate",
                editionName: "2160p",
                sequenceNum: 2,
                durationMs: 6000000
            })
            make(M + "MediaSeries", {mediaSeriesId: id("LOST"), ...library, seriesName: "HVX Lost"})
            for (const number of [1, 2]) {
                film("PART" + number, 300000)
                const place = {groupText: "1", sequenceText: String(number), sequenceNum: number}
                make(M + "MediaItemSeries", {mediaItemId: id("PART" + number), mediaSeriesId: id("LOST"), ...place})
            }
        })
        kit.doing("BOB", () => {
            for (const name of ["SAM", "DAN"])
                make(M + "MediaShare", {mediaItemId: id("HEAT"), userId: id(name), permissionEnumId: "MshView", fromDate: 0})
        })
    }
})

feature("Videos has films apart from series, and the player is told every version, and of an episode the next", {
    when() {
        return visit("BOB", go => ({
            films: go.json(VIDEOS + "videos", {kind: "film"}).videoList,
            series: go.json(VIDEOS + "seriesList").seriesList,
            seasons: go.json(VIDEOS + "series", {mediaSeriesId: id("LOST")}).seasonList,
            film: watch(go, VIDEOS, "HEAT"),
            episode: watch(go, VIDEOS, "PART1"),
            none: go.post(VIDEOS + "playSource", {id: "HVX_NONE", kind: "video"})
        }))
    },
    then({films, series, seasons, film, episode, none}) {
        names(films) == ["HVX HEAT"] && names(series) == ["HVX Lost"]
        names(seasons[0].episodeList) == ["HVX PART1", "HVX PART2"]
        film.files.map(file => [file.video.height, file.video.codec, file.sound.codec]) ==
            [
                [1080, "avc1.640028", "mp4a.40.2"],
                [2160, "avc1.640028", "mp4a.40.2"]
            ]
        film.files[1].copyUrl.startsWith("/apps/mediaFile?mediaFileId=HVX_HEAT4K") &&
            film.files[1].copyUrl.endsWith("&playable=true")
        film.start == null && !film.about.next && episode.about.next.id == id("PART2")
        none.errorCode == 404 && !none.files
    }
})

feature("a person goes on where they were, by whichever version, and Home has it", {
    when() {
        return visit("BOB", go => {
            const place = {
                id: id("HEAT"),
                kind: "video",
                event: "pause",
                position: 2530,
                fraction: 0.42,
                device: "tv",
                at: Date.now()
            }
            const kept = go.post("Media/place", place)
            const its = go.json(VIDEOS + "video", {mediaItemId: id("HEAT")}).video
            const looks = go.post(VIDEOS + "keepLooks", {
                looksJson: JSON.stringify({size: "large", ground: "pink", startsNext: true})
            })
            return {kept, its, looks, again: watch(go, VIDEOS, "HEAT", {device: "tv"}), home: go.page("Media/Home")}
        })
    },
    then({kept, its, looks, again, home}) {
        kept.revision > 0 && its.percent == 42 && its.start.isAsked && its.start.text == "42:10"
        again.start == 2530 && again.revision == kept.revision
        home.includes("HVX HEAT") && home.includes("You are at 42:10")
        looks.looks.size == "large" && looks.looks.ground == "shadow" && looks.looks.startsNext
    }
})

feature("who manages the library makes a version a video of its own, and takes that back", {
    when() {
        return visit("BOB", go => {
            const its = () => go.json(VIDEOS + "video", {mediaItemId: id("HEAT")}).versionList
            const change = (action, fields) =>
                go.post(VIDEOS + "change", {action, idsJson: JSON.stringify([id("HEAT")]), fieldsJson: JSON.stringify(fields)})
            const {mediaEditionId} = its().find(row => !row.isMain)
            const {partedId, wasHeld} = change("part", {mediaEditionId})
            const apart = [its().length, go.json(VIDEOS + "video", {mediaItemId: partedId}).versionList.length]
            change("join", {partedId, wasHeld})
            return {apart, wasHeld, names: its().map(row => row.name)}
        })
    },
    then({apart, wasHeld, names}) {
        apart == [1, 1] && wasHeld == false
        names == ["This version", "2160p"]
    }
})

feature("a child and a guest watch what was shared with them, each at a place of their own, and see no more of the library", {
    when() {
        const place = {
            id: id("HEAT"),
            kind: "video",
            event: "pause",
            position: 900,
            fraction: 0.15,
            device: "tablet",
            at: Date.now()
        }
        const seen = name =>
            visit(name, go => ({
                thing: go.json(OPEN + "thing", {mediaItemId: id("HEAT")}).thing,
                films: go.json(OPEN + "Videos/videos").videoList,
                kept: go.post(OPEN + "place", place),
                film: watch(go, OPEN + "Videos/", "HEAT"),
                download: go.json(OPEN + "Videos/video", {mediaItemId: id("HEAT")}).versionList.map(row => row.download),
                other: watch(go, OPEN + "Videos/", "PART1"),
                page: go.page(OPEN + "Videos/VideoTui", {mediaItemId: id("HEAT")})
            }))
        return {sam: seen("SAM"), dan: seen("DAN")}
    },
    then({sam, dan}) {
        const told = one => [one.thing.isVideos, one.thing.openPath, names(one.films), one.film.start, one.other.errorCode]
        const wanted = [true, "Videos/VideoDetail?mediaItemId=HVX_HEAT", ["HVX HEAT"], 900, 404]
        told(sam) == wanted
        told(dan) == wanted
        dan.download == [null, null] && dan.film.about.download == null
        dan.page.includes("You are at 15:00") && dan.page.includes("It can be watched in a browser.")
    }
})

feature("a terminal has the films, a series and a video as text", {
    when() {
        return visit("BOB", go => ({
            films: go.page(VIDEOS + "ListTui"),
            series: go.page(VIDEOS + "ListTui", {mediaSeriesId: id("LOST")})
        }))
    },
    then({films, series}) {
        films.includes("HVX HEAT") && !films.includes("HVX PART1")
        series.includes("HVX PART2") && series.includes("Season 1, episode 2")
        /"text":"All series","url":"([^"]*)"/.exec(series)?.[1].includes("mediaSeriesId") == false
    }
})
