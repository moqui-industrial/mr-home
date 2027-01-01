// The pages of Home & Auto's places (plan/design-home-auto.md §5.3, §9, §11; service/ironstone/home/PlacePages.js, screen/HomeAndAuto.xml): the start of a household
// with an empty home, its rooms, one place with its tabs, what closing it means, and that the app opens for nobody else. What the services of a place allow is
// mr-mantle's Places, and what the app gives to whom is HomeAuto. Bob organizes the Jones household, Carol is a member of it and organizes the Smiths', Sam is a child
// with the app, Gus a guest with Chores alone, Pat works for Bob Jones Consulting and is of no household, and Ada runs the server and is of no organization.
// Run: ./moq test mr-home --spec HomePlaces
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HPG", call, login, signedInAgo})
const {id, make, rows, system, organization, person, joins, doing, as} = kit
const {walk, has, hidden} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const {inHousehold} = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const words = ec.resource.script("component://mr-home/service/ironstone/home/PlacePages.js")
const [HOME, FIND, PLACE, FORM, ROOMS] = [
    "Home",
    "Places/Find",
    "Places/PlaceDetail",
    "Places/PlaceForm",
    "Places/RoomsForm"
].map(path => "HomeAndAuto/" + path)
const FACILITY = "mantle.facility.Facility"
const at = {}
const code = error => /\b([A-Z]+_[A-Z_]+):/.exec(error || "")?.[1] || error || ""
const placesOf = (name = "JONES") => rows(FACILITY, {ownerPartyId: id(name)})
const idOf = (facilityName, name) => placesOf(name).find(row => row.facilityName === facilityName)?.facilityId
// What the pages are made of, as the root asks for it for this person: each page is drawn once, and the rest is read here
const inAuto = (name, body, home = "JONES") =>
    doing(
        name,
        () =>
            inHousehold(id(home), () => {
                const householdPartyId = id(home)
                const context = {householdPartyId, appKey: "HomeAndAuto"}
                const {capabilities, apps} = ec.service
                    .sync()
                    .name("ironstone.home.ContextServices.get#HouseholdContext")
                    .parameters(context)
                    .call()
                ec.context.putAll({householdPartyId, capabilities, householdContext: {apps}})
                return body()
            }),
        0,
        "HomeAndAuto"
    )
const revisionOf = facilityId => inAuto("BOB", () => words.placeOf(facilityId)).place.revision
const pageOf = (name, facilityId, home) => inAuto(name, () => words.placeOf(facilityId), home)

const menuOf = name =>
    visit(name, go =>
        Array.from(go.json("/menuData/apps/HomeAndAuto", {}))
            .filter(level => level.name === "HomeAndAuto")
            .flatMap(level => Array.from(level.subscreens || [], item => item.title))
            .join()
    )

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            for (const name of ["JONES", "SMITH"]) organization(name, true)
            organization("CONSULTING", false)
            make("mantle.party.PartySetting", {
                partyId: id("JONES"),
                partySettingTypeId: "OrganizationTimeZone",
                settingValue: "America/Chicago"
            })
            for (const name of ["BOB", "CAROL", "SAM", "GUS", "PAT", "ADA"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("GUS", "JONES", "Guest", "GUEST")
            joins("CAROL", "SMITH", "Member", "ORGANIZER")
            make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id("PAT"), fromDate: 0})
            make("moqui.security.UserGroupMember", {userGroupId: "ADMIN", userId: id("ADA"), fromDate: 0})
        })
        const householdPartyId = id("JONES")
        for (const [name, appKey] of [
            ["SAM", "HomeAndAuto"],
            ["GUS", "Chores"]
        ]) {
            const householdMemberId = kit.memberId(name, "JONES")
            as("BOB", "ironstone.home.AccessServices.store#MemberApp", {householdPartyId, householdMemberId, appKey, on: true})
        }
        at.home = idOf("Home")
    },
    cleanup() {
        ec.message.clearErrors()
    }
})

