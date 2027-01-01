// What HOME's pages show once after the POST that made it (BOSS's ShownOnce.js: in the user's session, for ten minutes at most): the link of an
// invitation, and the code by which a child signs in. CC0 plus patent grant.
const once = ec.resource.script("component://mr-boss/template/ShownOnce.js")
const LINKS = "home.invitationLinks"
const CODES = "home.signInCodes"
const at = millis => ec.l10n.format(new Date(Number(millis)), ec.l10n.localize("MMM d, yyyy HH:mm"))

// link: {name, invitationUrl, expireDate, missedText}, of add#Person, renew#Invitation or create#Household; none where a mail took it
const keepLink = (householdInvitationId, link) => link && once.keep(LINKS, householdInvitationId, link)
const takeLinks = () => once.take(LINKS).map(link => ({...link, endsText: at(link.expireDate), qrSvg: qrOf(link.invitationUrl)}))
function qrOf(url) {
    try {
        return ec.resource.barcodeSvg("QR", url, {moduleWidth: 1, quietZone: 4})
    } catch (error) {
        // the link is there without its picture; the message never names it
        ec.logger.error("The QR code of a household invitation was not drawn")
        return null
    }
}
// code: {username, signInCode, expireDate}, for the page of the person it is for
const keepCode = (householdMemberId, code) => once.keep(CODES, householdMemberId, {...code, expireDate: Number(code.expireDate)})
const takeCodes = householdMemberId =>
    once.take(CODES, householdMemberId).map(code => ({
        ...code,
        endsText: ec.l10n.format(new Date(code.expireDate), "HH:mm")
    }))

;({keepLink, takeLinks, keepCode, takeCodes, at})
