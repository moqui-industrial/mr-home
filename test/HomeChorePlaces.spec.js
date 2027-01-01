// The place and the thing of a chore in its form and on its page (plan/design-home-auto.md §4.8, §11; service/ironstone/home/Chores.js resourcesIn, screen/HomeAndAuto/Chores/ChoreForm.xml): who
// sees what the household has chooses them, and whoever does not is offered none, keeps those that a chore has when they change something else, and reads their names alone. The
// people are those of HomeBelongingFixture.js. Run: ./moq test mr-home --spec HomeChorePlaces
const kit = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib({prefix: "HCP", call, login, signedInAgo})
const {id, rows} = kit
const {walk, has, hidden} = ec.resource.script("component://mr-home/test/HomeWalkLib.js")
const {visit} = walk({...kit, login, logout, call, home: id("JONES")})
const {people, inAuto, store, code} = ec.resource.script("component://mr-home/test/HomeBelongingFixture.js").belongings(kit)
const [FORM, DETAIL] = ["Chores/ChoreForm", "Chores/ChoreDetail"]
const at = {}
const chore = choreName => rows("mantle.work.chore.Chore", {organizationPartyId: id("JONES"), choreName})[0]
const where = choreName => [chore(choreName).facilityId, chore(choreName).assetId]
const values = {scheduleEnumId: "ChsWhenever"}

spec({
    stepwise: true,
    setupSpec() {
        Object.assign(at, people())
        at.mower = store("BOB", "store#Belonging", {assetName: "Lawn mower", facilityId: at.garage}).assetId
        at.sled = store("BOB", "store#Belonging", {assetName: "Old sled"}).assetId
        store("BOB", "store#Belonging", {assetName: "Secret telescope"})
    },
    cleanup() {
        ec.message.clearErrors()
    }
})

feature("a chore for a thing starts at the thing, and its place and thing are chosen, kept and taken off by who sees them", {
    when() {
        at.bob = visit("BOB", go => {
            const form = go.page(FORM, {forAssetId: at.mower})
            const page = {
                ...values,
                hasResources: "Y",
                pageOperationKey: hidden(form, "pageOperationKey"),
                choreName: "Sharpen it",
                who: id("LEO")
            }
            const added = code(
                go.post(FORM + "/save", {...page, facilityId: at.garage, assetId: at.mower, forAssetId: at.mower}).error
            )
            return {
                form,
                added,
                choices: ["place", "thing"].map(choice =>
                    Array.from(go.json(FORM + "/resources", {choice, term: "m"}), row => row.label)
                )
            }
        })
        at.made = where("Sharpen it")
        const {choreId} = chore("Sharpen it")
        at.choreId = choreId
        // for a thing that is sold since, which the chore keeps
        at.wax = store("BOB", "mantle.work.ChoreServices.store#Chore", {...values, choreName: "Wax it", assetId: at.sled}).choreId
        store("BOB", "retire#Belonging", {assetId: at.sled, endReasonEnumId: "AerSold"})
        at.kept = visit("BOB", go =>
            code(
                go.post(FORM + "/save", {
                    ...values,
                    choreId: at.wax,
                    expectedRevision: 1,
                    choreName: "Wax the sled",
                    hasResources: "Y",
                    facilityId: "",
                    assetId: at.sled
                }).error
            )
        )
        at.page = visit("BOB", go => go.page(DETAIL, {choreId}))
    },
    then() {
        has(at.bob.form, "Place", "Thing", "Lawn mower – Garage", "##") == "Place,Thing,Lawn mower – Garage"
        at.bob.added == ""
        at.bob.choices == [["Home", "Home · Attic", "Home · Garage"], ["Lawn mower – Garage"]]
        at.made == [at.garage, at.mower]
        at.kept == ""
        where("Wax the sled")[1] == at.sled
        has(at.page, "Lawn mower", "Garage", "BelongingDetail", "PlaceDetail") == "Lawn mower,Garage,BelongingDetail,PlaceDetail"
    }
})

feature("with Chores alone nothing is offered or listed, what is set stays, and no other is set", {
    when() {
        at.leo = visit("LEO", go => {
            const form = go.page(FORM, {choreId: at.choreId})
            const change = {...values, choreId: at.choreId, expectedRevision: 1, choreName: "Sharpen it well", who: id("LEO")}
            const saved = code(go.post(FORM + "/save", change).error)
            // as another page would send it
            const other = code(
                go.post(FORM + "/save", {
                    ...values,
                    choreName: "Peek",
                    hasResources: "Y",
                    assetId: at.mower,
                    pageOperationKey: "HCPPEEK"
                }).error
            )
            const choices = ["place", "thing"].map(
                choice => Array.from(go.json(FORM + "/resources", {choice, term: "", selected: at.mower})).length
            )
            return {form, saved, other, choices}
        })
        at.words = inAuto(
            "LEO",
            () => {
                const words = ec.resource.script("component://mr-home/service/ironstone/home/Chores.js")
                return words.detail({householdPartyId: id("JONES"), choreId: at.choreId})
            },
            "JONES",
            "Chores"
        )
    },
    then() {
        has(at.leo.form, "What is to do?", "Lawn mower", "Garage", "telescope", '"Thing"') == "What is to do?"
        at.leo.saved == ""
        where("Sharpen it well") == [at.garage, at.mower]
        at.leo.other == "RECORD_UNAVAILABLE"
        !!chore("Peek") == false
        at.leo.choices == [0, 0]
        at.words.leadsHome == false
        at.words.whereList.map(row => [row.text, row.assetId || row.facilityId || ""].join()) == ["Lawn mower,", "Garage,"]
        at.words.card.whereText == "Lawn mower, Garage"
    }
})
