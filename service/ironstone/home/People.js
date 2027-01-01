// The pages of the people of a household (plan/design-core-apps.md §4.2, §4.3, §4.5, §4.6; PeopleServices.xml): what a person may be given
// as they start, one person as their page shows them, what a change of what they are changes, and leaving, before which each app of
// HOME's says what of the person's own it keeps there. The records and every rule are Mantle's (mantle.party.HouseholdServices), whose
// services are called with the caller's authorization. CC0 plus patent grant.
const {APPS, titleOf, neededBy} = ec.resource.script("component://mr-home/service/ironstone/home/Apps.js")
const {permissionText, withAppText, inOrder, kindText, missedText, withoutTrustText} = ec.resource.script(
    "component://mr-home/service/ironstone/home/Words.js"
)
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
const household = ec.resource.script("component://mr-mantle/service/mantle/party/Household.js")
const invitations = ec.resource.script("component://mr-mantle/service/mantle/party/HouseholdInvitations.js")
const childAccount = ec.resource.script("component://mr-home/service/ironstone/home/ChildAccount.js")
const {text, unique, yes} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const {one, rows, active, denied, call} = lib
const HOUSEHOLDS = "mantle.party.HouseholdServices."
const [MEMBERS, ACCESS, INVITE] = ["HOUSEHOLD_MEMBER_MANAGE", "HOUSEHOLD_ACCESS_MANAGE", "HOUSEHOLD_GUEST_INVITE"]
const says = (words, values = {}) => ec.resource.expand(words, "", values)

// ===== what a person starts with =====
const permissionsOf = start => start.permissions.map(row => row.userPermissionId)
const appTitles = keys => APPS.filter(app => keys.includes(app.key)).map(app => titleOf(app.key))
const startingBundles = () => rows("mantle.party.HouseholdBundle", {}).filter(row => row.isExtra !== "Y" && row.memberKindEnumId)
function optionOf(bundle) {
    const {householdBundleId, memberKindEnumId, description} = bundle
    const start = household.startsWith(householdBundleId)
    return {
        householdBundleId,
        memberKindEnumId,
        text: ec.l10n.localize(description),
        isOrganizer: permissionsOf(start).includes(ACCESS),
        appText: appTitles(start.apps.map(app => app.appKey)).join(", "),
        start
    }
}
// The apps of an option with those that come with what a guest is invited to (rows of find#InvitationThings), where the guest's bundle may have them
function appTextWith({householdBundleId}, thingList) {
    const mayHave = appKey => rows("mantle.party.HouseholdBundleApp", {householdBundleId, appKey}).length > 0
    const brought = Array.from(thingList, thing => thing.appKey).filter(appKey => appKey && mayHave(appKey))
    const starts = household.startsWith(householdBundleId).apps.map(app => app.appKey)
    return appTitles([...starts, ...brought]).join(", ")
}
// get#StartOptions: what the caller may give a new person of the household, or who runs the server the first of a new one
function startOptions({householdPartyId}) {
    const id = text(householdPartyId)
    const isMine =
        households.isHousehold(id) && (households.membershipOf(id, ec.user.userAccount?.partyId) || household.isNew(id))
    if (!isMine) return {optionList: [], canMail: false}
    return {
        optionList: startingBundles()
            .sort((a, b) => Number(a.sequenceNum) - Number(b.sequenceNum))
            .map(optionOf)
            .filter(option => household.mayPlace(id, option.memberKindEnumId, permissionsOf(option.start)))
            .map(({start, ...option}) => ({...option, permissions: inOrder(permissionsOf(start), id => id)})),
        canMail: ec.resource
            .script("component://mr-mantle/service/mantle/party/InvitationTokens.js")
            .canSendMail("MANTLE_HOME_INVITATION")
    }
}

