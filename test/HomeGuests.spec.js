// A guest of a household in HOME (plan/design-core-apps.md §4.3): the steps that say what they are invited to, the page of their
// invitation, and what they reach of it in Files, Calendar and Today. Bob Jones organizes Jones Household with Carol, and Sam is a child there. Gus
// makes an account by the link. Carol organizes the household too. The rules are Mantle's HouseholdGuests.spec.js.
// Run: ./moq test mr-home --spec HomeGuests
const {id, make, rows, system, organization, person, joins, doing, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HGU", call, login, signedInAgo})
const FILES = "org.moqui.resource.FileServices."
const HOME = id("JONES")
const things = {}
const day = 86400000
const dayText = days => new Date(Date.now() + days * day).toISOString().slice(0, 10)
// the events of this spec: one without an organization, of another spec in the database, is on everybody's calendar
const titles = list =>
    Array.from(list || [], row => row.title)
        .filter(title => title.startsWith("HGU "))
        .sort()
        .join()

// One session of a person at the pages of HOME, as their browser is: go(path, parameters, method, mode) answers {output, errors}
function visit(name, steps) {
    login(id(name), PASSWORD)
    signedInAgo(0)
    const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml")
    try {
        return steps((path, parameters = {}, method = "get", mode = null) => {
            if (mode) test.renderMode(mode)
            const standalone = mode ? {lastStandalone: "true"} : {}
            const {output, errorMessages} = test.render(
                path.startsWith("menuData/") ? path : "apps/" + path,
                {...standalone, householdPartyId: HOME, ...parameters},
                method
            )
            ec.message.clearErrors()
            return {output: String(output || ""), errors: Array.from(errorMessages || []).join()}
        })
    } finally {
        ec.message.clearAll()
        for (const key of ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"])
            ec.user.context.remove(key)
        login("john.doe")
    }
}
// The page of an invitation, for nobody signed in
function invitation(token, path = "", parameters = {}, method = null) {
    logout()
    try {
        const {output, errorMessages} = ec.screen
            .makeTest()
            .rootScreen("component://mr-home/screen/JoinHousehold.xml")
            .renderMode("tui")
            .render(path, {token, tokenRoute: {name: "h", token, basePath: "/h/" + token}, ...parameters}, method)
        return {output: String(output || ""), errors: Array.from(errorMessages || []).join()}
    } finally {
        ec.message.clearErrors()
        login("john.doe")
    }
}

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            for (const name of ["BOB", "CAROL", "SAM"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "ORGANIZER")
            joins("SAM", "JONES", "Child", "CHILD")
        })
        const inHome = (service, parameters = {}) =>
            doing("BOB", () => {
                ec.resource.script("component://mr-mantle/service/mantle/Access.js").enterHousehold(HOME)
                return ec.service.sync().name(service).parameters(parameters).call()
            })
        const {isComplete, error} = inHome("mantle.party.HouseholdServices.make#SharedThings", {organizationPartyId: HOME})
        if (!isComplete) throw new Error(error || "The household's things were not made")
        const {driveId} = inHome(FILES + "ensure#PersonalDrive")
        for (const name of ["Trip, summer", "Taxes"]) inHome(FILES + "create#Folder", {driveId, name})
        const {calendarId} = rows("mantle.party.HouseholdProfile", {organizationPartyId: HOME})[0]
        const event = (workEffortName, estimatedStartDate) =>
            system(() => {
                const values = {workEffortTypeEnumId: "WetEvent", statusId: "WeInPlanning", ownerPartyId: id("BOB")}
                const {workEffortId} = make("mantle.work.effort.WorkEffort", {
                    ...values,
                    workEffortName,
                    estimatedStartDate,
                    estimatedCompletionDate: estimatedStartDate + 1800000
                })
                make("mantle.work.calendar.CalendarWorkEffort", {calendarId, workEffortId})
                return workEffortId
            })
        const task = workEffortName =>
            system(
                () =>
                    make("mantle.work.effort.WorkEffort", {
                        workEffortTypeEnumId: "WetTask",
                        statusId: "WeInPlanning",
                        ownerPartyId: HOME,
                        organizationPartyId: HOME,
                        workEffortName,
                        estimatedCompletionDate: Date.now()
                    }).workEffortId
            )
        Object.assign(things, {driveId, reunion: event("HGU Reunion", Date.now() + 60000), tent: task("HGU Tent")})
        event("HGU Dentist", Date.now() + 120000)
        task("HGU Bins")
    }
})

