# IronStone HOME — Kitchen design

December 27, 2026 — draft. December 31, 2026 — checked against the code and corrected. [Its implementation
plan](impl-kitchen.md) has the phases, what is built, and the findings of that check (FK1 to FK42).

Kitchen is for the people who decide what a household eats, buy it and cook it, children included. It keeps recipes, a
meal plan and shared shopping lists, and works without counting anything in the cupboards. Leftovers are always there to
record; a pantry can be turned on. Nothing of Kitchen is built: every `mantle.kitchen` and `HK-` name below, and every
service of Kitchen in `ironstone.home`, is proposed. The core apps and Media are built, and so are the `HC-` needs named
here. Any other name exists in the source, unless it is marked proposed.

**Inputs:** [initial-design](initial-design.md) §1.1, §3.6, §4, §6, §7 (stage H3) and §8 (questions 4 and 6); BOSS's
[design-doc-guide](../../mr-boss/plan/design-doc-guide.md), [style-guide](../../mr-boss/plan/style-guide.md) and
[design-drawers-commons](../../mr-boss/plan/design-drawers-commons.md) §1, §7; the framework's
[Entity-Watch](../../../../../docs/logic/Entity-Watch.md), [Mobile-Client](../../../../../docs/ui/Mobile-Client.md),
[Desktop-Client](../../../../../docs/ui/Desktop-Client.md), [Qvt-Client](../../../../../docs/ui/Qvt-Client.md) and
[Attack-Surface-Outbound](../../../../../docs/security/Attack-Surface-Outbound.md); the references in §10. Shared words,
access and Today are defined in [design-core-apps](design-core-apps.md), cited by need ID (`HC-…`), and the hand-over of
spending in [design-money](design-money.md).

