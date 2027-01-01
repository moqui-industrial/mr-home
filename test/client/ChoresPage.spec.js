// My chores in the browser (screen/HomeAndAuto/Chores): Sam presses Done with no network, the card says that it waits, and it goes once there is one again; and
// a dialog of the menu closes as it is sent. The people and chores are HomeChores.spec.js's.
// Run: moqui test-client mr-home --serve --spec ChoresPage
let page

spec({
    setupSpec() {
        needsFixtures("Sam Jones with chores")
        page = browser.newPage({
            user: "HCH_SAM",
            password: "Lantern-quartz-41!",
            reducedMotion: "reduce",
            timeout: 30,
            viewport: {width: 390, height: 844}
        })
        // the shell asks for the photo and the calls of apps
        page.allowProblems(/userPhoto|activeCalls/)
        page.goto("/qapps/Chores/MyChores")
        page.evaluate(() => {
            window.cardOf = name =>
                Array.from(document.querySelectorAll(".q-card")).find(card => card.querySelector("a")?.innerText.trim() === name)
            window.pressIn = (within, words) => {
                const button = Array.from(within.querySelectorAll("button")).find(each => each.innerText.includes(words))
                button.click()
                return Math.round(button.getBoundingClientRect().height)
            }
            return true
        })
    },
    cleanupSpec() {
        page.close()
    }
})

feature("Done waits at its card without a network, and goes with it", {
    when() {
        page.waitFor(() => !!cardOf("Make the bed"))
        // what was pressed for a chore that is not here any more, and refused
        page.evaluate(async () => {
            const values = {
                by: "home.chores",
                record: "mantle.work.effort.WorkEffort:GONE",
                key: "complete",
                parameters: {},
                params: {}
            }
            const now = {pressedDate: Date.now(), at: Date.now(), attempts: 0, nextDate: 0}
            const gone = {...values, ...now, clientRef: "gone1", path: "/qapps/Chores/MyChores/complete", link: ""}
            const key = moqui.scopedKey(moqui.UNSENT_CHANGES + moqui.unsentOwner + "/gone1")
            const error = "This is not to do any more"
            localStorage.setItem(key, await moqui.sealUnsent(JSON.stringify({...gone, words: "Wash up: Done", error})))
            await moqui.pageQueue.start()
            return true
        })
        const told = page.waitFor(() =>
            /Wash up: Done · Not sent: This is not to do any more/.test(document.querySelector(".m-queued-rest").innerText)
        )
        page.evaluate(() => pressIn(document.querySelector(".m-queued-rest"), "Discard"))
        const discarded = page.waitFor(() => !document.querySelector(".m-queued-rest").innerText && !moqui.unsentCount())
        const height = page.evaluate(() => {
            Object.defineProperty(navigator, "onLine", {value: false, configurable: true})
            return pressIn(cardOf("Make the bed"), "Done")
        })
        const waits = page.waitFor(() => /Done · Waiting for a network/.test(cardOf("Make the bed").innerText))
        page.evaluate(() => {
            delete navigator.onLine
            window.dispatchEvent(new Event("online"))
            return true
        })
        const goes = page.waitFor(() => /Done today[^]*Make the bed[^]*SAM Jones did it/.test(document.body.innerText))
        return {told, discarded, height, waits, goes}
    },
    then({told, discarded, height, waits, goes}) {
        told == true
        discarded == true
        height >= 48
        waits == true
        goes == true
    }
})

