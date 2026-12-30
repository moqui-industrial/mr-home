// What HOME says to the framework's Comms (plan/design-core-apps.md §7; CommsServices.xml): whom a person finds and may write to or call, and the records,
// contacts and meetings of theirs that a chat, a mail or a call shows. A provider is asked in the household of the page (HouseholdContext.js).
//
// Whom one may reach: the people of the households one is in as a member or child, most of their guests, and those of another household where the two trust each
// other (Mantle's HouseholdReach.js, which has the rules around a child); those one shares a room with, but whom a rule around a child keeps apart; and for an adult the people of one's own contacts who
// have an account here, and the agents one may use. A guest, and who is in no household, reaches those of their rooms alone, but a child where their own
// household trusts that one. A child is found by nobody through a contact. This is asked of the person and not of the household in use: a relative is one in every household's page, and
// in a request that names none, as the socket's and a phone's. What it lets nobody do is find somebody they only share the server with, a business's
// people too.
// CC0 plus patent grant.
const {find, rows, unique, text, rowsIn} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
const contacts = () => ec.resource.script("component://mr-mantle/service/mantle/party/HouseholdContacts.js")
const {reachOf, firstOf, pairsOf, keptApart} = ec.resource.script("component://mr-mantle/service/mantle/party/HouseholdReach.js")
const guardedAmong = ids => ec.resource.script("component://framework/service/org/moqui/agent/AccountPolicy.js").guardedAmong(ids)
const {sharing} = ec.resource.script("component://framework/service/org/moqui/chat/RoomReach.js")
const L = words => ec.l10n.localize(words)
const [ACCOUNT, ROOM, MEMBER] = ["moqui.security.UserAccount", "moqui.chat.ChatRoom", "moqui.chat.ChatRoomMember"]
const EVENT = "mantle.work.effort.WorkEffort"
const CONTACT = "mantle.party.contact.PartyContactMechInfo"
const call = (name, parameters) => ec.service.sync().name(name).parameters(parameters).call() || {}

// ----- whom one may reach -----
// The household a room is of, by its own or its record's; null for any other room
const {householdOfRoom} = ec.resource.script("component://mr-mantle/service/mantle/party/HouseholdComms.js")
// Of rooms, those whose people know each other by it: not one that every user reads, nor one of a business's record
const isAmongPeople = room => room.visibilityEnumId !== "CrvUsers" && room.roomTypeEnumId !== "CrtPublic"
function amongPeople(roomIds) {
    const isBusiness = room => room.recordEntityName && !householdOfRoom(room.chatRoomId)
    return rowsIn(ROOM, "chatRoomId", roomIds)
        .filter(room => isAmongPeople(room) && !isBusiness(room))
        .map(room => room.chatRoomId)
}
// Those of accounts (rows) whom one's own contacts are: by the contact's party, or by an email address that both have
function ofOwnContacts(accounts) {
    if (!accounts.length) return []
    const addressed = unique(accounts.map(account => account.emailAddress).filter(Boolean))
    const mechs = addressed.length ? Array.from(addressesOf().condition(anyCase("infoString", addressed)).list()) : []
    const partyIds = unique([...accounts.map(account => account.partyId), ...mechs.map(row => row.partyId)])
    const own = new Set(ownContacts().filter(partyId => partyIds.includes(partyId)))
    const lower = value => String(value || "").toLowerCase()
    const addresses = new Set(mechs.filter(row => own.has(row.partyId)).map(row => lower(row.infoString)))
    return accounts.filter(account => own.has(account.partyId) || addresses.has(lower(account.emailAddress)))
}
const anyCase = (field, values) => ec.entity.conditionFactory.makeCondition(field, "in", values, false, true)
const addressesOf = () =>
    find(CONTACT, {contactMechTypeEnumId: "CmtEmailAddress"})
        .conditionDate("fromDate", "thruDate", null)
        .selectField("partyId,infoString,contactMechPurposeId")
// The parties of one's own contact books
const ownContacts = () =>
    rows("mantle.party.Party", {privateOwnerUserId: ec.user.userId})
        .filter(party => party.disabled !== "Y")
        .map(party => party.partyId)
// The chat accounts of the agents that the signed-in person may use. An agent is nobody's relative, and whether it may be in a room or a call the framework
// asks of everybody there. A child and a guest may use none, whatever a group grants (mr-moqui docs/ai/Guarded-Accounts.md)
function agentUserIds() {
    const mayUse = userPermissionId => !userPermissionId || ec.user.hasPermission(userPermissionId)
    if (!mayUse("AgentUse")) return []
    return rows("moqui.agent.AgentDefinition")
        .filter(row => row.chatUserId && row.disabled !== "Y" && mayUse(row.usePermissionId))
        .map(row => row.chatUserId)
}
const directOnly = roomIds =>
    rowsIn(ROOM, "chatRoomId", roomIds)
        .filter(room => room.roomTypeEnumId === "CrtDirect")
        .map(room => room.chatRoomId)
