// The folders of their own that somebody who leaves a household connected to its media libraries (plan/design-media.md §8; the leaving hook of Apps.js). The files stay
// the person's, and the library has them no more once they are gone (Mantle's MediaPeople.js); so they are asked, for each, whether the library keeps copies. CC0 plus
// patent grant.
const {call} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const PEOPLE = "mantle.media.MediaPeopleServices."
const L = words => ec.l10n.localize(words)
const says = (words, values) => ec.resource.expand(words, "", values)

const foldersIn = organizationPartyId => Array.from(call(PEOPLE + "find#LeavingFolders", {organizationPartyId}).folderList || [])
const textOf = ({libraryName, fileCount, isMany}) =>
    says("A folder of yours in the media library ${libraryName}. Files: ${fileCount}", {libraryName, fileCount}) +
    (isMany
        ? ". " + L("They are too many to copy now: to leave copies, stay and copy them to another folder of the library first")
        : "")
// find#LeavingItems
const items = ({householdPartyId}) =>
    access.inHousehold(householdPartyId, () => ({
        itemList: foldersIn(householdPartyId).map(folder => ({
            itemKey: folder.mediaSourceId,
            title: folder.folderName,
            text: textOf(folder),
            choices: [
                ...(folder.canCopy ? [{key: "copy", text: L("Leave copies in the library")}] : []),
                {key: "none", text: L("Leave no copy")}
            ]
        }))
    }))
// settle#LeavingItems: with no answers an organizer ended their place, and nothing of the person's is copied, as nobody asked them
function settle({householdPartyId, answers}) {
    const chosen = Object.entries(answers || {}).filter(([, choice]) => choice === "copy")
    if (chosen.length)
        access.inHousehold(householdPartyId, () => {
            for (const [mediaSourceId] of chosen)
                call(PEOPLE + "copy#LeavingFolder", {organizationPartyId: householdPartyId, mediaSourceId})
        })
}

;({items, settle})
