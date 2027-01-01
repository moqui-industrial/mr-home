// What Today's page decides in the browser (screen/Today/Day.qvue): what is typed while a line is added stays, the focus goes to the next item
// after Done, Undo brings the item back, also while another is on its way, and what is late is red for a member and not for a child. Of a chore, Done waits in its row without a network, and Ask for help asks whom first. The people are
// HomeToday.spec.js's, and of the chores HomeChoreToday.spec.js's.
// Run: moqui test-client mr-home --serve --spec TodayPage
const open = user => {
    const page = browser.newPage({user, password: "Lantern-quartz-41!", reducedMotion: "reduce", timeout: 30})
    // nobody here has a photo or calls
    page.allowProblems(/userPhoto|activeCalls/)
    page.goto("/qapps/Today")
    page.waitFor(() => document.querySelector(".home-day [data-item]"))
    return page
}
let carol, sam, chores
// of an item of Carol's page, by its title
const shows = text =>
    carol.waitFor(
        text => Array.from(document.querySelectorAll(".home-day [data-item]")).some(row => row.innerText.includes(text)),
        {arg: text}
    )
const gone = text =>
    carol.waitFor(
        text => !Array.from(document.querySelectorAll(".home-day [data-item]")).some(row => row.innerText.includes(text)),
        {arg: text}
    )

spec({
    setupSpec() {
        needsFixtures("Carol and Sam Jones and their day, and Sam Jones with chores")
        carol = open("HDY_CAROL")
        sam = open("HDY_SAM")
        chores = open("HCT_SAM")
    },
    cleanupSpec() {
        carol?.close()
        sam?.close()
        chores?.close()
    }
})

feature("a line is added while the next is typed, and Done goes on to the next item until it is taken back", {
    when() {
        const focused = text =>
            carol.waitFor(text => document.activeElement.closest("[data-item]")?.innerText.includes(text), {arg: text})
        carol.evaluate(() => {
            window.typeLine = text => {
                const line = document.getElementById("home-day-add")
                line.value = text
                line.dispatchEvent(new Event("input", {bubbles: true}))
            }
            window.addLine = () => document.getElementById("home-day-add").closest("form").requestSubmit()
            window.typeLine("Aprons to wash")
            return true
        })
        carol.evaluate(() => (window.addLine(), window.typeLine("Bread to bake"), true))
        shows("Aprons to wash")
        const kept = carol.evaluate(() => document.getElementById("home-day-add").value)
        carol.evaluate(() => (window.addLine(), true))
        shows("Bread to bake")
        const emptied = carol.waitFor(() => document.getElementById("home-day-add").value === "")
        const next = carol.evaluate(() => {
            const rows = Array.from(document.querySelectorAll(".home-day [data-item]"))
            const at = rows.findIndex(row => row.innerText.includes("Aprons to wash"))
            rows[at].querySelector("[data-first]").click()
            return rows[at + 1].querySelector(".home-day-title").innerText
        })
        const done = gone("Aprons to wash")
        const moved = focused(next)
        carol.evaluate(
            () => (
                Array.from(document.querySelectorAll(".q-notification button"))
                    .find(each => each.innerText.includes("Undo"))
                    .click(),
                true
            )
        )
        return {kept, emptied, done, moved, back: focused("Aprons to wash")}
    },
    then({kept, emptied, done, moved, back}) {
        kept == "Bread to bake"
        emptied == true
        done == true
        moved == true
        back == true
    }
})

feature("an Undo that is pressed while another item is on its way is done after it", {
    when() {
        carol.evaluate(() => {
            window.doneWith = text =>
                Array.from(document.querySelectorAll(".home-day [data-item]"))
                    .find(row => row.innerText.includes(text))
                    .querySelector("[data-first]")
                    .click()
            window.undoOf = text =>
                Array.from(document.querySelectorAll(".q-notification"))
                    .find(notice => notice.innerText.includes("Done: " + text))
                    ?.querySelector("button")
            window.doneWith("Aprons to wash")
            return true
        })
        gone("Aprons to wash")
        carol.waitFor(() => !!window.undoOf("Aprons to wash"))
        carol.evaluate(() => (window.doneWith("Bread to bake"), window.undoOf("Aprons to wash").click(), true))
        return {back: shows("Aprons to wash"), done: gone("Bread to bake")}
    },
    then({back, done}) {
        back == true
        done == true
    }
})

feature("what is late is red for a member, and only said to a child, whose rows are larger", {
    when() {
        const late = (page, text) =>
            page.evaluate(text => {
                const row = Array.from(document.querySelectorAll(".home-day [data-item]")).find(row =>
                    row.innerText.includes(text)
                )
                return [
                    row.innerText.includes("Due "),
                    !!row.querySelector(".text-negative"),
                    row.classList.contains("home-day-large")
                ].join()
            }, text)
        return {carol: late(carol, "HDY_LATE"), sam: late(sam, "HDY_ROOM")}
    },
    then(shown) {
        shown.carol == "true,true,false"
        shown.sam == "true,false,true"
    }
})

feature("Ask for help asks whom first, and a chore's Done waits in its row without a network and goes with its Undo", {
    when() {
        chores.evaluate(() => {
            window.bins = () =>
                Array.from(document.querySelectorAll(".home-day [data-item]")).find(row =>
                    row.innerText.includes("Put the bins out")
                )
            window.press = (within, words) => {
                Array.from(document.querySelectorAll(within))
                    .find(each => each.innerText.includes(words) || each.ariaLabel?.includes(words))
                    .click()
                return true
            }
            return press(".home-day [data-item] button", "More: Put the bins out")
        })
        chores.waitFor(() => /Ask for help/.test(document.querySelector(".q-menu")?.innerText))
        chores.evaluate(() => press(".q-menu .q-item", "Ask for help"))
        chores.waitFor(() => !!document.querySelector(".q-dialog form"))
        const people = chores.evaluate(() => {
            const list = Array.from(document.querySelectorAll(".q-dialog .q-radio"))
            press(".q-dialog .q-radio", "BOB")
            return list.map(each => each.innerText.trim()).join()
        })
        chores.evaluate(() => press(".q-dialog form button", "Ask for help"))
        const asked = chores.waitFor(() => /You asked BOB Jones for help/.test(bins()?.innerText))
        chores.evaluate(() => {
            Object.defineProperty(navigator, "onLine", {value: false, configurable: true})
            bins().querySelector("[data-first]").click()
            return true
        })
        const waits = chores.waitFor(() => /Done · Waiting for a network/.test(bins().innerText))
        chores.evaluate(() => (delete navigator.onLine, window.dispatchEvent(new Event("online")), true))
        const goes = chores.waitFor(
            () =>
                !bins() &&
                Array.from(document.querySelectorAll(".q-notification")).some(notice =>
                    /Done: Put the bins out[^]*Undo/.test(notice.innerText)
                )
        )
        return {people, asked, waits, goes}
    },
    then({people, asked, waits, goes}) {
        people == "Anyone,BOB Jones"
        asked == true
        waits == true
        goes == true
    }
})
