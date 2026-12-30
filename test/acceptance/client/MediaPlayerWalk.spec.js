// The player over the pages of HOME (mr-home plan/design-media.md §6, §11): Bob's music goes on through five of them, pauses for a call and does not begin again by itself; an audiobook sets it aside, goes from
// its first part into the second, and stops by the sleep timer, at the end of a chapter and by the clock; what is left is said on its page, and the music is there again as the book is closed. A sign-out stops the sound and takes
// the queue away. Dan, a guest, listens to the book that was shared, with their own place. The sound is that of ../MediaPlayers.spec.js. With the screen of a phone off: mr-moqui plans/Testing-Needed.md.
// Run: ./moq accept mr-home --spec MediaPlayerWalk
const {PASSWORD} = (0, eval)(files.read("test/acceptance/client/HomeShellLib.js"))
const HOME = "householdPartyId=HHW_JONES"
let page
function sitDown(user, viewport = {width: 1100, height: 760}) {
    const own = browser.newPage({user, password: PASSWORD, viewport, reducedMotion: "reduce", timeout: 30})
    own.allowProblems(/userPhoto/)
    // the first one with whom it is shared waits for a copy without what the file says of its place: "Busy, ask again", which the player does
    own.allowProblems(/503 Service Unavailable .*\/apps\/mediaFile/)
    return own
}
const state = (name, of = page) => of.evaluate(name => moqui.media.state[name], name)
const sounds = (of = page) => of.waitFor(() => { const {isPlaying, status, position} = moqui.media.state; return isPlaying && !status && position > 0.3 })
const presses = (label, of = page) =>
    of.waitFor(label => { const all = Array.from(document.querySelectorAll("button, a")).filter(el => el.getClientRects().length && (el.getAttribute("aria-label") === label || el.innerText.trim().split("\n").pop() === label)); if (!all.length || all[0].disabled) return false; all[0].click(); return true }, {arg: label})
const shows = (text, of = page) => of.waitFor(text => document.body.innerText.includes(text), {arg: text})
// as a link of the page does, so the shell stays
const goes = (path, of = page) => {
    of.evaluate(path => { moqui.webrootVue.setUrl("/qapps/" + path); return true }, path)
    of.waitFor(path => location.pathname.startsWith("/qapps/" + path.split("?")[0]), {arg: path})
    of.settle()
}

spec({
    stepwise: true,
    setupSpec() {
        needsFixtures("the sound of the Jones household")
        page = sitDown("HHW_BOB")
    }
})

feature("music goes on through five pages, pauses for a call, and waits for the person after it", {
    expect() {
        page.goto(`/qapps/Media/Music/List?${HOME}`)
        page.locator('[data-media-id][aria-label^="Lake"]').click()
        shows("Rain")
        presses("Play")
        sounds()
        page.evaluate(() => { window.walkSound = document.querySelector("#m-media-elements audio"); return true })
        const heard = []
        for (const path of ["Media/Photos/List", "Media/Books/List", "Today", "Household", "Media/Home"]) {
            goes(path)
            heard.push(page.evaluate(() => moqui.media.state.isPlaying && !!window.walkSound && !!document.querySelector("[data-media-bar]")))
        }
        heard == [true, true, true, true, true]
        const before = state("position")
        page.waitFor(before => moqui.media.state.position > before, {arg: before})
        page.evaluate(() => { window.walkCall = moqui.sound.claim({kind: "call", pause: () => null}); return true })
        page.waitFor(() => !moqui.media.state.isPlaying)
        page.evaluate(() => { window.walkCall.release(); return true })
        page.waitFor(() => Array.from(document.querySelectorAll("[data-media-bar] button")).some(el => el.getAttribute("aria-label") === "Go on"))
        state("isPlaying") == false
    }
})

feature("an audiobook sets the music aside, goes into its next part, and stops by the sleep timer at the end of a chapter", {
    expect() {
        page.goto(`/qapps/Media/Books/List?${HOME}`)
        page.locator('[data-media-id][aria-label^="The Bay"]').click()
        page.waitFor(() => !!document.querySelector("[data-book-listen]:not([disabled])"))
        page.waitFor(() => document.querySelectorAll("[data-chapter]").length === 3)
        page.locator("[data-book-listen]").click()
        sounds()
        const music = state("aside")
        // some seconds before the seam
        page.evaluate(() => { moqui.media.seek(36); return true })
        page.waitFor(() => moqui.media.state.wholePosition > 40.5 && moqui.media.state.isPlaying, {timeout: 20})
        const second = page.evaluate(() => moqui.media.state.current.group.index)
        page.evaluate(() => { moqui.media.setSleep({at: "chapter"}); moqui.media.seek(64); return true })
        page.waitFor(() => !moqui.media.state.isPlaying, {timeout: 40})
        const whole = () => page.evaluate(() => Math.round(moqui.media.state.wholePosition))
        const chapterEnd = whole()
        // by the clock it goes 30 seconds back, here over the edge of a part
        page.evaluate(() => { moqui.media.resume(); moqui.media.setSleep({minutes: 0.05}); return true })
        page.waitFor(() => moqui.media.state.wholePosition > 81 && moqui.media.state.isPlaying)
        page.waitFor(() => !moqui.media.state.isPlaying, {timeout: 20})
        const slept = whole()
        music == "music"
        second == 1
        chapterEnd == 80
        slept >= 50 && slept <= 56
        goes("Media/NowPlaying")
        shows("Your music is still here.")
        shows("Your bookmarks in the audiobook")
        // the player's own bookmark is in the list beside it at once
        page.evaluate(() => moqui.media.bookmark())
        page.waitFor(() => document.querySelectorAll("[data-heard-mark]").length === 1, {timeout: 6})
    }
})

feature("the page of the book says what is left; as it is closed the music is there again, and a sign-out stops all of it", {
    expect() {
        goes("Media/Books/List")
        page.locator('[data-media-id][aria-label^="The Bay"]').click()
        shows("Go on listening")
        page.waitFor(() => /You are at 0:\d\d, chapter 2/.test(document.querySelector("[data-place]")?.innerText || ""))
        page.evaluate(() => { moqui.media.clear(); return true })
        page.waitFor(() => moqui.media.state.current && moqui.media.state.current.kind === "music")
        state("isPlaying") == false
        page.evaluate(() => { moqui.media.resume(); return true })
        sounds()
        // as the account menu's Logout
        page.evaluate(() => { moqui.webrootVue.signOutNow(); return true })
        page.waitFor(() => /\/Login/.test(location.pathname))
        page.evaluate(() => document.querySelectorAll("audio").length) == 0
        page.evaluate(() => Object.keys(localStorage).filter(key => key.includes("moqui.media")).length) == 0
    }
})

feature("a guest listens to the book that was shared, with their own place", {
    expect() {
        const dan = sitDown("HHW_DAN", {width: 390, height: 800})
        dan.goto(`/qapps/Today/MediaOpen?${HOME}`)
        dan.locator('[data-media-id][aria-label^="The Bay"]').click()
        presses("Open it", dan)
        dan.waitFor(() => !!document.querySelector("[data-book-listen]:not([disabled])"))
        dan.text().includes("You are at") == false
        dan.locator("[data-book-listen]").click()
        sounds(dan)
        dan.evaluate(() => moqui.media.state.wholePosition < 20)
    }
})