// Those of userIds whom the signed-in person may reach. A room with others in it is for itself alone between a child who is a guest of a household that theirs
// does not trust and the people there, and between a child and a guest whom they may not write to first: it opens no other room and no call of their own. What a
// guest began, a child goes on with.
function reachable(userIds) {
    const me = ec.user.userId
    const accounts = rowsIn(ACCOUNT, "userId", userIds)
    const partyId = ec.user.userAccount?.partyId
    const {found: people, held} = firstOf(partyId, unique(accounts.map(account => account.partyId)))
    const found = new Set(accounts.filter(account => people.has(account.partyId)).map(account => account.userId))
    const others = () => accounts.filter(account => !found.has(account.userId))
    const {apart, answers} = others().length ? pairsOf(partyId) : {apart: new Set(), answers: new Set()}
    const idsOf = list => list.map(account => account.userId)
    const near = others().filter(account => !apart.has(account.partyId))
    const isHeld = account => held.has(account.partyId) || answers.has(account.partyId)
    for (const userId of sharing(me, idsOf(near.filter(account => !isHeld(account))), amongPeople)) found.add(userId)
    for (const userId of sharing(me, idsOf(near.filter(isHeld)), directOnly)) found.add(userId)
    // with nobody: in no household, or a guest alone
    if (people.size && others().length) {
        const guarded = guardedAmong([me, ...others().map(account => account.userId)])
        const adults = guarded.has(me)
            ? []
            : others().filter(account => !guarded.has(account.userId) && !apart.has(account.partyId))
        for (const account of ofOwnContacts(adults)) found.add(account.userId)
        for (const userId of agentUserIds()) if (userIds.includes(userId)) found.add(userId)
    }
    return found
}
// Whom to look among for these, in a search by name on a server of many accounts: some that one may not reach too, as the rooms are not looked at
function among() {
    const people = Array.from(reachOf(ec.user.userAccount?.partyId))
    const contactIds = people.length ? ownContacts() : []
    const addresses = contactIds.length
        ? Array.from(addressesOf().condition("partyId", "in", contactIds).list(), row => row.infoString)
        : []
    const partyIds = unique([...people, ...contactIds])
    const withParty = partyIds.length ? rowsIn(ACCOUNT, "partyId", partyIds) : []
    const withAddress = addresses.length
        ? Array.from(
              find(ACCOUNT)
                  .condition(anyCase("emailAddress", unique(addresses)))
                  .list()
          )
        : []
    const roomIds = rows(MEMBER, {userId: ec.user.userId}).map(row => row.chatRoomId)
    const rooms = rowsIn(ROOM, "chatRoomId", unique(roomIds)).filter(isAmongPeople)
    const inRooms = rowsIn(
        MEMBER,
        "chatRoomId",
        rooms.map(room => room.chatRoomId)
    )
    const agentIds = people.length ? agentUserIds() : []
    return unique([...[...withParty, ...withAddress, ...inRooms].map(row => row.userId).filter(Boolean), ...agentIds])
}
// Of accounts those whom a rule around a child keeps from the signed-in person, on every page
function apartOf(userIds) {
    const apart = keptApart(ec.user.userAccount?.partyId)
    return apart.size
        ? rowsIn(ACCOUNT, "userId", userIds)
              .filter(account => apart.has(account.partyId))
              .map(account => account.userId)
        : []
}
// Whether the page is of another suite. Its apps have nobody to ask then, else HOME were not asked, and HOME refuses nobody else there
const isElsewhere = () => Array.from(call("org.moqui.ui.ShellServices.get#OtherSuiteApps").appNameList || []).includes("Today")
// chat-target and call-target. The allowed are named too, for whom the framework keeps from others but for such a word: a child, and a guest in the search
function targets({userIdList, listAmong}) {
    const ids = unique(Array.from(userIdList || []).map(String))
    if (!ec.user.userId) return {refusedUserIdList: ids, allowedUserIdList: []}
    if (listAmong) return {refusedUserIdList: [], allowedUserIdList: [], amongUserIdList: isElsewhere() ? null : among()}
    const allowed = ids.length ? reachable(ids) : new Set()
    const refused = ids.filter(id => id !== ec.user.userId && !allowed.has(id))
    return {
        refusedUserIdList: refused.length && isElsewhere() ? apartOf(refused) : refused,
        allowedUserIdList: ids.filter(id => allowed.has(id))
    }
}

