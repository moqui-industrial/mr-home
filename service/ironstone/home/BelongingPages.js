// The pages of Home & Auto's belongings and boxes as they read (plan/design-home-auto.md §6.5): the list, one thing with its tabs, one box, the forms, and what
// a button does. Mantle's mantle.product.BelongingServices says who sees and who changes them, and who is told a price, at every call again; nothing here decides
// it, and a price that an answer has not is nowhere on a page. CC0 plus patent grant.
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const {text, textOrNull, unique} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const households = ec.resource.script("component://mr-mantle/service/mantle/party/Households.js")
const pages = ec.resource.script("component://mr-home/service/ironstone/home/PlacePages.js")
const {says, call, list, hasApp, capabilities, part, ofPage, counted, THINGS, todayHere, dayText, pathOf, tellPoints} = pages
const {plain} = ec.resource.script("component://mr-home/service/ironstone/home/TypedNumbers.js")
const meters = () => ec.resource.script("component://mr-mantle/service/mantle/product/BelongingMeters.js")
const BELONGINGS = "mantle.product.BelongingServices."
const CHORES = "mantle.work.ChoreServices."
const L = words => ec.l10n.localize(words)
const Chores = () => ec.resource.script("component://mr-home/service/ironstone/home/Chores.js")
const here = () => ec.context.get("householdPartyId")
const tell = (words, type = "success") => ec.message.addMessage(words, type)
// What a list field sends: a List, or one text with commas
const idsOf = value => unique(list(Array.isArray(value) ? value : text(value).split(",")).map(text))
const pagingOf = (out, from, to) =>
    Object.fromEntries(
        Object.entries(out || {})
            .filter(([name]) => name.startsWith(from + "Page") || name === from + "Count")
            .map(([name, value]) => [name.replace(from, to), value])
    )

// What read() answers, without its list: name and what begins with it are variables of the screen of their own. What an expression of a row reads is made anew for each
// row, so a list in there made the file of two thousand things take seconds for each thousand
function withoutList(name, read) {
    const entries = Object.entries(read(api))
    ec.context.putAll(Object.fromEntries(entries.filter(([key]) => key.startsWith(name))))
    return Object.fromEntries(entries.filter(([key]) => !key.startsWith(name)))
}

// ===== words =====
const numberText = value => (value == null ? "" : String(value))
const priceText = (amount, uomId) => (amount == null ? null : ec.l10n.formatCurrency(amount, uomId))
const whereText = ({placeName, boxName}) => [placeName, boxName].filter(Boolean).join(" · ")
function warrantyText(row, today) {
    const day = row.warrantyThruDate
    if (!day) return row.isWarrantyForLife ? L("For life") : null
    return says(day < today ? "It ended on ${day}##Warranty" : "Until ${day}", {day: Chores().dateText(day, today)})
}
const photoText = name => says("Photo of ${name}", {name})
const withPhoto = (row, name) => ({...row, photoText: photoText(name)})
// "Sold · Yesterday · to Ann"
const goneText = ({endReasonText, endedDay, endedToName}, today) =>
    [endReasonText, dayText(endedDay, today), endedToName ? says("to ${name}##Belonging", {name: endedToName}) : null]
        .filter(Boolean)
        .join(" · ")

// ===== what there is to choose =====
// The kinds that are vehicles, the household's own and those of the list that businesses have
const vehicleKinds = () => Object.keys(meters().VEHICLES)
// The household's own kinds and the vehicles, and the one that a thing has, which a business's list may have given it
function kindOptions(...classEnumIds) {
    const kinds = list(
        ec.entity
            .find("moqui.basic.Enumeration")
            .condition("enumTypeId", "HomeAssetClass")
            .orderBy("sequenceNum,description")
            .useCache(true)
            .list()
    ).map(({enumId}) => enumId)
    return kindsNamed(unique(vehicleKinds().concat(kinds, classEnumIds)))
}
const kindsNamed = enumIds =>
    enumIds
        .map(key => ({key, text: lib.find("moqui.basic.Enumeration", {enumId: key}).useCache(true).one()?.description}))
        .filter(row => row.text)
        .map(({key, text: words}) => ({key, text: pages.kindText({classEnumId: key, kindText: L(words)})}))
function peopleOptions() {
    const ids = households.peopleOf(here())
    const names = lib.partyNames(ids)
    return ids.map(key => ({key, text: names[key] || L("Somebody")})).sort((a, b) => a.text.localeCompare(b.text))
}
const FEW = 30
const boxText = ({boxNumber, boxName}) =>
    boxName ? says("${number} · ${name}", {number: boxNumber, name: boxName}) : says("Box ${number}", {number: boxNumber})
