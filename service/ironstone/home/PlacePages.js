// The pages of Home & Auto's places as they read (plan/design-home-auto.md §5.3): the tree of homes and rooms, one place with its tabs, its forms, and what a
// button does. Mantle's mantle.facility.PlaceServices says who sees and who changes a place, at every call again; nothing here decides it. CC0 plus patent grant.
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {text, textOrNull} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const calls = ec.resource.script("component://framework/service/org/moqui/admin/AdminCalls.js")
const zones = ec.resource.script("component://mr-mantle/service/mantle/party/TimeZones.js")
const routes = () => ec.resource.script("component://mr-mantle/service/mantle/record/RecordRoutes.js")
const Chores = () => ec.resource.script("component://mr-home/service/ironstone/home/Chores.js")
const PLACES = "mantle.facility.PlaceServices."
const BELONGINGS = "mantle.product.BelongingServices."
const AUTO = "ironstone.home.HomeAutoServices."
const L = words => ec.l10n.localize(words)
const says = (words, values = {}) => ec.resource.expand(words, "", values)
const call = (name, parameters = {}) => ec.service.sync().name(name).parameters(parameters).call() || {}
const list = value => Array.from(value || [])
const capabilities = () => list(ec.context.get("capabilities"))
const hasApp = appKey => list(ec.context.get("householdContext")?.apps).includes(appKey)
// One part of a page: {out, failure}. A part that fails says so in a line, and the others are there
const part = (name, parameters) => calls.read(name, parameters, L("This part cannot be shown now."))
// The household of the page, which every call names: a page of one household asks nothing of another
const ofPage = (more = {}) => ({organizationPartyId: ec.context.get("householdPartyId"), ...more})

// ===== words =====
const counted = (count, [none, one, many]) => (!count ? none && L(none) : count === 1 ? L(one) : says(many, {count}))
const THINGS = [null, "1 thing", "${count} things"]
const BOXES = [null, "1 box", "${count} boxes"]
const ROOMS = [null, "1 room or other place in it", "${count} rooms and other places in it"]
// What is at a place and in the places in it: "12 things, 3 boxes", or null
const countsText = ({thingCount, boxCount}) =>
    [counted(thingCount, THINGS), counted(boxCount, BOXES)].filter(Boolean).join(", ") || null
const geoName = geoId => (geoId ? lib.find("moqui.basic.Geo", {geoId}).useCache(true).one()?.geoName || geoId : "")
const addressText = address =>
    address
        ? [
              [address.address1, address.unitNumber],
              [address.city, geoName(address.stateProvinceGeoId), address.postalCode],
              [geoName(address.countryGeoId)]
          ]
              .map(parts => parts.filter(Boolean).join(" "))
              .filter(Boolean)
              .join(", ")
        : ""
const todayHere = () => Chores().todayIn(ec.context.get("householdPartyId"))
const dayText = (day, today) => (day ? Chores().pastText(day, today) : "")

// ===== the tree =====
// A place named as its kind, such as Home or Garage, says it once
const kindBeside = ({placeName, kindText}) => (text(kindText).toLowerCase() === text(placeName).toLowerCase() ? null : kindText)
const rowOf = (row, names) => ({
    ...row,
    kindText: kindBeside(row),
    inText: names.get(row.parentFacilityId) || null,
    thingsText: countsText(row),
    stateText: row.isClosed ? L("Closed##Place") : null
})
// {placeList, closedCount, mayEdit, failure}; rows as find#Places has them, with childCount for the tree
function tree({withClosed} = {}) {
    const {out, failure} = part(PLACES + "find#Places", ofPage({withClosed: withClosed ? "Y" : null}))
    const rows = list(out?.placeList)
    const names = new Map(rows.map(row => [row.facilityId, row.placeName]))
    const children = new Map()
    for (const {parentFacilityId} of rows) children.set(parentFacilityId, (children.get(parentFacilityId) || 0) + 1)
    return {
        failure,
        placeList: rows.map(row => ({...rowOf(row, names), childCount: children.get(row.facilityId) || 0})),
        kindList: list(out?.kindList),
        closedCount: out?.closedCount || 0,
        mayEdit: out?.mayEdit === true
    }
}
// One level of it, for a branch that is opened
const treeLevel = ({parentFacilityId, withClosed}) =>
    tree({withClosed}).placeList.filter(row => (row.parentFacilityId || "") === text(parentFacilityId))