// ----- which suite a room is of -----
// get#RoomSuite: the household's own room and that of a record of it, and a private room or a direct message among the people of one household, guests
// too, but not where they all work for one business here as well: that is as likely of their work, and stays with the app of the setting. The household is
// named where there is only one it can be. Asked at each push and mention: the members are read once, and so is where they live.
const SMALL = 100 // more people than this are no family
function suiteOfRoom({chatRoomId}) {
    const home = householdOfRoom(chatRoomId)
    if (home) return {suite: "home", pageParameters: {householdPartyId: home}}
    const homes = householdsAmong(chatRoomId)
    if (!homes.length) return {suite: null, pageParameters: null}
    return {suite: "home", pageParameters: homes.length === 1 ? {householdPartyId: homes[0]} : null}
}
// The households that everybody in a room of no record is of, unless they are colleagues too
function householdsAmong(chatRoomId) {
    const room = households.ids().length ? find(ROOM, {chatRoomId}).useCache(true).one() : null
    const isPrivate = ["CrtPrivate", "CrtDirect"].includes(room?.roomTypeEnumId) && room.visibilityEnumId !== "CrvUsers"
    if (!isPrivate || room.recordEntityName) return []
    const members = find("moqui.chat.ChatRoomMember", {chatRoomId, leftDate: null}).condition("userId", "is-not-null", null)
    const some = members.selectField("userId").limit(SMALL + 1)
    const userIds = Array.from(some.list(), row => row.userId)
    if (!userIds.length || userIds.length > SMALL) return []
    const partyIds = unique(rowsIn(ACCOUNT, "userId", userIds).map(account => account.partyId || "none"))
    const places = Array.from(
        find("mantle.party.HouseholdMember")
            .condition("partyId", "in", partyIds)
            .conditionDate("fromDate", "thruDate", ec.user.nowTimestamp)
            .useCache(false)
            .list()
    )
    const livesIn = home =>
        partyIds.every(partyId => places.some(row => row.partyId === partyId && row.organizationPartyId === home))
    const homes = unique(places.map(row => row.organizationPartyId)).filter(home => households.isHousehold(home) && livesIn(home))
    return homes.length && !areColleagues(partyIds) ? homes : []
}
// Whether all of some people work for one business of this server
function areColleagues(partyIds) {
    const {businessesOf} = ec.resource.script("component://mr-mantle/service/mantle/party/HouseholdShares.js")
    let shared = null
    for (const partyId of partyIds) {
        const theirs = businessesOf(partyId)
        shared = shared ? shared.filter(id => theirs.includes(id)) : theirs
        if (!shared.length) return false
    }
    return true
}

// ----- the records of messages -----
// The records to put a message on: contacts, tasks and events that the person finds and that keep records, by their names
const FILED = {MantleParty: ["mantle.party.Party", "Contact"], MantleTask: [EVENT, "Task"], MantleEvent: [EVENT, "Event"]}
function searchRecords(term) {
    if (text(term).length < 2 || !ec.search.isAvailable()) return []
    const found = call("mantle.search.UniversalSearchServices.search#Universal", {
        q: text(term),
        entityType: Object.keys(FILED).join(","),
        limit: 15,
        highlight: false,
        indexName: "mantle"
    })
    const sees = (recordEntityName, recordId) =>
        call("mantle.party.CommunicationServices.get#RecordLinkInfo", {recordEntityName, recordId, checkOnly: true})
            .recordVisible === true
    return Array.from(found.results || []).flatMap(({entityType, key, id, title}) => {
        const [recordEntityName, kind] = FILED[entityType] || []
        const recordId = Object.values(key || {})[0] || id
        if (!recordEntityName || !sees(recordEntityName, recordId)) return []
        return [{value: recordEntityName + "|" + recordId, label: `${L(kind)} · ${title}`, recordEntityName, recordId}]
    })
}
function lookup(p) {
    if (p.operation === "search") return {recordList: [], card: null, optionList: searchRecords(p.text)}
    return call("ironstone.comms.ChatServices.get#RecordLookup", p)
}
// create-from: a task of the person's own, or an event in their own calendar, from a message of a chat
const MADE = {task: "The task is made", event: "The event is made"}
function createFrom({kind, chatRoomId, eventSeq}) {
    if (!MADE[kind] || !chatRoomId || eventSeq == null)
        return (ec.message.addError(L("A message of a chat becomes a task or an event")), {})
    const made = call("mantle.party.CommunicationServices.create#RecordFromChatMessage", {chatRoomId, eventSeq, recordKind: kind})
    if (ec.message.hasError()) return {}
    const {recordEntityName, recordId, roomRecordLinked} = made
    const {path} = ec.resource.script("component://mr-boss/service/ironstone/shared/AppPaths.js")
    return {
        recordEntityName,
        recordId,
        roomRecordLinked: !!roomRecordLinked,
        url: path(kind, {workEffortId: recordId}),
        message: L(MADE[kind])
    }
}