const thingText = row => [row.assetName, whereText(row)].filter(Boolean).join(" – ")
const thingsBy = parameters =>
    list(part(BELONGINGS + "find#Belongings", ofPage({pageSize: FEW, ...parameters})).out?.belongingList)
const boxesBy = parameters => list(part(BELONGINGS + "find#Boxes", ofPage({pageSize: FEW, ...parameters})).out?.boxList)
const CHOICES = {
    place({term}) {
        const words = text(term).toLowerCase().split(/\s+/)
        const {placeList} = pages.tree()
        return placeList
            .map(row => ({value: row.facilityId, label: pathOf(row, placeList)}))
            .filter(({label}) => words.every(word => label.toLowerCase().includes(word)))
            .slice(0, FEW)
    },
    box: ({term, atFacilityId}) =>
        boxesBy({text: term, facilityId: textOrNull(atFacilityId)}).map(row => ({
            value: row.containerId,
            label: [boxText(row), text(atFacilityId) ? null : row.placeName].filter(Boolean).join(" – ")
        })),
    // isOutOf: a box, for what is not in it yet; exceptId: the thing itself
    thing: ({term, exceptId, isOutOf}) =>
        thingsBy({text: term, exceptAssetId: textOrNull(exceptId), exceptContainerId: textOrNull(isOutOf)}).map(row => ({
            value: row.assetId,
            label: thingText(row)
        }))
}
// The one that is chosen, for its name: also one that could not be chosen now
const CHOSEN = {
    place: facilityId => {
        const {placeList} = pages.tree({withClosed: true})
        const row = placeList.find(each => each.facilityId === facilityId)
        return row && {value: facilityId, label: pathOf(row, placeList)}
    },
    box: containerId => boxesBy({containerId}).map(row => ({value: containerId, label: boxText(row)}))[0],
    thing: assetId => {
        const row = part(BELONGINGS + "get#Belonging", ofPage({assetId})).out?.belonging
        return row && {value: assetId, label: thingText(row)}
    }
}
// What a drop-down that searches asks: [{value, label}], never all there are
function choices(asked) {
    const choice = text(asked.choice)
    if (!Object.hasOwn(CHOICES, choice)) return []
    const found = CHOICES[choice](asked)
    const selected = idsOf(asked.selected)
        .slice(0, FEW)
        .filter(id => !found.some(({value}) => value === id))
    return found.concat(selected.map(CHOSEN[choice]).filter(Boolean))
}
const chosen = (choice, id) => {
    const row = text(id) ? CHOSEN[choice](text(id)) : null
    return row ? [{key: row.value, text: row.label}] : []
}

// ===== the list =====
const FILTERS = ["classEnumId", "facilityId", "containerId", "whosePartyId"]
function find(asked) {
    const today = todayHere()
    const gone = asked.isGone === "Y" ? "Y" : null
    const isGrid = asked.view === "photos" && !asked.isFile
    const {out, failure} = part(
        BELONGINGS + "find#Belongings",
        ofPage({
            text: textOrNull(asked.words),
            ...Object.fromEntries(FILTERS.map(name => [name, textOrNull(asked[name])])),
            isGone: gone,
            orderByField: textOrNull(asked.orderByField) || (gone ? "-actualEndOfLife" : null),
            pageIndex: asked.pageIndex,
            pageSize: asked.pageSize,
            pageNoLimit: ec.context.get("pageNoLimit")
        })
    )
    const rows = list(out?.belongingList)
    return {
        failure,
        ...pagingOf(out, "belongingList", "thingList"),
        thingList: rows.map(row =>
            withPhoto(
                {...row, kindText: pages.kindText(row), ...(asked.isFile ? inFile(row) : onPage(row, today))},
                row.assetName
            )
        ),
        // what the page was read as, for what is done to several of them
        thingListRevisions: JSON.stringify(Object.fromEntries(rows.map(row => [row.assetId, row.revision]))),
        seesValue: out?.seesValue === true,
        mayEdit: out?.mayEdit === true,
        isGrid,
        isFiltered: !!text(asked.words) || !!gone || FILTERS.some(name => text(asked[name])),
        ...filterChoices(asked, gone)
    }
}
// The choices of the find form, with the names of those that are chosen, which the page says beside the list too: they are under More
function filterChoices(asked, gone) {
    const options = {
        classEnumId: kindOptions(textOrNull(asked.classEnumId)),
        facilityId: chosen("place", asked.facilityId),
        containerId: chosen("box", asked.containerId),
        whosePartyId: peopleOptions()
    }
    const named = FILTERS.map(name => options[name].find(({key}) => key === text(asked[name]))?.text)
    return {
        kindOptions: options.classEnumId,
        placeOptions: options.facilityId,
        boxOptions: options.containerId,
        peopleOptions: options.whosePartyId,
        filterText: [gone ? L("No longer ours") : null, ...named].filter(Boolean).join(" · ")
    }
}
const onPage = (row, today) => ({
    whereText: whereText(row),
    warrantyText: warrantyText(row, today),
    goneText: row.isGone ? goneText(row, today) : null
})
// a day is a date there, and a price a number beside its currency
const inFile = row => ({
    whereText: whereText(row),
    warrantyText: row.warrantyThruDate || (row.isWarrantyForLife ? L("For life") : null),
    goneText: [row.endReasonText, row.endedDay, row.endedToName].filter(Boolean).join(", ")
})