// ===== adding a person, and their invitation =====
const INVITES = "mantle.party.HouseholdInvitationServices."
// A link of an invitation that no mail takes is answered for who made it to hand over, this once
function withLink(out, name, baseUrl) {
    const {householdInvitationId, mailSent, linkPending} = out
    if (!linkPending) return {householdInvitationId, mailSent}
    const {invitationUrl, expireDate, thingList} = call(INVITES + "reveal#Link", {householdInvitationId, baseUrl})
    return {householdInvitationId, mailSent: false, link: {name, invitationUrl, expireDate, missedText: missedText(thingList)}}
}
// add#Person: how they sign in is none (for now), email (the mail has the link), or link (handed over). With householdMemberId, a sign-in
// for somebody who is there without one.
function addPerson(p) {
    const {householdPartyId, householdMemberId, baseUrl} = p
    const how = text(p.how)
    if (!["none", "email", "link"].includes(how)) denied("SIGN_IN_REQUIRED", "Say how they will sign in")
    const place = text(householdMemberId) ? household.memberRow(householdPartyId, householdMemberId) : null
    const bundle = lib.one("mantle.party.HouseholdBundle", {
        householdBundleId: text(place?.householdBundleId || p.householdBundleId) || "_NA_"
    })
    if (!bundle) denied("BUNDLE_UNAVAILABLE", "Choose what they start with")
    const person = {
        organizationPartyId: householdPartyId,
        firstName: p.firstName,
        lastName: p.lastName,
        memberKindEnumId: bundle.memberKindEnumId,
        householdBundleId: bundle.householdBundleId
    }
    if (how === "none") {
        if (person.memberKindEnumId === "HmkGuest") denied("SIGN_IN_REQUIRED", "A guest needs a way to sign in")
        return {householdMemberId: call(HOUSEHOLDS + "add#Member", person).householdMemberId}
    }
    if (how === "email" && !text(p.emailAddress)) denied("ADDRESS_REQUIRED", "Give their email address")
    const out = call(INVITES + "invite#Person", {
        ...person,
        householdMemberId: place?.householdMemberId || null,
        emailAddress: how === "email" ? p.emailAddress : null,
        message: p.message,
        operationKey: p.operationKey,
        thingList: Array.from(p.thingKeyList || []).map(thingKey => ({thingKey, mayEdit: yes(p.mayEdit)})),
        untilDay: p.untilDay,
        baseUrl
    })
    const name = place
        ? lib.partyName(place.partyId, {stored: true})
        : [p.firstName, p.lastName].map(text).filter(Boolean).join(" ")
    return withLink(out, name, baseUrl)
}
// renew#Invitation: its link again, mailed, or with showLink to hand over
function renewInvitation({householdInvitationId, name, showLink, baseUrl}) {
    const out = yes(showLink)
        ? {householdInvitationId, linkPending: true}
        : call(INVITES + "resend#Invitation", {householdInvitationId, baseUrl})
    return withLink(out, text(name), baseUrl)
}

