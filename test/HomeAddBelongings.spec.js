// Adding one thing after another (plan/design-home-auto.md §6.3, §6.5 AddBelonging; service/ironstone/home/BelongingPages.js add): what is sent twice makes one, what was
// changed before it was sent again is a change of it, a photo that is refused takes nothing with it, the place and the box stay, and who added one takes it back. How
// the page does it with no network is AddBelongings in test/client. The people are those of HomeBelongings.spec.js.
// Run: ./moq test mr-home --spec HomeAddBelongings
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HNB", call, login, signedInAgo})
const {id, rows} = kit
const {walk, has, hidden} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const {people, inAuto, store, code, photo, ASSET} = ec.resource
    .script("component://mr-home/test/HomeBelongingFixture.js")
    .belongings(kit)
const pages = ec.resource.script("component://mr-home/service/ironstone/home/BelongingPages.js")
const ADD = "HomeAndAuto/Belongings/Add"
const at = {}
const things = () => rows(ASSET, {ownerPartyId: id("JONES")})
const named = name => things().filter(row => row.assetName === name)
const photosOf = name => rows("mantle.record.RecordContent", {recordEntityName: ASSET, recordId: named(name)[0].assetId}).length
const formOf = (name, values) => inAuto(name, () => pages.addForm(values))
// What the page says after a press: its messages, and where it goes
const add = (go, values) => {
    const out = go.post(ADD + "/add", values)
    return {
        error: code(out.error),
        says: Array.from(out.messageInfos || [], row => row.type + ": " + row.message),
        to: out.screenParameters || {}
    }
}

spec({
    stepwise: true,
    setupSpec() {
        Object.assign(at, people())
        at.box = store("BOB", "store#Box", {boxName: "Crate", facilityId: at.garage}).containerId
    },
    cleanup() {
        ec.message.clearErrors()
    }
})

feature("a photo and a name make one thing, however often they are sent, and the place and the box stay for the next", {
    when() {
        at.bob = visit("BOB", go => {
            const page = go.page(ADD, {facilityId: at.garage, containerId: at.box})
            const values = {
                pageOperationKey: hidden(page, "pageOperationKey"),
                facilityId: at.garage,
                containerId: at.box,
                assetName: "Drill & <bits>"
            }
            const first = add(go, {...values, photoFile: photo("drill.png")})
            const twice = add(go, {...values, photoFile: photo("drill.png")})
            // the answer was lost, and the name was put right before it was sent once more
            const again = add(go, {
                ...values,
                assetName: "Cordless drill",
                serialNumber: "D-9",
                shopBarcode_scanText: "4006381333931"
            })
            return {page, first, twice, again}
        })
        at.form = formOf("BOB", {facilityId: at.garage, containerId: at.box})
        at.drill = named("Cordless drill")[0]
    },
    then() {
        has(
            at.bob.page,
            "Photo",
            "Name",
            "Place",
            "Home · Garage",
            "1 · Crate",
            "Save and next",
            "Barcode of the shop",
            "What it cost",
            "##"
        ) == "Photo,Name,Place,Home · Garage,1 · Crate,Save and next,Barcode of the shop,What it cost"
        at.bob.first.error == ""
        at.bob.first.says == ["success: Drill & <bits> is added"]
        at.bob.twice.error == ""
        at.bob.again.error == ""
        things().length == 1
        at.drill.containerId == at.box
        at.drill.facilityId == at.garage
        at.drill.serialNumber == "D-9"
        photosOf("Cordless drill") == 1
        at.form.values.facilityId == at.garage
        at.form.values.containerId == at.box
        at.form.addedList.map(row => row.assetName) == ["Cordless drill"]
    }
})

