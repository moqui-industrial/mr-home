// Bob Jones uses both suites on one server (plan/design-core-apps.md §16.3 DualSuiteWalk, §1.4): IronStone HOME with his family,
// IronStone BOSS at Bob Jones Consulting. The header, the + and the palette are those of the app in the page; his day at home has
// nothing of the business and the one at work nothing of the household, and what is his alone is in both; a message of the family
// opens in HOME, also from BOSS's notices, and one of work in BOSS. Carol and Fay write by what their pages send. The people are
// JonesBothSuites.spec.js's.
// Run: ./moq accept mr-home --spec DualSuiteWalk
const {open, shows, where, texts, kinds, create, finds, pages} = (0, eval)(files.read("test/acceptance/client/HomeShellLib.js"))
const today = new Date().toISOString().slice(0, 10)
const [HOME, WORK] = ["/qapps/Today?householdPartyId=HHS_JONES", "/qapps/Commons"]
let bob, carol, fay
// what a list has of the things of this walk
const THINGS = ["Buy apples", "Call the dentist", "Check the contract", "Prepare the offer"]
const has = text => THINGS.filter(thing => text.includes(thing)).join()
// the day in the tray, which stays open from page to page
function trayDay() {
    if (!bob.locator("#m-tray [data-tray-tab=today]").isVisible()) bob.click("#m-counter-today")
    bob.locator("#m-tray [data-tray-tab=today]").waitFor()
    bob.settle()
    return bob.locator("#m-tray [data-tray-tab=today]").text()
}

spec({
    stepwise: true,
    setupSpec() {
        needsFixtures("the Jones household and Bob Jones Consulting")
        bob = open("HHS_BOB")
        // nobody has a picture
        bob.allowProblems(/userPhoto/)
        carol = pages("HHS_CAROL", "HHS_JONES")
        fay = pages("HHS_FAY", null)
    },
    cleanupSpec() {
        bob?.close()
    }
})

feature("his apps are in two groups, and the header and the + change with the app", {
    when() {
        bob.goto("/qapps")
        const tiles = texts(bob, ".m-app-tile")
        const mail = address => {
            bob.goto(address)
            const made = kinds(bob)
            bob.click("#m-counter-mail")
            bob.waitFor(() => location.pathname.includes("/Inbox"))
            return {made, inbox: where(bob).split("?")[0]}
        }
        return {tiles, home: mail(HOME), work: mail(WORK)}
    },
    then({tiles, home, work}) {
        tiles.join() == "Today,Commons (Home),Comms (Home),Media,Chores,Household,Home Lab,Maps (Home),Commons,Comms,Maps"
        home.inbox == "/qapps/HomeComms/Inbox"
        home.made.join() == "Task,Event,Note,Contact,File,Message,Email,Call"
        work.inbox == "/qapps/Comms/Inbox"
        work.made.join() == "Task,Event,Note,Contact,Request,Email,Chat message"
    }
})

feature("his day at home has what is of the family, the one at work what is of the business, and both what is his alone", {
    when() {
        carol.post("Today/QuickCreate/createTask", {
            title: "Buy apples",
            audience: "household",
            assignToPartyId: "HHS_BOB",
            dueDate: today
        })
        // from the + of BOSS: Fay's own task, which names no organization
        fay.post("Commons/QuickCreate/createTask", {workEffortName: "Check the contract", assignToPartyId: "HHS_BOB", estimatedCompletionDate: today})
        bob.goto(HOME)
        create(bob, "Task", "title")
        bob.fill(".q-dialog [name=title]", "Call the dentist")
        bob.locator(".q-dialog").getByText("Only you see it").first().click()
        bob.locator(".q-dialog").getByRole("button", {name: "Make the task"}).click()
        shows(bob, "Task made: Call the dentist")
        bob.goto(HOME)
        shows(bob, "Buy apples")
        const home = has(bob.text())
        const homeTray = has(trayDay())
        bob.goto(WORK)
        shows(bob, "Tasks today")
        const work = has(bob.text())
        const workTray = has(trayDay())
        return {home, homeTray, work, workTray}
    },
    then({home, homeTray, work, workTray}) {
        home == "Buy apples,Call the dentist"
        homeTray == home
        work == "Call the dentist,Check the contract,Prepare the offer"
        workTray == work
    }
})

feature("the palette finds the family at home and the colleague at work", {
    when() {
        const seek = (address, name) => {
            bob.goto(address)
            const found = finds(bob, "@" + name)
            bob.keyboard.press("Escape")
            return found.some(line => line.startsWith(name + " Jones"))
        }
        return {
            home: ["Sam", "Fay"].filter(name => seek(HOME, name)).join(),
            work: ["Sam", "Fay"].filter(name => seek(WORK, name)).join()
        }
    },
    then({home, work}) {
        home == "Sam"
        work == "Fay"
    }
})

feature("a message of the family opens in HOME and one of work in BOSS, by the day's mail and by his notices", {
    when() {
        const mention = '<span data-mention-id="HHS_BOB">@Bob Jones</span>'
        const [{chatRoomId: family}] = carol.get("HomeComms/Chat/rooms").roomList
        const {chatRoomId: work} = fay.post("Comms/Chat/createDirect", {userIds: "HHS_BOB"})
        carol.post("HomeComms/Chat/send", {chatRoomId: family, body: `<p>${mention} bring bread</p>`})
        fay.post("Comms/Chat/send", {chatRoomId: work, body: `<p>${mention} the offer is late</p>`})
        // the notices are sent after the messages; the mail has those he has not read
        const his = pages("HHS_BOB", "HHS_JONES")
        waitUntil(() => {
            const titles = his.get("Household/HomeTest/told").titles.join()
            return titles.includes("bring bread") && titles.includes("the offer is late")
        })
        const mailed = his
            .post("Household/HomeMailTest/mails", {})
            .mails.flatMap(({body}) =>
                Array.from(String(body).matchAll(/home.example.com(\/qapps\/\w+\/Chat[^"]*)"/g), found => found[1])
            )
            .map(address => address.replace(/&amp;/g, "&"))
        const opens = (from, title) => {
            bob.goto(from)
            const notice = bob.locator("button[form^=NotificationOpen]").getByText(title).first()
            notice.waitFor()
            notice.click()
            bob.waitFor(() => location.pathname.includes("/Chat"))
            shows(bob, title)
            return where(bob)
        }
        const [HOMES, WORKS] = ["/qapps/Today/Notifications?householdPartyId=HHS_JONES", "/qapps/Commons/Notifications"]
        return {
            family,
            work,
            mailed,
            ofFamily: [HOMES, WORKS].map(from => opens(from, "bring bread")),
            // HOME's notices open it in HOME, whose Chat lists it too: a room of no household is his own
            ofWork: opens(WORKS, "the offer is late")
        }
    },
    then({family, work, mailed, ofFamily, ofWork}) {
        const inHome = `/qapps/HomeComms/Chat?householdPartyId=HHS_JONES&chatRoomId=${family}`
        const atWork = `/qapps/Comms/Chat?chatRoomId=${work}`
        ofFamily.join(" ") == inHome + " " + inHome
        ofWork == atWork
        mailed.some(address => address.startsWith(`/qapps/HomeComms/Chat?chatRoomId=${family}`)) == true
        mailed.some(address => address.startsWith(atWork)) == true
        mailed.length == 2
    }
})