// ===== a change of what a person is =====
// What somebody may become: a child grows up, and does not become one again
const becomes = {
    HmkChild: ["HmkMember"],
    HmkMember: ["HmkMember", "HmkGuest"],
    HmkGuest: ["HmkMember"]
}
const roleWords = {
    HmkMember: "${name} will be a member of the household.",
    HmkGuest: "${name} will be a guest of the household."
}
// Each of them with what it changes, a line for each thing. What an organizer added, as the care of the money or an app with what comes with
// it, stays where the new start allows it; what came with the old one ends
function changeOptions(member, held, signInHelp, hasInvitation) {
    const {householdBundleId, memberKindEnumId, hasAccount} = member
    const {name} = member
    const on = (list, field) => list.filter(row => row.on).map(row => row[field])
    const nextWith = bundleId => household.changesTo(member.organizationPartyId, member.householdMemberId, bundleId)
    const has = {apps: on(held.apps, "appKey"), permissions: on(held.permissions, "userPermissionId")}
    return startingBundles()
        .filter(row => row.householdBundleId !== householdBundleId && becomes[memberKindEnumId].includes(row.memberKindEnumId))
        .map(optionOf)
        .map(option => ({...option, next: nextWith(option.householdBundleId)}))
        .filter(option => household.mayPlace(member.organizationPartyId, option.memberKindEnumId, option.next.added))
        .map(({start, next, ...option}) => {
            const without = (all, others) => all.filter(id => !others.includes(id))
            const lines = [
                says(option.isOrganizer ? "${name} will be an organizer of the household." : roleWords[option.memberKindEnumId], {
                    name
                })
            ]
            const say = (words, list) => list.length && lines.push(says(words, {list: list.join("; ")}))
            const inWords = (ids, kind) => inOrder(ids, id => id).map(id => permissionText(id, kind))
            say("They can also: ${list}.", inWords(without(next.permissions, has.permissions), option.memberKindEnumId))
            say("They can no longer: ${list}.", inWords(without(has.permissions, next.permissions), memberKindEnumId))
            say("Turned on: ${list}.", appTitles(without(next.apps, has.apps)))
            say("Turned off: ${list}.", appTitles(without(has.apps, next.apps)))
            if (memberKindEnumId === "HmkChild") {
                lines.push(ec.l10n.localize("What they keep to themselves stays theirs alone."))
                if (signInHelp?.isKept) lines.push(ec.l10n.localize("This household helps them sign in no more."))
                if (signInHelp?.hasEmail === false)
                    lines.push(
                        ec.l10n.localize(
                            "Their account has no email address. Ask them to add one on their own page first: without one, only who runs this server can help when they forget the password."
                        )
                    )
                // another household helps them: whether there is an address is not this one's to know
                else if (hasAccount && !signInHelp?.isKept)
                    lines.push(
                        ec.l10n.localize(
                            "Ask them first whether their own page has an email address: without one, only who runs this server can help when they forget the password."
                        )
                    )
            }
            if (hasInvitation)
                lines.push(ec.l10n.localize("The invitation that waits for them ends with this. Invite them again after it."))
            const asksWho = without(next.permissions, has.permissions).some(id => household.asksWho(option.householdBundleId, id))
            return {...option, lines, asksWho}
        })
}

