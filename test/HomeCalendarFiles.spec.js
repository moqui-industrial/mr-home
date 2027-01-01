// The calendar and the files of HOME's Commons at their real address (plan/design-core-apps.md §6.2, §6.4): BOSS's screens in a household's
// request, and what of a household a business's request leaves out. Bob Jones is in both suites and organizes the Jones household, Carol lives
// there, Sam is a child of it, Gus is a guest, and Lee is of another household.
// Run: ./moq test mr-home --spec HomeCalendarFiles
const {id, make, rows, system, organization, person, joins, doing, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HCF", call, login, signedInAgo})
const Access = () => ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const COMMONS = "ironstone.commons."
const FILES = "org.moqui.resource.FileServices."
const HOME = id("JONES")
const KEYS = ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"]
const profile = () => rows("mantle.party.HouseholdProfile", {organizationPartyId: HOME})[0]
const ids = {}

// a request of the person's to a page of HomeCommons in their household, signed in so many minutes ago
function page(name, path, parameters = {}, {mode = null, method = null, minutes = 0} = {}) {
    login(id(name), PASSWORD)
    signedInAgo(minutes)
    try {
        const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml")
        if (mode) test.renderMode(mode)
        const householdPartyId = name === "LEE" ? id("SMITH") : HOME
        const {output, errorMessages} = test.render(
            "apps/HomeCommons/" + path,
            {...(mode ? {lastStandalone: "true"} : {}), householdPartyId, ...parameters},
            method
        )
        return errorMessages.length ? "error: " + errorMessages.join(" | ") : String(output || "")
    } finally {
        ec.message.clearAll()
        for (const key of KEYS) ec.user.context.remove(key)
        login("john.doe")
    }
}
const json = (name, path, parameters) => JSON.parse(page(name, path, parameters) || "{}")
const posted = (name, path, parameters, minutes = 0) => page(name, path, parameters, {method: "post", minutes})
// a service as one of them, called by a page of HomeCommons
const run = (name, service, parameters, minutes = 0) =>
    doing(
        name,
        () => {
            if (!Access().enterHousehold(name === "LEE" ? id("SMITH") : HOME)) throw new Error(name + " is not in the household")
            return ec.service.sync().name(service).parameters(parameters).call()
        },
        minutes,
        "HomeCommons"
    )
// and as BOSS's Commons calls it, in their business
const atWork = (name, service, parameters) =>
    doing(name, () => {
        ec.artifactExecution.push("component://mr-boss/screen/Commons.xml", "AT_XML_SCREEN", "AUTHZA_VIEW", true)
        try {
            return ec.service.sync().name(service).parameters(parameters).call()
        } finally {
            ec.artifactExecution.pop()
        }
    })
const names = found =>
    found
        .map(row => row.partyId.replace("HCF_", ""))
        .sort()
        .join()
// those of the texts that the page has
const has = (text, ...parts) => parts.filter(part => text.includes(part)).join()
const sorted = (list, field) =>
    Array.from(list || [], row => row[field])
        .sort()
        .join()
const [day, dayAfter] = [1, 2].map(days => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10))

spec({
    setupSpec() {
        system(() => {
            organization("JONES", true)
            organization("SMITH", true)
            for (const name of ["BOB", "CAROL", "SAM", "GUS", "LEE"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("GUS", "JONES", "Guest", "GUEST")
            joins("LEE", "SMITH", "Member", "ORGANIZER")
            make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id("BOB"), fromDate: 0})
            // a calendar of Bob's work
            make("mantle.party.Party", {partyId: id("WORKS"), partyTypeEnumId: "PtyOrganization"})
            make("mantle.party.Organization", {partyId: id("WORKS"), organizationName: "Bob Jones Consulting"})
            make("mantle.party.PartyRole", {partyId: id("WORKS"), roleTypeId: "OrgInternal"})
            make("mantle.party.PartyRelationship", {
                relationshipTypeEnumId: "PrtEmployee",
                fromPartyId: id("BOB"),
                fromRoleTypeId: "Employee",
                toPartyId: id("WORKS"),
                toRoleTypeId: "OrgInternal",
                fromDate: 0
            })
            make("mantle.work.calendar.Calendar", {
                calendarId: id("TEAM"),
                calendarName: "HCF Consulting",
                ownerPartyId: id("WORKS"),
                calendarKindEnumId: "CalkShared",
                isDefault: "N"
            })
            make("mantle.work.calendar.CalendarShare", {
                calendarId: id("TEAM"),
                userId: id("BOB"),
                permissionEnumId: "CalpEdit",
                fromDate: 0
            })
        })
        const {isComplete, error} = run("BOB", "mantle.party.HouseholdServices.make#SharedThings", {organizationPartyId: HOME})
        if (!isComplete) throw new Error(error || "The household's things were not made")
    }
})