// ----- people to write to and to call -----
// Of parties that a find of this request answers ({partyId, ...}), those that are the person's contacts, the household's, or its people
const known = parties => {
    const kinds = contacts().kindsOf(parties)
    return parties.filter(party => kinds.has(party.partyId))
}
const PARTY = "mantle.party.PartyDetail"
const nameOf = party => party.organizationName || [party.firstName, party.lastName].filter(Boolean).join(" ")
const FIELDS = "partyId,partyTypeEnumId,firstName,lastName,organizationName,ownerPartyId,privateOwnerUserId"
const MOST = 200 // of those with the term in their name or an address, by name
// Those with an email address, by their name or by the address, as they show it there (PersonPrivacy.js)
function withEmail(term, limit) {
    const {shownContacts} = ec.resource.script("component://mr-mantle/service/mantle/party/PersonPrivacy.js")
    const factory = ec.entity.conditionFactory
    const has = (field, part) => factory.makeCondition(field, "contains", part, false, true)
    const named = term.split(/\s+/).map(part =>
        factory.makeCondition(
            ["firstName", "lastName", "organizationName"].map(field => has(field, part)),
            "or"
        )
    )
    // looked for among those that can be known here, not behind everybody of the server with such an address
    const home = households.mode()?.householdPartyId
    const ofHome = home
        ? [...households.peopleOf(home, true), ...rows("mantle.party.Party", {ownerPartyId: home}).map(party => party.partyId)]
        : []
    const near = unique([...ownContacts(), ...ofHome])
    const byAddress = near.length
        ? Array.from(addressesOf().condition("partyId", "in", near).condition(has("infoString", term)).list(), row => row.partyId)
        : []
    const asked = [factory.makeCondition(named, "and")]
    if (byAddress.length) asked.push(factory.makeCondition("partyId", "in", unique(byAddress)))
    // under the filters of the request, with authorization on: one's own, the household's and its people
    const query = ec.entity
        .find(PARTY)
        .condition(factory.makeCondition(asked, "or"))
        .condition(factory.makeCondition("disabled", "not-equals", "Y", true))
        .orderBy("^firstName,^lastName,^organizationName,partyId")
    const people = known(Array.from(query.selectField(FIELDS).limit(MOST).list()))
    if (!people.length) return []
    const mechs = addressesOf()
        .condition(
            "partyId",
            "in",
            Array.from(people, party => party.partyId)
        )
        .orderBy("partyId,fromDate")
    const addresses = Map.groupBy(Array.from(shownContacts(mechs.list())), row => row.partyId)
    // an address that is not shown finds nobody
    const holds = (value, part) => String(value).toLowerCase().includes(part.toLowerCase())
    const isAsked = party =>
        term.split(/\s+/).every(part => holds(nameOf(party), part)) ||
        addresses.get(party.partyId).some(row => holds(row.infoString, term))
    return people
        .filter(party => addresses.has(party.partyId) && isAsked(party))
        .sort((a, b) => nameOf(a).localeCompare(nameOf(b)))
        .slice(0, limit)
        .map(party => ({
            itemId: "party:" + party.partyId,
            kind: party.partyTypeEnumId === "PtyOrganization" ? "organization" : "person",
            name: nameOf(party),
            emailList: unique(addresses.get(party.partyId).map(row => row.infoString)).map(address => ({address}))
        }))
}
const partyIdOf = ({itemId}) => String(itemId).replace(/^party:/, "")
function knownOf(partyIds) {
    const rows = rowsIn("mantle.party.Party", "partyId", unique(partyIds))
    return new Set(known(rows).map(party => party.partyId))
}
// recipient-source: with phone numbers for the dialer, as BOSS finds them, and with email addresses for a mail
function recipients({text: asked, kinds, limit}) {
    const term = text(asked)
    const isMail = /\bemail\b/.test(String(kinds || ""))
    const max = Math.max(1, Math.min(Number(limit) || 10, 25))
    if (term.length < 2 || !ec.user.userId) return {recipientList: [], recipientListCount: 0}
    const inBoss = () =>
        call("ironstone.comms.ComposeServices.get#RecipientSource", {text: term, kinds, limit: max}).recipientList
    const ours = list => {
        const ids = knownOf(list.map(partyIdOf))
        return list.filter(row => ids.has(partyIdOf(row)))
    }
    const recipientList = isMail ? withEmail(term, max) : ours(Array.from(inBoss() || []))
    return {recipientList, recipientListCount: recipientList.length}
}
// call-context: who calls, of the same people, and no record of theirs
function callContext({number, address}) {
    const list = Array.from(call("ironstone.comms.ComposeServices.get#CallContext", {number, address}).contactList || [])
    const ours = knownOf(list.map(row => row.partyId))
    return {contactList: list.filter(row => ours.has(row.partyId)), recordList: []}
}

;({suiteOfRoom, targets, lookup, createFrom, recipients, callContext})
