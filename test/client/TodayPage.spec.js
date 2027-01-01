// What Today's page decides in the browser (screen/Today/Day.qvue): what is typed while a line is added stays, the focus goes to the next item
// after Done, Undo brings the item back, also while another is on its way, and what is late is red for a member and not for a child, and a chore for nobody.
// Of a chore, Done waits in its row without a network, and is answered also once the page is left, and Ask for help asks whom first. The people are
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

feature("a line is added while the next is typed, and Done goes on to the next item until an Undo, which waits its turn", {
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
        // the Undo waits for the Done of another item that is on its way
        carol.evaluate(() => {
            const row = Array.from(document.querySelectorAll(".home-day [data-item]")).find(each =>
                each.innerText.includes("Bread to bake")
            )
            const undo = Array.from(document.querySelectorAll(".q-notification button")).find(each =>
                each.innerText.includes("Undo")
            )
            row.querySelector("[data-first]").click()
            undo.click()
            return true
        })
        return {kept, emptied, done, moved, back: focused("Aprons to wash"), other: gone("Bread to bake")}
    },
    then({kept, emptied, done, moved, back, other}) {
        kept == "Bread to bake"
        emptied == true
        done == true
        moved == true
        back == true
        other == true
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
                    /Due |Since /.test(row.innerText),
                    !!row.querySelector(".text-negative"),
                    row.classList.contains("home-day-large")
                ].join()
            }, text)
        const chore = {
            choreName: "Wax the floor",
            who: "HDY_CAROL",
            scheduleEnumId: "ChsDays",
            repeat: "day",
            everyDays: "1",
            passedEnumId: "ChpStays"
        }
        carol.evaluate(async chore => {
            const firstDueDate = new Date(Date.now() - 3 * 86400000).toLocaleDateString("en-CA")
            await moqui.request("/apps/Chores/ChoreForm/save", {
                method: "POST",
                params: {...chore, firstDueDate, pageOperationKey: "HDYWAX", fromMenu: "Y"}
            })
            return moqui.inPlace.again(moqui.webrootVue)
        }, chore)
        shows("Wax the floor")
        return {carol: late(carol, "HDY_LATE"), sam: late(sam, "HDY_ROOM"), chore: late(carol, "Wax the floor")}
    },
    then(shown) {
        shown.carol == "true,true,false"
        shown.sam == "true,false,true"
        // a chore is red for nobody, as in Chores
        shown.chore == "true,false,false"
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
        const stays = chores.waitFor(() => document.activeElement.closest("[data-item]") === bins())
        const binsId = chores.evaluate(() => bins().dataset.item)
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
        const count = chores.evaluate(
            () =>
                Array.from(document.querySelectorAll(".q-notification")).filter(each => each.innerText.includes("Done: Put"))
                    .length
        )
        // taken back and done again elsewhere before the Undo of this one is pressed, which changes nothing then. It is told once, by name, and not as done
        chores.evaluate(async id => {
            const workEffortId = id.split(":").pop()
            for (const verb of ["reopen", "complete"])
                await moqui.request("/apps/Chores/MyChores/" + verb, {
                    method: "POST",
                    params: {workEffortId, clientRef: "HDYAGAIN" + verb}
                })
            return press(".q-notification button", "Undo")
        }, binsId)
        const older = () =>
            Array.from(document.querySelectorAll(".q-notification"))
                .filter(each => each.innerText.includes("This changed meanwhile"))
                .map(each => [each.innerText.includes("Put the bins out: This"), each.classList.contains("bg-positive")].join())
                .join(" ")
        const undone = chores.waitFor(older)
        return {people, asked, stays, waits, goes, count, undone}
    },
    then({people, asked, stays, waits, goes, count, undone}) {
        people == "Anyone,BOB Jones"
        asked == true
        // what is asked for is there still, and the focus with it
        stays == true
        waits == true
        goes == true
        // told by the page, and not by the queue too
        count == 1
        undone == "true,false"
    }
})

feature("a Done that waited is answered with what became of the chore meanwhile, once, on whatever page the person is by then", {
    when() {
        chores.evaluate(() => {
            Object.defineProperty(navigator, "onLine", {value: false, configurable: true})
            const row = Array.from(document.querySelectorAll(".home-day [data-item]")).find(each =>
                each.innerText.includes("Sweep the porch")
            )
            window.porch = row.dataset.item
            row.querySelector("[data-first]").click()
            return true
        })
        chores.waitFor(() => moqui.unsentCount() === 1)
        // it is done elsewhere, and Today is left
        chores.evaluate(async () => {
            const done = {
                itemKey: porch,
                title: "Sweep the porch",
                itemAppKey: "Chores",
                actionKey: "done",
                clientRef: "HCTELSEWHERE"
            }
            await moqui.request("/apps/Today/Home/act", {method: "POST", params: done})
            moqui.webrootVue.setUrl("/qapps/Chores/MyChores")
            return true
        })
        chores.waitFor(() => !document.querySelector(".home-day") && !!document.querySelector(".q-page .q-card"))
        chores.evaluate(() => (delete navigator.onLine, window.dispatchEvent(new Event("online")), true))
        const notices = () =>
            Array.from(document.querySelectorAll(".q-notification")).filter(notice =>
                notice.innerText.includes("Sweep the porch: You have done this already")
            ).length
        return {
            told: chores.waitFor(notices),
            left: chores.waitFor(() => moqui.unsentCount() === 0),
            count: chores.evaluate(notices)
        }
    },
    then({told, left, count}) {
        told == 1
        left == true
        count == 1
    }
})
