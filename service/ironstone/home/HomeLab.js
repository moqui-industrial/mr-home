// The Home Lab app (plan/design-core-apps.md §10; HomeLabServices.xml): what a person has on their phones and computers, whether what they use
// works, and for who looks after the server its backups, checks and first steps. What works is said by the framework for everybody
// (org.moqui.admin.ServiceStatusServices), in states alone; these are HOME's words for them. A reason, a place and the backups come from the services that
// an administrator has, called as the person, so each answers or refuses by the person's own permission. CC0 plus patent grant.
const {denied, call} = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const {read} = ec.resource.script("component://framework/service/org/moqui/admin/AdminCalls.js")
const {toMillis: millis, nowMillis, dayKey} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const L = text => ec.l10n.localize(text)
const say = (words, values) => ec.resource.expand(words, "", values)

// Who looks after the server: HOME_LAB_OPERATORS, and the framework's ADMIN. In a household or not, it is a matter of the account
const mayView = () => ["ADMIN_BACKUP_VIEW", "ADMIN_BACKUP_RUN"].some(permission => ec.user.hasPermission(permission))
const isOperator = () => ec.user.hasPermission("ADMIN_OVERVIEW_VIEW") || mayView()
// The framework's System app is for whom their own grant opens it, whatever HOME's root opens beneath itself
const opensSystem = () => ec.artifactExecution.isPermittedOwn("component://tools/screen/System.xml", "AT_XML_SCREEN", "view")

// A moment in the person's words: today at 7:05 AM, yesterday at ..., or the date
function momentText(value) {
    const at = millis(value)
    if (at == null) return ""
    const time = ec.l10n.format(new Date(at), L("h:mm a"))
    if (dayKey(at) === dayKey(nowMillis())) return say("today at ${time}", {time})
    if (dayKey(at) === dayKey(nowMillis() - 86400000)) return say("yesterday at ${time}", {time})
    return ec.l10n.format(new Date(at), L("MMM d, yyyy h:mm a"))
}

// ----- Is it working? -----
const STATES = {
    working: {text: "It works", color: "positive"},
    notWorking: {text: "Not working", color: "negative"},
    notSetUp: {text: "Not set up", color: "grey-7"},
    notKnown: {text: "Not known", color: "grey-7"},
    // a server for outgoing mail is set, and nobody knows from here that a mail arrives
    setUp: {text: "Set up", color: "info"}
}
// Each line of get#ServiceStatus: what it is at home, what to do meanwhile by its state, and the checks whose reasons who looks after the server may read,
// with the rows of the protocols' check that are of the line
const PROTOCOLS = "admin.protocols"
const LINES = {
    pages: {title: "Signing in and pages", meanwhile: {}, checks: []},
    sync: {
        title: "Calendar, contacts and files on devices",
        meanwhile: {
            notWorking: "Phones keep your calendar; changes wait until it works again.",
            notSetUp: "Your calendar, contacts and files are in these pages alone.",
            notKnown: "If a phone shows old things, look here in the pages."
        },
        checks: [PROTOCOLS],
        protocols: ["dav"]
    },
    mailOut: {
        title: "Mail going out",
        meanwhile: {
            notSetUp: "Nothing is sent by email. What you are told is in Notifications.",
            setUp: "Nobody can tell from here that a mail arrives. What you are told is in Notifications too."
        },
        checks: ["admin.mailServer"]
    },
    comms: {
        title: "Messages and calls",
        meanwhile: {
            notWorking: "Messages may come in these pages alone. Call by phone until it works again.",
            notSetUp: "Messages work in these pages. Calls are not set up.",
            notKnown: "Messages work in these pages. Try a call before you count on it."
        },
        checks: [PROTOCOLS],
        protocols: ["rtc", "turn", "xmpp", "sip", "xmppNumberUsernames", "jmpFederation"]
    },
    media: {
        title: "Photos and videos being prepared",
        meanwhile: {
            notWorking: "Go on adding photos and videos. Their previews come once it works again.",
            notSetUp: "Photos and videos are kept as they are, and some have no preview.",
            notKnown: "Go on adding photos and videos. A preview may take a while."
        },
        checks: ["media.helper"]
    },
    maps: {
        title: "Maps and address search",
        meanwhile: {
            notWorking: "A map may have parts missing, and an address may not be found.",
            notSetUp: "Maps show little more than the outlines of countries, and find few addresses.",
            notKnown: "A map may have parts missing, and an address may not be found."
        },
        checks: ["maps.archives", "maps.geodata", "maps.providers"]
    },
    backup: {
        title: "Backups",
        meanwhile: {
            notWorking: "What is here may not be copied anywhere now. Keep what you cannot lose in another place too.",
            notSetUp: "What is here is copied nowhere. Keep what you cannot lose in another place too.",
            notKnown: "Whether it is copied is not known here. Ask who looks after the server."
        },
        checks: ["admin.backup"]
    }
}

