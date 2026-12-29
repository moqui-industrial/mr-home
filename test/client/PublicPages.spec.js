// The pages that somebody from outside opens by a link (HC-PAGES; plan/design-core-apps.md §4.7): a file (/s), a calendar (/cal), a call (/call), a room
// (/join) and an invitation (/h). They name neither suite nor the product, and the household by its name only in the invitation, which says where one is
// invited to. Read is what the server hands a visitor: the shell, the page as written (its comments aside) with every text it can show, and its data.
// The links are those test/HomeShared.spec.js leaves.
// Run: ./moq test-client mr-home --serve --spec PublicPages
const PAGES = [
    {path: "/s/hsh-client-file-link", mode: "qvue", says: "Reunion", post: "open", data: "files"},
    {path: "/cal/hsh-client-calendar-link", mode: "qvue", says: "Household", post: "events"},
    {path: "/call/hsh-client-call-link", mode: "qvue", says: "Sunday call"},
    {path: "/join/hsh-client-room-link", mode: "qvue", says: "Household"},
    {path: "/h/hsh-client-invitation", mode: "qvt", says: "invites Dora Jones"}
]
// of the shell its title and the page's settings: its scripts and icons are the site's
const shown = shell =>
    (/<title>.*?<\/title>/s.exec(shell)?.[0] || "") +
    (/<script[^>]*type="application\/json"[^>]*>.*?<\/script>/s.exec(shell)?.[0] || "")
const written = text =>
    text
        .replace(/<!--.*?-->/gs, "")
        .replace(/\/\*.*?\*\//gs, "")
        .replace(/(^|\s)\/\/ .*$/gm, "")

feature("the pages of links name no product, and the household only in an invitation", {
    when() {
        return {
            pages: PAGES.map(({path, mode, says, post, data}) => {
                const visitor = session()
                const shell = visitor.get(path)
                const template = visitor.get(path + "." + mode)
                const answers = [
                    shell,
                    template,
                    ...(post ? [visitor.post(path + "/" + post, {form: {}})] : []),
                    ...(data ? [visitor.get(path + "/" + data)] : [])
                ]
                const text = [shown(shell.text), written(template.text), ...answers.slice(2).map(answer => answer.text)].join(
                    "\n"
                )
                const isRead = answers.every(({status}) => status === 200) && text.includes(says)
                return {
                    path,
                    failed: isRead ? "" : path + " " + answers.map(({status}) => status),
                    products: (text.match(/IronStone|\bBOSS\b|\bHOME\b|MR[ -](Moqui|Mantle|Marble)/g) || []).join(),
                    household: text.includes("JONES HSH")
                }
            })
        }
    },
    then({pages}) {
        pages.map(page => page.failed).join("") == ""
        pages.map(page => page.products).join("") == ""
        pages
            .filter(page => page.household)
            .map(page => page.path)
            .join() == "/h/hsh-client-invitation"
    }
})
