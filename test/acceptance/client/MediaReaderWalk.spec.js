// The reader of Media with a book that somebody got somewhere, and with an ordinary one (mr-home plan/design-media.md §7, §11). "A Stranger" has scripts, a form, pictures of an address outside, a file whose name leads
// out of the book and a chapter that is far larger than it looks: nothing of it runs, nothing leaves the browser, and what can be read is read. "The Long Lane" is found, read by its EPUB and its PDF, searched and marked,
// and opens again where it was left; Dan, a guest who has it by a share, reads it where he has no Media. What a page could do that the server had not cleaned is WebrootBookPage.spec.js's of webroot.
// Run: ./moq accept mr-home --spec MediaReaderWalk
const {PASSWORD, pages} = (0, eval)(files.read("test/acceptance/client/HomeShellLib.js"))
const {HOME, line, percentOf, isOpen, open, detail, press, close} = (0, eval)(files.read("test/acceptance/client/BookWalkLib.js"))
let page
const say = text => page.waitFor(text => document.body.innerText.includes(text), {arg: text})

spec({
    stepwise: true,
    setupSpec() {
        needsFixtures("the books of the Jones household")
        page = browser.newPage({user: "HHW_CAROL", password: PASSWORD, viewport: {width: 1000, height: 700}, reducedMotion: "reduce", timeout: 30})
        // that chapter is refused, by its number in the list of what a browser may be answered
        page.allowProblems(/userPhoto|response: 422 .*memberPath=c1\.xhtml/)
    }
})

feature("a book from somewhere runs nothing, sends nothing out, and has no way out of its file", {
    when() {
        open(page, "A Stranger")
        const params = page.evaluate(() => Object.fromEntries(new URL(performance.getEntriesByType("resource").map(one => one.name).find(name => name.includes("part=member"))).searchParams))
        const {from} = pages("HHW_CAROL", "HHW_JONES")
        const member = memberPath => from.get("/apps/mediaBook", {params: {...params, memberPath}})
        return {title: page.title(), door: member("c0.xhtml"), out: member("../../x").status, asked: page.evaluate(() => performance.getEntriesByType("resource").map(one => one.name).filter(name => !name.startsWith(location.origin)))}
    },
    then({title, door, out, asked}) {
        door.status == 200 && door.text.includes("A stranger came to the door") && door.text.includes("A lantern stood")
        !/<script|<form|<button|onclick|example\.invalid/i.test(door.text)
        title != "ran" && asked == [] && out == 404
    }
})

feature("a chapter that is far larger than it looks is said to be too much, and the next one is read", {
    expect() {
        page.keyboard.press("ArrowRight")
        page.waitFor(() => document.querySelector(".m-book-state")?.innerText.includes("too complicated to be shown"))
        page.evaluate(() => { document.querySelector(".m-book-state button").click(); return true })
        page.waitFor(() => !document.querySelector(".m-book-state") && document.querySelector(".m-book-chapter")?.innerText === "Garden")
        page.settle()
        close(page)
    }
})

feature("an ordinary book is searched, marked, and opens again where it was left, by its EPUB and by its PDF", {
    expect() {
        open(page, "The Long Lane")
        percentOf(line(page)) == 0
        page.keyboard.press("/")
        page.locator(".m-book-panel input").fill("heron")
        page.keyboard.press("Enter")
        page.waitFor(() => document.querySelector("[data-book-find]")?.innerText.includes("heron"))
        page.locator("[data-book-find]").first().click()
        page.waitFor(() => document.querySelector(".m-book-chapter")?.innerText === "The Water")
        page.keyboard.press("Escape")
        page.settle()
        page.keyboard.press("b")
        page.waitFor(() => !!document.querySelector(".m-book-bar [aria-pressed=true]"))
        const left = line(page)
        close(page)
        say("The Water, " + percentOf(left) + "%")
        page.text().includes("Go on reading")
        page.locator("[data-book-open]").click()
        isOpen(page)
        page.waitFor(left => (document.querySelector(".m-book-foot-line")?.innerText || "").replace(/\s+/g, " ").trim() === left, {arg: left})
        close(page)
        page.getByRole("button", {name: "Read (PDF)"}).click()
        page.waitFor(() => /Page 1|1 of 1|100%/.test(document.querySelector(".m-book-foot-line")?.innerText || ""), {timeout: 30})
        page.settle()
        page.keyboard.press("c")
        page.waitFor(() => Array.from(document.querySelectorAll(".m-book-panel [role=tab]"), tab => tab.innerText.trim()).join() === "Contents,Bookmarks,Notes,Search")
    }
})