// ===== Home =====
// The homes and the other places that are in none
function homes() {
    const {failure, placeList, mayEdit} = tree()
    const top = placeList.filter(row => !row.depth)
    const isBare =
        !failure &&
        top.length === 1 &&
        top[0].kindEnumId === "FcTpHome" &&
        !top[0].childCount &&
        !top[0].thingCount &&
        !top[0].boxCount
    return {
        failure,
        placeList: top.map(row => ({...row, roomsText: counted(row.childCount, ROOMS)})),
        mayEdit,
        isBare,
        home: top[0] || null,
        isEmpty: !failure && !top.length
    }
}
// What kind a thing is, in the words of a home: a car is no passenger vehicle there
const kindText = ({classEnumId, kindText: words}) => (classEnumId === "AsClsPassengerVeh" ? L("Car") : words)
// The last few belongings, each with its place
function recent() {
    const {out, failure} = part(BELONGINGS + "find#Belongings", ofPage({orderByField: "-receivedDate", pageSize: 5}))
    const today = todayHere()
    return {failure, thingList: list(out?.belongingList).map(row => ({...whereOf(row), addedText: dayText(row.addedDay, today)}))}
}
const whereOf = ({assetId, assetName, facilityId, placeName, containerId, boxName}) => ({
    ...{assetId, assetName, facilityId, placeName, containerId, boxName}
})

// ===== one place =====
// {place, aboveList, roomList, ...} with words, for the page and each of its tabs; or {failure}
function placeOf(facilityId) {
    const {out, failure} = part(PLACES + "get#Place", ofPage({facilityId}))
    if (!out?.place) return {failure: failure || L("That is not available")}
    const {place} = out
    const names = new Map([[place.facilityId, place.placeName]])
    const aboveList = list(out.aboveList)
    const rooms = list(out.roomList).map(row => rowOf(row, names))
    const chores = list(out.openList).filter(({kind}) => kind === "chore")
    return {
        place,
        aboveList,
        whereText: [
            kindBeside(place),
            aboveList.length ? says("in ${place}##Place", {place: aboveList.map(row => row.placeName).join(", ")}) : null
        ]
            .filter(Boolean)
            .join(" · "),
        isTop: !aboveList.length,
        roomList: rooms,
        mayEdit: out.mayEdit && !place.isClosed,
        mayReopen: out.mayEdit && place.isClosed && !aboveList.some(row => row.isClosed),
        closedAbove: place.isClosed
            ? aboveList
                  .filter(row => row.isClosed)
                  .map(row => row.placeName)
                  .pop() || null
            : null,
        // the chores have a tab once there is one, for who has Chores
        showsChores: hasApp("Chores") && capabilities().includes("CHORE_VIEW") && chores.length > 0,
        ...repairsOfPage(),
        closing: closingText(place, out.closingCount, chores)
    }
}
// Whether the page of a place or a thing has its repairs, for who sees some of them or may report one
function repairsOfPage() {
    const {mayReport, seesAny} = ec.resource.script("component://mr-home/service/ironstone/home/RepairPages.js").mayHere()
    return {mayReport, showsRepairs: seesAny}
}
// What closing a place means, before it is done: one line for each thing that stays or goes on
function closingText({thingCount, boxCount}, closingCount, chores) {
    const inside = countsText({thingCount, boxCount})
    return [
        L("Nothing is deleted. It leaves the lists of places, and nothing new is put there. You can open it again."),
        closingCount
            ? counted(closingCount, [null, "1 place in it is closed with it.", "${count} places in it are closed with it."])
            : null,
        inside ? says("What is there stays listed there until somebody moves it: ${things}", {things: inside}) : null,
        chores.length
            ? says("Its chores go on until somebody ends them: ${names}", {names: chores.map(row => row.name).join(", ")})
            : null
    ].filter(Boolean)
}
// Here: the things and boxes at the place and in those in it
function thingsAt(facilityId, {pageIndex} = {}) {
    const things = part(BELONGINGS + "find#Belongings", ofPage({facilityId, pageIndex, pageSize: 20}))
    const boxes = part(BELONGINGS + "find#Boxes", ofPage({facilityId, pageSize: 100}))
    const {belongingList, ...paging} = things.out || {}
    const pages = Object.fromEntries(
        Object.entries(paging).filter(([name]) => name.startsWith("belongingListPage") || name === "belongingListCount")
    )
    return {
        failure: things.failure || boxes.failure,
        mayAddThings: things.out?.mayEdit === true,
        ...Object.fromEntries(Object.entries(pages).map(([name, value]) => [name.replace("belongingList", "thingList"), value])),
        thingList: list(belongingList).map(row => ({...whereOf(row), kindText: kindText(row)})),
        boxList: list(boxes.out?.boxList).map(row => ({
            containerId: row.containerId,
            boxLabel: row.boxLabel,
            placeName: row.placeName,
            thingsText: counted(row.thingCount, THINGS) || L("Empty##Box")
        }))
    }
}
// The chores for the place and for those in it, as All chores lists them
const choresAt = facilityId => choresOf({facilityId})
// Those of a place (facilityId) or of a thing (assetId)
function choresOf({facilityId, assetId}) {
    const today = todayHere()
    const {out, failure} = part("mantle.work.ChoreServices.find#Chores", ofPage({facilityId, assetId, pageNoLimit: "true"}))
    const chores = Chores()
    return {
        failure,
        choreList: list(out?.choreList)
            .filter(row => row.statusId !== "ChoreEnded")
            .map(row => ({
                choreId: row.choreId,
                choreName: row.choreName,
                placeName: facilityId && row.facilityId === facilityId ? null : row.placeName,
                revision: row.revision,
                mayEdit: row.mayEdit === true,
                whenText: chores.scheduleText(row),
                nextText: row.next ? chores.dueText(row.next, today) || L("Any time") : null
            }))
    }
}
// Details: what one has to know when something breaks, first
function detailsOf({place, aboveList, isTop, mayEdit}) {
    const {facilityId} = place
    const contacts = part(AUTO + "find#PlaceContacts", ofPage({facilityId}))
    const notes = [
        {placeName: null, notes: place.shutOffNotes},
        ...aboveList.map(row => ({placeName: row.placeName, notes: row.shutOffNotes}))
    ]
    return {
        noteList: notes.filter(row => row.notes),
        failure: contacts.failure,
        contactList: list(contacts.out?.contactList).map(row => ({
            ...row,
            url: routes().page("page.contact", {partyId: row.partyId})?.url || null,
            phoneUrl: row.phoneNumber ? "tel:" + row.phoneNumber.replace(/[^\d+]/g, "") : null,
            mailUrl: row.emailAddress ? "mailto:" + encodeURIComponent(row.emailAddress).replace(/%40/g, "@") : null,
            // what the place is in has its own on its own page
            isHere: !row.placeName
        })),
        addressText: addressText(place.address),
        map: ec.resource.script("component://mr-home/service/ironstone/home/HomeAuto.js").mapOf("facility", {facilityId}),
        // a place in another goes by the address and the time zone of that one
        mayAddress: mayEdit && isTop,
        mayTakeHouseholds: mayEdit && isTop && !place.address && hasHouseholdAddress()
    }
}
const hasHouseholdAddress = () => !!part("mantle.party.HouseholdServices.get#Household", ofPage()).out?.household?.address