// ===== one person's page =====
const invitationWords = {
    waiting: "An invitation waits for them.",
    confirming: "An invitation waits for them.",
    stale: "The invitation for them needs a new link.",
    expired: "The invitation for them ran out. Give them a new one."
}
// get#Person: what the page of a person shows to the caller. Mantle says what of it they may read.
// Where a child of the household is a guest, for who organizes it: whether this household trusts that one, and what is not there without that, as far as this one
// says. That another home of the child trusts it is not told here. And
// whether the child writes first only to guests from trusted households here
function guestElsewhere({partyId, name}, householdPartyId) {
    const trustedHere = households.trust().trustedBy(householdPartyId)
    const places = households.membershipsOf(partyId).filter(row => row.memberKindEnumId === "HmkGuest")
    const awayList = places.map(({organizationPartyId}) => {
        const isTrusted = trustedHere.has(organizationPartyId)
        const names = {name, household: lib.partyName(organizationPartyId, {stored: true})}
        return {
            householdName: names.household,
            isTrusted,
            text: isTrusted ? says("${household} is trusted.", names) : withoutTrustText(names)
        }
    })
    return {
        awayList,
        writesTrustedOnly:
            one("mantle.party.HouseholdProfile", {organizationPartyId: householdPartyId})?.childWritesTrustedOnly === "Y"
    }
}
function getPerson({householdPartyId, householdMemberId}) {
    const {member, about, appList, permissionList, signInHelp} = call(HOUSEHOLDS + "get#Member", {
        organizationPartyId: householdPartyId,
        householdMemberId: text(householdMemberId) || null
    })
    const organizes = access.hasIn(ACCESS, householdPartyId)
    const {isSelf} = member
    const kind = kindText(member)
    const startNote = row => (row.on === row.fromBundle ? "" : ec.l10n.localize("Changed from how they started"))
    const stateText = row => ec.l10n.localize(row.on ? "On##Switch" : "Off")
    const noteOf = (app, row) =>
        app.everyone
            ? ec.l10n.localize("On for everyone")
            : neededBy(member, app)
              ? ec.l10n.localize("Needed to organize the household")
              : startNote(row)
    const rowsOfApps = new Map(Array.from(appList, row => [row.appKey, row]))
    const apps = APPS.filter(app => rowsOfApps.has(app.key)).map(app => {
        const row = rowsOfApps.get(app.key)
        return {
            ...row,
            title: titleOf(app.key),
            stateText: stateText(row),
            note: noteOf(app, row),
            withText: withAppText(row, member),
            canSwitch: organizes && !(row.on && neededBy(member, app))
        }
    })
    const extras = rows("mantle.party.HouseholdBundle", {isExtra: "Y"}).flatMap(row =>
        rows("mantle.party.HouseholdBundlePermission", {householdBundleId: row.householdBundleId}).map(
            each => each.userPermissionId
        )
    )
    const permissions = inOrder(permissionList, row => row.userPermissionId).map(row => ({
        ...row,
        title: permissionText(row.userPermissionId, member.memberKindEnumId),
        stateText: stateText(row),
        note: extras.includes(row.userPermissionId) ? "" : startNote(row),
        // one's own is given up, or put back to how one started; the rest is another organizer's to give
        canSwitch: member.hasAccount && (isSelf ? row.on || row.fromBundle : organizes),
        // who they are, before an organizer's right or the money's is given
        asksWho: !row.on && household.asksWho(member.householdBundleId, row.userPermissionId)
    }))
    const invitation = member.hasAccount ? null : invitations.openFor(householdPartyId, member.partyId)
    const hasInvitation = !!invitation && invitation.state !== "expired"
    const adds = member.memberKindEnumId === "HmkGuest" ? [MEMBERS, INVITE] : [MEMBERS]
    const manages = adds.some(id => access.hasIn(id, householdPartyId))
    return {
        person: {
            ...member,
            kind,
            // for who may read it alone
            hasInvitation: manages && hasInvitation,
            invitationText:
                manages && invitation
                    ? ec.l10n.localize(invitationWords[hasInvitation && !invitation.works ? "stale" : invitation.state])
                    : null,
            canGiveSignIn: manages && !member.hasAccount && !hasInvitation,
            // the name that somebody gave them, until they have an account
            names: manages && !member.hasAccount ? one("mantle.party.Person", {partyId: member.partyId}) : null,
            canEnd: !isSelf && access.hasIn(member.isOrganizer ? ACCESS : MEMBERS, householdPartyId),
            canLeave: isSelf && member.memberKindEnumId !== "HmkChild",
            canSetLastDay: !isSelf && member.memberKindEnumId === "HmkGuest" && manages,
            organizes,
            ...(organizes && member.memberKindEnumId === "HmkChild" ? guestElsewhere(member, householdPartyId) : {})
        },
        about: isSelf ? {...about, accountEmailAddress: ownAccount()?.emailAddress || null} : about,
        appList: apps,
        // a child's links are among the switches of their account (ChildAccount.js)
        permissionList: permissions.filter(
            row => member.memberKindEnumId !== childAccount.CHILD || row.userPermissionId !== childAccount.LINK
        ),
        signInHelp,
        changeList: organizes ? changeOptions(member, {apps, permissions}, signInHelp, hasInvitation) : []
    }
}

// store#OwnEmail: the address of one's own account, by which one makes a new password. That another account has it is not told.
const ownAccount = () => lib.one("moqui.security.UserAccount", {userId: ec.user.userId})
function storeOwnEmail(p) {
    const {userId} = ownAccount()
    const emailAddress = text(p.emailAddress)
    if (!emailAddress) denied("ADDRESS_REQUIRED", "Give your email address")
    const having = lib
        .find("moqui.security.UserAccount")
        .condition(ec.entity.conditionFactory.makeCondition("emailAddress", "equals", emailAddress).ignoreCase())
        .list()
    if (Array.from(having).some(row => row.userId !== userId)) denied("ADDRESS_UNAVAILABLE", "That address cannot be used here")
    call("org.moqui.impl.UserServices.update#UserAccount", {userId, emailAddress})
}
// ===== what a person says of themself =====
const CONTACTS = "mantle.party.ContactServices."
const [EMAIL, PHONE] = ["EmailPrimary", "PhonePrimary"]
const contactInfo = partyId =>
    call(CONTACTS + "get#PartyContactInfo", {partyId, emailContactMechPurposeId: EMAIL, telecomContactMechPurposeId: PHONE})