feature("the calendars of a home are one's own and the household's, whose name BOSS's forms have, and none of work", {
    when() {
        const offered = ({calendarList}) =>
            Array.from(calendarList)
                .filter(row => row.canAdd)
                .map(row => [row.group, row.choiceName || row.calendarName, row.seenBy].join(": "))
                .sort()
        const setup = name => json(name, "Calendar/calendarSetup", {})
        const bob = setup("BOB")
        ids.own = bob.defaultCalendarId
        return {
            home: offered(bob),
            guest: offered(setup("GUS")).length,
            rooms: [bob.roomOptions, bob.projectionList].map(list => (list || []).length),
            urls: [bob.settingsUrl, bob.preferencesUrl],
            work: offered(atWork("BOB", COMMONS + "CalendarServices.get#CalendarSetup", {})).filter(text =>
                /JONES|HCF/.test(text)
            )
        }
    },
    then({home, guest, rooms, urls, work}) {
        home == ["household: Household: Everyone in JONES HCF sees it", "mine: BOB Jones: Only you see it"]
        guest == 1
        rooms == [0, 0]
        urls ==
            [
                "/qapps/HomeCommons/Settings/Calendars?householdPartyId=" + HOME,
                "/qapps/Today/Settings/Preferences?householdPartyId=" + HOME
            ]
        work.length == 2
        work.some(text => text.endsWith(": HCF Consulting: ")) == true
        work.some(text => text.endsWith(": JONES HCF: Everyone in JONES HCF sees it")) == true
    }
})

feature(
    "an event of the household's calendar is everybody's and on nobody more; one of one's own is moved there, and its page says who sees it first",
    {
        when() {
            const {calendarId} = profile()
            const add = (name, parameters) =>
                JSON.parse(
                    posted(name, "Calendar/createEvent", {start: day + " 18:00", end: day + " 19:00", ...parameters}) || "{}"
                )
            const quick = JSON.parse(
                posted("CAROL", "QuickCreate/createEvent", {
                    title: "HCF Dinner",
                    startDate: day + " 18:00",
                    endDate: day + " 19:00",
                    calendarId
                })
            )
            ids.dinner = quick.workEffortId
            ids.dentist = add("BOB", {workEffortName: "HCF Dentist", calendarId: ids.own}).workEffortId
            const titles = name => {
                const calendarIds = json(name, "Calendar/calendarSetup", {})
                    .calendarList.map(row => row.calendarId)
                    .join()
                return sorted(json(name, "Calendar/calendarEvents", {start: day, end: dayAfter, calendarIds}).eventList, "title")
            }
            const attendees = rows("mantle.work.effort.WorkEffortParty", {workEffortId: ids.dinner}).length
            const before = titles("SAM")
            const detail = page("BOB", "Calendar/EventDetail", {workEffortId: ids.dentist}, {mode: "qvt"})
            const move = calendarId =>
                posted("BOB", "Calendar/EventDetail/saveOverview", {
                    workEffortId: ids.dentist,
                    workEffortName: "HCF Dentist",
                    calendarId
                })
            const refused = move(id("TEAM"))
            move(calendarId)
            return {
                link: quick.messageInfos[0].link,
                attendees,
                before,
                detail,
                refused,
                after: titles("SAM"),
                guest: titles("GUS"),
                hidden: page("GUS", "Calendar/EventDetail", {workEffortId: ids.dentist}, {mode: "tui"})
            }
        },
        then({link, attendees, before, detail, refused, after, guest, hidden}) {
            link == "/qapps/HomeCommons/Calendar/EventDetail?householdPartyId=" + HOME + "&workEffortId=" + ids.dinner
            attendees == 0
            before == "HCF Dinner"
            has(detail, "HCF Dentist", "Everyone in JONES HCF sees it") == "HCF Dentist,Everyone in JONES HCF sees it"
            has(detail, "HCF Consulting", "Event " + ids.dentist, "Book a room", "Everyone on this server") == ""
            refused.includes("Choose a calendar of yours or of the household") == true
            after == "HCF Dentist,HCF Dinner"
            guest == ""
            has(hidden, "This event is not available", "HCF Dentist", "Event " + ids.dentist) == "This event is not available"
        }
    }
)

