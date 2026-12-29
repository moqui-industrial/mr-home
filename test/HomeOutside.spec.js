// What a page is told of links to other sites (mr-moqui docs/ai/Guarded-Accounts.md, "Links to other sites"), in the qvt client's settings and in the
// head of a page of the html render mode: of a child that the page asks, or gives the address alone where that is turned off, and of a grown-up
// nothing. What the page then does is webroot's test/client/OutsideSites.spec.js.
// Run: ./moq test mr-home --spec HomeOutside
const {id, system, organization, person, joins, doing} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HOS", call, login, signedInAgo})

spec({
    setupSpec() {
        system(() => {
            organization("JONES", true)
            for (const name of ["CAROL", "SAM"]) person(name, true)
            joins("CAROL", "JONES", "Member", "ORGANIZER")
            joins("SAM", "JONES", "Child", "CHILD")
        })
    }
})

// the settings of the page's client, and the mark in the head of a page
function told(name) {
    return doing(name, () => {
        const render = (path, mode) => {
            const {output, errorMessages} = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml").renderMode(mode).render(path, {}, null)
            if (errorMessages.length) throw new Error(path + ": " + errorMessages.join(" | "))
            return String(output)
        }
        const mark = /<meta name="moqui-outside"[^>]*>/.exec(render("apps/Household", "html"))
        return {asked: JSON.parse(render("qapps/clientConfig", "html")).guardedAccount, opens: mark && /data-opens="(\w+)"/.exec(mark[0])[1], words: mark && /content="([^"]*)"/.exec(mark[0])[1]}
    })
}

feature("a child's page asks before another site or gives the address alone, and a grown-up's has no mark", {
    when() {
        const child = told("SAM")
        system(() => call("org.moqui.agent.AccountPolicyServices.store#AccountPolicy", {userId: id("SAM"), allowOutsideSites: false}))
        return {child, refused: told("SAM"), carol: told("CAROL")}
    },
    then({child, refused, carol}) {
        child.asked == {allowOutsideSites: true}
        child.opens == "true" && child.words.includes("another site with its own rules")
        refused.asked == {allowOutsideSites: false}
        refused.opens == "false" && refused.words.includes("Whoever looks after it can allow that")
        carol.asked == null && carol.opens == null
    }
})