feature("the menu's Skip asks why, closes, and the card is another", {
    when() {
        // whom to ask, as every choice in a dialog of a chore, has the height that a thumb finds
        page.evaluate(() => pressIn(cardOf("Make the bed"), "More"))
        page.waitFor(() => document.querySelector(".m-button-menu")?.innerText.includes("Ask for help"))
        page.evaluate(() => pressIn(document.querySelector(".m-button-menu"), "Ask for help"))
        const radio = page.waitFor(() => document.querySelector(".q-dialog .q-radio")?.offsetHeight >= 48)
        page.evaluate(() => document.querySelector(".q-dialog [aria-label='Close dialog']").click())
        // the menu is open still
        page.waitFor(() => !document.querySelector(".q-dialog"))
        page.waitFor(() => document.querySelector(".m-button-menu")?.innerText.includes("Skip this time"))
        page.evaluate(() => pressIn(document.querySelector(".m-button-menu"), "Skip this time"))
        page.waitFor(() => !!document.querySelector(".q-dialog form"))
        const title = page.evaluate(() => document.querySelector(".q-dialog").innerText.includes("Why, if you like"))
        page.evaluate(() => pressIn(document.querySelector(".q-dialog form"), "Skip"))
        return {
            radio,
            title,
            closed: page.waitFor(
                () => !document.querySelector(".q-dialog") && /Done today[^]*Skipped/.test(document.body.innerText)
            )
        }
    },
    then({radio, title, closed}) {
        radio == true
        title == true
        closed == true
    }
})

feature("Everyone stays filtered after a press, and ideas that are ticked go on to who does them", {
    when() {
        const open = path => page.evaluate(to => moqui.webrootVue.setUrl(to), path)
        open("/apps/Chores/Everyone?who=HCH_SAM")
        page.waitFor(() => document.body.innerText.includes("What is to do is shown by person") && !!cardOf("Make the bed"))
        const before = page.evaluate(() => {
            window.cardId = name => cardOf(name)?.closest("[id^=Chore_]").id
            return cardId("Make the bed")
        })
        page.evaluate(() => pressIn(cardOf("Make the bed"), "Done"))
        const again = page.waitFor(id => !!cardOf("Make the bed") && cardId("Make the bed") !== id, before)
        const filtered = page.evaluate(
            () => location.search.includes("who=HCH_SAM") && !document.body.innerText.includes("SAM Jones did it")
        )
        open("/apps/Chores/Ideas")
        page.waitFor(() => document.querySelectorAll("#IdeaPick .q-checkbox").length > 40)
        // the first group alone is open on a phone, and Go on is in the window wherever the page is, with how many are ticked
        const folded = page.evaluate(() => {
            const isSeen = name =>
                Array.from(document.querySelectorAll("#IdeaPick .q-checkbox")).some(
                    each => each.ariaLabel === name && each.offsetHeight > 0
                )
            return [isSeen("Wash the dishes"), isSeen("Dust the shelves")]
        })
        // by keyboard: one stop for each idea, a group is named by its button, and the bar hides nothing that has the focus
        const keyboard = page.evaluate(() => {
            const top = () => document.querySelector("#IdeaPick button[type=submit]").parentElement.getBoundingClientRect().top
            const stops = Array.from(document.querySelectorAll("#IdeaPick [tabindex='0']:not([type=submit])")).filter(
                each => each.offsetHeight > 0
            )
            const hidden = stops.filter(each => (each.focus(), each.getBoundingClientRect().bottom > top()))
            const names = stops.filter(each => each.role === "button").map(each => each.ariaLabel)
            const ideas = stops.filter(each => each.role === "checkbox").length
            return [hidden.length, stops.length - ideas - names.length, names[0], names[1]].join()
        })
        for (const name of ["Dust the shelves", "Clean the toilet"])
            page.evaluate(each => {
                document.querySelector(`#IdeaPick .q-checkbox[aria-label="${each}"]`).click()
                return true
            }, name)
        const bar = page.waitFor(() => {
            const button = document.querySelector("#IdeaPick button[type=submit]")
            const {top, bottom} = button.getBoundingClientRect()
            return button.parentElement.innerText.includes("2 chosen") && top > 0 && bottom <= window.innerHeight
        })
        const goOn = page.evaluate(() => pressIn(document, "Go on"))
        const asks = page.waitFor(() => /Who does them\?[^]*Clean the toilet[^]*Dust the shelves/.test(document.body.innerText))
        return {again, filtered, folded, keyboard, bar, goOn, asks}
    },
    then({again, filtered, folded, keyboard, bar, goOn, asks}) {
        again == true
        filtered == true
        folded == [true, false]
        keyboard == '0,0,Collapse "Kitchen",Expand "Bathroom"'
        bar == true
        goOn >= 48
        asks == true
    }
})