feature(
    "an import and a copy of an event stay out of the calendars of work, and a copy in the household's calendar is on nobody more",
    {
        when() {
            const event = (service, parameters, name) => atWork("BOB", COMMONS + service, parameters)[name]
            const meeting = event(
                "CalendarServices.create#QuickEvent",
                {workEffortName: "HCF Audit", calendarId: id("TEAM"), start: day + " 14:00", end: day + " 15:00"},
                "workEffortId"
            )
            const copyOf = workEffortId => {
                const {newWorkEffortId, error} = run("BOB", COMMONS + "EventServices.duplicate#Event", {workEffortId})
                const calendars = rows("mantle.work.calendar.CalendarWorkEffort", {workEffortId: newWorkEffortId || "_NA_"})
                const people = rows("mantle.work.effort.WorkEffortParty", {workEffortId: newWorkEffortId || "_NA_"})
                const found = [error, sorted(calendars, "calendarId"), sorted(people, "partyId")]
                if (newWorkEffortId)
                    posted("BOB", "Calendar/EventDetail/cancelEvent", {workEffortId: newWorkEffortId, scope: "all"})
                return found
            }
            const lines = [
                "BEGIN:VCALENDAR",
                "VERSION:2.0",
                "PRODID:-//HCF//EN",
                "BEGIN:VEVENT",
                "UID:hcf-import",
                "SUMMARY:HCF Import"
            ]
            const at = day.replaceAll("-", "")
            const file = [...lines, `DTSTART:${at}T100000Z`, `DTEND:${at}T110000Z`, "END:VEVENT", "END:VCALENDAR", ""].join(
                "\r\n"
            )
            const imported = calendarId =>
                posted("BOB", "Settings/Calendars/importIcs", {calendarId, calendarFile: uploadedFile("hcf.ics", file)})
            return {
                copies: [meeting, ids.dinner].map(copyOf),
                imports: [id("TEAM"), ids.own].map(imported),
                found: rows("mantle.work.effort.WorkEffort", {workEffortName: "HCF Import"})
                    .flatMap(({workEffortId}) => rows("mantle.work.calendar.CalendarWorkEffort", {workEffortId}))
                    .map(row => row.calendarId),
                own: ids.own
            }
        },
        then({copies, imports, found, own}) {
            copies[0] == [undefined, own, id("BOB")]
            copies[1] == [undefined, profile().calendarId, ""]
            imports[0].includes("Choose a calendar of yours or of the household") == true
            imports[1] == ""
            found == [own]
        },
        cleanup() {
            system(() => {
            for (const workEffortName of ["HCF Import", "HCF Audit"])
                for (const {workEffortId} of rows("mantle.work.effort.WorkEffort", {workEffortName}))
                    call("update#mantle.work.effort.WorkEffort", {workEffortId, statusId: "WeCancelled"})
            })
        }
    }
)

feature("a picture on the household's event opens from the event, for who has no drive of records", {
    when() {
        const record = {recordEntityName: "mantle.work.effort.WorkEffort", recordId: ids.dinner}
        const asked = {recordEntity: record.recordEntityName, recordId: ids.dinner}
        // one pixel
        const pixel =
            "\x89PNG\x0d\x0a\x1a\x0a\x00\x00\x00\x0dIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\x0dIDATx\xdacd\xf8\xcfP\x0f\x00\x03\x86\x01\x80Z4}k\x00\x00\x00\x00IEND\xaeB`\x82"
        const sent = posted("BOB", "RecordFiles/upload", {
            ...asked,
            contentFile: uploadedFile("hcf-table.png", pixel, "image/png", true)
        })
        return {
            sent,
            seen: ["BOB", "CAROL"].map(name => {
                const {fileList, recordsDriveId, filesUrl, extraList} = json(name, "RecordFiles/filesData", asked)
                const [file] = fileList
                const opened = page(name, "RecordFiles/download", {...asked, contentKey: file.contentKey, inline: "true"})
                return [
                    file.fileName,
                    file.isImage,
                    file.drivePath,
                    filesUrl,
                    extraList.length,
                    !!recordsDriveId,
                    opened.length > 0 && !opened.startsWith("error")
                ]
            })
        }
    },
    then({sent, seen}) {
        sent.includes("Added hcf-table.png to Event HCF Dinner") == true
        // no path of the drive of records, by which the panel would ask for its versions
        seen == [1, 2].map(() => ["hcf-table.png", true, null, null, 0, true, true])
    }
})

feature(
    "the meetings of BOSS's Comms, and the next events beside them, leave out what is in a household's calendar, for who is on it too",
    {
        when() {
            const add = (as, workEffortName, calendarId) =>
                as(COMMONS + "CalendarServices.create#QuickEvent", {
                    workEffortName,
                    calendarId,
                    start: day + " 09:00",
                    end: day + " 10:00",
                    attendeePartyIds: [id("BOB")]
                }).error
            const errors = [
                add((service, parameters) => run("CAROL", service, parameters), "HCF School play", profile().calendarId),
                add((service, parameters) => atWork("BOB", service, parameters), "HCF Client call", id("TEAM"))
            ]
            // those of this spec: at work Bob has what others there marked for everyone as well
            const meetings = as =>
                sorted(
                    as("ironstone.comms.CommsHomeServices.get#HomeMeetings", {}).meetingList.filter(({title}) => title.startsWith("HCF ")),
                    "title"
                )
            return {
                errors,
                work: meetings((service, parameters) => atWork("BOB", service, parameters)),
                home: meetings((service, parameters) => run("BOB", service, parameters))
            }
        },
        then({errors, work, home}) {
            errors == [undefined, undefined]
            work == "HCF Client call"
            home == "HCF Dentist,HCF School play"
        }
    }
)

