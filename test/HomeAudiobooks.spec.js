// Audiobooks of HOME's Media (plan/design-media.md §4, §6, §7; screen/Media/Books/Listen.xml, service/ironstone/home/Audiobooks.js): what a page and the player ask for and do, as a person of the household, and
// the answer whether an album is a book. What each may see and change is said by mr-mantle's MediaAudiobooks.spec.js. The library is Bob's own: a book of three hours in three parts that can be read
// too, of which Carol, Sam, a child, and Dan, a guest, have a share; one that is an audiobook alone; and an album that may be one. Run: ./moq test mr-home --spec HomeAudiobooks
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HAB", call, login, signedInAgo})
const {id, make, system, organization, person, joins} = kit
const HOME = id("JONES")
const {visit} = ec.resource.script("component://mr-home/test/HomeWalkLib.js").walk({...kit, login, logout, call, home: HOME})
const M = "mantle.media."
const BOOKS = "Media/Books/"
const OPEN = "Today/MediaOpen/"
const HOUR = 3600000
const EDITION = {mediaEditionId: id("BAY")}
const library = {mediaLibraryId: id("BOBS")}

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            for (const name of ["BOB", "CAROL", "SAM", "DAN"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("DAN", "JONES", "Guest", "GUEST")
            make(M + "MediaLibrary", {...library, libraryName: "HAB Bob's", mediaKindEnumId: "MlkMixed", ownerUserId: id("BOB")})
            const {driveId} = make("moqui.resource.ResourceDrive", {
                driveId: id("DRIVE"),
                driveName: "HAB",
                driveKindEnumId: "RdkShared",
                rootLocation: "dbresource://spec/HAB"
            })
            make(M + "MediaSource", {mediaSourceId: id("BOBS"), ...library, driveId, canWrite: "Y", statusId: "MsoActive"})
            make(M + "MediaCreator", {mediaCreatorId: id("ANN"), ...library, creatorName: "Ann Lee", sortName: "ann lee"})
            const item = (name, itemTypeEnumId, values = {}) => {
                const [mediaItemId, title] = [id(name), "HAB " + name]
                const own = {mediaSourceId: id("BOBS"), addedByUserId: id("BOB"), title, sortTitle: title.toLowerCase()}
                make(M + "MediaItem", {mediaItemId, ...library, ...own, itemTypeEnumId, ...values})
                make(M + "MediaItemCreator", {
                    mediaItemId,
                    mediaCreatorId: id("ANN"),
                    roleEnumId: itemTypeEnumId === "MitBook" ? "McroAuthor" : "McroArtist",
                    sequenceNum: 1
                })
            }
            const file = (name, mediaEditionId, partNum = null) =>
                make(M + "MediaFile", {
                    mediaFileId: id(name),
                    mediaEditionId,
                    mediaSourceId: id("BOBS"),
                    driveId,
                    path: name + ".mp3",
                    pathHash: ec.resource.digestText(name),
                    fileRoleEnumId: "MfrContent",
                    statusId: "MfilPresent",
                    contentType: "audio/mpeg",
                    contentTag: "tag-" + name,
                    partNum
                })
            const heard = (name, titles) => {
                const mediaEditionId = id(name)
                make(M + "MediaEdition", {mediaEditionId, mediaItemId: id(name), editionTypeEnumId: "MetAudiobook", durationMs: titles.length * HOUR})
                for (const [index, title] of titles.entries()) {
                    const {mediaFileId} = file(name + (index + 1), mediaEditionId, index + 1)
                    make(M + "MediaChapter", {mediaEditionId, chapterSeqId: mediaFileId, title, depth: 1, mediaFileId, startMs: 0, endMs: HOUR})
                }
            }
            item("BAY", "MitBook")
            heard("BAY", ["Morning", "Noon", "Evening"])
            make(M + "MediaEdition", {mediaEditionId: id("BAY_READ"), mediaItemId: id("BAY"), editionTypeEnumId: "MetEpub"})
            file("BAY_READ", id("BAY_READ"))
            item("DAY", "MitBook")
            heard("DAY", ["A day"])
            item("TALE", "MitMusicAlbum")
            for (const name of ["TALE1", "TALE2"]) {
                item(name, "MitTrack", {parentItemId: id("TALE"), durationMs: HOUR})
                make(M + "MediaEdition", {mediaEditionId: id(name), mediaItemId: id(name), editionTypeEnumId: "MetOriginal"})
                file(name, id(name))
            }
        })
        kit.doing("BOB", () => {
            for (const name of ["CAROL", "SAM", "DAN"])
                make(M + "MediaShare", {mediaItemId: id("BAY"), userId: id(name), permissionEnumId: "MshView", fromDate: 0})
        })
    }
})
// as the player posts it
const placeAt = (go, root, part, position, more = {}) =>
    go.post(root + "place", {id: id(part), kind: "book", event: "seek", position, moved: "true", device: "d1", at: Date.now(), ...more})

