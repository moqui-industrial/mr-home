// Books of HOME's Media (plan/design-media.md §1, §3, §6; screen/Media/Books.xml, service/ironstone/home/Books.js): what a page asks for and does, what the reader is opened with, and the parts of a book that it is
// sent, as a person of the household. What each may see and change is said by mr-mantle's MediaBooks.spec.js. The library is Bob's own, of which Carol has one book; Sam, a child, has none, and Dan, a
// guest, who has no Media, a shelf. Run: ./moq test mr-home --spec HomeBooks
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HBK", call, login, signedInAgo})
const {id, make, system, organization, person, joins} = kit
const HOME = id("JONES")
const {visit} = ec.resource.script("component://mr-home/test/HomeWalkLib.js").walk({...kit, login, logout, call, home: HOME})
const {epub, pdf} = ec.resource.script("component://mr-mantle/test/media/MadeBooks.js")
const M = "mantle.media."
const BOOKS = "Media/Books/"
const OPEN = "Today/MediaOpen/"
const ROOT = "runtime://tmp/spec-home-books"
const at = {}
// a note whose lines would each be a sign of Markdown
const NOTE = "Wet *here*\n# One\n- two\n    three\n4. four\n---"
const titles = list => Array.from(list || [], row => row.title)
const DISK = "disk://homebooks/"
const tagOf = path => ec.resource.getContentAddress(DISK + path).tag
// a part of a book, as the page's fetch asks for it
const partOf = (go, file, part, more = {}) => go.json("mediaBook", {...file, part, ...more})