// ===== one thing =====
function thingOf(assetId) {
    const {out, failure} = part(BELONGINGS + "get#Belonging", ofPage({assetId}))
    if (!out?.belonging) return {failure: failure || L("That is not available")}
    const today = todayHere()
    const thing = out.belonging
    const mayEdit = out.mayEdit && !thing.isGone
    const chores = list(out.openList).filter(({kind}) => kind === "chore")
    const seesChores = hasApp("Chores") && capabilities().includes("CHORE_VIEW")
    return {
        thing,
        parent: out.parent || null,
        partList: list(out.partList).filter(row => !row.isGone),
        photoList: list(out.photoList)
            .slice(0, 12)
            .map(row => withPhoto({...row, assetId}, thing.assetName)),
        morePhotos: list(out.photoList).length > 12,
        kindText: [pages.kindText(thing), [thing.manufacturerName, thing.modelName].filter(Boolean).join(" ")]
            .filter(Boolean)
            .join(" · "),
        goneText: thing.isGone ? goneText(thing, today) : null,
        seesValue: out.seesValue === true,
        newPriceUomId: out.newPriceUomId || null,
        mayEdit,
        mayRestore: out.mayEdit && thing.isGone,
        mayAddChore:
            !thing.isGone && seesChores && ec.context.get("experience") !== "guest" && capabilities().includes("CHORE_DO"),
        showsChores: seesChores && chores.length > 0,
        // of a vehicle they have a tab always
        hasPapers:
            !thing.isVehicle && lib.find("mantle.product.maintenance.AssetRegistration", {assetId}).useCache(false).count() > 0,
        ...pages.repairsOfPage(),
        isBroken:
            !thing.isGone && ec.resource.script("component://mr-home/service/ironstone/home/RepairPages.js").isBroken(assetId),
        // what goes on about one that has left, each to its page for who has Chores
        openList: thing.isGone && seesChores ? chores : [],
        openRepairs: list(out.openList)
            .filter(({kind}) => ["repair", "report"].includes(kind))
            .map(({kind, recordId, name}) => ({
                name,
                ids: kind === "repair" ? {workEffortId: recordId, requestId: null} : {requestId: recordId, workEffortId: null}
            })),
        today
    }
}
// What is known of it, a line each; what is not known is not there
function aboutOf({thing, seesValue, today}) {
    const isLong = value => text(value).length > 0
    return [
        ["License plate", thing.licensePlate],
        ["Vehicle number (VIN)", thing.vin],
        ["Who drives it", thing.operatorName],
        ["How many##Belonging", thing.itemCount > 1 ? numberText(thing.itemCount) : null],
        ["Whose", thing.whoseName],
        ["Maker", thing.manufacturerName],
        ["Model##Belonging", thing.modelName],
        ["Year##Model", numberText(thing.modelYear)],
        ["Serial number", thing.serialNumber],
        ["Barcode of the shop", thing.shopBarcode],
        ["Bought on", thing.acquiredDay ? Chores().dateText(thing.acquiredDay, today) : null],
        ["Bought from", thing.acquiredFromName],
        // of a vehicle it is under Value
        ["What it cost", seesValue && !thing.isVehicle ? priceText(thing.acquireCost, thing.acquireCostUomId) : null],
        ["Warranty", warrantyText(thing, today)],
        ["Added on", dayText(thing.addedDay, today)]
    ]
        .filter(([, value]) => isLong(value))
        .map(([words, value]) => ({nameText: L(words), valueText: value}))
}
const notesOf = ({thing}) => thing.comments || null
function historyOf(assetId, cursor) {
    const {out, failure} = part(BELONGINGS + "get#AssetHistory", ofPage({assetId, cursor: textOrNull(cursor)}))
    const named = {assetName: thingName(assetId)}
    return {
        failure,
        nextCursor: out?.nextCursor || null,
        historyList: pages.happened(
            list(out?.historyList).map(row => ({...named, ...row})),
            todayHere()
        )
    }
}
const thingName = assetId => part(BELONGINGS + "get#Belonging", ofPage({assetId})).out?.belonging?.assetName || ""

