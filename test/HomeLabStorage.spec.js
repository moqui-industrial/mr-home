// Home Lab's Storage (plan/design-core-apps.md §10.3, §13.2; service/ironstone/home/HomeLabStorage.js): a person reads what their own things take and what
// the household's drive takes, and nobody what another person uses, or that they have something. Bob Jones organizes the Jones household and has a business
// here too, Carol lives there, Sam is a child of it, Gus a guest; Lee has another household. Carol looks after the server.
// Run: ./moq test mr-home --spec HomeLabStorage
const {id, make, change, rows, system, organization, person, joins, doing, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HLS", call, login, signedInAgo})
const FILES = "org.moqui.resource.FileServices."
const DRIVE = "moqui.resource.ResourceDrive"
const homeOf = name => id(name === "LEE" ? "SMITH" : "JONES")
const lab = (name, service, parameters = {}) =>
    doing(
        name,
        () => {
            ec.service
                .sync()
                .name("ironstone.home.ContextServices.get#HouseholdContext")
                .parameters({householdPartyId: homeOf(name), appKey: "HomeLab"})
                .call()
            return ec.service.sync().name(service).parameters(parameters).call()
        },
        0,
        // a guest has no Home Lab: what the service itself answers one
        name === "GUS" ? "Today" : "HomeLab"
    )
const storage = name => {
    const {error, warnings, useList, quotaText, keptText, folders, household, disks} = lab(
        name,
        "ironstone.home.HomeLabServices.get#StorageUse"
    )
    const list = (found, text) => Array.from(found || [], text)
    const sizes = row => `${row.name}: ${row.sizeText}`
    return {
        error,
        warnings: list(warnings, String),
        use: list(useList, row => `${row.title}${row.note && " (" + row.note + ")"}: ${row.sizeText}`),
        links: list(useList, row => row.link).filter(Boolean),
        folders: list(folders, sizes),
        household: household && household.sizeText,
        householdFolders: list(household?.folders, sizes),
        householdKept: household?.keptText,
        quotaText,
        keptText,
        disks: list(disks, row => row.stateText)
    }
}
const personal = name => rows(DRIVE, {ownerUserId: id(name), driveKindEnumId: "RdkPersonal"})[0]?.driveId
const shared = home => rows("mantle.party.HouseholdProfile", {organizationPartyId: id(home)})[0].driveId
function put(name, driveId, folder, bytes) {
    if (folder) lab(name, FILES + "create#Folder", {driveId, name: folder})
    const {error} = lab(name, FILES + "save#Text", {
        driveId,
        path: (folder ? folder + "/" : "") + "one.txt",
        text: "x".repeat(bytes)
    })
    if (error) throw new Error(error)
}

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
            make("moqui.security.UserGroupMember", {userGroupId: "HOME_LAB_OPERATORS", userId: id("CAROL"), fromDate: 0})
        })
        for (const name of ["BOB", "LEE"]) {
            const {error} = lab(name, "mantle.party.HouseholdServices.make#SharedThings", {organizationPartyId: homeOf(name)})
            if (error) throw new Error(error)
        }
        for (const name of ["BOB", "CAROL"]) lab(name, FILES + "get#UserDrives")
        put("BOB", personal("BOB"), "Taxes", 3072)
        put("BOB", personal("BOB"), null, 512)
        put("CAROL", personal("CAROL"), "Surprise for Bob", 5120)
        put("BOB", shared("JONES"), "Recipes", 2048)
        put("LEE", shared("SMITH"), "Boat", 1024)
        // a drive that Carol shares with the household is hers, and not a part of what Bob uses
        const {driveId, error} = lab("CAROL", FILES + "create#Drive", {driveName: "Garden plans"})
        if (error) throw new Error(error)
        put("CAROL", driveId, null, 700)
        lab("CAROL", FILES + "add#DriveMember", {driveId, userId: id("BOB"), permissionEnumId: "RdpView"})
        system(() => {
            make("moqui.chat.ChatRoom", {chatRoomId: id("ROOM")})
            for (const [name, fileSize, renditionSize] of [
                ["CAROL", 4096, 1024],
                ["CAROL", 1024, null],
                ["SAM", 2048, null]
            ])
                make("moqui.chat.ChatAttachment", {chatRoomId: id("ROOM"), fileSize, renditionSize, uploadedByUserId: id(name)})
            const account = (name, emailAddress, more) =>
                make("moqui.basic.email.EmailAccount", {
                    emailAccountId: id(name),
                    emailAddress,
                    accountKindEnumId: "EakHosted",
                    statusId: "EasActive",
                    ...more
                })
            account("MAIL", "carol@example.com", {ownerUserId: id("CAROL"), quotaBytes: 10240})
            account("SALES", "sales@example.com", {ownerUserId: id("CAROL"), accountKindEnumId: "EakShared"})
            for (const name of ["MAIL", "SALES"])
                make("moqui.basic.email.EmailMessage", {emailAccountId: id(name), messageSize: 9728})
        })
    }
})

