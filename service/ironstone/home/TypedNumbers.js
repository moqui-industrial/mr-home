// A number as somebody typed it, in the way their language writes one: 1,200.5 or 1.200,5. What is written in another way is none, as it would be read as another
// number: 45,2 is 452 where a comma groups digits. CC0 plus patent grant.
const {text} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
// What groups digits and what comes before a fraction, as the person's language writes them
function signs() {
    const [, grouping, decimal] = /^1(\D*)234(\D+)5$/.exec(ec.l10n.format(1234.5, "#,##0.0")) || [null, ",", "."]
    return {grouping, decimal}
}
const isGroup = (part, at, parts) => (at === 0 ? /^\d{1,3}$/ : at < parts.length - 1 ? /^\d{2,3}$/ : /^\d{3}$/).test(part)
// The number as a program writes it (65000.5), "" where nothing is typed, or null where it is none
function plain(value) {
    const words = text(value)
    if (!words) return ""
    const {grouping, decimal} = signs()
    const [whole, fraction = "0", ...more] = words.split(decimal)
    const parts = whole.split(new RegExp(`[${grouping.replace(/[\\\]^-]/g, "\\$&")}\\s\\u00a0\\u202f]`))
    const isGrouped = parts.length === 1 ? /^\d+$/.test(whole) : parts.every(isGroup)
    if (isGrouped && /^\d+$/.test(fraction) && !more.length) return parts.join("") + (fraction === "0" ? "" : "." + fraction)
    return /^\d+\.\d+$/.test(words) ? words : null
}
// The same for a service, or an error that says how one is written here
function typed(value) {
    const number = plain(value)
    if (number != null) return number
    ec.message.addError(
        ec.resource.expand("${typed} is not clear as a number. Write it like ${example}", "", {
            typed: text(value),
            example: ec.l10n.format(1234.5, "#,##0.0")
        })
    )
    return null
}

;({plain, typed})