// ===== the forms =====
const DETAILS = [
    ...[
        "assetName",
        "classEnumId",
        "whosePartyId",
        "itemCount",
        "manufacturerName",
        "modelName",
        "modelYear",
        "serialNumber",
        "shopBarcode"
    ],
    ...["parentAssetId", "acquiredDate", "acquiredFromName", "warrantyThruDate"]
]
// Of a vehicle, and what it counts in, where BY_KIND is the meter that its kind has from the start
const OF_VEHICLE = ["licensePlate", "vin", "operatorPartyId", "meterUomId"]
const BY_KIND = "byKind"
const PRICE = ["acquireCost", "acquireCostUomId"]
// What both forms offer. page: what an answer said of prices
function offered({classEnumId = null, isVehicle = false, seesValue, newPriceUomId, acquireCostUomId = null}) {
    return {
        vehicleKindsText: vehicleKinds().join(),
        meterOptions: [
            ...(isVehicle ? [] : [{key: BY_KIND, text: L("As such a vehicle has it")}]),
            {key: "", text: L("Nothing")},
            ...ec.resource
                .script("component://mr-home/service/ironstone/home/VehicleWords.js")
                .unitOptions(["LEN_mi", "LEN_km", "TF_hr"])
        ],
        seesValue: seesValue === true,
        kindOptions: kindOptions(classEnumId),
        peopleOptions: peopleOptions(),
        currencyOptions: seesValue ? currencies(acquireCostUomId || newPriceUomId) : []
    }
}
const currencies = first =>
    unique(
        [first].concat(
            list(
                ec.entity
                    .find("moqui.basic.Uom")
                    .condition("uomTypeEnumId", "UT_CURRENCY_MEASURE")
                    .orderBy("uomId")
                    .useCache(true)
                    .list()
            ).map(({uomId}) => uomId)
        )
    ).map(key => ({key, text: key}))
// Of the form as it was sent: the fields of store#Belonging. A field that the form had not is not among them, and stays
function valuesOf(sent) {
    const fields = Object.fromEntries(DETAILS.filter(name => sent[name] !== undefined).map(name => [name, text(sent[name])]))
    // what is no vehicle has none of these, and one that was keeps what was written down
    if (meters().isVehicle(text(sent.classEnumId)))
        for (const name of OF_VEHICLE)
            if (sent[name] !== undefined && text(sent[name]) !== BY_KIND) fields[name] = text(sent[name])
    if (sent.acquireCost !== undefined) {
        // as the person's language writes a number; what is none is told by the service
        const amount = text(sent.acquireCost)
        fields.acquireCost = plain(amount) ?? amount
        fields.acquireCostUomId = amount ? text(sent.acquireCostUomId) : ""
    }
    if (sent.comments !== undefined) {
        fields.comments = text(sent.comments)
        // a box that is not ticked is not sent: the notes of the same form say that it was there
        fields.warrantyForLife = sent.forLife === "Y" ? "Y" : ""
    }
    return fields
}

