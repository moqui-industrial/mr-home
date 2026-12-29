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
            const meetings = as => sorted(as("ironstone.comms.CommsHomeServices.get#HomeMeetings", {}).meetingList, "title")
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
        drives == [[personal[0], driveId].sort().join(), [personal[1], driveId].sort().join(), personal[2]]
        shared == "hcf-map.txt"
        reads == ["Lights out at ten", "Left at the oak"]
        hidden == ["", ""]
        records == [0, 0]
        made[0].includes("A drive at home is a plain folder") == true
        made[1] == ""
        has(tui, "hcf-rules.txt", "Records") == "hcf-rules.txt"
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
        // what she shares with all of the household is not shared with herself
        const incoming = ["CAROL", "SAM"].map(name => sorted(run(name, FILES + "get#Shares", {}).incomingList, "path"))
        const items = Array.from(
            run("CAROL", "ironstone.home.PeopleServices.find#LeavingItems", {householdPartyId: HOME}).itemList || []
        )
        const answers = Object.fromEntries(items.map(row => [row.answerKey, row.title === "hcf-soup.txt" ? "copy" : "none"]))
        const {error} = run("CAROL", "ironstone.home.PeopleServices.leave#Household", {householdPartyId: HOME, answers})
        const names = path => sorted(run("BOB", FILES + "list#Folder", {driveId, path}).fileList, "name")
        return {
            incoming,
            items: sorted(items, "title"),
            error,
            top: names(""),
            copied: names("From CAROL Jones"),
            sam: sorted(run("SAM", FILES + "get#Shares", {}).incomingList, "path")
        }
    },
    then({incoming, items, error, top, copied, sam}) {
        incoming == ["", "hcf-diary.txt,hcf-soup.txt"]
        items == "hcf-diary.txt,hcf-soup.txt"
        !error
        top.includes("From CAROL Jones") == true
        copied == "hcf-soup.txt"
        sam == ""
    }
})