feature(
    "a calendar and a file are shared with somebody of the household or with all of it, and a link is given by who may, once they said who they are",
    {
        when() {
            const own = json("CAROL", "Calendar/calendarSetup", {}).defaultCalendarId
            const targets = json("CAROL", "Settings/Calendars/searchUsers", {term: ""})
            const found = name =>
                json(name, "Files/shareTargets", {term: ""})
                    .map(row => row.value)
                    .sort()
                    .join()
            const share = shareUserId =>
                posted("CAROL", "Settings/Calendars/shareCalendar", {calendarId: own, shareUserId, permissionEnumId: "CalpView"})
            const all = targets[0]
            const errors = [all.value, id("LEE")].map(share)
            const drive = name => json(name, "Files/filesData", {}).personalDriveId
            const save = (name, file) => posted(name, "Files/saveText", {driveId: drive(name), path: "", name: file, text: file})
            const link = (name, file, minutes) => {
                save(name, file)
                return posted(
                    name,
                    "Files/share",
                    {driveId: drive(name), path: file, isLink: "Y", permissionEnumId: "RspView"},
                    minutes
                )
            }
            // the address of a calendar's link is shown again once one said who they are
            posted("CAROL", "Settings/Calendars/storeLink", {calendarId: own, permissionEnumId: "CalpFreeBusy"})
            const settings = [0, 600].map(minutes => page("CAROL", "Settings/Calendars", {}, {mode: "html", minutes}))
            return {
                settings: settings.map(text => has(text, "Show the address", "/cal/")),
                targets: targets.map(row => row.value).join(),
                found: ["CAROL", "GUS"].map(found),
                errors,
                seenBySam: sorted(json("SAM", "Calendar/calendarSetup", {}).calendarList, "group"),
                links: [
                    link("CAROL", "hcf-recipe.txt", 0),
                    link("CAROL", "hcf-plan.txt", 600),
                    link("SAM", "hcf-drawing.txt", 0)
                ].map(text => (text.startsWith("error:") ? text.slice(7) : !!JSON.parse(text).linkPath)),
                count: ["CAROL", "SAM"].map(
                    name => rows("moqui.resource.ResourceShare", {createdByUserId: id(name), isLink: "Y"}).length
                )
            }
        },
        then({settings, targets, found, errors, seenBySam, links, count}) {
            // the people of the household and its guests, all of it first, and nobody else on this server
            targets == ["group:" + profile().audienceUserGroupId, id("BOB"), id("GUS"), id("SAM")].join()
            found ==
                [["group:" + profile().audienceUserGroupId, ...["BOB", "GUS", "SAM"].map(name => "user:" + id(name))].join(), ""]
            errors[0] == ""
            errors[1].includes("Share with somebody of the household, or with all of it") == true
            seenBySam == "household,mine,shared"
            links ==
                [
                    true,
                    "Confirm it is you: sign in again to do this",
                    "An organizer of the household says who may give out a link"
                ]
            count == [1, 0]
            settings == ["/cal/", "Show the address"]
        }
    }
)

feature("the files of a home are one's own, the household's and what somebody there shared, and a new drive is a folder", {
    when() {
        const {driveId} = profile()
        ids.carol = json("CAROL", "Files/filesData", {}).personalDriveId
        posted("CAROL", "Files/saveText", {driveId, path: "", name: "hcf-rules.txt", text: "Lights out at ten"})
        posted("CAROL", "Files/saveText", {driveId: ids.carol, path: "", name: "hcf-map.txt", text: "Left at the oak"})
        const share = parameters =>
            posted("CAROL", "Files/share", {driveId: ids.carol, path: "hcf-map.txt", permissionEnumId: "RspView", ...parameters})
        const errors = [share({shareWith: "user:" + id("GUS")}), share({shareWith: "user:" + id("LEE")})]
        const drives = name => json(name, "Files/filesData", {}).driveList
        const read = (name, drive, path) => page(name, "Files/download", {driveId: drive, path})
        const records = system(() => rows("moqui.resource.ResourceDrive", {driveKindEnumId: "RdkRecords"}))[0].driveId
        const make = storage => posted("BOB", "Files/Drives/createDrive", {driveName: "HCF " + storage, storage})
        return {
            driveId,
            errors,
            drives: ["BOB", "SAM", "GUS"].map(name => sorted(drives(name), "driveId")),
            personal: ["BOB", "SAM", "GUS"].map(name => json(name, "Files/filesData", {}).personalDriveId),
            shared: sorted(run("GUS", FILES + "get#Shares", {}).incomingList, "path"),
            reads: [read("SAM", driveId, "hcf-rules.txt"), read("GUS", ids.carol, "hcf-map.txt")],
            hidden: [read("GUS", driveId, "hcf-rules.txt"), read("SAM", ids.carol, "hcf-map.txt")].map(text =>
                has(text, "Lights out", "Left at")
            ),
            records: ["BOB", "CAROL"].map(name => Number(run(name, FILES + "get#DriveAccess", {driveId: records}).level || 0)),
            made: ["gitDb", "folder"].map(make),
            tui: page("SAM", "FilesTui", {drive: driveId}, {mode: "tui"})
        }
    },
    then({driveId, errors, drives, personal, shared, reads, hidden, records, made, tui}) {
        errors[0].startsWith("error:") == false
        errors[1].includes("Share with somebody of the household, or with all of it") == true
        // a guest is from outside and has no drive of their own
        drives == [[personal[0], driveId].sort().join(), [personal[1], driveId].sort().join(), ""]
        personal[2] == null
        shared == "hcf-map.txt"
        reads == ["Lights out at ten", "Left at the oak"]
        hidden == ["", ""]
        records == [0, 0]
        made[0].includes("A drive at home is a plain folder") == true
        made[1] == ""
        has(tui, "hcf-rules.txt", "Records") == "hcf-rules.txt"
    }
})

