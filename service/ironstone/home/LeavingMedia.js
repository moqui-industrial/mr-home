// What somebody who leaves a household has in its Media (plan/design-media.md §8; the leaving hook of Apps.js): the folders of their own that they connected to its
// libraries, and the albums of theirs that it is shown. The files and the albums stay the person's, and the household has them no more once they are gone (Mantle's
// MediaPeople.js); so they are asked, for each, whether a copy stays. CC0 plus patent grant.
const {call} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const PEOPLE = "mantle.media.MediaPeopleServices."
const ALBUM = "album:"
const L = words => ec.l10n.localize(words)
const says = (words, values) => ec.resource.expand(words, "", values)
const NONE = {key: "none", text: "Leave no copy"}

function folderItem({mediaSourceId, folderName, libraryName, fileCount, canCopy, isMany, refusalText}) {
    const why = isMany
        ? L("They are too many to copy now: to leave copies, stay and copy them to another folder of the library first")
        : refusalText
    return {
        itemKey: mediaSourceId,
        title: folderName,
        text: [
            says("A folder of yours in the media library ${libraryName}. Files: ${fileCount}", {libraryName, fileCount}),
            ...(why ? [why] : [])
        ].join(". "),
        choices: [...(canCopy ? [{key: "copy", text: L("Leave copies in the library")}] : []), {...NONE, text: L(NONE.text)}]
    }
}
const albumItem = ({mediaCollectionId, collectionName, itemCount, canCopy}) => ({
    itemKey: ALBUM + mediaCollectionId,
    title: collectionName,
    text: [
        L("You show it to the household, which sees it no more once you left"),
        canCopy
            ? says("A copy is an organizer's, with what it can show the household of its libraries: ${itemCount}", {itemCount})
            : L("A copy could show the household nothing of its libraries, so there is none to leave")
    ].join(". "),
    choices: [...(canCopy ? [{key: "copy", text: L("Leave a copy of the album")}] : []), {...NONE, text: L(NONE.text)}]
})
// find#LeavingItems. A folder with no file left, as after a try that copied all of it, is nothing to ask of
const items = ({householdPartyId: organizationPartyId}) =>
    access.inHousehold(organizationPartyId, () => {
        const {folderList} = call(PEOPLE + "find#LeavingFolders", {organizationPartyId})
        const {albumList} = call(PEOPLE + "find#LeavingAlbums", {organizationPartyId})
        return {
            itemList: [
                ...Array.from(folderList || [])
                    .filter(folder => folder.fileCount > 0)
                    .map(folderItem),
                ...Array.from(albumList || [], albumItem)
            ]
        }
    })
// settle#LeavingItems: with no answers an organizer ended their place, and nothing of the person's is copied, as nobody asked them. The albums last, as copies of
// files are what may fail
function settle({householdPartyId: organizationPartyId, answers}) {
    const chosen = Object.entries(answers || {})
        .filter(([, choice]) => choice === "copy")
        .map(([key]) => key)
    if (!chosen.length) return
    const isAlbum = key => key.startsWith(ALBUM)
    access.inHousehold(organizationPartyId, () => {
        const copies = [
            ...chosen.filter(key => !isAlbum(key)).map(mediaSourceId => ["copy#LeavingFolder", {mediaSourceId}]),
            ...chosen.filter(isAlbum).map(key => ["copy#LeavingAlbum", {mediaCollectionId: key.slice(ALBUM.length)}])
        ]
        for (const [service, target] of copies) {
            ec.service
                .sync()
                .name(PEOPLE + service)
                .parameters({organizationPartyId, ...target})
                .call()
            // why it failed is said by then, and thrown on it would be said again
            if (ec.message.hasError()) return
        }
    })
}

;({items, settle})