// What the checks of a line say to who may read them: {reasons, place, asksFor}, of what is not in order alone, and of the protocols of those that
// the line is about. asksFor where one of them is an administrator's alone and none of the others had a reason
function reasonsOf({checks, protocols = []}) {
    const mount = ec.resource.script("component://tools/template/AdminMount.js")
    const found = []
    let refused = false
    for (const providerKey of checks) {
        const {out, failure} = read("org.moqui.admin.ReadinessServices.get#Readiness", {providerKey})
        if (failure || !Array.from(out.providers || []).length) refused = true
        else found.push(...Array.from(out.checks || []))
    }
    // a row of the protocols' check has the key of its protocol, but for one that says that the check itself failed
    const isOfLine = ({providerKey, checkKey}) =>
        providerKey !== PROTOCOLS || checkKey === PROTOCOLS || protocols.some(key => checkKey === PROTOCOLS + "." + key)
    const wrong = found.filter(row => row.state !== "ready" && isOfLine(row))
    const place = opensSystem() ? wrong.map(row => mount.systemPlace(row.fixRoute, row.fixId, row.fixParameters)).find(Boolean) : null
    return {
        reasons: wrong
            .map(row => row.message)
            .filter(Boolean)
            .slice(0, 5),
        place: place || null,
        asksFor: refused && !wrong.length
    }
}
// get#ServiceStatus
function serviceStatus() {
    const householdPartyId = access.household()
    const isOrganizer = !!householdPartyId && access.hasIn("HOUSEHOLD_ACCESS_MANAGE", householdPartyId)
    const looksAfter = isOperator()
    const {serviceList} = call("org.moqui.admin.ServiceStatusServices.get#ServiceStatus", {})
    const lines = Array.from(serviceList, ({serviceKey, state, isSetUp, checkedDate, lastSuccessDate}) => {
        const line = LINES[serviceKey] || {title: serviceKey, meanwhile: {}, checks: []}
        const {title, meanwhile} = line
        const shown = state === "notKnown" && isSetUp ? "setUp" : state
        const why = looksAfter && state !== "working" ? reasonsOf(line) : {reasons: [], place: null, asksFor: false}
        // when the last backup was is for who organizes the home or looks after the server
        const lastText = serviceKey === "backup" && (looksAfter || isOrganizer) ? momentText(lastSuccessDate) : ""
        return {
            serviceKey,
            title: L(title),
            state,
            stateText: L(STATES[shown].text),
            stateColor: STATES[shown].color,
            checkedText: say("Checked ${when}", {when: momentText(checkedDate)}),
            meanwhileText: meanwhile[shown] ? L(meanwhile[shown]) : "",
            lastText: lastText ? say("Last backup: ${when}", {when: lastText}) : "",
            ...why
        }
    })
    return {lines, isOperator: looksAfter}
}