feature("a directory of the server is a drive at home, which who administers the server adds for people of the household", {
    when() {
        const PLACE = "spec-home-drive-place"
        const directory = ec.factory.getRuntimePath() + "/" + PLACE
        const SECURITY = "moqui.security."
        const userGroupId = id("DBA")
        const add = more =>
            posted("BOB", "Files/Drives/createDirectoryDrive", {
                driveName: "HCF directory",
                directory,
                memberUserIds: id("SAM"),
                ...more
            })
        const made = () => rows("moqui.resource.ResourceDrive", {driveName: "HCF directory"})
        const shown = () => page("BOB", "Files/Drives", {}, {mode: "html"}).includes("createDirectoryDrive")
        system(() => ec.resource.getLocationReference(`runtime://${PLACE}/hcf-there.txt`).putText("There before"))
        try {
            const before = [shown(), add().includes("DATABASE_ADMIN"), made().length]
            system(() => {
                make(SECURITY + "UserGroup", {userGroupId, description: "HCF database"})
                make(SECURITY + "UserGroupPermission", {userGroupId, userPermissionId: "DATABASE_ADMIN", fromDate: 0})
                make(SECURITY + "UserGroupMember", {userGroupId, userId: id("BOB"), fromDate: 0})
            })
            const elsewhere = [add({memberUserIds: id("LEE")}).startsWith("error:"), made().length]
            const answers = [shown(), add()]
            const {driveId} = made()[0]
            const sees = name => json(name, "Files/filesData", {}).driveList.some(drive => drive.driveId === driveId)
            return {
                before,
                elsewhere,
                answers,
                sees: ["BOB", "SAM", "GUS"].map(sees),
                read: page("SAM", "Files/download", {driveId, path: "hcf-there.txt"}),
                write: Number(run("SAM", FILES + "get#DriveAccess", {driveId}).level)
            }
        } finally {
            system(() => {
                for (const {driveId} of made()) {
                    for (const name of ["ResourceRecent", "ResourceDriveMember", "ResourceDrive"])
                        ec.entity.find("moqui.resource." + name).condition({driveId}).deleteAll()
                    ec.entity.find("moqui.resource.ResourceDiskRoot").condition({diskRootName: "dir_" + driveId}).deleteAll()
                }
                for (const name of ["UserGroupMember", "UserGroupPermission", "UserGroup"])
                    ec.entity.find(SECURITY + name).condition({userGroupId}).deleteAll()
                ec.resource.makeChangeSet("runtime://").delete(PLACE).commit(null)
            })
        }
    },
    then({before, elsewhere, answers, sees, read, write}) {
        before == [false, true, 0]
        elsewhere == [true, 0]
        answers == [true, ""]
        sees == [true, true, false]
        read == "There before"
        write == 1
    }
})

// ----- what a child shares by name with a guest, and with somebody of a household that theirs trusts (design-core-apps.md §4.8, T2, T10) -----
const trusts = (from, to) =>
    system(() =>
        make("mantle.party.PartyRelationship", {
            relationshipTypeEnumId: "PrtTrustedHousehold",
            fromPartyId: from,
            fromRoleTypeId: "OrgHousehold",
            toPartyId: to,
            toRoleTypeId: "OrgHousehold",
            fromDate: Date.now() - 60000
        })
    )
const INVITES = "mantle.party.HouseholdInvitationServices."
const poem = {}
const shares = name =>
    posted("SAM", "Files/share", {...poem, permissionEnumId: "RspView", shareWith: "user:" + id(name)})
const invites = name => posted("SAM", "Calendar/EventDetail/addAttendees", {workEffortId: ids.recital, partyIds: id(name)})
const isOn = () => names(rows("mantle.work.effort.WorkEffortParty", {workEffortId: ids.recital}))
const targets = () =>
    Array.from(run("SAM", COMMONS + "DriveServices.search#ShareTargets", {term: "", ...poem}).optionList, row => row.value.replace("user:HCF_", ""))
const LETS = "An organizer of the household says who may share with a guest"

feature("a child asks who lives with them to an event of theirs, and shares neither that nor a file with a guest whom nobody trusts", {
    when() {
        poem.driveId = json("SAM", "Files/filesData", {}).personalDriveId
        const {defaultCalendarId: calendarId} = json("SAM", "Calendar/calendarSetup", {})
        posted("SAM", "Files/saveText", {driveId: poem.driveId, path: "", name: "hcf-poem.txt", text: "The oak and I"})
        poem.path = "hcf-poem.txt"
        const event = {start: day + " 16:00", end: day + " 17:00", workEffortName: "HCF Recital", calendarId}
        ids.recital = JSON.parse(posted("SAM", "Calendar/createEvent", event) || "{}").workEffortId
        return {shared: ["GUS", "LEE"].map(shares), invited: ["CAROL", "GUS"].map(invites), on: isOn(), targets: targets()}
    },
    then({shared, invited, on, targets}) {
        shared[0].includes(LETS)
        shared[1].includes("Share with somebody of the household, or with all of it")
        invited[0].startsWith("error:") == false
        invited[1].includes(LETS)
        on == "CAROL,SAM"
        targets.includes("CAROL") && !targets.includes("GUS") && !targets.includes("LEE")
    }
})

