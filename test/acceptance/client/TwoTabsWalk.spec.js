// Bob Jones has three tabs open in one browser (plan/design-core-apps.md §16.3 TwoTabsWalk, §3.3): the form of a task in the
// Jones household, one in his mother's, and one at Bob Jones Consulting. He opens all three and then saves them, the first opened
// last: each task is where its form was opened, and a request that names no household is refused. The people are
// JonesBothSuites.spec.js's.
// Run: ./moq accept mr-home --spec TwoTabsWalk
const {open, shows, texts, create, pages} = (0, eval)(files.read("test/acceptance/client/HomeShellLib.js"))
const TABS = {
    jones: ["/qapps/Today?householdPartyId=HHS_JONES", "title", "Paint the fence"],
    elder: ["/qapps/Today?householdPartyId=HHS_ELDER", "title", "Fix the porch light"],
    work: ["/qapps/Commons", "workEffortName", "Send the invoice"]
}
const NAMES = Object.keys(TABS)
const TITLES = NAMES.map(name => TABS[name][2])
const LOST = "Nobody's task"
const tabs = {}
let his
// which of this walk's tasks a list has: of a household with chip Household what it shares, else what is his own
function listed(name, address, chip) {
    const tab = tabs[name]
    tab.goto(address)
    if (chip) {
        tab.locator(".m-task-chips").getByText(chip).first().click()
        tab.waitFor(chip => document.querySelector(".m-task-chips .bg-primary")?.innerText.includes(chip), {arg: chip})
    }
    return [...TITLES, LOST].filter(title => tab.text().includes(title)).join()
}
const lists = () => ({
    jones: listed("jones", "/qapps/HomeCommons/Tasks/List?householdPartyId=HHS_JONES", "Household"),
    elder: listed("elder", "/qapps/HomeCommons/Tasks/List?householdPartyId=HHS_ELDER", "Household"),
    // a task from the + of BOSS is his own there
    work: listed("work", "/qapps/Commons/Tasks/List")
})

spec({
    stepwise: true,
    setupSpec() {
        needsFixtures("the Jones household, that of Bob's mother and Bob Jones Consulting")
        // the later ones share the sign-in of the first, as the tabs of a browser do
        for (const name of NAMES) {
            tabs[name] = open("HHS_BOB")
            tabs[name].allowProblems(/userPhoto/)
        }
        his = pages("HHS_BOB", null)
    },
    cleanupSpec() {
        for (const tab of Object.values(tabs)) tab.close()
    }
})

feature("each of three forms saves where it was opened, whatever was opened after it", {
    when() {
        for (const name of NAMES) {
            const [address, field, title] = TABS[name]
            tabs[name].goto(address)
            create(tabs[name], "Task", field)
            tabs[name].fill(`.q-dialog [name=${field}]`, title)
        }
        for (const name of [...NAMES].reverse()) {
            tabs[name].locator(".q-dialog button[type=submit]").first().click()
            shows(tabs[name], ": " + TABS[name][2])
        }
        return lists()
    },
    then({jones, elder, work}) {
        jones == TITLES[0]
        elder == TITLES[1]
        work == TITLES[2]
    }
})

feature(
    "a tab stays with its household while another is opened beside it, and what names none, or one that is not his, is refused",
    {
        when() {
            // the last household opened is his mother's
            tabs.elder.goto(TABS.elder[0])
            tabs.jones.locator("#m-launcher").click()
            tabs.jones.locator(".m-app-tile").getByText("Today").first().click()
            shows(tabs.jones, "Add something for today")
            const stays = tabs.jones.text().includes("Jones Household")
            const send = household =>
                his.from.post("/apps/Today/QuickCreate/createTask", {
                    form: {title: LOST, audience: "household", ...household},
                    accept: "json"
                })
            const refused = [{}, {householdPartyId: ""}, {householdPartyId: "HHW_JONES"}]
                .map(send)
                .map(({status, text}) => status + " " + JSON.parse(text).errors)
            const made = Object.values(lists()).filter(titles => titles.includes(LOST))
            return {stays, refused, made}
        },
        then({stays, refused, made}) {
            stays == true
            refused[0] == "400 Open a household first"
            refused[1] == refused[0]
            refused[2] == "400 Nothing was saved. Open this page again and try once more."
            made.length == 0
        }
    }
)