// ===== History =====
const atText = at => [at?.boxName, at?.placeName].filter(Boolean).join(" · ") || null
const nameOf = row => row.assetName || row.boxName || ""
const doneOf = (words, {of, who}) => [of, words, who ? says("by ${name}##Repair", {name: who}) : null].filter(Boolean).join(" · ")
const Words = () => ec.resource.script("component://mr-home/service/ironstone/home/VehicleWords.js")
// What happened, by its kind. One that is not here is passed over, as later phases add more
const HAPPENED = {
    added: row => says("${name} was added", {name: nameOf(row)}),
    moved: row => {
        const [from, to] = [atText(row.from), atText(row.to)]
        const values = {name: nameOf(row), from, to}
        if (from && to) return says("${name} was moved from ${from} to ${to}", values)
        if (to) return says("${name} was put at ${to}", values)
        return from ? says("${name} was taken from ${from}", values) : says("${name} was moved", values)
    },
    retired: row => says("${name} is no longer the household's: ${reason}", {name: nameOf(row), reason: row.endReasonText || ""}),
    repair: row => {
        const said =
            {MoutNotRepaired: "${name}: not fixed", MoutNoFault: "${name}: nothing was wrong"}[row.outcomeEnumId] ||
            "${name}: fixed"
        return doneOf(says(said, {name: row.repairName}), {of: row.ofName, who: row.doneByName})
    },
    care: row => doneOf(row.repairName, {of: row.ofName, who: row.doneByName}),
    // what somebody read by itself: with fuel and at a repair it is told there
    reading: row => {
        const values = {meter: row.meterText || L("Meter"), value: Words().amountText(row.meterValue, row.meterUomId)}
        return [says("${meter}: ${value}##Reading", values), row.reasonText].filter(Boolean).join(" · ")
    },
    fuel: row => {
        const values = {fuel: row.energyText, amount: Words().amountText(row.quantity, row.quantityUomId)}
        const at = row.meterValue == null ? null : Words().amountText(row.meterValue, row.meterUomId)
        return [says("${fuel}: ${amount}", values), row.isFull ? L("Full") : null, at].filter(Boolean).join(" · ")
    },
    paper: (row, today) => {
        const paper = row.description || row.kindText
        const until = row.thruDay ? says("Until ${day}", {day: Chores().dateText(row.thruDay, today)}) : null
        const said = says(row.isRenewal ? "${paper} was renewed" : "${paper} was written down", {paper})
        return [said, row.registrationNumber, row.providerName, until].filter(Boolean).join(" · ")
    },
    restored: row => says("${name} is the household's again", {name: nameOf(row)}),
    chore: row =>
        row.doneByName
            ? says("${chore} was done by ${name}", {chore: row.choreName, name: row.doneByName})
            : says("${chore} was done", {chore: row.choreName}),
    // told to who may see what things cost, and to nobody else
    price: row => {
        const price = (amount, uomId) => (amount == null ? null : ec.l10n.formatCurrency(amount, uomId))
        const [from, to] = [price(row.fromAmount, row.fromUomId), price(row.toAmount, row.toUomId)]
        if (from && to) return says("What it cost was changed from ${from} to ${to}", {from, to})
        return to ? says("It is noted that it cost ${price}", {price: to}) : L("What it cost was taken out")
    }
}
function historyOf(facilityId, cursor) {
    const today = todayHere()
    const {out, failure} = part(BELONGINGS + "get#FacilityHistory", ofPage({facilityId, cursor: textOrNull(cursor)}))
    return {failure, nextCursor: out?.nextCursor || null, historyList: happened(out?.historyList, today)}
}
const happened = (rows, today) =>
    list(rows)
        .filter(row => HAPPENED[row.kind])
        .map(row => ({entryId: row.entryId, dayText: dayText(row.day, today), whatText: HAPPENED[row.kind](row, today)}))