feature("a book has Read and Listen, and its audiobook is given to the player by its parts, with the person's own place", {
    when() {
        const book = (go, name) => go.json(BOOKS + "book", {mediaItemId: id(name)})
        const listen = (go, path, values = EDITION) => go.json(BOOKS + "Listen/" + path, values)
        const carol = visit("CAROL", go => {
            const {editionList} = book(go, "BAY")
            const first = listen(go, "audiobook")
            const started = go.post(BOOKS + "Listen/start", {...EDITION, device: "d1"})
            const source = part => go.post(BOOKS + "Listen/source", {id: id(part)})
            const {revision, start} = source("BAY1")
            const fraction = 1.5 / 3
            placeAt(go, "Media/", "BAY2", 1800, {revision, fraction, speed: 1.5})
            const {book: its} = book(go, "BAY")
            return {
                editions: editionList.map(row => row.readText || row.listenText),
                first: [first.audiobook.openText, first.audiobook.lengthText, first.audiobook.partsText, first.partList[0].download],
                chapters: first.chapterList.map(row => [row.title, row.atText, row.lengthText].join(" ")),
                items: started.itemList.map(({id: own, kind, title, group}) => [own, kind, title, group.id, group.index, group.offset, group.length]),
                line: started.itemList[0].line,
                start,
                next: [source("BAY1").start, source("BAY1").speed, source("BAY2").url.includes("mediaFileId=" + id("BAY2"))],
                now: [its.listenText, its.openId, its.stateText],
                after: listen(go, "audiobook").audiobook,
                going: go.page("Media/Home")
            }
        })
        const bob = visit("BOB", go => {
            const {audiobook, partList} = listen(go, "audiobook")
            const alone = book(go, "DAY").book
            // a book with an audiobook, and one that is an audiobook alone, each once
            const searched = text =>
                Array.from(ec.service.sync().name("ironstone.home.AlbumServices.search#Found").parameters({text, limit: 20}).disableAuthz().call().rows, row => row.title + ": " + row.subtitle)
            const titles = kind => go.json(BOOKS + "books", {kind, from: 0, count: 9}).bookList.map(row => row.title)
            return {
                place: audiobook.placeText,
                download: partList[0].download,
                alone: [alone.openId, alone.listenText, alone.musicLibraryId === id("BOBS")],
                kinds: [titles("read"), titles("listen")],
                searched: ["BAY", "DAY"].map(searched)
            }
        })
        const none = visit("CAROL", go => [listen(go, "audiobook", {mediaEditionId: id("DAY")}), listen(go, "audiobook", {mediaEditionId: "HAB_NONE"})])
        return {carol, bob, none}
    },
    then({carol, bob, none}) {
        carol.editions == ["Read (EPUB)", "Listen, 3 h 0 min"]
        carol.first == ["Listen", "3 h 0 min", "3 parts", null]
        carol.chapters == ["Morning 0:00 1:00:00", "Noon 1:00:00 1:00:00", "Evening 2:00:00 1:00:00"]
        carol.items == ["Morning", "Noon", "Evening"].map((title, n) => [id("BAY" + (n + 1)), "book", title, "book-" + id("BAY"), n, n * 3600, 10800])
        carol.line == "Ann Lee" && carol.start == null
        carol.next == [{id: id("BAY2"), position: 1800}, 1.5, true]
        carol.now == ["Go on listening", null, "50% heard"]
        carol.after.placeText == "You are at 1:30:00, chapter 2: Noon"
        carol.after.leftText == "1 h 0 min left" && carol.after.speedText == "At 1.5 times the speed"
        carol.going.includes("HAB BAY") && carol.going.includes("1 h 0 min left")
        bob.place == "" && bob.download.includes("&download=true")
        bob.alone == [null, "Listen", true]
        bob.kinds == [["HAB BAY"], ["HAB BAY", "HAB DAY"]]
        bob.searched[0] == ["HAB BAY: Book · Ann Lee"] && bob.searched[1] == ["HAB DAY: Book · Ann Lee"]
        none[0].failure == "This book is not available to you." && none[0] == none[1]
    }
})