**Sections:** [1 Shell](#1-shell) · [2 Screens](#2-screens) · [3 Home and settings](#3-home-and-settings) ·
[4 Recipes](#4-recipes) · [5 Meals](#5-meals) · [6 Shopping](#6-shopping) ·
[7 Leftovers and pantry](#7-leftovers-and-pantry) · [8 Records and rules](#8-records-and-rules) ·
[9 Children, privacy and access](#9-children-privacy-and-access) ·
[10 What the references show](#10-what-the-references-show) ·
[11 Documents, imports and exports](#11-documents-imports-and-exports) ·
[12 Delivery and acceptance](#12-delivery-and-acceptance) ·
[13 Framework and data needs](#13-framework-and-data-needs) · [14 Decided](#14-decided) · [15 Open](#15-open)

## 1. Shell

- **Root:** `mr-home/screen/Kitchen.xml`, route `Kitchen`, group `HOME_KITCHEN`. The root grant opens navigation only.
  What a person can do comes from the capabilities below, granted for one household (`HC-SCOPE`).
- **Menu:** Home, Meals, Recipes, Shopping, Leftovers (Pantry once it is turned on), and under More: Food notes, Foods,
  Settings. A phone shows Home, Meals, Recipes and Shopping first and the rest under More.
- **Landing page:** Home (§3): tonight's meal, the shopping list, what to use first.
- **Household:** every screen shows one household, from `ironstone.home.ContextServices.get#HouseholdContext`. A person
  in two households switches there. Every writing form carries the household it was opened for.

### 1.1 Capabilities

| Capability (proposed, Mantle's) | Allows | O | M | C | G |
| --- | --- | --- | --- | --- | --- |
| `KITCHEN_VIEW` | See the household's recipes, plan, lists and leftovers; cook from a recipe | yes | yes | yes | no |
| `KITCHEN_LIST_EDIT` | Add to a list, mark lines, shop, take lines off, set a line's aisle | yes | yes | yes | no |
| `KITCHEN_MEAL_SUGGEST` | Suggest a meal; change or withdraw one's own suggestion | yes | yes | yes | no |
| `KITCHEN_PLAN_EDIT` | Put meals on days, move and remove them, take up a suggestion, add a plan's needs to a list | yes | yes | add | no |
| `KITCHEN_RECIPE_EDIT` | Add, change and retire recipes; import from a link | yes | yes | add | no |
| `KITCHEN_PANTRY_EDIT` | Record leftovers and pantry changes | yes | yes | yes | no |
| `KITCHEN_SETUP` | Meal times, measures, joining two foods, stores, turning the pantry on; food notes of others | yes | add | no | no |

O, M, C and G are organizer, member, child and guest; `add` means an organizer can give it. The bundles are starting
points. A guest does not get Kitchen at all, as design-core-apps.md §1.1 sets for the root. None of these reaches money:
recording what a trip cost needs Money's own access. A capability comes and goes with the app: turning Kitchen on gives
those of the bundle and turning it off ends them, as Home & Auto's plan builds it for every app ([a capability that
comes with its app](impl-home-auto.md#a-capability-that-comes-with-its-app)). A new app is off for people who are in a
household already, until an organizer turns it on.

### 1.2 What Kitchen gives the shared shell

| Contribution | What it is |
| --- | --- |
| Today source | `ironstone.home.KitchenServices.get#TodayItems`: "What's for dinner?" with the day's remaining meals (Cook, or Choose when nothing is planned); "You are cooking" for the cook; "Use first" for leftovers and pantry items whose date is today or past. Items are read from Kitchen and changed only there |
| Calendar layer | "Meals", a projected calendar (§5, `HK-CALENDAR`), read-only in the calendar and over CalDAV. Its row is `KitchenMeals`, at the meal's time |
| Go-to key | `g k`, the main shopping list |
| Quick create | Add to shopping list (one text field, stays open for the next), Suggest a meal, New recipe |
| Palette | A source over recipes, foods and open lists by name, limited to what the person may see; actions: Open the shopping list, Tonight's recipe |
| Notification topics | `KitchenCookAssigned` (to the person put down to cook), `KitchenPrepReminder` (to the cook), `KitchenListMessage` (to people shopping now, only when the person adding a line chooses Tell the shoppers) |
| Lent dialog | `AddToShoppingList` (§6), used by Home & Auto and Projects |

A line a child adds, a line someone marks or a meal a child cooks tells nobody. It is seen where people look for it.

## 2. Screens

`Scope`: `first` is the first usable release (slices K1–K4 of §12), `next` is K5–K7, `later` has no slice.

| Screen | Path | Archetype | Impl | Purpose | Main record | Reused | Roles | Scope | Context |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Home | `Kitchen/Home` | landing | xml | Tonight, the list, what to use first | `MealPlanEntry` | own | view | first | household |
| MealPlan | `Kitchen/Meals/MealPlan` | calendar | qvue | A week of meals and the suggestions | `MealPlanEntry` | own | view; plan or suggest to write | first | `fromDate` |
| MealEntry | `Kitchen/Meals/MealEntry` | dialog | xml | Add or change one meal | `MealPlanEntry` | own | plan, suggest | first | `mealPlanEntryId` or date and meal time |
| AddMealsToList | `Kitchen/Shopping/AddMealsToList` | task | xml | Choose what the planned meals still need | `ShoppingListNeed` | own | plan and list edit | first | date range or one meal; list |
| Recipes | `Kitchen/Recipes/FindRecipe` | list | xml | Find a recipe | `Recipe` | own | view | first | tag, food |
| RecipeDetail | `Kitchen/Recipes/RecipeDetail` | detail | xml | Read a recipe, plan it, shop for it | `Recipe` | own | view | first | `recipeId`, `servings` |
| RecipeEdit | `Kitchen/Recipes/RecipeEdit` | editor | qvue | Write a recipe by hand, from pasted text, or review an import | `Recipe` | own | recipe edit | first | `recipeId` or a draft |
| ImportRecipe | `Kitchen/Recipes/ImportRecipe` | wizard | xml | Read a recipe from a link | none until saved | own | recipe edit | next | `url` |
| Cook | `Kitchen/Recipes/Cook` | task | qvue | Follow a recipe at the stove | `Recipe` | own | view | first | `recipeId`, `mealPlanEntryId`, `servings` |
| AfterCooking | `Kitchen/Meals/AfterCooking` | dialog | xml | Record leftovers and, with a pantry, what was used | `PantryItem` | own | pantry edit | first | `mealPlanEntryId` or `recipeId` |
| ShoppingLists | `Kitchen/Shopping/ShoppingLists` | list | xml | The household's lists and past trips | `ShoppingList` | own | view | first | household |
| Shop | `Kitchen/Shopping/Shop` | task | qvue | The list at home and in the store, for several people at once | `ShoppingList` | own | view; list edit to write | first | `shoppingListId`, `shoppingStoreId` |
| ShoppingLine | `Kitchen/Shopping/ShoppingLine` | dialog | xml | One line: amount, aisle, store, who asked for it | `ShoppingListLine` | own | list edit | first | list and line |
| FinishTrip | `Kitchen/Shopping/FinishTrip` | dialog | xml | End a trip, keep what was not found, hand over to Money | `ShoppingTrip` | own | list edit | first | `shoppingTripId` |
| AddToShoppingList | `mr-home/screen/Shared/AddToShoppingList.xml` | dialog | xml | Add a need from another app | `ShoppingListNeed` | lent | list edit | first | record entity and id, text |
| TripDetail | `Kitchen/Shopping/TripDetail` | detail | xml | What was bought on a trip; put lines back | `ShoppingTrip` | own | view | next | `shoppingTripId` |
| Leftovers | `Kitchen/Pantry/Leftovers` | list | xml | What is left over and until when | `PantryItem` | own | view; pantry edit | first | place |
| Pantry | `Kitchen/Pantry/PantryItems` | list | xml | What the household has, by place | `PantryItem` | own | view; pantry edit | next | place |
| PantryItem | `Kitchen/Pantry/PantryItem` | dialog | xml | Amount, place, dates and history of one item | `PantryItem` | own | pantry edit | next | `pantryItemId` |
| CheckPlace | `Kitchen/Pantry/CheckPlace` | task | xml | Go through one cupboard quickly | `PantryItem` | own | pantry edit | next | `pantryPlaceId` |
| FoodNotes | `Kitchen/FoodNotes` | list | xml | Allergies, foods not eaten, dislikes and likes | `FoodNote` | own | view; own note, setup for others | first | person |
| Foods | `Kitchen/Foods` | list | xml | Foods the household has named; join duplicates | `Food` | own | view; recipe edit, setup to join | first | search |
| Food | `Kitchen/Foods/Food` | dialog | xml | One food: other names, aisle, amounts, pantry defaults | `Food` | own | recipe edit | first | `foodId` |
| Settings | `Kitchen/Settings` | settings | xml | Meal times, measures, aisles, stores, pantry | `KitchenSetting` | own | setup | first | household |
| RecordFiles | `Kitchen/RecordFiles` | panel | xml | Photos and files of a recipe | `RecordContent` | BOSS `Shared/RecordFiles` | view; recipe edit | first | `recordEntity`, `recordId`, `appRoot` |
| Chatter | `Kitchen/Chatter` | panel | qvue | Talk about a recipe | the shared comments | BOSS `Shared/Chatter` | view | next | record |
| PrintRecipe, PrintList | `Kitchen/Recipes/PrintRecipe`, `Kitchen/Shopping/PrintList` | report | xml | A page for the fridge or a phone-free shop | `Recipe`, `ShoppingList` | own | view | next | record, servings |

Roles are capabilities of §1.1 in short: "view" is `KITCHEN_VIEW`, "list edit" is `KITCHEN_LIST_EDIT`, and so on. Four
screens are `qvue` because the XML widgets do not do what they need: moving meals between days, correcting what was read
in a line, drawing a list in place while others change it, and stepping through a recipe with timers. Each has its
`Name.tui.json` beside it and `render-modes="vue,qvue,tui"`.

### 2.1 The taps on a phone

The core flow with nothing recorded in the pantry. Counts start at Kitchen Home and leave typing out.

| Step | Taps | Total |
| --- | --- | --- |
| Save a recipe | **+ Recipe** → name; paste or type all ingredients in one box, all steps in another → **Save** | 2 |
| Plan | **Meals** → the day → a recipe from the list (recent and favorite first, search above). It is added at once with the recipe's servings | 3 |
| List | **Meals** → **Add to list** → uncheck what you have → **Add 14 things** | 3 |
| Shop | **Shopping** → tap each line when it is in the cart | 1 and one a line |
| Finish | **Finish** → **Done** | 2 |
| Cook | **Cook** on tonight's meal (also in Today) → **Next** for each step | 1 and one a step |

## 3. Home and settings

### Home

- **Layout:** landing. One column on a phone, two on a wide screen. No charts and no counts of what people did.
- **Sections:** **Tonight** (the day's remaining meals, each with picture, who cooks, Cook and Change; "Nothing planned
  for dinner" with Choose a recipe, Leftovers and Eating out); **Shopping** (the main list: "12 to get", who is shopping
  now, a field to add a line); **Use first** (leftovers and, with a pantry, items by date); **Suggested meals** (who
  suggested, Put on a day, or Suggest a meal for a child); **This week** (seven lines).
- **Actions:** Cook, Add to list, + Recipe, Suggest a meal.
- **Navigation:** MealPlan, Cook, Shop, Leftovers.
- **States:** a new household sees three steps: add a line to the list, save a recipe, plan a meal. Each works alone.
- **Devices:** phone; `tui`: the same sections as lists.
- **Source:** initial-design §6; Mealie's and Homechart's meal plan as the first thing shown.
- **Needs:** `HK-MEALS`, `HK-LISTS`, `HK-ACCESS`, `HK-TODAY`; `HC-CONTEXT`.

### Settings

- **Layout:** settings, one page with four parts.
- **Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `General` | single | How amounts are shown, usual servings | measures (US, metric, UK, Australian; to start US or metric, as the household's units are), servings, days leftovers keep (3) | radio | `KitchenServices.update#Settings` | Mealie household preferences |
| `MealTimes` | list, editable rows | The household's own meals: Breakfast, Lunch, Dinner, Snack to start | name, usual time, order | time picker, reorder | `MealPlanServices.store#MealTime` | Tandoor meal types |
| `Aisles` | list, editable rows | Sections of a store, in the order they are walked | name, order | reorder | `ShoppingServices.store#Aisle` | Tandoor categories; Mealie labels |
| `Stores` | list, editable rows | Stores and their own order of aisles | name, contact, "Order of aisles" | contact lookup, reorder dialog | `ShoppingServices.store#Store` | Tandoor supermarkets; Homechart stores as contacts |
| `PantryChoice` | single | Off; how much is left in words; amounts too | choice | radio with one line on each | `KitchenServices.update#Settings` | Grocy, as the case to avoid making compulsory |

- **States:** turning the pantry off hides it and keeps its records.
- **Devices:** desktop first, usable on a phone; `tui`: lists.
- **Needs:** `HK-MEASURES`, `HK-LISTS`, `HK-PANTRY`.

### Foods and Food

A food starts as words. "Apples" on a list or in a recipe stays text and works as text. It becomes a `Food` when someone
sets its aisle, joins it to another name, gives it an amount, or presses Remember this food. The dialog then opens
filled in.

- **Layout:** Foods is a list; a phone shows name and aisle. Food is a dialog.
- **Forms:** `new` and edit fields of Food: name, plural, food or household supply, aisle, other names (chips), usually
  at home (yes or no), amounts ("1 cup = 120 g", "1 can = 400 g", one per line), barcodes (`next`), keep at least (with
  a pantry), use within days of opening (with a pantry), linked product (organizers who can see the catalog; `later`).
- **Actions:** Save; Join with another food (`KITCHEN_SETUP`: names, amounts, recipe lines, list lines and notes move to
  the food kept, the other is retired, with a preview that counts what this person sees and says that there may be
  more); Retire.
- **States:** a name already in use offers that food instead of a second one.
- **Devices:** phone; `tui`: list and form.
- **Source:** Mealie foods with other names; Tandoor's warning case, where every text read makes a new food (§10).
- **Needs:** `HK-FOODS`.

### FoodNotes

- **Layout:** list grouped by person: Allergy, Does not eat, Dislikes, Likes. Guests who eat here often can be added by
  name.
- **Sections:** a line at the top that stays: "These notes help with planning. They are not a safety check. The app only
  compares the words of a recipe with the notes people typed. Read the label, and ask."
- **Forms:** `new`: person (a member, or a typed name), kind, food or words ("nuts", "pork"), note, who can see it (the
  household to start; only you; chosen people). The form names who will see it before saving. With "only you" it
  adds: "Whoever cooks will not see this."
- **Actions:** Add, change and remove one's own; an organizer with `KITCHEN_SETUP` adds one for a child or a guest.
- **Where they show:** as a caption on a recipe, a suggested meal and a planned meal: "Peanuts: Ben has an allergy
  noted". A note only some people may see shows only to them. Nothing ever says a recipe is safe, suitable or free of
  something. So that no caption is not read as an answer, the fixed sentence above stands on RecipeDetail, MealEntry and
  Cook whenever the viewer can see an allergy note, match or no match; not on the rows of lists. Nothing scores a
  person, a meal or a week.
- **Devices:** phone; `tui`: list and form.
- **Needs:** `HK-NOTES`; `HC-AUDIENCE`.

## 4. Recipes

### Recipes

- **Layout:** list with pictures; a phone uses the `mobile` columns: picture; name with minutes and servings.
- **Find:** text over name, ingredient and tag; tag chips; "Good for children to cook"; time up to; favorites; not
  cooked lately; added by. Default order: favorites, then most recently cooked, then name.
- **Actions:** + Recipe (Write or paste, From a link), Plan (choose a day), Favorite.
- **States:** none yet: the two ways to add one. No match: Clear the find, + Recipe with the text as its name.
- **Devices:** phone; `tui`: list.
- **Needs:** `HK-RECIPES`; `HK-RECORDLINK` for the pictures.

### RecipeDetail

- **Layout:** detail. Picture, name, minutes, servings with − and +, source; then ingredients and steps under their
  section titles, side by side on a wide screen; the household's notes; tags; files.
- **Actions:** **Cook** (primary), Plan, Add to list, Favorite, Edit, Copy to another household (`next`, for a member of
  both with recipe edit there), Print (`next`), Export, Retire.
- **Scaling:** the servings control scales what is shown, and is passed to Plan, Add to list and Cook. It is not saved
  to the recipe. Lines without an amount and lines marked "same for any size" stay. A caption says: "Times, pan sizes
  and amounts written inside the steps are for 4 servings."
- **Captions:** food notes that match, with the fixed sentence of §3; steps that need an adult, counted beside Cook: "2
  steps marked for adult help".
- **States:** a private recipe shows "Only you". Planning it for the household asks first: "Everyone in the household
  will see this recipe", with Share and plan, or Plan the title only. On a list of the household its lines say
  "a recipe" to everyone who may not see it.
- **Devices:** phone; `tui`: text with the same scaling.
- **Source:** Mealie RecipePage; Nextcloud Cookbook, whose scaling of plain text leaves lines behind.
- **Needs:** `HK-RECIPES`, `HK-MEASURES`, `HK-NOTES`; `HK-EXPORT` next.

### RecipeEdit

One screen for writing, pasting and reviewing an import. The person can save with nothing read into amounts.

- **Layout:** editor. Name and picture; servings, minutes to prepare and to cook; Ingredients; Steps; More (tags,
  source, notes, who can see it, which measures the recipe uses, good for children to cook).
- **Ingredients:** one text box to start, one ingredient a line; a line ending in a colon starts a section ("For the
  sauce:"). On leaving the box each line is read and shown as a row: the text as typed, and under it what was read, as
  chips: amount, measure, food, note. A chip can be corrected; Edit as text brings the box back. States of a row:

| State | Shown as | When |
| --- | --- | --- |
| Read | chips | amount, a known measure and a food or words for one |
| Check | chips and "Check this" | two readings were possible: "1 can (14 oz) tomatoes", "2-3 onions", a bare "oz" beside liquids |
| Text only | the text | nothing could be read, or "salt to taste", which is marked To taste |

- **Steps:** one text box, a blank line between steps; then rows that can be moved. A step may have a timer (offered
  when the text has a time: "simmer for 20 minutes"), the ingredients it uses (offered by name), and **Adult help** with
  a short reason ("hot oil").
- **Forms:** `new` fields: name (required), ingredients text, steps text, servings (from the settings), prepare minutes,
  cook minutes, tags, source kind (ours, a person, a book, a web page), source name, source link, notes, audience
  (household), measures (from the settings), good for children to cook (blank), picture. A new tag is seen by the
  household also when the recipe is not, and the form says so.
- **Actions:** Save (primary, fixed at the bottom on a phone); Discard. A draft is kept on the device while writing.
- **Review mode** (from ImportRecipe): the same screen with a banner naming the site, the source link filled in, the
  rows to check first. Nothing is stored until Save.
- **Concurrency:** a save over a newer version is refused, keeps what was typed and shows the newer one. Two people
  writing one recipe at the same time is not a case to build for.
- **Devices:** phone; desktop has two columns; `tui`: the two text areas and a list of what was read.
- **Source:** Mealie's parser page (review one line at a time); Tandoor's editor; one large text box is ours, for speed.
- **Needs:** `HK-RECIPES`, `HK-READ`, `HK-MEASURES`, `HK-FOODS`.

### ImportRecipe

- **Layout:** wizard: 1 Link, 2 Review (RecipeEdit). Also reached by sharing a link to the Android app (`HK-SHARE`,
  `later`).
- **What the server does:** the person gives one link and the server asks for that one page. It looks for a schema.org
  `Recipe` as JSON-LD, also inside `@graph` and `mainEntity`, then as microdata. It takes name, description, picture
  link, yield, times, ingredients, steps with their sections, author and site name, all as plain text with markup
  removed. It has no rules for single sites and reads nothing else of the page.
- **Outbound rules**, on top of [Attack-Surface-Outbound](../../../../../docs/security/Attack-Surface-Outbound.md):

| Rule | Value |
| --- | --- |
| Addresses | https only; port 443, also after a redirect; no user name in the link; at most 2,048 characters; internal addresses refused for the link and each redirect; a deployer's `resource-facade@outbound-hosts` list applies when set |
| Redirects | at most 3, to any host, never to http |
| Size and time | the first 2 MiB of `text/html` are read and the rest is left, 10 seconds in all; the size is a setting of Mantle's conf element beside `calendar-feed-max-bytes` |
| Reading | in a process of its own, as other files of strangers are (`resource-facade/parsers@apart`), few at once on the server; at most 50 blocks of data, 5,000 values, 256 KiB of text, 20 levels deep, 200 ingredients of 500 characters, 200 steps of 4,000; what is named by `@id` is put in once. No script of the page runs |
| Sent | one GET with fixed headers: no cookies, no sign-in, no trace id, no person, household or page the person came from |
| Refusals | a sign-in page, a payment wall or a robot check is an answer, not something to get around. No browser imitation and no outside helper service |
| How often | 20 links or pictures an hour for a person, one at a time, conf settings. No crawling, no scheduled refresh. A page is read when a person presses Read: a link to ImportRecipe with an address in it only fills the field |
| Picture | fetched only on Save when kept, its address then comes from the browser and goes through the same rules, switch and limit as a link; 5 MiB, JPEG, PNG or WebP by its bytes; decoded in that process within the framework's image bounds and written again, which drops its metadata. Never shown from the other site, which would tell that site who opened it |
| Off | an administrator can turn link import off; pasting stays |

- **States:** nothing found: "This page has no recipe the app can read. Copy the text and paste it", with the link kept
  as the source. Refused by the site: the same offer. An address that is refused and one that cannot be found or reached
  have one text: "This address cannot be used." Detail goes to the log only.
- **The same recipe twice:** a link that is saved already is named, with Open it, among the recipes this person sees.
- **Whose recipe it is:** an imported recipe keeps its source link and name and starts visible to the household. The
  screen says "Kept for your household's own use." Export and any later sharing outside the household give an imported
  recipe's name, source link and ingredient list, and add its steps and picture only when the person says they wrote it
  or may share it. This is a careful default, not legal advice. What a page or file says of diets (`suitableForDiet`,
  `keywords`) is not read, offered as a tag or written: nobody here has checked it.
- **Devices:** phone; `tui`: link, then the text form.
- **Source:** recipe-scrapers' schema.org reader for the shapes that occur; Mealie and Nextcloud Cookbook (§10).
- **Needs:** `HK-IMPORT`, `HK-READ`.

### Cook

- **Layout:** task, full screen. One step at a time in large text, its ingredients with scaled amounts above it, a bar
  with "Step 3 of 8", Back and **Next** (48 px or more). Swiping also moves. All ingredients and All steps open as
  sheets. On a wide screen the ingredients stay at the side.
- **Screen awake:** on while the screen is open, with a switch. Where the device refuses, a caption says "Your screen
  may turn off".
- **Timers:** a time in a step starts with one tap; several run at once, named by step, in a row that stays while
  stepping. A timer keeps its end time on the device, so a reload does not lose it. It sounds while the page is open;
  the screen says "Keep this page open to hear timers". Ringing with the phone locked is `later` (`HK-TIMER`).
- **Adult help:** a marked step has a band: "Ask an adult to help: hot oil". Next works as on every step. Nothing is
  asked for, sent or recorded. The first page of a recipe with marked steps lists them, so help can be arranged first.
  The first page also has the food notes that match and the fixed sentence of §3.
- **Done:** marks the planned meal Cooked, and offers AfterCooking. Someone who cooked without a plan can skip both.
- **States:** place, servings and ticked ingredients are kept on the device for a day. With the page open and no signal
  everything but Done works, and Done waits as shopping changes do.
- **Devices:** phone and a tablet on the counter; `tui`: a step a page, timers as text.
- **Source:** Tandoor StepView and Timer; Mealie cook mode; Grocy's wake lock handling.
- **Needs:** `HK-RECIPES`, `HK-WAKE`, `HK-MEASURES`, `HK-PAGEQUEUE`; `HK-TIMER` later.

### RecordFiles, Chatter — Context passed

| Screen | Context passed | Fixed or open | What HOME leaves out |
| --- | --- | --- | --- |
| `Shared/RecordFiles` | `recordEntity=mantle.kitchen.Recipe`, `recordId`, `appRoot=Kitchen` | record fixed | Drives of the business, public links |
| `Shared/Chatter` | the recipe | record fixed | Email, activities, followers |

The root mounts them, with `LocalMap`, under exactly these names, since the shell loads them from the root of the app in
use. Both need the recipe registered as a record type (`HK-RECORDLINK`) and HOME's root known to the shared services
(`HC-CONTEXT`).

## 5. Meals

### MealPlan

- **Layout:** calendar. A phone shows seven days as a list, today first, each with its meals and a +. A wide screen
  shows days across and the household's meal times down. The first day of the week follows the person's locale.
- **A meal** is one of: a recipe; leftovers (from a recorded leftover, or a past meal); eating out (a place or a
  contact, no booking); something else (words). One meal time can hold several, such as a main dish and a salad.
- **Suggestions:** a strip under the week, and dashed on a day when one was suggested for it. Someone with plan edit
  presses Put on a day. There is no request to approve and no "declined": a suggestion waits, is taken up, or is
  withdrawn by its author.
- **Actions:** + on a day, Move (drag, or Move to on a phone), Copy to, Remove, Skip, **Add to list** for the days
  shown, Copy last week. Each change can be undone for a few seconds.
- **States:** empty week: Choose recipes, Copy last week. A meal's row says "On the list", "3 things not on the list",
  or nothing.
- **Watching:** other people's changes are offered in the page as other screens do.
- **Devices:** phone; `tui`: an agenda.
- **Source:** Mealie household planner; Tandoor meal types; Homechart's meals of plain words and restaurants.
- **Needs:** `HK-MEALS`, `HK-CALENDAR`.

### MealEntry

- **Forms:** `new`: date (may be blank for a suggestion), meal time, kind, recipe or words or place, servings (from the
  recipe, else the settings), who cooks (optional), get ready ("Take the chicken out", day and time; `next`), note.
- **Actions:** Save; for a child without plan edit the button is Suggest.
- **States:** food notes that match show as captions, and the fixed sentence of §3 stands under them, match or no match,
  for who can see an allergy note.
- **Devices:** phone sheet; `tui`: form.
- **Needs:** `HK-MEALS`, `HK-NOTES`.

### AddMealsToList

- **Layout:** task, one checklist grouped by aisle: what the chosen meals need, already added up (§8.3), each line
  naming its meals.
- **What is ticked:** everything not yet on the list for that meal. Unticked, with the reason beside it: foods marked
  usually at home; "to taste" lines; with a pantry, foods with enough left ("Have: plenty, fridge").
- **Forms:** list (of those the whole household sees), amount (editable: a change beside these meals' shares, added to
  one the line has already, §8.3), tick. Header: which meals, which list.
- **Actions:** **Add 14 things**. The same meal added again changes only what is missing or different, never adds twice.
- **States:** a meal with no recipe is named as having no ingredients. One planned by its title alone, from an "only
  you" recipe, is named the same way to everyone but its owner, who alone can add its things.
- **Devices:** phone; `tui`: list with marks.
- **Source:** Grocy adds only missing amounts but forgets which recipe asked; Mealie remembers the recipe but not the
  meal.
- **Needs:** `HK-LISTS`, `HK-MEASURES`.

### AfterCooking

- **Layout:** dialog with two parts, both optional. **Leftovers:** how many servings, where (fridge, freezer), use by
  (today plus the household's days). **Used from the pantry** (`next`): the items that match the recipe's foods, each
  with the suggested new amount.
- **Actions:** Save, Skip. Nothing in the pantry changes until Save, and each row can be unticked.
- **Devices:** phone sheet; `tui`: form.
- **Needs:** `HK-LEFTOVERS`; `HK-PANTRY` for the second part.

### When the plan changes after the list was made

Each line knows which meals asked for how much, so a change to one meal moves only that meal's share.

| Change | Line not got yet | Line already got |
| --- | --- | --- |
| Meal removed or skipped | its share goes; a line nobody else asked for is taken off | stays got; the line says "Tuesday's meal was removed", and what is to get is counted again |
| Servings changed | its share follows, also beside an amount that someone typed | "1 more" where more is asked than was got (§8.3); less needed: nothing is bought back |
| Moved to another day | the day in the line's detail changes | the same |
| Another recipe chosen | the old share goes; the planner is asked whether to add the new recipe's needs | stays got |
| Recipe edited | nothing by itself; the meal shows "Changed since it was added", with Add to list | nothing |

The planner sees what happened with Undo: "The list changed: 3 lines taken off". People shopping see it in Shop as a
line that does not cover the list: "Taken off: onions (Tuesday's meal was removed)". After the trip ended a meal still
asks for more when its servings go up, until its day is over. What was bought for it stays bought.

## 6. Shopping

A list is standing: one main list to start, others such as Hardware or Party when wanted. It is not made anew for each
trip. Checking things off belongs to a trip, which starts by itself.

### ShoppingLists

- **Layout:** list: name, "12 to get", who is shopping now. A household with one list goes straight to Shop.
- **Forms:** `new`: name, who can see it (household to start; only you; chosen people, for a present). A list with
  things for meals stays the household's: a meal's needs go only on lists that the whole household sees.
- **Actions:** Open, New list, Rename, Close (refused with open lines unless they move to another list). Past trips
  (`next`).
- **Devices:** phone; `tui`: list.
- **Needs:** `HK-LISTS`.

### Shop

- **Layout:** task. A field to add a line stays at the top. Lines are grouped by aisle in the order of the chosen store;
  Got is a folded group at the end. A row is 48 px or more: name, amount, one caption ("Tuesday, Thursday · Ana").
  Tapping the row marks it; the ⋮ opens ShoppingLine. The bottom bar has the store and **Finish**.
- **Adding:** "2 lb apples" and Enter. The field keeps the focus, reads amount and food as recipes do, offers foods the
  household has used, and takes a pasted list, one line each. A second "apples" adds to the open line, with who asked
  for how much kept, also to an amount that somebody typed (§8.3).
- **Row states:** To get, Got (who, and how much), "1 more" with what was got beside it ("6 got, Ben"), Could not get
  (stays on the list after the trip), Waiting to send (a small clock).
- **Who is shopping:** the first line a person marks starts a trip for them, or joins the open trip on that list. The
  header shows "Ana and Ben are shopping", with the store. Someone in another store picks that store and has a trip of
  their own. Leave trip takes a person off the header. A trip nobody touched for 12 hours ends by itself.
- **Amounts:** shown to buy, rounded up: 2.5 onions as 3. What cannot be added up is shown side by side: "2 cans + 400
  g".
- **Undo:** the last marks can be undone from a bar for a few seconds. A tap on a got line puts one's own marks back
  until the trip ends, and TripDetail after it (`next`); ShoppingLine has each mark with Put back. Somebody else's asks
  first ("Ben got this. Put it back on the list?").
- **Actions:** Mark, Got fewer or more ("They had 4": the rest stays to get), Could not get, Undo, Finish, Tell the
  shoppers (sends the added line as a message, only when chosen), Print (`next`), Order of aisles from this trip
  (`next`: the order lines were marked in, offered when finishing).
- **Devices:** phone in one hand; desktop at home for writing the list; `tui`: list with marks by key.
- **Source:** KitchenOwl's one-tap rows and learned order; Tandoor's grouping by food and undo; Homechart's one list
  with stores.
- **Needs:** `HK-LISTS`, `HK-SHOPOPS`, `HK-LIVE`, `HK-PAGEQUEUE`; `HK-APPOFFLINE` next.

**Live between phones.** Every change is sent at once and shown on the phone before the answer. Other phones showing the
list draw the change in place, within two seconds as the goal, without a question and without moving the row under a
finger: rows move to Got after a short pause, and new lines join their aisle. Four facts of [Entity
Watch](../../../../../docs/logic/Entity-Watch.md) matter here:

- It tells an open page of a new line because the line belongs to the list (`filter-through`, §8.1), when the page's
  answer was read with the reader's own filters. Rows read with authorization off are told by the clock alone, so
  `get#ShoppingList` reads its lines with them on.
- Its `moqui.watch.follow` runs the screen's callback only when the user presses Apply.
- While changes go on it looks ever later: at once, then after 5, 15 and 60 seconds. Two people shopping are such a case.
- Nothing at all is watched for somebody who turned the preference off, or on a server that has it off.

A person holding a basket should press nothing, so this screen needs a follow that applies by itself and keeps its pace
(`HK-LIVE`). Where it cannot run, and when the socket is down, the open page asks for the list again every 15 seconds
while it is in view.

**No signal.** What works depends on where the list is open:

| Situation | Browser, iPhone included | Android and desktop apps (`next`) |
| --- | --- | --- |
| Signal drops while Shop is open | everything here works on the phone's copy, which counts by the same rule (§8.3); "No signal. 5 changes waiting" | the same |
| Shop is opened or reloaded without signal | cannot: the web app does not open offline and keeps no private page. Waiting changes are kept and sent the next time the app opens | the kept copy of the list opens |
| Sending | from the open page, when the signal is back | by the app's outbox, on Android also in the background |
| The sign-in ended meanwhile | changes wait until the same person signs in. Sign out asks first, as it removes them; somebody else's sign-in on that browser removes them too | changes wait; a sign-out of a personal device keeps them for the same account, and one of a shared device asks, as it removes them |
| Refused, for example access ended | "Not sent" with the line's words, Retry and Discard | the same; a refusal that comes with no page open is in the shell's list of what was not sent |

So in a browser Shop says "Keep this page open while you shop" as soon as a request gets no answer. Waiting changes are
never dropped because the list changed, and never silently.

**What is sent.** Small operations: add, got, could not get, put back, ask (another amount), take off; and for the trip
shop here (the store), leave and finish. Each has a `clientRef` and names what its phone showed: the list, the shares of
the line, and the trip, or the `clientRef` that began one without a signal. "Got" has the amount got, "ask" the number
and how far it is above or below those shares, and "put back" names the marks. The device's time is shown and decides
nothing. A Finish that did not know of a shopper only leaves, and says so. Everything else needs the server.

All waiting changes of a household's lists travel together in one order, up to 200 in a request. A second change to the
same shares replaces the first only while that was never sent. One that is refused stops no other. An answer to
something done before is old, so Shop then reads the list again.

| Both did something | Result, in either order |
| --- | --- |
| Both marked the same line | both count, as there may be two in the carts: "Ben also got milk". Each can put theirs back |
| One marked it, the other added more or asked for another amount | "2 more": what is asked less what was got. A number typed for a line that had none is to get, with "Ben got some" |
| One marked it, the other moved a share or kept it apart | the amount goes to the lines that have the shares now, to each what it needs, what is over to the first. One Put back takes it all back |
| One marked it, the other took it off, or its meal was removed | got; "Ana took it off the list at 10:12". Put back, nothing asks for it |
| One got it, the other could not | got |
| One asked for another amount, the other took it off | off, and an amount that comes later is refused in words |
| Both added the same thing | one line with both shares |
| The trip ended before the mark came | got, on the trip that the mark names, for the shares it names |
| The trip ended before a typed amount came | what it asks beyond what the trip brought is to get |
| The list was closed | a mark follows its shares to their new list, and the answer names no list. An added line goes to the main list if everyone saw the closed one; else it is refused in words, as it may be a present |

Only two things go by the order at the server: of two typed amounts for the same shares the last holds, and what is added
or changed in the plan after a Finish finds the shares closed (§8.3).

### ShoppingLine

- **Forms:** words, amount, measure, aisle, only at this store, note. Below: **Asked for by**, each share with its meal
  or person, amount and date, and **Got by**, each mark. A share from another app shows its words, and a link only for
  someone who may open that record.
- **Actions:** Save, Take off, Keep apart (gives a share a line of its own), Move to another list (a meal's share only
  to one that the whole household sees), Remember this food; Put back or another amount on a mark.
- **States:** a typed amount is kept with what it is above or below the shares shown: "6: meals 4, Ana 2 more", with Use
  4. Later shares and changes of the plan count beside it (§8.3).
- **Devices:** phone sheet; `tui`: form.
- **Needs:** `HK-LISTS`, `HK-FOODS`.

### FinishTrip

- **Layout:** dialog: what was got (count), what was not (stay on the list, or take off, also what is missing of a line
  got in part), the store.
- **Actions:** **Done**. With a pantry (`next`): Put away, which offers a place and date for each food the household
  keeps track of, and can be skipped. With Money access: **Record spending**, which opens Money's `RecordSpending` with
  the store as payee, the date, the hint `Groceries` and the trip as its record. Amount, account and receipt are entered
  there. Kitchen keeps no price, total or receipt. It shows what Money's `get#SpendingForRecord` answers this person:
  the entries they may see, in Money's own words.
- **Two shoppers:** Done ends the trip for everyone after asking: "Ben is still shopping. Finish for both, or only
  leave?"
- **Devices:** phone; `tui`: form.
- **Needs:** `HK-LISTS`, `HK-SPENDING`.

### AddToShoppingList

A dialog HOME lends to its other apps. Parameters: `householdPartyId`, `recordEntity`, `recordId`, `text`, `quantity`,
as Money's dialog names them. It shows the words, amount, list and note, and calls
`mantle.kitchen.ShoppingServices.add#ShoppingNeed`. The caller shows its button only to someone with `KITCHEN_LIST_EDIT`
in that household. The service takes only a record of that household which this person sees (`get#RecordLinkInfo`), so
its type must be registered. The share keeps the link to it; the caller may ask `get#NeedStatus` by its record, which
answers whether it is to get, got or taken off, from the lists this person may see and only with `KITCHEN_VIEW`. Kitchen
writes nothing into the other app. Phone sheet; `tui`: form. **Needs:** `HK-LISTS`.

## 7. Leftovers and pantry

Leftovers work without a pantry. The pantry is off until an organizer turns it on, and has two depths, chosen for the
household and refined for one food: in words (Plenty, Some, Low, Out) or with amounts too.

### Leftovers

- **Layout:** list by date: "Chili, 2 servings, fridge, use by Friday".
- **Actions:** Plan it (a leftovers meal), Eaten (all or some servings), Freeze (new place and date), Thrown away. Add.
- **Forms:** `new`: words or a recent meal, servings, place, made on (today), use by.
- **States:** a date in the past reads "Past its date", in the warning color with an icon. The app gives no advice on
  whether food is safe to eat, and the settings say the number of days is the household's own choice.
- **Devices:** phone; `tui`: list.
- **Needs:** `HK-LEFTOVERS`.

### Pantry, PantryItem and CheckPlace

- **Pantry:** list by place, then use-first date. A row: words, how much, date. Chips: Use first, Low, Opened. Actions
  on the row: less, more, opened, out.
- **PantryItem:** `new` and edit: food or words, place, how much (words, or amount and measure), bought, best before,
  opened on, note. Below, its history with Undo for the last change. Two packages with different dates are two items.
- **CheckPlace:** one cupboard at a time, a row a food, four large buttons (Plenty, Some, Low, Out) and Next; about a
  minute for a shelf.
- **Low and minimums:** a food may say "keep some" or "keep at least 2 cans". When it falls below, the list shows it as
  a suggestion at the top ("Low: rice, eggs", Add). Nothing is added by itself.
- **Use first date:** the earlier of best before and opened plus the food's days after opening.
- **After shopping and cooking:** changes are offered (FinishTrip, AfterCooking) and only saved by a person.
- **Devices:** phone; `tui`: lists.
- **Source:** Grocy's dates, opened items, minimums and history, without its rule that every ingredient is a product
  with stock.
- **Needs:** `HK-PANTRY`; `HK-SCAN` later.

## 8. Records and rules

### 8.1 New entities

All in a proposed package `mantle.kitchen`, in Mantle so that another application could use them. "Household" as a key
part means `organizationPartyId`.

| Entity | Key | Fields that matter |
| --- | --- | --- |
| `KitchenSetting` | household | measure system, usual servings, pantry depth (off, words, amounts), days leftovers keep, main list |
| `KitchenMeasure` | `kitchenMeasureId` | household (empty for the supplied ones), name, plural, abbreviation, kind (volume, weight, count, package), system (US, metric, UK, Australian, any), amount in ml or g, `uomId` where one fits |
| `KitchenMeasureWord` | measure, word, locale | the ways a measure is written: tbsp, Tbs, tablespoons |
| `Food` | `foodId` | household, name, plural, kind (food, supply), aisle, usually at home, keep-at-least amount, days after opening, `productId` (optional), joined into (another food), retired date |
| `FoodName` | food, sequence | other names; one name belongs to one food of a household, compared without case and accents |
| `FoodAmount` | food, sequence | "1 cup = 120 g", "1 can = 400 g", "1 onion = 110 g": measure, amount, weight or volume |
| `FoodCode` (`next`) | food, code | barcode, its type from the existing product identification types (`PidtEan`, `PidtUpca`, `PidtGtin`), package amount |
| `Recipe` | `recipeId` | household, name, description, servings, yield words ("2 loaves"), minutes, source kind, name and link, measure system, good for children to cook, retired date; owner and audience (`HC-AUDIENCE`) |
| `RecipeSection` | recipe, sequence | title and order; ingredients and steps both name their section, so "For the sauce" holds both |
| `RecipeIngredient` | recipe, sequence | **text as typed** (required), section, order, amount, upper amount, measure, food or food words, note, kind (amount, to taste, none given), same for any size, optional, another recipe used as an ingredient |
| `RecipeStep` | recipe, sequence | text, section, order, timer seconds, adult help and its reason |
| `RecipeStepIngredient` | recipe, step, ingredient | which ingredients a step uses |
| `RecipeFavorite` | recipe, person | private to the person |
| `MealTime` | household, sequence | name, usual time, order, retired date |
| `MealPlanEntry` | `mealPlanEntryId` | household, date (empty for a suggestion with none), meal time, kind, title, recipe, servings, place words or contact, leftover it uses, cook, suggested by, status, get-ready words and time, note |
| `ShoppingAisle` | household, sequence | name, order, retired date |
| `ShoppingStore` | `shoppingStoreId` | household, name, contact party (optional), retired date |
| `ShoppingStoreAisle` | store, aisle | order in that store |
| `ShoppingList` | `shoppingListId` | household, name, closed date; owner and audience |
| `ShoppingListLine` | list, sequence | words, food, aisle, only at store, kept apart, note. One line for a food, used again for the next trip |
| `ShoppingListMark` | `shoppingListMarkId` | what one person got: line, trip, person, `clientRef`, the shares the phone showed, amount and measure (none where the line had none) or could not get, when the server received it and the time on the device, taken back date. One row for each line and measure under a `clientRef` |
| `ShoppingListNeed` | `shoppingListNeedId` | one share, whose id stays when it moves: line, earlier lists, words, amount, measure, who and by which `clientRef`, and what for: a meal with recipe and ingredient, or another app's record (`recordEntityName`, `recordId`); how much ended trips brought; closed or taken off date and by whom. A typed amount is one too, with its number and the difference, which may be below nothing, and it names the shares it stands beside |
| `ShoppingTrip` | `shoppingTripId` | household, list, store, started and by which `clientRef`, last change, ended |
| `ShoppingTripShopper` | trip, person | joined, left |
| `PantryPlace` | household, sequence | name, kind (cupboard, fridge, freezer), order, `facilityId` (optional, a room of Home & Auto's), retired date |
| `PantryItem` | `pantryItemId` | household, food or words, place, how much in words, amount and measure, bought, best before, opened, leftover (yes or no), its meal, servings left, ended and why (used, thrown away, given away) |
| `PantryChange` | item, sequence | one change: before, after, why, meal, person, date; written once, never changed |
| `FoodNote` | `foodNoteId` | household, person or typed name, kind, food or words, note; owner and audience |

**Organization filter rules** ([the record](../../../../../plans/Security-Review2.md#organization-filter-rules)). Every
entity with its own household field gets a row for it in three sets: `MANTLE_USER_ORG`, `MANTLE_ACTIVE_ORG` and
`MANTLE_PRIVATE_CONTACT`, which keeps a household's rows from an administrator who is held to no organization. They are
in one file of Kitchen's own, as [MediaFilters.xml](../../mr-mantle/data/10-seed/MediaFilters.xml) is. Parts are held
through their parent with `filter-through`: ingredients, steps and sections by the recipe; names, amounts and codes by
the food; lines and trips by the list, needs and marks by the line; shoppers by the trip, so that a trip for an "only
you" list is as private as the list; changes by the item; store aisles by the store; words by the measure. A favorite is
its person's own row. `KitchenMeasure` rows with no household are readable by all and written only as seed data. For
`Recipe`, `ShoppingList` and `FoodNote` the row also asks the audience rule of `HC-AUDIENCE`, so a find leaves out what
the viewer may not see. These rules do not know the capabilities: the services check those, and no other app or REST
path gets a grant on the entities themselves, and those with an audience, their parts and favorites have
`generic-access="none"`, so the data tools leave them out. The audience rule lets a guest be chosen, and lets an owner
read their own record after they left; `KitchenAccess.js` refuses both. Tags, files, comments and the rows of chosen
people (`RecordTag`, `RecordContent`, `CommunicationEvent`, `RecordAudienceParty`) are found by their organization
alone. So those that name a recipe, list or food note are held by [the rule for rows of private
records](impl-projects.md#rows-that-name-a-private-record) that Projects' plan builds, which asks for the record itself.
Otherwise the household would learn of an "only you" recipe by its tags.

**History.** Audit logs on recipe text, `Food` joins and `KitchenSetting`. Of a `FoodNote` the log has who may see it
and never its words, which would stay there after the note is gone. A trip and its marks are the record of what was
bought. They are kept 13 months with the shares that are closed, then removed by a job. It asks no other app: an entry
in Money keeps its words without the link, since a trip that stayed would show that somebody recorded spending. Past
meals are kept with the title they had. A recipe used by a meal is retired, not deleted.

### 8.2 Existing records: what is used and what is not

| Existing | Use |
| --- | --- |
| `moqui.basic.Uom`, `UomConversion` | `KitchenMeasure.uomId` points to a unit where one fits, such as `VLIQ_cup`, `WT_g`, `OTH_ea`. The arithmetic does not use `UomConversion` (§8.3) |
| `mantle.record.RecordContent`, `RecordLinkType` | photos and files of a recipe; needs a registration with a `visibleService` that applies the household and audience |
| `mantle.record.RecordTagDefinition`, `RecordTag` | recipe tags; the vocabulary already belongs to one organization. `RecordTags.js` asks `SUPPORT_POLICY_EDIT` for a new tag and offers Billing, Shipping and three more of a business to every organization. A household gets a rule of its own there: its members with recipe edit make tags, and it starts with none |
| `mantle.party.Party` | people; the optional contact of a store or a restaurant. A person's food notes, meals and favorites go along when two contacts are merged and when a place without an account gets one (`PartyMerge.js`, `takePlace` in `Household.js`) |
| `mantle.work.calendar.CalendarProjection` | the Meals calendar layer |
| `mantle.facility.Facility` | only as an optional link of a pantry place. A household has places without setting up its home in Home & Auto |
| `mantle.product.Product`, `ProductIdentification` | optional link only. A food is not made a product: a product with no owner set, which is the default, is seen by every organization, and products carry stock, pricing and cost settings a household has no use for |
| `mantle.product.asset.Asset`, `Lot`, `AssetDetail`, `AssetReceipt` | not used (below) |
| `mantle.order.OrderHeader`, purchase orders, invoices | not used. A list is not an order; a store is not a supplier with an account |
| `ProductBom`, production runs | not used. Cooking is not a stock-valued production |
| `mantle.work.effort.WorkEffort` | not used for meals. A meal is not a task to complete; "set the table" is a chore in Home & Auto |

**Why the pantry is not Asset stock.** Checked in the source on December 27, 2026:

- `mantle.product.AssetServices.receive#Asset` requires a product, a numeric quantity and a facility, and
  `STOCK_RECEIVE` of the person. A pantry holds "some rice, opened".
- Creating an `AssetReceipt` runs `AssetReceiptGlPost` in
  [AccountingLedger.secas.xml](../../mr-mantle/service/AccountingLedger.secas.xml); issuing and counting stock run
  `AssetIssuanceGlPost` and `AssetDetailPhysicalVarianceGlPost`. A household without posting preferences is skipped, but
  the user decided that Money keeps a real ledger there. Groceries with a cost would then post to inventory accounts and
  count again beside the spending recorded in Money; without a cost each receipt logs a warning.
- `AssetDetail` rows are never changed, only offset, and there is no opened date; a best-before date needs a `Lot`.

Avoiding this inside Asset would mean exceptions in each of those rules for one kind of owner. A record of its own has
none. What is lost: Warehouse's locations, lots and counting screens, which a household kitchen does not need. Someone
who runs a food business uses BOSS for its stock.

### 8.3 Measures and adding up

The framework converts between two units only when a direct or inverse row exists (`convert#Uom`): cups to tablespoons,
but not cups to milliliters. Several rows are rounded (a US gallon as 3.785 liters), and only a system administrator may
add units. So Kitchen has its own measures, each with its exact amount in milliliters or grams, and converts through
that. The supplied ones: teaspoon, tablespoon, fluid ounce, cup, pint, quart, gallon; the metric cup (250 ml) and
tablespoon (15 ml), the Australian tablespoon (20 ml), the UK pint and fluid ounce; ml, dl, l; mg, g, kg; ounce, pound;
and the count and package words piece, dozen, clove, slice, stick, bunch, sprig, head, can, jar, packet, bottle, bag,
box, pinch, dash. A household can add its own ("scoop").

- **The recipe's own system** decides what "cup" and "tablespoon" mean in it, since 236.6 ml and 250 ml are both cups.
- **"oz"** is weight and "fl oz" is volume. A bare "oz" for a food whose other amounts are volumes is marked Check, not
  guessed.
- **Count and package words** add up only with the same word, unless the food says what one is ("1 can = 400 g").
- **Volume and weight** meet only through the food's own amount ("1 cup = 120 g"). There is no general table of
  densities, and nothing is taken from water.
- **Preparation is not part of a food.** "Onion, finely chopped" and "large onions" are onions with a note, and the
  notes show under the line.
- **Shown** in one of the measures the shares were written in: the largest that is of the household's system and gives a
  quarter or more. Where none is, in the usual ones of the household's system: g and kg, ml and l, or ounces, pounds and
  cups. A count or package word wins over a weight where the food says what one is. US measures have kitchen fractions
  (1/8, 1/4, 1/3, 3/8, 1/2, 5/8, 2/3, 3/4, 7/8). Metric goes by 1 up to 20, by 5 up to 1,000, and by 50 above, as kg
  or l. A figure that crossed systems or used a food's amount has "about". Stored amounts are never rounded.
- **To buy** is rounded up, count and package words to a whole one, after the marks are taken off. What is over by less
  than a thousandth is not rounded up, so three times 1/3 is 1.
- **To cook** is rounded to the nearest, by 0.1 below 10 g or ml, and never to nothing: less than the smallest fraction
  reads "under 1/8 tsp". A recipe that is not scaled shows its text as typed.

In a US household, where it does not say otherwise:

| Asked for | Line shows |
| --- | --- |
| 1 cup milk; 2 Tbsp milk | 1 1/8 cups |
| 8 oz cheddar; 1 lb cheddar | 1 1/2 lb |
| 2 cups milk; 300 ml milk | about 775 ml, in a metric household |
| 1 cup flour; 200 g flour | 1 cup + 200 g; with "1 cup = 120 g": about 2 2/3 cups, and in a metric household about 320 g |
| 2 cans tomatoes; 400 g tomatoes | 2 cans + 400 g; with "1 can = 400 g": 3 cans |
| 2–3 carrots; 1 carrot | 4 carrots (the upper number, to buy) |
| 1 tsp salt; salt to taste | 1 tsp, and to taste |
| 1/2 bunch parsley; 1 Tbsp parsley | 1 bunch + 1 Tbsp |

**The count of a list.** A line is a food on a list for one store choice; without a food, the same words without case,
accents and plural. A share kept apart has its own. A line keeps what was asked and what is in the carts, and subtracts:

- **Asked:** the sum of its shares, less what ended trips brought them.
- **A typed amount** stands beside the shares that the phone showed, as the number and as what it is above or below
  them: 8 where it showed 5.5 is "2.5 more". It and its shares count as one, for later changes of the plan too. Beside a
  lower one they ask for their sum less the difference, but never less than the number, or than their sum where that is
  smaller. The number includes what ended trips brought these shares. A later one replaces those that stand beside a
  share it names; others stay, also where two lines become one. It goes with the last of its shares. When its shares are
  on two lines by now, it goes to the first line that has one.
- **Got:** the sum of the marks that stand, of trips that are open.
- **To get:** asked less got, never below nothing, then rounded up. "1 more" is how that reads when something was got.
  Taking off what is missing is a typed amount down to what was got.
- **A share without an amount** is got only by a mark that got it and names it, and closes with that mark's trip. When
  no such mark stands, it asks again. "Milk" added later, which the phone did not show, stays to get.
- **Amounts that cannot be added** are counted apart, with typed amounts and marks each. No count is stored, so they
  meet once "1 can = 400 g" is known.
- **A trip that ends** writes what its marks brought to the shares of every line that has one, in another list too:
  people's shares first, then meals by day, a typed amount with its shares as one. The last one keeps what is over. What
  asks for nothing more is closed, and the rest stays asked. A mark that comes after its trip ended does this at once,
  for the shares it names.
- **A closed share** asks again only when its meal grows, when an amount comes from a phone that still showed it, or
  when a mark is put back, the last closed first; each time for what is missing.
- **One share's state,** which another app asks for (`get#NeedStatus`), goes by the same order: with 4 asked and 2 got,
  the first shares that the 2 cover are got.

For onions, each "instead" from the row it names:

| | Step | Asked, got | Line |
| --- | --- | --- | --- |
| 1 | Tuesday's meal needs 2, Thursday's 1.5, Ben adds 2 | 5.5 | 6 to get |
| 2 | Thursday's servings are doubled | 7 | 7 to get |
| 3 | Instead of 2: Ben gets 6, then Thursday is doubled | 7, 6 | "1 more", not the added 1.5 rounded up |
| 4 | Then Tuesday's meal is removed | 5, 6 | got |
| 5 | Cora adds 2 of her own | 7, 6 | "1 more": seven asked, six in the cart |
| 6 | Instead of 4: Cora adds 2, Ben gets the "3 more", Thursday needs one more | 10, 9 | "1 more" |
| 7 | Instead of 4: the 6 are put back | 7 | 7 to get |
| 8 | Instead of 4: Ana gets the "1 more" and the 6 are put back, in either order | 7, 1 | "6 more" |
| 9 | Instead of 4: Cora's phone still shows 7, and she gets them | 7, 13 | got, "Ben 6, Cora 7". Hers put back: "1 more" |
| 10 | Instead of 2: they have only 4 | 5.5, 4 | "2 more". Those taken off, then the 4 put back: 4 to get |
| 11 | Instead of 2: Ana types 8 while Ben gets the 6 he sees | 8, 6 | "2 more" |
| 12 | Instead of 2: Cora adds 2 while Ana, who sees 6, types 8 | 10 | 10 to get |
| 13 | Then Ben, whose phone shows Tuesday's 2, gets only 1, or 3 | 10, 1 or 3 | "9 more" or "7 more"; put back, 10 |
| 14 | Instead of 2: Ben gets 4 while Ana keeps Ben's 2 apart | 3.5 and 2; 3.5 and 0.5 | got, and "2 more" |
| 15 | Instead of 2: Ben gets 6, the trip ends, Thursday is doubled | 1 | 1 to get |
| 16 | Instead of 2: Ben gets 8, the trip ends, Cora adds 2 | 2 | 2 to get |
| 17 | Instead of 2: they have 4, the trip ends, Tuesday's meal is removed | 1.5 | 2 to get, for Thursday |
| 18 | Instead of 2: Ana types 2, Thursday's meal and Ben's 2 go, then Cora adds 2 | 4 | 4 to get: the 2 that Ana typed and Tuesday still needs, and Cora's |
| 19 | Instead of 2: Ben gets 8 without a signal, Ana's Finish ends the trip, his mark arrives, Cora adds 2 | 2 | 2 to get, as in 16 |
| 20 | Instead of 2: Ben gets 6 and the trip ends, while Ana, who still sees 5.5, types 8 without a signal | 2 | 2 to get, in either order |
| 21 | Instead of 2: Ana types 4, they have 3, the trip ends | 1 | 1 to get. The 3 put back: 4 to get |
| 22 | A new list. The planner sets 8 for a meal that needs 5, then 3 for another that needs 2 | 11 | 11 to get |

### 8.4 Reading an ingredient

`FoodServices.read#IngredientText` reads one line with fixed rules, in this order: number (digits, fractions such as 1/2
and ½, whole and fraction together, "2-3", a number word); package size in parentheses; measure word of the recipe's
locale; the longest food or other name of the household; the rest after a comma or in parentheses as the note. It
answers what it read and whether a second reading was possible. It never makes a food, never changes the text and never
stops a save. Recipes, the add field and pasted lists use the same reader. English words come first; another language is
a set of `KitchenMeasureWord` and number-word rows, not new code. A language model is not used: this must be quick,
repeatable and work for a child's list without sending it anywhere.

### 8.5 Services

| Service (proposed, `mantle.kitchen.…`) | Does | Needs |
| --- | --- | --- |
| `KitchenServices.setup#Kitchen` | meal times, aisles, places, settings and the main list, when Kitchen is first turned on for a household ([core §3.5](design-core-apps.md#35-membership-bundles-and-roots)); safe to call again | called by HOME's rule on `HouseholdMemberApp`, through `setUp` of `Apps.js` |
| `KitchenServices.get#Settings`, `update#Settings` | the household's choices | view; setup |
| `RecipeServices.find#Recipes`, `get#Recipe`, `store#Recipe`, `retire#Recipe`, `copy#Recipe` | recipes, `get` with scaling; `store` writes the whole recipe with the version it was read at | view; recipe edit |
| `RecipeServices.read#RecipePage` | the link import: answers a draft, stores nothing | recipe edit |
| `FoodServices.read#IngredientText`, `store#Food`, `join#Foods` | §8.4; foods | view; recipe edit; setup |
| `MealPlanServices.get#MealPlan`, `store#MealPlanEntry`, `suggest#Meal`, `update#MealPlanEntryStatus`, `store#MealTime` | the plan; a plan change adjusts the list shares in the same transaction (§5) and answers what it did | view; plan; suggest |
| `MealPlanServices.get#MealProjection` | the calendar layer, implementing the existing `mantle.work.CalendarDavServices.define#ProjectionOwner` | view |
| `ShoppingServices.preview#MealNeeds`, `add#MealNeeds` | the checklist of AddMealsToList and its result | plan and list edit |
| `ShoppingServices.get#ShoppingList`, `add#ShoppingNeed`, `get#NeedStatus`, `store#ShoppingList`, `store#ShoppingLine`, `move#ShoppingNeed` (another list, or kept apart), `store#Aisle`, `store#Store` | lists | view; list edit; setup for aisles and stores in Settings |
| `ShoppingServices.apply#ShoppingOperations` | the operations of §6, each in a transaction of its own, once by its `clientRef`, each with its own answer | list edit |
| `ShoppingServices.finish#ShoppingTrip`, `finish#IdleTrips` (job) | ends trips | list edit |
| `PantryServices.store#PantryItem`, `record#Leftovers`, `preview#MealUse`, `apply#PantryChanges`, `undo#PantryChange` | leftovers and pantry | pantry edit |
| `FoodServices.find#FoodNotes`, `store#FoodNote`, `match#FoodNotes` | notes and where they match, for this viewer | view; own or setup |

`ironstone.home.KitchenServices` holds what belongs to HOME's shell: `get#KitchenHome`, `get#TodayItems`,
`search#PaletteKitchen`, `send#ListMessage`. The shell calls the Today and palette services without the page's household
set, so each enters the household itself, as `HC-PROVIDER` describes. Every Mantle service checks the capability for the
record's household through `HC-SCOPE`'s check (`Access.js` `hasIn`), not through a group name. A job has no household:
`finish#IdleTrips` and the reminder to get ready enter the household of each trip or meal.

### 8.6 States

| Record | States | Notes |
| --- | --- | --- |
| Meal | Suggested → Planned → Cooked or Skipped | Cooked and Skipped can go back to Planned. A past meal nobody marked stays Planned: nobody is asked to tidy up |
| List line | To get → Got or Could not get; Taken off | counted, not stored (§8.3); any can go back |
| Trip | open → ended | |
| Pantry item | Plenty, Some, Low, Out, or an amount; ended | words, not a status flow |

These are Kitchen's words. The shared task states (To do, Working on it, Done) stay with tasks and chores.

### 8.7 Existing rules on the path

No SECA or entity ECA fires on the new entities. `RecordTag.eecas.xml` and `RecordLinkType.eecas.xml` in Mantle check
tags and record registrations as for any other record. The stock and ledger rules of §8.2 are not reached, and a spec
holds that (§12).

## 9. Children, privacy and access

- **Alone:** a child with the starting bundle looks at everything the household shares in Kitchen, suggests a meal, adds
  to a list, shops, marks and undoes, cooks any recipe they can see, and records leftovers. No step waits for an adult.
- **Adult help** is what a recipe's writer marked on a step. "Good for children to cook" is an adult's note for finding
  recipes. Neither hides or locks anything, and a recipe with no marks is not presented as safe for a child to cook
  alone.
- **What others see of a child:** who suggested a meal, who added or got a line. There is no list of what a child did,
  no count and no notice.
- **An organizer cannot see** another adult's "only you" recipes, lists and food notes. A child's "only you" list is
  private in the same way, as initial-design §1.1 asks for ordinary notes.
- **Food notes** can be health information. The form says who will see one and offers "only you" beside the household.
  They are not indexed for search, sent in notices, given to Assist, kept on a device or included in an export of
  recipes.
- **A guest** has no Kitchen. Someone who shops for the household without being a member gets a printed list (`next`);
  sharing one list with a guest is `later`.
- **When someone leaves** (design-core-apps.md §4.6): recipes, lists and past meals shared with the household stay with
  it. Kitchen's answer to that section's question about private records: they get their "only you" recipes as recipe
  files, and those recipes, lists and notes are then removed; that is also the default when an organizer ends the
  membership. Records shared with chosen people go the same way, unless the owner leaves them to the household. Food
  notes about them are removed, a meal they were to cook has no cook, and an open trip goes on without them.
- **A business** never sees Kitchen: the records belong to the household organization, no `BOSS_*` group is involved,
  and a business grant of any Mantle permission does not count for it (`HC-SCOPE`).
- **Assist:** the child profile may later explain a recipe that is open ("What does simmer mean?"). It is not available
  before that profile's safeguards exist (initial-design §6.1), gets the recipe only, and answers nothing about
  allergies beyond "Ask an adult, and read the label".

**Direct requests** give the same answers as the screens. The specs ask for each of these:

| Request | Answer |
| --- | --- |
| A recipe, list, meal, food note or photo of another household, by id | not found |
| An "only you" record by id, as an organizer | not found, the same text as above |
| A form of household A submitted while B is active in another tab | applied to A if the person may write there, else refused; never to B |
| `apply#ShoppingOperations` with a share that is not on the list it names and never was | that operation refused, the others applied |
| The same `clientRef` again | the first answer, marked as such, nothing done twice; one that was refused is tried anew |
| A need for a record this person does not see, or of another household | refused, as not found |
| A plan change by a child without plan edit | refused, naming Suggest |
| `read#RecipePage` with an internal, http or redirecting-to-internal address | refused with one fixed text |
| A business user's stock permission used on a pantry item | refused |

## 10. What the references show

Read on December 27, 2026 under `~/work/moquiwork/3p_other/`. Ideas only: no code, schema text, help text or data is
taken.

| Reference | Does well | We take | We leave | Read |
| --- | --- | --- | --- | --- |
| Mealie (AGPL-3.0) | recipes, household plans and lists in one flow; review of each line read; safe page fetching | original text kept beside what was read; other names of foods; private-address refusal | one merged number a line, which names the recipe but not the meal; offline queue of whole lines, dropped when the list changed more than five minutes after it; robot-check workaround and AI reading | `mealie/mealie/db/models/household/shopping_list.py`, `db/models/recipe/ingredient.py`, `services/household_services/shopping_lists.py`, `pkgs/safehttp/transport.py`, `frontend/app/composables/shopping-list-page/` |
| Tandoor (AGPL-3.0 with Commons Clause) | one stored row for each recipe's need, joined only when shown; order of aisles by store; undo; timers | shares under a line; store order; meal times with a time | makes a food for every text it reads; food trees and rules inherited through them; conversions found by searching a graph | `tandoor/cookbook/models.py`, `cookbook/helper/shopping_helper.py`, `cookbook/helper/unit_conversion_helper.py`, `cookbook/helper/ingredient_parser.py`, `vue3/src/stores/ShoppingStore.ts` |
| KitchenOwl (AGPL-3.0) | very quick list; order learned from shopping; offline queue of operations; live to other phones | one tap a row; operations, not copies; learned order as an offer | the amount is only text joined with commas; the line does not know what it was for; the plan has no meals of words | `kitchenowl/backend/app/models/shoppinglist.py`, `backend/app/util/description_merger.py`, `kitchenowl/kitchenowl/lib/services/transaction_handler.dart`, `kitchenowl/kitchenowl/lib/services/transactions/shoppinglist.dart` |
| Grocy (MIT) | dates, opened items, minimums, undo from an append-only log | use-first date, keep at least, history with undo | every ingredient is a product with stock and purchase units; cooking takes everything at once with no review | `grocy/services/StockService.php`, `services/RecipesService.php`, `migrations/`, `public/js/grocy_wakelockhandling.js` |
| recipe-scrapers (MIT) | the many shapes of schema.org Recipe in real pages; gets around no protection | the shapes to accept, and that restraint | hundreds of rules for single sites, which need constant upkeep | `recipe-scrapers/recipe_scrapers/_schemaorg.py`, `_opengraph.py` |
| Nextcloud Cookbook (AGPL) | a recipe is one schema.org JSON file in Files | that format for export and import | scaling by pattern on text, so a line not starting with a number does not scale | `nextcloud/cookbook/src/js/yieldCalculator.js`, `lib/Service/HtmlDownloadService.php`, `lib/Helper/HTMLParser/` |
| Homechart (license not stated; its guides only) | meals of words and restaurants; stores are contacts; one shopping list | meals without recipes; optional contact of a store; get-ready reminders | links from each list item to budgets | `homechart/docs/guides/cook.md`, `shop.md`, `inventory.md` |

**Cases of theirs that §6 and §8.3 answer**, read again on December 31, 2026:

- KitchenOwl sends an operation again with no reference of its own, so an add whose answer was lost is added twice. One
  that fails stays behind while later ones pass it. A line added offline has no id, so later changes to it do not find it.
- Tandoor's queue is in memory, and sends its entries at the same time. Changing the servings leaves entries that somebody
  typed as they are, and removing the meal removes what was already bought for it.
- Mealie adds a new amount to the number of an open line, whoever set that number, and joins only lines that are not
  checked. A line that is unchecked joins an open one of the same food.

## 11. Documents, imports and exports

| What | Format | Scope |
| --- | --- | --- |
| A recipe from a link | schema.org Recipe read from one page (§4) | next |
| Pasted text | plain text, in RecipeEdit | first |
| A recipe file | schema.org Recipe JSON, one or a zip of them, as Nextcloud Cookbook keeps them; the same review for one, a list of results for many; zip and JSON limits as other uploads, and the bounds of §4 for what is read. A picture comes from the zip alone: no address in a file is asked for. A source link is kept only when it is http or https | next |
| Export of one or all recipes | the same JSON with pictures; imported recipes as §4 says for text that belongs to someone else | next |
| Print | a recipe at chosen servings on one page where it fits; a list by aisle with boxes | next |
| Calendar | the Meals layer over the existing CalDAV collections | first |
| Mealie, Tandoor, Paprika backups | not planned; their own schema.org exports, where they have them, come in as recipe files | later |

## 12. Delivery and acceptance

Kitchen is stage H3 of initial-design §7. Each slice is useful without the next. Until K3 adds Home, the root opens the
shopping list.

| Slice | Holds | Depends on |
| --- | --- | --- |
| K1 Shared list | ShoppingLists, Shop, ShoppingLine, FinishTrip without money, foods, aisles, stores, measures and the reader; AddToShoppingList | H0 with `HC-SCOPE`, `HC-HOUSEHOLD`, `HC-ADMINVIEW`, `HC-CARRY`, `HC-AUDIENCE` and `HC-CONTEXT`; `HK-PAGEQUEUE`; `HK-LIVE` |
| K2 Recipes | Recipes, RecipeDetail, RecipeEdit with pasted text, scaling, files, tags, FoodNotes | K1 |
| K3 Meals | MealPlan, MealEntry, suggestions, AddMealsToList, plan changes, Home, Today, calendar layer | K1, K2; the Today and calendar of H1a; `HK-CALENDAR` |
| K4 Cook | Cook with timers and awake screen, AfterCooking for leftovers, Leftovers | K2, K3; `HK-WAKE` |
| K5 Bring in, take out | ImportRecipe, recipe files, print, copy to another household, past trips; Record spending once Money has it | K2; `HK-IMPORT`; Money's `RecordSpending` |
| K6 Pantry | Pantry, PantryItem, CheckPlace, use and put-away suggestions, minimums | K4 |
| K7 Apps offline | what waits is kept by the Android and desktop apps, soon after K1; the list opened there without a network, by [a plan of its own](impl-app-offline.md). There is no iOS app: an iPhone has the browser | K1; `HK-APPOFFLINE` |

Kitchen's own needs of §13 by slice: K1 `HK-ACCESS`, `HK-FOODS`, `HK-MEASURES`, `HK-READ`, `HK-LISTS`, `HK-SHOPOPS`;
K2 `HK-RECIPES`, `HK-RECORDLINK`, `HK-NOTES`; K3 `HK-MEALS`, `HK-TODAY`; K4 `HK-LEFTOVERS`; K5 `HK-EXPORT`,
`HK-SPENDING`; K6 `HK-PANTRY`. `HK-TIMER`, `HK-SHARE` and `HK-SCAN` are later.

**Scenarios**, on the two fixture organizations of initial-design §7 with fictitious people: Ana (organizer), Ben
(member) and Cora (child).

| Name | What it shows |
| --- | --- |
| A week without a pantry | From nothing: two recipes typed, four meals planned, a list made, shopped, one cooked, leftovers planned for Friday. No product, asset, order or ledger record exists afterwards |
| Two carts | Ana and Ben shop one list on two phones. Marks appear on the other phone without a press. Both mark milk; each row of the table in §6 is walked |
| The basement store | Ana's page loses its signal, she marks 60 lines and adds 3; Ben changes 5 of them meanwhile. After the signal returns the list is the one the table gives and nothing was lost or doubled |
| Tuesday is off | A meal is removed after half its things were got; the onions of §8.3, step by step |
| Cups and grams | The table in §8.3, in a US and a metric household |
| Grandmother's page | A pasted recipe with sections, fractions, "to taste" and a line that cannot be read is saved, scaled and cooked |
| A link that lies | Links to an internal address, a redirect to one, a page of 50 MB, one that never ends, one with a script in the recipe's name |
| Cora cooks | Cora suggests pancakes, Ben puts them on Saturday, Cora adds eggs, cooks, meets a marked step and goes on. Nobody is notified of anything she did |
| Peanuts | Ben's allergy shows on a recipe with peanuts and says nothing on one without. His "only you" dislike shows to him alone |
| Two homes | A person in the household and the consulting organization sees Kitchen for the household only, and a BOSS stock grant opens nothing in it |

"A week without a pantry", "Two carts" and "The basement store" are browser walks in the acceptance suite. The rules
(§8.3, §8.4, the tables of §5 and §6, §9's direct requests) are regression specs: Mantle's rules in mr-mantle, access
and Today in mr-home. Not covered by any automated test: a phone's own signal loss, the screen staying awake, timers
with a locked phone. They go on the list for a real device.

## 13. Framework and data needs

| ID | Need | Kind | Belongs in | Used by | Short specification |
| --- | --- | --- | --- | --- | --- |
| `HK-ACCESS` | Kitchen capabilities | seed data | Mantle; bundles in HOME | all | the seven of §1.1, granted by household through `HC-SCOPE`; a `KitchenAccess.js` for household, capability and audience in one place |
| `HK-FOODS` | Foods | data model, service type | Mantle | Foods, Shop, RecipeEdit | `Food`, `FoodName`, `FoodAmount`, `ShoppingAisle`; join with preview |
| `HK-MEASURES` | Kitchen measures | data model, seed data, tool | Mantle | all amounts | `KitchenMeasure`, `KitchenMeasureWord` and the supplied rows with exact amounts; two scripts of plain values, for scaling, adding and showing, and for the count of §8.3, so that each row of its tables is a line of a spec. The page runs the same two: `get#ShoppingList` gives it each line's shares, typed amounts and marks in one unit for what can be added, so it needs no foods or measures |
| `HK-UOMDATA` | Correct unit rows | seed data | framework | none here; found while checking | built. The UK gallon in cubic metres, the UK fluid ounce in litres, the troy ounce in pounds and Mach in metres per second were wrong and are corrected (December 27, 2026). Other rows are rounded to three or four digits |
| `HK-READ` | Read an ingredient line | service type | Mantle | RecipeEdit, Shop, ImportRecipe | §8.4; at most 500 characters a line and 200 lines a call |
| `HK-RECIPES` | Recipes | data model | Mantle | Recipes, Cook | the recipe entities and `RecipeServices` |
| `HK-RECORDLINK` | Recipe as a record type | seed data | Mantle | RecordFiles, Chatter, tags, RecordSpending | `RecordLinkType` rows for `mantle.kitchen.Recipe` and `mantle.kitchen.ShoppingTrip` with `visibleService`, `editService` (without it no tag can be set) and `organizationField`, and a content path for the recipe; `RecordLinkScreen` rows with `forHouseholds`; the kinds in `RecordRoutes.js`; Kitchen's records in the rule for rows of tags, files, comments and followers, which Projects builds. Money takes only a registered record |
| `HK-IMPORT` | Read structured data of one page | tool | framework; the recipe part in Mantle | ImportRecipe | a service of its own beside the chat link preview (`crates/moqui-core/src/service/chat_link.rs`), over the same guarded client. The preview cannot be used as it is: it takes http, reads 512 KiB and the head alone, passes over scripts, where JSON-LD is, and a redirect may go to any port. The new one answers JSON-LD objects and microdata items of the types asked for, never the page, read in the process of `resource-facade/parsers@apart`, within bounds of its own for nodes, text and how many run at once; a second call for one image, decoded and written again. New rows in Attack-Surface-Outbound and -Files |
| `HK-MEALS` | Meal plan | data model | Mantle | MealPlan, Home, Today | `MealTime`, `MealPlanEntry`, `MealPlanServices` |
| `HK-CALENDAR` | An app's calendar layer, and which layers show at first | data model, service rule, seed data | Mantle; BOSS's calendar | MealPlan; the layers of Chores and House & car, School (`HS-CALENDAR`), Projects (`HP-CALENDAR`), Money | built with Projects (PP5), by [its contract](impl-projects.md#hk-calendar). Today `ironstone.commons.CalendarServices.get#CalendarSetup` lists no projected calendar in a household, has the three that show at first as a fixed list, and keeps what a person chose as one list of what is on. `CalendarProjection` gains the app a layer belongs to and *shown at first*; the page, the terminal, Assist and the settings of Sync go by one list; what a person turned on and off is kept apart for home and work, both what is on and what is off. `define#ProjectionOwner` gains `householdPartyId`: the page passes its own, and over CalDAV, where there is none, the owner enters each household in which the person has the app. An owner answers what its app shows this viewer: a title, a day or time, and the record's entity and id. Never an amount of money. Kitchen's row is `KitchenMeals`, at the meal's time. A phone may show a meal as busy, as `crates/moqui-dav` writes no `TRANSP`; it counts in no free or busy time of this server |
| `HK-TODAY` | Meal items in Today | shell item | HOME | Home, Today | the item of design-core-apps.md §5.2 with `itemKey` `mantle.kitchen.MealPlanEntry:<id>` and `appKey` `Kitchen`, whose action marks a meal Cooked; tonight's dinner on Today with picture and Cook |
| `HK-LISTS` | Shopping lists and trips | data model | Mantle | Shop and its dialogs | the list, share, mark, store and trip entities; the rules of §8.3 |
| `HK-SHOPOPS` | Shopping operations | service type | Mantle | Shop | `apply#ShoppingOperations`: up to 200 operations, each with `clientRef` through the existing `org.moqui.edge.ClientSyncServices` receipts, the shares and trip its phone showed, own answer; the refused ones also as `refusedList`. The receipts are claimed in the caller's transaction and a refusal leaves none, so each operation has a transaction of its own, and the call as a whole none. A share added offline is named by its `clientRef` in later operations |
| `HK-LIVE` | A followed list that updates by itself | Vue component | framework | Shop | an option of `moqui.watch.follow` (`WebrootWatch.js`) for a screen that says it can take changes in place. It runs the callback at once, with no notice; it keeps looking at its first pace while the screen is in view, where others wait 5, 15 and 60 seconds; it holds a change while the user presses or drags, as it does today; and it runs with the preference `ENTITY_WATCH` off, which is about notices and today stops all watching of the page. Where the server has `entity-watch@enabled` off, the screen is told and reads by the clock |
| `HK-PAGEQUEUE` | Changes that wait in an open page | Vue component | framework | Shop, Cook; Chores (Done, Start, Skip); Projects (`HP-OUTBOX`) | built with Home & Auto and Chores (AP1), by [its contract](impl-home-auto.md#hk-pagequeue): a part of its own, `moqui.pageQueue`, with chat's rules for trying again and holding, since chat's queue understands chat's answers alone. A page registers its handlers (`join`, `answered`, `refused`) by a name, and what waits keeps the name, so it outlives the page and the shell sends it whatever app is open. A change has its record, a key, its transition, the page's household, its values, a `clientRef` and words. Order is by record. A second with the same key is added, replaces the first or joins it, and `join` may decline, so that it waits as its own; what was sent once is never changed. A transition that takes several changes answers those it refused as `refusedList` `[{clientRef, words}]`, which the queue reads itself, each a refusal of its own, also with no page of the app open. `answered` may say that it drew the answer, and then the page is not drawn again. One tab at a time sends. `waiting(record)` answers what waits or was refused, with values, words and state, and tells the page of changes; `take(clientRef)` takes back one that was never sent. A refusal comes in words to its row, with Retry and Discard. At most 200 changes of 64 KB each are kept, for the account in the browser, sealed by `moqui.sealUnsent` (in the clear over plain http, as drafts are); a sign-out asks first. In the desktop and phone apps it is in the page alone, until the operations of `HK-APPOFFLINE`. It keeps no answers, so a reload without a network shows nothing. The lists of a household are one record to it, joined up to 200 operations and 64 KB. |
| `HK-APPOFFLINE` | App operations in the clients' outbox, and kept answers for a screen | protocol client/server | framework | Shop on Android and desktop first; Chores, Projects (`HP-OUTBOX`), Money (`HF-17`), Today (`HC-OFFLINE`), Media (`HM-PROGRESS-OUTBOX`) | in two parts, neither of which names an app. **Operations**, built with Kitchen ([contract](impl-kitchen.md#hk-appoffline-operations)): today the outbox takes a fixed list of kinds (chat, mail, saved map places, window layouts), sends no household with them and refuses others. One kind is added that names an operation an app declared on its root, with a key whose second change is added, replaces or joins, `pressedDate`, and the page's household; never changed once sent. An open page's queue hands over to it, so what waits outlives the app, and a page that is opened later finds it there. What was refused stays in the shell's list. **Kept answers and the way to open a screen without a network** have [a plan of their own](impl-app-offline.md): an answer is kept with its time for the page parameters it was made for. All of an app's go at every sign-out, and when anything of the person's households or apps is gone. No food note is in one. Files with an operation come with Money's `HF-17`. The store is plain SQLite that the device's own encryption protects, as for mail and chat; it is not sealed |
| `HK-WAKE` | Keep the screen on | Vue component | framework | Cook | a helper over the browser's screen wake lock: asks again when the page is shown again, says when refused, releases on leaving. It needs https. By MDN Android's web view has it, and iPhones from iOS 16.4, on the home screen from 18.4. A native way in the Android app only if a phone shows that its web view refuses |
| `HK-TIMER` | Timers that ring with the phone locked | protocol client/server | framework | Cook | later: a local notification in the apps, a timed push in the browser |
| `HK-LEFTOVERS` | Leftovers | data model | Mantle | AfterCooking, Leftovers | `PantryItem`, `PantryPlace`, `PantryChange` as far as leftovers use them; works with the pantry off |
| `HK-PANTRY` | Pantry | data model | Mantle | Pantry screens | the rest of the pantry fields and services, `FoodCode` |
| `HK-NOTES` | Food notes | data model | Mantle | FoodNotes, captions | `FoodNote`, `match#FoodNotes` by food, other names and whole words; the fixed sentence of §3 where notes are listed and, for who can see an allergy note, on RecipeDetail, MealEntry and Cook. It answers what matched and whether that sentence is to be shown, never that nothing matched |
| `HK-SPENDING` | Hand-over to Money | service type | Money (`design-money.md`) | FinishTrip | nothing new: `RecordSpending` with `householdPartyId`, `recordEntity` and `recordId` of the trip, `payeeName`, `entryDate` and `categoryHint=Groceries`, and `get#SpendingForRecord`, as design-money.md specifies them |
| `HK-SHARE` | Share a link to Kitchen | protocol client/server | framework | ImportRecipe | later: a "Recipe" choice of the Android share screen |
| `HK-SCAN` | Barcodes with the phone's camera | Vue component | framework | Pantry, Shop | later: `m-scan-input` reads scanners that type; camera reading exists only for QR codes and only where the browser has `BarcodeDetector`. Codes are looked up among the household's own |
| `HK-EXPORT` | Recipe files | service type | Mantle | RecipeDetail | slice K5: schema.org JSON in and out |
| `HK-DEMO` | Demo kitchen | seed data | HOME | demo, specs | our own short recipes written for this, fictitious people, a week of meals and a list |

Shared needs of `design-core-apps.md` used here: `HC-SCOPE` (capabilities by household), `HC-CONTEXT` (HOME's roots in
the shared services), `HC-PROVIDER` (the household of a shell provider), `HC-AUDIENCE` (owner, audience and their rule),
`HC-CARRY` (the household of a form), `HC-TODAY`, and the household context.

## 14. Decided

The user's decisions of December 27, 2026 that touch Kitchen:

| Decision | Notes |
| --- | --- |
| Money keeps one household ledger | so Kitchen hands spending over and never makes stock that posts to it (§8.2) |
| Chores has its own entry over Home & Auto's records | kitchen chores live there, not here |
| The stages keep the initial design's order | all of Kitchen stays in stage H3, its shared list (K1) included |

This draft's, open to change:

| Decision | Notes |
| --- | --- |
| Text first; a food is made by a person | the reader suggests, never creates |
| The pantry has its own small records, not Asset | §8.2, with the evidence |
| Kitchen has its own measures with exact amounts | §8.3; links to `Uom`, does not add up through `UomConversion` |
| A list keeps what was asked and what is in the carts, and subtracts | a plan change takes back exactly what it added, and nothing that was counted is stored |
| Two marks of one line both count | against taking the larger. The weak case: both marked what was one bag in one cart, and then the plan asks for more. It is not asked for, but the row says "12 got", so a person sees it |
| One standing list; trips start by themselves | against a new list for each shop |
| A plan change adjusts open lines by itself and says so | what was got stays got |
| Phones send operations; the server's order decides | device clocks are shown, not trusted |
| Leftovers work with the pantry off | stage H3's acceptance asks for it |
| Meals are a projected calendar, not events or tasks | no copies to keep in step |
| Link import reads schema.org only and gets around nothing | pasting is the way for the rest |
| A child suggests and shops; planning is a grant | the bundle can be changed by an organizer |
| Matching food notes never say "safe" | no match shows nothing |

## 15. Open

| Question | Recommended answer | If different |
| --- | --- | --- |
| How much pantry tracking is offered at the start? (initial-design §8, question 4) | Leftovers always; the pantry off, and in words when turned on; amounts by food | On by default: Home and AddMealsToList need an answer for "not counted yet", and K6 moves before K4 |
| May a child plan meals without a grant? | No: suggest freely, and an organizer can give planning with one switch | If yes, the child bundle gains `KITCHEN_PLAN_EDIT`; no screen changes |
| Is it enough that a browser, iPhone included, works only while the list stays open? | Yes for the first release, said plainly on the screen. Keeping the list for opening offline would keep a private page on a device that others may use, which the web app does not do today | The framework needs an exception for chosen screens with its own sealing and clearing, before K1 is called finished for iPhone households |
| Is link import on from the start? | On for people with recipe edit, once `HK-IMPORT` has its security review; an administrator can turn it off | Off: K5 has a switch in Settings and the review text explains it |
| Who sees a food note by default? | The household, with "only you" and chosen people beside it, since the point is that whoever cooks knows | Only adults by default: a child who cooks does not see a guest's allergy |
| Are Meals shown on the calendar at first? | Yes for people with Kitchen; each can turn the layer off | Off: "Meals" is one of the layers to turn on |
| Can a recipe be shared outside the household with a link? | Not in the first release; send the export or a print | Needs a public page, and the rule for imported text and pictures becomes part of it |
| Look up barcodes at an outside service such as Open Food Facts? | No. The household's own codes, learned as they are used | An outbound request that tells a third party what a household buys, a setting, and a license check of the data |