// ===== AddBelonging =====
// The place and the box stay chosen from one to the next
function addForm({facilityId, containerId}) {
    const {out, failure} = part(
        BELONGINGS + "find#Belongings",
        ofPage({isAddedByMe: "Y", orderByField: "-receivedDate", pageSize: 5})
    )
    if (failure || !out?.mayEdit) return {failure: failure || L("You may not change the household's belongings")}
    const box = text(containerId) ? boxesBy({containerId: text(containerId)}).find(row => !row.isEnded) : null
    const placeId = text(facilityId) || box?.facilityId || ""
    const today = todayHere()
    return {
        ...offered(out),
        placeOptions: chosen("place", placeId),
        boxOptions: box ? [{key: box.containerId, text: boxText(box)}] : [],
        values: {
            facilityId: placeId,
            containerId: box?.containerId || "",
            acquireCostUomId: out.newPriceUomId || "",
            meterUomId: BY_KIND,
            pageOperationKey: ec.user.randomString(24)
        },
        addedList: list(out.belongingList).map(row =>
            withPhoto({...row, whereText: whereText(row), addedText: dayText(row.addedDay, today)}, row.assetName)
        )
    }
}
// A vehicle: the same form with the kinds that are vehicles alone
function vehicleForm() {
    const form = addForm({})
    return form.failure ? form : {...form, kindOptions: kindsNamed(vehicleKinds()), values: {...form.values, classEnumId: ""}}
}
// A box that stands elsewhere is no box of the place that is chosen: it is said, and nothing is guessed
function checkBox({facilityId, containerId}) {
    if (!text(facilityId) || !text(containerId)) return
    const box = boxesBy({containerId: text(containerId), facilityId: text(facilityId)})[0]
    if (!box) ec.message.addError(L("That box is at another place now. Choose the place where it stands, or another box"))
}
// What a picture was refused for. It is said beside what was saved, as nobody is to type that again for it
function keepPhoto(parameters, name) {
    try {
        call(BELONGINGS + "store#Belonging", ofPage(parameters))
    } catch (error) {
        ec.message.addError(String(error.message))
    }
    if (!ec.message.hasError()) return true
    const why = ec.message
        .getErrorsString()
        .trim()
        .replace(/^(?:Error: )*[A-Z_]+: /, "")
    ec.message.clearErrors()
    tell(
        says("${name} is saved, but without its photo: ${why}. Add one where you open it.", {name, why: why.replace(/\.$/, "")}),
        "warning"
    )
    return false
}
// Adds one. The thing first and its photo after it, so that a picture that is refused takes nothing with it. The key of the page makes one of it however often it is sent: when
// the answer of the first was lost and something was changed before it was sent again, that is a change of the same thing, unless somebody else has changed it since. {facilityId, containerId} for the next, and the assetId of this one
function add({pageOperationKey, facilityId, containerId, photoFile, ...sent}) {
    const keep = {facilityId: text(facilityId), containerId: text(containerId)}
    checkBox(keep)
    if (ec.message.hasError()) return keep
    const fields = {...valuesOf(sent), ...(keep.containerId ? {containerId: keep.containerId} : {facilityId: keep.facilityId})}
    const made = call(BELONGINGS + "store#Belonging", ofPage({...fields, operationKey: text(pageOperationKey)}))
    if (ec.message.hasError()) return keep
    if (made.isGone) {
        tell(made.message, "info")
        return keep
    }
    const {assetId} = made
    keep.assetId = assetId
    let {revision} = made
    let changed = null
    if (made.alreadyApplied && !made.isChangedByOthers) {
        changed = call(BELONGINGS + "store#Belonging", ofPage({...fields, assetId, expectedRevision: revision}))
        revision = changed.revision
    }
    if (ec.message.hasError()) return keep
    const name = text(sent.assetName)
    tellPoints(changed)
    const hasPhoto = made.alreadyApplied && !!call(BELONGINGS + "get#Belonging", ofPage({assetId})).belonging?.photoContentId
    if (photoFile && !hasPhoto && !keepPhoto({assetId, expectedRevision: revision, photoFile}, name)) return keep
    if (made.isChangedByOthers)
        tell(says("${name} was added already, and somebody else has changed it since. It stays as it is now.", {name}), "info")
    else tell(says("${name} is added##Belonging", {name}))
    return keep
}
function takeBack(assetId) {
    const name = thingName(assetId)
    call(BELONGINGS + "delete#Belonging", ofPage({assetId}))
    if (!ec.message.hasError()) tell(says("${name} is taken back", {name}))
}

