// Bob Jones has the name and the words of an album, and of a playlist, open to change while another tab of his gives it a new name: what he
// changed alone is saved, and what was saved in the same field meanwhile is told before his takes its place. The people are
// JonesHousehold.spec.js's.
// Run: ./moq accept mr-home --spec ChangedMeanwhile
const {open, pages, shows} = (0, eval)(files.read("test/acceptance/client/HomeShellLib.js"))
const KINDS = {
    album: {
        address: "/qapps/Media/Collections/CollectionDetail",
        more: "More",
        entry: "Name, words and order",
        fields: ["albumName", "albumDescription"]
    },
    playlist: {
        address: "/qapps/Media/Music/PlaylistDetail",
        more: "More to do with it",
        entry: "Change the name",
        fields: ["playlistName", "playlistDescription"]
    }
}
const TOLD = "Somebody changed this meanwhile. It is now: Theirs. Save again to have yours."
let bob, other

// the other tab makes one of a kind, and changes its name
const ALBUMS = "Media/Collections/"
const SONGS = "Media/Music/"
const acts = {
    album: {
        make: name =>
            other.post(ALBUMS + "changeAlbum", {action: "create", fieldsJson: JSON.stringify({collectionName: name})}).albumId,
        rename: (albumId, name) =>
            other.post(ALBUMS + "changeAlbum", {action: "update", albumId, fieldsJson: JSON.stringify({collectionName: name})}),
        read: mediaCollectionId => {
            const {name, description} = other.get(ALBUMS + "thing", {mediaCollectionId}).thing
            return name + ": " + description
        }
    },
    playlist: {
        make: title =>
            other.post(SONGS + "change", {action: "createPlaylist", idsJson: "[]", fieldsJson: JSON.stringify({title})})
                .mediaCollectionId,
        rename: (mediaCollectionId, title) =>
            other.post(SONGS + "change", {
                action: "updatePlaylist",
                idsJson: "[]",
                fieldsJson: JSON.stringify({mediaCollectionId, title})
            }),
        read: mediaCollectionId => {
            const {title, description} = other.get(SONGS + "playlist", {mediaCollectionId}).playlist
            return title + ": " + description
        }
    }
}
const save = () => bob.locator(".q-dialog").getByRole("button", {name: "Save", exact: true}).click()
const closed = () => bob.waitFor(() => !document.querySelector(".q-dialog form"))

spec({
    setupSpec() {
        needsFixtures("the Jones household")
        other = pages("HHS_BOB", "HHS_JONES")
        bob = open("HHS_BOB")
        bob.allowProblems(/userPhoto\?userId=/)
    },
    cleanupSpec() {
        bob.close()
    }
})

feature("words are saved with the name that somebody gave meanwhile, and a name over theirs only when it is saved again", {
    when() {
        const walk = kind => {
            const {address, more, entry, fields} = KINDS[kind]
            const {make, rename, read} = acts[kind]
            const mediaCollectionId = make("Before")
            bob.goto(address + "?householdPartyId=HHS_JONES&mediaCollectionId=" + mediaCollectionId)
            shows(bob, "Before")
            const edit = () => {
                bob.getByRole("button", {name: more, exact: true}).last().click()
                bob.getByText(entry).first().click()
                bob.locator(`[name=${fields[0]}]`).waitFor()
            }
            edit()
            bob.fill(`[name=${fields[1]}]`, "By the lake")
            rename(mediaCollectionId, "Since")
            save()
            closed()
            const words = read(mediaCollectionId)
            shows(bob, "Since")
            edit()
            bob.fill(`[name=${fields[0]}]`, "Mine")
            rename(mediaCollectionId, "Theirs")
            save()
            shows(bob, TOLD)
            const kept = read(mediaCollectionId)
            save()
            closed()
            return [words, kept, read(mediaCollectionId)].join(" | ")
        }
        return {album: walk("album"), playlist: walk("playlist")}
    },
    then({album, playlist}) {
        album == "Since: By the lake | Theirs: By the lake | Mine: By the lake"
        playlist == album
    }
})
