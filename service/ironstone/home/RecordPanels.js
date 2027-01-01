// What the roots Chores and Home & Auto answer of the panels of a record that they have, its files, its messages and its place on the map
// (plan/design-home-auto.md §1.3, §11): for the kinds of records of that app alone, and the requests that are named here. Whoever has one of these apps
// and nothing else reaches nothing more by them: any other request is refused, by its name and whatever is sent with it, as those of RecordFiles
// for the drives, whose files are Commons'. Who sees a record, and who changes its files, its services say at every call. CC0 plus patent grant.
const {text} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const FILES = [
    ...["RecordFilesTui", "filesData", "upload", "remove", "download", "downloadZip", "preview", "thumb"],
    ...["versions", "driveDownload", "uploadVersion", "restoreVersion"]
]
// What was said of a record, and who follows it. Not: a message to somebody, a call or a meeting, which are tasks and mail of other apps, and the links to other records
const SAID = [
    ...["ChatterTui", "chatterData", "timeline", "searchUsers", "recordCard", "avatar", "downloadFile", "attachment"],
    ...["logNote", "reply", "react", "unlink", "editEntry", "deleteEntry", "follow", "unfollow", "addFollowers"]
]
// which of them the panel asks for with no record: who can be named in a message, and a face
const PEOPLE = ["searchUsers", "avatar"]
const [REQUEST, WORK] = ["mantle.request.Request", "mantle.work.effort.WorkEffort"]
const capabilitiesHere = () => Array.from(ec.context.get("capabilities") || [])
// Of the requests and tasks of a household the repairs alone: with another, somebody who has this app only would reach what is of Commons
const sees = ids => ec.resource.script("component://mr-mantle/service/mantle/work/HouseholdRepairs.js").sees(ids)
const ONLY = {[REQUEST]: requestId => sees({requestId}), [WORK]: workEffortId => sees({workEffortId})}
// the panel itself is asked for with no record, and shows nothing then
const panelOf =
    (requests, ...entities) =>
    (request, {recordEntity, recordId}) => {
        if (!recordEntity) return !request || (PEOPLE.includes(request) && requests.includes(request))
        if (!entities.includes(recordEntity) || (request && !requests.includes(request))) return false
        return !ONLY[recordEntity] || ONLY[recordEntity](recordId)
    }
const filesOf = (...entities) => panelOf(FILES, ...entities)
const mapOf =
    (...adapterKeys) =>
    (request, {adapterKey}) => {
        const isRead = !request || request === "getConfig"
        const isAsked = adapterKeys.includes(adapterKey) || (isRead && !adapterKey)
        return isAsked && (isRead || request === "storeLocation") && capabilitiesHere().includes("MAINTENANCE_RESOURCE_VIEW")
    }
// by the route of the root, whose panels have the names of their screens there
const ROOTS = {
    Chores: {
        refusal: "That is not shown in Chores",
        panels: {RecordFiles: filesOf("mantle.work.chore.Chore"), LocalMap: mapOf("facility", "asset")}
    },
    HomeAndAuto: {
        refusal: "That is not shown in Home & Auto",
        panels: {
            RecordFiles: filesOf(
                "mantle.facility.Facility",
                "mantle.product.asset.Asset",
                "mantle.product.asset.Container",
                REQUEST,
                WORK
            ),
            Chatter: panelOf(SAID, "mantle.facility.Facility", "mantle.product.asset.Asset", REQUEST, WORK),
            LocalMap: mapOf("facility", "asset")
        }
    }
}
function hold(root) {
    const {refusal, panels} = ROOTS[root]
    const names = Array.from(sri.getScreenUrlInfo().fullPathNameList || [], String)
    const [panel, request, ...more] = names.includes(root) ? names.slice(names.indexOf(root) + 1) : []
    if (!Object.hasOwn(panels, panel)) return
    const given = Object.fromEntries(["recordEntity", "recordId", "adapterKey"].map(name => [name, text(ec.context.get(name))]))
    if (more.length || !panels[panel](request, given)) throw new Error("RECORD_PANEL_UNAVAILABLE: " + ec.l10n.localize(refusal))
}

;({hold})