// ===== EditBelonging, MoveBelonging, NoLongerOurs =====
function editForm(assetId) {
    const page = thingOf(assetId)
    if (!page.mayEdit) return {failure: page.failure || L("It is no longer the household's. Bring it back first")}
    const {thing, seesValue, newPriceUomId, parent} = page
    return {
        ...offered({...thing, seesValue, newPriceUomId}),
        placeOptions: [],
        boxOptions: [],
        parentOptions: parent ? [{key: parent.assetId, text: parent.assetName}] : [],
        values: {
            ...Object.fromEntries([...DETAILS, ...OF_VEHICLE].map(name => [name, text(thing[name])])),
            // one that becomes a vehicle counts as its kind does
            meterUomId: thing.isVehicle ? list(thing.meterList)[0]?.meterUomId || "" : BY_KIND,
            assetId,
            expectedRevision: thing.revision,
            acquiredDate: thing.acquiredDay || "",
            forLife: thing.isWarrantyForLife ? "Y" : "",
            comments: text(thing.comments),
            ...(seesValue
                ? {
                      acquireCost: thing.acquireCost == null ? "" : ec.l10n.format(thing.acquireCost, "0.00##"),
                      acquireCostUomId: thing.acquireCostUomId || newPriceUomId || ""
                  }
                : {})
        }
    }
}
function save({assetId, expectedRevision, photoFile, ...sent}) {
    const fields = valuesOf(sent)
    const out = call(BELONGINGS + "store#Belonging", ofPage({...fields, assetId, expectedRevision}))
    if (ec.message.hasError()) return
    if (!photoFile || keepPhoto({assetId, expectedRevision: out.revision, photoFile}, text(sent.assetName))) tell(L("Saved"))
    tellPoints(out)
}
// Of a move that was refused in words, as somebody was there first
function told(out, words) {
    if (ec.message.hasError()) return
    if (out.message) tell(out.message, "info")
    if (out.isChanged && words) tell(words)
    tellPoints(out)
}
// Things (assetIds) at a place or in a box. revisions: what the page had of them, as JSON
function move({assetIds, facilityId, containerId, revisions}) {
    checkBox({facilityId, containerId})
    if (ec.message.hasError()) return
    const assetIdList = idsOf(assetIds)
    const out = call(
        BELONGINGS + "move#Belongings",
        ofPage({
            assetIdList,
            ...(text(containerId) ? {containerId: text(containerId)} : {facilityId: text(facilityId)}),
            expectedRevisionMap: mapOf(revisions, assetIdList)
        })
    )
    told(out, counted(out.movedCount, [null, "It is moved##Belonging", "${count} things are moved"]))
}
function mapOf(revisions, ids) {
    try {
        const all = JSON.parse(text(revisions) || "{}") || {}
        return Object.fromEntries(ids.filter(id => Object.hasOwn(all, id)).map(id => [id, String(all[id])]))
    } catch (_) {
        return {}
    }
}
// The kind of several: all of them or none, as a move is
function setKind({assetIds, classEnumId, revisions}) {
    const ids = idsOf(assetIds)
    if (!ids.length) return ec.message.addError(L("Choose one or more things first"))
    if (ids.length > 200) return ec.message.addError(L("That is more than can be changed at once"))
    const expected = mapOf(revisions, ids)
    for (const assetId of ids) {
        call(
            BELONGINGS + "store#Belonging",
            ofPage({assetId, classEnumId: text(classEnumId), expectedRevision: expected[assetId]})
        )
        if (ec.message.hasError()) return
    }
    tell(counted(ids.length, [null, "Its kind is changed", "The kind of ${count} things is changed"]))
}
// The dialog by which a thing leaves: how, and which of its chores end with it
function leaveForm(assetId) {
    const page = thingOf(assetId)
    if (!page.mayEdit) return {failure: page.failure || L("It is no longer the household's already")}
    const {thing, today, partList} = page
    const chores = page.showsChores ? pages.choresOf({assetId}).choreList : []
    return {
        thing,
        partsText: partList.length
            ? says("Its parts stay the household's: ${names}", {names: partList.map(row => row.assetName).join(", ")})
            : null,
        reasonOptions: list(
            ec.entity
                .find("moqui.basic.Enumeration")
                .condition("enumTypeId", "AssetEndReason")
                .orderBy("sequenceNum")
                .useCache(true)
                .list()
        ).map(({enumId}) => ({
            key: enumId,
            text: ec.resource.script("component://mr-mantle/service/mantle/product/BelongingAccess.js").reasonText(enumId)
        })),
        // ended where it is ticked, by who may end it
        choreOptions: chores
            .filter(row => row.mayEdit)
            .map(row => ({key: row.choreId + ":" + row.revision, text: row.choreName})),
        repairsText: page.openRepairs.length
            ? says("These repairs stay open until somebody ends them: ${names}", {
                  names: page.openRepairs.map(row => row.name).join(", ")
              })
            : null,
        stayText: (names => (names ? says("These go on until somebody ends them: ${names}", {names}) : null))(
            chores
                .filter(row => !row.mayEdit)
                .map(row => row.choreName)
                .join(", ")
        ),
        values: {assetId, expectedRevision: thing.revision, endedDate: today}
    }
}
function leave({assetId, expectedRevision, endReasonEnumId, endedDate, endedToName, endChores}) {
    const out = call(
        BELONGINGS + "retire#Belonging",
        ofPage({assetId, expectedRevision, endReasonEnumId, endedDate, endedToName: text(endedToName)})
    )
    if (ec.message.hasError()) return
    if (out.isChanged)
        for (const each of idsOf(endChores)) {
            const [choreId, revision] = each.split(":")
            call(CHORES + "end#Chore", ofPage({choreId, expectedRevision: revision}))
            if (ec.message.hasError()) return
        }
    told(out, L("It is off the list. You can bring it back here."))
}
function bringBack({assetId, expectedRevision}) {
    told(call(BELONGINGS + "restore#Belonging", ofPage({assetId, expectedRevision})), L("It is the household's again"))
}

