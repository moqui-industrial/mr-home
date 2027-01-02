// What the people of a walk do, for the walks of test/acceptance: a person's visit to the pages of HOME, their phone, and the page of an
// invitation, over the people of HomeSpecLib. CC0.
const DAV = "org.moqui.resource.DavServices.serve#DavRequest"
const KEYS = ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"]
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
// of plain ASCII: a username and an app password
function base64(text) {
    let out = ""
    for (let at = 0; at < text.length; at += 3) {
        const codes = [0, 1, 2].map(next => text.charCodeAt(at + next) || 0)
        const bits = (codes[0] << 16) | (codes[1] << 8) | codes[2]
        out += [18, 12, 6, 0].map((shift, place) => (at + place > text.length ? "=" : B64[(bits >> shift) & 63])).join("")
    }
    return out
}
const MARKS = {"&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'", "&amp;": "&"}
const plain = xml => xml.replace(/&(lt|gt|quot|apos|amp);/g, mark => MARKS[mark])
const isJson = text => /^\s*[[{]/.test(text)
// the names that a list has, in order
const listed = (list, field) =>
    Array.from(list || [], row => row[field])
        .sort()
        .join()
// what a hidden field of a terminal's page has, to send back with its form
const hidden = (page, name) => new RegExp(`"name":"${name}"[^{}]*\\{[^{}]*"value":"([^"]*)"`).exec(page)?.[1] || null
// those of the texts that a page has
const has = (text, ...parts) => parts.filter(part => String(text).includes(part)).join()

function walk({id, login, logout, call, change, system, doing, PASSWORD, home}) {
    // steps(go) in one session of the person, just signed in with their password. A page is asked for in the household `home`, unless another
    // is named; with null none is. A path is under /apps, or from the root of the site where it starts with a slash
    //   go.page(path, values)  what the page says, as a terminal has it, or "error: " and the refusal
    //   go.json(path, values)  what a transition answers to a page that asks it, or {error}
    //   go.text(path, values)  what one answers in plain text
    //   go.file(path, values)  the page's lists as a CSV file
    //   go.headers(path, values, ...names)  these headers of what it answers
    //   go.inSuite(name)       the shell's own requests from now on are of a page of this suite, as the browser says it of them
    //   go.post(path, values)  the same of one that changes something; {} where it leads on to a page
    function visit(name, steps, householdPartyId = home) {
        login(id(name), PASSWORD)
        const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml")
        const ask = (path, values, method, mode = null) => {
            if (mode) test.renderMode(mode)
            const inHome = householdPartyId ? {householdPartyId} : {}
            const alone = mode ? {lastStandalone: "true"} : {}
            const rendered = test.render(
                path.startsWith("/") ? path.slice(1) : "apps/" + path,
                {...inHome, ...alone, ...values},
                method
            )
            const {output, errorMessages} = rendered
            ec.message.clearErrors()
            return {rendered, output: String(output || ""), error: Array.from(errorMessages || []).join(" | ")}
        }
        const answer = ({output, error}) => (error ? {error} : isJson(output) ? JSON.parse(output) : {})
        try {
            return steps({
                inSuite: name => void test.header("X-Moqui-Suite", name),
                page(path, values) {
                    const {output, error} = ask(path, values, "get", "tui")
                    return error ? "error: " + error : output
                },
                json: (path, values) => answer(ask(path, values, "get")),
                post: (path, values) => answer(ask(path, values, "post")),
                text(path, values) {
                    const {output, error} = ask(path, values, "post")
                    return error ? "error: " + error : output
                },
                file(path, values) {
                    const {output, error} = ask(path, {pageNoLimit: "true", ...values}, "get", "csv")
                    return error ? "error: " + error : output
                },
                headers(path, values, ...names) {
                    const {rendered} = ask(path, values, "get")
                    return names.map(name => rendered.header(name))
                }
            })
        } finally {
            ec.message.clearAll()
            for (const key of KEYS) ec.user.context.remove(key)
            login("john.doe")
        }
    }
    // The page of an invitation, for nobody signed in or for a person: what it says, or with a path what that does
    function invitation(token, name = null, path = "", values = {}) {
        if (name) login(id(name), PASSWORD)
        else logout()
        try {
            const {output, errorMessages} = ec.screen
                .makeTest()
                .rootScreen("component://mr-home/screen/JoinHousehold.xml")
                .renderMode("tui")
                .render(path, {token, tokenRoute: {name: "h", token, basePath: "/h/" + token}, ...values}, path ? "post" : null)
            const error = Array.from(errorMessages || []).join(" | ")
            return error ? "error: " + error : path ? "" : String(output || "")
        } finally {
            ec.message.clearErrors()
            login("john.doe")
        }
    }
    // The steps of Add a person, as an organizer goes through them for {firstName, lastName, householdBundleId}, and for a guest the things they are
    // invited to, by what their labels start with, and until when: {review, token}, what the last step says and the link's token
    function adds(name, {things, term, untilDay, ...who}, householdPartyId = home) {
        const step = "Household/People/AddPerson/"
        return visit(
            name,
            go => {
                const next = (path, values) => {
                    const {error} = go.post(step + path, values)
                    if (error) throw new Error(error)
                }
                next("Who/who", who)
                if (things) {
                    const found = Array.from(go.json(step + "Things/findThings", {term}))
                    const keyOf = label => {
                        const row = found.find(thing => thing.label.startsWith(label))
                        if (!row) throw new Error(label + " is not offered")
                        return row.value
                    }
                    next("Things/things", {thingKeys: things.map(keyOf), mayEdit: "Y", untilDay})
                }
                next("SignIn/signIn", {how: "link"})
                const review = go.page(step + "Review")
                next("Review/add")
                return {review, token: /\/h\/([\w-]{20,})/.exec(go.page("Household/Invitations"))?.[1]}
            },
            householdPartyId
        )
    }
    const newAccount = (token, name) =>
        invitation(token, null, "createAccount", {username: id(name), newPassword: PASSWORD, newPasswordVerify: PASSWORD})
    // A phone of the person's, with an app password that they make on the page where theirs are: what it asks of the server's DAV addresses,
    // each request with the password alone
    function phone(name, page, householdPartyId = home) {
        const password = visit(
            name,
            go => {
                const {error} = go.post(page + "/createAppPassword", {name: "My phone", scope: "dav"})
                if (error) throw new Error(error)
                return /\b(?:[A-Za-z0-9]{4}-){6}[A-Za-z0-9]{4}\b/.exec(go.page(page))?.[0]
            },
            householdPartyId
        )
        if (!password) throw new Error("The page showed no app password")
        const username = id(name)
        // the server lets nobody in but by that password: what is taken off here is the grant of the service that stands for its socket
        const ask = (method, path, body = null, headers = {}) =>
            system(() =>
                call(DAV, {
                    method,
                    path: path.split("/").map(encodeURIComponent).join("/"),
                    body,
                    headers: {Authorization: "Basic " + base64(username + ":" + password), ...headers}
                })
            )
        // what is at an address: the names there, without its own; or the status of a refusal
        function names(path) {
            const {status, body} = ask("PROPFIND", path, null, {Depth: "1"})
            if (status !== 207) return String(status)
            return Array.from(String(body).matchAll(/<D:response>\s*<D:href>([^<]*)<\/D:href>([\s\S]*?)<\/D:response>/g))
                .slice(1)
                .map(
                    ([, href, more]) =>
                        plain(/<D:displayname>([^<]*)</.exec(more)?.[1] || "") ||
                        decodeURIComponent(href.split("/").filter(Boolean).pop())
                )
                .sort()
                .join()
        }
        const under = kind => "/dav/" + kind + "/" + username + "/"
        return {
            password,
            ask,
            files: (path = "") => names(under("files") + path),
            calendars: () => names(under("calendars")),
            books: () => names(under("addressbooks")),
            // a file's text, or the status of a refusal
            read(path) {
                const {status, body} = ask("GET", under("files") + path)
                return status === 200 ? String(body) : String(status)
            },
            write: (path, text) => ask("PUT", under("files") + path, text).status,
            // what a calendar or the list of tasks holds, by its titles, a finished task as "title (done)"
            entries(collectionId) {
                const {status, body} = ask(
                    "REPORT",
                    under("calendars") + collectionId + "/",
                    '<?xml version="1.0"?><C:calendar-query xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav"><D:prop><D:getetag/>' +
                        '<C:calendar-data/></D:prop><C:filter><C:comp-filter name="VCALENDAR"/></C:filter></C:calendar-query>',
                    {Depth: "1"}
                )
                if (status !== 207) return String(status)
                return Array.from(String(body).matchAll(/BEGIN:(VEVENT|VTODO)([\s\S]*?)END:\1/g), ([, , entry]) => {
                    const title = /^SUMMARY[^:\r\n]*:([^\r\n]*)/m.exec(entry)?.[1] || ""
                    return plain(title.trim()) + (/^STATUS:COMPLETED/m.test(entry) ? " (done)" : "")
                })
                    .sort()
                    .join()
            }
        }
    }
    // The names that the pages say: {BOB: "Bob Jones"}
    function named(people) {
        for (const [name, userFullName] of Object.entries(people)) {
            const [firstName, lastName] = userFullName.split(" ")
            change("mantle.party.Person", {partyId: id(name), firstName, lastName})
            change("moqui.security.UserAccount", {userId: id(name), userFullName})
        }
    }
    // The files, calendar, contacts, room and pages of a household, which come with its first organizer
    function furnish(organizer, organizationPartyId = home) {
        const {isComplete, error} = doing(organizer, () => {
            ec.resource.script("component://mr-mantle/service/mantle/Access.js").enterHousehold(organizationPartyId)
            return ec.service
                .sync()
                .name("mantle.party.HouseholdServices.make#SharedThings")
                .parameters({organizationPartyId})
                .call()
        })
        if (!isComplete) throw new Error(error || "The household's things were not made")
    }
    return {visit, invitation, adds, newAccount, phone, named, furnish}
}
// a day from now as a form has it, and three that are around today wherever the reader's clock is
const dayText = days => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)
const theseDays = {startDate: dayText(-1), endDate: dayText(1), allDay: "Y"}
// the titles of a day of Today's page: "group: titles | group: titles"
const dayOf = ({groups, events, waiting, error}) =>
    error ||
    [{key: "waiting", items: waiting}, ...groups, {key: "events", items: events}]
        .filter(({items}) => items.length)
        .map(({key, items}) => key + ": " + listed(items, "title"))
        .join(" | ")
;({walk, listed, has, hidden, dayOf, dayText, theseDays})
