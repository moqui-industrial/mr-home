// What Today's page decides in the browser (screen/Today/Day.qvue): what is typed while a line is added stays, the focus goes to the next item
// after Done, Undo brings the item back, and what is late is red for a member and not for a child. The people are HomeToday.spec.js's.
// Run: moqui test-client mr-home --serve --spec TodayPage
const open = user => {
    const page = browser.newPage({user, password: "Lantern-quartz-41!", reducedMotion: "reduce", timeout: 30})
    // nobody here has a photo or calls
    page.allowProblems(/userPhoto|activeCalls/)
    page.goto("/qapps/Today")
    page.waitFor(() => document.querySelector(".home-day [data-item]"))
    return page
}
let carol, sam

spec({
    setupSpec() {
        needsFixtures("Carol and Sam Jones and their day")
        carol = open("HTD_CAROL")
        sam = open("HTD_SAM")
    },
    cleanupSpec() {
        carol?.close()
        sam?.close()
    }
})

feature("a line is added while the next is typed, and Done goes on to the next item until it is taken back", {
    when() {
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
        return {carol: late(carol, "HTD_LATE"), sam: late(sam, "HTD_ROOM")}
    },
    then(shown) {
        shown.carol == "true,true,false"
        shown.sam == "true,false,true"
    }
})
