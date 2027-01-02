// The forms of a vehicle in the browser of a phone (screen/HomeAndAuto/Vehicles/): one is added by its name and kind, a reading asks why it does not go on only when it has to, also where somebody else wrote one while the
// form was open, and then nothing that was typed is lost; and a charge asks for other things than fuel. The people and the household are HomeAddBelongings.spec.js's; the rules are HomeVehicleReadings.
// Run: moqui test-client mr-home --serve --spec VehicleForms
let page
const shown = () => page.evaluate(() => fieldsNow())
// what was typed is asked of the server a moment later
const asked = isAsked => page.waitFor(is => fieldsNow().includes("Why does it not go on") === is, {arg: isAsked})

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
        // the shell asks for the photo and the calls of apps, and a reading is refused
        page.allowProblems(/userPhoto|activeCalls|400 Bad Request .*ReadingForm\/save/)
        page.goto("/qapps/HomeAndAuto/Vehicles/VehicleForm")
        page.waitFor(() => !!document.querySelector("#AddVehicle [name=assetName]"))
        page.evaluate(() => {
            const seen = query => [...document.querySelectorAll(query)].filter(each => each.offsetParent)
            window.field = name => seen(`[name="${name}"]`).pop()
            window.fill = (name, value) => {
                const input = field(name)
                input.value = value
                input.dispatchEvent(new Event("input", {bubbles: true}))
                input.dispatchEvent(new Event("change", {bubbles: true}))
                return true
            }
            window.press = words => {
                seen("button, a, .q-item, .q-tab")
                    .filter(each => each.innerText.trim().endsWith(words))
                    .pop()
                    .click()
                return true
            }
            window.open = label => {
                seen(".q-select")
                    .find(each => each.innerText.includes(label))
                    .querySelector(".q-field__native, input")
                    .click()
                return true
            }
            window.fieldsNow = () =>
                seen("form .q-field")
                    .map(each => each.innerText.replace(/\s+/g, " "))
                    .join("|")
            window.daysAgo = days => new Date(Date.now() - days * 86400000).toISOString().slice(0, 10)
            window.told = () =>
                seen(".q-notification")
                    .map(each => each.innerText)
                    .join(" ")
            window.says = () => document.querySelector(".q-page").innerText
            return true
        })
    },
    cleanupSpec() {
        page.close()
    }
})
// chooses what a drop-down offers by these words
function choose(label, option) {
    page.evaluate(words => open(words), label)
    page.waitFor(words => [...document.querySelectorAll(".q-menu .q-item")].some(each => each.innerText.trim() === words), {
        arg: option
    })
    page.evaluate(words => {
        ;[...document.querySelectorAll(".q-menu .q-item")].find(each => each.innerText.trim() === words).click()
        return true
    }, option)
    page.waitFor(() => !document.querySelector(".q-menu"))
}

feature(
    "a name and a kind add a vehicle, whose plate is asked for once it is one, and its page opens with the first reading still to be written",
    {
        when() {
            const before = shown()
            page.evaluate(() => fill("assetName", "Client car"))
            choose("Kind", "Car")
            page.waitFor(() => !!field("licensePlate"))
            page.evaluate(() => fill("licensePlate", "HNB 1") && press("Add"))
            const head = page.waitFor(() => /Not read yet/.test(says()) && says())
            return {before, head}
        },
        then({before, head}) {
            !before.includes("License plate")
            head.includes("Client car") == true
            head.includes("HNB 1") == true
        }
    }
)

feature(
    "the reason is asked for with a number that is less, goes away with one that goes on, and is there with what was typed when somebody else was faster",
    {
        when() {
            const opened = () => {
                page.evaluate(() => press("Add reading"))
                page.waitFor(() => !!field("meterValue"))
            }
            const saved = reading => page.waitFor(text => !field("meterValue") && says().includes(text), {arg: reading})
            opened()
            const first = shown()
            page.evaluate(() => fill("meterValue", "41,200") && fill("readingDay", daysAgo(9)) && press("Save"))
            saved("41,200 km")
            opened()
            page.evaluate(() => fill("meterValue", "41000"))
            asked(true)
            page.evaluate(() => fill("reason", "New cluster") && fill("meterValue", "41500"))
            asked(false)
            // another phone of the household writes more, for some days before
            const other = page.evaluate(async () => {
                const {assetId, householdPartyId} = Object.fromEntries(new URLSearchParams(location.search))
                const moquiSessionToken = moqui.webrootVue.moquiSessionToken
                const body = new URLSearchParams({
                    assetId,
                    householdPartyId,
                    meterValue: "42000",
                    readingDay: daysAgo(3),
                    asks: "none",
                    moquiSessionToken
                })
                const sent = await fetch("/apps/HomeAndAuto/Vehicles/ReadingForm/save", {method: "POST", body})
                return sent.status
            })
            page.evaluate(() => press("Save"))
            const why = page.waitFor(() => /Type the number again/.test(told()) && told())
            const kept = page.evaluate(() => field("meterValue").value)
            page.evaluate(() => fill("meterValue", "41501"))
            asked(true)
            const reason = page.evaluate(() => field("reason").value)
            page.evaluate(() => fill("reason", "New cluster") && press("Save"))
            return {first, other, why, kept, reason, last: saved("41,501 km")}
        },
        then({first, other, why, kept, reason, last}) {
            !first.includes("Why does it not go on")
            other == 200
            why.includes("42,000") == true
            kept == "41500"
            // what was typed there first is there again
            reason == "New cluster"
            last == true
        }
    }
)

feature("a charge asks for the percent and has no other unit than kWh, and the page then has Charging in place of Fuel", {
    when() {
        page.evaluate(() => press("Add fuel"))
        // once it has opened, what is typed goes to how much
        page.waitFor(() => document.activeElement?.name === "quantity")
        // a menu that opens while the dialog still moves is closed by it
        sleep(350)
        const fuel = shown()
        choose("What did it get?", "Electricity")
        page.waitFor(() => !!field("chargeBefore"))
        const charge = shown()
        page.evaluate(() => fill("quantity", "30.5") && fill("chargeAfter", "80") && fill("meterValue", "41600") && press("Save"))
        const list = page.waitFor(() => /30\.5 kWh/.test(says()) && says())
        return {fuel, charge, list}
    },
    then({fuel, charge, list}) {
        fuel.includes("Unit") == true
        fuel.includes("percent") == false
        charge.includes("Unit") == false
        charge.includes("Charge before, in percent") == true
        list.includes("to 80%") == true
        list.includes("Charging") == true
    }
})
