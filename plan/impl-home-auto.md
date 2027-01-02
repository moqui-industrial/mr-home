# IronStone HOME — Home & Auto implementation

December 31, 2026 — planned. No phase is built yet; the documents were corrected first.

How [design-home-auto.md](design-home-auto.md) gets built: Home & Auto and Chores, in phases that each end tested. This file names each
phase's scope by the design's sections and needs (`HA-`), and the design stays the place for detail. During the build it is the log: status
and what each phase built, decisions, findings against the code, and what is deferred. Section numbers without a document are the design's.

It is the first of the five apps after the core apps and Media. So it also builds two needs that later apps use, `HK-PAGEQUEUE` and
`HS-HELP`, each in a phase of its own with its [contract](#contracts-for-the-later-apps).

**Inputs:** [initial design](initial-design.md) · [core apps](design-core-apps.md) and [their implementation](impl-core-apps.md) ·
[Media's implementation](impl-media.md) (the pattern) · `HS-HELP` in [School's needs](design-school.md#15-framework-and-data-needs) ·
`HK-PAGEQUEUE` in [Kitchen's needs](design-kitchen.md#13-framework-and-data-needs) ·
[Projects' implementation](impl-projects.md), which comes next ·
[Practices-App-Dev](../../../../../docs/dev/Practices-App-Dev.md) · [Build-Test](../../../../../docs/Build-Test.md)

Paths: `MM` is `runtime/components/addon/mr-mantle` of mr-moqui, `MB` mr-boss, `MH` this repository, `FW`
`runtime/components/base/framework`, `CORE` `crates/moqui-core/src`, `JS` `runtime/components/base/webroot/screen/webroot/js`. `WORK` is
`MM/service/mantle/work`, `PARTY` `MM/service/mantle/party`.

Sections: [1 rules](#1-ground-rules) · [2 phases](#2-phases) · [3 order](#3-order) · [4 decisions](#4-decisions) ·
[5 findings](#5-findings) · [6 later](#6-later) · [7 verification](#7-verification)

## 1. Ground rules

These are Media's rules, applied here as for Media.

- At most three agents at once, a reviewer included. Agents start no helpers of their own, and run focused tests only.
- Each worker has a worktree and the files of its phase. A file that several phases change (`Apps.js`, `MoquiConf.xml`, the filter sets,
  `HomeSearch.js`, `RecordRoutes.js`, `QuickCreate.xml`, `Demo.js`) belongs to one worker in a batch, and the others' lines are merged after.
- When a batch is complete, a fresh agent that wrote none of it reviews it whole, access first. It gets the changes, not the workers'
  conclusions. Its findings go under [Findings](#5-findings), are fixed, and are rechecked with focused tests before the next batch.
- One build at a time through `./moq one-build`. A reviewed batch is merged to master in each repository, not pushed. One agent does one
  full run, in AP28.
- What waits for the user: a locked file, a raise of a budget, a whole acceptance suite, and a decision that changes the design.
- AP3, AP6, AP7, AP8, AP13, AP18, AP21 and AP23 change rules that businesses or the built apps use too. Each runs the specs of BOSS's Commons,
  Maintenance or Maps, of CalDAV, or of Household, that touch the rule, and says in its status what others see of it, which should be nothing.
- No migrations and no notes for existing databases. Seed data goes in `10-seed`. Tests of access show the correct behavior, never a
  fault. The people in examples are those of [the core apps](impl-core-apps.md#1-ground-rules): Bob, Carol and Sam Jones (a child), the
  Jones Household, and Bob Jones Consulting. Where the design says Maya and Noah, the specs use these.
- **Children act on their own.** No phase brings a notice, a count, a list or a log view of a child's chores to an adult.
- **Budget.** Raised for stage 1 with the user's agreement: mr-mantle to 1,736 s, mr-home to 94.5 s, webroot's client to 85 s. Before it
  mr-home's `test/budget` was full (94 s, 93.3 s measured), and mr-mantle's measured time was over its own (1,694 s) in the last
  runs. Raised for stage 2: mr-home to 108 s and its client specs to 4.2 s. Raised for stage 3: mr-mantle to 1,766 s, mr-home's
  client specs to 4.6 s. Raised for stage 4: mr-mantle to 1,777 s, mr-home to 134 s and its client specs to 6.3 s. No further raise is agreed. The estimate for the whole app, which stage 1 alone went over in mr-mantle with 42 s, was: mr-mantle 16 s (the chore rule and what a person does 6, help 1,
  capabilities 1, access and lists 3, belongings 2, Maintenance for a household 3), mr-home 12 s and 2 s of client specs, webroot 1 s of
  client specs. The raise is asked for with the measured share at the end of each stage. Without it the older specs are trimmed first, which
  mr-home's budget file names.

## 2. Phases

### Stage 1: shared needs, and a chore's records and rule

No screen of HOME shows a chore before this stage is reviewed.

| Phase | Scope | Status |
| --- | --- | --- |
| AP0 | The design corrected, this file | done |
| AP1 | `HK-PAGEQUEUE`, by [its contract](#hk-pagequeue): `JS/WebrootPageQueue.js`, its first lines in `WebrootVue.qvt.js`, a third kind of unsent record in `MoquiLib.js`, `docs/ui/Qvt-Client.md` and `docs/security/Crypto-Inventory.md`. Nothing uses it yet but its client spec, made as `WebrootMediaMarks.spec.js` is | built, reviewed twice. Used by nothing yet but its spec: no real server, phone or lost network has tried it |
| AP2 | `HS-HELP`, by [its contract](#hs-help): `mantle.work.effort.WorkHelpRequest`, `WORK/HelpServices.xml` with `WORK/WorkHelp.js`, its filter rows, the topics WorkHelpAsked and WorkHelpAnswered with HOME's links | built, reviewed twice. `answer#WorkHelp` and `end#WorkHelp` ask for the caller's kind of record. Known: a question asked in the moment a member becomes a guest can stand, for that record |
| AP3 | `HA-CHORE`, the records (§4.1, §10.2, §10.4): the package `mantle.work.chore`, its filter rows, the permissions `CHORE_*`, the purpose `WepChore` in the group `EngTaskOwnService`, the status flow, the `RecordLinkType` row for `Chore`. `WORK/ChoreServices.xml` with `store#Chore`, `store#ChoreParticipants`, `store#ChoreReminder` and the `find#` services: the definition alone, no occurrence yet. The table of §4.3 as one function, and the line for a chore in `WORK/HouseholdTasks.js` that asks it, so that no task service gives a chore away, renames its schedule or deletes it. Chores left out of the lists of tasks in both suites | built, reviewed twice. For AP4: write a chore's task inside `ChoreAccess.own`, and fill `closedByPartyId` with the caller when a task service or a phone closes it, as `doneByPartyId`, else its closer cannot take it back. For AP12: `Household.takePlace` hands over the open occurrence alone |
| AP4 | `HA-CHORE`, the rule (§4.2): `WORK/ChoreRule.js` with the next date, turns, who is away and who has left, as functions of plain values; the first occurrence, `pause#`, `resume#` and `end#Chore`; the service ECA `ChoreOccurrenceNext`; the job, which also makes what is missing, closes what passed, and moves an open occurrence whose household or home has another time zone. Each row of the table of §4.2 is a case of its spec | built, reviewed twice. The next one is made in the transaction of the Done (design §4.4). For AP7: the job's find and `pass()` know nothing of a look yet. For AP10: the coming dates are from `ChoreRule.js`, not from the RRULE |
| AP5 | `HA-CHORE`, what a person does (§4.3, §4.5): `start#`, `complete#`, `skip#`, `move#`, `take#`, `release#` and `reopen#ChoreOccurrence`, which write who, when and how before the status changes; a Done that arrives after its day passed; `ask#` and `answer#ChoreQuestion` for a swap and for help, over AP2; reminders copied to each occurrence | built, reviewed twice: `WORK/ChoreActs.js`, `ChoreActs.spec.js`. Every act answers `{workEffortId, isChanged, alreadyApplied, message, occurrence, next}`. No service yet corrects who did one |
| AP6 | `HA-CHORE-DAV` (§4.4) in `WORK/CalendarDavServices.xml`: Completed and Cancelled by AP5's services with the phone's COMPLETED, held within the bounds of §4.2; delete, for the one who has it, a helper and a finished one; reopen, and a taken-back Skipped. What the services refuse is a 409. A phone that finished a chore whose day passed meanwhile sends a tag that no longer matches: that stays a 412, and its next sync shows the day as passed AP5's services ask for the household's request: enter it by `Access.inHousehold`, and give COMPLETED as `pressedDate`, a timestamp | built, reviewed twice: `WORK/ChoreDav.js`, `WORK/DavTodos.js`. A phone that names no tag is never refused, as one error ends Tasks.org's sync of the whole account (design §4.4). No real phone has tried it: `plans/Testing-Needed.md` of mr-moqui |
| AP7 | `HA-CHORE-LOOK` (§4.6): the policy value `WppChoreLook` in the table of `WORK/WorkProcesses.js`, the chore services as the managed work's owner, the question of the kind review, no passing while a look is open, and the refusal of `get#TaskAccess` with the record's own link in place of Maintenance's address `complete#ChoreOccurrence` refuses to close what asks for a look, `ask#ChoreQuestion` takes `WhkReview`, and `ofChores` in `WORK/ChoreActs.js` says who answers one; `pass()` and the job's find leave one that waits alone | built, reviewed twice: `WORK/ChoreLooks.js`. What the pages send is in `WORK/ChoreServices.xml` |
| AP8 | A capability that comes with its app (§1.1), in Mantle, by [its contract](#a-capability-that-comes-with-its-app): `HouseholdBundlePermission.appKey`, `PARTY/Household.js`, `HouseholdInvitations.js`, and the pages of Household that say what an app or an invitation gives. No row names an app yet but those of the spec | built, reviewed twice. An invitation that a member who is no organizer sent is spent when an app with a right they cannot give was turned on since: an organizer sends another. Words for a new permission go into `Words.js` |

### Stage 2: the Chores app

| Phase | Scope | Status |
| --- | --- | --- |
| AP9 | The app (§1.1, §1.2): root `Chores.xml`, `HOME_CHORES` and its artifact group with an area of its own, `Apps.js`, bundles with the capabilities of Chores tied to it, `household-account-groups`, menu, help topics. MyChores with `AddChore`, `MoveChore`, `AskSomeone`; Done, Start and Skip through AP1. ChoreDetail with its files. `RecordRoutes.js` and `RecordLinkScreen` for a chore and for its occurrence. Demo chores A find for whom one may ask and whom one may name as who did it, since AP5 has none; a new operation key for each press The page of a chore's time is also the link that `get#TaskAccess` gives for one that asks for a look. The card has words for a guest, to whom the list of who may look is empty Words for the permissions `CHORE_*` in `Words.js`. The words of the buttons in Spanish and Chinese are those of mr-l10n's `docs/Voice.md` | built, reviewed twice. For AP10 and AP11: `ChoreCard.xml`'s transitions by `transition-include`, `ChoreCards` with `cardsOf()` of `Chores.js`, and its words (`dayText`, `dueText`, `scheduleText`, `whoText`, `stateOf`). For AP12: a guest has Chores by the organizer's switch until then. The allowed side of LocalMap is not tested, as nobody holds `MAINTENANCE_RESOURCE_VIEW` yet: AP17 |
| AP10 | Everyone as a list, ChoresFind, ChoreIdeas with `HA-IDEAS`; the chore list as CSV (§13) | built, reviewed twice. *Give it to someone else* is `give#ChoreOccurrence`: to who uses Chores, who has no account, and a guest whom the chore names already. Everyone shows each chore's one open time and says so; its other days come with the week grid (AP27). `ChorePeople.js` reads at once whom one may ask, name or give to. Not done: an idea linked to a place or thing (AP16) |
| AP11 | `HA-TODAY`, the part of Chores (§1.3): the source and its action service. An action of an item that asks for a person, in `Today.js`, `Day.qvue` and `DayTui.xml`, for Needs help. Quick create's Chore. Due chores on the badge, [as below](#chores-on-todays-badge). Walks: `ChoreOneRuleWalk`, `ChoreLookWalk` A chore that asks for a look is managed work, which `get#UserTodayItems` leaves out: the source of Chores brings it | built, reviewed twice. An action asks for a person by `needsPerson` and `personList`, and waits for a network by `mayWait` where its service takes `operationKey` and `pressedDate` (`define#TodayItems`); a count is named in `Apps.js` and needs a push rule of its own. Chores without a date are not on Today (to be confirmed by the user). Times: Today with 15 due 15 ms more, the badge 1 ms |
| AP12 | Around chores (§1.1, §11): a chore as a kind of invitation and among a guest's things, in place of its occurrences. A rule of HOME's on `ChoreParticipant` turns Chores on for a guest with their first chore and off with the last, by AP8's `keepApp`, called also as a member becomes a guest; the right to name them is `CHORE_EDIT`, or that to invite a guest, asked before. Turns and reminders that end when somebody leaves, and go along when a person without an account gets one; "Needs someone"; chores in search and the palette. Walk: `ChoresOwnWalk` The reminders copied to an open occurrence end with the place of whoever had them; `Household.takePlace` holds chores before their questions, and hands over people, turns and looks as `Chores.js` `mergeParties` does, for that household alone Who was said to have done a chore keeps their part in it for a look when an account takes over their place: `ChoreLooks.js` reads the names from the log, which keeps the old party | built, reviewed twice. The app comes and goes by Mantle's `ChoreGuests.js`, not by a rule of HOME's; the last chore that ends by a Done is settled by the job. Whoever writes a chore's people calls `ChoreGuests.settle` with the household held. Search follows `search#Found`, and "Needs someone" takes more lists, for AP17 and AP20 |

### Stage 3: places and belongings

| Phase | Scope | Status |
| --- | --- | --- |
| AP13 | The records, before HOME keeps any: the household rows of `MANTLE_PRIVATE_CONTACT` for `Asset`, `Container`, `Facility`, `Request`, `MaintenanceSchedule` and `MaintenancePolicy`, that of a `Container` by its place; and the alias that each view over them needs, so that an administrator with no organization selected still finds a business's receipts, orders and shipments, with one spec that reads those views as such. `HA-PLACES`: kinds of places and boxes, and `MAINTENANCE_RESOURCE_VIEW` asked for a household in `MM/service/mantle/other/MapPlaces.js` and `get#RecordLinkInfo`; a `RecordLinkType` row for `Container`. The rows that name these records (comments, files, tags, followers) follow with [PP2b of Projects](impl-projects.md#rows-that-name-a-private-record). `HA-BELONGING`: the fields, kinds and identification type. The permission of `HA-VALUE` | built, reviewed twice. Filter rows also for `AssetMaintenance`, `Measurement`, `ResourceUnavailability`, `ResourceBookingPolicy` and `PhysicalInventory`; none for `AssetDetail`, which only services of stock write. The kinds are in enumeration types of their own, so no list of a business has them; what writes them asks `Households.kindTypes`. Every place, rooms too, names its household as owner, or an administrator sees it. Others see nothing new: a filter adds no condition while the server has no household |
| AP14 | `mantle.product.BelongingServices` (§6, §10.3): `store#`, `find#`, `retire#`, `restore#Belonging`, `store#Box`; `HA-MOVE`, `HA-RETIRE`. A box is refused without a place. `HA-HISTORY`, with chores, readings and moves; AP19 adds repairs, AP21 papers and fuel, AP25 loans and values, each under its own check. The price is read and written with `HOUSEHOLD_VALUE_VIEW` alone. Its spec shows that nothing reaches the ledger (§6.2) | built, reviewed twice. Also `get#Belonging` and `find#Boxes`; an ended box has a `thruDate`. History is in parts (`BelongingHistory.js` `PARTS`), each with its own permission and find: AP19, AP21 and AP25 add theirs. Forms send `expectedRevision`, moves `expectedRevisionMap`, and what makes a record `operationKey`. What becomes of a thing is shown by the keys `##Belonging`. A household's box numbers and serial numbers are no business's |
| AP15 | The app Home & Auto: root, group, artifact group, bundles, the capabilities of §1.1 tied to it, menu. Its set-up service makes the first home and the household's `MaintenancePolicy` row (§5.1, §8.1). HomeAutoHome, to which each later phase adds its part; PlacesFind and PlaceDetail with `store#PlaceContact` | built, reviewed twice. Places are written by Mantle's `PlaceServices`, not by `store#Facility`. HomeAutoHome is in parts: one file in `Home/` and one line for each. Closing a place closes the open ones in it, and opening it again brings those back. A home may have no time zone where its household has none, which AP23 and the care plans must ask for. AP18 tries names with markup in mail and notices |
| AP16 | BelongingsFind, AddBelonging, BelongingDetail, BoxDetail (§6.5), with the panel RecordFiles; the list as CSV; warranties that end soon on HomeAutoHome; demo belongings The *Place or thing* of AddChore and EditChore (design §4.8), for who holds `MAINTENANCE_RESOURCE_VIEW` | built, reviewed twice. *Take back* deletes a thing for who added it, within a day, while nothing names it and nobody else has changed it or added a file. An addition that is sent again changes the thing only where nobody else has since. The panel Chatter comes with AP19, whose repairs need it too, once AP18 has a household's notices say HOME's words. A box is scanned in Move once there are labels (AP26). Photos are read anew at each view, so that nobody reads one from the browser's store who has lost access. Not done: an idea linked to a place or thing |
| AP17 | `HA-MAPS` with the LocalMap panel; places, things and boxes in search and `RecordRoutes.js`; quick create's Belonging | built, reviewed twice. The layers have no `viewPermission`: they are listed for everybody who has HOME's map profile, and are empty without the right. A thing or place with no point is shown where the nearest place around it is. What moves a thing or a place, or gives a home another address, ends the points that were chosen, and says so; *Remove from the map* takes one away. An estimate by postal code is never saved. Search has places, things and boxes by name, number and serial number, not what is gone. No demo point, as an invented one may be a real home. Vehicles must add their plates to `SOUGHT` in `BelongingFinds.js` and lead `assetDetail` to VehicleDetail (AP21, AP22) |

### Stage 4: repairs

| Phase | Scope | Status |
| --- | --- | --- |
| AP18 | `HA-MEMBER` (§8.1, §15): one test of who belongs to an organization, for the six files of Maintenance; the notices of a report, of given work and of planned work find a household's people by `Access.js` `heldIn`, and say it in HOME's words with HOME's link; the generation job enters the household of a plan; no reminder of Mantle's own for a household's planned work. Work orders of a household left out of the lists of tasks (§11) | built, reviewed twice. Somebody who lives in a household is its `PrtMember`, in `MaintenanceAccess.js` `peopleOf`. Three topics of a household's own, since shared ones would show in BOSS too and have one switch for both. A notice opens the thing or the place until AP19 has the repair's page. The job works each plan in its organization's scope, with no mode, and what it makes is given to nobody. A repair is given to who may do repairs and see them, and who loses that right keeps what they have. The candidates of a household are names only, as what somebody does at work is not told at home. No task becomes a repair, or a repair a task, but by Maintenance (`RepairTasks.js`). Plans name no team at home. Repairs are in no list of tasks; those of somebody who left are listed nowhere until AP20 |
| AP19 | ReportProblem, RepairsFind, RepairDetail, service done (§8.1 to §8.3), over `ironstone.home.RepairServices`; the panel Chatter on repairs, things and places | built, reviewed twice. `HouseholdRepairs.js` (Mantle) reads a report and its work as one, at one address. Files and messages stay on the report, which the page says to who writes. One solid button, for whose turn it is; taking over asks first and is told. A press on a page that is old is refused, keeps the form, and can be sent again (`shownOn` of the framework). One contact and one visit for a repair, the visit an event in the household's own calendar, and one moved into another calendar is left alone. Narrower than the design, and corrected there: whether a thing can be used is asked only when it is not fixed, Messages has notes alone, four photos on the page, no `<` or `>` in titles and details. No shopping, spending or project until those apps are there. The terminal was tried, but no repair was finished in it |
| AP20 | Around repairs: `HA-TODAY`, the source of Home & Auto; repairs in search and `RecordRoutes.js`; quick create's Report a problem; repairs of somebody who left under "Needs someone". Walks: `RepairKeepsHistoryWalk` without its spending, `TwoOrganizationsWalk` | built, reviewed. On Today: what is mine and due, *Also yours* for what waits or has no day, and for anyone what is marked Now or came due of a plan. The badge counts a repair of mine that is due, planned for today or earlier, or marked Now. An address that opens a dialog carries the revision it was read at. Who had a repair is told when somebody else takes, finishes or drops it. Leaving, or becoming a guest, frees their repairs and ends their follows of what they may not open. Both walks pass. The day of a repair is the household's, as a chore's is. No real phone has tried it |

### Stage 5: vehicles, and the first release

| Phase | Scope | Status |
| --- | --- | --- |
| AP21 | `HA-METER`, `HA-PAPERS`, `HA-ENERGY`: the records and their services (§7.1 to §7.3), with a `RecordLinkType` row for `AssetEnergyEntry`, which Money's button needs | built, reviewed. Specs in Mantle: EnergyUse, BelongingMeters, BelongingVehicles, BelongingPapers, BelongingEnergy, VehicleAccess, VehicleLocks; in BOSS: HomeThingsApart. Care plans do not take a thing's own meter yet (AP23). Not in a full run |
| AP22 | VehiclesFind, VehicleDetail, HomeAutoSettings; fuel and readings as CSV; papers that end soon in Today and on HomeAutoHome. Walk: `ChoresOnlyWalk`, which needs every kind of record there is | built, reviewed. A vehicle's page shares BelongingDetail's parts (`ThingParts.xml`), and its address as a belonging leads to it. The forms of a reading and of fuel ask `check#AssetReading` what they need. `ironstone.home.HomeAutoSettings` has what the household set, and its numbers are used on Today, the start page, Vehicles and in a chore's form. Specs in HOME: HomeVehicles, HomeVehicleReadings, HomeVehiclePapers, HomeAutoSettings, and VehicleForms in the browser; in Mantle: more in BelongingMeters, BelongingVehicles and VehicleAccess. The walk passes. Without Money nothing says what fuel cost. Not in a full run |

With AP22 the slices A to E of §14 are complete: what the design calls the first release.

### Stage 6: next, before Projects needs anything of it

| Phase | Scope | Status |
| --- | --- | --- |
| AP23 | `HA-EITHER` in `WORK/MaintenancePlans.js` (§8.4), with a meter that has no catalog product, by AP21 | |
| AP24 | CarePlansFind, CarePlanDetail; Care in the menu; care that is due in Today; the paused job on Home Lab's readiness list | |
| AP25 | The rest of `HA-VALUE` with InsuranceList as PDF and CSV; `HA-LOAN` with Loans, and things to return in Today | |
| AP26 | `HA-LABELS` with BelongingLabels; `HA-IMPORT` with BelongingImport | |
| AP27 | Everyone as a week grid and the chore week as PDF; turns that change each week or month; repairs as a board; the history of a thing or vehicle as PDF and CSV | |
| AP28 | Wrap-up: the terminal twins checked, words in mr-l10n (Spanish, Chinese), [the attack surface document](../docs/security/Attack-Surface-Apps-HOME.md) and `docs/security/Attack-Surface-Data.md` of mr-moqui, README and release notes, `plans/Testing-Needed.md` for a phone, the full run | |

### Stage 7: the calendar, after Projects' PP5

| Phase | Scope | Status |
| --- | --- | --- |
| AP29 | The layers Chores and House & car (§1.3), off until chosen, on `HK-CALENDAR` as [Projects' plan](impl-projects.md#hk-calendar) builds it. Their owner services answer what the app shows this person: a chore's name and day, a repair, care that is due, a paper's end. Covered by the full run of Projects | |

A screen's terminal twin comes with the screen.

### Contracts for the later apps

#### HK-PAGEQUEUE

What AP1 builds, and what Projects, Kitchen and others rely on:

- **Handlers have a name.** `moqui.pageQueue.register(name, {join, answered, refused})`, by the script of a page. What waits outlives the
  page, so it keeps the name and no function. `moqui.pageQueue.send({by, record, key, path, parameters, params, second, words})` puts one in:
  `by` is that name, `record` the record it changes, `key` what is done to it, and `words` say it to a person ("Clean the bathroom: Done").
- **Order is by record.** Changes of one record go in the order they were made, whatever their keys. One is sent at a time.
- **`second`** says what a second one with the same key does while the first was never sent: `add` it, `replace` the first, or `join` it by the
  screen's function, which answers the joined values, or nothing to let it wait as its own (Kitchen joins at most 200 lines). **One that was
  sent once is never changed**, as it may have arrived: the later one waits behind it with a `clientRef` of its own.
- Every one carries its `clientRef`, the page parameters of the page it was made in (so the household it was made for), and `pressedDate`,
  when the person did it. A transition takes the `clientRef` as its operation key, so what arrives twice is done once, and the date only
  within bounds that its service checks. A change that is kept names no revision, unless the screen wants a refusal when the record changed.
- With no connection, and on 408, 425, 429 and 5xx, it is tried again after 2, 5, 15 and then every 60 seconds. On 401, and on a 403 that gives no
  reason, all are held until the person signed in again. It arrived when the answer is 2xx, is the server's own (JSON or empty, not the sign-in page
  of a network) and carries no errors; `answered` then runs, and the page draws itself again by `moqui.inPlace.reload`, unless `answered` says that
  it drew the answer itself (a list that somebody has a finger on).
- **An answer may refuse parts.** A transition that takes several changes at once answers `refusedList`, `[{clientRef, words}]`. The queue reads it
  itself, so nothing is lost when no page of the app is open, and keeps each part as a refusal of its own, for that row, with the values of the
  whole change. Retry sends the whole again, with `discardedRefs`, the parts that the person gave up meanwhile. The service leaves those out first
  and does not list them. It answers each other part by its own `clientRef`, those already done as before, so it keeps no receipt for the whole:
  that would answer a Retry with the first answer.
- **Any other answer is a refusal.** It stays, with the server's words, until Retry or Discard, and holds up nothing behind it. Its row shows it
  where the page is open. A change that the server goes on failing with a 5xx can be discarded too, though it may have arrived.
- **The shell sends, whatever app is open.** `WebrootVue.qvt.js` starts the queue beside `moqui.chat.start` when something is kept, and when
  the connection is back. With no page of the change open, a refusal is told by `moqui.notifyMessages`, with its words and Open, which goes to
  the page with the row. Chat has no such place: it shows a message that was not sent in its room alone, and the shell only counts them in
  the question before a sign-out (`logoutClick`, `moqui.unsentCount`). That question counts these too, refused ones included.
- `moqui.pageQueue.waiting(record)` answers what waits or was refused for a record, each with its values, words and state, and tells the page as
  that changes. `take(clientRef)` takes back one that was never sent.
- In a browser it is kept in `localStorage` for the account, sealed by `moqui.sealUnsent`, under a prefix of its own that a sign-out and
  another account's sign-in remove; other tabs follow it by `storage` events, and one tab at a time sends. At most 200 of 64 KB each; one
  more is refused at once, said by its row. In the desktop and phone apps it is in the page alone, and the page asks before it is left.
- An `xml` screen uses it by a component around its buttons, `m-queued`, so no element of the screen's XSD changes. It says "Waiting for a
  network" by the row. No answers are kept: a reload without a network shows nothing.

#### HS-HELP

What AP2 builds, and what Projects and School rely on:

- `mantle.work.HelpServices`: `request#`, `answer#`, `end#`, `withdraw#` and `find#WorkHelp`, with the kinds help, review and swap. Only
  `find#` and `withdraw#` (one's own question) are for a page to call. The others are called by the service of the app that owns the record,
  which has checked who asks and does what a yes means, in one transaction.
- **The owner of a kind of record registers one service**, `RecordLinkType.helpService`, which implements `define#WorkHelpOwner`. For records and a
  kind of question it answers whether every member may see the record, whether this person may answer, whether the question ends as the record
  closes, and whether the asker still sees the record (`seesRecord`), without which they are not told of an answer. A plain task of the household
  has Mantle's own. `request#`, `find#` and `answer#` ask it.
- A request names its record (School's the `LearningItem`, never its task), its household, also where the record names none, who asks, and
  one person or nobody. One that names nobody is refused unless every member may see the record.
- **Who may answer:** the one asked, or for one that names nobody whom the owner admits. The owner may admit others beside the one asked, as
  School does for a required review. For a chore: a swap and help, who has `CHORE_DO`; a look, who has `CHORE_ACCEPT` and did not do it.
- **An answer is yes or no**, with words, and keeps who answered and when, also when that is not the one asked.
- **Who finds it:** the one who asked, the one asked, and for one that names nobody whom the owner lets answer. `find#WorkHelp` answers nobody
  else, an organizer neither, and says nothing of how many there are.
- One open request of a kind for a record and who asks. Asking the same person again answers with the open one. Asking another person, or anyone,
  withdraws one's own and makes a new one, and the one asked before no longer reads the record by it. Nobody's question goes, or is told, because
  somebody else asked. The first answer closes it, under a lock on its row; the second person is told who answered.
- The one asked reads the record while the request stands and after they answered, until the owner ends the request or their place in the household
  ends or becomes a guest's. `WorkHelp.js` `askedOf` gives the condition, which an owner puts in its own rule and may narrow. It gives no right to
  change anything.
- **The owner may end a request whoever asked it, answered or not:** `end#WorkHelp`, by its kind of record with its id, or by record, with the kind,
  who asked and the one asked where they are given. It ends what somebody asked as they give the thing up, and at a yes it looks whether the asker
  still has it. It tells nobody. An answered one keeps its answer and gets the date it ended, and `askedOf` leaves it out from then on. School calls
  it for open and answered ones as a helper's row ends while their place in the household stays, and as the learner takes an answered one back.
- **When it ends by itself:** help and swap as the record closes, a review not, unless the owner says otherwise for its kind. Taking the closing
  back does not open them again. A chore's look does, since a chore that was skipped needs none; School's optional look stays. For a task a service
  ECA on its status does it; the owner of a record that is no task calls `end#WorkHelp`. Open requests by and to a person end with their place in
  the household (`PARTY/HouseholdLeaving.js`).
- WorkHelpAsked goes to the one person asked, WorkHelpAnswered to the one who asked. Nobody else is told, and a request to anyone sends
  nothing.

#### Chores on Today's badge

What AP11 builds. The badge counts Mantle's own part today (`MH/service/ironstone/home/Today.js` `dayCount`), and asks no app:

- **A count of the app's own,** `count#TodayItems` beside its source, named in the app's row of `Apps.js`. A push of the counts has no page, so it
  cannot ask the shell for the sources, and reading every source for a number would be slow. `dayCount` asks each app that names one and is on for
  the person in the household in use, by their row and not by the shell. Chores names one, and since AP20 Home & Auto: the repairs and care given to the
  person that are planned for today or earlier, due, or marked Now, and do not wait for something.
- **What counts:** a chore given to the person that is due today or earlier, once for each chore. Not one for anyone, one that was put off, one
  that waits for a look, or a question to them. So the number agrees with what the page lists as theirs from earlier and for today.
- **Late:** the second number has those whose due date passed, and a child gets none, as today.
- **BOSS's badge** has no chore. **An app whose count fails** is logged by name and left out; the others count.
- **A push** follows a change of the chore's task by the rules that are there (`MM/entity/ShellCounts.eecas.xml`). A chore put off or taken by
  somebody else is a case of the spec, as is a person in two households, for whom the page asks.
- One query with an index. It is measured on the household of [the core apps' plan](impl-core-apps.md), where the badge takes 35 ms.

#### A capability that comes with its app

What AP8 builds, and what the bundles of every later app rely on:

- `HouseholdBundlePermission.appKey` names at most one app. A row with no app is as today. An organizer's permission, one of an extra bundle
  (the money) and a sealed one are never tied to an app: such a row gives nothing and is logged as an error. So an app switch still asks for no
  recent sign-in.
- As an app turns on for a person, they get the rows of their bundle for it that are not optional, under the check of who may give what
  (`requireGive`). As it turns off, those rows end, marked `endedWithApp`. What an organizer added by hand stays. What an organizer took away
  while the app was on does not come back with it: only what ended with the app does.
- One function in `PARTY/Household.js` does it for every way an app turns on: `startsWith`, `comesWith`, `changeKind`, `storeApps`, and an
  accepted invitation. For a person with no account, what waits for their next one goes by the apps that are on for them then. So Sam, who
  gets Home & Auto first and an account later, can look things up.
- `keepApp(member, appKey, {isWanted, isGiven})` for a rule of an app that turns on with a thing given to somebody: only as one is given
  (`isGiven`), so an app that an organizer turned off stays off until the next. For a guest it also turns the app off with the last, where a rule
  turned it on: one that an organizer turned on stays. For a member or a child it only turns it on (School, SP5). It is called with `isGiven` too as
  a member becomes a guest while things remain, since the change of kind ended the app. The household is held before the row of the thing. Its
  caller has checked the right to give that thing, so the rows of the bundle for the app come as by a rule, without `requireGive`: a child who asks
  an organizer to be their helper is not refused.
- An organizer gives what they hold or their own bundle lists as not optional. So each permission that a child's or a guest's bundle has, with an
  app or to be added, is in `HOME_ORGANIZER` too, or nobody can give it: `MAINTENANCE_ASSIGNED_VIEW` is such a one. A member who adds people
  and has not the app on themself is refused where the new person's start brings something of it; the page says what they lack.

## 3. Order

Three workers at most. Phases in one batch touch different files, except those named in [the rules](#1-ground-rules).

| Batch | Worker 1 | Worker 2 | Worker 3 | State |
| --- | --- | --- | --- | --- |
| A | AP1 | AP2 | AP3 | on local master, not in a full run |
| B | AP4 | AP8 | AP13 | AP4, AP8 and AP13 on local master, not in a full run |
| C | AP5 | AP14 | AP18 | AP5 as A; AP14 and AP18 on local master, not in a full run |
| D | AP6 | AP7 | AP21 | AP6 and AP7 as A; AP21 is merged |
| E | AP9 | AP15 | | on local master, not in a full run |
| F | AP10 | AP11 | AP16 | on local master, not in a full run |
| G | AP12 | AP19 | | on local master, not in a full run |
| H | AP17 | AP23 | | AP17 on local master, not in a full run; AP23 open |
| I | AP20 | AP26 | | AP20 on local master, not in a full run; AP26 open |
| J | AP22 | | | on local master, not in a full run; the first release is complete |
| K | AP24, then AP25 | AP27 | | |
| L | AP28 | | | with the full run |
| M | AP29 | | | after PP5 of Projects |

AP12, AP17 and AP20 all change `HomeSearch.js`, so they are in three batches. AP20, AP22, AP24 and AP25 change the source of Home & Auto in
Today and HomeAutoHome, so they follow each other.

To be tried first in their phase, as they could change its shape:

- **AP4:** a failure in the rule leaves the person's Done as it is. The rule runs in the transaction that closes the task, and on PostgreSQL a
  statement that fails ends the whole transaction. So it locks the chore's row first and looks before it writes, and the unique key is the last
  guard. If that is not enough, it runs under a savepoint or after the commit, with the job behind it.
- **AP7:** a chore as managed work: every generic path refuses it, and the chore's own services still close it.
- **AP18:** a job with no user in a household's mode, for one plan after the other.
- **AP1:** a press that waits while its page is drawn again in place.

**Against [Projects' phases](impl-projects.md#3-order).** Projects can start beside this plan, with this order where both change the same files:

| First | Then | What both change, or what the second needs |
| --- | --- | --- |
| AP3, AP18 | PP3 | `WORK/HouseholdTasks.js`, and what of a household's work is in lists |
| AP6 | PP5 | `WORK/CalendarDavServices.xml` |
| AP8, AP9, AP15 | PP6 | `Apps.js`, bundles, `MoquiConf.xml`; the capabilities of its app by AP8 |
| AP12, AP20 | PP10 | `HomeSearch.js`, `HouseholdLeaving.js`, the actions of Today's items |
| AP12 | PP11 | `HouseholdInvited.js`, `HouseholdGuests.js`; `keepApp` of AP8 |
| AP1, AP2 | PP13 | It is built on both |
| AP20 | PP18 | Repairs must be there |
| PP5 | AP29 | The calendar layers |

Some pairs change the same files and are not in work at the same time, in either order: AP3 with PP1 and PP1b, AP13 with PP1b, AP7 with
PP2, AP6 with PP2 ([the files](impl-projects.md#3-order)). AP3 and AP13 come before PP2b, which adds this app's records to its rule.

## 4. Decisions

The user's: Chores has a launcher entry and a grant of its own, and an app switch asks for no recent sign-in (both December 27, 2026); chores that
are due count on Today's badge, and a raise of a test budget is asked for each time, with the measured share (both December 31, 2026).
[The initial design](initial-design.md#7-delivery-proposal) asks that a review that was chosen explicitly works, which is why AP7 is in the
first release.

The design's open points ([§17](design-home-auto.md#17-open)) are not answered. The plan goes by the recommended answers:

| Assumed | Needed by | With another answer |
| --- | --- | --- |
| Turns are in the first release, hidden under More | AP3 | AP9 leaves out the order in ChorePeople; the records stay |
| A member who is no organizer changes other people's chores | AP3 | `CHORE_EDIT` moves to the organizers' bundle |
| A child names no other child directly | AP3 | `CHORE_DO` allows it, and the one named can say no: a question of a fourth kind in AP2 |
| A chore that was not done stays | AP9 | Another default in the form |
| Ideas suggest no look | AP10 | A list in `HA-IDEAS` |
| No private belongings | AP13 | An audience on `Asset`, in the filter, search, maps, files and the insurance total: a phase of its own |
| No lookup of barcodes outside | AP16 | A setting, and a row in the attack surface of outbound calls |
| No own kinds of belongings, no reserving of the car, no allowance from chores | — | [Later](#6-later) |

The plan's own:

- **The chore's actions are Mantle's services, and every page and protocol goes through them or through the task.** HOME has words and
  combined calls, no rule.
- **Everything a chore needs is seeded in Mantle**, so that BOSS could use the records. No BOSS screen shows them.
- **The next date is a function of plain values** (schedule, zone, due date, moment of closing, dates used), so each case of the table is a
  line of a spec, without a database.
- **Who may change a chore is decided once**, in the chore services' own file, and `HouseholdTasks.js` asks it. CalDAV passes that file as
  Mantle's own call, so it goes through the chore's services instead. All follow the same table.
- **A change that waited is judged by what it does, not by a revision.** Start and then Done, kept in a page, would else refuse each other.
- **Capabilities follow the app** (§1.1), because Mantle asks for a capability on many paths and for the app on none. It is a rule of Mantle's
  bundles and not of HOME's `Apps.js`, since a person starts, joins, changes kind and gets an account in Mantle.
- **A household's row is kept from administrators before the first one is written.** So AP13 comes before every screen of stage 3.
- **Reports, given work and planned work have topics of a household's own** (AP18). The plan was to keep Mantle's, but a notice of home would
  then show in BOSS's list too, and one switch would turn off both.

## 5. Findings

Of the review of the design against the code, December 31, 2026, by reading alone. From FA41 on they come from the build of stage 1 and its reviews, and were
seen in a run. The design is corrected in each.

| # | The design said | The code | Now |
| --- | --- | --- | --- |
| FA1 | The tasks' Undo hands a chore over to `reopen#ChoreOccurrence` | `WORK/WorkUndo.js` refuses each purpose of the group `EngTaskOwnService` (NOT_UNDONE_HERE). The group is there and empty | `WepChore` joins it, which also leaves chores out of Mantle's Today and Commons' lists. Today takes a chore back through its source |
| FA2 | Through the task services only its assignees change a chore | `WORK/HouseholdTasks.js` lets every member and child change each task of the household, and give it away | A line for chores there, which asks the table of §4.3 (AP3) |
| FA3 | The rule follows `WorkEffortRecurringTaskNext` | `make#NextRecurringTask` keeps today's date, also when its time has passed. So a daily chore done this morning would come again today | Helpers are shared, that line is not |
| FA4 | Undo withdraws the next occurrence; chore and date are unique together | Withdrawn is `WeCancelled`, which would make another next one. Done again then wants the date that the withdrawn one has | The outcome is written first and the rule passes it by; the same occurrence is opened again |
| FA5 | A status flow of the chore's own | The moves of a flow with `StatusFlow.managedBy` are open to all work (`WORK/WorkRules.js`) | The flow is seeded without it |
| FA6 | All ways of closing end in `update#WorkEffort` | True for each move that a flow has. `WorkUndo.js` and `WorkAccess.js` `writeStatus` write past it for a move that no flow has | The job finds a closed occurrence with no next one, whatever closed it |
| FA7 | A table of nine cases | donetick, grocy and the code show more: a Done sent late, the 31st, the hour that a clock change leaves out, paused and resumed, another time zone, an open turn of somebody who goes away, done exactly a week late, a turn that is skipped | Rows in §4.2 and §4.3, each a case of AP4's spec |
| FA8 | `HC-*`, `HP-UNDO` and `HP-NOTICE` are to come; two date faults of repeating tasks are to be fixed | All built. The faults were fixed on December 27, 2026 (mr-mantle `4e795aaf0`) | §15 says so; the question is gone from §17 |
| FA9 | Today gives a chore all its actions | *Snooze* goes to Mantle whatever the source, the badge asks no source, and an action can ask for a sentence and not for a person (`MH/service/ironstone/home/Today.js`, `Day.qvue`) | The source leaves out what was put off; a choice of a person comes in AP11; the badge asks a count of Chores (the user's answer), AP11 |
| FA10 | Five words of a state | `WORK/StatusWords.js` has Waiting for a task on hold; Needs help is no status | §3 |
| FA11 | An app that is on gives its capabilities | A group opens the root alone, and scoped permissions are given one by one (`PARTY/Household.js` `storeApps`, `storePermissions`) | A field of the bundle's row in Mantle, for each way an app turns on: a start, an invitation, a change of kind, the switch, a first account (AP8) |
| FA12 | A phone's Completed, Cancelled and reopened are Done, Skipped and Undo | A refused move answers 409. Cancelled tasks are left out of the collection, and a delete ends the assignment's row directly (`CalendarDavServices.xml`) | AP6 |
| FA13 | The queue of `WebrootChat` as a part for any screen | Two queues are there. Chat's knows only chat's answers and keeps one kind; `WebrootMediaProgress.js` keeps the newest of a key. The prefixes that a sign-out removes are a fixed list in `MoquiLib.js`, and the apps keep Media's in the page alone | A part of its own, with chat's rules for trying again and Media's for replacing (AP1) |
| FA14 | `HS-HELP` is refused for a record that not everyone may see, and withdrawn with its task | School's learning tasks name no organization, and a registered record need be no task | The owner says who may see it, who may answer and when it ends, and the request names its household (AP2) |
| FA15 | `HA-MEMBER` names five files | `WORK/MaintenanceProcedures.js` has the same list of relationships, a sixth | Added |
| FA16 | A new report is told to the household's holders of `MAINTENANCE_PLAN` | `triageNotice` (`MaintenanceIntake.js`) and the notice of planned work (`MaintenancePlans.js`) look for user groups. A household's grants are `OrganizationPermission` rows, so nobody would be told | By `Access.js` `heldIn` (AP18) |
| FA17 | It must be checked that the job reaches a household's plans | It does not: with no user and no household, `MaintenanceAccess.js` `covers` leaves every household out | The job works each plan in the scope of its own organization. It enters no household's mode, which needs a person who is signed in (AP18) |
| FA18 | The new records get filter rows | `Asset`, `Container`, `Facility`, `Request`, `MaintenanceSchedule` and `MaintenancePolicy` have no household row in `MANTLE_PRIVATE_CONTACT` (`MM/data/10-seed/01OrganizationFilterSets.xml`), so an administrator held to no organization would find them | AP13, before the first row |
| FA19 | Rooms are under a home that the household owns | A row's own owner is what that filter reads. And a box with no place is found only with `STOCK_MOVE` (`MANTLE_USER_ORG`) | Each room names its owner, each box has a place |
| FA20 | The map adapter refuses a place without `MAINTENANCE_RESOURCE_VIEW` | `MapPlaces.js` `facilityRead` and `assetRead`, and `get#RecordLinkInfo`, ask for the organization alone. A person with Chores alone would open a thing's files by its link | Both ask for the capability in a household (AP13) |
| FA21 | Nothing | A work order is a `WetTask` of the household, so Commons' list, a guest's things, invitations and the search for tasks would show it (`HouseholdTasks.js`, `HouseholdGuests.js`, `HouseholdInvited.js`, `HomeSearch.js`) | Left out in AP18, as chores are in AP3 |
| FA22 | The two topics need `HC-CONTEXT` for their links | The links of BOSS and the titles ("Work order … assigned to you") are the topic's own | Three topics of a household's own, with its words and a link through Today's `openRecord` (AP18) |
| FA23 | A reminder is set by the person it reminds | `MaintenanceWork.js` `remindAssignees` makes one for whoever has planned work | Left out for a household (AP18) |
| FA24 | PlaceContacts writes `FacilityParty` by its entity's services | They check no capability, and somebody's own contact would be shown to everyone | `store#PlaceContact` (AP15) |
| FA25 | A chore, thing or repair opens from Today, search and a notice | `RecordRoutes.js` knows kinds as code: people, tasks, events, pages, drives, rooms. An occurrence would open as a task of Commons | AP9, AP17, AP20 |
| FA26 | Search finds chores, things and repairs | The kinds of `MM/service/mantle/search/HomeSearch.js` are code | AP12 (chores, done), AP17, AP20 |
| FA27 | A guest can be given one chore; leaving ends turns | Invitations, a guest's things, leaving and a place that gets an account each have a list of kinds, where a task is one occurrence | AP12 (done) |
| FA28 | AddBelonging opens the camera | A form's `file` has no `capture`; a phone offers its camera for pictures | As it is |
| FA29 | Nothing reaches the ledger | Confirmed: `MM/service/AccountingLedger.secas.xml` posts for receipts, issues and variances alone, and depreciation needs a type that a belonging does not have. A report with an operation key writes a `PostingOperation`, which is no entry | A spec in AP14 |
| FA30 | `RepairKeepsHistoryWalk` records spending; repairs have buttons for Money, Kitchen and Projects | Those apps come later, and the later one builds the join | [Later](#6-later), and the walk without its spending |
| FA31 | A meter without a catalog product works for readings | `recordMeter` takes a meter's type for a thing with no product, but keeps no unit and lets a reading fall. A care plan refuses such a meter (METER_REQUIRED) | `HA-METER` before care plans (AP21, AP23) |
| FA32 | A chore that moves on closes at the end of its day, and the next date is after the moment of closing | The job closes Monday's on Tuesday, so a daily chore would skip Tuesday, and each second day after it | It closed on the day that passed (§4.2, 6 and 7) |
| FA33 | Closing one that is closed changes nothing | A Done pressed at 23:50 without a network would be lost to the job at 00:10 | A press from before takes the place of "the day passed" (§4.3) |
| FA34 | The rule counts from when the person did it | `set#TaskStatus` has no such parameter and writes now; `put#DavObject` reads COMPLETED and gives it to nobody for a task that exists | The chore's services write it on the occurrence first, and CalDAV calls them (AP5, AP6) |
| FA35 | "After it was last done" is the day of closing plus the interval | Due January 22, done on January 1: that is January 22 again, whose key is used, so there would be no next one. Skipped on January 3, it would be back on January 24 | §4.2, 2 |
| FA36 | Each action has `expectedRevision` | Start raises the revision that a Done kept behind it names | Start, Done and Skip name none (§10.3) |
| FA37 | A box has a photo, and a filter row as the others | `Container` names no organization, and no `RecordLinkType` row is there for it | Its row goes by its place; a row for its files (AP13) |
| FA38 | Nothing | `MANTLE_PRIVATE_CONTACT` finds nothing in a view that has no alias of the field it asks for, and it is the one set that holds an administrator with no organization selected. `ReturnableReceiptView`, `OrderHeaderPartFacilityStatus`, `ShipmentReceiveFindView` and `ShipmentShipFindView` have none of the owner. With an organization's set beside it `filter-through` passes over the member (`CORE/user/filter.rs`) | Aliases and a spec with the new rows (AP13) |
| FA39 | Deleting on a phone is "I can't this time" | A helper has the to-do too, and the collection lists finished ones for 30 days | §4.4, AP6 |
| FA40 | An open occurrence that nobody moved keeps its local day in another time zone | Nothing says whether one was moved, and a phone moves it as well | `movedDate` and `movedTime`; the job works the due date out again (AP4) |
| FA41 | A change that waited is done when the server answers | A lasting 200 with other text, such as a page to sign in, was taken for a yes, or blocked the queue | Arrived is JSON or an empty 2xx (AP1) |
| FA42 | One open question of a kind for a record | The second asker ended the first one's question | One for each asker; the owner of the record ends what somebody asked as they give the thing up (AP2) |
| FA43 | Lock the chore first | `update#WorkEffort` locks the task before any entity rule runs | The service ECA `ChoreOccurrenceHeld` runs before it; `WorkHelp.js` and the locks of `WorkFieldRules.js` and `WorkPeriods.js` hold the chore first too |
| FA44 | A failure in the rule never undoes a Done | A script has no savepoint: a service that reports an error rolls back the whole transaction | What cannot be worked out is left to the job, and a write that fails fails the Done (§4.4) |
| FA45 | "Every Tuesday", said on a Thursday | An RRULE counts the day it starts on as well, whether it fits or not | Counted from the first day that fits (`ChoreRule.js`) |
| FA46 | The next one is untouched when its revision is | The job, a change of the chore and an opening again raise it | Its own rows are asked (`ChoreTimes.js` `isUntouched`) |
| FA47 | A Done goes through `set#TaskStatus` | It knows no time but now, has no way from a passed day to Done, and refuses managed work | `complete#ChoreOccurrence` writes the task itself (AP5) |
| FA48 | A reminder is copied to each occurrence | Its notice named the task, which a lock screen shows, and one whose moment was over went out at once | It says "A chore"; one that a move, an Undo or another zone puts in the past counts as sent |
| FA49 | What the services refuse is a 409 | Tasks.org sends no tag, and one error ends its sync of the whole account, again at each try | Without a tag nothing is refused: 204, and the to-do gets another tag, so that the phone reads it again (§4.4) |
| FA50 | Nobody looks at their own work | Giving up, a swap, One more thing and a Ready taken back each forgot who had worked | A part in the work lasts until the occurrence is closed, by the log (`ChoreLooks.js`) |
| FA51 | An app that is on gives its capabilities | The switch, an account that changes hands, a merge of two records and an invitation read them at once | Each holds the household first, before the account and before the two parties (AP8) |
| FA52 | A chore's panel of files shows the chore's own | RecordFiles brings a picker of every drive the person reaches, which a missing parameter alone turned off | Chores lets through a list of its requests and refuses every other by name (AP9) |
| FA53 | A refused change is told at its row | The row is gone when somebody else did it or the chore was paused, and the refusal was kept with nothing to say so | `m-queued-rest`, for every app (AP9) |
| FA54 | A field hidden by its rule | A rule that names a hidden field still held, so fields of another choice showed | A hidden field counts as empty for the rules that name it (`ScreenQvt.js`, AP9) |
| FA55 | A day is a day | `ec.l10n.format` puts a date in the reader's zone, a day early west of the server | `calendarDateText` for a day; chores and a guest's last day (AP9), birthdays and the last day of a media share (AP10) |
| FA56 | Any act on a card is refused when it is too late | An old page could give away, skip or move a chore that somebody had started since | The pages send the revision; a stale one is told so in words, and nothing is written (AP10) |
| FA57 | Each source of Today stands alone | One bad item of a source emptied the whole day | Each is read and checked in its own attempt, and named when it fails (AP11). A slow source still holds up the day: for AP28 |
| FA58 | A Done that waited is answered | Today told nobody when somebody else had done it and another page was open | The answer carries its message, told once on whatever page is open (AP11) |
| FA59 | `MANTLE_PRIVATE_CONTACT` keeps a household's things | Services that read past the filters showed them: an employer's list of what a person holds, and Maintenance's due plans, compliance and status report | Each leaves out what a household owns (AP13) |
| FA60 | A filter costs a business nothing | The filter of a place brings an inner join, and a thing without a place was lost to an administrator with no organization | A second, optional member for the filter alone, `FOWN` (AP13) |
| FA61 | Nothing | Eighteen services named households among the organizations of a business, for an administrator with no organization | Built beside this plan: sixteen leave out households and what one owns (`Households.js` `ofBusinesses`, `ofBusinessParties`), with `HouseholdChoices` in Mantle and in BOSS. The two `get#MediaStorage` name them as before: they offer storage to households, for who runs the server |
| FA62 | A box has a number | The number of a container is unique on the whole server, past the filters: a household's box 78 refused it to a business | Numbers and scans of a business leave households out (AP14) |
| FA63 | The set-up of an app runs as who turns it on | A server administrator's filters refused to write a household's home | It runs as the system, for the household whose app was turned on alone (AP15) |
| FA64 | The log says who changed a thing | It has no row of the first value of most fields, so a serial number that somebody else filled in was written over by a resend and gone with Take back | `store#Belonging` compares the thing before and after, and notes what the log left out |
| FA65 | A list may read the page's values in its rows | Each row that reads a value which holds the whole list makes an export's time grow with the square of its rows: 13 s at 2,000 | The list and its revisions are values of their own: 0.2 s |
| FA66 | A chore's thing is a belonging | `store#Chore` took stock and things that were sold | Refused; one that a chore has already stays |
| FA67 | A map dialog saves against the record it opened | Its version held the point alone, so a save put the old place's point on a thing that was moved meanwhile | A household's version has the place, its parents and the address |
| FA68 | The line "The warranty is for life" in the notes | It is known only in the language it was written in | `Asset.warrantyForLife` |
| FA69 | A layer of a map asks for a `viewPermission` ([initial-design §3.9](initial-design.md#39-maps-places-and-geographic-information)) | The framework then reports the layer as missing to everybody else | None, and the layer's service answers nothing without the right |
| FA70 | Who lives there holds and resumes care (§8.3) | The status flow asks for a user group of a business, so each member was refused before the work had started | A household's grant is asked in its place, and the log names who did it (AP18) |
| FA71 | Maintenance offers who may do the work | It ranks them by hours, skills, courses and licences at their work, read past the filters | A household gets names alone, of who may do repairs there (AP18) |
| FA72 | A repair is known by its purpose | Any service of tasks could give a household's task that purpose, and it was gone from every list | Refused in both directions by the rule of the record (`RepairTasks.js`, AP18) |
| FA73 | Followers are told of a message | The notice of Chatter names only tasks by name ("Request 100123"), and a link needs a `RecordLinkScreen` row: Home & Auto has none for a work order, and a request has none at all | Names and rows (AP19) |
| FA74 | Followers are told by Chatter | Mantle's data feed also told the reporter "Request Updated 100011", with a link to My Account | Not sent for a household's request (AP19) |
| FA75 | A notice says the note | Tags were stripped and entities left, so it read `&amp;`; for businesses too | Decoded once, and escaped where it is shown (AP19) |
| FA76 | The visit of a contact is an event linked to the repair | Who gave another day moved an event that somebody had taken into a private calendar | Only what is in the household's calendar counts, and a change made there meanwhile is not undone (AP19) |
| FA77 | A page that is old is refused | Leaving freed a repair without raising its revision; and Done on Today opened the page with a fresh one, so it finished what somebody else had by then | Both carry the revision (AP20) |
| FA78 | Who left is told nothing more | They still followed the household's records, and were told who did something on one | Their follows end, and the sending leaves out who may not open a household's record (AP20) |
| FA79 | Nothing of home at work | The shell's search and counts answer for every suite, for the person's own request, and the page shows those of the suite it is in | As it was: nobody else gets them |
| FA80 | Nothing of home at work | BOSS counted every `Operator` and every open order of a person: who drives the home's car held "equipment" as they left the company, and a repair at home was an open work order. The equipment list took its 100 before it left out what is of a home | What a household owns is left out first, in all three (AP21) |
| FA81 | A paper has a first and a last day | `AssetRegistration` has moments, so 30 June became 1 July as the household's zone changed | `fromDay` and `thruDay` for a household; a business's rows keep their moments (AP21) |
| FA82 | A reading has a day | On the day of a new meter two orders are right: the old one's last, or what the new one says | The one place where it fits, else it is asked (`READING_UNCLEAR`, `isBeforeReset`) (AP21) |
| FA83 | A lower reading needs a reason | A new meter may say more than the old one, and then the distance between them was counted as driven | A reason starts the count anew whatever the number, and stays with it on another day (AP21) |
| FA84 | Mantle's filters keep a household out of an administrator's view | Tools' Export has no filter set (`TOOLS_APP_ADMIN`), so who may export all data sees papers and things of homes too | As it was before this plan, and for the user to decide |
| FA85 | A form asks for a reason only when a reading is lower | It learned that from the refusal alone, and a reason that is sent without need starts the meter anew | `check#AssetReading` answers what is needed and writes nothing, and the form shows that field (AP22) |
| FA86 | A paper is renewed from the old one | A renewal with no last day was taken, and nobody was ever told of that vehicle's insurance again | HOME's form asks for the last day; the service takes one without, for other callers (AP22) |
| FA87 | An address of a belonging leads a vehicle to its page | A redirect as a page is drawn is answered to the shell in `X-Redirect-To`, which the terminal does not follow: it showed an empty page | `VehiclePages.js` `leadOn` answers the terminal with a 302. The redirect to HouseholdChoice in `HouseholdRoot.js` answers it as before (seen in the code, not tried) (AP22) |
| FA88 | A button of a row opens its dialog from a link | The id of a dialog in a list has the row's number, so a link of Today cannot name it | A dialog of its own beside the list, for the paper of the address and the revision it was read at (AP22) |
| FA89 | Add a paper writes a new one | A link takes the parameters that its target declares from the page's address. From Today's link, which names a paper, the dialog opened as a change of it, and Save wrote over it | Each dialog of a vehicle says each id, null for none. A form says what it was opened for (`formFor`), and one that adds is never a change or a renewal (AP22) |
| FA90 | A card has the next date | `find#AssetPapers` looked as many days back as ahead, so a paper that ended a year ago stood as the next date and hid the one that comes | It looks back 30 days and no more; a card has what is over beside what comes next (AP22) |
| FA91 | The household sets the days of warning | The same number said how long a paper that is over is told: with 7 it was gone after a week, with 90 it was told for three months | 30 days after, in Mantle, on Today, the start page and Vehicles (AP22) |

## 6. Later

| What | Why, and where it is built |
| --- | --- |
| "Make this a project", and the project on a repair | Projects, PP18 |
| Something to buy, and Add to shopping list | Kitchen's plan |
| The buttons to record spending on a repair, service done, fuel and a sale; cost per distance and with it VehicleCosts; the spending step of `RepairKeepsHistoryWalk` | Money's plan, BP14 |
| Chores done in an app that was started without a network | Needs `HK-APPOFFLINE`: what waits by Kitchen's operations (KP10), a screen opened without a network by [the plan for the apps offline](impl-app-offline.md) |
| Chores in a child's Assist (§11) | Child Assist is not built ([core apps §11](design-core-apps.md#11-child-assist)); its plan names the chore services among its tools |
| MovingHouse | Until then a box is moved with what is in it from its page |
| Required steps of a care plan; the import of a vehicle's readings and fuel | The design's own later |
| Reserving the car, own kinds of belongings, an allowance from chores | Open points of the design; no phase waits for them |

## 7. Verification

- A phase: its focused specs (`./moq test <component> --nobuild --spec <Name>`, `./moq test-client <component> --serve --spec <Name>`), and
  `moqui lint --screens`.
- A phase that adds an entity, a service, a permission or a topic also runs the specs that check all of a kind: `OrganizationRules`,
  `FilteredGrantWrites`, `OwnRightsLists` and `SecurityDocuments` of mr-mantle, and BOSS's `Notifications` where a topic changed.
- Access is shown from each side: Bob and Carol, Sam, a guest on one chore, a member with Chores alone, a person of Bob Jones Consulting who is
  not of the household, and an administrator with no organization.
- The walks of [§14](design-home-auto.md#14-delivery-and-acceptance) are acceptance specs, each run alone when it is written, in the phase that
  names it above.
- The pages are looked at in a running server as Bob, Carol, Sam and a guest, at 1280 and 390 px, and in the terminal.
- What needs a real phone goes into mr-moqui's `plans/Testing-Needed.md`: the task list of iOS and of an Android CalDAV client with Done, Skipped,
  reopened and deleted, a press without a network, the camera of AddBelonging, and a scan of a label.