feature("a note that was not taken stays with its text, over a reload too, and is there once when it is sent again", {
    expect() {
        const field = () => page.evaluate(() => document.querySelector(".m-book-pop-note textarea")?.value ?? null)
        // the server has the first one, and its answer is lost; what follows does not come to it
        const cut = () => page.evaluate(() => {
            const own = window.fetch
            let sent = 0
            window.fetch = (url, more) => !String(url).endsWith("/Books/mark") ? own(url, more)
                : sent++ ? Promise.reject(new TypeError("no connection")) : own(url, more).then(() => Promise.reject(new TypeError("no connection")))
            return true
        })
        const isOnce = () => page.waitFor(() => Array.from(document.querySelectorAll(".m-book-note"), el => el.innerText).join() === "By the old boat" && !document.querySelector("[data-book-unsent]"))
        close(page)
        open(page, "The Long Lane")
        cut()
        // the frame of the chapter that is shown, in the reader's own
        page.evaluate(() => { const frames = Array.from(document.querySelector(".m-book iframe").contentDocument.querySelectorAll("iframe")), one = frames.find(el => getComputedStyle(el).visibility === "visible" && el.getBoundingClientRect().width) || frames[0]; one.focus(); return true })
        page.settle()
        page.keyboard.press("Control+A")
        page.waitFor(() => { const one = document.querySelector("[data-book-note]"); if (one) one.click(); return !!one })
        page.waitFor(() => document.activeElement.matches(".m-book-pop-note textarea"))
        page.keyboard.type("By the old boat")
        page.evaluate(() => { document.querySelector(".m-book-pop-note [type=submit]").click(); return true })
        page.waitFor(() => document.querySelector("[data-book-note-problem]")?.innerText.includes("not saved"))
        field() == "By the old boat"
        // away from the page, and there again
        close(page)
        page.goto(page.url())
        page.waitFor(() => !!document.querySelector("[data-book-open]"))
        page.locator("[data-book-open]").click()
        isOpen(page)
        page.keyboard.press("c")
        page.waitFor(() => { const one = document.querySelector("[data-book-tab=notes]"); if (one) one.click(); return !!one })
        isOnce()
        page.goto(page.url())
        isOpen(page)
        page.keyboard.press("c")
        page.waitFor(() => { const one = document.querySelector("[data-book-tab=notes]"); if (one) one.click(); return !!one })
        isOnce()
        page.evaluate(() => Object.keys(localStorage).filter(key => key.includes("home.book.note.")).length) == 0
    }
})

feature("a guest reads the book that was shared with them, with a place of their own, and finds no other", {
    expect() {
        const guest = browser.newPage({user: "HHW_DAN", password: PASSWORD, device: {width: 390, height: 844, mobile: true, touch: true}, reducedMotion: "reduce", timeout: 30})
        guest.allowProblems(/userPhoto/)
        guest.goto(`/qapps/Today/MediaOpen?${HOME}`)
        guest.waitFor(() => document.body.innerText.includes("The Long Lane"))
        guest.text().includes("A Stranger") == false
        open(guest, "The Long Lane", "Today/MediaOpen")
        percentOf(line(guest)) == 0
        percentOf(press(guest)) > 0
        close(guest)
        guest.waitFor(() => document.body.innerText.includes("You are at The Gate"))
        guest.text().includes("Save the file") == false
    }
})
