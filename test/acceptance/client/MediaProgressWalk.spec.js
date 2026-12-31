// Whose place in a book is whose, and which one counts (mr-home plan/design-media.md §4, §11): Carol and the child Sam read one shared book with separate places. Carol reads it at two devices: a page turned at the
// first, where she was long ago, does not take the place of the second, which is offered; and that she goes back on purpose is kept. Bob, who read an earlier edition, is told that the book changed, and shown where to go on.
// Run: ./moq accept mr-home --spec MediaProgressWalk
const {PASSWORD} = (0, eval)(files.read("test/acceptance/client/HomeShellLib.js"))
const {line, percentOf, isOpen, open, press, given, close} = (0, eval)(files.read("test/acceptance/client/BookWalkLib.js"))
const BOOK = "The Long Lane"
const at = {}
// each page is a browser of its own, so a device
function device(user) {
    const page = browser.newPage({user, password: PASSWORD, viewport: {width: 1000, height: 700}, reducedMotion: "reduce", timeout: 30})
    page.allowProblems(/userPhoto/)
    return page
}

spec({
    stepwise: true,
    setupSpec() {
        needsFixtures("the books of the Jones household")
        at.first = device("HHW_CAROL")
        at.second = device("HHW_CAROL")
        at.sam = device("HHW_SAM")
    }
})

feature("two people read one shared book, each with a place that the other is not told of", {
    expect() {
        open(at.first, BOOK)
        // from its start, wherever a walk before this one left her
        given(at.first, "Home", true)
        at.first.waitFor(() => /\b0%/.test(document.querySelector(".m-book-foot-line").innerText))
        press(at.first)
        at.carol = percentOf(press(at.first))
        at.carol > 0
        close(at.first)
        open(at.sam, BOOK)
        percentOf(line(at.sam)) == 0
        press(at.sam)
        close(at.sam)
        at.sam.text().includes("You are at The Gate, " + at.carol + "%") == false
    }
})

feature("the second device goes on where the first was left; a page turned at the first later is not the place, and the other one is offered", {
    expect() {
        at.first.locator("[data-book-open]").click()
        isOpen(at.first)
        open(at.second, BOOK)
        percentOf(line(at.second)) == at.carol
        press(at.second)
        press(at.second)
        const further = percentOf(press(at.second))
        close(at.second)
        press(at.first)
        // it is sent some seconds after the page was turned
        at.first.waitFor(() => !!document.querySelector("[data-media-conflict]"), {timeout: 15})
        percentOf(line(at.first)) < further
        at.second.goto(at.second.url())
        at.second.waitFor(further => document.body.innerText.includes(`${further}%`), {arg: further})
        at.first.locator("[data-media-go-there]").click()
        at.first.waitFor(further => document.querySelector(".m-book-foot-line").innerText.includes(`${further}%`), {arg: further})
        at.first.locator("[data-media-conflict]").count() == 0
    }
})

feature("who goes back on purpose finds the book there", {
    expect() {
        given(at.first, "Home", true)
        at.first.waitFor(() => /\b0%/.test(document.querySelector(".m-book-foot-line").innerText))
        close(at.first)
        open(at.second, BOOK)
        percentOf(line(at.second)) == 0
    }
})

feature("who read an earlier edition is told so, with the contents to go on from", {
    expect() {
        const bob = device("HHW_BOB")
        open(bob, BOOK)
        bob.waitFor(() => document.body.innerText.includes("This book changed since you last read it. You were about 40% through."))
        bob.waitFor(() => Array.from(document.querySelectorAll(".m-book-panel .m-book-line"), el => el.innerText).includes("The Water"))
        percentOf(line(bob)) >= 30 && percentOf(line(bob)) <= 45
    }
})