feature("a household with an empty home is told what to begin with, and its rooms are added once", {
    when() {
        at.bob = visit("BOB", go => {
            const start = go.page(HOME)
            const form = go.page(ROOMS, {facilityId: at.home})
            const ticked = {
                facilityId: at.home,
                pageOperationKey: hidden(form, "pageOperationKey"),
                roomKeys: "Kitchen,Garage",
                otherNames: "Room of Sam、kitchen\n\nAttic，；"
            }
            const added = [go.post(ROOMS + "/add", ticked), go.post(ROOMS + "/add", ticked)].map(out => out.error || "").join()
            // by somebody whose page is older
            const late =
                go.post(ROOMS + "/add", {facilityId: at.home, pageOperationKey: "HPGLATE", roomKeys: "Kitchen"}).error || ""
            return {start, form, added, late}
        })
        at.sam = inAuto("SAM", () => words.homes())
    },
    then() {
        has(
            at.bob.start,
            "Home & Auto",
            "Start with the rooms",
            "Your home is here already",
            "Add rooms",
            "Recently added",
            "Add a place"
        ) == "Home & Auto,Start with the rooms,Your home is here already,Add rooms,Add a place"
        has(at.bob.form, "Bathroom", "Yard", "##") == "Bathroom,Yard"
        at.bob.added == ","
        at.bob.late == ""
        placesOf()
            .map(row => [row.facilityName, row.facilityTypeEnumId].join(" "))
            .sort() == ["Attic FcTpRoom", "Garage FcTpGarage", "Home FcTpHome", "Kitchen FcTpRoom", "Room of Sam FcTpRoom"]
        placesOf().every(row => row.ownerPartyId === id("JONES")) == true
        at.sam.isBare == false
        at.sam.mayEdit == false
        at.sam.placeList.map(row => row.roomsText) == ["4 rooms and other places in it"]
    }
})

