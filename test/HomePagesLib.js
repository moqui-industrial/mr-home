// The pages of HOME and of the apps beside it as one of the people of HomeSpecLib asks for them, for the walks of test/acceptance. CC0.
const KEYS = ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"]
// What a page says, without its markup
const words = html =>
    html
        .replace(/<!--[\s\S]*?-->/g, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ")
        .trim()
const near = (longitude, latitude) => ({longitude: String(longitude), latitude: String(latitude)})
function pages({id, login, PASSWORD, home}) {
    // A request of the person's to a path under /apps, or from the root of the site where it starts with a slash: a page in a render mode, or with post the values that its form sends. In the household
    // `home` where the path is of an app of HOME, unless householdPartyId says another. The text of it, or "error: " and what was said
    function page(name, path, {values = {}, post = false, mode = "html"} = {}) {
        login(id(name), PASSWORD)
        try {
            const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml")
            if (!post) test.renderMode(mode)
            if (mode === "qvt") test.withStaticData()
            const inHome = /^(Today|Household|HomeCommons|HomeComms|HomeLab|Media|Chores|HomeAndAuto)\b/.test(path) ? {householdPartyId: home} : {}
            const last = post ? {} : {lastStandalone: mode === "html" ? "-2" : "true"}
            const {output, errorMessages} = test.render(
                path.startsWith("/") ? path.slice(1) : "apps/" + path,
                {...inHome, ...last, ...values},
                post ? "post" : "get"
            )
            return errorMessages.length ? "error: " + errorMessages.join(" | ") : String(output || "")
        } catch (error) {
            return "error: " + error.message
        } finally {
            ec.message.clearAll()
            for (const key of KEYS) ec.user.context.remove(key)
            login("john.doe")
        }
    }
    const post = (name, path, values) => page(name, path, {values, post: true})
    // the answer of a transition that a page asks, {error} for one that is refused
    function json(name, path, values, isPost = false) {
        const text = page(name, path, {values, post: isPost, mode: "html"})
        return text.startsWith("error") ? {error: text} : JSON.parse(text)
    }
    // What View map of a page opens under an app's root, for a record {adapterKey, recordKey, addressPurpose}: what it says, the point on the map as
    // "longitude latitude", whether the person may choose the place, the version to choose it with, where Open in Maps goes, and the pages
    // of the record's own links
    function dialog(name, app, record) {
        const text = page(name, app + "/LocalMap", {values: record, mode: "tui"})
        if (text.startsWith("error")) return {error: text}
        const nodes = []
        const visit = value => {
            if (!value || typeof value !== "object") return
            if (value.t) nodes.push(value)
            Object.values(value).forEach(visit)
        }
        visit(JSON.parse(text))
        const map = nodes.find(node => node.name === "map")
        return {
            says: nodes
                .filter(node => node.t === "text")
                .map(node => node.text)
                .join(" "),
            point: Array.from(map?.props.points || [], ({lon, lat}) => lon + " " + lat).join(),
            chooses: nodes.some(node => node.t === "form" && node.name === "ChooseLocation"),
            version: nodes.find(node => node.name === "recordVersion")?.w.value,
            opens: nodes.find(node => node.t === "link" && node.text === "Open in Maps")?.url,
            links: nodes
                .filter(node => node.t === "link" && node.text !== "Open in Maps")
                .map(node => node.url)
                .join()
        }
    }
    const choose = (name, app, record, recordVersion, longitude, latitude) =>
        post(name, app + "/LocalMap/storeLocation", {...record, recordVersion, ...near(longitude, latitude)})
    return {page, post, json, dialog, choose, reads: (name, path, values) => words(page(name, path, {values}))}
}
;({pages, words, near})