feature("a notice with a file's name goes to a child of another household where theirs trusts this one, and who shares reads the same", {
    when() {
        system(() => {
            person("KIT", true)
            joins("KIT", "SMITH", "Child", "CHILD")
            joins("KIT", "JONES", "Guest", "GUEST")
        })
        const {personalDriveId: driveId} = json("BOB", "Files/filesData", {})
        const tells = path => {
            posted("BOB", "Files/saveText", {driveId, path: "", name: path, text: "Soup"})
            const {shareId, message, notifiedUserIds} = run("BOB", COMMONS + "DriveServices.share#Item", {driveId, path, shareWith: "user:" + id("KIT")})
            const told = rows("moqui.security.user.NotificationMessageUser", {userId: id("KIT")}).length
            return {isShared: !!shareId, message, notified: Array.from(notifiedUserIds).join(), told}
        }
        const before = tells("hcf-one.txt")
        trusts(id("SMITH"), HOME)
        const after = tells("hcf-two.txt")
        for (const path of ["hcf-one.txt", "hcf-two.txt"]) run("BOB", FILES + "trash#Resource", {driveId, path})
        return {before, after}
    },
    then({before, after}) {
        before == {isShared: true, message: "Shared hcf-one.txt", notified: id("KIT"), told: 0}
        after == {isShared: true, message: "Shared hcf-two.txt", notified: id("KIT"), told: 1}
    }
})

feature("by it a child asks in somebody of a household that theirs and that one trust, who agrees and has that thing until the trust ends", {
    when() {
        trusts(HOME, id("SMITH"))
        const offered = targets().includes("LEE")
        const asked = [shares("LEE"), invites("LEE")].map(text => text.startsWith("error:"))
        const {mediaCollectionId} = run("SAM", "mantle.media.MediaCollectionServices.create#MediaCollection", {collectionName: "The lake"})
        const {whomList} = run("SAM", "ironstone.home.AlbumServices.get#ShareDialog", {mediaCollectionId})
        const isListed = Array.from(whomList).some(row => row.key === id("LEE"))
        const album = run("SAM", "ironstone.home.AlbumServices.share#Thing", {mediaCollectionId, whom: id("LEE")}).message
        // a calendar to see when they are busy, and a folder to put files in
        const {calendarId} = run("SAM", "mantle.work.CalendarServices.create#Calendar", {calendarName: "Swimming", ownerPartyId: id("SAM"), calendarKindEnumId: "CalkPersonal"})
        run("SAM", FILES + "create#Folder", {driveId: poem.driveId, path: "", name: "hcf-drop"})
        asked.push(
            posted("SAM", "Settings/Calendars/shareCalendar", {calendarId, shareUserId: id("LEE"), permissionEnumId: "CalpFreeBusy"}).startsWith("error:"),
            posted("SAM", "Files/share", {driveId: poem.driveId, path: "hcf-drop", permissionEnumId: "RspUpload", shareWith: "user:" + id("LEE")}).startsWith("error:")
        )
        const gave = () => [
            rows("mantle.work.calendar.CalendarShare", {calendarId, userId: id("LEE")}),
            rows("moqui.resource.ResourceShare", {driveId: poem.driveId, path: "hcf-drop", userId: id("LEE")})
        ].map(list => Array.from(list, row => row.permissionEnumId).join())
        const albums = () => rows("mantle.media.MediaShare", {mediaCollectionId, userId: id("LEE")}).length
        const place = () => rows("mantle.party.HouseholdMember", {organizationPartyId: HOME, partyId: id("LEE")})[0]
        const before = {isOn: isOn(), albums: albums(), hasPlace: !!place(), read: page("LEE", "Files/download", {...poem, householdPartyId: HOME})}
        const [invitation] = run("LEE", INVITES + "find#OwnInvitations", {}).invitationList
        const things = Array.from(invitation.thingList, thing => thing.typeText).sort().join()
        const {step} = run("LEE", INVITES + "answer#OwnInvitation", {householdInvitationId: invitation.householdInvitationId, agree: true})
        const after = {isOn: isOn(), albums: albums(), gave: gave(), read: page("LEE", "Files/download", {...poem, householdPartyId: HOME})}
        const {memberKindEnumId, trustedPartyId} = place()
        run("BOB", "mantle.party.HouseholdServices.end#TrustedHousehold", {organizationPartyId: HOME, trustedPartyId: id("SMITH")})
        return {offered: offered && isListed, asked, album, before, things, step, after, kind: memberKindEnumId, trustedPartyId, isOver: !!place().thruDate,
            last: page("LEE", "Files/download", {...poem, householdPartyId: HOME})}
    },
    then(it) {
        it.offered && it.asked == [false, false, false, false] && it.album.includes("is asked to be a guest here")
        it.before.isOn == "CAROL,SAM" && it.before.albums == 0 && !it.before.hasPlace && it.before.read != "The oak and I"
        it.things == "Album,Calendar,Event,File,Folder"
        it.step == "done"
        it.after.isOn == "CAROL,LEE,SAM" && it.after.albums == 1
        it.after.gave == ["CalpFreeBusy", "RspUpload"]
        it.after.read == "The oak and I"
        it.kind == "HmkGuest" && it.trustedPartyId == id("SMITH")
        it.isOver
        it.last != "The oak and I"
    }
})
feature("the user groups that Accounting offers an administrator of every organization are no household's", {
    when() {
        const Accounting = () => ec.resource.script("component://mr-boss/service/ironstone/accounting/Accounting.js")
        const found = term =>
            system(() => Array.from(Accounting().execute("choices", {choice: "groups", organizationPartyId: id("WORKS"), term}).options, row => row.value))
        const {description} = rows("moqui.security.UserGroup", {userGroupId: profile().audienceUserGroupId})[0]
        return {theirs: found(description).join(), others: found("ADMIN").includes("ADMIN")}
    },
    then({theirs, others}) {
        theirs == ""
        others == true
    }
})

