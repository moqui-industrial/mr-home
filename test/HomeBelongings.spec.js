// The pages of the household's belongings and boxes (plan/design-home-auto.md §6.3 to §6.5, §11; service/ironstone/home/BelongingPages.js, screen/HomeAndAuto/Belongings):
// the list and its file, one thing with its tabs, its move, its end and the way back, a box with what is in it, and that they open for nobody else. Adding things is in
// HomeAddBelongings.spec.js, and what the services allow is mr-mantle's Belongings. Bob organizes the Jones household, Carol is a member of it and organizes the Smiths',
// Sam is a child with the app, Gus a guest with Chores alone, Pat works for Bob Jones Consulting and is of no household, and Ada runs the server and has no organization.
// Run: ./moq test mr-home --spec HomeBelongings
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HHT", call, login, signedInAgo})
const {id, rows, system} = kit
const {walk, has} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const {people, inAuto, store, code, photo, ASSET, BOX} = ec.resource
    .script("component://mr-home/test/HomeBelongingFixture.js")
    .belongings({...kit, make: kit.make})
const pages = ec.resource.script("component://mr-home/service/ironstone/home/BelongingPages.js")
const [FIND, THING, FORM, BOXES, BOXPAGE, BOXFORM] = [
    "Find",
    "BelongingDetail",
    "BelongingForm",
    "Boxes",
    "BoxDetail",
    "BoxForm"
].map(path => "HomeAndAuto/Belongings/" + path)
const at = {}
const pageOf = (name, assetId, home) => inAuto(name, () => pages.thingOf(assetId), home)
const boxOf = (name, containerId) => inAuto(name, () => pages.boxOf(containerId))
const one = (entity, key, value) => rows(entity, {[key]: value})[0]
const done = out => code(out.error) || "done"

spec({
    stepwise: true,
    setupSpec() {
        Object.assign(at, people())
        at.winter = store("BOB", "store#Box", {
            boxName: "Winter <clothes>",
            facilityId: at.garage,
            photoFile: photo("box.png")
        }).containerId
        at.mower = store("BOB", "store#Belonging", {
            ...{
                assetName: "Lawn <b>mower</b>",
                facilityId: at.garage,
                manufacturerName: "Greenfield",
                classEnumId: "AsClsTool",
                itemCount: 2
            },
            ...{
                serialNumber: "GF-1",
                shopBarcode: "4006381333931",
                acquireCost: "349.50",
                acquireCostUomId: "USD",
                acquiredDate: "2024-03-05"
            },
            ...{warrantyThruDate: "2099-03-05", comments: "Oil it", whosePartyId: id("SAM"), photoFile: photo("mower.png")}
        }).assetId
        at.hats = store("BOB", "store#Belonging", {assetName: "Hats", containerId: at.winter}).assetId
        at.bare = store("BOB", "store#Belonging", {assetName: "Chess set"}).assetId
        at.blade = store("BOB", "store#Belonging", {assetName: "Blade", facilityId: at.garage, parentAssetId: at.mower}).assetId
        at.theirs = store("CAROL", "store#Belonging", {assetName: "Their saw"}, "SMITH").assetId
        at.sharpen = store("BOB", "mantle.work.ChoreServices.store#Chore", {
            choreName: "Sharpen it",
            assetId: at.mower,
            scheduleEnumId: "ChsWhenever"
        }).choreId
    },
    cleanup() {
        ec.message.clearErrors()
    }
})

