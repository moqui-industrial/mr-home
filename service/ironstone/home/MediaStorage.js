// Home Lab's Media storage, for who runs the server (plan/design-media.md §4, §8; MediaServices.xml get#MediaStorage): the disks for media by the names that the
// conf has for them, what is offered to households, the store of small pictures, the media helper, and what a file may be at most. What is on a disk is named by
// its offers and counted, and no title and no library is named. CC0 plus patent grant.
const {call, denied} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {yes, toMillis} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const {sizeText} = ec.resource.script("component://mr-boss/service/ironstone/commons/TerminalFile.js")
const {L, say, countText, dateText} = ec.resource.script("component://mr-home/service/ironstone/home/Media.js")
const MEDIA = "mantle.media.MediaLibraryServices."
const conf = selector => ec.factory.getConfValue(selector)
const MB = 1048576

const rootOf = ({diskRoot, readOnly, available, totalBytes, availableBytes}) => ({
    diskRoot,
    available,
    isReadOnly: readOnly,
    stateText: L(available ? "Connected" : "Not available"),
    stateColor: available ? "positive" : "negative",
    roomText: !available
        ? L("Its folder is not on this server now")
        : totalBytes
          ? say("${used} used, ${free} left of ${most}", {
                used: sizeText(totalBytes - availableBytes),
                free: sizeText(availableBytes),
                most: sizeText(totalBytes)
            })
          : L("Its size is not known"),
    writeText: L(readOnly ? "This server only reads it" : "This server may write to it")
})
function offerOf(row) {
    const [stateText, stateColor] = !row.available
        ? ["Not available", "negative"]
        : row.isSomebodys
          ? ["Stopped", "negative"]
          : row.awayCount
            ? ["Not all of it is found", "warning"]
            : row.isConnected
              ? ["Connected", "positive"]
              : ["Not connected yet", "grey-7"]
    return {
        ...row,
        stateText: L(stateText),
        stateColor,
        useText: row.fileCount
            ? say("${files}, ${size}", {
                  files: countText(row.fileCount, "${count} file", "${count} files"),
                  size: sizeText(row.fileBytes)
              })
            : "",
        writeText: L(
            row.isSomebodys
                ? "Somebody has a drive there now, so the household has nothing by this offer"
                : row.canWrite
                  ? "The household may add files and take them out"
                  : "Read only"
        ),
        untilText: row.thruDate ? dateText(toMillis(row.thruDate)) : L("No end")
    }
}
// The store of small pictures: what it holds, as far as it is counted in a moment, and its limit
function pictures() {
    const location = String(conf("media/derived-pictures@location") || "runtime://tmp/derived-picture")
    const most = (Number(conf("media/derived-pictures@max-mb")) || 5120) * MB
    let used = null
    try {
        used = ec.resource.getLocationReference(location).getExists() ? ec.resource.getTreeSize(location, 1500) : 0
    } catch (error) {
        ec.logger.warn(`The store of small pictures was not counted: ${error.message}`)
    }
    return {
        text:
            used == null
                ? say("Up to ${most}. How much it holds now is not known: it was not counted in time.", {most: sizeText(most)})
                : say("${used} of ${most}", {used: sizeText(used), most: sizeText(most)})
    }
}
const HELPER = {
    ready: ["Ready", "positive"],
    starting: ["Starting", "info"],
    unavailable: ["Not there", "warning"],
    off: ["Turned off", "grey-7"],
    notBuilt: ["Not in this server", "grey-7"]
}
function helper() {
    let state = "unavailable"
    try {
        state = call("org.moqui.media.MediaServices.get#MediaStatus").status?.state || state
    } catch (error) {
        ec.logger.warn(`The state of the media helper was not read: ${error.message}`)
    }
    const [text, color] = HELPER[state] || HELPER.unavailable
    return {isReady: state === "ready", stateText: L(text), stateColor: color}
}
const limitOf = (title, text) => ({title: L(title), text})
function limits() {
    const list = []
    const sftp = Number(conf("ssh-server@sftp-max-file"))
    list.push(
        limitOf(
            "SFTP",
            say("Files of up to ${size}. A larger one is neither sent nor taken by SFTP; in the pages and by WebDAV it is.", {
                size: sizeText(sftp > 0 ? sftp : 256 * MB)
            })
        )
    )
    const scanned = Number(conf("resource-facade/malware-scan@max-bytes")) || 100 * MB
    list.push(
        limitOf(
            "The scanner for malware",
            !conf("resource-facade/malware-scan@address")
                ? L("There is none on this server, so no file is looked at.")
                : String(conf("resource-facade/malware-scan@over-size")).toLowerCase() !== "allow"
                  ? say("Files of up to ${size}. A larger one that somebody adds is refused, as films often are.", {
                        size: sizeText(scanned)
                    })
                  : say("Files of up to ${size}. A larger one that somebody adds is kept and not looked at.", {
                        size: sizeText(scanned)
                    })
        )
    )
    if (yes(conf("resource-facade/uploads@remove-image-metadata")))
        list.push(
            limitOf(
                "Photos that are added",
                L(
                    "This server takes out when and where a photo was taken as it is added, so Media sorts it by the date of its file."
                )
            )
        )
    return list
}

// get#MediaStorage
function storage() {
    const out = call(MEDIA + "get#MediaStorage")
    return {
        rootList: Array.from(out.rootList, rootOf),
        offerList: Array.from(out.offerList, offerOf),
        driveList: Array.from(out.driveList),
        householdList: Array.from(out.householdList),
        pictures: pictures(),
        helper: helper(),
        limitList: limits()
    }
}

// ----- offering a folder -----
// The places to look for one in, of what get#MediaStorage answered: {key, name, text, icon, isWritable}. key is disk:<root> or drive:<id>
const placesOf = ({rootList, driveList}) =>
    Array.from(rootList || [])
        .filter(root => root.available)
        .map(({diskRoot, isReadOnly}) => ({
            key: "disk:" + diskRoot,
            name: diskRoot,
            text: say("The disk ${name}", {name: diskRoot}),
            icon: "sym_o_hard_drive",
            isWritable: !isReadOnly
        }))
        .concat(
            Array.from(driveList || [], ({driveId, driveName}) => ({
                key: "drive:" + driveId,
                name: driveName,
                text: say("${name}, a drive of Files that you manage", {name: driveName}),
                icon: "sym_o_folder_open",
                isWritable: true
            }))
        )
function targetOf(key) {
    const [, kind, id] = /^(disk|drive):(.+)$/.exec(String(key || "")) || []
    return kind === "disk" ? {diskRoot: id} : kind === "drive" ? {driveId: id} : null
}
// The folders there, for browse of Media.js
const listing = (key, path) => [MEDIA + "get#StorageFolders", {...targetOf(key), path}]
// The end of a day (yyyy-MM-dd) that is the last one
const endOf = day =>
    ec.l10n.parseTimestamp(day + " 23:59:59.999", "yyyy-MM-dd HH:mm:ss.SSS") || denied("DATE_UNKNOWN", L("Choose a day"))

const operations = {storage}
;({execute: (name, parameters) => operations[name](parameters), placesOf, targetOf, listing, endOf})