feature(
    "who may edit a folder that somebody there shared puts a file of it in the trash, and the link of the share opens in their household",
    {
        when() {
            const file = "HCF Trip/list.txt"
            posted("CAROL", "Files/newFolder", {driveId: ids.carol, path: "", name: "HCF Trip"})
            for (const name of ["list.txt", "route.txt"])
                posted("CAROL", "Files/saveText", {driveId: ids.carol, path: "HCF Trip", name, text: "Tent"})
            posted("CAROL", "Files/share", {
                driveId: ids.carol,
                path: "HCF Trip",
                shareWith: "user:" + id("SAM"),
                permissionEnumId: "RspEdit"
            })
            const trashed = path =>
                Array.from(
                    JSON.parse(posted("SAM", "Files/trash", {driveId: ids.carol, pathListJson: JSON.stringify([path])}) || "{}")
                        .trashList || []
                )
            const outcomes = [file, "hcf-map.txt"].map(path =>
                trashed(path)
                    .map(row => row.outcome)
                    .join()
            )
            // of two households, and the other one is the one they chose last
            system(() => {
                joins("SAM", "SMITH", "Guest", "GUEST")
                const last = {userId: id("SAM"), preferenceKey: "home.household", preferenceValue: id("SMITH")}
                call("store#moqui.security.UserPreference", last)
            })
            login(id("SAM"), PASSWORD)
            try {
                const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml").renderMode("html")
                const record = {recordEntityName: "moqui.resource.ResourceDrive", id: ids.carol}
                const opens = path =>
                    test.render("apps/Today/openRecord", {...record, view: "shared", file: path}, "get").header("Location")
                return {outcomes, links: ["HCF Trip/route.txt", "hcf-map.txt"].map(opens), carol: ids.carol}
            } finally {
                ec.message.clearAll()
                for (const key of KEYS) ec.user.context.remove(key)
                login("john.doe")
            }
        },
        then({outcomes, links, carol}) {
            outcomes == ["trashed", "failed"]
            links[0] == `/qapps/HomeCommons/Files?householdPartyId=${HOME}&file=HCF%20Trip%2Froute.txt&view=shared&drive=${carol}`
            links[1] == "/qapps/Today/HouseholdChoice?why=record"
        }
    }
)

feature("a drive of one's own stays when somebody on it leaves, who has it no more, and when one leaves oneself", {
    when() {
        posted("CAROL", "Files/Drives/createDrive", {
            driveName: "HCF Boat",
            storage: "folder",
            memberUserIds: [id("BOB"), id("GUS")].join()
        })
        const [{driveId}] = rows("moqui.resource.ResourceDrive", {driveName: "HCF Boat"})
        const names = name => sorted(json(name, "Files/filesData", {}).driveList, "driveName")
        const has = () => ["CAROL", "BOB"].map(name => names(name).includes("HCF Boat"))
        const members = () =>
            rows("moqui.resource.ResourceDriveMember", {driveId})
                .filter(row => !row.thruDate)
                .map(row => row.userId)
                .sort()
                .join()
        const [{householdMemberId}] = rows("mantle.party.HouseholdMember", {partyId: id("GUS"), organizationPartyId: HOME})
        const before = has()
        const {error} = run("BOB", "mantle.party.HouseholdServices.end#Member", {organizationPartyId: HOME, householdMemberId, endReason: "Moved away"})
        const after = has()
        const left = members()
        // somebody who left and is on it still: their name is there to take off
        system(() =>
            make("moqui.resource.ResourceDriveMember", {driveId, userId: id("GUS"), permissionEnumId: "RdpView", fromDate: 0})
        )
        const settings = page("CAROL", "Files/DriveSettings", {driveId}, {mode: "html"})
        const again = has()
        const removed = run("CAROL", FILES + "remove#DriveMember", {driveId, userId: id("GUS")})
        return {before, error, after, left, named: settings.includes(id("GUS")), again, removed, members: members(), driveId}
    },
    then({before, error, after, left, named, again, removed, members, driveId}) {
        ids.boat = driveId
        before == [true, true]
        !error
        after == [true, true]
        left == id("BOB")
        named == true
        // the others see it again once they are off it
        again == [true, false]
        removed.removedCount == 1
        members == id("BOB")
    }
})