feature("a photo that is refused loses neither the thing nor a word of it, and is said; what is missing or elsewhere makes nothing", {
    when() {
        at.bob = visit("BOB", go => {
            const papers = () => uploadedFile("papers.txt", "no picture")
            const refused = add(go, {
                pageOperationKey: "HNBONE",
                assetName: "Lamp",
                facilityId: at.attic,
                photoFile: papers(),
                comments: "Of brass"
            })
            // the picture that is right, with the same page
            const mended = add(go, {
                pageOperationKey: "HNBONE",
                assetName: "Lamp",
                facilityId: at.attic,
                photoFile: photo("lamp.png"),
                comments: "Of brass"
            })
            const wrong = [
                {assetName: " "},
                {assetName: "Kettle", acquireCost: "a lot", acquireCostUomId: "USD"},
                {assetName: "Kettle", facilityId: at.attic, containerId: at.box},
                {assetName: "Kettle", modelYear: "12"}
            ].map((values, n) => add(go, {pageOperationKey: "HNBBAD" + n, ...values}).error)
            const life = add(go, {pageOperationKey: "HNBLIFE", assetName: "Pan", forLife: "Y", comments: "Iron"})
            return {refused, mended, wrong, life}
        })
        at.told = inAuto("BOB", () => {
            pages.add({pageOperationKey: "HNBTOLD", assetName: "Vase", photoFile: uploadedFile("papers.txt", "no picture")})
            return Array.from(ec.message.messageInfos, row => row.typeString + ": " + row.message)
        })
        // said in Spanish, and read in English
        inAuto("BOB", () => {
            ec.user.setLocale("es")
            try {
                pages.add({pageOperationKey: "HNBSPAN", assetName: "Cazuela", forLife: "Y", comments: "De hierro"})
            } finally {
                ec.user.setLocale(null)
            }
        })
        at.spanish = inAuto("CAROL", () => {
            const page = pages.thingOf(named("Cazuela")[0].assetId)
            const [warranty] = pages.aboutOf(page).filter(row => row.nameText === "Warranty")
            return [warranty.valueText, pages.notesOf(page)]
        })
    },
    then() {
        at.bob.refused.error == ""
        at.spanish == ["For life", "De hierro"]
        at.told == ["warning: Vase is saved, but without its photo: Choose a picture. Add one where you open it."]
        named("Lamp").map(row => row.comments) == ["Of brass"]
        at.bob.mended.error == ""
        photosOf("Lamp") == 1
        at.bob.wrong.slice(0, 2) == ["NAME_REQUIRED", "AMOUNT_INVALID"]
        at.bob.wrong[2].startsWith("That box is at another place") == true
        at.bob.wrong[3] == "VALUE_INVALID"
        named("Kettle").length == 0
        named("Pan").map(row => [row.comments, row.warrantyForLife].join()) == ["Iron,Y"]
    }
})

feature("what somebody else changed since it was added stays when it is sent once more, and is said; a barcode that was taken out again is not kept", {
    when() {
        const values = {pageOperationKey: "HNBLOST", assetName: "Radio", facilityId: at.garage, serialNumber: "R-1"}
        visit("BOB", go => add(go, values))
        const {assetId} = named("Radio")[0]
        const {revision} = inAuto("CAROL", () => pages.thingOf(assetId)).thing
        const change = {assetName: "Grandma's radio", facilityId: at.attic, serialNumber: "GR-7"}
        store("CAROL", "store#Belonging", {assetId, expectedRevision: revision, ...change})
        at.told = inAuto("BOB", () => {
            pages.add({...values, modelName: "Old", photoFile: photo("radio.png")})
            return Array.from(ec.message.messageInfos, row => row.typeString + ": " + row.message)
        })
        at.radio = named("Grandma's radio")[0]
        // as the page sends a code that was scanned and then taken out of its field
        const codes = ["4006381333931", ""].map((shopBarcode_scanText, n) => {
            const assetName = "Clock " + n
            visit("BOB", go =>
                add(go, {pageOperationKey: "HNBCODE" + n, assetName, shopBarcode: "4006381333931", shopBarcode_scanText})
            )
            return inAuto("BOB", () => pages.thingOf(named(assetName)[0].assetId)).thing.shopBarcode
        })
        at.codes = codes
    },
    then() {
        at.told == [
            "info: Radio was added already, and somebody else has changed it since. It stays as it is now."
        ]
        named("Radio").length == 0
        at.radio.facilityId == at.attic
        at.radio.serialNumber == "GR-7"
        at.radio.modelName == null
        photosOf("Grandma's radio") == 1
        at.codes == ["4006381333931", null]
    }
})

feature("who added a thing takes it back from the page, and nobody else does", {
    when() {
        const {assetId} = named("Lamp")[0]
        const back = (name, values) => visit(name, go => code(go.post(ADD + "/takeBack", values).error))
        at.carols = formOf("CAROL", {}).addedList.length
        at.sams = formOf("SAM", {}).failure
        at.back = [back("CAROL", {assetId}), back("SAM", {assetId}), back("BOB", {assetId}), back("BOB", {assetId})]
    },
    then() {
        at.carols == 0
        at.sams == "You may not change the household's belongings"
        at.back == ["NOT_TAKEN_BACK", "PERMISSION_DENIED", "", "RECORD_UNAVAILABLE"]
        named("Lamp").length == 0
        things().length == 7
    }
})