feature("everybody reads what their own things take and what the household's drive takes, and nothing of another's", {
    when() {
        const bob = storage("BOB")
        const told = ["Surprise", "Garden", "5.0 KB", "carol@", "700 B"].filter(part => JSON.stringify(bob).includes(part)).join()
        return {bob, told, carol: storage("CAROL"), sam: storage("SAM"), lee: storage("LEE"), gus: storage("GUS")}
    },
    then({bob, told, carol, sam, lee, gus}) {
        bob.error == null
        bob.use == ["My files: 3.5 KB"]
        bob.folders == ["Taxes: 3.0 KB", "Not in a folder: 512 B"]
        bob.links == ["/qapps/HomeCommons/Files?householdPartyId=" + id("JONES") + "&drive=" + personal("BOB")]
        bob.household == "2.0 KB"
        bob.householdFolders == ["Recipes: 2.0 KB"]
        // an organizer is told nothing of Carol: neither a name nor a size
        told == ""
        carol.use ==
            [
                "My files: 5.0 KB",
                "Garden plans (Files you share): 700 B",
                "Mail (carol@example.com): 9.5 KB of 10.0 KB",
                "Messages (Pictures and files you sent): 6.0 KB"
            ]
        carol.warnings == ["The mail of carol@example.com is nearly full: 9.5 KB of 10.0 KB."]
        // a child has the household's files as its other people do
        sam.use == ["My files: 0 B", "Messages (Pictures and files you sent): 2.0 KB"]
        sam.householdFolders == bob.householdFolders
        lee.householdFolders == ["Boat: 1.0 KB"]
        gus.household == null
        gus.use == ["My files: 0 B"]
    }
})

feature("the server's disks are for who looks after it", {
    when() {
        const full = withConf("resource-watch@disk-warning", "0.01", () => storage("CAROL").disks)
        return {full, bob: storage("BOB").disks, sam: storage("SAM").disks}
    },
    then({full, bob, sam}) {
        full.length > 0
        full.includes("Nearly full") == true
        bob.length + sam.length == 0
    }
})

feature("what is nearly full or full says so, by what the quota counts", {
    when() {
        const limit = (driveId, quota) => system(() => change(DRIVE, {driveId, ...quota}))
        limit(personal("BOB"), {quotaBytes: 3700})
        limit(shared("JONES"), {quotaBytes: 2048, quotaFiles: 100})
        const [bob, sam] = [storage("BOB"), storage("SAM")]
        limit(personal("BOB"), {quotaBytes: 35840, quotaFiles: 2})
        limit(shared("JONES"), {quotaBytes: null, quotaFiles: null})
        return {bob, sam, roomy: storage("BOB")}
    },
    then({bob, sam, roomy}) {
        bob.warnings ==
            [
                "Your files are nearly full: 3.5 KB of 3.6 KB.",
                "The household's files are full: 2.0 KB of 2.0 KB. Nothing more is taken."
            ]
        bob.quotaText == "Your files take 3.5 KB of the 3.6 KB you may have."
        sam.warnings == ["The household's files are full: 2.0 KB of 2.0 KB. Nothing more is taken."]
        roomy.warnings == ["Your files are full: 2 files of 2 files. Nothing more is taken."]
    }
})

feature("the recordings of one's calls count with one's files, and past the time for counting a drive is not said to be whole", {
    when() {
        const driveId = personal("BOB")
        const limit = quota => system(() => change(DRIVE, {driveId, ...quota}))
        system(() => {
            make("moqui.call.CallRecording", {callRecordingId: id("TAPE"), ownerUserId: id("BOB")})
            make("moqui.call.CallRecordingSegment", {callRecordingId: id("TAPE"), byteSize: 6144})
        })
        limit({quotaBytes: 10240, quotaFiles: null})
        const bob = storage("BOB")
        limit({quotaBytes: null})
        // with no time left only what is at the top is counted
        const {count} = ec.resource.script("component://mr-home/service/ironstone/home/HomeLabStorage.js")
        const {drive} = lab("BOB", FILES + "get#DriveAccess", {driveId})
        const {bytes, isWhole} = system(() => count(drive, Date.now() - 1))
        return {bob, short: [bytes, isWhole]}
    },
    then({bob, short}) {
        bob.use == ["My files: 3.5 KB", "Recordings of my calls: 6.0 KB"]
        bob.quotaText == "Your files and recordings take 9.5 KB of the 10.0 KB you may have."
        bob.warnings == ["Your files are nearly full: 9.5 KB of 10.0 KB."]
        short == [512, false]
    }
})

feature("a count that is kept is answered to who has the drive, and a quick one is made anew", {
    when() {
        const cache = ec.cache.getCache("ironstone.home.storage")
        const quick = cache.get(shared("JONES"))
        cache.put(
            shared("JONES"),
            JSON.stringify({
                bytes: 1073741824,
                isWhole: false,
                parts: [{kind: "trash", name: ".trash", bytes: 1073741824}],
                countedDate: Date.now()
            })
        )
        try {
            return {quick, carol: storage("CAROL"), lee: storage("LEE"), gus: storage("GUS")}
        } finally {
            cache.clear()
        }
    },
    then({quick, carol, lee, gus}) {
        quick == null
        carol.household == "more than 1.0 GB"
        carol.householdFolders == ["Trash: 1.0 GB"]
        carol.householdKept.startsWith("Counted today at ") == true
        lee.household == "1.0 KB"
        gus.household == null
    }
})

feature("the page has it for a member; a guest has no Home Lab", {
    when() {
        const page = name => {
            login(id(name), PASSWORD)
            try {
                const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml").renderMode("html")
                const {output, errorMessages} = test.render(
                    "apps/HomeLab/Storage",
                    {householdPartyId: id("JONES"), lastStandalone: "-2"},
                    "get"
                )
                return errorMessages.length ? "error: " + errorMessages.join(" | ") : String(output || "")
            } catch (error) {
                return "error: " + error.message
            } finally {
                ec.message.clearAll()
                for (const key of ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"])
                    ec.user.context.remove(key)
                login("john.doe")
            }
        }
        const has = (text, ...parts) => parts.filter(part => text.includes(part)).join()
        return {has, bob: page("BOB"), gus: page("GUS")}
    },
    then({has, bob, gus}) {
        has(bob, "Error rendering", "Exception in render", "server's disks", "Surprise") == ""
        has(bob, "What you use", "Your largest folders", "Taxes", "Recipes") == "What you use,Your largest folders,Taxes,Recipes"
        gus.startsWith("error") == true
    }
})
