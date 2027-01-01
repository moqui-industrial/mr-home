// What the roots Chores and Home & Auto answer of the panels of a record that they have, its files and its place on the map
// (plan/design-home-auto.md §1.3, §11): for the kinds of records of that app alone, and the requests that are named here. Whoever has one of these apps
// and nothing else reaches nothing more by them: any other request is refused, by its name and whatever is sent with it, as those of RecordFiles
// for the drives, whose files are Commons'. Who sees a record, and who changes its files, its services say at every call. CC0 plus patent grant.
const {text} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const FILES = [
    ...["RecordFilesTui", "filesData", "upload", "remove", "download", "downloadZip", "preview", "thumb"],
    ...["versions", "driveDownload", "uploadVersion", "restoreVersion"]
]
const capabilitiesHere = () => Array.from(ec.context.get("capabilities") || [])
// the panel itself is asked for with no record, and shows nothing then
const filesOf =
    (...entities) =>
    (request, {recordEntity}) =>
        request ? FILES.includes(request) && entities.includes(recordEntity) : ["", ...entities].includes(recordEntity)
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
            RecordFiles: filesOf("mantle.facility.Facility", "mantle.product.asset.Asset", "mantle.product.asset.Container"),
            LocalMap: mapOf("facility", "asset")
        }
    }
}
function hold(root) {
    const {refusal, panels} = ROOTS[root]
    const names = Array.from(sri.getScreenUrlInfo().fullPathNameList || [], String)
    const [panel, request, ...more] = names.includes(root) ? names.slice(names.indexOf(root) + 1) : []
    if (!Object.hasOwn(panels, panel)) return
    const given = Object.fromEntries(["recordEntity", "adapterKey"].map(name => [name, text(ec.context.get(name))]))
    if (more.length || !panels[panel](request, given)) throw new Error("RECORD_PANEL_UNAVAILABLE: " + ec.l10n.localize(refusal))
}

;({hold})