// ===== the forms =====
// EditPlace. facilityId: one that is there; parentFacilityId: where a new one starts
function formOf({facilityId, parentFacilityId}) {
    const {failure, placeList, kindList, mayEdit} = tree()
    if (failure || !mayEdit) return {failure: failure || L("You may not change the household's places")}
    const found = text(facilityId) ? part(PLACES + "get#Place", ofPage({facilityId})) : null
    if (found && (!found.out?.place || found.out.place.isClosed)) return {failure: found.failure || L("That is not available")}
    const place = found?.out?.place
    // not in itself, nor in what is in it
    const within = new Set(place ? [place.facilityId] : [])
    for (const row of placeList) if (within.has(row.parentFacilityId)) within.add(row.facilityId)
    const isThere = id => placeList.some(row => row.facilityId === id)
    // most of what is added is a room of the one home
    const tops = placeList.filter(row => !row.depth)
    const only = tops.length === 1 ? tops[0].facilityId : ""
    const wanted = place ? place.parentFacilityId : text(parentFacilityId) || only
    return {
        kindOptions: kindList.map(row => ({key: row.kindEnumId, text: row.kindText})),
        parentOptions: placeList
            .filter(row => !within.has(row.facilityId))
            .map(row => ({key: row.facilityId, text: pathOf(row, placeList)})),
        zoneList: ec.l10n.getAvailableTimeZones(),
        values: {
            facilityId: place?.facilityId || "",
            placeName: place?.placeName || "",
            kindEnumId: place ? place.kindEnumId : isThere(wanted) ? "FcTpRoom" : "FcTpHome",
            parentFacilityId: isThere(wanted) ? wanted : "",
            timeZone:
                place?.timeZone ||
                zones.knownOrganizationZone(ec.context.get("householdPartyId")) ||
                ec.context.get("householdContext")?.timeZone ||
                "",
            comments: place?.comments || "",
            expectedRevision: place?.revision || "",
            pageOperationKey: ec.user.randomString(24)
        }
    }
}
// "Home · Kitchen", as two homes may have a kitchen each
function pathOf(row, placeList) {
    const names = []
    for (let at = row; at && names.length < 12; at = placeList.find(each => each.facilityId === at.parentFacilityId))
        names.unshift(at.placeName)
    return names.join(" · ")
}
// What the page sent once more with the same key makes nothing new
const keyOf = (pageOperationKey, values) =>
    text(pageOperationKey) ? ec.resource.digestText(text(pageOperationKey) + JSON.stringify(values), "sha256").slice(0, 40) : null
