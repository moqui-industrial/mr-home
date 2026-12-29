// For the walks that look at the addresses of HOME's pages (HomeOnlyWalk, DualSuiteWalk, TwoTabsWalk): a page that keeps each
// address of IronStone BOSS, or of another app that is not a home's, that it has, asks for or is answered, and the parts of the
// header. A spec takes it by (0, eval)(files.read("test/acceptance/client/HomeShellLib.js")). CC0.
;(() => {
    const PASSWORD = "Lantern-quartz-41!"
    // the roots of BOSS's apps (mr-boss MoquiConf.xml)
    const WORK =
        "Commons,Comms,Sales,Marketing,CustomerService,Commerce,Products,Purchasing,Warehouse,Manufacturing,Maintenance,Accounting,People,Projects,Insights,Admin".split(
            ","
        )
    // and those of the framework and of others that are no part of a home
    const OTHERS = "BasicComms,my,marble,SimpleScreens,dashboards,system,tools".split(",")
    const APPS = [...WORK, ...OTHERS]
    // in every document before its scripts: what the page asks, and what the server answers in JSON as
    // data for it, is looked at as it comes. Kept for the tab, over all its pages
    const LISTEN = `(() => {
        const address = /(?:\\/[qtv]?apps\\/(?:${APPS.join("|")})|"(?:${WORK.join("|")})(?=\\/)|\\/[iru]\\/[\\w-]{16,})(?![\\w-])[^"'\\s<>\\\\]*/g
        window.workAddresses = text => Array.from(String(text || "").matchAll(address), found => found[0])
        const keep = (url, text) => {
            for (const found of window.workAddresses(text)) {
                const kept = JSON.parse(sessionStorage.getItem("workAddresses") || "[]")
                kept.push(found + " in " + url)
                sessionStorage.setItem("workAddresses", JSON.stringify(kept))
            }
        }
        const fetched = window.fetch
        window.fetch = async (...args) => {
            keep("a request", args[0]?.url || args[0])
            const response = await fetched(...args)
            if (/json/.test(response.headers.get("content-type") || ""))
                response.clone().text().then(text => keep(response.url, text), () => {})
            return response
        }
        const open = XMLHttpRequest.prototype.open
        XMLHttpRequest.prototype.open = function (method, url, ...rest) {
            keep("a request", url)
            return open.call(this, method, url, ...rest)
        }
        const send = XMLHttpRequest.prototype.send
        XMLHttpRequest.prototype.send = function (...args) {
            this.addEventListener("load", () => {
                if (/json/.test(this.getResponseHeader("content-type") || ""))
                    keep(this.responseURL, typeof this.response === "string" ? this.response : JSON.stringify(this.response))
            })
            return send.apply(this, args)
        }
        const Socket = window.WebSocket
        window.WebSocket = class extends Socket {
            constructor(...args) {
                super(...args)
                this.addEventListener("message", event => typeof event.data === "string" && keep("a push", event.data))
            }
        }
    })()`
    // a page of the person's, in a browser of their own
    function open(user, options = {}) {
        const page = browser.newPage({user, password: PASSWORD, timeout: 30, reducedMotion: "reduce", ...options})
        page.addInitScript(LISTEN)
        return page
    }
    // the addresses of BOSS on the page as it is now, and those that any request of the tab was answered since the last look
    const ofWork = page =>
        page.evaluate(() => {
            const kept = JSON.parse(sessionStorage.getItem("workAddresses") || "[]")
            sessionStorage.removeItem("workAddresses")
            const shown = window
                .workAddresses(document.documentElement.outerHTML)
                .map(found => found + " on " + location.pathname)
            return Array.from(new Set([...shown, ...kept]))
        })
    const shows = (page, text) => page.waitFor(text => document.body.innerText.includes(text), {arg: text})
    const where = page => page.evaluate(() => location.pathname + location.search)
    // the texts of what matches, one line each
    const texts = (page, css) =>
        page.evaluate(
            css =>
                Array.from(document.querySelectorAll(css), each => {
                    const copy = each.cloneNode(true)
                    copy.querySelectorAll(".q-icon").forEach(icon => icon.remove())
                    return copy.textContent.replace(/\s+/g, " ").trim()
                }).filter(Boolean),
            css
        )
    // the kinds of the + menu, which is closed again
    function kinds(page) {
        page.click("#m-quick-create-menu")
        page.waitFor(() => !!document.querySelector(".q-menu .q-item"))
        const names = texts(page, ".q-menu .q-item")
        page.keyboard.press("Escape")
        page.waitFor(() => !document.querySelector(".q-menu"))
        return names
    }
    // the form of one kind of the + menu, open
    function create(page, kind, field) {
        page.click("#m-quick-create-menu")
        page.locator(".q-menu").getByText(kind, {exact: true}).first().click()
        page.locator(`.q-dialog [name=${field}]`).waitFor()
    }
    // the palette open with what it finds for a term, the texts of its lines, or "Nothing found"; Enter opens the first
    function finds(page, term) {
        page.keyboard.press("Control+k")
        page.locator("#m-palette-input").waitFor()
        page.fill("#m-palette-input", term)
        // it looks a moment after the last key, and its spinner goes with the answer
        sleep(100)
        page.waitFor(() => !document.querySelector("#m-palette .q-spinner") && !!document.querySelector("#m-palette .q-item"))
        return texts(page, "#m-palette .q-item")
    }
    // what the person's pages ask and send under /apps, of a household where home names it: {get(path, parameters), post(path, form)}, the JSON of the answer
    function pages(user, home) {
        const from = session({user, password: PASSWORD})
        const base = home ? {householdPartyId: home} : {}
        const read = (path, answer) => {
            if (answer.status >= 400) throw new Error(path + " answered " + answer.status + ": " + answer.text.slice(0, 400))
            return /json/.test(answer.contentType || "") ? answer.json() : answer.text
        }
        return {
            from,
            get: (path, params) => read(path, from.get("/apps/" + path, {params: {...base, ...params}})),
            post: (path, form) => read(path, from.post("/apps/" + path, {form: {...base, ...form}, accept: "json"})),
            upload: (path, fields) => {
                const parts = Object.fromEntries(Object.entries({...base, ...fields}))
                return read(path, from.post("/apps/" + path, {multipart: parts, accept: "json"}))
            }
        }
    }
    return {PASSWORD, WORK, OTHERS, open, ofWork, shows, where, texts, kinds, create, finds, pages}
})()
