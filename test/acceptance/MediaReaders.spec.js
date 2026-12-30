// Books for the walks MediaReaderWalk and MediaProgressWalk of test/acceptance/client, in the Jones household of JonesHousehold.spec.js: the library of the household, of which Bob adds the books and Carol
// and the child Sam read them; Dan, a guest, has one of them by a share. "The Long Lane" is an ordinary book, by an EPUB and a PDF. "A Stranger" is a file that somebody got somewhere: it has scripts, a form,
// pictures of an address outside, a file whose name leads out of the book, and a chapter that is small in the file and large when it is unpacked.
// Run with a walk: ./moq accept mr-home --spec MediaReaderWalk
const {id, make, change, system, person, joins, doing} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HHW", call, login, signedInAgo})
const {epub, pdf} = ec.resource.script("component://mr-mantle/test/media/MadeBooks.js")
const M = "mantle.media."
const DISK = "dbresource://spec/HHWBooks"
const words = (name, count) =>
    `<h1>${name}</h1>` + Array.from({length: count}, (_, n) => `<p>${name}, line ${n + 1}: it rained on the lane, and the water stood in the gate of the yard until the evening.</p>`).join("")
const LANE = {
    title: "The Long Lane",
    authors: ["Ann Lee"],
    series: "Lanes",
    place: 1,
    description: "A walk in the rain.",
    hasCover: true,
    chapters: {"The Gate": words("The Gate", 60), "The Water": words("The Water", 60) + "<p>Nobody saw the heron.</p>", "The End": words("The End", 30)}
}
spec({
    dependsOn: ["JonesHousehold"],
    setupSpec() {
        system(() => {
            epub(DISK + "/lane.epub", LANE)
            pdf(DISK + "/lane.pdf", {title: "The Long Lane", author: "Ann Lee", words: "The lane of the paper book"})
            epub(DISK + "/stranger.epub", {
                title: "A Stranger",
                chapters: {
                    Door: `<h1 onclick="document.title = 'ran'">Door</h1><p>A stranger came to the door.</p><script>document.title = "ran"</script><img src="https://pictures.example.invalid/door.png" alt="the door"/>
                        <form action="https://forms.example.invalid/take"><input name="word" value="x"/><button>Send</button></form><p>A lantern stood beside it.</p>`,
                    Cellar: `<p>${" stone".repeat(1500000)}</p>`,
                    Garden: "<h1>Garden</h1><p>In the garden it was quiet.</p>"
                },
                more: {"../../x": "not of the book"}
            })
        })
        system(() => {
            person("SAM", true)
            change("mantle.party.Person", {partyId: id("SAM"), firstName: "Sam"})
            change("moqui.security.UserAccount", {userId: id("SAM"), userFullName: "Sam Jones"})
            joins("SAM", "JONES", "Child", "CHILD")
            const library = {mediaLibraryId: id("BOOKS")}
            make(M + "MediaLibrary", {...library, libraryName: "Books at home", mediaKindEnumId: "MlkBooks", organizationPartyId: id("JONES")})
            for (const [name, permissionEnumId] of [["BOB", "MshManage"], ["CAROL", "MshView"], ["SAM", "MshView"]])
                make(M + "MediaShare", {...library, userId: id(name), permissionEnumId, fromDate: 0})
            const {driveId} = make("moqui.resource.ResourceDrive", {driveId: id("BOOKS"), driveName: "HHW Books", driveKindEnumId: "RdkShared", rootLocation: DISK})
            make(M + "MediaSource", {mediaSourceId: id("BOOKS"), ...library, driveId, canWrite: "N", statusId: "MsoActive"})
            call("mantle.media.MediaWorkServices.run#MediaScan", {mediaSourceId: id("BOOKS")})
            for (let n = 0; n < 5; n++) call("mantle.media.MediaWorkServices.drain#MediaWork", {})
        })
        const [lane] = Array.from(ec.entity.find(M + "MediaItem").condition({mediaLibraryId: id("BOOKS"), title: "The Long Lane"}).disableAuthz().list())
        const {error} = doing("BOB", () => {
            ec.resource.script("component://mr-mantle/service/mantle/Access.js").enterHousehold(id("JONES"))
            return call(M + "MediaAccessServices.share#Media", {mediaItemId: lane.mediaItemId, userId: id("DAN"), permissionEnumId: "MshView"})
        })
        if (error) throw new Error(error)
        // Bob read an earlier edition of it, of which no word and no place is in this one
        const [edition] = Array.from(ec.entity.find(M + "MediaEdition").condition({mediaItemId: lane.mediaItemId, editionTypeEnumId: "MetEpub"}).disableAuthz().list())
        doing("BOB", () => {
            ec.resource.script("component://mr-mantle/service/mantle/Access.js").enterHousehold(id("JONES"))
            return call(M + "MediaProgressServices.save#MediaProgress", {
                mediaEditionId: edition.mediaEditionId,
                locator: {cfi: "epubcfi(/6/40!/4/2)", memberPath: "chapter19.xhtml"},
                quoteText: "Words of the earlier edition",
                structureTag: "an-earlier-edition",
                fraction: 0.4,
                isMoved: true,
                deviceKey: "an-old-tablet"
            })
        })
    }
})
feature("the library has the two books, one of them by an EPUB and a PDF", {
    expect() {
        const items = Array.from(ec.entity.find(M + "MediaItem").condition({mediaLibraryId: id("BOOKS")}).orderBy("title").disableAuthz().list())
        items.map(row => row.title) == ["A Stranger", "The Long Lane"]
        ec.entity.find(M + "MediaEdition").condition({mediaItemId: items[1].mediaItemId}).disableAuthz().count() == 2
    }
})