spec({
    stepwise: true,
    setupSpec() {
        setConf("resource-facade/disk-root[homebooks]@path", ec.factory.getRuntimePath() + "/tmp/spec-home-books")
        epub(ROOT + "/lane.epub", {title: "HBK Lane", chapters: {One: "<h1>One</h1><p>It rained &amp; rained.</p>", Two: "<p>The end.</p>"}})
        pdf(ROOT + "/lane.pdf", {title: "Lane"})
        epub(ROOT + "/water.epub", {title: "HBK Water"})
        system(() => {
            organization("JONES", true)
            for (const name of ["BOB", "CAROL", "SAM", "DAN"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("DAN", "JONES", "Guest", "GUEST")
            const library = {mediaLibraryId: id("BOBS")}
            make(M + "MediaLibrary", {...library, libraryName: "HBK Bob's", mediaKindEnumId: "MlkBooks", ownerUserId: id("BOB")})
            const {driveId} = make("moqui.resource.ResourceDrive", {
                driveId: id("DRIVE"),
                driveName: "HBK",
                driveKindEnumId: "RdkShared",
                rootLocation: DISK
            })
            make(M + "MediaSource", {mediaSourceId: id("BOBS"), ...library, driveId, canWrite: "Y", statusId: "MsoActive"})
            make(M + "MediaCreator", {mediaCreatorId: id("ANN"), ...library, creatorName: "Ann Lee", sortName: "ann lee"})
            const book = (name, values) => {
                const mediaItemId = id(name)
                const own = {mediaSourceId: id("BOBS"), addedByUserId: id("BOB"), title: values.title, sortTitle: values.title.toLowerCase()}
                make(M + "MediaItem", {mediaItemId, ...library, ...own, itemTypeEnumId: "MitBook", ...values})
                make(M + "MediaItemCreator", {mediaItemId, mediaCreatorId: id("ANN"), roleEnumId: "McroAuthor", sequenceNum: 1})
            }
            const edition = (name, type, path, contentType) => {
                const [mediaEditionId, mediaItemId] = [id(name + "_" + type), id(name)]
                make(M + "MediaEdition", {mediaEditionId, mediaItemId, editionTypeEnumId: "Met" + type, languageTag: "en"})
                make(M + "MediaFile", {
                    mediaFileId: mediaEditionId,
                    mediaEditionId,
                    mediaSourceId: id("BOBS"),
                    driveId,
                    path,
                    pathHash: ec.resource.digestText(path),
                    fileRoleEnumId: "MfrContent",
                    statusId: "MfilPresent",
                    contentType,
                    contentTag: tagOf(path)
                })
            }
            book("LANE", {title: "HBK Lane", releaseYear: 1999})
            edition("LANE", "Epub", "lane.epub", "application/epub+zip")
            edition("LANE", "Pdf", "lane.pdf", "application/pdf")
            book("WATER", {title: "HBK Water"})
            edition("WATER", "Epub", "water.epub", "application/epub+zip")
        })
        kit.doing("BOB", () =>
            make(M + "MediaShare", {mediaItemId: id("LANE"), userId: id("CAROL"), permissionEnumId: "MshView", fromDate: 0})
        )
    },
    cleanupSpec() {
        ec.resource.makeChangeSet("runtime://tmp").delete("spec-home-books").commit(null)
    }
})

feature("Books has the books and authors of who asks, and says of a book of others what it says of none", {
    when() {
        const asked = who =>
            visit(who, go => ({
                books: titles(go.json(BOOKS + "books", {from: 0, count: 10}).bookList),
                authors: Array.from(go.json(BOOKS + "authors", {from: 0, count: 10}).rowList, row => row.title + ": " + row.aboutText),
                lane: go.json(BOOKS + "book", {mediaItemId: id("LANE")}),
                water: go.json(BOOKS + "book", {mediaItemId: id("WATER")}),
                none: go.json(BOOKS + "book", {mediaItemId: "HBK_NONE"})
            }))
        return {bob: asked("BOB"), carol: asked("CAROL"), sam: asked("SAM")}
    },
    then({bob, carol, sam}) {
        bob.books == ["HBK Lane", "HBK Water"] && bob.authors == ["Ann Lee: 2 books"]
        bob.lane.editionList.map(row => [row.readText, row.aboutText]) == [["Read (EPUB)", "English"], ["Read (PDF)", "English"]]
        bob.lane.book.openText == "Read" && bob.lane.book.mayChange && bob.lane.book.mayShare && !!bob.lane.editionList[0].download
        carol.books == ["HBK Lane"] && carol.authors == ["Ann Lee: 1 book"]
        !carol.lane.book.mayChange && !carol.lane.book.mayShare && carol.lane.book.libraryName == null && !carol.lane.editionList[0].download
        carol.water.failure == "This book is not available to you." && carol.water == carol.none
        sam.books == [] && sam.authors == [] && sam.lane == sam.none
    }
})

feature("the reader is opened with the person's own place and marks, and a book is sent by its parts", {
    when() {
        const opened = (go, more = {}) => go.post(BOOKS + "open", {mediaItemId: id("LANE"), device: "d1", ...more})
        const carol = visit("CAROL", go => {
            const {mediaEditionId, format, file, start, revision} = opened(go)
            const {structureTag, title} = partOf(go, file, "package")
            const place = {cfi: "epubcfi(/6/2!/4/4)", memberPath: "c0.xhtml", structureTag, fraction: 0.4, text: "It rained"}
            const saved = go.post("Media/place", {mediaEditionId, ...place, moved: "true", revision, device: "d1", at: Date.now()})
            const fields = {ref: "r1", ...place, color: "yellow", note: NOTE, chapter: "One"}
            const post = (action, values) => go.post(BOOKS + "mark", {action, mediaEditionId, fieldsJson: JSON.stringify(values)})
            const [first, again] = [post("save", fields), post("save", fields)]
            // one whose answer never came is taken away by the page's own key of it
            post("save", {...fields, ref: "r2"})
            post("remove", {ref: "r2"})
            const {book, editionList} = go.json(BOOKS + "book", {mediaItemId: id("LANE")})
            return {
                format,
                start,
                title,
                isSaved: saved.revision > 0,
                isOne: first.id === again.id,
                next: opened(go),
                line: [book.openText, editionList[0].placeText, book.stateText],
                notes: go.json(BOOKS + "notes").markdownText,
                old: partOf(go, {...file, revision: "0"}, "package").errorCode,
                other: partOf(go, file, "nothing").errorCode,
                headers: go.headers(
                    "mediaBook",
                    {...file, part: "member", memberPath: "c0.xhtml"},
                    "Content-Security-Policy",
                    "X-Content-Type-Options",
                    "Cache-Control"
                ),
                file
            }
        })
        const bob = visit("BOB", go => {
            const {start, highlightList} = opened(go)
            return {start, highlightList, notes: go.json(BOOKS + "notes").markdownText, state: go.json(BOOKS + "book", {mediaItemId: id("LANE")}).book.stateText}
        })
        return {carol, bob, sam: visit("SAM", go => [partOf(go, carol.file, "package").errorCode, !!opened(go).failure])}
    },
    then({carol, bob, sam}) {
        carol.format == "epub" && carol.start == null && carol.title == "HBK Lane" && carol.isSaved && carol.isOne
        carol.next.start.locator.cfi == "epubcfi(/6/2!/4/4)" && carol.next.start.fraction == 0.4
        carol.next.highlightList.map(mark => [mark.text, mark.note, mark.color]) == [["It rained", NOTE, "yellow"]]
        carol.line == ["Go on reading", "You are at 40%", "40% read"]
        carol.notes.includes("## HBK Lane, by Ann Lee\n") && carol.notes.includes("> It rained")
        carol.notes.includes("  Wet \\*here\\*  \n  \\# One  \n  \\- two  \n  \u00a0\u00a0\u00a0\u00a0three  \n  4\\. four  \n  \\---")
        ["sandbox;", "default-src 'none'", "form-action 'none'"].every(part => carol.headers[0].includes(part)) && !carol.headers[0].includes("allow-")
        carol.headers.slice(1) == ["nosniff", "private, no-store"]
        carol.old == 409 && carol.other == 404
        bob.start == null && bob.highlightList == [] && bob.state == "" && !bob.notes.includes("rained")
        sam == [404, true]
    }
})

feature("a person corrects a book, gives it stars and has a shelf, whose share says nothing of photos", {
    when() {
        const words = ec.resource.script("component://mr-home/service/ironstone/home/BookWords.js").OF_BOOKS
        const albums = ec.resource.getLocationText("component://mr-home/service/ironstone/home/Albums.js", false)
        const ids = (...names) => JSON.stringify(names.map(name => id(name)))
        const bob = visit("BOB", go => {
            const change = (action, idsJson, fields = {}) => go.post(BOOKS + "change", {action, idsJson, fieldsJson: JSON.stringify(fields)})
            const lane = () => go.json(BOOKS + "book", {mediaItemId: id("LANE")}).book
            const {undoList} = change("correct", ids("LANE"), {title: "HBK Road", seriesName: "Lanes", seriesText: "1"})
            const corrected = [lane().title, lane().seriesLine]
            change("takeBack", "[]", {undoList})
            change("rate", ids("LANE"), {rating: 4})
            const {mediaCollectionId} = change("createShelf", ids("LANE", "WATER"), {title: "HBK To read"})
            at.shelf = mediaCollectionId
            const wordsOf = parameters =>
                Array.from(ec.service.sync().name("ironstone.home.AlbumServices.get#ShareWords").parameters(parameters).disableAuthz().call().lineList)
            const lines = [{mediaCollectionId}, {mediaLibraryId: id("BOBS")}, {mediaItemId: id("LANE")}]
                .flatMap(target => [id("DAN"), id("SAM"), "household"].map(whom => ({...target, whom})))
                .flatMap(target => [
                    {...target, permissionEnumId: "MshView"},
                    {...target, permissionEnumId: "MshView", mayDownload: "Y"},
                    {...target, permissionEnumId: target.mediaItemId ? "MshView" : "MshContribute", mayDownload: "Y", showLocation: "Y"}
                ])
                .flatMap(wordsOf)
            go.post("Media/Share/Body/share", {mediaCollectionId, whom: id("DAN"), permissionEnumId: "MshView"})
            return {
                corrected,
                back: [lane().title, lane().seriesLine, lane().rating],
                wrong: lines.filter(line => !line || /\b(photos?|videos?|camera|albums?|taken|songs?)\b/i.test(line)),
                private: lines.some(line => line.startsWith("Nobody is told what they read")),
                carries: lines.some(line => line.startsWith("PDF and EPUB files are given as they are"))
            }
        })
        return {bob, unknown: Object.keys(words).filter(line => !albums.includes(`"${line}"`))}
    },
    then({bob, unknown}) {
        bob.corrected == ["HBK Road", "Lanes, book 1"] && bob.back == ["HBK Lane", "", 4]
        bob.wrong == [] && bob.private && bob.carries
        unknown == []
    }
})

feature("a guest who has no Media reads a book of a shelf that was shared, and keeps a place", {
    when() {
        const mediaCollectionId = at.shelf
        return visit("DAN", go => {
            const {mediaEditionId, file, revision} = go.post(OPEN + "Books/open", {mediaItemId: id("LANE"), device: "d2"})
            const place = {cfi: "epubcfi(/6/4!/4/2)", memberPath: "c1.xhtml", fraction: 0.5, moved: "true", revision, device: "d2", at: Date.now()}
            go.post(OPEN + "place", {mediaEditionId, ...place})
            return {
                things: Array.from(go.json(OPEN + "shared").thingList, row => row.kindText + " " + row.name),
                thing: go.json(OPEN + "thing", {mediaCollectionId}).thing,
                books: titles(go.json(OPEN + "Books/shelf", {mediaCollectionId}).bookList),
                title: partOf(go, file, "package").title,
                state: go.json(OPEN + "Books/book", {mediaItemId: id("LANE")}).book.stateText,
                mayMake: go.json(OPEN + "Books/choices").mayMake
            }
        })
    },
    then({things, thing, books, title, state, mayMake}) {
        things == ["Bookshelf HBK To read"]
        thing.isBooks && !thing.url && thing.openPath.startsWith("Books/ShelfDetail?")
        books == ["HBK Lane", "HBK Water"] && title == "HBK Lane" && state == "50% read" && !mayMake
    }
})

feature("a terminal has Books, a book, a shelf and the text of an EPUB", {
    when() {
        return visit("CAROL", go => ({
            // narrowed to an author
            list: go.page(BOOKS + "ListTui", {author: id("ANN")}),
            book: go.page(BOOKS + "BookTui", {mediaItemId: id("LANE")}),
            text: go.page(BOOKS + "ReadTui", {mediaItemId: id("LANE")}),
            shelf: go.page(BOOKS + "ShelfTui", {mediaCollectionId: at.shelf})
        }))
    },
    then({list, book, text, shelf}) {
        list.includes("HBK Lane") && !list.includes("HBK Water")
        // the ways to the authors, the series and the shelves leave the author behind
        !list.includes("author=" + id("ANN"))
        book.includes("Read (EPUB)") && book.includes("Only you see this") && book.includes("It rained")
        text.includes("Part 1 of 2") && text.includes("It rained & rained.")
        shelf.includes("This shelf is not available to you.")
    }
})

feature("two books of one title and author in two folders are asked about under Problems, and are one after that is said", {
    when() {
        const library = {mediaLibraryId: id("TWICE")}
        system(() => {
            make(M + "MediaLibrary", {...library, libraryName: "HBK Twice", mediaKindEnumId: "MlkBooks", ownerUserId: id("BOB")})
            make(M + "MediaSource", {mediaSourceId: id("TWICE"), ...library, driveId: id("DRIVE"), canWrite: "Y", statusId: "MsoActive"})
            make(M + "MediaCreator", {mediaCreatorId: id("BO"), ...library, creatorName: "Bo Moe", sortName: "bo moe"})
            for (const [name, type, path] of [["GATE1", "Epub", "one/gate.epub"], ["GATE2", "Pdf", "two/gate.pdf"]]) {
                const [mediaItemId, mediaEditionId] = [id(name), id(name)]
                make(M + "MediaItem", {mediaItemId, ...library, mediaSourceId: id("TWICE"), addedByUserId: id("BOB"), title: "HBK Gate", sortTitle: "hbk gate", itemTypeEnumId: "MitBook"})
                make(M + "MediaItemCreator", {mediaItemId, mediaCreatorId: id("BO"), roleEnumId: "McroAuthor", sequenceNum: 1})
                make(M + "MediaEdition", {mediaEditionId, mediaItemId, editionTypeEnumId: "Met" + type})
                make(M + "MediaFile", {
                    mediaFileId: mediaEditionId,
                    mediaEditionId,
                    mediaSourceId: id("TWICE"),
                    driveId: id("DRIVE"),
                    path,
                    pathHash: ec.resource.digestText(path),
                    fileRoleEnumId: "MfrContent",
                    statusId: "MfilPresent",
                    contentTag: "tag-" + name
                })
            }
        })
        const out = visit("BOB", go => {
            const PAGE = "Media/Libraries/Problems"
            for (const name of ["GATE1", "GATE2"])
                go.post(BOOKS + "mark", {action: "save", mediaEditionId: id(name), fieldsJson: JSON.stringify({ref: name, pageNumber: 1, cfi: "epubcfi(/6/2!/4/2)", memberPath: "c0.xhtml"})})
            const headings = go.json(BOOKS + "notes").markdownText.split("\n").filter(line => line.startsWith("## HBK Gate"))
            const page = go.page(PAGE, library)
            const found = ec.service.sync().name("ironstone.home.MediaServices.get#Problems").parameters(library).disableAuthz().call()
            const [asked] = Array.from(found.bookList || [])
            const said = go.post(PAGE + "/sayBooks", {...library, pairKeys: asked.pairKey, answer: "same"})
            const counted = () => Number(ec.entity.find(M + "MediaItem").condition({...library, removedDate: null}).disableAuthz().useCache(false).count())
            return {asked, headings, page, error: said.error || null, left: counted(), after: go.page(PAGE, library)}
        })
        // two of one kind and language, for who sees the names of files and for who does not
        const change = (name, values) =>
            system(() => ec.entity.find(M + "MediaEdition").condition({mediaEditionId: id(name)}).updateAll(values))
        for (const name of ["GATE1", "GATE2"]) change(name, {editionTypeEnumId: "MetEpub"})
        const {mediaItemId} = system(() => ec.entity.find(M + "MediaItem").condition({...library, removedDate: null}).one())
        kit.doing("BOB", () =>
            make(M + "MediaShare", {mediaItemId, userId: id("CAROL"), permissionEnumId: "MshView", fromDate: 0})
        )
        const read = who => visit(who, go => go.json(BOOKS + "book", {mediaItemId}).editionList.map(row => row.readText))
        const [named, numbered] = [read("BOB"), read("CAROL")]
        change("GATE1", {publishedYear: 1999})
        change("GATE2", {publishedYear: 2004})
        return {...out, named, numbered, dated: read("CAROL")}
    },
    then({asked, headings, page, error, left, after, named, dated, numbered}) {
        named == ["Read (EPUB, gate.epub)", "Read (EPUB, gate.pdf)"]
        numbered == ["Read (EPUB 1)", "Read (EPUB 2)"]
        dated == ["Read (EPUB, 1999)", "Read (EPUB, 2004)"]
        headings == ["## HBK Gate, by Bo Moe", "## HBK Gate, by Bo Moe"]
        asked.title == "HBK Gate · Bo Moe" && [asked.path, asked.otherPath].sort() == ["one/gate.epub", "two/gate.pdf"]
        page.includes("Books that may be the same") && page.includes("two/gate.pdf")
        error == null && left == 1 && !after.includes("Books that may be the same")
    }
})