feature(
    "who adds a guest says what they are invited to, on a step that a child's adding does not have, and reads it before it is done",
    {
        when() {
            return visit("BOB", go => {
                const who = (householdBundleId, more) =>
                    go(
                        "Household/People/AddPerson/Who/who",
                        {firstName: "Gus", lastName: "Jones", householdBundleId, ...more},
                        "post"
                    ).errors
                const steps = () => go("menuData/apps/Household/People/AddPerson/SignIn").output.includes("Invited to")
                const child = who("HOME_CHILD") + steps()
                const guest = who("HOME_GUEST", {thing: "event:" + things.reunion}) + steps()
                const find = term => JSON.parse(go("Household/People/AddPerson/Things/findThings", {term}).output)
                const [folder] = find("summer")
                const thingKeys = ["event:" + things.reunion, folder.value, "task:" + things.tent]
                const chosen = go("Household/People/AddPerson/Things", {}, "get", "tui").output.includes(
                    "event:" + things.reunion
                )
                go("Household/People/AddPerson/Things/things", {thingKeys, untilDay: dayText(9)}, "post")
                go("Household/People/AddPerson/SignIn/signIn", {how: "link"}, "post")
                const review = go("Household/People/AddPerson/Review", {}, "get", "tui").output
                const added = go("Household/People/AddPerson/Review/add", {}, "post").errors
                things.token = /\/h\/([\w-]{20,})/.exec(go("Household/Invitations", {}, "get", "tui").output)?.[1]
                const again = find(thingKeys.join())
                return {child, guest, folder, chosen, review, added, again: again.map(row => row.label).join("; ")}
            })
        },
        then(it) {
            it.child == "false"
            it.guest == "true"
            it.folder.label.startsWith("Folder: Trip, summer (")
            it.chosen == true
            ;["Event: HGU Reunion", "Folder: Trip, summer", "Task: HGU Tent", "They are a guest until"].filter(
                text => !it.review.includes(text)
            ) == []
            it.added == ""
            it.again.includes("Folder: Trip, summer") && it.again.includes("Task: HGU Tent")
            !!things.token == true
        }
    }
)

feature("the invitation says what it is for, and the guest reaches that in Files, Calendar and Today, and nothing else", {
    when() {
        const {output} = invitation(things.token)
        const username = id("GUS")
        const account = {username, newPassword: PASSWORD, newPasswordVerify: PASSWORD}
        const {errors} = invitation(things.token, "createAccount", account, "post")
        const {driveId} = things
        const seen = visit("GUS", go => {
            const json = (path, parameters) => JSON.parse(go(path, parameters).output || "{}")
            const calendarIds = Array.from(json("HomeCommons/Calendar/calendarSetup").calendarList, row => row.calendarId).join()
            const range = {start: dayText(-1), end: dayText(2), calendarIds}
            const today = go("Today/Home/day").output
            return {
                calendar: titles(json("HomeCommons/Calendar/calendarEvents", range).eventList),
                today: ["Reunion", "Tent", "Dentist", "Bins"].filter(name => today.includes("HGU " + name)).join(),
                event: go("HomeCommons/Calendar/EventDetail", {workEffortId: things.reunion}, "get", "tui").output.includes(
                    "HGU Reunion"
                ),
                files: ["Trip, summer", "Taxes"].map(path =>
                    Array.isArray(json("HomeCommons/Files/folder", {drive: driveId, driveId, path}).fileList)
                )
            }
        })
        return {output, errors, ...seen}
    },
    then(it) {
        ;["Event: HGU Reunion", "Folder: Trip, summer", "Task: HGU Tent", "You are a guest until"].filter(
            text => !it.output.includes(text)
        ) == []
        it.errors == ""
        it.calendar == "HGU Reunion"
        it.today == "Reunion,Tent"
        it.event == true
        it.files.join() == "true,false"
    }
})

feature("an event's page and the files offer to invite somebody from outside to who may invite a guest", {
    when() {
        const page = name =>
            visit(name, go => [
                go(
                    "HomeCommons/Calendar/EventDetail",
                    {workEffortId: things.reunion, tab: "attendees"},
                    "get",
                    "tui"
                ).output.includes("Invite somebody from outside"),
                !!JSON.parse(go("HomeCommons/Files/filesData").output).inviteOutside
            ])
        return {bob: page("BOB").join(), sam: page("SAM").join()}
    },
    then(it) {
        it.bob == "true,true"
        it.sam == "false,false"
    }
})

feature("another organizer who makes the link anew reads beside it, and in the list, what they may not give", {
    when() {
        const waiting = () => rows("mantle.party.HouseholdInvitation", {organizationPartyId: HOME, statusId: "HinvWaiting"})
        visit("BOB", go => {
            const step = (path, parameters) => go("Household/People/AddPerson/" + path, parameters, "post")
            step("Who/who", {firstName: "Gil", lastName: "Jones", householdBundleId: "HOME_GUEST"})
            step("Things/things", {thingKeys: ["event:" + things.reunion, "drive:" + things.driveId + ":Taxes"]})
            step("SignIn/signIn", {how: "link"})
            step("Review/add")
        })
        const [{householdInvitationId}] = waiting()
        return visit("CAROL", go => {
            const list = () => go("Household/Invitations", {}, "get", "tui").output
            const before = list()
            const {errors} = go(
                "Household/Invitations/renew",
                {householdInvitationId, personName: "Gil Jones", showLink: "Y"},
                "post"
            )
            return {before, errors, shown: list(), after: list()}
        })
    },
    then({before, errors, shown, after}) {
        before.includes("Something of BOB Jones") && !before.includes("not given")
        errors == ""
        shown.includes("With this link: Something you cannot see, not given.")
        after.includes("Something you cannot see, not given") && !after.includes("With this link")
    }
})