feature("a bookmark has its time and a note, sent twice it is one, a note that was changed elsewhere stays, and the export has them", {
    when() {
        const carol = visit("CAROL", go => {
            const bookmark = values => go.post(BOOKS + "Listen/bookmark", {id: id("BAY2"), position: 65.5, fraction: 0.35, chapter: "Noon", clientRef: "r1", ...values})
            const [first, again] = [bookmark(), bookmark()]
            const mark = fields => go.post(BOOKS + "mark", {action: "save", mediaBookmarkId: first.id, ...EDITION, fieldsJson: JSON.stringify(fields)})
            const written = mark({note: "The boat", wasList: [{note: ""}]})
            const late = mark({note: "The ship", wasList: [{note: ""}]})
            const {markList} = go.json(BOOKS + "Listen/audiobook", EDITION)
            // the answer to the first note was lost, and the person wrote on
            const noted = (note, sent) => bookmark({position: 70, clientRef: "r2", note, wasListJson: JSON.stringify(sent.map(one => ({note: one})))})
            const typed = [noted("One", []), noted("One two", ["One"]), noted("Three", ["One"])]
            const {id: goneId} = typed[0]
            // finished, it is not where they left it
            placeAt(go, "Media/", "BAY3", 3600, {event: "end", fraction: 1, revision: go.post(BOOKS + "Listen/source", {id: id("BAY1")}).revision})
            const finished = [go.json(BOOKS + "Listen/audiobook", EDITION).audiobook.openText, go.json(BOOKS + "book", {mediaItemId: id("BAY")}).book.listenText]
            go.post(BOOKS + "mark", {action: "remove", mediaBookmarkId: goneId, ...EDITION, fieldsJson: "{}"})
            return {
                finished,
                typed: typed.map(out => [out.id === goneId, out.isChangedElsewhere, out.note]),
                gone: noted("One two", ["One two"]).isRemoved,
                isOne: first.id === again.id,
                written: written.isChangedElsewhere,
                late: [late.isChangedElsewhere, late.note],
                marks: markList.map(row => [row.fileId, row.position, row.timeText, row.note]),
                notes: go.json(BOOKS + "notes", {mediaItemId: id("BAY")}).markdownText,
                tui: go.page(BOOKS + "BookTui", {mediaItemId: id("BAY")})
            }
        })
        return {carol, bob: visit("BOB", go => go.json(BOOKS + "Listen/audiobook", EDITION).markList)}
    },
    then({carol, bob}) {
        carol.isOne && !carol.written
        carol.finished == ["Listen again", "Listen again"]
        carol.typed == [[true, false, "One"], [true, false, "One two"], [true, true, "One two"]] && carol.gone
        carol.late == [true, "The boat"]
        carol.marks == [[id("BAY2"), 65.5, "1:01:06, chapter 2: Noon", "The boat"]]
        carol.notes.includes("- 1:01:06, chapter 2: Noon · ") && carol.notes.includes("The boat")
        carol.tui.includes("Listen, 3 h 0 min") && carol.tui.includes("Evening") && carol.tui.includes("The boat")
        bob == []
    }
})

feature("a guest and a child with a share listen, each with a place of their own, and have no file to save", {
    when() {
        const listens = (name, position) =>
            visit(name, go => {
                const {startId} = go.post(OPEN + "Books/Listen/start", {...EDITION, device: "d1"})
                const {revision} = go.post(OPEN + "Books/Listen/source", {id: id("BAY1")})
                placeAt(go, OPEN, "BAY1", position, {revision, fraction: position / 10800})
                const {audiobook, partList, markList} = go.json(OPEN + "Books/Listen/audiobook", EDITION)
                return [startId, audiobook.placeText, partList[0].download, markList.length]
            })
        return {dan: listens("DAN", 60), sam: listens("SAM", 120)}
    },
    then({dan, sam}) {
        dan == ["book-" + id("BAY"), "You are at 1:00, chapter 1: Morning", null, 0]
        sam == ["book-" + id("BAY"), "You are at 2:00, chapter 1: Morning", null, 0]
    }
})

feature("an album that may be an audiobook is asked about under Problems, what that changes is said before, and it is taken back", {
    when() {
        const of = {...library, mediaItemIds: id("TALE")}
        return visit("BOB", go => {
            const [PROBLEMS, TURN] = ["Media/Libraries/Problems", "Media/Libraries/AudiobookTurn"]
            const count = () => go.json(BOOKS + "books", {search: "TALE", from: 0, count: 9}).itemCount
            const problems = go.page(PROBLEMS, library)
            const asked = go.page(TURN, {...of, answer: "book"})
            const {managedLibraryId} = go.json("Media/Music/album", {mediaItemId: id("TALE")}).album
            const turned = go.post(TURN + "/turn", {...of, answer: "book"})
            const asBook = count()
            // of a book that Carol has notes in
            const noted = go.page(TURN, {...of, mediaItemIds: id("BAY"), answer: "music"})
            const back = () => go.page(TURN, {...of, answer: "book", undoIds: id("TALE")}).includes("you can take this back")
            const isBackable = [back()]
            const undone = go.post(TURN + "/undo", {...of, answer: "book", undoIds: id("TALE")})
            isBackable.push(back())
            const errors = [turned.error, undone.error].filter(Boolean)
            const after = count()
            const music = go.post(PROBLEMS + "/saySpoken", {...library, spokenIds: id("TALE"), answer: "music"})
            const found = ec.service.sync().name("ironstone.home.MediaServices.get#Problems").parameters(library).disableAuthz().call()
            return {problems, asked, noted, isBackable, managedLibraryId, errors: errors.concat(music.error || []), counts: [asBook, after], left: Array.from(found.spokenList).length}
        })
    },
    then({problems, asked, noted, isBackable, managedLibraryId, errors, counts, left}) {
        problems.includes("Albums that may be audiobooks") && problems.includes("By the length of its songs")
        asked.includes("The album is a book from then on, under Books.")
        noted.includes("and their bookmarks and notes, are kept for a day") && noted.includes("One other person has bookmarks or notes in it.")
        isBackable == [true, false]
        managedLibraryId == id("BOBS")
        errors == []
        counts == [1, 0]
        left == 0
    }
})