// ===== boxes =====
const boxRow = row => withPhoto({...row, thingsText: counted(row.thingCount, THINGS) || L("Empty##Box")}, row.boxLabel)
function boxes({words, isEnded, pageIndex}) {
    const {out, failure} = part(
        BELONGINGS + "find#Boxes",
        ofPage({
            text: textOrNull(words),
            isEnded: isEnded === "Y" ? "Y" : null,
            pageIndex,
            pageNoLimit: ec.context.get("pageNoLimit")
        })
    )
    const {boxList, ...more} = out || {}
    return {...more, failure, mayEdit: out?.mayEdit === true, boxList: list(boxList).map(boxRow)}
}
function boxOf(containerId, {pageIndex} = {}) {
    const {out, failure} = part(BELONGINGS + "find#Boxes", ofPage({containerId: text(containerId) || "_NA_"}))
    const [row] = list(out?.boxList)
    if (!row) return {failure: failure || L("That is not available")}
    const things = part(BELONGINGS + "find#Belongings", ofPage({containerId: row.containerId, pageIndex, pageSize: 50}))
    return {
        box: boxRow(row),
        failure: things.failure,
        mayEdit: out.mayEdit === true && !row.isEnded,
        mayUse: out.mayEdit === true && row.isEnded,
        ...pagingOf(things.out, "belongingList", "thingList"),
        thingList: list(things.out?.belongingList).map(each => withPhoto(each, each.assetName))
    }
}
function boxForm({containerId, facilityId}) {
    const {out, failure} = part(BELONGINGS + "find#Boxes", ofPage({containerId: textOrNull(containerId), pageSize: 1}))
    const box = text(containerId) ? list(out?.boxList)[0] : null
    if (failure || !out?.mayEdit || (text(containerId) && (!box || box.isEnded)))
        return {
            failure: failure || L(text(containerId) ? "That is not available" : "You may not change the household's belongings")
        }
    const placeId = box ? box.facilityId : text(facilityId)
    return {
        placeOptions: chosen("place", placeId),
        values: {
            containerId: box?.containerId || "",
            expectedRevision: box?.revision || "",
            boxNumber: box ? box.boxNumber : out.nextBoxNumber,
            boxName: box?.boxName || "",
            facilityId: placeId,
            pageOperationKey: ec.user.randomString(24)
        }
    }
}
function saveBox({containerId, expectedRevision, pageOperationKey, boxNumber, boxName, facilityId, photoFile}) {
    const fields = {
        boxNumber: text(boxNumber),
        boxName: text(boxName),
        facilityId: text(facilityId),
        photoFile: photoFile || null
    }
    const which = text(containerId) ? {containerId, expectedRevision} : {operationKey: text(pageOperationKey)}
    const out = call(BELONGINGS + "store#Box", ofPage({...which, ...fields}))
    if (!ec.message.hasError()) tell(text(containerId) ? L("Saved") : L("The box is added"))
    tellPoints(out)
    return out.containerId || null
}
// Ends an empty box, or takes one into use again
function endBox({containerId, expectedRevision, isEnded}) {
    call(BELONGINGS + "store#Box", ofPage({containerId, expectedRevision, isEnded}))
    if (!ec.message.hasError()) tell(L(isEnded === "Y" ? "The box is no longer in use" : "The box is in use again"))
}
// Out of its box: it is where the box stands
function takeOut({assetId, revision, containerId}) {
    const row = boxesBy({containerId})[0]
    if (!row) return ec.message.addError(L("That is not available"))
    const thing = part(BELONGINGS + "get#Belonging", ofPage({assetId})).out?.belonging
    if (thing && thing.containerId !== row.containerId)
        return tell(says("${name} is not in this box any more", {name: thing.assetName}), "info")
    const out = call(
        BELONGINGS + "move#Belongings",
        ofPage({assetIdList: [text(assetId)], facilityId: row.facilityId, expectedRevisionMap: {[text(assetId)]: text(revision)}})
    )
    told(out, says("${name} is taken out, and is at ${place}", {name: thing?.assetName || "", place: row.placeName}))
}
// scanned: what a scan of BoxDetail found, as scan() names it
function putIn({containerId, assetIds, scanned}) {
    const [kind, scannedId] = text(scanned).split(":")
    const assetIdList = scannedId ? (kind === "thing" ? [scannedId] : []) : idsOf(assetIds)
    if (!assetIdList.length) return ec.message.addError(L("Choose one or more things first"))
    const out = call(BELONGINGS + "move#Belongings", ofPage({assetIdList, containerId}))
    told(
        out,
        assetIdList.length === 1
            ? says("${name} is in this box now", {name: thingName(assetIdList[0])})
            : says("${count} things are in this box now", {count: assetIdList.length})
    )
}