function ownPerson() {
    const {partyId, emailAddress: accountEmailAddress, locale, timeZone} = ownAccount()
    const person = lib.one("mantle.party.Person", {partyId})
    const contact = contactInfo(partyId)
    const number = contact.telecomNumber
    return {
        name: lib.partyName(partyId, {stored: true}),
        ...lib.pick(person, ["firstName", "lastName"]),
        birthDate: lib.calendarDateText(person?.birthDate) || null,
        emailAddress: contact.emailAddress || null,
        phoneNumber: number
            ? [number.countryCode && "+" + number.countryCode, number.areaCode, number.contactNumber].filter(Boolean).join(" ")
            : null,
        locale,
        timeZone,
        accountEmailAddress,
        sharingList: households.membershipsOf(partyId).map(row => ({
            householdPartyId: row.organizationPartyId,
            householdName: lib.partyName(row.organizationPartyId),
            showsBirthday: yes(row.showsBirthday),
            showsContact: yes(row.showsContact)
        }))
    }
}
const isGiven = value => value !== undefined && value !== null
function storeOwnPerson(p) {
    const {userId, partyId} = ownAccount()
    if (isGiven(p.firstName) || isGiven(p.lastName)) {
        if (!text(p.firstName) && !text(p.lastName)) denied("NAME_REQUIRED", "Give your name")
    }
    if (
        isGiven(p.timeZone) &&
        !ec.resource.script("component://mr-mantle/service/mantle/party/TimeZones.js").isZone(text(p.timeZone))
    )
        denied("TIME_ZONE_REQUIRED", "Choose a time zone")
    const names = ["firstName", "lastName", "birthDate", "locale", "timeZone"]
    const fields = Object.fromEntries(names.filter(name => isGiven(p[name])).map(name => [name, text(p[name])]))
    call("mantle.party.PartyServices.update#Account", {userId, partyId, ...fields})
}
// The country codes of E.164, none of which begins another: those of one and two digits, else three
const COUNTRY_CODE = /^\+\s*(1|7|2[07]|3[0-469]|4[013-9]|5[1-8]|6[0-6]|8[1246]|9[0-58]|\d{3})(?:[\s.-]*\(0\))?/
// A number as a person or their phone writes it: "+18015551234", "+33 6 12 34 56 78", "(801) 555.1234". The country code after a plus is apart, and
// of a North American number the area code. What else is no part of a number is left in it, and is refused.
function phoneParts(words) {
    const [plus = "", countryCode = null] = COUNTRY_CODE.exec(words) || []
    const number = words
        .slice(plus.length)
        .replace(/[\u2010-\u2015]/g, "-")
        .replace(/[()/\s]+/g, " ")
        .replace(/^[-. ]+|[-. ]+$/g, "")
    const digits = number.replace(/[-. ]/g, "")
    if (!/^\d{4,}$/.test(digits)) denied("PHONE_INVALID", "Please enter a valid phone number")
    if (countryCode === "1" && digits.length === 10)
        return {countryCode, areaCode: digits.slice(0, 3), contactNumber: digits.slice(3, 6) + "-" + digits.slice(6)}
    // a group of one digit at an end, as in France, is written with the rest
    return {countryCode, areaCode: null, contactNumber: /^\d\d.*\d\d$/.test(number) ? number : digits}
}
function storeOwnContact({emailAddress, phoneNumber}) {
    const {partyId} = ownAccount()
    const had = contactInfo(partyId)
    const [email, phone] = [text(emailAddress), text(phoneNumber)]
    const isNewPhone = phone !== ownPerson().phoneNumber
    // before anything is written
    const parts = isNewPhone && phone ? phoneParts(phone) : null
    const end = (contactMechId, contactMechPurposeId) =>
        contactMechId && call(CONTACTS + "delete#PartyContactMech", {partyId, contactMechId, contactMechPurposeId})
    if (!email) end(had.emailContactMechId, EMAIL)
    else if (email !== had.emailAddress)
        call(CONTACTS + "store#PartyContactInfo", {
            partyId,
            emailAddress: email,
            emailContactMechPurposeId: EMAIL,
            replaceByPurpose: true
        })
    if (!isNewPhone) return
    // a new number and not the old one changed, which would keep a country code that is not given now
    end(had.telecomContactMechId, PHONE)
    if (parts)
        call(CONTACTS + "store#PartyContactInfo", {
            partyId,
            ...parts,
            telecomContactMechPurposeId: PHONE,
            replaceByPurpose: true
        })
}
// Whether the Household app is on for the caller in any household now, and so opens: not once they left their last one, or are a guest there
const opensHousehold = () =>
    households
        .membershipsOf(ec.user.userAccount?.partyId)
        .some(
            ({householdMemberId}) =>
                household.current("mantle.party.HouseholdMemberApp", {householdMemberId, appKey: "Household"}).length > 0
        )