// Where a move or another address took away what somebody had chosen on the map, of this or of what goes with it, it is said after what was saved
function tellPoints(out) {
    if (Number(out?.endedPointCount) > 0 && !ec.message.hasError())
        ec.message.addMessage(
            L("What was chosen on the map for the old place or address is removed. Choose it again there if you need it."),
            "info"
        )
}
function save({facilityId, expectedRevision, pageOperationKey, placeName, kindEnumId, parentFacilityId, timeZone, comments}) {
    const fields = {
        placeName,
        kindEnumId,
        parentFacilityId: text(parentFacilityId),
        comments: text(comments),
        ...(text(parentFacilityId) ? {} : {timeZone})
    }
    const which = text(facilityId) ? {facilityId, expectedRevision} : {operationKey: keyOf(pageOperationKey, fields)}
    const out = call(PLACES + "store#Place", ofPage({...which, ...fields}))
    if (!ec.message.hasError())
        ec.message.addMessage(text(facilityId) ? L("Saved") : says("${place} is added", {place: text(placeName)}), "success")
    tellPoints(out)
    return out.facilityId || null
}
// The rooms that a form offers, each with its kind; a home may have any of them by another name too
const ROOMS_OFFERED = [
    ["Kitchen", "FcTpRoom"],
    ["Bathroom", "FcTpRoom"],
    ["Bedroom", "FcTpRoom"],
    ["Living room", "FcTpRoom"],
    ["Garage", "FcTpGarage"],
    ["Yard##Place", "FcTpYard"]
]
const keyOfRoom = words => words.split("##")[0]
function roomsForm(facilityId) {
    const page = placeOf(facilityId)
    if (!page.mayEdit) return {failure: page.failure || L("You may not change the household's places")}
    const plain = name => text(name).toLowerCase()
    const there = new Set(page.roomList.filter(row => !row.isClosed).map(row => plain(row.placeName)))
    return {
        placeName: page.place.placeName,
        offered: ROOMS_OFFERED.map(([words]) => ({key: keyOfRoom(words), text: L(words)})).filter(
            ({text: name}) => !there.has(plain(name))
        ),
        values: {facilityId, pageOperationKey: ec.user.randomString(24)}
    }
}
function addRooms({facilityId, pageOperationKey, roomKeys, otherNames}) {
    const offered = new Map(ROOMS_OFFERED.map(([words, kindEnumId]) => [keyOfRoom(words), {placeName: L(words), kindEnumId}]))
    const chosen = list(Array.isArray(roomKeys) ? roomKeys : text(roomKeys).split(","))
        .map(text)
        .filter(key => offered.has(key))
        .map(key => offered.get(key))
    const others = text(otherNames)
        .split(/[\n,;，、；]/)
        .map(text)
        .filter(Boolean)
        .map(placeName => ({placeName}))
    const placeList = chosen.concat(others)
    const out = call(
        PLACES + "add#Places",
        ofPage({parentFacilityId: facilityId, placeList, operationKey: keyOf(pageOperationKey, placeList)})
    )
    if (ec.message.hasError()) return
    const names = rows => rows.map(row => row.placeName).join(", ")
    const [added, there] = [list(out.addedList), list(out.thereList)]
    if (added.length) ec.message.addMessage(says("Added: ${names}", {names: names(added)}), "success")
    if (there.length) ec.message.addMessage(says("There already: ${names}", {names: names(there)}), "info")
}
// close or reopen, by the revision that the page has
function act(verb, {facilityId, expectedRevision}) {
    const {isChanged, message} = call(PLACES + verb + "#Place", ofPage({facilityId, expectedRevision}))
    if (ec.message.hasError()) return
    if (message) ec.message.addMessage(message, "info")
    else if (isChanged) ec.message.addMessage(L(verb === "close" ? "It is closed" : "It is open again"), "success")
}

;({
    ...{
        tree,
        treeLevel,
        homes,
        recent,
        placeOf,
        thingsAt,
        choresAt,
        detailsOf,
        historyOf,
        formOf,
        save,
        roomsForm,
        addRooms,
        act,
        tellPoints
    },
    // for the pages of the belongings (BelongingPages.js)
    ...{
        says,
        call,
        list,
        hasApp,
        capabilities,
        part,
        ofPage,
        counted,
        THINGS,
        todayHere,
        dayText,
        pathOf,
        choresOf,
        happened,
        repairsOfPage,
        kindText
    }
})