feature("who leaves says which of the files they share with the household stay there as a copy", {
    when() {
        const {driveId, audienceUserGroupId} = profile()
        const share = path => {
            posted("CAROL", "Files/saveText", {driveId: ids.carol, path: "", name: path, text: "Soup"})
            posted("CAROL", "Files/share", {
                driveId: ids.carol,
                path,
                shareWith: "group:" + audienceUserGroupId,
                permissionEnumId: "RspView"
            })
        }
        share("hcf-soup.txt")
        share("hcf-diary.txt")
        // a try before this one stopped within a folder, which Bob put a note into since
        const file = (name, drive, path, text) => {
            const [{rootLocation}] = rows("moqui.resource.ResourceDrive", {driveId: drive})
            doing(name, () => ec.resource.getLocationReference(rootLocation + "/" + path).putText(text), 0, "HomeCommons")
        }
        for (const name of ["cake.txt", "pie.txt"]) file("CAROL", ids.carol, "hcf-recipes/" + name, "Sugar")
        run("CAROL", FILES + "share#Resource", {
            driveId: ids.carol,
            path: "hcf-recipes",
            sharedWithUserGroupId: audienceUserGroupId,
            permissionEnumId: "RspView"
        })
        const toPath = "From CAROL Jones"
        file("CAROL", driveId, toPath + "/hcf-letter.txt", "Before")
        const [{householdMemberId}] = rows("mantle.party.HouseholdMember", {partyId: id("CAROL"), organizationPartyId: HOME})
        const copying = {path: "hcf-recipes", date: Date.now(), nameList: ["hcf-letter.txt"]}
        const tried = JSON.stringify({householdMemberId, date: Date.now(), toPath, doneList: [], copying})
        doing("CAROL", () => ec.user.setPreference("ironstone.home.leavingFiles", tried), 0, "HomeCommons")
        file("CAROL", driveId, toPath + "/hcf-recipes/cake.txt", "Sug")
        file("BOB", driveId, toPath + "/hcf-recipes/note.txt", "For Sam")
        // what she shares with all of the household is not shared with herself
        const incoming = ["CAROL", "SAM"].map(name =>
            sorted(
                Array.from(run(name, FILES + "get#Shares", {}).incomingList).filter(row => /^hcf-/.test(row.path)),
                "path"
            )
        )
        const items = Array.from(
            run("CAROL", "ironstone.home.PeopleServices.find#LeavingItems", {householdPartyId: HOME}).itemList || []
        )
        const answers = Object.fromEntries(items.map(row => [row.answerKey, row.title === "hcf-diary.txt" ? "none" : "copy"]))
        const {error} = run("CAROL", "ironstone.home.PeopleServices.leave#Household", {householdPartyId: HOME, answers})
        const names = path => sorted(run("BOB", FILES + "list#Folder", {driveId, path}).fileList, "name")
        // in HOME with no household her own drive is there, with Bob still on it
        const boat = doing(
            "CAROL",
            () => {
                Access().enterHousehold(null)
                return {
                    level: ec.service
                        .sync()
                        .name(FILES + "get#DriveAccess")
                        .parameters({driveId: ids.boat})
                        .call().level
                }
            },
            0,
            "Today"
        )
        // and in HOME, which she is not of now, it is closed to Bob: he neither reads it nor empties its trash
        const {level, canWrite, canTrash} = run("BOB", FILES + "get#DriveAccess", {driveId: ids.boat})
        return {
            boat: Number(boat.level),
            boatOfBob: [Number(level), canWrite, canTrash],
            incoming,
            items: sorted(items, "title"),
            error,
            top: names(""),
            copied: ["", "/hcf-recipes", "/hcf-recipes (2)"].map(path => names(toPath + path)),
            sam: sorted(run("SAM", FILES + "get#Shares", {}).incomingList, "path")
        }
    },
    then({incoming, items, error, top, copied, sam, boat, boatOfBob}) {
        boat == 3
        boatOfBob == [0, false, false]
        incoming == ["", "hcf-diary.txt,hcf-recipes,hcf-soup.txt"]
        items == "hcf-diary.txt,hcf-recipes,hcf-soup.txt"
        !error
        top.includes("From CAROL Jones") == true && !top.includes("From CAROL Jones (2)")
        copied == ["hcf-letter.txt,hcf-recipes,hcf-recipes (2),hcf-soup.txt", "note.txt", "cake.txt,pie.txt"]
        sam == ""
    }
})