// ===== leaving =====
// The apps that may keep something of a person's own in a household, by what the list of HOME's apps says
const leavingApps = apps => apps.filter(app => app.leaving)
const itemsOf = (app, place) =>
    Array.from(call(app.leaving.find, place).itemList || [], item => ({
        ...item,
        appKey: app.key,
        answerKey: app.key + "." + item.itemKey
    }))
// find#LeavingItems: for the person alone, before they leave. An app that does not answer keeps them from leaving: what it has is not to
// be lost unasked.
function leavingItems({householdPartyId}, apps = APPS) {
    const {householdMemberId, partyId} = household.ownRow(householdPartyId)
    return {itemList: leavingApps(apps).flatMap(app => itemsOf(app, {householdPartyId, householdMemberId, partyId}))}
}
// leave#Household: each of them is answered first. An app may copy files as it settles, which commits each on its own, so no transaction is held meanwhile: one that
// fails leaves the person in the household with what was copied, and asked again it goes on. What refuses the leaving itself is asked before any of it
function leave({householdPartyId, answers}, apps = APPS) {
    if (ec.transaction.isTransactionInPlace()) throw new Error("leave#Household is called in no transaction")
    const {householdMemberId, partyId} = household.checkLeave(householdPartyId)
    const {itemList} = leavingItems({householdPartyId}, apps)
    const given = new Map(Object.entries(answers || {}).map(([key, value]) => [key, text(value)]))
    const isAnswered = item => Array.from(item.choices).some(choice => choice.key === given.get(item.answerKey))
    if (!itemList.every(isAnswered)) denied("ANSWERS_REQUIRED", "Say first what becomes of each thing of yours here")
    for (const app of leavingApps(apps)) {
        const own = itemList.filter(item => item.appKey === app.key)
        const answered = {
            householdPartyId,
            householdMemberId,
            partyId,
            answers: Object.fromEntries(own.map(item => [item.itemKey, given.get(item.answerKey)]))
        }
        // why it failed is said by then, and thrown on it would be said again
        if (own.length) ec.service.sync().name(app.leaving.settle).parameters(answered).call()
        if (ec.message.hasError()) return
    }
    call(HOUSEHOLDS + "end#Member", {organizationPartyId: householdPartyId, householdMemberId})
}
// end#Person: an organizer ends somebody's place. Each app does with what it has of them as it does by itself, and the organizer is not told
// that there was anything.
function end({householdPartyId, householdMemberId, endReason}, apps = APPS) {
    const {partyId} = household.memberRow(householdPartyId, householdMemberId)
    call(HOUSEHOLDS + "end#Member", {organizationPartyId: householdPartyId, householdMemberId, endReason})
    // each once the end is committed, which one that fails does not undo: the failure is logged
    for (const app of leavingApps(apps))
        ec.service
            .special()
            .name(app.leaving.settle)
            .parameters({householdPartyId, householdMemberId, partyId, answers: null})
            .runOnCommit()
}