feature("the tree, a place and its tabs say what is there, whom to call, what is to do and what happened", {
    when() {
        const kitchen = idOf("Kitchen")
        const revision = revisionOf(at.home)
        at.made = inAuto("BOB", () => {
            const make = (service, values) =>
                ec.service
                    .sync()
                    .name(service)
                    .parameters({organizationPartyId: id("JONES"), ...values})
                    .call()
            make("mantle.product.BelongingServices.store#Belonging", {assetName: "Fridge", facilityId: kitchen})
            make("mantle.product.BelongingServices.store#Belonging", {assetName: "Ladder", facilityId: idOf("Garage")})
            make("mantle.work.ChoreServices.store#Chore", {
                choreName: "Clean the fridge",
                facilityId: kitchen,
                scheduleEnumId: "ChsWhenever"
            })
        })
        at.bob = visit("BOB", go => {
            const details = PLACE + "/Details"
            const notes = {facilityId: at.home, expectedRevision: revision, shutOffNotes: "Water: the red tap <left>"}
            return {
                noted: go.post(details + "/saveNotes", notes).error || "",
                find: go.page(FIND),
                level: Array.from(go.json(FIND + "/placeChildren", {parentFacilityId: at.home}), row => row.placeName).join(),
                // with the place around its tab
                here: go.page(PLACE + "/Here", {facilityId: at.home, lastStandalone: "-2"}),
                chores: go.page(PLACE + "/Chores", {facilityId: at.home}),
                // the home's notes are on the page of its room
                details: go.page(details, {facilityId: kitchen}),
                files: go.page(PLACE + "/Files", {facilityId: kitchen}),
                history: go.page(PLACE + "/History", {facilityId: at.home}),
                form: go.page(FORM, {facilityId: kitchen}),
                home: go.page(HOME),
                file: go.file(FIND)
            }
        })
    },
    then() {
        !at.made?.error == true
        at.bob.noted == ""
        has(at.bob.find, "Attic", "Kitchen", "Room of Sam", "2 things") == "Attic,Kitchen,Room of Sam,2 things"
        // the key of a word with two senses is on no page, in no menu and in no file
        Object.values(at.bob).filter(text => /\w##\w/.test(text)).length == 0
        has(at.bob.home, '"Places"', '"Rooms"') == '"Places","Rooms"'
        at.bob.level == "Attic,Garage,Kitchen,Room of Sam"
        has(at.bob.here, "Kitchen", "Fridge", "Ladder", "Edit place", "More", "Close this place") ==
            "Kitchen,Fridge,Ladder,Edit place,More,Close this place"
        has(at.bob.chores, "Clean the fridge", "Whenever it needs it") == "Clean the fridge,Whenever it needs it"
        has(at.bob.details, "In Home", "the red tap <left>", "America/Chicago", "Nobody yet.", "Edit the notes") ==
            "In Home,the red tap <left>,America/Chicago,Nobody yet.,Edit the notes"
        at.bob.files.startsWith("error") == false
        has(at.bob.history, "Fridge was added", "Ladder was added") == "Fridge was added,Ladder was added"
        has(at.bob.form, "Kitchen", "Storage unit", "In no other place") == "Kitchen,Storage unit,In no other place"
        // the time zone is for a place in no other
        at.bob.form.includes('"operator":"empty"') == true
        // one that is named as its kind says it once
        pageOf("BOB", at.home).whereText == ""
        pageOf("BOB", idOf("Kitchen")).whereText == "Room · in Home"
    }
})

feature("who may change a place adds and removes its files, who sees it reads them, and no other record's are shown", {
    when() {
        const kitchen = idOf("Kitchen")
        const panel = "HomeAndAuto/RecordFiles/"
        const of = {recordEntity: FACILITY, recordId: kitchen}
        const upload = (go, more = of) =>
            code(go.post(panel + "upload", {...more, contentFile: uploadedFile("plan.txt", "The sink is at the window")}).error)
        const read = (go, more = of) => {
            const {error, visible, canUpload, fileList} = go.json(panel + "filesData", more)
            return error
                ? code(error)
                : {visible, canUpload, files: Array.from(fileList || [], ({contentKey, canRemove}) => ({contentKey, canRemove}))}
        }
        const added = visit("BOB", go => upload(go))
        const bob = visit("BOB", go => read(go))
        const [{contentKey}] = bob.files
        const others = ["CAROL", "SAM"].map(name =>
            visit(name, go => {
                const {visible, canUpload, files} = read(go)
                const refused = [upload(go), code(go.post(panel + "remove", {...of, contentKey}).error)].filter(Boolean).length
                return [visible, canUpload, files.length, files[0]?.canRemove, refused].join()
            })
        )
        const strange = [
            {recordEntity: "mantle.party.Party", recordId: id("BOB")},
            {
                recordEntity: "mantle.work.chore.Chore",
                recordId: rows("mantle.work.chore.Chore", {organizationPartyId: id("JONES")})[0].choreId
            }
        ]
        const beyond = visit("BOB", go =>
            strange
                .flatMap(record => [read(go, record), upload(go, record)])
                .concat(go.json(panel + "pickerData", of).error)
                .map(code)
        )
        const left = visit("BOB", go => read(go)).files.length
        const removed = visit("BOB", go =>
            [go.post(panel + "remove", {...of, contentKey}).error || "", read(go).files.length].join()
        )
        return {added, bob: [bob.canUpload, bob.files.length, bob.files[0].canRemove].join(), others, beyond, left, removed}
    },
    then({added, bob, others, beyond, left, removed}) {
        added == ""
        bob == "true,1,true"
        others == Array(2).fill("true,false,1,false,2")
        beyond == Array(5).fill("RECORD_PANEL_UNAVAILABLE")
        left == 1
        removed == ",0"
    }
})

feature("of two people who edit one place the second is told, and closing says what stays before it does", {
    when() {
        const kitchen = idOf("Kitchen")
        const {place, closing} = pageOf("BOB", at.home)
        const room = pageOf("BOB", kitchen).place
        at.closing = closing
        at.edits = visit("BOB", go => {
            const change = {
                facilityId: kitchen,
                expectedRevision: room.revision,
                kindEnumId: "FcTpRoom",
                parentFacilityId: at.home
            }
            const save = more => code(go.post(FORM + "/save", {...change, ...more}).error)
            const first = save({placeName: "Big kitchen"})
            sleep(3)
            const second = save({placeName: "Old kitchen"})
            const lodge = {
                placeName: "Lodge",
                kindEnumId: "FcTpHome",
                parentFacilityId: "",
                timeZone: "America/Denver",
                pageOperationKey: "HPGLODGE"
            }
            const added = [go.post(FORM + "/save", lodge), go.post(FORM + "/save", lodge)].map(out => out.error || "").join()
            const closed = code(go.post(PLACE + "/close", {facilityId: at.home, expectedRevision: place.revision}).error)
            return {first, second, added, closed}
        })
        at.afterwards = {
            tree: inAuto("SAM", () => words.tree())
                .placeList.map(row => row.placeName)
                .join(),
            all: inAuto("SAM", () => words.tree({withClosed: true})).placeList.filter(row => row.stateText === "Closed").length,
            page: pageOf("BOB", kitchen)
        }
        const expectedRevision = revisionOf(at.home)
        at.opened = visit("BOB", go => code(go.post(PLACE + "/reopen", {facilityId: at.home, expectedRevision}).error))
    },
    then() {
        at.closing.slice(1) ==
            [
                "4 places in it are closed with it.",
                "What is there stays listed there until somebody moves it: 2 things",
                "Its chores go on until somebody ends them: Clean the fridge"
            ]
        at.edits == {first: "", second: "REVISION_CHANGED", added: ",", closed: ""}
        placesOf()
            .filter(row => row.facilityName === "Lodge")
            .map(row => row.timeZone) == ["America/Denver"]
        at.afterwards.tree == "Lodge"
        at.afterwards.all == 5
        // it opens with the home
        at.afterwards.page.closedAbove == "Home"
        at.afterwards.page.mayReopen == false
        at.afterwards.page.mayEdit == false
        at.opened == ""
        placesOf().filter(row => row.closedDate).length == 0
        idOf("Big kitchen") == at.afterwards.page.place.facilityId
    }
})

feature("a child reads and changes nothing, and nobody else opens the app or a place of the household", {
    when() {
        const kitchen = idOf("Big kitchen")
        const revision = pageOf("SAM", kitchen).place.revision
        const change = {facilityId: kitchen, expectedRevision: revision}
        const changes = go =>
            [
                go.post(FORM + "/save", {...change, placeName: "Mine", kindEnumId: "FcTpRoom"}),
                go.post(ROOMS + "/add", {facilityId: at.home, roomKeys: "Bathroom"}),
                go.post(PLACE + "/close", change),
                go.post(PLACE + "/Details/saveNotes", {...change, shutOffNotes: "x"}),
                go.post(PLACE + "/Details/saveAddress", {facilityId: at.home, expectedRevision: revision, address1: "1 Elm"}),
                go.post(PLACE + "/Details/saveContact", {facilityId: kitchen, contactPartyId: id("BOB")})
            ].map(out => code(out.error) || "done")
        const before = JSON.stringify(placesOf().map(row => row.getMap()))
        const reads = go => has(go.text(FIND) + go.text(PLACE + "/Here", {facilityId: kitchen}), "Big kitchen", "Fridge")
        at.sam = visit("SAM", changes)
        at.child = {page: pageOf("SAM", kitchen), details: inAuto("SAM", () => words.detailsOf(words.placeOf(kitchen)))}
        at.others = {
            gus: visit("GUS", go => [reads(go), ...changes(go)]),
            pat: visit("PAT", go => [reads(go), ...changes(go)], null),
            ada: visit("ADA", go => [reads(go), ...changes(go)], null)
        }
        at.menu = menuOf("SAM")
        // in the household of elsewhere, a place of this one
        at.carol = {page: pageOf("CAROL", kitchen, "SMITH"), posts: visit("CAROL", changes, id("SMITH"))}
        at.same = before === JSON.stringify(placesOf().map(row => row.getMap()))
        // without the app Chores there is no link to it, nor a tab
        const householdPartyId = id("JONES")
        as("BOB", "ironstone.home.AccessServices.store#MemberApp", {
            householdPartyId,
            householdMemberId: kit.memberId("SAM", "JONES"),
            appKey: "Chores",
            on: false
        })
        at.noChores = pageOf("SAM", kitchen)
        at.noChoresMenu = menuOf("SAM")
    },
    then() {
        at.sam == Array(6).fill("PERMISSION_DENIED")
        at.child.page.mayEdit == false
        at.child.page.showsChores == true
        at.child.page.place.placeName == "Big kitchen"
        at.child.details.noteList.map(row => row.notes) == ["Water: the red tap <left>"]
        at.others.gus[0] == ""
        at.others.gus.includes("done") == false
        at.others.pat[0] == ""
        at.others.pat.includes("done") == false
        at.others.ada[0] == ""
        at.others.ada.includes("done") == false
        at.carol.page.failure == "That is not available"
        at.carol.posts.includes("done") == false
        at.same == true
        at.menu == "Home,Chores,Places,Belongings,Repairs"
        at.noChoresMenu == "Home,Places,Belongings,Repairs"
        at.noChores.showsChores == false
        at.noChores.closing.length == 2
    }
})