// ----- My devices -----
// The device that opens the page: app for the desktop and Android apps, which sign their requests with a key of the device's own, else by what
// the browser says of itself
function deviceKind() {
    if (ec.user.loginKeyKind === "device") return "app"
    const agent = String(ec.web?.request?.getHeader?.("User-Agent") || "")
    if (/Android/.test(agent)) return "android"
    if (/iPhone|iPad|iPod/.test(agent)) return "apple"
    return "computer"
}
// This server's address: the conf's, as every link is made. One that nobody set is this machine's own name for itself, which no other device can use:
// then the address that the asker's own page is open at, which is answered to them alone
const isLocal = url => /^https?:\/\/(localhost|127\.|\[::1\])/i.test(url)
function serverAddress() {
    const set = String(ec.web?.getWebappRootUrl(true, null) || "").replace(/\/+$/, "")
    const opened = /^https?:\/\/[^/?#]+/i.exec(String(ec.web?.requestUrl || ""))?.[0] || ""
    return (!set || isLocal(set)) && opened ? opened : set
}
function qrOf(url) {
    try {
        return ec.resource.barcodeSvg("QR", url, {moduleWidth: 1, quietZone: 4})
    } catch (error) {
        // the address is there without its picture
        ec.logger.error("The QR code of this server's address was not drawn: " + error.message)
        return null
    }
}
// The offline maps that each device downloaded, by the device: as /qapps/clientDevices has them. Without them the devices are listed all the same
function mapsByDevice() {
    const {out, failure} = read("org.moqui.maps.MapSourceServices.get#DevicePackages", {})
    if (failure) ec.logger.error("The offline maps of a person's devices were not read: " + failure)
    return new Map(Array.from(out?.devicePackageList || [], row => [row.loginKey, Array.from(row.packageList || [], entry => entry.name).join(", ")]))
}
const SCOPES = {
    dav: "Calendars, contacts and files",
    carddav: "Contacts alone",
    ssh: "Files over SFTP",
    git: "Git",
    xmpp: "Chat apps",
    ai: "AI tools"
}
// get#Devices: of the person who asks alone
function devices() {
    const usedText = value => (value == null ? L("Not used yet") : momentText(value))
    const {deviceList} = call("org.moqui.impl.UserServices.get#UserDeviceKeys", {})
    const {appPasswordList} = call("org.moqui.impl.UserServices.get#UserAppPasswords", {})
    const was = ec.artifactExecution.disableAuthz()
    let held
    try {
        // no group's service: it answers one's own alone, as the shell asks it
        held = mapsByDevice()
    } finally {
        if (!was) ec.artifactExecution.enableAuthz()
    }
    const apps = Array.from(deviceList || [])
    const rows = apps
        .map(row => ({
            loginKey: row.loginKey,
            grantId: row.grantId || null,
            appPasswordId: null,
            name: row.deviceName || L("Unnamed device"),
            forText: row.current ? L("This app, on this device") : L("An app that is signed in"),
            usedText: usedText(row.lastUsedDate),
            mapsText: held.get(row.loginKey) || "",
            isCurrent: !!row.current
        }))
        .concat(
            Array.from(appPasswordList || [], row => ({
                loginKey: null,
                grantId: null,
                appPasswordId: row.appPasswordId,
                name: row.name,
                forText: L(SCOPES[row.scope] || "Another app"),
                usedText: usedText(row.lastUsedDate),
                mapsText: "",
                isCurrent: false
            }))
        )
    const sync = call("org.moqui.resource.DavServices.get#SyncAddresses", {})
    const serverUrl = serverAddress()
    return {
        deviceKind: deviceKind(),
        deviceName: apps.find(row => row.current)?.deviceName || null,
        serverUrl,
        qrSvg: serverUrl && !isLocal(serverUrl) ? qrOf(serverUrl) : null,
        filesUrl: sync.enabled ? sync.filesUrl : null,
        syncs: !!sync.enabled,
        deviceList: rows
    }
}
// end#Device: one app or one password of the person's own, which the services check
function endDevice({loginKey, grantId, appPasswordId}) {
    if (!loginKey === !appPasswordId) denied("DEVICE_UNAVAILABLE", "Choose a device")
    if (appPasswordId) call("org.moqui.impl.UserServices.revoke#UserAppPassword", {appPasswordId})
    const {madeKeyList} = loginKey ? call("org.moqui.impl.UserServices.revoke#UserDeviceKey", {loginKey, grantId}) : {}
    return {madeNames: Array.from(madeKeyList || [], row => row.deviceName).join(", ")}
}

// ----- Backups and server -----
const requireOperator = () => {
    if (!isOperator()) denied("PERMISSION_DENIED", "This page is for who looks after the server")
}
// What a person ticks by hand is of the server and not of a home: a preference of the group that looks after it, with who ticked it and when, and
// its changes in the audit log
const GROUP = "HOME_LAB_OPERATORS"
const BY_HAND = {
    keysKept: "The field-encryption key and the .env file are kept in another place",
    twoKnow: "Two people know where"
}
const preferenceKey = stepKey => "home.lab.step." + stepKey
const tickOf = stepKey =>
    ec.entity
        .find("moqui.security.UserGroupPreference")
        .condition({userGroupId: GROUP, preferenceKey: preferenceKey(stepKey)})
        .disableAuthz()
        .one()
function byHand(stepKey) {
    let ticked = {}
    try {
        ticked = JSON.parse(tickOf(stepKey)?.preferenceValue || "{}") || {}
    } catch (error) {
        ec.logger.error("The first step " + stepKey + " of Home Lab was not read: " + error.message)
    }
    const by = ticked.userId ? ec.entity.find("moqui.security.UserAccount").condition({userId: ticked.userId}).disableAuthz().one() : null
    return {
        stepKey,
        text: L(BY_HAND[stepKey]),
        isDone: !!ticked.userId,
        isByHand: true,
        note: ticked.userId ? say("${name}, ${when}", {name: by?.userFullName || by?.username || ticked.userId, when: momentText(ticked.at)}) : ""
    }
}
function firstSteps(coverage) {
    const {serviceList} = call("org.moqui.admin.ServiceStatusServices.get#ServiceStatus", {})
    const line = serviceKey => Array.from(serviceList).find(row => row.serviceKey === serviceKey) || {}
    const isSecure = serverAddress().startsWith("https:")
    const step = (stepKey, text, isDone, note = "") => ({stepKey, text: L(text), isDone, isByHand: false, note: note && L(note)})
    return [
        step("https", "This server's address is one of https", isSecure),
        step("mail", "A server for outgoing mail is set", !!line("mailOut").isSetUp, "Send yourself something to see that it arrives."),
        step("backup", "Backups run by themselves", line("backup").state === "working"),
        step("mirror", "A copy of each leaves this machine", coverage?.mirror?.state === "configured" && coverage.mirror.lastMirrored === true),
        byHand("keysKept"),
        byHand("twoKnow")
    ]
}
// The state of the backups in a sentence, and whether it is one to act on: never good without a run that wrote its archive and another to follow
function backupWords(coverage) {
    const {state} = coverage
    if (coverage.paused && coverage.database.kind !== "external")
        return {isWrong: true, text: L("No backup is made by itself: the daily backup is paused until somebody turns it on.")}
    if (state === "external")
        return {isWrong: false, text: L("The database is on another server, whose backups are made there or not. Nothing here knows.")}
    if (state === "success") return {isWrong: false, text: L("The last backup went well, and the next one is planned.")}
    if (state === "running") return {isWrong: false, text: L("The first backup is being made. Nothing is backed up yet.")}
    if (state === "never") return {isWrong: true, text: L("No backup was made yet.")}
    if (state === "none") return {isWrong: true, text: L("This server has no backup job, so nothing is backed up.")}
    if (state === "unscheduled") return {isWrong: true, text: L("The last backup went well, and no other one is planned.")}
    if (state === "partial") return {isWrong: true, text: L("The last backup was made in part only.")}
    if (state === "unknown") return {isWrong: true, text: L("Whether the last backup went well is not known.")}
    return {isWrong: true, text: L("The last backup did not go well.")}
}
// What needs attention, worst first and at most ten, of the server's own checks: by the apps of the framework that own them, as those of a
// business are asked nothing from a home's page
const OWNERS = ["System", "Maps"]
const WORST = ["failed", "unavailable", "warning"]
function needsAttention() {
    if (!ec.user.hasPermission("ADMIN_OVERVIEW_VIEW")) return {attention: [], failure: null}
    const asked = OWNERS.map(ownerApp =>
        read(
            "org.moqui.admin.ReadinessServices.get#Readiness",
            {ownerApp, instanceOnly: true, state: "notReady"},
            L("The checks could not be read.")
        )
    )
    const attention = asked
        .flatMap(({out}) => Array.from(out?.checks || []))
        // how much of browsers' use is measured is no matter of a home's page
        .filter(row => row.providerKey !== "admin.telemetry")
        .sort((a, b) => WORST.indexOf(a.state) - WORST.indexOf(b.state))
        .slice(0, 10)
    return {attention, failure: asked.find(({failure}) => failure)?.failure || null}
}
// get#Server
function server() {
    requireOperator()
    const backups = mayView() ? read("org.moqui.admin.BackupServices.get#Coverage", {}, L("The backups could not be read.")) : {out: null, failure: null}
    const coverage = backups.out?.coverage || null
    const inSystem = opensSystem()
    const {attention, failure: checksFailure} = needsAttention()
    const mount = ec.resource.script("component://tools/template/AdminMount.js")
    const place = (key, id, more) => (inSystem ? mount.systemPlace(key, id, more) : null)
    return {
        backup: coverage && {
            ...backupWords(coverage),
            detailText: coverage.stateText,
            lastText: momentText(coverage.lastSuccess?.startedDate) || L("There is none"),
            holdsText: [coverage.database.text, coverage.archiveCount ? say("${count} kept here", {count: coverage.archiveCount}) : ""].filter(Boolean).join(" · "),
            mirrorText: coverage.mirror.text,
            runningText: coverage.runningText,
            isPaused: coverage.paused,
            notIncluded: Array.from(coverage.notIncluded, ({title, text}) => ({title, text})),
            jobPlace: place("adminJob", "backup_EmbeddedDatabase_daily")
        },
        backupFailure: backups.failure,
        canRun: !!backups.out?.canRun,
        holdReason: backups.out?.mayRun && !backups.out.canRun ? backups.out.holdReason : null,
        attention: attention.map(row => ({
            title: [row.title, row.subject === "Instance" ? "" : row.subject].filter(Boolean).join(" · "),
            stateText: row.stateName,
            stateColor: row.stateColor,
            message: row.message,
            place: place(row.fixRoute, row.fixId, row.fixParameters)
        })),
        checksFailure,
        steps: firstSteps(coverage),
        systemList: inSystem
            ? [
                  ["Monitor", "monitor", "sym_o_monitoring"],
                  ["Jobs", null, "sym_o_schedule", "/apps/system/Operations/Jobs"],
                  ["Configuration", null, "sym_o_tune", "/apps/system/Conf"],
                  ["Backups", "adminBackups", "sym_o_backup"]
              ].map(([title, key, icon, link]) => ({title: L(title), icon, link: link || mount.systemPlace(key).link}))
            : []
    }
}
// store#FirstStep
function storeFirstStep({stepKey, isDone}) {
    requireOperator()
    if (!Object.hasOwn(BY_HAND, stepKey)) denied("STEP_UNAVAILABLE", "That step ticks itself")
    const value = ec.entity.makeValue("moqui.security.UserGroupPreference")
    value.setAll({
        userGroupId: GROUP,
        preferenceKey: preferenceKey(stepKey),
        preferenceValue: isDone ? JSON.stringify({userId: ec.user.userId, at: nowMillis()}) : null
    })
    const was = ec.artifactExecution.disableAuthz()
    try {
        value.createOrUpdate()
    } finally {
        if (!was) ec.artifactExecution.enableAuthz()
    }
}

// ----- Today -----
// The filesystems of this server that the conf's thresholds (resource-watch) call short of room, by the least room
function shortOfRoom() {
    const rows = Array.from((ec.factory.getStatusMap(false) || {}).Resources?.Filesystems || [])
    return rows.filter(row => row.level === "warning" || row.level === "critical").sort((a, b) => a.availableBytes - b.availableBytes)
}
const roomText = bytes => (Number(bytes) / 1073741824).toFixed(1) + " GB"
// get#TodayItems: what of the server needs a person, for who looks after it: a backup that failed or is too old, and a disk that is nearly full. A
// backup that nobody turned on is on the page's first steps and not here each day
function todayItems({householdPartyId}) {
    if (!isOperator()) return {items: []}
    const url = "/qapps/HomeLab/Server" + (householdPartyId ? "?householdPartyId=" + encodeURIComponent(householdPartyId) : "")
    const item = (key, title) => ({itemKey: "ironstone.home.Server:" + key, title, url, kind: "waiting", group: "today", state: "waiting", inHousehold: false})
    const items = []
    // each by itself: one that cannot be read does not hide the other
    const add = (key, titleOf) => {
        try {
            const title = titleOf()
            if (title) items.push(item(key, title))
        } catch (error) {
            ec.logger.error("Home Lab's " + key + " for Today was not read: " + error.message)
        }
    }
    add("backup", () => {
        if (!mayView()) return null
        const {coverage} = call("org.moqui.admin.BackupServices.get#Coverage", {})
        if (["failed", "partial", "notEnded", "skipped"].includes(coverage.state)) return L("The last backup did not go well")
        if (coverage.state !== "success") return null
        const {serviceList} = call("org.moqui.admin.ServiceStatusServices.get#ServiceStatus", {})
        return Array.from(serviceList).some(row => row.serviceKey === "backup" && row.state === "notWorking")
            ? say("The last backup is from ${when}", {when: momentText(coverage.lastSuccess?.startedDate)})
            : null
    })
    add("room", () => {
        const [least] = shortOfRoom()
        return least && say("The server's disk is nearly full: ${room} left", {room: roomText(least.availableBytes)})
    })
    return {items}
}

const operations = {serviceStatus, devices, endDevice, server, storeFirstStep, todayItems}
;({
    isOperator,
    momentText,
    execute: (op, parameters) => {
        if (!Object.hasOwn(operations, op)) throw new Error("Unknown Home Lab operation " + op)
        return operations[op](parameters)
    }
})
