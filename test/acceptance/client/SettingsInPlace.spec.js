// The settings of a household are saved in place (update-in-place of screen/Household/Settings.xml): the page stays, with the name that
// Bob Jones has half typed, while he changes whom the children write to, twice. The people are JonesHousehold.spec.js's.
// Run: ./moq accept mr-home --spec SettingsInPlace
const {open, shows} = (0, eval)(files.read("test/acceptance/client/HomeShellLib.js"))
const [HELD, ALL] = ["Only to guests from trusted households", "To every guest"]
let bob
const press = label => bob.getByRole("button", {name: label, exact: true}).first().click()
const state = () => ({
    name: bob.evaluate(() => document.querySelector('input[name="newName"]').value),
    isSame: bob.evaluate(() => document.contains(window.formBefore))
})

spec({
    setupSpec() {
        needsFixtures("the Jones household")
        bob = open("HHS_BOB")
        bob.allowProblems(/userPhoto\?userId=/)
        bob.goto("/qapps/Household/Settings?householdPartyId=HHS_JONES")
        bob.locator('input[name="newName"]').waitFor()
        bob.evaluate(() => !!(window.formBefore = document.querySelector('input[name="newName"]')))
    },
    cleanupSpec() {
        bob.close()
    }
})

feature("a name that is half typed stays while whom the children write to is changed twice", {
    when() {
        bob.fill('input[name="newName"]', "The Joneses")
        press(HELD)
        shows(bob, ALL)
        bob.settle()
        const once = state()
        press(ALL)
        shows(bob, HELD)
        bob.settle()
        return {once, twice: state()}
    },
    then({once, twice}) {
        once.name == "The Joneses"
        once.isSame == true
        twice.name == "The Joneses"
        twice.isSame == true
    }
})
