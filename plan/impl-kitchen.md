# IronStone HOME — Kitchen implementation

December 31, 2026 — planned, and corrected after its review: others can go by its phase numbers. No phase is built yet.

How [design-kitchen.md](design-kitchen.md) gets built, in phases that each end tested. This file names each phase's scope by the design's
sections and needs (`HK-`), and the design stays the place for detail. During the build it is the log: status and what each phase built,
decisions, findings against the code, and what is deferred. Section numbers without a document are the design's.

Kitchen is the fourth of the five apps after the core apps and Media: Home & Auto with Chores, Projects and School come before it, Money after.
It also builds needs of the framework that other apps use later: `HK-LIVE`, `HK-WAKE`, `HK-IMPORT`, and of `HK-APPOFFLINE` the operations of an
app that wait in the desktop and phone apps, each with its [contract](#contracts). The rest of `HK-APPOFFLINE`, an app's screens without a
network, belongs to no app and has [a plan of its own](impl-app-offline.md).

**Inputs:** [initial design](initial-design.md) · [core apps](design-core-apps.md) and [their implementation](impl-core-apps.md) ·
[Media's implementation](impl-media.md) (the pattern) · [Home & Auto's implementation](impl-home-auto.md), which builds
[`HK-PAGEQUEUE`](impl-home-auto.md#hk-pagequeue) · [Projects' implementation](impl-projects.md), which builds
[`HK-CALENDAR`](impl-projects.md#hk-calendar) · [Money's implementation](impl-money.md) ·
[Practices-App-Dev](../../../../../docs/dev/Practices-App-Dev.md) · [Entity-Watch](../../../../../docs/logic/Entity-Watch.md) ·
[Desktop-Client](../../../../../docs/ui/Desktop-Client.md) · [Build-Test](../../../../../docs/Build-Test.md)

Paths: `MM` is `runtime/components/addon/mr-mantle` of mr-moqui, `MB` mr-boss, `MH` this repository, `FW`
`runtime/components/base/framework`, `CORE` `crates/moqui-core/src`, `JS` `runtime/components/base/webroot/screen/webroot/js`. `KITCHEN` is
`MM/service/mantle/kitchen`, `PARTY` `MM/service/mantle/party`.

Sections: [1 rules](#1-ground-rules) · [2 phases](#2-phases) · [3 order](#3-order) · [4 decisions](#4-decisions) ·
[5 findings](#5-findings) · [6 later](#6-later) · [7 verification](#7-verification)

## 1. Ground rules

These are Media's rules, applied here as for Media.

- At most three agents at once, a reviewer included. Agents start no helpers of their own, and run focused tests only.
- Each worker has a worktree and the files of its phase. A file that several phases change (`Apps.js`, `Kitchen.xml`, the filter file,
  `RecordRoutes.js`, `QuickCreate.xml`, `Demo.js`, Settings) belongs to one worker in a batch, and the others' lines are merged after.
- When a batch is complete, a fresh agent that wrote none of it reviews it whole, access first. It gets the changes, not the workers'
  conclusions. Its findings go under [Findings](#5-findings), are fixed, and are rechecked with focused tests before the next batch.
  Link import with recipe files (KP25 to KP27) and the operations of KP10 have a security review of their own besides.
- One build at a time through `./moq one-build`. A reviewed batch is merged to master in each repository, not pushed. One agent does one
  full run, in KP31.
- What waits for the user: a locked file, a raise of a budget, a whole acceptance suite, and a decision that changes the design.
- KP3, KP10, KP13 and KP14 change what others use too. Each runs the specs that touch it there and says in its status what they see of it.
- No migrations and no notes for existing databases. Seed data goes in `10-seed`. Tests of access show the correct behavior, never a
  fault. The people in examples are those of [the core apps](impl-core-apps.md#1-ground-rules): Bob, Carol and Sam Jones (a child), the
  Jones Household, and Bob Jones Consulting. Where the design says Ana, Ben and Cora, the specs use Carol, Bob and Sam.
- **Children act on their own.** No phase brings a notice, a count or a list of what a child did in Kitchen to an adult.
- **Nothing says that food is safe.** A food note that matches is shown, one that does not is not mentioned: no phase adds a word, icon,
  filter or export that says a dish has none of something, and none takes what a page or file says of diets. The reviewer looks for it.
- **Recipes in tests, demo and fixtures are written for this.** No page, picture or text of a real site is kept, also not in the fixtures of
  link import.
- **Budget.** mr-home's `test/budget` is full (94 s, 93.3 s measured), and mr-mantle's measured time was over its own (1,694 s) in the last
  runs. No raise is agreed for this app. Expected, as an estimate: mr-mantle 26 s (measures 2, lists 6, operations 4, recipes and tags 4,
  notes 1, meals 5, pantry 2, import and files 2), mr-home 14 s and 3 s of client specs, webroot 2 s of client specs, and Rust tests that
  take little. The raise is asked for with the measured share at the end of each stage. Without it the older specs are trimmed first, which
  mr-home's budget file names.

## 2. Phases

Two needs are built by others: `HK-PAGEQUEUE` in the first stage of Home & Auto (AP1), and `HK-CALENDAR` in Projects (PP5). `HK-UOMDATA` is
done in the framework. A phase that opens records has the direct requests of §9 for them in its specs, by id as somebody of another
household, as an organizer for what is "only you", and as a guest: KP6 lists and trips, KP12 and KP13 recipes with their files, KP15 notes,
KP18 meals, KP23 and KP29 what is in the pantry, KP7 a form of one household sent while the other is in use, KP26 a link.

### Stage 1: the list's records and rules, and a page that follows

No screen before this stage is reviewed.

| Phase | Scope | Status |
| --- | --- | --- |
| KP0 | The design corrected, this file | done |
| KP1 | `HK-ACCESS`: the seven permissions of §1.1 in `MM/data/10-seed/Households.xml`, `KITCHEN/KitchenAccess.js` over `Access.js` and `PARTY/Audience.js`, which also refuses a guest and an owner who left. The package `mantle.kitchen` with the entities of settings, measures, foods, aisles, stores, lists and trips (§8.1), and `MM/data/10-seed/KitchenFilters.xml` with their rows for three sets: a trip, a share and a mark are as private as their list, and a share keeps every list it was on | |
| KP2 | The rules as functions of plain values, which the server and the page both run: `KITCHEN/ListCount.js` for a list (§8.3, §6), which only subtracts, and `KITCHEN/Measures.js`, the script of `HK-MEASURES`. No record is read. Each row of the tables is a case of a spec, those of §6 in both orders and five people's changes in all orders, and the page runs the same cases. The scenario *Cups and grams* | |
| KP3 | `HK-LIVE` and `HK-WAKE`, by [their](#hk-live) [contracts](#hk-wake): `JS/WebrootWatch.js` and `JS/WebrootWake.js` with a client spec each, `docs/logic/Entity-Watch.md` and `docs/ui/Qvt-Client.md` | |
| KP4 | The supplied rows of `HK-MEASURES` with their words; `HK-READ` with `FoodServices.read#IngredientText` (§8.4); `HK-FOODS`: `store#Food` and `join#Foods` with a preview that counts what this person sees, `store#Aisle`, `store#Store`, `KitchenServices.get#` and `update#Settings`; the contact of a store in `PARTY/PartyMerge.js` and `PartyRemoval.js` | |
| KP5 | `HK-LISTS` (§6, §8.3): `ShoppingServices` with `get#ShoppingList`, which answers shares, typed amounts and marks as the page counts them; `store#ShoppingList`, `store#ShoppingLine`, `move#ShoppingNeed`, `add#ShoppingNeed`, `get#NeedStatus`. One function writes changed shares and what follows for the line, for KP6, KP18, the closing of a list and `join#Foods` of KP4, to which this phase adds that the lines of the two foods meet with their typed amounts; two lists are locked in the order of their ids. Trips, `finish#ShoppingTrip` with what it closes on every list that has a mark of the trip, each locked, the jobs `finish#IdleTrips` and of the 13 months, which asks no other app | |
| KP6 | `HK-SHOPOPS`: `apply#ShoppingOperations` (§6), whose answer has the refused ones as `refusedList` `[{clientRef, words}]`, as [the page queue](impl-home-auto.md#hk-pagequeue) reads them. It keeps a receipt for each operation and none for the whole, leaves out first what `discardedRefs` names, and refuses in words an operation that names a discarded one (a mark on a share whose add was given up). A receipt lapses after 30 days and a refusal stays until Retry, so what was done is known by the `clientRef` on its row too. A spec: two are refused, one is discarded, the rest is sent again; the discarded one is not done and none is done twice. The table of §6 through the service; an operation sent again; shares named by their `clientRef`; a mark for shares that are in two lines or lists by now, and what its answer says of a list this person does not see; a trip that began without a signal, and a Finish that did not know of a shopper | |

### Stage 2: the shared list (K1)

| Phase | Scope | Status |
| --- | --- | --- |
| KP7 | The app: root `Kitchen.xml` (it opens the list until KP21), `HOME_KITCHEN` and its artifact group with an area of its own, `Apps.js` with `setUp`, bundles whose capabilities name the app, `household-account-groups`, menu, help topics, its row in `MountPolicy.js`, LocalMap and HouseholdChoice. `setup#Kitchen`. ShoppingLists; Settings with General, Aisles and Stores. What becomes of one's lists on leaving. The scenario *Two homes* | |
| KP8 | Shop (§6) as `.qvue` with its `.tui.json`, over KP6, KP3 and `HK-PAGEQUEUE` with a named handler for the lists: rows, the add field and pasted lists, who is shopping, stores, what waits drawn over the list and counted by KP2's script, what is refused at its line. Its `answered` draws the answer itself. An answer to something done before makes it read the list again. In the desktop and phone apps what waits is in the page alone until KP10 | |
| KP9 | ShoppingLine, FinishTrip without money, Foods and Food. Walks: `TwoCartsWalk`, `BasementStoreWalk`. An organizer can turn the app on from here | |
| KP10 | `HK-APPOFFLINE`, its [operations](#hk-appoffline-operations): the declaration in the screen's XSD and `/qapps/clientConfig`, one kind in `crates/moqui-client/src/sync/outbox.rs` and `flush.rs`, on Android in the background too. `moqui.pageQueue` hands what waits to it and reads it back, for each app that declares its operations: Kitchen here, Chores and Projects with a declaration each. The shell's list of what was refused. A spec: the app is started again with a network, and Shop shows the marks that still wait. Its security review | |
| KP11 | AddToShoppingList (§6) and its joins, both sides: a thing to do and the Shopping box in Projects' About ([§9 there](design-projects.md#9-costs-shopping-and-repairs); its PP8 and PP9), Something to buy with its list on a repair ([§8.2 there](design-home-auto.md#82-contractors-parts-money-and-big-jobs); its RepairDetail, AP19), and the button on a belonging (its BelongingDetail, AP16). Quick create's Add to shopping list, `g k`, open lists in the palette | |

### Stage 3: recipes (K2)

| Phase | Scope | Status |
| --- | --- | --- |
| KP12 | `HK-RECIPES`: the recipe entities with their filter rows, a favorite as its person's own row, `RecipeServices.find#`, `get#` with scaling, `store#` with the version it was read at, `retire#Recipe`; what becomes of one's recipes on leaving | |
| KP13 | `HK-RECORDLINK`: the record types, `check#KitchenRecordVisible` (a trip as its list) and `check#KitchenRecordEditable`, the content folder, `RecordLinkScreen`, `RecordRoutes.js`; Kitchen's records, and the kinds of rows that are missing (chosen people), in the rule for rows of tags, files, comments and followers that name a private record, by [its contract](impl-projects.md#rows-that-name-a-private-record) (Projects' PP2b); Money adds its own after (its BP1, BP4) | |
| KP14 | A household's own tags in `MM/service/mantle/record/RecordTags.js` (§8.2), which Money then has too, with the specs of BOSS's case tags | |
| KP15 | `HK-NOTES`: `FoodNote`, `store#`, `find#` and `match#FoodNotes`, whose log keeps who may see a note and not its words; FoodNotes, with what its form says of an "only you" note. Notes when contacts are merged, a place gets an account (`PARTY/Household.js` `takePlace`) or somebody leaves | |
| KP16 | Recipes and RecipeDetail with scaling, captions with the fixed sentence of §3, whose food notes come by a transition of their own, as answers are kept whole [offline](impl-app-offline.md), favorites, tags and RecordFiles (§4); Plan and Add to list are hidden until KP19 and KP20. The scenario *Peanuts* | |
| KP17 | RecipeEdit as `.qvue` with its `.tui.json`: pasted text, what was read, steps, timers, adult help, the save over a newer version, the draft; what the form says of a new tag on an "only you" recipe | |

### Stage 4: meals (K3)

| Phase | Scope | Status |
| --- | --- | --- |
| KP18 | `HK-MEALS`: `MealTime`, `MealPlanEntry`, `MealPlanServices`, `preview#` and `add#MealNeeds`; each row of the table of a changed plan (§5) for a line with nothing got, with something got, and with shares that a trip closed. The scenario *Tuesday is off*. A child's change of the plan is refused, naming Suggest. A cook who leaves, is merged or whose place gets an account | |
| KP19 | MealPlan as `.qvue` with its `.tui.json`, MealEntry with the fixed sentence of §3; Settings' MealTimes; Plan on a recipe, with the question for one that only its owner sees | |
| KP20 | AddMealsToList, for lists that the whole household sees, where another amount is a typed change; what changed, with Undo, for the planner and in Shop; Add to list on a recipe, a day and a week. "A recipe" for who may not see it, and the things of a meal planned by its title alone, which its owner alone can add | |
| KP21 | Home, which the root opens from here; `HK-TODAY` with `get#TodayItems` and `act#TodayItem`. `HK-DEMO`: recipes, a week and a list in the Jones Household | |
| KP22 | The layer `KitchenMeals` on `HK-CALENDAR`; the topics KitchenCookAssigned, KitchenPrepReminder with its job, and KitchenListMessage with Tell the shoppers; recipes and foods in the palette, the rest of quick create | |

### Stage 5: cooking, and the first release (K4)

| Phase | Scope | Status |
| --- | --- | --- |
| KP23 | `HK-LEFTOVERS`: `PantryItem`, `PantryPlace`, `PantryChange` as far as leftovers use them, `record#Leftovers`; Leftovers, AfterCooking's first part; the days leftovers keep, in Settings' General | |
| KP24 | Cook as `.qvue` with its `.tui.json`: steps, timers, adult help, the fixed sentence of §3 with food notes by a transition of their own, amounts that never round to nothing, Done by `HK-PAGEQUEUE`. Leftovers in a meal, on Home and in Today. The scenarios *Grandmother's page* and *Cora cooks*. Walk: `WeekWithoutPantryWalk`, which also shows that no product, asset, order or ledger row exists after it | |

With KP24 the slices K1 to K4 are complete: what the design calls the first usable release.

### Stage 6: bring in, take out (K5)

| Phase | Scope | Status |
| --- | --- | --- |
| KP25 | `HK-IMPORT`, by [its contract](#hk-import), with `docs/security/Attack-Surface-Outbound.md` and `Attack-Surface-Files.md` of mr-moqui. The scenario *A link that lies*, for addresses, sizes and data | |
| KP26 | `read#RecipePage` with the map from schema.org to a draft, and ImportRecipe, with RecipeEdit's review mode; the switch; the limit for each person, which counts links and pictures; a link that is saved already, among the recipes this person sees; the picture on Save; whose recipe it is (§4). A name with a script in it is text on every page that shows it | |
| KP27 | `HK-EXPORT`: recipe files out and in, one or a zip, by the map of KP26: pictures from the zip alone, no address in a file asked for, source links http or https. Copy to another household; one's own recipes as files on leaving. After it the security review of link import and recipe files together; the switch of KP26 stays off until its findings are fixed | |
| KP28 | TripDetail with lines put back, past trips, PrintRecipe, PrintList, Chatter on a recipe, the order of aisles from a trip | |

### Stage 7: the pantry (K6)

| Phase | Scope | Status |
| --- | --- | --- |
| KP29 | `HK-PANTRY`: the rest of the pantry's fields and services, `FoodCode`; Pantry, PantryItem, CheckPlace; Settings' PantryChoice; the menu that follows it. A spec that no stock or ledger rule is reached (§8.7) | |
| KP30 | What the pantry says elsewhere, each as an offer: Put away in FinishTrip, what was used in AfterCooking, what is at home in AddMealsToList, Low on the list, use first on Home and in Today | |
| KP31 | Wrap-up: the terminal twins checked, words in mr-l10n (Spanish, Chinese), [the attack surface document](../docs/security/Attack-Surface-Apps-HOME.md) and `docs/security/Attack-Surface-Data.md` of mr-moqui, README and release notes, `plans/Testing-Needed.md` for real phones, the full run | |

A screen's terminal twin comes with the screen. K7, the list opened without a network, is in [App offline](impl-app-offline.md).

### Contracts

#### HK-LIVE

What KP3 builds:

- An option of `moqui.watch.follow` for a screen that takes changes in place. For such a follower the callback runs as soon as the news is
  there, with no notice. Other followers stay as they are.
- While the screen is in view its part keeps the first pace: it looks again at most every 2 seconds, however long the changes go on. Out of
  view it slows down as others do. The number of checks stays within what a page may ask (120 a minute).
- It holds a change while the person presses, drags or types in a field that the change would draw again, for 15 seconds at most.
- With the preference `ENTITY_WATCH` off the page registers such parts alone, so nothing else is told. With the server's
  `entity-watch@enabled` off, or no socket, the screen can ask that, and reads by its own clock.

#### HK-WAKE

What KP3 builds: a component asks for the lock with `moqui.wake.hold(vm)` and is told *on*, *refused* or *none here*. The lock is asked for
again when the page is shown again, goes with its component, and is one for a page with several holders. It is for any screen; Media's reader
may take it. A native way in the Android app is added only where a real phone refuses the browser's.

#### HK-IMPORT

What KP25 builds, two services of the framework beside `CORE/service/chat_link.rs`:

- `read#PageData(url, types, maxBytes)` answers the JSON-LD objects and microdata items of the types asked for, also from lists, `@graph` and
  `mainEntity`, with the people and pictures that they name by `@id` put in; the site's name, the last address, and a reason where there is
  nothing. Never the page or a piece of it. A block that is no JSON is passed over, and the next one read.
- `read#PageImage(url, maxBytes)` answers the bytes of a new JPEG or PNG, or a reason. The kind is told by the bytes; an SVG is refused.
- Both use the guarded client with `https_only`, port 443 for the link and each redirect (a new option of `RestClient`, as `redirect_policy`
  checks no port), three redirects, 10 seconds in all, no proxy, no trace header, no cookies. No database transaction is open meanwhile.
- The bytes are read by `CORE/apart`, a kind of its own, within the bounds of the design's table; a deep or endless structure ends as "no
  data". What comes back is text: Mantle's part makes plain text of it, and every page escapes it.
- The answer is bounded too, as the process of `CORE/apart` may take 1.5 GB and answer 1 GB: 5,000 values, 256 KiB of text, each `@id` put in
  once, and few at once on the server, as `image-max-concurrent` does for pictures.
- Neither can be called from outside. The caller checks who may, how often, and one at a time for a person, for a link and a picture alike.
- An address that is refused, not found or not reached has one text for the person. The log has it without its query.
- A test's page comes from a service that a setting names, as `chat@link-preview-service` does.

The security review after KP27 covers this, KP26 and recipe files. It has at least: names that resolve to an inside address, and those that change
between two lookups; IPv6 and numbers as addresses; a redirect to http, another port or a user in the address; an answer with no end, one slow
byte after another, compressed, or with a false type; 10,000 nested lists; names such as `__proto__`; markup, scripts and control characters in
each field; a picture of 60,000 by 60,000 pixels, an animated one, one that says where it was taken; the time and the answer as a way to map an
inside network; the limit used by two sessions at once; a picture's address changed between Review and Save; a link to ImportRecipe sent to
somebody; a file with addresses, `javascript:` and names of files that lead out of the zip.

#### HK-APPOFFLINE, operations

What KP10 builds. It names no app: an app declares, the framework carries. [App offline](impl-app-offline.md) builds on it.

- **Declared.** The root screen of an app lists its operations in `shell-providers`: a name and a transition. `/qapps/clientConfig` gives those
  of the apps the person may open. A page names an operation; the host takes its address from the server's list, never from the page.
- **An operation** has a `clientRef`, the record within which order holds, a key, `pressedDate`, the page parameters of its page and so its
  household, a body of at most 64 KB, and words for a person ("3 changes to Groceries"). Its transition does what it says once.
- **A second one with the same key** is added, replaces the first or joins it. The page does the joining and gives the host the new whole. The
  host takes it only while the first was never sent, and else answers so, and it waits behind with a `clientRef` of its own. `take` takes one
  back on the same condition.
- **Sent** by the rules that the outbox has ([Desktop-Client](../../../../../docs/ui/Desktop-Client.md#the-outbox-and-drafts)), with the page
  parameters as their header, which `flush.rs` sends for none today. `refusedList` is read as the page queue reads it.
- **At most 50 wait** for an account, all kinds together. That is enough, as all changes of a household's lists are one or two of them.
- **Read back.** A page that is opened later, also after a restart, asks `waiting(record)` and `take(clientRef)`, and the host answers them from
  the outbox. `answered` runs where a page is open; with none, the next one reads its record again.
- **Refused** operations, and refused parts of one, stay in the store with their words. Refused parts stay in the row of their operation, which
  counts as one of the 50, as do the parts that were given up: `discard(clientRef, part)` takes them there, `flush.rs` sends them as
  `discardedRefs`, and a later answer that lists one is read without it. The page shows them at their row. The shell lists them all, with Retry and
  Discard, also those of a household the person left or of an app that is off, which have no page any more.
- What waits stays on a personal device at a sign-out, as chat's does, and a shared one asks first. A server that lists nothing leaves the
  queue in the page.

The builder stops and asks the user if an outbox that is there already would have to be emptied, or if the app's version before could not read
it. The security review has at least: a page that names another app's operation, or one of a household that the person left; a list from the
server with an address outside its app; what is kept of a private list on the device.

## 3. Order

Three workers at most. Phases in one batch touch different files, except those named in [the rules](#1-ground-rules).

| Batch | Worker 1 | Worker 2 | Worker 3 | State |
| --- | --- | --- | --- | --- |
| A | KP1 | KP2 | KP3 | |
| B | KP4 | KP12 | | |
| C | KP5 | KP13 | | |
| D | KP6 | KP7 | KP14 | |
| E | KP8 | KP15 | KP25 | |
| F | KP9 | KP16 | | the shared list can be used |
| G | KP10 | KP17 | KP18 | with the review of KP10 |
| H | KP11 | KP19 | KP23 | |
| I | KP20 | KP21 | | |
| J | KP22 | KP24 | | the first release is complete |
| K | KP26 | KP29 | | |
| L | KP27 | KP30 | | with the review of link import and files |
| M | KP28 | | | |
| N | KP31 | | | with the full run |

To be tried first in their phase, as they could change its shape:

- **KP2:** how a page gets a script of Mantle that the server runs too. No screen does this yet. One file with one address by its content is the
  aim; a second copy is held to the same cases.
- **KP3:** two pages that change one list for ten minutes: the time until the other shows it, and what the server does for it. If two seconds
  need too many checks, the news of such a part carries what changed.
- **KP6:** 200 operations, each in its own transaction with the lock of its list, in one request on PostgreSQL. If that takes more than a few
  seconds the request takes fewer, and the queue sends the rest behind.
- **KP8:** a row that moves while a finger is on it, and a change made while an earlier one has no answer yet.
- **KP9:** how a client spec takes the network away from a page and gives it back.
- **KP10:** the apps closed by Android with operations waiting: they go in the background, and once.
- **KP13:** Kitchen's audience in the rule for rows that Projects' PP2b builds. If a find of tags gets slow, its service asks the audience.
- **KP25:** the reading process given a page of 2 MiB with many blocks: its time and memory.

Kitchen starts after the page queue of Home & Auto (AP1) and its capabilities that come with an app (AP8). KP11 needs its pages of belongings (AP16)
and of repairs (AP19), and Projects' things to do and About (PP8, PP9). KP22 needs Projects' calendar layers (PP5), and KP13 its rule for rows of
private records (PP2b).

## 4. Decisions

The user's: Money keeps one household ledger, so Kitchen hands spending over and never makes stock that posts to it; chores of the kitchen
live in Chores; the stages keep the initial design's order (December 27, 2026, [§14](design-kitchen.md#14-decided)).

The design's open points ([§15](design-kitchen.md#15-open)) are not answered. The plan goes by the recommended answers:

| Assumed | Needed by | With another answer |
| --- | --- | --- |
| Leftovers always; the pantry off, in words when turned on | KP23 | KP29 comes before KP21, and Home and AddMealsToList say "not counted yet" |
| A child suggests meals, and plans with a grant | KP1 | `KITCHEN_PLAN_EDIT` in the child's bundle; no screen changes |
| In a browser the list works while it stays open | KP8 | An exception of the web app that keeps a private page, sealed: a phase of its own before stage 3 |
| The household sees a food note unless its writer says otherwise | KP15 | Another default in the form |
| Meals show on the calendar at first | KP22 | The field *shown at first* of its row |
| Link import is on once its security review is done, and can be turned off | KP26 | A switch in Settings, off at first |
| No link that shares a recipe outside | KP27 | A public page, with the rule for text of others: a phase of its own |
| No lookup of barcodes outside | KP29 | A setting, and a row in the attack surface of outbound calls |

The plan's own:

- **The count of a list is a function of plain values** (`ListCount.js`), so each step of the onions is a line of a spec, without a database.
  The service locks the list, reads, counts and writes.
- **Mantle has the rules, HOME the words.** No BOSS screen shows a record of Kitchen.
- **A list keeps what was asked and what is in the carts, and subtracts** (§8.3). Every mark counts, nothing missing is stored as a record, and an
  operation names the shares its phone showed. So the order in which phones arrive gives one result, but for the two cases of §6. Where a
  mark was split over two lines and the plan changes later, the parts stay as they are: too much may be asked then, never too little.
- **The waiting changes of a household's lists are one record to the page queue**, so their order holds across its lists.
- **A trip is told to nobody.** Only Tell the shoppers sends something, and a person presses it.
- **Kitchen stays off for people already in a household** until an organizer turns it on, as Media.
- **What waits outlives the app soon, a screen without a network comes later.** Marks must not be lost when a phone ends the app. Opening the
  list there is larger and less certain, and has its own plan.

## 5. Findings

Of the review of the design against the code, December 31, 2026. The design is corrected in each. Nothing was run: these come from reading, and
the tables of §6 and §8.3 were worked by hand.

| # | The design said | What the code or the example has | Now |
| --- | --- | --- | --- |
| FK1 | mr-home has a plan and demo data; `HC-` names are proposed | The core apps and Media are built | The introduction |
| FK2 | The bundle's capabilities come with the app | A group opens the root alone, and scoped permissions are given one by one (`PARTY/Household.js`) | By `appKey` on the bundle's rows, which Home & Auto builds ([a capability that comes with its app](impl-home-auto.md#a-capability-that-comes-with-its-app), its AP8) |
| FK3 | `setup#Kitchen` is called by `store#MemberApps` | By HOME's rule on `HouseholdMemberApp`, through `setUp` (`MH/service/ironstone/home/Apps.js`) | §8.5 |
| FK4 | Filter rows in two sets | `MANTLE_PRIVATE_CONTACT` is the third. Without it an administrator who is held to no organization finds the household's rows (`MM/data/10-seed/MediaFilters.xml`) | §8.1, KP1 |
| FK5 | The audience rule decides who sees a record | `choose` in `PARTY/Audience.js` takes guests, and an owner who left still reads their own record | `KitchenAccess.js` refuses both |
| FK6 | A record type with a `visibleService` keeps files and tags of a private recipe | The panels ask that. The rows of `RecordTag`, `RecordContent` and `RecordAudienceParty` are found by organization (`MM/data/15-seed-initial/OrganizationFilters.xml`, `10-seed/01OrganizationFilterSets.xml`) | The rule for rows that name a private record, which Projects' PP2b builds; KP13 adds Kitchen's records and the rows of chosen people |
| FK7 | The vocabulary of tags belongs to one organization, and `visibleService` registers a recipe | `RecordTags.js` `save` and `guardDefinition` ask `SUPPORT_POLICY_EDIT`, and `options` offers five tags of a business to every organization. Without an `editService` its `guard` refuses every tag | A household's rule, KP14, which Money then has; both services, §13 |
| FK8 | People are `Party` | `takePlace` hands over tasks and chosen records alone, and nothing of Kitchen is in a merge | KP4, KP15, KP18 |
| FK9 | Who leaves gets "only you" recipes as files | The answers go by `define#LeavingItems` and `define#LeavingAnswers`. Files need `HK-EXPORT`, and nothing was said of records for chosen people | §9; until KP27 the page names the recipes before they go |
| FK10 | Measures start as the household's units: US, metric, UK, Australian | `HouseholdProfile.unitSystemEnumId` has metric and US | §3 |
| FK11 | `add#ShoppingNeed` takes a record and its id, and the caller asks `get#NeedStatus` | From a dialog any id can come, and the answer would show whether that record exists. The person may have no Kitchen, and the share may be on an "only you" list | Only a record of the household that this person sees; answered by the lists they see, with `KITCHEN_VIEW` |
| FK12 | Jobs end trips and remind the cook | A job is in no household, so each scoped check refuses | They enter the household of each row |
| FK13 | Shown in the largest measure that gives a quarter or more | 1 1/8 cups are 0.28 quart, and 1 tsp is a third of a tablespoon: the table's own rows would read 3/8 quart and 1/3 Tbsp | The largest of the measures that were asked for |
| FK14 | To buy is rounded up, to cook to the nearest | 2.5 onions are 3, and the table had 1/2 bunch. 2/3 and 3/4 were not among the fractions, three times 1/3 may come out a hair over 1, and 0.4 g to cook would be 0 g | Count words to a whole one, more fractions, a thousandth is let go, never to nothing |
| FK15 | A line covers the greater of the amount got and the sum of its shares when it is marked | Bob's phone shows 4 for 3.5; Carol adds 2; his mark of 4 arrives. The sum is 5.5 by then, so hers is lost. A line that was moved, kept apart or taken off meanwhile had no answer | To get is what is asked less what was got; a mark follows the shares its phone showed |
| FK16 | The rest is a share of its own, less what the line covers | Once "1 more" was got too, the same sum asks for it again. Two corrections of this rule each had cases that counted twice or lost something: 8 typed and only a part got, a rest that was rounded | No rest is stored. "1 more" is only how the difference reads |
| FK17 | "Amount got" is a field of a line | Nothing said how it is set. A shop with 4 of 6 is an everyday case | It is the mark's, §6 |
| FK18 | An amount set by a person wins | 6 typed, then Sam adds 2 apples: still 6, and nobody sees that his are missing. Typed without a signal, the result went by who arrived first | It is kept as what it is above or below the shares shown. Later shares and the plan count beside it |
| FK19 | One amount covered on a line | "2 cans + 400 g" has two that cannot be added, and may be able to later | A mark's row for each measure, and no count is stored |
| FK20 | The table of plan changes after the list was made | A trip on Monday and more servings for Thursday: the got line has left the list, and nothing was said of it. And 8 got for 6 on sale would hide next week's onions | A trip that ends closes shares by what it brought; a meal that grows asks for the difference |
| FK21 | Both marked the same line | Told that Bob has milk too, Carol puts hers back on the shelf and in the app: the line is open again, and Bob's milk is in his cart. A later "not got" that names a person would also end a mark made since | Each mark is a record and counts; one put back is named by its `clientRef` |
| FK22 | A second change to a waiting line replaces the first | If the first was done and only its answer was lost, "got" and "not got" would cancel each other here while the server has it as got | Only what was never sent is replaced |
| FK23 | Everything works on the phone's copy without a signal; a mark for a trip that ended is kept for a day and then goes to the main list | Finish, leave and the choice of the store were no operations, and none named its trip. The mark would begin a new trip for somebody who is at home by then, and a Finish end that of somebody it did not know of | They are, and each names its trip, §6 |
| FK24 | A line added offline is named by its `clientRef` | It may join another's line on arrival, and that reference was kept nowhere | On the share |
| FK25 | A meal's needs go on any list; the planner sees what happened | On an "only you" list, "3 things not on the list" would mislead the others or tell of it | Only on lists that the whole household sees |
| FK26 | Each operation once by the existing receipts | `claim#ClientRequest` holds its row in the caller's transaction, and a failure rolls it back (`FW/service/org/moqui/edge/ClientSyncServices.xml`) | A transaction for each operation |
| FK27 | A follow that applies by itself is what is missing | It would not be live: `JS/WebrootWatch.js` waits 0, 5, 15 and 60 seconds between looks while changes go on, and `begin` watches nothing at all with the preference off | Both in the [contract](#hk-live) |
| FK28 | An open page is told of a new line through `filter-through` | Only for rows read with the reader's own filters; one read with authorization off is told by the clock, up to 120 seconds later | `get#ShoppingList` reads with them on |
| FK29 | `HK-PAGEQUEUE` is chat's queue made general; what waits stays until the same person signs in | Chat's knows only chat's answers, so [its contract](impl-home-auto.md#hk-pagequeue) is a part of its own. It carries the list: joined up to 200 operations and 64 KB (`join` declines more), one order for a record, nothing changed once it was sent, `waiting(record)` to draw over the list. Refused operations come as `refusedList`, which the queue reads itself, so none is lost with no page of Kitchen open; and `answered` can say that Shop drew the answer, so nothing is drawn again under a finger. A sign-out removes what was not sent, and so does another account's sign-in (`JS/MoquiLib.js` `claimUnsent`) | §6, §13 |
| FK30 | `HK-CALENDAR` as written in §13; meals are marked as not busy | `get#CalendarSetup` lists projected calendars only where there is no household, three ids are fixed there, `CALENDAR_PROJECTIONS` keeps only what is on, and `define#ProjectionOwner` has no household (`MB/service/ironstone/commons/CalendarServices.xml`, `MM/service/mantle/work/CalendarDavServices.xml`). [Projects' contract](impl-projects.md#hk-calendar) covers each. `crates/moqui-dav/src/pim/ics.rs` writes no `TRANSP` | The row agrees with it; not busy is not promised to phones |
| FK31 | The page reader behind the chat preview is made usable for a second purpose, on the standard port, with limits of size and time | `CORE/service/chat_link.rs` takes http, 512 KiB and the head alone, and passes over scripts, where JSON-LD is. `redirect_policy` in `crates/moqui-lib/src/http.rs` checks no port. Files of strangers are read in a process of their own (`CORE/apart/mod.rs`), and nothing bounded depth and number | A service of its own over the same client, with an option for the port, KP25; §4 |
| FK32 | The outbox takes operations of an app, and kept answers are sealed | Its kinds are a fixed list in code (`crates/moqui-client/src/sync/outbox.rs`), 50 wait for an account, and `flush.rs` sends no page parameters, so no household. The answers and the store are looked at in [App offline](impl-app-offline.md#5-findings) | [KP10](#hk-appoffline-operations) and that plan |
| FK33 | The rows of a trip are the household's; favorites are private and held by the recipe | Store, time and shopper of a present list would be found by the one it is for, and everyone's favorites by whoever finds the recipe | A trip is held by its list, a favorite is a row of one's own |
| FK34 | A native way for Android if its web view has no lock | By MDN it has one; an iPhone has it on the home screen only from iOS 18.4. Not tried on a phone | §13, and `plans/Testing-Needed.md` |
| FK35 | A recipe opens from Today, a notice and a panel | `RecordRoutes.js` knows kinds as code | KP13, and KP21 for a meal |
| FK36 | A recipe can go to the list from its page | From an "only you" recipe the share on a household's list would tell its name | Others read "a recipe", §4 |
| FK37 | An audit log on `FoodNote` | `EntityAuditLog` keeps the old and the new words, readable in the raw log, also after the note is gone | Who may see it is logged, never its words |
| FK38 | A caption shows where a note matches | Beside recipes with a caption, one without reads as an answer | The fixed sentence stands there match or no match, for who sees an allergy note |
| FK39 | A picture is fetched on Save; recipe files have the limits of uploads | The address comes from the browser then, and one in a file is a stranger's as well. Two texts for a refused and an unknown address tell which inside names there are | The same rules and limit; nothing in a file is asked for; one text |
| FK40 | The same `clientRef` again gets the first answer | Bob's "got" arrived and its answer was lost; Carol put it back; the old answer says got | Shop reads the list again |
| FK41 | A trip stays while Money holds a link to it | That would show whoever sees the list that somebody recorded spending | The job of the 13 months asks nothing; the entry keeps its words |
| FK42 | A lower amount is a change below nothing (§8.3) | Carol types 2 for the 5.5 shown. Thursday's meal and Bob's 2 go, then Sam adds 2: 2 less 3.5 and 2 more is 0.5, so 1 to get, and Sam asked for 2 | The number is kept beside the difference. The shares beside a lower one never ask for less than the number, or than their sum where that is smaller: 2 for the meal left and Sam's 2 are 4 (row 18) |

## 6. Later

| What | Why, and where it is built |
| --- | --- |
| `HK-SPENDING`: Record spending in FinishTrip and past trips | Money's plan, BP14. The trip is a registered record type from KP13. Kitchen keeps no word of an entry |
| `HK-TIMER`, timers that ring with the phone locked | The design's own later: a local notification in the apps, a timed push in the browser |
| `HK-SHARE`, a link shared to Kitchen from a phone | The design's own later; a choice of the Android share screen |
| `HK-SCAN`, barcodes with the camera | The design's own later; KP29 takes codes that are typed or come from a scanner |
| K7: the list and other screens opened without a network | [App offline](impl-app-offline.md), built after Money or when the user asks for it. Files with an operation come with Money's `HF-17` |
| Chores (Done, Start, Skip) and Projects (`HP-OUTBOX`) after a restart of the apps | Built by KP10, with a declaration for each |
| Changes seen as others make them in Projects | `HK-LIVE` is there from KP3; no phase adds the follower in Projects yet |
| A list shared with a guest | A guest has no Kitchen; a print is the way until then |
| Kitchen in a child's Assist (§9) | Child Assist is not built ([core apps §11](design-core-apps.md#11-child-assist)) |
| Backups of Mealie, Tandoor and Paprika; a linked product of a food | The design's own later |
| The list opened without a network on an iPhone | There is no iOS app, and the web app keeps no private page (§15) |

## 7. Verification

- A phase: its focused specs (`./moq test <component> --nobuild --spec <Name>`, `./moq test-client <component> --serve --spec <Name>`), and
  `moqui lint --screens`. For Rust the tests of the crate it touched, with `cargo lint`.
- A phase that adds an entity, a service, a permission or a topic also runs the specs that check all of a kind: `OrganizationRules`,
  `FilteredGrantWrites`, `OwnRightsLists` and `SecurityDocuments` of mr-mantle, `HouseholdAccess`, `HomeMounts` and `HomeSuite` of mr-home,
  and BOSS's `Notifications` where a topic changed.
- Access is shown from each side: Bob and Carol, Sam, a guest, a member with no Kitchen, somebody who left, a person of Bob Jones Consulting
  with `STOCK_*` who is not of the household, and an administrator with no organization.
- The rules of the list are shown twice: on plain values for each row of the tables, and once through the services on PostgreSQL with two
  sessions that change one list at the same time.
- The walks of [§12](design-kitchen.md#12-delivery-and-acceptance) are acceptance specs, each run alone when it is written, in the phase that
  names it above. The other scenarios are regression specs of the phase that names them.
- The pages are looked at in a running server as Bob, Carol and Sam, at 1280 and 390 px, and in the terminal.
- What needs real phones goes into mr-moqui's `plans/Testing-Needed.md`: two phones in one shop, one in a place with no signal; an iPhone's
  browser that was put away and opened again; the screen that stays on; timers with the page behind another; the Android app that sends
  while it is closed (KP10).
