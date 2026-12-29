// Carol Jones has IronStone HOME alone (plan/design-core-apps.md §16.3 HomeOnlyWalk): she starts from the launcher, makes things
// from the + menu, follows what Bob tells her from the tray, a notice, a mail, Today, the palette, Search and a record's page,
// and goes to every page that a link leads to. No page has an address of IronStone BOSS, nor is one in what the server answers,
// and one that she types herself does not open. Bob, who works and lives here, does his part by what his pages send. The people
// are JonesBothSuites.spec.js's.
// Run: ./moq accept mr-home --spec HomeOnlyWalk
const {WORK, OTHERS, open, ofWork, shows, where, texts, kinds, create, finds, pages} = (0, eval)(
    files.read("test/acceptance/client/HomeShellLib.js")
)
const OURS = ["Today", "Commons", "Comms", "Household", "Home Lab", "Maps"]
const phone = {width: 390, height: 844}
let carol, bob
// what a walk through several pages met of BOSS, by the step
const met = []
// Faults that are known and not of mr-home; take the line of each out with its fix
const KNOWN = [
    // leaving an event's page asks BOSS's Commons for the calendar (screenPath of mr-boss Calendar.qvue)
    /calendar(Setup|Events)/,
    // the push of a shared file has BOSS's address beside its link, which is HOME's (message.location, mr-boss DriveServices.xml share#Item)
    /^\/apps\/Commons\/openRecord\?.*ResourceDrive.* in a push$/,
    // Preferences of who has no mail account yet (mr-boss Commons/Settings/Preferences.xml)
    /m-drop-down defaultAccountId has no options/
]
const isKnown = found => KNOWN.some(fault => fault.test(found))
const look = step =>
    met.push(
        ...ofWork(carol)
            .filter(found => !isKnown(found))
            .map(found => step + ": " + found)
    )
const press = (name, within = ".q-dialog") => carol.locator(within).getByRole("button", {name}).first().click()
// Open, in the message that says so; the messages before it are closed first
function openMade(text) {
    const from = where(carol)
    carol.waitFor(
        text => {
            const said = Array.from(document.querySelectorAll(".q-notification")).find(each => each.innerText.includes(text))
            const button = said && Array.from(said.querySelectorAll("button")).find(each => each.innerText.trim() === "Open")
            return button ? (button.click(), true) : false
        },
        {arg: text}
    )
    carol.waitFor(from => location.pathname + location.search !== from, {arg: from})
    carol.settle()
}
const REFUSED = "You may not open this page"

spec({
    stepwise: true,
    setupSpec() {
        needsFixtures("the Jones household and Bob Jones Consulting")
        carol = open("HHS_CAROL")
        // she has no picture yet
        carol.allowProblems(/userPhoto\?userId=HHS_(CAROL|SAM)/)
        KNOWN.forEach(fault => carol.allowProblems(fault))
        bob = pages("HHS_BOB", "HHS_JONES")
        const picture = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
        bob.upload("Today/Settings/You/uploadPhoto", {
            contentFile: {fileName: "bob.png", contentType: "image/png", base64: picture}
        })
    },
    cleanupSpec() {
        carol?.close()
    }
})

feature("the launcher, the menu, the + and the account have what is of a home", {
    when() {
        carol.goto("/qapps")
        const launcher = texts(carol, ".m-app-tile")
        const groups = texts(carol, ".m-app-section > .text-subtitle1")
        look("the launcher")
        carol.locator(".m-app-tile").getByText("Today", {exact: true}).first().click()
        shows(carol, "Add something for today")
        const made = kinds(carol)
        carol.click("#m-account")
        carol.waitFor(() => document.body.innerText.includes("Your households"))
        const account = texts(carol, ".q-menu .q-item").join(" | ")
        look("the account")
        carol.keyboard.press("Escape")
        return {launcher, groups, made, account}
    },
    then({launcher, groups, made, account}) {
        launcher.join() == OURS.join()
        groups.join() == "Home"
        made.join() == "Task,Event,Note,Contact,File,Message,Email,Call"
        account.includes("About you | Your households | Preferences | Sign-in and devices") == true
        met.join("\n") == ""
    }
})

feature("what she makes from the + opens in HOME", {
    when() {
        const opened = {}
        const made = (kind, field, fill, button, says) => {
            create(carol, kind, field)
            fill()
            press(button)
            openMade(says)
            shows(carol, says.split(": ").pop())
            opened[kind] = where(carol)
            look("a new " + kind)
        }
        const line = (field, value) => carol.fill(".q-dialog [name=" + field + "]", value)
        made("Task", "title", () => line("title", "Water the plants"), "Make the task", "Task made: Water the plants")
        made("Event", "title", () => line("title", "Piano lesson"), "Make the event", "Piano lesson")
        made("Contact", "contactName", () => line("contactName", "Rosa Miller"), "Save", "Rosa Miller")
        return opened
    },
    then(opened) {
        opened.Task.startsWith("/qapps/HomeCommons/Tasks/TaskDetail?") == true
        opened.Event.startsWith("/qapps/HomeCommons/Calendar/EventDetail?") == true
        opened.Contact.startsWith("/qapps/HomeCommons/Contacts") == true
        met.join("\n") == ""
    }
})