// ===== who runs the server =====
// find#ServerPeople: for the people of the household, by name, whoever may read its records beside them: the administrators, and who may sign in
// as another person (§3.8)
function serverPeople({householdPartyId}) {
    call(HOUSEHOLDS + "find#Members", {organizationPartyId: householdPartyId})
    const signsInAs = rows("moqui.security.UserGroupPermission", {userPermissionId: "ADMIN_LOGIN_AS"}).filter(row => active(row))
    const groups = unique(["ADMIN"].concat(signsInAs.map(row => row.userGroupId)))
    const seats = groups.flatMap(userGroupId => rows("moqui.security.UserGroupMember", {userGroupId})).filter(row => active(row))
    return {
        nameList: unique(seats.map(row => row.userId))
            .map(userId => lib.one("moqui.security.UserAccount", {userId}))
            .filter(household.mayAct)
            .map(
                account =>
                    (account.partyId && lib.partyName(account.partyId, {stored: true})) ||
                    account.userFullName ||
                    account.username
            )
            .sort((a, b) => a.localeCompare(b))
    }
}

// trust#Household: trusted from now on, and what that opens, of what counts now: a child with Media off at home opens what people from there share, and a guest
// from there sees what is a child's own who may not share with every guest
function trustHousehold({householdPartyId, trustedPartyId}) {
    const {trusted} = lib.call("mantle.party.HouseholdServices.add#TrustedHousehold", {
        organizationPartyId: householdPartyId,
        trustedPartyId
    })
    const {reader} = ec.resource.script("component://mr-mantle/service/mantle/media/MediaAccess.js")
    const children = households
        .peopleOf(householdPartyId)
        .filter(partyId => households.membershipOf(householdPartyId, partyId)?.memberKindEnumId === "HmkChild")
        .flatMap(partyId => {
            const account = household.accountOf(partyId)
            const ask = account && reader({userId: account.userId, everywhere: true})
            if (!ask) return []
            const isKept = !ask.homes().every(home => ask.mayShareOutside(home, account.userId))
            const isGuestThere = households.membershipOf(trustedPartyId, partyId)?.memberKindEnumId === "HmkGuest"
            return [{name: lib.partyName(partyId, {stored: true}), isHeldOff: ask.isHeldOff(), isKept, isGuestThere}]
        })
    const namesOf = some => some.map(child => child.name).join(", ")
    const guests = Array.from(trusted.guestNameList)
    const names = {household: trusted.name, guests: guests.join(", ")}
    const [opening, kept] = [children.filter(child => child.isHeldOff), children.filter(child => child.isKept)]
    const there = children.filter(child => child.isGuestThere)
    const lineList = []
    if (there.length)
        lineList.push(
            says(
                "${children} and the people of ${household} can now write to each other and call, and what they share with ${children} by name arrives.",
                {
                    ...names,
                    children: namesOf(there)
                }
            )
        )
    if (opening.length)
        lineList.push(
            says(
                guests.length === 0
                    ? "${children} can now open what people of ${household} share."
                    : guests.length === 1
                      ? "${children} can now open what ${guests} shares."
                      : "${children} can now open what ${guests} share.",
                {...names, children: namesOf(opening)}
            )
        )
    if (kept.length && guests.length)
        lineList.push(
            says("${guests} can now see what is shared with them from the own library of ${children}.", {
                ...names,
                children: namesOf(kept)
            })
        )
    if (!lineList.length) lineList.push(says("${household} is trusted now.", names))
    return {lineList}
}

;({
    startOptions,
    appTextWith,
    addPerson,
    renewInvitation,
    getPerson,
    ownPerson,
    storeOwnPerson,
    storeOwnContact,
    storeOwnEmail,
    opensHousehold,
    leavingItems,
    leave,
    end,
    trustHousehold,
    serverPeople
})