feature("the list, a thing and a box say what is known, and a price is in the page and the file of who may see it alone", {
    when() {
        at.bob = visit("BOB", go => ({
            find: go.page(FIND),
            about: go.page(THING + "/About", {assetId: at.mower, lastStandalone: "-2"}),
            chores: go.page(THING + "/Chores", {assetId: at.mower}),
            files: go.page(THING + "/Files", {assetId: at.mower}),
            history: go.page(THING + "/History", {assetId: at.mower}),
            form: go.page(FORM, {assetId: at.mower}),
            boxes: go.page(BOXES),
            box: go.page(BOXPAGE, {containerId: at.winter}),
            boxForm: go.page(BOXFORM),
            file: go.file(FIND)
        }))
        at.sam = visit("SAM", go => ({
            file: go.file(FIND, {words: "mower"}),
            about: go.page(THING + "/About", {assetId: at.mower, lastStandalone: "-2"})
        }))
        at.samPast = inAuto("SAM", () => pages.historyOf(at.mower)).historyList.map(row => row.whatText)
    },
    then() {
        has(at.bob.find, "Lawn <b>mower</b>", "Winter <clothes>", "Chess set", "Blade", "Put in a box", "##") ==
            "Lawn <b>mower</b>,Winter <clothes>,Chess set,Blade,Put in a box"
        has(
            at.bob.about,
            "Greenfield",
            "GF-1",
            "$349.50",
            "Mar 5, 2099",
            "Oil it",
            "Its parts",
            "Add a chore for this",
            "No longer ours",
            "Given away",
            "End these chores too",
            "##"
        ) ==
            "Greenfield,GF-1,$349.50,Mar 5, 2099,Oil it,Its parts,Add a chore for this,No longer ours,Given away,End these chores too"
        has(at.bob.chores, "Sharpen it", "Whenever it needs it") == "Sharpen it,Whenever it needs it"
        at.bob.files.startsWith("error") == false
        has(at.bob.history, "Lawn <b>mower</b> was added", "$349.50") == "Lawn <b>mower</b> was added,$349.50"
        has(at.bob.form, "2024-03-05", "349.5", "4006381333931", "For life", "The warranty is for life") ==
            "2024-03-05,349.5,4006381333931,The warranty is for life"
        has(at.bob.boxes, "Winter <clothes>", "1 thing", "Garage") == "Winter <clothes>,1 thing,Garage"
        has(at.bob.box, "Hats", "Take out", "Put something in", "No longer in use") == "Hats,Take out,Put something in"
        has(at.bob.boxForm, "Number on the box") == "Number on the box"
        // the key of a word with two senses is on no page and in no file
        Object.values(at.bob).filter(text => /\w##\w/.test(text)).length == 0
        // a row for each thing, and a day as a date
        at.bob.file.trim().split("\n").length == 5
        has(at.bob.file, "What it cost", "349.5", "2099-03-05", "2024-03-05", "Photo") ==
            "What it cost,349.5,2099-03-05,2024-03-05"
        at.sam.file.includes("mower") == true
        has(at.sam.file + at.sam.about, "349", "cost", "Edit", "No longer ours") == ""
        has(at.sam.about, "Greenfield", "Sharpen it") == "Greenfield"
        at.samPast == ["Lawn <b>mower</b> was added"]
    }
})

feature("what is chosen is searched for and never all listed, however much there is, and nothing of elsewhere is a choice", {
    when() {
        system(() =>
            ec.entity.runSqlStatement(
                "transactional",
                `INSERT INTO asset (asset_id, asset_type_enum_id, status_id, asset_name, owner_party_id, has_quantity, facility_id, received_date, last_updated_stamp)
                SELECT 'HHT_N' || i, 'AstTpEquipment', 'AstInUse', 'Number ' || lpad(i::text, 4, '0'), '${id("JONES")}', 'N', '${at.garage}', timestamp '2020-01-01', now() FROM generate_series(1, 2000) i`,
                1
            )
        )
        const ask = values => visit("BOB", go => Array.from(go.json("HomeAndAuto/Belongings/choices", values), row => row.label))
        at.choices = {
            things: ask({choice: "thing"}).length,
            last: ask({choice: "thing", term: "number 1999"}),
            chosen: ask({choice: "thing", term: "number 1999", selected: at.hats}),
            theirs: ask({choice: "thing", term: "saw", selected: at.theirs}),
            places: ask({choice: "place", term: "home gar"}),
            boxes: ask({choice: "box", term: "winter"}),
            elsewhere: ask({choice: "box", term: "", atFacilityId: at.home}).concat(ask({choice: "box", atFacilityId: at.attic})),
            none: ask({choice: "constructor"})
        }
        // a box that holds more than are offered at once
        const boxed = value =>
            system(() =>
                ec.entity.runSqlStatement(
                    "transactional",
                    `UPDATE asset SET container_id = ${value} WHERE asset_id IN (SELECT 'HHT_N' || i FROM generate_series(1, 40) i)`,
                    1
                )
            )
        boxed(`'${at.winter}'`)
        const outOf = ask({choice: "thing", term: "number", isOutOf: at.winter})
        boxed("NULL")
        at.outOf = [outOf.length, outOf[0]]
        const list = inAuto("BOB", () => pages.find({words: "number", pageIndex: 99}))
        if (list.error) throw new Error(list.error)
        at.paged = [list.thingList.length, list.thingListCount]
        at.scans = visit("SAM", go => {
            const scan = (scanText, form = "ScanBelonging", field = "code", path = FIND, more = {}) =>
                Array.from(
                    go.json(path + "/scanResolve", {scanForm: form, scanField: field, scanText, scanId: "S1", ...more}).matches ||
                        [],
                    row => row.id
                )
            return [scan("gf-1"), scan("4006381333931"), scan("1"), scan("400638"), scan(at.theirs)]
        })
        at.gus = visit(
            "GUS",
            go =>
                code(
                    go.json(FIND + "/scanResolve", {scanForm: "ScanBelonging", scanField: "code", scanText: "GF-1", scanId: "S1"})
                        .error
                ) !== ""
        )
    },
    then() {
        at.choices.things == 30
        at.choices.last == ["Number 1999 – Garage"]
        at.choices.chosen == ["Number 1999 – Garage", "Hats – Garage · Winter <clothes>"]
        at.choices.theirs == []
        at.choices.places == ["Home · Garage"]
        at.choices.boxes == ["1 · Winter <clothes> – Garage"]
        at.choices.elsewhere == ["1 · Winter <clothes>"]
        at.choices.none == []
        at.outOf == [30, "Number 0041 – Garage"]
        at.paged == [20, 2000]
        at.scans == [["thing:" + at.mower], ["thing:" + at.mower], ["box:" + at.winter], [], []]
        at.gus == true
    }
})

feature("several are moved, put in a box and given a kind at once, all or none, and who was second is told", {
    when() {
        const assetIds = [at.bare, at.blade].join()
        const revisions = inAuto("BOB", () => pages.find({words: "b"})).thingListRevisions
        const all = JSON.stringify({
            ...JSON.parse(revisions),
            ...Object.fromEntries([at.bare, at.blade].map(each => [each, pageOf("BOB", each).thing.revision]))
        })
        at.several = visit("BOB", go => {
            const moved = done(go.post(FIND + "/move", {assetIds, toFacilityId: at.attic, revisions: all}))
            sleep(3)
            // from a page that is older than that
            const old = done(go.post(FIND + "/move", {assetIds, toContainerId: at.winter, revisions: all}))
            const where = [at.bare, at.blade].map(each => one(ASSET, "assetId", each).facilityId === at.attic)
            const kind = done(go.post(FIND + "/setKind", {assetIds, toClassEnumId: "AsClsKeepsake", revisions: all}))
            return {moved, old, where, kind}
        })
        const now = JSON.stringify(
            Object.fromEntries([at.bare, at.blade].map(each => [each, pageOf("BOB", each).thing.revision]))
        )
        at.kinds = visit("BOB", go => [
            done(go.post(FIND + "/setKind", {assetIds, toClassEnumId: "CtBox", revisions: now})),
            done(go.post(FIND + "/setKind", {assetIds, toClassEnumId: "AsClsKeepsake", revisions: now})),
            done(go.post(THING + "/move", {assetId: at.bare, toFacilityId: at.attic, toContainerId: at.winter}))
        ])
        at.after = [at.bare, at.blade]
            .map(each => one(ASSET, "assetId", each))
            .map(row => [row.classEnumId, row.containerId].join())
    },
    then() {
        at.several.moved == "done"
        at.several.old == "done"
        at.several.where == [true, true]
        at.several.kind == "REVISION_CHANGED"
        at.kinds[0] == "CHOICE_UNAVAILABLE"
        at.kinds[1] == "done"
        // a box at another place than the one that is chosen: neither is guessed
        at.kinds[2].startsWith("That box is at another place") == true
        at.after == ["AsClsKeepsake,", "AsClsKeepsake,"]
    }
})

feature("a thing is edited, leaves with the chores that are ticked, and comes back; what two do at once the second is told", {
    when() {
        const {revision} = pageOf("BOB", at.mower).thing
        const change = {assetId: at.mower, expectedRevision: revision, assetName: "Mower", manufacturerName: "Greenfield"}
        at.edit = visit("BOB", go => {
            const edited = done(
                go.post(FORM + "/save", {
                    ...change,
                    acquireCost: "1,250.50",
                    acquireCostUomId: "USD",
                    forLife: "Y",
                    comments: "Oil it"
                })
            )
            sleep(3)
            return [edited, done(go.post(FORM + "/save", {...change, assetName: "Old page"}))]
        })
        at.edited = one(ASSET, "assetId", at.mower)
        const page = pageOf("BOB", at.mower)
        at.about = inAuto("BOB", () => pages.aboutOf(page)).filter(row => ["Warranty", "What it cost"].includes(row.nameText))
        at.notes = pages.notesOf(page)
        at.lifeFile = visit("BOB", go => go.file(FIND, {words: "mower"}))
        const dialog = inAuto("BOB", () => pages.leaveForm(at.mower))
        const leave = {
            assetId: at.mower,
            expectedRevision: page.thing.revision,
            endReasonEnumId: "AerSold",
            endedToName: "Ann",
            endChores: dialog.choreOptions.map(row => row.key).join()
        }
        at.left = visit("BOB", go => [
            done(go.post(THING + "/leave", {...leave, endReasonEnumId: ""})),
            done(go.post(THING + "/leave", leave)),
            done(go.post(THING + "/leave", leave))
        ])
        at.gone = pageOf("BOB", at.mower)
        at.goneList = inAuto("BOB", () => pages.find({isGone: "Y"})).thingList.map(row => row.assetName)
        at.ended = one("mantle.work.chore.Chore", "choreId", at.sharpen).statusId
        at.back = visit("BOB", go =>
            done(go.post(THING + "/bringBack", {assetId: at.mower, expectedRevision: at.gone.thing.revision}))
        )
        at.again = pageOf("BOB", at.mower)
    },
    then() {
        at.edit == ["done", "REVISION_CHANGED"]
        at.edited.assetName == "Mower"
        String(at.edited.acquireCost) == "1250.5"
        at.edited.comments == "Oil it"
        at.edited.warrantyForLife == "Y"
        at.about.map(row => row.valueText) == ["$1,250.50", "For life"]
        at.notes == "Oil it"
        at.lifeFile.includes("For life") == true
        at.left == ["REASON_REQUIRED", "done", "done"]
        at.gone.goneText == "Sold · Today · to Ann"
        at.gone.mayEdit == false
        at.gone.mayRestore == true
        at.goneList == ["Mower"]
        at.ended == "ChoreEnded"
        at.back == "done"
        at.again.mayEdit == true
        at.again.thing.placeName == "Garage"
    }
})

feature("a box takes things by choice and by scan, moves with them, gives them out where it stands, and is ended once it is empty", {
    when() {
        const into = {containerId: at.winter}
        const box = () => boxOf("BOB", at.winter)
        // each in a session of its own, as the page is read between them
        const press = (path, values) => visit("BOB", go => done(go.post(path, {...into, ...values})))
        const put = [{assetIds: at.bare}, {scanned: "thing:" + at.blade}, {scanned: "box:" + at.winter}].map(what =>
            press(BOXPAGE + "/putIn", what)
        )
        const held = box().thingList.map(row => row.assetName)
        const {revision, boxNumber} = box().box
        const moved = press(BOXFORM + "/save", {
            expectedRevision: revision,
            boxNumber,
            boxName: "Winter",
            facilityId: at.attic
        })
        const where = one(ASSET, "assetId", at.blade).facilityId === at.attic
        const end = () => press(BOXPAGE + "/end", {expectedRevision: box().box.revision, isEnded: "Y"})
        const full = end()
        const out = box().thingList.map(row =>
            press(BOXPAGE + "/takeOut", {assetId: row.assetId, expectedRevision: row.revision})
        )
        at.box = {put, held, moved, where, full, out, empty: end()}
        at.hat = one(ASSET, "assetId", at.hats)
        at.closed = box()
        const made = {boxNumber: "7", boxName: "Cables", facilityId: at.attic, pageOperationKey: "HHTBOX"}
        at.made = visit("BOB", go => [done(go.post(BOXFORM + "/save", made)), done(go.post(BOXFORM + "/save", made))])
    },
    then() {
        at.box.put == ["done", "done", "Choose one or more things first"]
        at.box.held == ["Blade", "Chess set", "Hats"]
        at.box.moved == "done"
        at.box.where == true
        at.box.full == "BOX_NOT_EMPTY"
        at.box.out == ["done", "done", "done"]
        at.box.empty == "done"
        at.hat.facilityId == at.attic
        at.hat.containerId == null
        at.closed.mayEdit == false
        at.closed.mayUse == true
        at.made == ["done", "done"]
        rows(BOX, {facilityId: at.attic, serialNumber: "7"}).length == 1
    }
})

feature("a warranty is told of through its sixtieth day, and a thing that somebody changed is not taken out by a page that is older", {
    when() {
        const {today} = pageOf("BOB", at.bare)
        const day = days => new Date(Date.parse(today + "T00:00:00Z") + 86400000 * days).toISOString().slice(0, 10)
        const thing = (assetName, more) => store("BOB", "store#Belonging", {assetName, ...more}).assetId
        for (const days of [-1, 0, 60, 61]) thing("Day " + days, {warrantyThruDate: day(days)})
        at.ending = inAuto("SAM", () => pages.warranties()).thingList.map(row => row.assetName)
        const containerId = store("BOB", "store#Box", {boxName: "Tools", facilityId: at.attic}).containerId
        const assetId = thing("Saw", {containerId})
        const old = pageOf("BOB", assetId).thing.revision
        store("CAROL", "store#Belonging", {assetId, expectedRevision: old, assetName: "Fret saw"})
        const takeOut = revision => {
            inAuto("BOB", () => pages.takeOut({assetId, containerId, revision}))
            return one(ASSET, "assetId", assetId).containerId === containerId
        }
        at.isIn = [takeOut(old), takeOut(pageOf("BOB", assetId).thing.revision)]
    },
    then() {
        at.ending == ["Day 0", "Day 60"]
        at.isIn == [true, false]
    }
})

feature("a child reads and changes nothing, and nobody else opens a thing, a box, a photo or a file of the household", {
    when() {
        const {revision, photoContentId} = pageOf("SAM", at.mower).thing
        const values = {assetId: at.mower, expectedRevision: revision}
        const changes = go =>
            [
                go.post(FORM + "/save", {...values, assetName: "Mine"}),
                go.post(THING + "/move", {...values, toFacilityId: at.attic}),
                go.post(THING + "/leave", {...values, endReasonEnumId: "AerLost"}),
                go.post(FIND + "/setKind", {assetIds: at.mower, toClassEnumId: "AsClsTool"}),
                go.post("HomeAndAuto/Belongings/Add/add", {assetName: "Of a stranger", pageOperationKey: "HHTSTRANGE"}),
                go.post("HomeAndAuto/Belongings/Add/takeBack", {assetId: at.mower}),
                go.post(BOXFORM + "/save", {boxNumber: "9", facilityId: at.attic}),
                go.post(BOXPAGE + "/putIn", {containerId: at.winter, assetIds: at.mower})
            ].map(done)
        const before = JSON.stringify(rows(ASSET, {assetId: at.mower}).map(row => row.getMap()))
        const PHOTO = "HomeAndAuto/Belongings/photo"
        const type = (go, more) =>
            String(go.headers(PHOTO, {assetId: at.mower, v: photoContentId, ...more}, "Content-Type")[0] || "").startsWith(
                "image/png"
            )
        const files = (go, recordEntity, recordId) => {
            const out = go.json("HomeAndAuto/RecordFiles/filesData", {recordEntity, recordId})
            return out.error ? code(out.error) : [out.visible, out.canUpload].join()
        }
        at.child = visit("SAM", go => ({
            changes: changes(go),
            photo: type(go),
            files: [files(go, ASSET, at.mower), files(go, BOX, at.winter)]
        }))
        at.bobs = visit("BOB", go => [files(go, ASSET, at.mower), files(go, BOX, at.winter), type(go, {v: "NONE"})])
        const reads = go =>
            has(
                go.text(FIND) + go.text(THING + "/About", {assetId: at.mower}) + go.text(BOXPAGE, {containerId: at.winter}),
                "Mower",
                "Winter",
                "Greenfield"
            )
        // the kit has one session for all: what it still has to say of the presses before is on the first page that is read
        const all = go => ({
            first: go.text(FIND).length > 0,
            read: reads(go) + has(go.file(FIND), "Mower", "Fret saw", "Greenfield"),
            photo: type(go),
            files: [files(go, ASSET, at.mower), files(go, BOX, at.winter)].filter(text => text.startsWith("true")),
            changes: changes(go)
        })
        at.gus = visit("GUS", all)
        at.pat = visit("PAT", all, null)
        at.ada = visit("ADA", all, null)
        // in the household of elsewhere, a thing of this one
        at.carol = visit("CAROL", go => ({...all(go), changes: changes(go).slice(0, 4)}), id("SMITH"))
        at.elsewhere = pageOf("CAROL", at.mower, "SMITH").failure
        at.same = before === JSON.stringify(rows(ASSET, {assetId: at.mower}).map(row => row.getMap()))
    },
    then() {
        at.child.changes.every(text => ["PERMISSION_DENIED", "RECORD_UNAVAILABLE"].includes(text)) == true
        at.child.photo == true
        at.child.files == ["true,false", "true,false"]
        at.bobs == ["true,true", "true,true", false]
        at.gus.read == ""
        at.gus.photo == false
        at.gus.files == []
        at.gus.changes.includes("done") == false
        at.pat.read == ""
        at.pat.photo == false
        at.pat.files == []
        at.pat.changes.includes("done") == false
        at.ada.read == ""
        at.ada.photo == false
        at.ada.files == []
        at.ada.changes.includes("done") == false
        at.carol.read == ""
        at.carol.photo == false
        at.carol.files == []
        at.carol.changes.includes("done") == false
        at.elsewhere == "That is not available"
        at.same == true
    }
})