// ===== scans =====
// What a code names here: [{identityType, id, label, detail}] of things and boxes, the id with its kind before it. kind: one of them alone
function scanned(code, kind) {
    const words = text(code)
    if (!words) return []
    const things = kind === "box" ? [] : call(BELONGINGS + "find#Belongings", ofPage({code: words, pageSize: 10})).belongingList
    const found = kind === "thing" ? [] : call(BELONGINGS + "find#Boxes", ofPage({code: words, pageSize: 10})).boxList
    return [
        ...list(found).map(row => ({
            identityType: L("Box##Home"),
            id: "box:" + row.containerId,
            label: boxText(row),
            detail: row.placeName || ""
        })),
        ...list(things).map(row => ({
            identityType: L("Thing"),
            id: "thing:" + row.assetId,
            label: row.assetName,
            detail: whereText(row)
        }))
    ]
}
// A barcode for a new thing is taken as it is. What has it already is said, as it may be the same one
function newCode(code) {
    const words = text(code)
    const have = call(BELONGINGS + "find#Belongings", ofPage({code: words, pageSize: 3})).belongingList
    const names = list(have)
        .map(row => row.assetName)
        .join(", ")
    return [
        {
            identityType: "",
            id: words,
            label: words,
            detail: names ? says("The household has with this code: ${names}", {names}) : ""
        }
    ]
}
// The page of what was scanned, {parameters, isVehicle}: of a box (containerId) or a thing (assetId)
function pageOf(code) {
    const [kind, id] = text(code).split(":")
    if (kind === "box") return {parameters: {containerId: id}, isVehicle: false}
    const thing = part(BELONGINGS + "get#Belonging", ofPage({assetId: id})).out?.belonging
    return {parameters: {assetId: id}, isVehicle: thing?.isVehicle === true}
}

// The photo of a thing or a box, as the answer of a request
function sendPhoto({assetId, containerId, v, size}) {
    const {photoLocation} =
        part(BELONGINGS + "get#BelongingPhoto", ofPage({assetId, containerId, recordContentId: textOrNull(v), size})).out || {}
    if (photoLocation) ec.web.sendResourceResponse(photoLocation, true)
    else ec.web.sendError(404, L("That is not available"))
}
// The warranties that end soon, within as many days as the household set
function warranties() {
    const today = todayHere()
    const {warrantyDays} = ec.resource.script("component://mr-home/service/ironstone/home/HomeAutoSettings.js").of(here())
    const {out, failure} = part(
        BELONGINGS + "find#Belongings",
        ofPage({
            warrantyFromDate: today,
            warrantyBeforeDate: lib.addDays(today, warrantyDays + 1),
            orderByField: "warrantyThruDate",
            pageSize: 10
        })
    )
    return {
        failure,
        moreCount: Math.max(0, (out?.belongingListCount || 0) - list(out?.belongingList).length),
        thingList: list(out?.belongingList).map(row => ({
            ...row,
            whereText: whereText(row),
            dayText: Chores().dayText(row.warrantyThruDate, today)
        }))
    }
}

const api = {
    withoutList,
    ...{
        find,
        choices,
        chosen,
        thingOf,
        aboutOf,
        notesOf,
        historyOf,
        addForm,
        vehicleForm,
        add,
        takeBack,
        editForm,
        save,
        move,
        setKind,
        leaveForm,
        leave,
        bringBack
    },
    ...{boxes, boxOf, boxForm, saveBox, endBox, takeOut, putIn, scanned, newCode, pageOf, sendPhoto, warranties}
}
api
