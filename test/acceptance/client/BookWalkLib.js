// What the walks over the reader of Media do (MediaReaderWalk, MediaProgressWalk), with the books of ../MediaReaders.spec.js. A spec takes it by (0, eval)(files.read("test/acceptance/client/BookWalkLib.js")). CC0.
;(() => {
    const HOME = "householdPartyId=HHW_JONES"
    const line = page => page.evaluate(() => (document.querySelector(".m-book-foot-line")?.innerText || "").replace(/\s+/g, " ").trim())
    const percentOf = text => Number(/(\d+)%/.exec(text)?.[1] ?? NaN)
    // the reader is there, with a page of the book
    function isOpen(page) {
        page.waitFor(() => /\d+%/.test(document.querySelector(".m-book-foot-line")?.innerText || ""), {timeout: 30})
        page.settle()
    }
    // a book of the list by a click on its cover, and from its page into the reader; root is where the person has Books
    function open(page, title, root = "Media") {
        detail(page, title, root)
        page.locator("[data-book-open]").click()
        isOpen(page)
    }
    function detail(page, title, root = "Media") {
        page.goto(`/qapps/${root}/Books/List?${HOME}`)
        page.locator(`[data-media-id][aria-label^="${title}"]`).click()
        page.waitFor(title => document.querySelector(".home-books-words h1")?.innerText === title, {arg: title})
    }
    // Chrome holds a real key back from a page that is not the one in front, so of two devices at once it is given to the reader itself
    const given = (page, key, ctrlKey = false) =>
        page.evaluate(({key, ctrlKey}) => { document.querySelector(".m-book").dispatchEvent(new KeyboardEvent("keydown", {key, ctrlKey, bubbles: true, cancelable: true})); return true }, {key, ctrlKey})
    // to the next page, or with another key; answers where that is
    function press(page, key = "ArrowRight") {
        const was = line(page)
        given(page, key)
        page.waitFor(was => (document.querySelector(".m-book-foot-line")?.innerText || "").replace(/\s+/g, " ").trim() !== was, {arg: was})
        page.settle()
        return line(page)
    }
    // out of the reader by its own button: the place is sent as it is left
    function close(page) {
        page.evaluate(() => { document.querySelector(".m-book-bar button").click(); return true })
        page.waitFor(() => !!document.querySelector(".home-books-own"))
        page.settle()
    }
    return {HOME, line, percentOf, isOpen, open, detail, press, given, close}
})()