feature("what Bob tells her is in a mail and on her page of notices, and each link opens in HOME", {
    when() {
        const task = bob.post("Today/QuickCreate/createTask", {
            title: "Take the car to the garage",
            audience: "household",
            assignToPartyId: "HHS_CAROL",
            dueDate: new Date().toISOString().slice(0, 10)
        })
        const mention = '<span data-mention-id="HHS_CAROL">@Carol Jones</span>'
        bob.post("HomeCommons/Chatter/logNote", {
            recordEntity: "mantle.work.effort.WorkEffort",
            recordId: task.workEffortId,
            body: `<p>The keys are on the shelf, ${mention}</p>`
        })
        const driveId = bob.get("HomeCommons/Files/filesData").personalDriveId
        const contentFile = {fileName: "Garage.txt", contentType: "text/plain", text: "Open from eight"}
        bob.upload("HomeCommons/Files/upload", {driveId, contentFile})
        bob.post("HomeCommons/Files/share", {driveId, path: "Garage.txt", shareWith: "user:HHS_CAROL"})
        const hers = pages("HHS_CAROL", "HHS_JONES")
        const [{chatRoomId}] = hers.get("HomeComms/Chat/rooms").roomList
        bob.post("HomeComms/Chat/send", {chatRoomId, body: `<p>${mention} soup tonight?</p>`})
        // the notices are sent after what they tell of
        waitUntil(() => {
            const titles = hers.get("Household/HomeTest/told").titles.join()
            return ["soup tonight?", "Garage.txt", "on the shelf"].every(text => titles.includes(text))
        })
        const mails = hers.post("Household/HomeMailTest/mails", {}).mails
        const linked = mails
            .flatMap(({body}) => Array.from(String(body).matchAll(/href="([^"]+)"/g), found => found[1]))
            .map(address => address.replace("https://home.example.com", "").replace(/&amp;/g, "&"))
            .filter(address => !isKnown(address))
        const byMail = linked.map(address => {
            carol.goto(address)
            look("by the mail to " + address)
            return where(carol)
        })
        const titles = () => texts(carol, "button[form^=NotificationOpen]")
        carol.goto("/qapps/Today/Notifications?householdPartyId=HHS_JONES")
        const told = titles()
        const byNotice = told.map(title => {
            carol.goto("/qapps/Today/Notifications?householdPartyId=HHS_JONES")
            look("the notices")
            carol.getByRole("button", {name: title}).first().click()
            carol.waitFor(() => !location.pathname.startsWith("/qapps/Today/Notifications"))
            carol.settle()
            look("by the notice " + title)
            return where(carol)
        })
        const places = [
            "/qapps/HomeCommons/Tasks/TaskDetail?householdPartyId=HHS_JONES&workEffortId=" + task.workEffortId,
            "file=Garage.txt",
            "chatRoomId=" + chatRoomId,
            "/qapps/Today/Settings/Account"
        ]
        const missing = paths => places.filter(place => !paths.some(path => path.includes(place))).join()
        return {told, notMailed: missing(byMail), notTold: missing(byNotice)}
    },
    then({told, notMailed, notTold}) {
        met.join("\n") == ""
        told.length == 4
        notMailed == ""
        notTold == ""
    }
})

feature("she goes on from her day, the palette and Search to pages of HOME", {
    when() {
        carol.goto("/qapps/Today?householdPartyId=HHS_JONES")
        shows(carol, "Take the car to the garage")
        look("her day")
        carol.locator(".home-day").getByText("Take the car to the garage").first().click()
        shows(carol, "Everyone in Jones Household sees it")
        look("the task")
        const fromDay = where(carol)
        // Bob's picture, beside what he wrote there
        const pictured = carol.waitFor(() =>
            Array.from(document.images).some(image => image.alt === "Bob Jones" && image.naturalWidth > 0)
        )
        const byPalette = ["garage", "@Bob", "Rosa", "Piano"].map(term => {
            const found = finds(carol, term)
            look("the palette for " + term)
            carol.keyboard.press("Enter")
            carol.waitFor(() => !document.querySelector("#m-palette"))
            carol.settle()
            look("the palette's " + term)
            return found[0] + " > " + where(carol).split("?")[0]
        })
        carol.goto("/qapps/Today/Search?householdPartyId=HHS_JONES&q=garage")
        carol.locator(".q-page").getByText("Take the car to the garage").first().click()
        carol.waitFor(() => !location.pathname.startsWith("/qapps/Today/Search"))
        look("what Search found")
        const bySearch = where(carol)
        return {fromDay, pictured, byPalette, bySearch}
    },
    then({fromDay, pictured, byPalette, bySearch}) {
        met.join("\n") == ""
        pictured == true
        fromDay.startsWith("/qapps/HomeCommons/Tasks/TaskDetail?householdPartyId=HHS_JONES&") == true
        bySearch == fromDay
        byPalette[0] == "Take the car to the garageTask · To do > /qapps/HomeCommons/Tasks/TaskDetail"
        byPalette[1] == "Bob JonesMember > /qapps/Household/People/MemberDetail"
        byPalette[2] == "Rosa MillerMy contact > /qapps/HomeCommons/Contacts/ContactDetail"
        byPalette[3].startsWith("Piano lessonEvent") == true
        byPalette[3].endsWith("/qapps/HomeCommons/Calendar/EventDetail") == true
    }
})

feature("every page that a link of HOME leads to opens, and none has an address of BOSS", {
    when() {
        const visited = new Set()
        const waiting = ["/qapps"]
        const bad = []
        // a page once, whatever it is asked to show
        while (waiting.length) {
            const address = waiting.shift()
            const path = address.split("?")[0]
            if (visited.has(path)) continue
            visited.add(path)
            carol.goto(address)
            look(path)
            const {links, text} = carol.evaluate(() => ({
                links: Array.from(document.querySelectorAll('a[href^="/qapps"]:not([download])'), each =>
                    each.getAttribute("href")
                ),
                text: document.body.innerText
            }))
            if (text.includes(REFUSED)) bad.push(path + ": refused")
            bad.push(...carol.takeProblems().map(problem => path + ": " + JSON.stringify(problem)))
            waiting.push(...links)
        }
        output.write("HomeOnlyWalk-pages.txt", Array.from(visited).join("\n"))
        return {visited: Array.from(visited), bad}
    },
    then({visited, bad}) {
        met.join("\n") == ""
        bad.join("\n") == ""
        // of every app, and no other
        Array.from(new Set(visited.map(path => path.split("/")[2] || "")))
            .sort()
            .join() == ",AppList,HomeCommons,HomeComms,HomeLab,Household,Today,maps"
        visited.length > 60
    }
})

feature("an address of BOSS that she types does not open, by the page or by what a page asks", {
    when() {
        const hers = pages("HHS_CAROL", "HHS_JONES").from
        const opened = [...WORK, ...OTHERS].filter(app => {
            carol.goto("/qapps/" + app)
            carol.takeProblems()
            return !carol.text().includes(REFUSED) || carol.locator(".q-page a, .q-page form").count() > 0
        })
        // as the pages of a colleague do
        const asked = [
            "/apps/Commons/Tasks/List.qvt",
            "/apps/Commons/Files/filesData",
            "/apps/Comms/Chat/rooms",
            "/apps/Admin.qvt",
            "/apps/People.qvt"
        ].map(path => hers.get(path).status)
        // what is left in the tab is what she typed
        carol.goto("/qapps")
        ofWork(carol)
        return {opened, asked}
    },
    then({opened, asked}) {
        opened.join() == ""
        asked.join() == "403,403,403,403,403"
    }
})

feature("on a phone she answers Bob from the tray, and the pages fit", {
    when() {
        carol.setViewport(phone.width, phone.height)
        carol.goto("/qapps")
        const wide = []
        const fits = step => {
            if (carol.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(step)
            look("on a phone, " + step)
        }
        const launcher = texts(carol, ".m-app-tile")
        fits("the launcher")
        carol.goto("/qapps/Today?householdPartyId=HHS_JONES")
        const made = kinds(carol)
        fits("her day")
        carol.click("#m-counter-tray")
        const tabs = texts(carol, ".q-tab")
        carol.locator(".q-tab").getByText("Chat").first().click()
        carol.locator(".q-item").getByText("soup tonight?").first().click()
        carol.settle()
        carol.locator('[aria-label="Message Household"]').click()
        carol.keyboard.type("Yes, at seven")
        carol.getByRole("button", {name: "Send"}).first().click()
        fits("the tray")
        const [{chatRoomId}] = pages("HHS_CAROL", "HHS_JONES").get("HomeComms/Chat/rooms").roomList
        const read = waitUntil(() => JSON.stringify(bob.get("HomeComms/Chat/timeline", {chatRoomId})).includes("Yes, at seven"))
        carol.getByRole("button", {name: "Open in Chat"}).first().click()
        carol.waitForURL(/\/qapps\/HomeComms\/Chat/)
        shows(carol, "Yes, at seven")
        fits("the chat")
        return {launcher, made, tabs, read, wide}
    },
    then({launcher, made, tabs, read, wide}) {
        launcher.join() == OURS.join()
        made.length == 8
        wide.join() == ""
        tabs.map(tab => tab.replace(/\d+$/, "")).join() == "Today,Alerts,Chat,Call"
        read == true
        met.join("\n") == ""
    }
})
