// Something is broken, told from the browser of a phone (screen/HomeAndAuto/Repairs/): the dialog with its photo, what it says first when it is urgent, an answer that is lost, and I'll do it and Done on the
// repair's page, each pressed twice. The people and the household are HomeAddBelongings.spec.js's; the rules are HomeRepairSteps and HomeRepairAccess.
// Run: moqui test-client mr-home --serve --spec Repairs
let page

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
        page.goto("/qapps/HomeAndAuto/Places")
        page.evaluate(async () => {
            const places = await (await fetch("/apps/HomeAndAuto/Belongings/choices?choice=place&term=garage")).json()
            moqui.webrootVue.setUrl("/apps/HomeAndAuto/Places/PlaceDetail/Repairs?facilityId=" + places[0].value)
            return true
        })
        page.waitFor(() => [...document.querySelectorAll(".q-page button")].some(each => /Report a problem/.test(each.innerText)))
        page.evaluate(() => {
            // the last of them that is seen, as a dialog lies over its page
            window.named = (words, within = "") =>
                [...document.querySelectorAll(`${within} button, ${within} a, ${within} .q-radio`)]
                    .filter(each => each.offsetParent && each.innerText.trim().endsWith(words))
                    .pop()
            window.press = (words, within) => {
                named(words, within).click()
                return true
            }
            window.says = () => document.querySelector(".q-page").innerText
            window.told = () => [...document.querySelectorAll(".q-notification")].map(each => each.innerText).join(" ")
            return true
        })
    },
    cleanupSpec() {
        page.close()
    }
})

feature("a problem is reported with its photo; an answer that is lost keeps what was typed, and sent again it is one report", {
    when() {
        page.evaluate(() => press("Report a problem"))
        page.waitFor(() => !!document.querySelector("#ReportProblem [name=summary]"))
        const isOfPlace = page.waitFor(() => /Garage/.test(document.querySelector("#ReportProblem").innerText))
        // once the dialog has opened what is typed goes to what is wrong, and not to the scan field
        sleep(350)
        const typesIn = page.evaluate(() => document.activeElement.name)
        const isHelp = () => page.evaluate(() => /What to do first/.test(document.querySelector("#ReportProblem").innerText))
        const calm = isHelp()
        page.evaluate(() => press("or it does damage", "#ReportProblem"))
        page.waitFor(() => /What to do first/.test(document.querySelector("#ReportProblem").innerText))
        const urgent = isHelp()
        page.evaluate(async () => {
            const canvas = document.createElement("canvas")
            canvas.width = canvas.height = 40
            canvas.getContext("2d").fillRect(5, 5, 30, 30)
            const blob = await new Promise(done => canvas.toBlob(done, "image/png"))
            const chosen = new DataTransfer()
            chosen.items.add(new File([blob], "leak.png", {type: "image/png"}))
            const input = document.querySelector("#ReportProblem input[type=file]")
            input.files = chosen.files
            input.dispatchEvent(new Event("change", {bubbles: true}))
            const summary = document.querySelector("#ReportProblem [name=summary]")
            summary.value = 'Water runs out "here" & there'
            summary.dispatchEvent(new Event("input", {bubbles: true}))
            // it arrives, and its answer does not
            const fetched = window.fetch
            window.fetch = async (target, init) => {
                if (!/ReportProblem\/report/.test(String(target))) return fetched.call(window, target, init)
                window.fetch = fetched
                await fetched.call(window, target, init)
                window.isLost = true
                throw new TypeError("Failed to fetch")
            }
            return press("Report it", "#ReportProblem")
        })
        page.waitFor(() => window.isLost && !document.querySelector("#ReportProblem button[type=submit]").disabled)
        const kept = page.evaluate(() => [
            document.querySelector("#ReportProblem [name=summary]").value,
            /leak\.png/.test(document.querySelector("#ReportProblem .q-file").innerText)
        ])
        page.evaluate(() => press("Report it", "#ReportProblem"))
        page.waitFor(() => /Nobody has it yet/.test(says()))
        const shown = page.waitFor(() => document.querySelector("img[alt^='Photo of Water runs out']")?.naturalWidth > 1)
        const title = page.evaluate(() => document.querySelector(".q-page h5").innerText)
        const reports = page.evaluate(
            async () =>
                (await (await fetch("/apps/HomeAndAuto/Repairs/Find?words=Water+runs+out&renderMode=csv")).text()).split(
                    "Water runs out"
                ).length - 1
        )
        return {isOfPlace, typesIn, calm, urgent, kept, shown, title, reports}
    },
    then({isOfPlace, typesIn, calm, urgent, kept, shown, title, reports}) {
        isOfPlace == true
        typesIn == "summary"
        calm == false
        urgent == true
        kept == ['Water runs out "here" & there', true]
        shown == true
        title == 'Water runs out "here" & there'
        reports == 1
    }
})

feature("I'll do it and Done, each pressed twice, count once in its history", {
    when() {
        page.evaluate(() => press("I'll do it") && press("I'll do it"))
        page.waitFor(() => !!named("Start") && !/Nobody has it yet/.test(says()))
        page.evaluate(() => press("Done"))
        page.waitFor(() => !!document.querySelector("#FinishRepair"))
        const asks = page.evaluate(() => /Can it be used as it is/.test(document.querySelector("#FinishRepair").innerText))
        page.evaluate(() => press("Done", "#FinishRepair") && press("Done", "#FinishRepair"))
        page.waitFor(() => !document.querySelector("#FinishRepair") && !named("Start") && !named("Done"))
        page.evaluate(() => {
            ;[...document.querySelectorAll(".q-tab")].find(each => /History/.test(each.innerText)).click()
            return true
        })
        page.waitFor(() => /reported it/.test(says()) && /finished it/.test(says()))
        const times = words => page.evaluate(words => says().split(words).length - 1, words)
        return {asks, taken: times("has it"), finished: times("finished it")}
    },
    then({asks, taken, finished}) {
        asks == false
        taken == 1
        finished == 1
    }
})
