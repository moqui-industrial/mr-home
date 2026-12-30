// Sound for the walk MediaPlayerWalk of test/acceptance/client, in the Jones household of JonesHousehold.spec.js: Bob's own music, an album of two songs, and an audiobook of three parts of 40 seconds each, of which
// Dan, a guest, has a share. The files are a quiet tone, made here. Run with the walk: ./moq accept mr-home --spec MediaPlayerWalk
const {id, make, system, doing} = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HHW", call, login, signedInAgo})
const M = "mantle.media."
const DISK = "dbresource://spec/HHWSound"
const [RATE, SECONDS] = [8000, 40]
// a WAV of 8 bits
function tone() {
    const count = RATE * SECONDS
    const little = (value, size) => Array.from({length: size}, (_, n) => Math.floor(value / 256 ** n) % 256)
    const letters = text => Array.from(text, letter => letter.charCodeAt(0))
    const head = [...letters("RIFF"), ...little(36 + count, 4), ...letters("WAVEfmt "), ...little(16, 4), ...little(1, 2), ...little(1, 2)]
    head.push(...little(RATE, 4), ...little(RATE, 4), ...little(1, 2), ...little(8, 2), ...letters("data"), ...little(count, 4))
    const bytes = new Uint8Array(head.length + count)
    bytes.set(head)
    for (let n = 0; n < count; n++) bytes[head.length + n] = 128 + 8 * Math.sin(n / 3)
    return bytes
}
spec({
    dependsOn: ["JonesHousehold"],
    setupSpec() {
        const sound = tone()
        const paths = ["Ann Lee/The Bay/1 Morning.wav", "Ann Lee/The Bay/2 Noon.wav", "Ann Lee/The Bay/3 Evening.wav", "Bo/Lake/1 Rain.wav", "Bo/Lake/2 Snow.wav"]
        system(() => {
            for (const path of paths) ec.resource.getLocationReference(DISK + "/" + path).putBytes(sound)
            const {driveId} = make("moqui.resource.ResourceDrive", {driveId: id("SOUND"), driveName: "HHW Sound", driveKindEnumId: "RdkShared", rootLocation: DISK})
            for (const [name, mediaKindEnumId, path] of [["HEARD", "MlkBooks", "Ann Lee"], ["SONGS", "MlkMusic", "Bo"]]) {
                const library = {mediaLibraryId: id(name)}
                make(M + "MediaLibrary", {...library, libraryName: "HHW " + name, mediaKindEnumId, ownerUserId: id("BOB")})
                make(M + "MediaSource", {mediaSourceId: id(name), ...library, driveId, path, canWrite: "N", statusId: "MsoActive"})
                call("mantle.media.MediaWorkServices.run#MediaScan", {mediaSourceId: id(name)})
            }
            for (let n = 0; n < 5; n++) call("mantle.media.MediaWorkServices.drain#MediaWork", {})
            // a server without the media helper knows no length of a WAV
            const editions = Array.from(ec.entity.find(M + "MediaFile").condition({mediaSourceId: id("HEARD")}).list())
            for (const {mediaEditionId, mediaFileId} of editions) {
                ec.entity.find(M + "MediaChapter").condition({mediaFileId}).deleteAll()
                make(M + "MediaChapter", {mediaEditionId, chapterSeqId: mediaFileId + "_0001", mediaFileId, depth: 1, startMs: 0, endMs: SECONDS * 1000})
            }
        })
        const [bay] = Array.from(ec.entity.find(M + "MediaItem").condition({mediaLibraryId: id("HEARD"), itemTypeEnumId: "MitBook"}).disableAuthz().list())
        doing("BOB", () => make(M + "MediaShare", {mediaItemId: bay.mediaItemId, userId: id("DAN"), permissionEnumId: "MshView", fromDate: 0}))
    }
})

feature("the sound of the walks is there", {
    expect() {
        const items = Array.from(ec.entity.find(M + "MediaItem").condition({mediaSourceId: id("HEARD")}).disableAuthz().list(), row => row.title)
        items == ["The Bay"]
    }
})
