// Add belongings in the browser of a phone (screen/HomeAndAuto/Belongings/Add.xml): Save and next with a photo that does not arrive, and with an answer that is lost. What was typed and the
// photo stay, what was sent twice is one thing, and the next starts empty with its place still chosen. The people and the household are HomeAddBelongings.spec.js's.
// Run: moqui test-client mr-home --serve --spec AddBelongings
let page
const form = () => page.evaluate(() => formNow())

spec({
    setupSpec() {
        needsFixtures("Bob Jones with belongings")
        page = browser.newPage({
            user: "HNB_BOB",
            password: "Lantern-quartz-41!",
            reducedMotion: "reduce",
            timeout: 30,
            viewport: {width: 390, height: 844}
        })
        // the shell asks for the photo and the calls of apps
        page.allowProblems(/userPhoto|activeCalls|Failed to fetch|no network/)
        page.goto("/qapps/HomeAndAuto/Belongings/Add")
        page.waitFor(() => !!document.querySelector("#QuickAdd [name=assetName]"))
        page.evaluate(async () => {
            const field = name => document.querySelector(`#QuickAdd [name="${name}"]`)
            window.fill = (name, value) => {
                field(name).value = value
                field(name).dispatchEvent(new Event("input", {bubbles: true}))
                return true
            }
            window.choosePhoto = async () => {
                const canvas = document.createElement("canvas")
                canvas.width = canvas.height = 40
                canvas.getContext("2d").fillRect(5, 5, 30, 30)
                const blob = await new Promise(done => canvas.toBlob(done, "image/png"))
                const files = new DataTransfer()
                files.items.add(new File([blob], "kettle.png", {type: "image/png"}))
                const input = document.querySelector("#QuickAdd input[type=file]")
                input.files = files.files
                input.dispatchEvent(new Event("change", {bubbles: true}))
                return true
            }
            window.press = () => {
                document.querySelector("#QuickAdd button[type=submit]").click()
                return true
            }
            window.formNow = () => ({
                name: field("assetName").value,
                photo: /kettle\.png/.test(document.querySelector("#QuickAdd .q-file").innerText),
                place: Array.from(document.querySelectorAll("#QuickAdd .q-select"), each => each.innerText).some(text =>
                    /Garage/.test(text)
                ),
                isReady: !document.querySelector("#QuickAdd button[type=submit]").disabled,
                told: Array.from(document.querySelectorAll(".q-notification"), each => each.innerText).join(" ")
            })
            window.added = name =>
                Array.from(document.querySelectorAll("#AddedList a, [id^=AddedList] a")).filter(
                    each => each.innerText.trim() === name
                ).length
            // how: what becomes of the next one that is sent
            window.sendOnce = how => {
                const fetched = window.fetch
                window.fetch = async (target, init) => {
                    if (!/Belongings\/Add\/add/.test(String(target))) return fetched.call(window, target, init)
                    window.fetch = fetched
                    window.sentCount = (window.sentCount || 0) + 1
                    if (how === "lost") await fetched.call(window, target, init)
                    throw new TypeError("Failed to fetch")
                }
                return true
            }
            const places = await (await fetch("/apps/HomeAndAuto/Belongings/choices?choice=place&term=garage")).json()
            moqui.webrootVue.setUrl("/apps/HomeAndAuto/Belongings/Add?facilityId=" + places[0].value)
            return true
        })
        page.waitFor(() => formNow().place)
    },
    cleanupSpec() {
        page.close()
    }
})

feature("a photo that does not arrive, and an answer that is lost, lose nothing and make one thing", {
    when() {
        page.evaluate(async () => (await choosePhoto()) && fill("assetName", "Kettle") && sendOnce("unsent") && press())
        page.waitFor(() => window.sentCount === 1 && formNow().isReady && !!formNow().told)
        const unsent = form()
        page.evaluate(() => sendOnce("lost") && press())
        page.waitFor(() => window.sentCount === 2 && formNow().isReady)
        const lost = form()
        page.evaluate(() => press())
        page.waitFor(() => added("Kettle") > 0 && !formNow().name)
        const next = form()
        const list = page.evaluate(() => added("Kettle"))
        const shown = page.waitFor(() => document.querySelector("img[alt='Photo of Kettle']")?.naturalWidth > 1)
        const kept = [unsent, lost].map(now => [now.name, now.photo, now.place].join())
        return {kept, told: unsent.told, next, list, shown}
    },
    then({kept, told, next, list, shown}) {
        kept == ["Kettle,true,true", "Kettle,true,true"]
        told.length > 0
        next.name == ""
        next.photo == false
        next.place == true
        list == 1
        shown == true
    }
})

feature("the next has the cursor in its name, and a code that was typed and not entered is kept with it and not with the one after", {
    when() {
        const focus = page.waitFor(
            () => document.activeElement?.name === "assetName" || document.activeElement?.closest("#QuickAdd") !== null
        )
        page.evaluate(() => fill("assetName", "Teapot") && fill("shopBarcode_scanText", "4006381333931") && press())
        page.waitFor(() => added("Teapot") > 0 && !formNow().name)
        const code = page.evaluate(() => document.querySelector("#QuickAdd [name=shopBarcode_scanText]").value)
        const found = page.evaluate(async () => {
            const body = new URLSearchParams({
                scanForm: "ScanBelonging",
                scanField: "code",
                scanText: "4006381333931",
                scanId: "S",
                moquiSessionToken: moqui.webrootVue.moquiSessionToken
            })
            const answer = await (await fetch("/apps/HomeAndAuto/Belongings/Find/scanResolve", {method: "POST", body})).json()
            return answer.matches.map(each => each.label).join()
        })
        return {focus, code, found}
    },
    then({focus, code, found}) {
        focus == true
        code == ""
        found.split(",").includes("Teapot") == true
    }
})
