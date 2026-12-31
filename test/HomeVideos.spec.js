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

// A sound of a second, 16 kHz mono, loud as speech is
function tone() {
    const rate = 16000
    const bytes = new Uint8Array(44 + rate * 2)
    const view = new DataView(bytes.buffer)
    const text = (at, value) => value.split("").forEach((letter, i) => (bytes[at + i] = letter.charCodeAt(0)))
    text(0, "RIFF")
    view.setUint32(4, 36 + rate * 2, true)
    text(8, "WAVEfmt ")
    view.setUint32(16, 16, true)
    for (const [at, value] of [[20, 1], [22, 1], [32, 2], [34, 16]]) view.setUint16(at, value, true)
    view.setUint32(24, rate, true)
    view.setUint32(28, rate * 2, true)
    text(36, "data")
    view.setUint32(40, rate * 2, true)
    for (let i = 0; i < rate; i++) view.setInt16(44 + i * 2, Math.round(Math.sin((2 * Math.PI * 300 * i) / rate) * 6000), true)
    return bytes
}

feature("what is said in a video is written down for who may show it to a model, asked again as the job runs, and never through a share", {
    requires: ["llm"],
    when() {
        const JOB = "moqui.call.CallFileTranscript"
        const BINDING = "moqui.llm.LlmFeatureBinding"
        const heat = {mediaItemId: id("HEAT")}
        const rowsOf = (entity, condition) => ec.entity.find(entity).condition(condition)
        const bindings = system(() => Array.from(rowsOf(BINDING, {featureId: "transcribe"}).list(), row => row.getMap()))
        const unbind = () => rowsOf(BINDING, {featureId: "transcribe"}).deleteAll()
        // the job is taken by the drain, or here, as its requester
        const ran = fileTranscriptId => {
            const job = () => system(() => rowsOf(JOB, {fileTranscriptId}).one())
            const until = Date.now() + 10000
            while (["CrxPending", "CrxRunning"].includes(job().statusId) && Date.now() < until) {
                const claimed = system(() => call("org.moqui.call.CallTranscriptServices.claim#FileTranscript", {}))
                if (!claimed?.fileTranscriptId) sleep(20)
                else {
                    login(claimed.username, kit.PASSWORD)
                    ec.service.sync().name("org.moqui.call.CallTranscriptServices.run#FileTranscript").parameters(claimed).disableAuthz().call()
                    login("john.doe")
                }
            }
            return job()
        }
        const own = userId => system(() => {
            const row = ec.entity.find(M + "MediaLibrary").condition("mediaLibraryId", id("FILMS")).one()
            row.ownerUserId = userId
            row.update()
        })
        try {
            system(() => {
                // a sound of its own by its name too, which is read with no media helper
                const film = ec.resource.getLocationReference("dbresource://spec/HVX/HEAT.wav")
                film.putBytes(tone())
                const row = ec.entity.find(M + "MediaFile").condition("mediaFileId", id("HEAT")).one()
                row.setAll({path: "HEAT.wav", pathHash: ec.resource.digestText("HEAT.wav")})
                row.versionName = film.getCurrentVersion().versionName
                row.contentTag = ec.resource.getContentAddress(film.location + "#" + row.versionName).tag
                row.update()
                unbind()
                make("moqui.llm.LlmModel", {modelId: id("STT"), llmEndpointId: "local", providerModel: "fake:stt", tier: "fast"})
                make(BINDING, {featureId: "transcribe", modelId: id("STT"), reasoningLevel: "none"})
                make("moqui.security.UserGroup", {userGroupId: id("AI"), description: "HVX Assist"})
                make("moqui.security.UserGroupPermission", {userGroupId: id("AI"), userPermissionId: "AgentUse", fromDate: 0})
                make("moqui.security.UserGroupMember", {userGroupId: id("AI"), userId: id("BOB"), fromDate: 0})
            })
            const shared = [visit("SAM", go => go.post(VIDEOS + "transcribe", heat)), visit("DAN", go => go.post(OPEN + "transcribe", heat))]
            const asked = visit("BOB", go => go.post(VIDEOS + "transcribe", heat)).fileTranscript
            const done = ran(asked.fileTranscriptId)
            const seen = visit("BOB", go => ({
                job: go.json(VIDEOS + "transcriptStatus", heat).fileTranscript,
                other: go.json(VIDEOS + "transcriptStatus", {mediaItemId: id("PART1")}).fileTranscript,
                options: go.json(VIDEOS + "transcriptOptions", {fileTranscriptId: asked.fileTranscriptId}).options
            }))
            // Assist has the words of the job, with no media helper too
            const told = kit.doing("BOB", () =>
                withConf("media@enabled", "false", () =>
                    call("org.moqui.resource.DocumentServices.read#Document", {source: {kind: "media", ...heat}, view: "transcript"})))
            const ofSam = visit("SAM", go => go.json(VIDEOS + "transcriptStatus", {fileTranscriptId: asked.fileTranscriptId}))
            const dropped = visit("BOB", go => go.post(VIDEOS + "discardTranscript", {fileTranscriptId: asked.fileTranscriptId}))
            // the library is somebody else's when the job is run
            const late = system(() => {
                const row = make(JOB, {fileTranscriptId: id("LATE"), userId: id("BOB"), ...heat, fileName: "HVX HEAT", statusId: "CrxPending", requestedDate: new Date(), progress: 0})
                return row.fileTranscriptId
            })
            own(id("SAM"))
            const refused = ran(late)
            return {shared, asked, done, seen, told, ofSam, dropped, refused}
        } finally {
            own(id("BOB"))
            system(() => {
                rowsOf(JOB, {userId: id("BOB")}).deleteAll()
                unbind()
                rowsOf("moqui.llm.LlmModel", {modelId: id("STT")}).deleteAll()
                for (const row of bindings) ec.entity.makeValue(BINDING).setAll(row).create()
            })
        }
    },
    then({shared, asked, done, seen, told, ofSam, dropped, refused}) {
        shared.every(answer => !answer.fileTranscript && (answer.reasonCode == "notFound" || answer.error))
        shared[0].reasonCode == "notFound"
        asked.state == "pending" && asked.fileName == "HVX HEAT" && asked.mediaItemId == id("HEAT")
        done.statusId == "CrxDone" && done.turnCount == 1 && !!done.sourceTag && !done.driveId && !done.path
        done.document.includes("Speaker: Fake transcript of")
        seen.job.state == "done" && !seen.job.document && !seen.other && seen.options.pageName == "HVX HEAT"
        told.reasonCode == null && told.result.parts[0].text.startsWith("0:00 Speaker: Fake transcript of")
        ofSam.reasonCode == "notFound" && !ofSam.fileTranscript
        dropped.discarded == true
        refused.statusId == "CrxFailed" && refused.reasonCode == "notFound" && !refused.document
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
