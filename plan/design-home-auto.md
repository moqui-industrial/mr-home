# IronStone HOME — Home & Auto design

December 31, 2026 — checked against the code and corrected. [Its implementation plan](impl-home-auto.md) has the phases
and the findings of that check (FA1 to FA40). Nothing of this app is built yet.

Home & Auto is for the people who look after a home: whoever does the chores, fixes the tap, keeps the car on the road
and wants to know where the manual is. Children use it for their own chores and to report what is broken. Its areas are
Chores (which has its own launcher entry), Places, Belongings, Vehicles, Repairs, Care and Settings.

**Inputs:** [initial-design §3.5](initial-design.md#35-home--auto-care-chores-and-repairs) (scope),
[§1.1](initial-design.md#11-design-guideline-child-autonomy-enablement-and-safety) (children),
[§3.9](initial-design.md#39-maps-places-and-geographic-information) (maps),
[§4](initial-design.md#4-accounts-organizations-and-sharing) (accounts); the user's decision of December 27 on the
Chores entry (§16); [design-core-apps.md](design-core-apps.md) for the shell, Today, `HC-SCOPE` and `HC-CONTEXT`; BOSS
[Maintenance](../../mr-boss/plan/design-maintenance.md) and its [research](../../mr-boss/plan/research-maintenance.md);
Mantle `entity/work`, `entity/product`, `entity/facility`, `service/mantle/work` and `service/mantle/product` as of
commit `484a7952d`, read again on December 31. In this file "proposed" means that nothing of the kind is in the source
today. Every `mr-home/screen` path, every `ironstone.home` service and every `HA-` name is proposed.

**Sections:** [1 shell](#1-shell) · [2 screens](#2-screens) · [3 which record](#3-which-record-a-job-becomes) ·
[4 chores](#4-chores) · [5 home and places](#5-home-and-places) · [6 belongings](#6-belongings) ·
[7 vehicles](#7-vehicles) · [8 repairs and care](#8-repairs-and-care) · [9 settings](#9-settings) ·
[10 records and rules](#10-records-and-rules) · [11 children and access](#11-children-privacy-and-access) ·
[12 references](#12-what-the-references-show) · [13 documents](#13-documents-imports-and-exports) ·
[14 delivery](#14-delivery-and-acceptance) · [15 needs](#15-framework-and-data-needs) · [16 decided](#16-decided) ·
[17 open](#17-open)

---

## 1. Shell

### 1.1 Roots, groups and capabilities

| Root | Route | Icon | Artifact and user group | Opens |
| --- | --- | --- | --- | --- |
| `mr-home/screen/HomeAndAuto.xml` | `HomeAndAuto` | `sym_o_home_repair_service` | `HOME_AND_AUTO` | Places, Belongings, Vehicles, Repairs, Care, Settings |
| `mr-home/screen/Chores.xml` | `Chores` | `sym_o_cleaning_services` | `HOME_CHORES` | The chores screens, and nothing else of Home & Auto |

A root grant opens navigation only. The chores screens are files of Home & Auto (`mr-home/screen/HomeAndAuto/Chores/`)
mounted at one place, the Chores root, so a chore has one address. Home & Auto's menu links to it for a person who also
has Chores.

The capabilities are granted per household (`HC-SCOPE`). Those named `CHORE_*` and `HOUSEHOLD_*` are proposed; the
others are Mantle's, checked today by the services of §10. `yes`: in the starting bundle; `add`: an organizer can add
it; `no`: not given to that kind of person.

| Capability | Allows | Organizer | Member | Child | Guest |
| --- | --- | --- | --- | --- | --- |
| `CHORE_VIEW` | See the household's chores and who has them | yes | yes | yes | no |
| `CHORE_DO` | Take, do, skip, move, ask for help or a swap; add a chore for oneself or for anyone; change one that nobody is on but oneself and guests. With the right to invite guests, put a guest on such a chore | yes | yes | yes | yes, on chores that name them |
| `CHORE_EDIT` | Change any chore; name another person on it | yes | yes | no | no |
| `CHORE_ACCEPT` | Look over the work of a chore that asks for it (§4.6) | yes | yes | no | no |
| `MAINTENANCE_REQUEST`, `MAINTENANCE_REQUEST_VIEW_OWN` | Report a problem and follow one's own reports | yes | yes | with Home & Auto | no |
| `MAINTENANCE_VIEW`, `_PLAN`, `_EXECUTE`, `_SUPERVISE` | See, take, finish and drop repairs and care | yes | yes | no | no |
| `MAINTENANCE_ASSIGNED_VIEW` with `MAINTENANCE_EXECUTE` | See and do the repairs given to them | — | — | add | no |
| `MAINTENANCE_RESOURCE_VIEW` | See belongings, vehicles and places | yes | yes | with Home & Auto | no |
| `MAINTENANCE_RESOURCE_EDIT` | Add and change belongings and vehicles; choose their location on a map | yes | yes | add | no |
| `FACILITY_EDIT` | Add and change homes and rooms | yes | add | no | no |
| `HOUSEHOLD_VALUE_VIEW` | See purchase prices and values, and the insurance list | yes | yes | no | no |
| `MAINTENANCE_SETTINGS_EDIT` | Home & Auto › Settings | yes | no | no | no |

**A capability comes with its app.** A bundle's row for a capability can name an app (`appKey` of Mantle's
`HouseholdBundlePermission`). It is given as that app turns on for the person, and ends as the app turns off. All rows of
the table name Chores or Home & Auto. Mantle's services and map adapters ask for the capability and not for the app, so
somebody with Chores alone must not hold `MAINTENANCE_RESOURCE_VIEW`. What an organizer added by hand stays when the app
goes off, and what an organizer took away does not come back with it.

The child bundle has Chores; an organizer can add Home & Auto. Someone with Chores alone who finds a leaking tap adds a
chore for anyone, "Look at the tap"; reports are part of Home & Auto. A guest, such as a sitter or a visiting relative,
can be given Chores alone and sees only chores that name them. The app and `CHORE_DO` come with their first chore and
end with the last, since a chore reaches Today through its source. A chore that is paused is still theirs, and after a
Done that ended the last one Chores stays until it cannot be taken back any more. What an organizer switched by hand
stays: Chores that they turned on does not end with a chore, and Chores that they turned off comes back only with
another one, or with one time that somebody who does chores gives them. An Undo brings it back only where it had ended with the last chore.
While it is off and a chore names the guest, the guest's page says so to who organizes. Who may put a guest on a chore or take one off is who has `CHORE_EDIT`; or who may
invite guests, for a chore that they may change themselves, and for no other, also as an invitation is accepted. Who has no
`CHORE_EDIT` changes a chore when nobody is on it but themself and guests, whoever added it, and one that they added for anyone or
for guests alone; another member on it closes it to them. By such a change too nobody leaves out a guest whom they may not take off, nor
leaves a chore that somebody else added to guests alone. Who puts
one on has `CHORE_DO`, so that nobody gives by it what they do not have. A child puts no other child on a chore, nor a guest who is a
child: by a place in another household, or by an account that is guarded as a child's. A person without an account can be named on a
chore, and someone else marks it done for them.

### 1.2 Menus and landing

Chores: **My chores** (the landing page), **Everyone**, **All chores**, **Ideas**.

Home & Auto:

- Home — `HomeAndAuto/Home`
- Chores — a link to the Chores app, for a person who has it
- Places — `HomeAndAuto/Places`
- Belongings — `HomeAndAuto/Belongings`, with Boxes, Lent and borrowed, and Insurance list
- Vehicles — `HomeAndAuto/Vehicles`
- Repairs — `HomeAndAuto/Repairs`
- Care — `HomeAndAuto/Care`, once plans are built (`next`)
- Settings — `HomeAndAuto/Settings`

A household of one with no vehicle sees no empty areas: Vehicles and Care are in the menu once there is a vehicle or a
plan, or from **Add** on Home.

### 1.3 What it contributes to HOME

| To | Contribution |
| --- | --- |
| Today | The Chores source: the person's chores that are due today or before, chores for anyone that are due, and questions waiting for their answer, each chore once: one of theirs that they are asked about has the answers beside its Done. One with no date, one of a later day, one that they put off and one that waits for a look are in Chores alone. Mantle's built-in part leaves the purpose `WepChore` out ([core §5.2](design-core-apps.md#52-the-item)), so each chore comes from here once. The Home & Auto source ([§8.5](#85-screens)): repairs and care given to the person, and what nobody has that was reported as Now or that a care plan made due, for who may take it; to come, papers about to run out and things to return. A warranty that ends soon is on the app's start page alone |
| Calendar | Two layers, off until chosen (`HK-CALENDAR`, `next`): **Chores** (due dates of the person's chores, or the household's) and **House & car** (repairs with a date, care due, papers ending). Read only |
| Quick create (`+`) | Chore; Report a problem; Belonging. Each only for a person whose capabilities allow it |
| Search and palette | Chores by name, by the rule of `find#Chores`; for a person with Home & Auto also belongings, vehicles, boxes and places by name, serial number, plate or label, and repairs by what is wrong, by the thing or the place and by number: open ones first, with their state, and dropped ones after all else. Each finds what the lists of its app show the person |
| Notification topics | `WorkHelpAsked` and `WorkHelpAnswered` (`HS-HELP`), for a swap, help or a look. Repairs have three of their own: `HouseholdProblemReported` (a new report), `HouseholdRepairGiven` (a repair or care given to you, or one of yours that somebody else has now) and `HouseholdCareDue` (planned care). Mantle's `RequestTriage`, `MaintenanceWork` and `MaintenanceDue` are a business's: with a shared topic a household's notice would be in BOSS's list too, and one switch would turn off both. Mantle sends the three in HOME's words, with a link through Today's `openRecord` |
| Shell record panels | RecordFiles on belongings, boxes, places, vehicles and repairs; on a chore, RecordFiles only. Chatter on repairs, things and places, with notes alone: no message to somebody, activity or log of changes. Its notices name the thing, place or repair by its own name, and only to who may open it |

No topic says that a chore was done, was skipped or is late. Mantle's `WorkItemChanged` would tell everyone assigned to
the task; for a household's work it leaves out the changes of status (`HP-NOTICE`, built). A reminder is set by the
person it reminds.

## 2. Screens

Paths are under `mr-home/screen/`. `HA` in a path stands for `HomeAndAuto`. **Roles** names the capability of §1.1 that
a screen needs beyond its root.

| Screen | Path | Archetype | Impl | Purpose | Main record | Reused | Roles | Scope | Context |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| MyChores | `Chores/MyChores` | landing | xml | What I have to do, what anyone can take, what was asked of me | `Chore` with `ChoreOccurrence` | own | `CHORE_DO` | first | `WorkEffort workEffortId` of the open card |
| Everyone | `Chores/Everyone` | board | xml | The household's week, by person and by day | `ChoreOccurrence` | own | `CHORE_VIEW` | first (list), next (week) | list find parameters |
| ChoresFind | `Chores/Find` | list | xml | Every chore, its schedule and when it was last done | `Chore` | own | `CHORE_VIEW` | first | list find parameters |
| ChoreDetail | `Chores/ChoreDetail` | detail | xml | One chore: instructions, schedule, people, history | `Chore` | own | `CHORE_VIEW`, or named on it | first | `Chore choreId` |
| ChoreIdeas | `Chores/Ideas` | task | xml | Pick common and seasonal chores and add them | `HA-IDEAS` data | own | `CHORE_DO` | first | none |
| HomeAutoHome | `HA/Home` | landing | xml | What needs attention in the house and with the car | several | own | app | first | none |
| PlacesFind | `HA/Places/Find` | tree list | xml | Homes, rooms, yard, storage | `Facility` | own | `MAINTENANCE_RESOURCE_VIEW` | first | none |
| PlaceDetail | `HA/Places/PlaceDetail` | detail | xml | One place: what is in it, its chores, repairs, files | `Facility` | own | `MAINTENANCE_RESOURCE_VIEW` | first | `Facility facilityId` |
| BelongingsFind | `HA/Belongings/Find` | list | xml | Find a thing and where it is | `Asset` | own | `MAINTENANCE_RESOURCE_VIEW` | first | list find parameters |
| AddBelonging | `HA/Belongings/Add` | task | xml | Add things quickly by photo, scan or name | `Asset` | own | `MAINTENANCE_RESOURCE_EDIT` | first | none |
| BelongingDetail | `HA/Belongings/BelongingDetail` | detail | xml | One thing: details, warranty, care, files, history | `Asset` | own | `MAINTENANCE_RESOURCE_VIEW` | first | `Asset assetId` |
| BoxDetail | `HA/Belongings/BoxDetail` | detail | xml | What is in a box, and where the box is | `Container` | own | `MAINTENANCE_RESOURCE_VIEW` | first | `Container containerId` |
| BelongingLabels | `HA/Belongings/Labels` | report | xml | Print QR labels for things and boxes | `Asset`, `Container` | own | `MAINTENANCE_RESOURCE_VIEW` | next | the chosen ids |
| Loans | `HA/Belongings/Loans` | list | xml | Lent and borrowed things and when they come back | `AssetLoan` (proposed) | own | `MAINTENANCE_RESOURCE_VIEW` | next | none |
| InsuranceList | `HA/Belongings/InsuranceList` | report | xml | Things with value, photo and serial number, by room | `AssetValuation` (proposed) | own | `HOUSEHOLD_VALUE_VIEW` | next | report parameters |
| BelongingImport | `HA/Belongings/Import` | wizard | xml | Bring in a list from a CSV file | `Asset` | own | `MAINTENANCE_RESOURCE_EDIT` | next | none |
| MovingHouse | `HA/Places/MovingHouse` | wizard | xml | Move rooms, boxes and things to another home | `Facility`, `Container` | own | `FACILITY_EDIT` | later | both homes |
| VehiclesFind | `HA/Vehicles/Find` | list | xml | The vehicles, their reading and next dates | `Asset` | own | `MAINTENANCE_RESOURCE_VIEW` | first | none |
| VehicleDetail | `HA/Vehicles/VehicleDetail` | detail | xml | One vehicle: readings, papers, service, fuel, files | `Asset` | own | `MAINTENANCE_RESOURCE_VIEW` | first | `Asset assetId` |
| VehicleCosts | `HA/Vehicles/VehicleCosts` | report | xml | Consumption, and cost per distance from Money | `AssetEnergyEntry` | own | `MAINTENANCE_RESOURCE_VIEW`; costs also need Money | later | `Asset assetId` |
| RepairsFind | `HA/Repairs/Find` | list | xml | Reported problems and repairs in one list | `Request`, `MaintenanceWorkOrder` | own | `MAINTENANCE_VIEW`; own reports otherwise | first | list find parameters |
| RepairDetail | `HA/Repairs/RepairDetail` | detail | xml | One repair from report to done | `MaintenanceWorkOrder`, or `Request` until taken | own | as RepairsFind | first | `WorkEffort workEffortId` or `Request requestId` |
| ReportProblem | `HA/Repairs/ReportProblem` | dialog | xml | Say what is broken, with a photo | `Request` | own, over the service of [Commons' dialog](../../mr-boss/screen/Commons/ReportProblem.xml) | `MAINTENANCE_REQUEST` | first | the place or thing it opened from |
| CarePlansFind | `HA/Care/Find` | list | xml | Service plans and what is due | `MaintenanceSchedule` | own | `MAINTENANCE_VIEW` | next | list find parameters |
| CarePlanDetail | `HA/Care/CarePlanDetail` | detail | xml | One plan: when, the next date, what was done | `MaintenanceSchedule` | own | `MAINTENANCE_VIEW` | next | `MaintenanceSchedule maintenanceScheduleId` |
| HomeAutoSettings | `HA/Settings` | settings | xml | How consumption is written, warning days, who looks over chores by default | `ironstone.home.HomeAutoSettings`; `MaintenancePolicy` with the care plans | own | `MAINTENANCE_SETTINGS_EDIT` | first | none |
| LocalMap | `HA/LocalMap`, `Chores/LocalMap` | dialog | xml | View map and Choose location | the adapter's record | the framework's LocalMap, as [the core file §8.2](design-core-apps.md#82-localmap-under-homes-roots) has it | app | first | adapter key and record key |
| Chatter, RecordFiles | `HA/Chatter`, `HA/RecordFiles`, and `Chores/RecordFiles` for a chore alone (§1.3) | panel | qvue | Files on a record: things, boxes, places and repairs. Messages on a repair, a thing or a place (§1.3) | the shell's record | [Chatter](../../mr-boss/screen/Shared/Chatter.xml), [RecordFiles](../../mr-boss/screen/Shared/RecordFiles.xml) (`HC-CONTEXT`) | the record's own check | first | the shell's record |

## 3. Which record a job becomes

Four records can hold work around a home. One question decides which: what does the household want to find later?

| The job | Example | Record | Why this one |
| --- | --- | --- | --- |
| Comes round again and is done in one go, with or without a thing or place | Clean the bathroom; put the bins out; replace the furnace filter every three months | **Chore** (`mantle.work.chore`, proposed), each time an ordinary task | Two fields to set up, done with one tap, in Today and on a phone's task list |
| Something is wrong with a place or a thing, or a one-off job on it is worth keeping in its history | Leaking tap; new tyres | **Repair**: a `Request` of type `RqtMaintenance` until someone takes it, then a `MaintenanceWorkOrder` | Built. It keeps the report, photos, who did it, waiting for a part, and the result with the thing |
| Is due by a meter, or by date or distance, or has steps that must be done in order | Oil every 8,000 km or 12 months; yearly boiler service | **Care plan**: `MaintenanceSchedule`, which makes a repair-like work order when due | Built, except for what §15 lists. Only this engine reads meters |
| Has several people, tasks and a budget over weeks | New kitchen; loft conversion | **Project** in HOME's Projects; its repairs carry the project's id | `MaintenanceWorkOrder.projectWorkEffortId` exists; no second set of repair records |

A one-time job that belongs to nothing, such as hanging a picture, is a task in Projects or Commons.

**Why a chore is not one of the two records that exist.** Both were read for this choice, in
[TaskServices.xml](../../mr-mantle/service/mantle/work/TaskServices.xml),
[MaintenancePlans.js](../../mr-mantle/service/mantle/work/MaintenancePlans.js),
[MaintenanceWork.js](../../mr-mantle/service/mantle/work/MaintenanceWork.js) and
[WorkProcesses.js](../../mr-mantle/service/mantle/work/WorkProcesses.js).

| A chore needs | A repeating task (`WorkEffortRecurrence`) | A preventive plan (`MaintenanceSchedule`) |
| --- | --- | --- |
| One item after a missed week, not seven | Yes: dates that have passed are skipped, so a chore finished late makes one item, due today or later | Keeps every missed obligation until a planner skips or joins it, with a reason |
| "Three weeks after I last did it", by the household's day | Yes, in the rule's time zone | Yes, in the place's time zone |
| Mondays and Thursdays | Yes, by RRULE | No: every N days, weeks, months or years |
| Turns, swaps, and who did it | Copies the same assignees | Its work order has assignees, no turns |
| Skipped, moved and done told apart | A cancelled task makes the next one; no reason or count is kept | Yes, but skipping is a planner's act with a reason |
| A chore of no place or thing | Yes | No: `TARGET_REQUIRED`, and a time zone on the place (`ZONE_REQUIRED`) |
| Done in one tap, in Today and on the phone's task list | Yes | No: its work is managed. The generic task button refuses it (`MANAGED_WORK`) and CalDAV lists it read only |

So a chore gets a small record of its own for its schedule and its people, and each time it is due is an ordinary
`WorkEffort` task. Repeating personal tasks in Commons stay as they are.

**State words.** Every list shows HOME's words (`StatusWords.js` in Mantle), whatever the record's own status is.
"Needs help" is no status: it stands beside one.

| Word | Chore occurrence | Repair or care |
| --- | --- | --- |
| To do | `WeInPlanning` | A `Request` nobody took, or a work order `WeInPlanning` or `WeApproved` |
| Working on it | `WeInProgress`; "ready to look at" beside it when a look was asked for | `WeInProgress` |
| Waiting | Never: a chore has no hold | `WeOnHold` with its reason, "for a part" |
| Needs help | Open, with a help question not yet answered | Open, with a comment asking for help |
| Done | `WeComplete` | `WeComplete` or `WeClosed`, with "not fixed" beside it when that was the outcome |
| Skipped | `WeCancelled`, with "the day passed" when nobody chose it | **Dropped**: `WeCancelled`, or a report that was turned down, with the reason |

Approval, severity, failure mode, disposition, team, cost centre, downtime, compliance and technician are never shown.

## 4. Chores

### 4.1 A chore and its occurrences

A **chore** says what to do, when it comes round and who does it. An **occurrence** is one time of doing it. A chore has
at most one open occurrence, and that occurrence is one `WorkEffort` task (type `WetTask`, proposed purpose `WepChore`),
so it has the same identity in Chores, Today, the calendar and on a phone. The fields are in §10.2.

**Schedule**, one of three:

| Choice on the form | Stored as | Example |
| --- | --- | --- |
| On certain days | An RRULE, first date, optional time of day, optional end | Every Tuesday; the 1st of the month; each day at 18:00 |
| Some time after it was last done | A number of days, weeks, months or years | Three weeks after the last time |
| Whenever it needs it | Nothing | Defrost the freezer. One occurrence with no date waits under Any time |

**Who**, one of three:

| Choice | Each occurrence |
| --- | --- |
| One person | Is assigned to them |
| Take turns | Is assigned to the next person in the order after the one whose turn it last was |
| Anyone | Has no assignee until someone takes it or does it |

"Everyone does their own", such as making one's bed, makes one chore per person from the same form. Each person can then
move their own to another day without changing the others. A chore has at most one time of day: feeding the cat morning
and evening is two chores, which can have different people.

**Time zone.** A chore runs in the household's time zone, or in that of the home it is linked to when that one has its
own (`Facility.timeZone`). All dates are worked out as local days and times there, never as UTC days, so 08:00 stays
08:00 across a daylight saving change. A chore with no time of day is due on a day. It is stored as local midnight,
which CalDAV already sends as a due day when the account has the same time zone. Someone whose account is in another
zone sees a time instead.

### 4.2 The rule for the next date

One rule in Mantle runs whenever an occurrence closes, whichever screen, client or service closed it (§4.4). It works with
two local days, in the chore's time zone: the *scheduled* day, where the schedule put the occurrence, whatever it was
moved to; and the *day of closing* (6). The time of day is put back at the end.

1. **On certain days:** the next date is the first one of the RRULE after the later of the scheduled day and the day of
   closing. A date on the day of closing counts as done. A repeating task of Commons keeps that date instead
   (`make#NextRecurringTask`), so the two rules share their helpers and not this line.
2. **After it was last done:** after Done, the day of closing plus the interval; when it was done so early that this is not
   after the scheduled day, the scheduled day plus the interval. After a skip or a day that passed, the later of the
   scheduled day and the day of closing, plus the interval.
3. **Whenever it needs it:** a new occurrence with no date.
4. Scheduled dates that passed up to the day of closing are counted on the occurrence (`coveredCount`), not made into work.
5. When the RRULE has no more dates, the chore ends.
6. The day of closing is that of the moment when the person pressed Done or Skip. A Done that waited without a network, or
   comes from a phone, carries that moment; it is held between the making of the occurrence and now. An occurrence that
   closed because its day passed closed on that day, the one it was due or moved to, however late the job came. Where
   somebody looked at the work (§4.6) it is the day of the look; for an interval (2) it is the day it was said to be
   ready, which is when it was done, and the next date is never before that of the look.
7. For a chore that moves on, a next date whose day is over already is passed over and counted too; for an
   interval, by the interval again.
8. A date that has a closed occurrence is not used again: the next one of the RRULE is taken, or for an interval the day
   after. One that was withdrawn by Undo or a pause is used: that occurrence is opened again, so a phone keeps its to-do.
9. While an occurrence of the chore is open, no other is made.
10. The first date of a new chore, or of one whose schedule changed, is the first one from today on; for an interval the
    first date given, or today when that is over. "Every Tuesday" said on a Thursday begins on the Tuesday after.

| Case | Result |
| --- | --- |
| Weekly on Saturday, done Friday | Next is Saturday of the following week, not tomorrow |
| Weekly on Saturday, done the next Tuesday | Next is this Saturday |
| Daily, not done for five days, then done | One item all along, showing "since Monday". Next is tomorrow. The history says it covered four more days |
| Daily at 08:00, done at 09:10, or early at 07:30 | Next is 08:00 tomorrow |
| Every three weeks after done, done four days late in the evening | Next is three weeks after that evening's local date |
| Moved from Saturday to Monday, done Monday | Next is this Saturday |
| Weekly on Saturday, done on the Saturday a week later | Next is the Saturday after that, not the same day again |
| Daily, done at 23:50 without a network, sent at 00:10 | Next is the new day. Counted from the sending it would be skipped |
| The 31st of each month | The form writes the last day of the month. A plain RRULE for the 31st leaves out five months |
| At 02:30, on the night the clocks go forward | One occurrence, at 03:30, as RFC 5545 reads a time that is left out; the next is at 02:30 again |
| Daily and moves on. Monday's is not done, and the job closes it on Tuesday at 00:10 | It closed on Monday. Next is Tuesday |
| The same, and the job stood still until Thursday | Monday's closes once and has covered Tuesday and Wednesday. Next is Thursday |
| The same as the first, and a Done pressed on Monday at 23:50 arrives on Tuesday at 00:20 | Monday's is done, by that person at that time. Tuesday's stays the one next |
| Every three weeks after done, due January 22, done on January 1 | Next is February 12. Counted from January 1 it would be January 22, the date just closed |
| The same, skipped on January 3 | Next is February 12, not January 24 |
| Skipped, or the day passed, with turns | The turn is used, as when it is done; a date that was only covered uses none |
| Done, taken back, and done again | One next occurrence, the same one |
| Paused, then resumed | The open occurrence is withdrawn. Resuming opens, on certain days, the first date from that day on; after it was last done, the later of that day and the date by 2; whenever it needs it, one with no date |
| The last date of the RRULE is done, then taken back | The chore ended, and is active again |
| The household or the home gets another time zone | An open occurrence keeps its local day and time, moved or not |

**When a date passes** is a choice on the chore. *It stays* is the default. *It moves on* suits the bins that were not
put out on Tuesday: at the end of the day the occurrence closes as Skipped, "the day passed", and the next one opens, also
when somebody had started it.
Nobody is told. One that waits for a look does not pass (§4.6).

### 4.3 What a person can do with an occurrence

| Action | Who | What happens |
| --- | --- | --- |
| **Done** | The assignee; anyone with `CHORE_DO` for a chore for anyone or, as "I did it", for someone else's; not for a chore that asks for a look, where they say **Ready to look at** in its place (§4.6) | Closes it with the person who did it and when. A note is optional. For a person without an account, whoever taps it chooses who did it; for anyone else, who has `CHORE_EDIT` |
| **Start** | The same | Working on it. Optional, except for a chore that asks for a look (§4.6), where it is refused if nobody else could look at what this person does |
| **I'll do it** | Anyone with `CHORE_DO`, on a chore for anyone | Assigns it to them. It then appears in their Today and task list |
| **Move to…** | The assignee, `CHORE_EDIT` | A new date for this occurrence only. The schedule does not change |
| **Ready to look at** | Who may say Done, once it is started | Only for a chore that asks for a look (§4.6), which then waits for it. It ends what was asked about help and a swap, and neither is asked while it waits |
| **Looks good**, **One more thing** | `CHORE_ACCEPT`, and no part in the work (§4.6) | Closes it as done by who did it; or leaves it with them, with a note |
| **Skip this time** | The assignee, `CHORE_EDIT` | Closes it as Skipped, reason optional; the next date follows §4.2 |
| **Ask someone to swap** | The assignee | A question (`HS-HELP`) to one person or to anyone. It stays theirs until someone says yes, then it is reassigned. The turn order does not change |
| **Ask for help** | The assignee | State Needs help, a question to one person or anyone. Whoever says yes becomes a second assignee |
| **I can't this time** | The assignee | Opens this occurrence to anyone, and ends what was asked about it. Who only helps takes just themself off. No reason is asked. One that was started, or waits for a look, is to do again |
| **Give it to someone else** | `CHORE_EDIT` | Somebody else has this occurrence alone, in place of who had it and who helped: a member whose Chores is on, somebody without an account, or a guest whom the chore names already. The turns and the schedule stay as they are, what was asked about it ends, and nobody is told. Not while it waits for a look. From a page that is older than what somebody did it changes nothing, and says who has it now |
| **Undo** | Who closed it, `CHORE_EDIT`; until the next occurrence is started, done, moved or asked about, or the next day ends | Opens the old occurrence again and withdraws the next one |

A swap, help and a skip need nobody's approval, for a child as for an adult.

**Turns** follow whose turn it was, not who did it. When Noah does Maya's dishes, Maya's turn is used and the next turn
is the one after hers. A person who is away is passed over for what is due up to the day they are back, also for an
occurrence that is open when they say so, and keeps their place in the order; so is one who has left the household; if
everyone is away, the occurrence is for anyone, as is that of a chore of one person who is away. An open one changes hands only
while it is To do and whose turn it is still has it. Turns that change each week or month instead of each time are `next`.

**Two people at once.** The occurrence is locked while it closes. The second person is told "Noah did this" and gets no
error. Closing one that is already closed changes nothing, so a Done that is sent twice makes no second one. The one
exception is an occurrence that closed because its day passed: a Done or Skip that was pressed before that takes its
place, with who and when, and the next one stays as it is. One that was withdrawn is refused in words, so that a Done on
it is not lost unseen.

**Undo** is `reopen#ChoreOccurrence`, since the next occurrence has to be withdrawn with it. A withdrawn occurrence is
cancelled as a task and makes no next one: its outcome is written first, and the rule looks at it. The tasks' own Undo
(`undo#TaskStatus`) refuses a purpose of the group `EngTaskOwnService`, which `WepChore` joins, so Today takes a chore
back through its own source. What closing wrote goes too: the dates it covered, the end of a chore that had no more
dates, and for a chore for anyone who did it, so that anyone can take it again; one who took it before stays on it,
unless they have left the household since. It is To do again, never Working on it. A note, a file, a reminder or another
name on the next one since then is something done with it too. One whose day passed is not opened again.

### 4.4 One rule for Chores, Today, the phone and CalDAV

| Where | How it closes | What is needed |
| --- | --- | --- |
| Chores, and HOME's Today | `mantle.work.ChoreServices.complete#ChoreOccurrence`, which writes the task itself: `TaskServices.set#TaskStatus` knows no time but now, has no way from a passed day to Done, and refuses managed work. Today's `act#TodayItem` calls it as the owning app's service | `HA-CHORE`, `HA-TODAY`, `HC-TODAY` |
| Any other way to a task, such as REST | Mantle's `update#Task` or `set#TaskStatus` on the `WetTask`, by who may do so in the table of §4.3 (§10.4) | `HA-CHORE` |
| An open page of Chores or of Today without a network | The page keeps Done, Start, Ready to look at and, in Chores, Skip, which Today does not have, and sends them, each with its operation key, when the network is back. Who did it meanwhile is told once, on whatever page the person is by then | `HK-PAGEQUEUE` |
| HOME's app, started without a network (`later`) | The same services, as operations of the clients' outbox. The outbox has no such operation today | `HK-APPOFFLINE` |
| CalDAV Tasks | [`put#DavObject`](../../mr-mantle/service/mantle/work/CalendarDavServices.xml) sets the status along the task's status flow: Completed is Done, Cancelled is Skipped, In process is Start, reopened is Undo. For a chore it calls the services of the first row, with the time in COMPLETED ([`ChoreDav.js`](../../mr-mantle/service/mantle/work/ChoreDav.js)). What they refuse is answered 409 to a phone that sends an entity tag, and 204 without a tag to one that sends none | `HA-CHORE-DAV` |
| Assist and MCP | The Chores services, as the person | — |

All of these end in `update#mantle.work.effort.WorkEffort`, or in its `store#`. The rule is a service ECA there, beside the built
`WorkEffortRecurringTaskNext` in [WorkEffort.secas.xml](../../mr-mantle/service/WorkEffort.secas.xml), for a work effort
that has a `ChoreOccurrence` row. It fills in the outcome and who did it when the caller did not, then makes the next
occurrence.

- The rule runs in the transaction of the Done, so that the page can say when the next one is and nothing is half
  written. It works the next occurrence out before it writes it. A failure there, as a schedule that cannot be read, is
  logged and leaves the person's Done as it is. A write that fails, in a service or in the database, fails the Done too,
  and the person is told so. A job (`HA-CHORE`, every 15 minutes) makes the missing next occurrence, closes those that
  move on, and sends nothing.
- The household's own rule for tasks lets each member and child change any of them in its request, and nobody outside it
  (`HouseholdTasks.js`). CalDAV names no household and passes that rule as Mantle's own call, so for a chore it goes
  through the chore's services, which ask the table of §4.3.
- The chore's services write who, when and how on the occurrence before the task's status changes, and the rule reads it
  there. Where nothing is written, as from REST, it was the caller, now.
- CalDAV and the job run outside HOME's household mode (`HC-HOUSEHOLD`). The rule therefore works in the chore's own
  household and time zone, never in those of the caller, and reads the chore past the organization filter once the
  task's own check has passed.
- `ChoreOccurrence` is unique by chore and occurrence key, so the rule and the job cannot make two.
- A name, note or date changed on a phone changes that occurrence only. The rule of the task's row keeps a date that any
  service writes as a move; the start of a day means that day at the chore's time, and a date taken off puts it back.
- **Deleting** the to-do on a phone is "I can't this time". Somebody who only helps takes just themself off, and a
  finished one, which the phone lists for 30 days, only leaves that person's list. An Undo gives it back to them, as to
  whoever else had it, unless they have left the household since.
- **What a phone sends** is its whole to-do, whatever was changed of it. What is so already is left alone, so a snooze
  changes nothing. From a phone that sends the entity tag the rest is done whole or not at all: a name, a date and
  Completed in one are three changes or none, and what is refused is a 409. A finished one keeps its name, note and
  date. Alarms are not carried: a person's own reminder of a chore (§4.5) comes from the server, and a phone keeps the
  alarm that was set there to itself. COMPLETED that is missing or a day alone means when the phone last changed the
  to-do (LAST-MODIFIED), else now; Skipped has no COMPLETED and goes by the same. So a Done or Skip pressed before the
  day passed counts, however late the phone sends it.
- **Opened again** on a phone is To do, also when the phone says In process and 50 percent, as OpenTasks does. One that was
  just skipped is not in the list, and can be taken back on the phone until it reads the list again.
- **An entity tag** that no longer matches is a 412, and the phone then reads what is so. The answer has a tag only where
  the to-do is as the phone sent it. Where it is not, the to-do gets another tag for that person, so that their phone
  reads it again and shows what is so.
- **A phone that sends no tag** is never refused: Tasks.org sends none ever, and one error ends its sync of the whole
  account, again at each try; Thunderbird sends none when the person writes over what changed. What the person may do is
  done, the rest is left as it is, and the answer is a 204 without a tag. A delete that is refused is a 204 too, and the
  to-do is there again at the next sync.
  - The same to-do sent twice counts once, a Done for one that somebody else did changes nothing, and a Done from before
    the day passed takes its place.
  - Its copy may be old. Done and Skip count all the same. Of the name, note and date it changes only what the person may
    change, and nothing that somebody else changed after the phone wrote it. What it says beside a Done, a Skip or an Undo
    and was there before somebody else's change is an old copy's, and is left out. Sent alone it is an edit, and may put
    back what was there; a snooze of an old copy does so too, which is accepted, since these phones read before they send.
  - An open to-do takes back a Done, so an old copy can undo one that was right. That needs all of these: no tag, a Done
    or Skip of the person's own, and a LAST-MODIFIED later than it. It is accepted, since these phones read the list
    before they send.
- A chore that the person does not see, as after leaving the household, has a name like any other: nothing of the answer
  says that there is one.
- A chore for anyone is not in anybody's phone list until it is taken, since the Tasks collection lists assigned work.
- A chore that asks for a look is managed work. A phone can start it, skip it and give it up, as any other, through the
  chore's services. Completed, and another name, note or date, are refused (§4.6), as they are by the generic task button.

The occurrence never gets a `WorkEffortRecurrence` row, so the two rules cannot both run.

### 4.5 Reminders

A chore shows in Today on its day and needs no reminder. A person can add their own to a chore, on ChoreDetail: at a
time of day, or some time before a timed chore. It is kept on their `ChoreParticipant` row and copied to each occurrence
that they have, while they have it, as a `WorkEffortReminder`, which Mantle's job sends for tasks too, to that person
only. It follows a move and a swap; one whose moment is over by a move, an Undo or a new assignee is not sent late. The
notice says "A chore", since a lock screen shows it; only a mail names the chore. An organizer cannot set one for
someone else, and no one is told that a reminder was ignored.

### 4.6 A chore that asks for a look

Off by default. Turning it on needs a reason, in words the person will read: "The ladder: have an adult check it is
steady."

- The reason and who can look are at the top of the card before Start, on the chore's page and in Today.
- The person starts it, then says **Ready to look at**, a question of the kind review (`HS-HELP`), which stands in for
  Done: whoever may say Done may say it, also as "I did it" for somebody else's, or for a person without an account.
  Someone with `CHORE_ACCEPT` answers **Looks good** or **One more thing** with a note. Looks good closes it, and the
  person who did it is the one recorded as doing it, at the moment they said it was ready. A chore that comes round some
  time after it was done counts from that moment; certain days and Undo count from the look (§4.2). After One more thing
  it is still being worked on, and is said to be ready again.
- **Nobody looks at their own work.** That is whoever had the occurrence at any moment since it was first started, a
  helper and one who gave it up or swapped it since included, who started it, who said that it was ready and who was said
  to have done it. It lasts through One more thing and a Ready that was taken back, until the occurrence is closed; Undo
  begins anew. Whoever looks is shown who is said to have done it.
- **No work waits for somebody who cannot come.** The one whom the chore names is asked by name. When they are away on this
  chore, have left, may look no more or had a part in the work, anyone who may look does; the question of one who
  leaves goes on to anyone. Nobody else knows that somebody is travelling, so while it waits whoever asked may open the
  look to anyone who may look. That holds at once, and the one named still finds it.
- **It is said before the work.** Who may look counts only if they see the chore, so a guest only when they are on it. A
  chore is not given a look that nobody else could give. One for anyone may still be begun by the only one who could look:
  Start is refused in words that say what can be done, that somebody else does it or it is skipped. If later nobody is
  left who can look, Ready is refused; the occurrence can be skipped, and passes with its day.
- The occurrence's `WorkEffortProcessPolicy` guards execution, with the policy value `WppChoreLook`. That is
  Mantle's built mechanism: every generic path refuses the work, so Today's button and Completed on a phone cannot get
  round the look. In process, Cancelled and a delete on a phone are Start, Skip and "I can't this time" (§4.4).
  It has no checks, so its photos and notes are those of any other chore.
- An occurrence that waits for a look does not pass with its day, nor on the day of a One more thing or of a Ready that
  was taken back. The question ends when the occurrence is skipped, given up or withdrawn.
- Turning it on or off applies from the next occurrence, so nobody's started work changes under them: the occurrence
  keeps the reason it was made with. Who looks is as the chore says now. Who arranges the chores can turn it off at once by
  a pause: the occurrence that resuming opens asks for what the chore asks for then.

A note such as "an adult helps with the oven" is only text and stops nothing. The form offers it first.

### 4.7 Allowance and rewards

A chore has no points, amount, streak or ranking, and finishing one moves no money. A household that pays for a chore
does that in Money, where pocket money is an adult's own act ([Money
§7.3](design-money.md#73-pocket-money-and-a-childs-own-account)). Chores shows no amounts.

### 4.8 Screens

#### MyChores

| Line | Contents |
| --- | --- |
| **Layout** | Landing with cards, one column on a phone and two from 1024 px. A card: name, place or thing, due day, state word and color, who else is on it. Its main button is **Done**; the rest is under the card's menu |
| **Sections and tabs** | *Asked of me* (swaps, help, looks), only when there are any; *To do* (due and earlier, oldest first, "since Monday" instead of a red count); *Any time* (no date); *Anyone can do*; *Coming up* (7 days, folded); *Done today*, with Undo |
| **Actions** | Primary **Add chore**. Card: Done, Start, I'll do it, Move to…, Skip this time, Ask someone to swap, Ask for help, I can't this time |
| **Navigation** | From the launcher, Today, a question's notice; to ChoreDetail, Everyone, Ideas |
| **States** | Empty: "Nothing to do right now", with what anyone can take. Without a network: Done, Start and Skip wait in the open page and the card says so; the other actions say that they need a network |
| **Devices** | Phone first. Buttons 48 px high; a card needs one thumb |
| **Source** | grocy `views/choresoverview.blade.php`; donetick's completion and history |
| **Needs** | `HA-CHORE`, `HA-CHORE-LOOK`, `HA-TODAY`, `HS-HELP`, `HP-NOTICE`, `HK-PAGEQUEUE` |

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `AddChore` | dialog | A chore in two fields | name; who (Me, a person, take turns, anyone); under *More*: when, place or thing, instructions, when a date passes, asks for a look | schedule as three choices, then day buttons or "every N"; people as chips; the next three dates shown as text | `mantle.work.ChoreServices.store#Chore` (proposed) | new: §10.2 has the fields |
| `ChoreCards` | list | The cards of a section | name, due, state, people | card list, not a table | `mantle.work.ChoreServices.find#MyChores` (proposed) | grocy chores overview |
| `MoveChore` | dialog | Another day for this one | new date, time when the chore has one | date with Today, Tomorrow, Saturday buttons | `move#ChoreOccurrence` (proposed) | new |
| `AskSomeone` | dialog | Swap or help | person or anyone, a short message | people as chips | `mantle.work.ChoreServices.ask#ChoreQuestion` (proposed) over `HelpServices.request#WorkHelp` (`HS-HELP`) | School `AskForHelp` |

"Clean the bathroom" is: Add chore, type the name, Save. It is then a chore of the person who added it, whenever it
needs it. *Place or thing* is there only for a person with `MAINTENANCE_RESOURCE_VIEW`, since choosing one lists them;
others see the name on a chore that has one and can keep it.

#### Everyone

| Line | Contents |
| --- | --- |
| **Layout** | Board. First as a list grouped by day, this week, where what is to do is there once for each chore, with its next day, also one that comes again before Sunday; `next` as a grid of people by days, scrolling sideways on a phone |
| **Sections and tabs** | Filter by person, by place (the places named on these chores), by state. By person it shows what is to do, and not what was done. *Anyone* is its own group; what waits from before the week comes first, and what was done stands on the day it was done. A chore in another time zone than the household's has the days of its own, and is on the nearest day of this week. Where there are more than the page takes at once (500), it says so |
| **Forms** | `WeekChores`, list: name, due, whose turn, state, who did it; service `find#ChoreOccurrences` (proposed) |
| **Actions** | Row: Done or I did it, I'll do it. With `CHORE_EDIT`: give it to someone else (`give#ChoreOccurrence`, this time alone), move, skip |
| **States** | A finished chore shows who did it, without a time of day. There is no count, share or comparison between people |
| **Devices** | Phone and wall tablet. A shared tablet signed in as one person records that person, so it offers "Who did it?" only with `CHORE_EDIT` |
| **Source** | new |
| **Needs** | `HA-CHORE` |

#### ChoresFind and ChoreDetail

| Line | Contents |
| --- | --- |
| **Layout** | ChoresFind: list with a card per row on a phone. ChoreDetail: detail, single column on a phone |
| **Sections and tabs** | ChoreDetail: the open occurrence with its actions; *Instructions*; *When and who*; *My reminder*; *History*; *Files* |
| **Actions** | Edit, Pause and Resume, End, Copy for another person; Delete only when nothing was ever done |
| **Navigation** | The linked place or thing is a link only for a person with Home & Auto; others see its name |
| **States** | Someone without `CHORE_EDIT` can edit chores that nobody is on but themself and guests, and those for anyone or for guests that they added, and set their reminder on any they are on. Only `CHORE_EDIT` sets a look or takes it off |
| **Needs** | `HA-CHORE` |

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `ChoreList` | list | All chores | name, schedule in words, who, last done, next, state (active, paused, ended) | — | `find#Chores` (proposed) | grocy `views/chores.blade.php` |
| `EditChore` | single | Change the chore | the fields of `AddChore` | says what changes: "from the next time" | `store#Chore` | new |
| `ChorePeople` | list, editable rows | The order of turns, and who is away | person, order, away until | drag to order, with up and down buttons | `store#ChoreParticipants` (proposed) | new |
| `MyReminder` | single | One's own reminder | when, by notification or mail | — | `store#ChoreReminder` (proposed) | BOSS event reminders |
| `ChoreHistory` | list, read | Each time: done, skipped, the day passed | date due, date done, who, note, days covered | Correct who did it, with `CHORE_EDIT` | `find#ChoreOccurrences` | grocy `views/choresjournal.blade.php` |

A change of schedule moves the open occurrence only when it is still To do and nobody moved it; otherwise it counts from
the next one, and the form says which.

#### ChoreIdeas

Common chores and seasonal care in groups: Kitchen, Bathroom, Laundry, Living room and bedrooms, Outside, Pets, Car,
Spring, Autumn. Each group folds, and how many are ticked stays in sight with the button to go on. Each idea has a name, a
schedule and short instructions of HOME's own (`HA-IDEAS`). The person ticks some, picks who, and adds them as ordinary
chores that they can change. Seasonal ones go by the hemisphere of the home's country, and what is done in one part of
the year, as the lawn, begins in it. Where the country does not say, as it is not known or is near the equator, each
person is asked, may say that there are no seasons, and can change it; it is kept as their own preference. A person with Home
& Auto can link one to a place or thing on the way in. Nothing is added by default.

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `IdeaPick` | list, bulk | Choose several ideas | group, name, when, who | tick boxes; then, on a second step with the instructions, one "who" for all, changeable per row | `store#Chore`, once per row | Homechart templates |

## 5. Home and places

### 5.1 Homes, rooms and yard

A home is a Mantle `Facility` owned by the household (`ownerPartyId`), with rooms, yard, garage or shed as facilities
under it (`parentFacilityId`). A household can have several homes, a storage unit, or a plot of land. Shelves and
drawers are `FacilityLocation` rows of a room, for the few people who want them.

- Each room, yard and shed names the household as its owner too. A place without an owner takes its building's in most
  checks, but a filter on the row itself (`MANTLE_PRIVATE_CONTACT`, §10.2) cannot tell whose it is.
- A home has a name, a time zone, and an address through `FacilityContactMech`. The time zone starts as the household's
  and is required of a place that is in no other, since a care plan needs it (`ZONE_REQUIRED`). What is in a place has neither a time zone nor an address of its own, and goes by those of the
  place around it. The first home of a household that has chosen no time zone is made without one; it goes by the household's once there is one, and asks for one when it is changed.
- The app's set-up service makes the first home when Home & Auto is first turned on for the household
  ([core §3.5](design-core-apps.md#35-membership-bundles-and-roots)), with the household's address and zone and no
  rooms. The address is a copy: the household's later ones do not change it. Somebody who sets up a household has the app before they give an address, and the home takes that one. Rooms are offered as chips: Kitchen, Bathroom, Bedroom, Living room, Garage, Yard.
- Renting or owning is not asked. A landlord or managing agent is a contact on the place, from the household's shared
  book: somebody's own contact would be shown to everyone.
- A home the household leaves is closed (`closedDate`), not deleted. Its history stays. The open places in it are closed with it, and open with it again. What is there stays listed there until
  somebody moves it, and its chores go on until somebody ends them; the page says so, with the numbers and the names of the chores, before it is done. Nothing new is put at a closed place.
- Ownership, use and permission are separate: a room can be named for a child and still be the household's.

### 5.2 Moving house

`MovingHouse` (`later`) takes the old and new home. The person matches old rooms to new ones, then scans box labels as
they are carried in. Moving a box already moves everything in it, by the entity ECA `ContainerAssetLocation`. At the
end, the chores and plans of the old home are moved, copied or ended. Until then, a box or a thing is moved from its own
page.

### 5.3 Screens

#### HomeAutoHome

| Line | Contents |
| --- | --- |
| **Layout** | Landing. Number cards that open a filtered list, then short lists. Nothing is shown for an area the household does not use |
| **Sections and tabs** | *Needs attention*: reported problems nobody has taken, repairs waiting, care due. *Coming up*: papers and warranties ending in 60 days, things to be returned. *Vehicles*: a card each. *Recently added*: belongings |
| **Actions** | Primary **Report a problem**; **Add**: belonging, vehicle, place |
| **Navigation** | To each area's detail; Chores through its own link |
| **States** | A child with Home & Auto sees places, belongings and their own reports |
| **Devices** | Phone: one column; Report a problem first |
| **Needs** | `HA-HISTORY`, `HA-PAPERS` |

#### PlacesFind and PlaceDetail

| Line | Contents |
| --- | --- |
| **Layout** | PlacesFind: tree list, homes at the top. PlaceDetail: detail with tabs, scrolling sideways on a phone |
| **Sections and tabs** | *Here*: rooms, boxes and belongings; *Chores* linked to it; *Repairs & care*; *Details*: address, time zone, contacts (landlord, plumber, energy supplier), where the water and power shut-offs are; *Files*; *History* |
| **Actions** | Add room; Add belonging here; Report a problem; View map; Close this place. Edits need `FACILITY_EDIT` |
| **Navigation** | From Home, search, a belonging, the map. The map's `facilityDetail` key resolves here |
| **States** | The shut-off notes and emergency contacts are at the top of a home's Details, and every member and child with the app sees them |
| **Devices** | Phone: the *Here* tab first |
| **Needs** | `HA-PLACES`, `HA-MAPS`, `HA-HISTORY` |

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `PlaceTree` | list | Homes and rooms | name, kind, number of things | tree | `mantle.facility.PlaceServices.find#Places` (§10.3) | BOSS Maintenance Facilities |
| `EditPlace` | dialog | Add or change a place | name, kind, inside of, time zone, comments | room chips when adding several | `mantle.facility.PlaceServices.store#Place`, `add#Places` (§10.3) | BOSS FacilityDetail |
| `PlaceContacts` | list, editable rows | Who to call about it | contact, what for | contact lookup of Commons | `ironstone.home.HomeAutoServices.store#PlaceContact`, which asks for `FACILITY_EDIT` | BOSS FacilityDetail |
| `ThingsHere` | list | Belongings and boxes in it | photo, name, box | photo thumbnail | `find#Belongings` (§10.3) | homebox location page |

**Context passed** to LocalMap: `adapterKey` `facility` (or `asset` from a belonging), the record's key, and the values
of [the core file §8.2](design-core-apps.md#82-localmap-under-homes-roots). Choose location is shown with
`FACILITY_EDIT`, or `MAINTENANCE_RESOURCE_EDIT` for a thing.

## 6. Belongings

### 6.1 What a household's belonging is

A belonging is a Mantle `Asset` made with
[`mantle.product.EquipmentServices.create#Equipment`](../../mr-mantle/service/mantle/product/EquipmentServices.xml),
which writes the `Asset` row and nothing else: type `AstTpEquipment`, status `AstInUse`. Only things worth finding,
insuring, lending or fixing are recorded. Food and supplies are Kitchen's stock, not belongings.

| A household wants | Today in Mantle | This design |
| --- | --- | --- |
| Name, notes, serial number | `assetName`, `comments`, `serialNumber` | As is |
| What kind | `classEnumId`, with classes for vehicles, computers and warehouse gear | Household classes: appliance, furniture, tool, bicycle, electronics, sports, instrument, clothing, keepsake (`HA-BELONGING`) |
| Maker, model, year | Only through a catalog `Product` | Three fields on `Asset`, so nobody makes a product for a toaster (`HA-BELONGING`) |
| Six dining chairs | `hasQuantity` and quantity on hand, which are stock | An `itemCount` that is only a number on the page (`HA-BELONGING`) |
| When and where bought, and the price | `acquiredDate`, `acquireCost`, `acquireCostUomId`; no seller | Those, and the seller as text (`HA-BELONGING`) |
| What it would cost to replace | Nothing | A dated value of its own, never in the books (`HA-VALUE`) |
| Warranty | `warrantyThruDate`, `warrantyPartyId` | As is, with a "lifetime" choice: no end date and `warrantyForLife` |
| Whose it is | `ownerPartyId`, the owner in law and in the organization filter | Always the household. "Maya's bicycle" is an `AssetPartyAssignment` in the role `Owner`, which grants nothing |
| Lent to the neighbor | `change#MaintenanceCustody` admits only the organization, its employees and the owner (`HOLDER_UNAVAILABLE`) | A small loan record (`HA-LOAN`) |
| Which box it is in | `containerId`, with the place kept in step by entity ECAs | As is, with a "Box" container type (`HA-PLACES`) |
| Part of something | `parentAssetId` | As is: the camera's lens, the drill's battery. Not used for boxes |
| Depreciation, cost centre, downtime | Many fields and pages | Never set and never shown. Booking a car is a later question (§17) |

### 6.2 Keeping it out of the ledger

A belonging is a list entry, not a financial record. Whether Money shows a car or a house as part of net worth is
Money's own choice and its own account. The rules that could post were read, again on December 31, and this is what each
one means here. A report or a take with an operation key writes a `PostingOperation`, which is Mantle's record of a key
and no entry in the books.

| Rule | Where | On a belonging |
| --- | --- | --- |
| Receipt, issuance and physical variance post to the ledger | [AccountingLedger.secas.xml](../../mr-mantle/service/AccountingLedger.secas.xml), on `AssetReceipt`, `AssetIssuance`, `AssetDetail` | Not reached: no service of this app receives, issues or counts an asset |
| Depreciation posts for an asset with `depreciationTypeEnumId` | `calculateAndPost#AllFixedAssetDepreciations` | Not reached: the field stays empty, and the services refuse to set it |
| Capitalize, adjust and dispose | [AssetBookServices.xml](../../mr-mantle/service/mantle/ledger/AssetBookServices.xml) | Never called. Selling and giving away are §6.4 |
| An invoice item for a fixed-type asset posts its cost | `InvoiceAutoPostServices` | Not reached: a household sale is a Money entry, not an invoice |
| Available assets take part in reservations | `AssetStatusAvailableReservations`, on `AstAvailable` | Not reached: only `AstInUse`, `AstInStorage` and `AstDelivered` are used |
| An asset takes its container's place, and a container's move takes its assets | `AssetLocationFromContainer`, `ContainerAssetLocation` in [ProductAsset.eecas.xml](../../mr-mantle/entity/ProductAsset.eecas.xml) | Kept: this is how boxes work |
| Meter reading order, assignment periods, facility filter lists | Mantle's guards | Kept |

`acquireCost` on a belonging is what the person typed. Money holds the payment, linked by `RecordSpending`. The two can
differ, and neither corrects the other.

### 6.3 Adding quickly, boxes and labels

- **Photo first.** AddBelonging asks for a photo; the phone offers its camera (`file` with `accept="image/*"`). A photo
  and a name are enough. The place stays chosen from one item to the next, so a room takes minutes. Everything else can
  wait. A photo that does not arrive or is refused loses neither the thing nor what was typed, and the page says which.
- **Take back.** Who added a thing can take it back within a day, which deletes it with its photos, while no chore, plan,
  work or part names it and nobody else has changed it or added a file. After that it is *No longer ours*, which keeps its history.
- **Scan.** A label of the household's opens the thing or box. A shop's barcode is kept with the item (`HA-BELONGING`)
  and finds others of the same kind in this household. No outside product lookup is made (§17).
- **Boxes.** A box is a `Container` with a number, a name, a photo and a place. "Put in a box" sets `containerId`. A box
  in a box is not supported; use the box and a note. The number is the household's own among its boxes in use, and the
  next one is offered, after the highest there was. It takes no number from a business's containers, nor they from it
  (`beside` in HouseholdResources.js). An empty box can be ended and used again; one with things in it is not ended. The
  box says the place: taking a thing out leaves it where the box stands.
- **Labels** (`next`): QR labels for things and boxes, in sizes for ordinary label sheets, holding the HOME link. BOSS's
  asset tags hold BOSS's link, so HOME has its own (`HA-LABELS`). A label can be printed first and given to a box later.

### 6.4 Lending, selling, giving away

- **Lend** (`next`): what, to whom (a household contact, or just a name), and when it should come back. The lender sees
  it in Today on that day; nothing is sent to the borrower. **Borrowed** things are recorded the same way without being
  the household's belongings.
- **No longer ours**: sold, given away, thrown out, lost or stolen; the date; to whom, optional. The asset goes to
  `AstDelivered`, with `actualEndOfLife` and the reason, through `AstInStorage` as Mantle's status flow requires. It
  leaves the lists and its box and keeps its history. **Undo** brings it back to its place and its box, to where the box
  is now when that was moved meanwhile. When the box or the place is no longer in use, it comes back without one and the
  page says so. A sale offers Money's dialog as money in.
- Open chores, plans and repairs of the thing are listed, and the person ends or keeps each one.

### 6.5 Screens

#### BelongingsFind

| Line | Contents |
| --- | --- |
| **Layout** | List with a photo. On a phone, a card: photo, name, "Garage · Box 12" |
| **Actions** | Primary **Add**. Bulk: move, put in a box, set kind, print labels (`next`) |
| **Views** | List and photo grid |
| **States** | Without `HOUSEHOLD_VALUE_VIEW` no price or value is a column, a filter or in an export |
| **Devices** | Phone, with scan beside the search box |
| **Needs** | `HA-BELONGING`, `HA-MOVE` |

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `BelongingFind` | find | Search and scan | text, kind, place, box, whose, no longer ours | `scan-input` | — | BOSS Equipment Find |
| `BelongingList` | list, bulk | The things | photo, name, place, box, kind, warranty end | photo thumbnail | `mantle.product.BelongingServices.find#Belongings` | homebox `frontend/pages/items.vue` |

#### AddBelonging

| Line | Contents |
| --- | --- |
| **Layout** | Task: one item at a time, with the last few added below |
| **Devices** | Phone first: photo, name, Save and next |
| **Needs** | `HA-BELONGING` |

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `QuickAdd` | single | Add one, then the next | photo, name, place, box; under *More*: kind, maker, model, serial, bought when and where, price, warranty end | camera capture; `scan-input` for a barcode or serial; place and box stay chosen | `mantle.product.BelongingServices.store#Belonging`, over `create#Equipment` | homebox quick create; §6.1 has the fields |

#### BelongingDetail

| Line | Contents |
| --- | --- |
| **Layout** | Detail; photos at the top; tabs below |
| **Sections and tabs** | *About*: details, warranty, where it is, whose; *Chores* of it, for who has Chores, which becomes *Care* with the plans and what is next; *Repairs*; *Files*: manual, receipt, warranty card; *Value* (`HOUSEHOLD_VALUE_VIEW`); *History* |
| **Actions** | Primary **Report a problem**. Move, Lend (`next`), Record spending, Add chore for this, View map, No longer ours |
| **Navigation** | From search, a label, a place, a chore, a repair, the map's `assetDetail` key. A vehicle opens VehicleDetail instead |
| **States** | A chore shows as a link only for a person with Chores |
| **Devices** | Phone |
| **Needs** | `HA-BELONGING`, `HA-VALUE`, `HA-LOAN`, `HA-RETIRE`, `HA-HISTORY`, `HA-MAPS` |

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `EditBelonging` | single | Change the details | those of `QuickAdd` and comments | — | `store#Belonging` | homebox item edit |
| `MoveBelonging` | dialog | Another place or box | place, box | the box by its name or number; `scan-input` for it with the labels (`HA-LABELS`) | `move#Belongings` | BOSS move equipment |
| `Values` | list, editable rows | What it is worth, over time | date, kind (replacement, resale, appraised), amount, note | — | `store#AssetValuation` (proposed) | new |
| `LendItem` | dialog | Lend it | to whom, since, back by, note | contact lookup or free text | `store#AssetLoan` (proposed) | new |
| `NoLongerOurs` | dialog | Sold, given away, thrown out, lost | reason, date, to whom | lists what is still open on it, and ends the chores that the person ticks | `retire#Belonging`, whose `openList` is what is still open | homebox sold fields |

#### BoxDetail, BelongingLabels, Loans, InsuranceList

- **BoxDetail:** name, number, photo, place, and its contents as a list with Take out. Scanning a thing on this page
  puts it in; before there are labels, by its serial number or shop barcode. Services `store#Box`, `find#Boxes`, `move#Belongings`. Needs `HA-PLACES`, `HA-MOVE`.
- **BelongingLabels:** the chosen things or boxes, code kind and label size, as BOSS's
  [AssetTags](../../mr-boss/screen/Maintenance/Equipment/AssetTags.xml) does with `ec.resource.barcodeSvg`. Needs
  `HA-LABELS`.
- **Loans:** two lists, Lent and Borrowed, by return date, each with **It's back**. Needs `HA-LOAN`.
- **InsuranceList:** a report by home and room: photo, name, maker and model, serial number, bought, latest replacement
  value, and the total in the household's currency, with what has no value counted beside it. Printed as PDF, or CSV.
  Needs `HA-VALUE`.

## 7. Vehicles

### 7.1 What is recorded

A vehicle is a belonging of a vehicle class: Mantle's `AsClsPassengerVeh`, `AsClsTruck`, `AsClsTrailer`, `AsClsBoat` or
`AsClsTractor`, or a household's own motorcycle, bicycle and camper (`HomeAssetClass`). Everything of §6 applies. All of this is built. It also has:

| Part | Record | Notes |
| --- | --- | --- |
| Plate and VIN | `AssetIdentification`, `AitLicensePlate` and `AitVin` | `licensePlate` and `vin` of `store#Belonging`; the search finds a vehicle by either |
| Odometer or engine hours | `AssetMeterSetting`; `AssetMeter`, written by `record#AssetReading` over `MaintenanceResourceServices.record#MaintenanceMeter` | The thing says itself what it counts in (`HA-METER`): `meterUomId` of `store#Belonging`, miles or kilometers of an odometer or the hours of an engine. A car, a truck, a motorcycle and a camper begin with an odometer in the household's unit, a boat and a tractor with hours, a trailer and a bicycle with none. The unit stays once there is a reading. A reading has a day, and one that is less than the one before needs a reason. A reason starts the meter anew, also where the new one says more. On the day of a new meter what the old one read last goes before that; where both would do, it is asked (`isBeforeReset`) |
| Registration, inspection, insurance | `AssetRegistration`, with a kind | `store#AssetPaper` (`HA-PAPERS`). A number is needed for a registration alone. With whom it is: a contact that the household shares. Its days are days (`fromDay`, `thruDay`), as a chore's are: no time zone moves them |
| Service done | A repair or care work order, or **Service done** (§8.3) | One history |
| Fuel or charging | `AssetEnergyEntry` | No price in it: the amount goes to Money (`HA-ENERGY`) |
| Who drives it | `AssetPartyAssignment`, role `Operator` | `operatorPartyId` of `store#Belonging`: one person who lives there, for who hears about its papers. It gives them nothing, is no log of who drove when, and ends as they leave or become a guest. At work it is nothing: no employer's list of what they hold, count or offboarding has it, nor a repair they have at home |

Trips, live location and driver behavior are not recorded.

### 7.2 Fuel, charging and costs

- The form asks for the reading, the amount of fuel or energy, and whether it was filled up. For a battery, the charge
  before and after are optional. **Paid** opens Money's [`RecordSpending`](design-money.md#recordspending) with the
  seller, date, the hint `Vehicle` and the link to this entry. Without Money, the entry is saved without an amount.
- Consumption is worked out between two full fills, adding the partial ones in between. An entry marked "I missed one"
  starts again from there. It is shown as distance per volume or volume per distance, as the household's units say. Nothing is
  said across a meter that was set back, for one that counts hours, or for an amount in a unit that does not fit. A fill that was full and has
  no reading counts as a partial one. Of a car with a tank and a battery each is worked out over the whole distance, and says that the
  other was used too. ([EnergyUse.js](../../mr-mantle/service/mantle/product/EnergyUse.js))
- **Cost per distance** (`later`) is shown only to a person who may read the Money entries linked to the vehicle. It is
  the sum of what `get#SpendingForRecord` answers for its fuel entries, repairs and services, over the distance between
  the first and last reading in the period, and it says how many of them have no amount the viewer can see. It never
  uses `acquireCost`.

### 7.3 Dates and service by date or distance

First release: papers with an end date, and the due date of a chore linked to the vehicle, such as "Check tyre
pressure".

`next`: care plans for the vehicle (§8.4), with these gaps closed. A plan has one trigger today, a calendar one or a
meter one, and a service that is due "every 12 months or 15,000 km, whichever is first" needs both (`HA-EITHER`). A
meter plan needs a `ProductMeter` of a catalog product (`METER_REQUIRED`); it is to take the vehicle's own `AssetMeterSetting` too. A
reading older than 30 days does not make a plan due or not due by itself: the page asks for a new one, and estimates the
date from the last two readings, marked as an estimate.

### 7.4 Screens

#### VehiclesFind and VehicleDetail

| Line | Contents |
| --- | --- |
| **Layout** | VehiclesFind: a card for each vehicle with photo, name, reading and the next date. VehicleDetail: detail, as BelongingDetail with the tabs below |
| **Sections and tabs** | *Now*: reading, what is due, open repairs, papers ending; *Service*: care plans and work done; *Fuel* or *Charging*; *Papers*; *About*; *Files*; *Value*; *History* |
| **Actions** | Primary **Add reading** on a phone. Add fuel, Service done, Report a problem, Add paper, Record spending, No longer ours |
| **Navigation** | From Home, Vehicles, search, a label stuck in the car |
| **States** | A vehicle without a meter, such as a trailer, has no Now reading, Fuel tab or distance plan |
| **Devices** | Phone first, one-handed: the number field opens the number pad and shows the last reading |
| **Needs** | `HA-METER`, `HA-PAPERS`, `HA-ENERGY`, `HA-HISTORY` |

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `AddReading` | dialog | The odometer now | reading, date, reason when lower | last reading shown | `mantle.product.BelongingServices.record#AssetReading` | lubelog odometer |
| `AddFuel` | dialog | Filled up or charged | reading, amount and unit, full, missed one, charge before and after | units of the household | `mantle.product.BelongingServices.store#AssetEnergyEntry` | lubelog `Views/Vehicle/Gas/` |
| `Papers` | list, editable rows | Registration, inspection, insurance | kind, number, name, with whom, from, until, file | — | `mantle.product.BelongingServices.store#AssetPaper`, `end#`, `delete#AssetPaper` | odoo `fleet_vehicle_log_contract.py` |
| `FuelList` | list, read | Entries and consumption | date, reading, amount, consumption | a small line chart, with the numbers as a list for `tui` | `find#AssetEnergyEntries` | lubelog fuel report |

Renewing a paper adds a new row of the same kind, which names the old one (`renewsAssetRegSeqId`) and leaves it as it is. A paper shows in
Today 30 days before it ends to the vehicle's `Operator`, or to holders of `MAINTENANCE_RESOURCE_EDIT` when it has none: `find#AssetPapers`
with `endsWithinDays` and `isForMe`. One that was renewed, or that somebody ended, shows to nobody. Two things decided as it was built:

- A paper that ended and that nobody renewed or ended is listed for 30 days after its last day too, as over, and then no more. These 30 days stay 30, whatever the household sets for the days before. An insurance that
  ran out is what most needs somebody, and one that nobody cares about does not stay for good.
- When who drives the vehicle does not see belongings, those who may change them hear of it instead. A reminder to somebody who cannot open it
  would reach nobody.

As the pages were built:

- **A vehicle's address as a belonging leads to its page**, by a redirect in BelongingDetail and with the tab that was asked for. Links that were kept, a chore, a repair and the map's
  `assetDetail` need not know what a thing is. Stored links and notices name its page themselves (`page.vehicle`).
- **The form of a reading asks no more than it has to.** As somebody types, `check#AssetReading` says whether a reason or before-or-after is needed, and the form shows that field. A reason
  starts the meter anew whatever the number is, so it is offered only there, or after the choice of a new meter. What the page could not know, since somebody else wrote one meanwhile, is said as
  it is sent, and nothing typed is lost.
- **A renewal needs its last day.** Without one the new paper would never end, and would take away the old one's reminder. A paper that is written down first may have none.
- **A card of VehiclesFind has what is over beside what comes next.** Neither hides the other.
- **Who hears of a paper in Today.** One that a single person hears of is theirs, and counts on the badge once its last day has come. One that several hear of stands under what anyone can do,
  which the badge never counts.
- **Service** has the open repairs and what was done. Care plans come with §8.4, and until then nothing stands for them.
- **Record spending** and **Paid** come with Money. *Value* has what the vehicle cost and is worth, for `HOUSEHOLD_VALUE_VIEW`.

## 8. Repairs and care

### 8.1 From "it's broken" to "it's fixed"

| Step | What the person does | What runs |
| --- | --- | --- |
| Report | Says what is wrong, on which place or thing, with a photo. A child can | `mantle.work.MaintenanceServices.report#MaintenanceProblem`: a `Request` of type `RqtMaintenance` with an operation key |
| Take | Anyone who may do repairs taps **I'll do it** while nobody has it, or gives it to someone or to a contractor. Who takes it from somebody finds that under *More*, by the name of who has it, and is asked first | `triage#MaintenanceRequest` with *create*, then approve and assign in one call of HOME's service |
| Work | **Start**, photos, comments, "waiting for a part" | `transition#MaintenanceWorkOrder`: start; hold with `MhrParts`, `MhrVendor`, `MhrAccess` or `MhrOther`; resume |
| Done | **Fixed**, **Not fixed** or **Nothing was wrong**, and where it is not fixed whether the thing can be used as it is | start if needed, then complete with `MoutRepaired`, `MoutNotRepaired` or `MoutNoFault`; closed at once under `MclOnComplete`. The disposition is `MdispAvailable`, or `MdispRestricted` for "not working properly", which the thing's page shows until a later repair fixes it. `MdispUnavailable` is never sent, since it opens a downtime record that nobody at home would close |
| Drop | **Drop it**, with a reason. The page, its state and its history say *dropped* | reject the request, or cancel the work order |

A person who reports a problem and fixes it on the spot can say so: **Report** has "I already fixed it", for who may do repairs, which runs all
of it in one transaction.

**No approval step.** Mantle asks a supervisor to approve planned work over a threshold. Holders in §1.1 have both plan
and supervise, so HOME's service approves as they take the work, and nobody sees the word. The household's
`MaintenancePolicy` sets completion to close the work.

**People.** Mantle assigns maintenance work only to a person with a current `PrtEmployee` or `PrtAgent` relationship
(`ASSIGNEE_UNAVAILABLE`). `HA-MEMBER` admits `PrtMember` for a household, and tells the holders of the scoped
permission. Of them only who may do repairs there (`MAINTENANCE_EXECUTE`, with `MAINTENANCE_VIEW` or
`MAINTENANCE_ASSIGNED_VIEW`) is offered or given one; a care plan names nobody, and what it makes waits for somebody to take it.
The people offered are names alone: what they do, can and have free at their work is not read. The policy row is written by the app's set-up service, as the
first home is (§5.1).

**Reports from a member.** The reporter sees their own report's state and who has it (`find#MaintenanceRequests`). They
are told when it is done only if they ask to be: **Tell me when it is done** follows the repair.

**What is said and added** on a repair is on its report where it has one (`HouseholdRepairs.js` `recordOf`), before and after somebody takes it, so that
its photo stays and the reporter reads the answers. Who writes is told so on the page: "Sam, who reported it, sees what is written and
added here too". The reporter of a repair that was given to somebody else reads its state, who has it and what it waits for, and not the work itself.

**Who has it.** One person of the household has a repair, and a contact may come for it, whom that person looks after. Who gets it next has it instead:
the contact who was to come does not any more, and who had it is told (`RepairNotices.js` `passedOn`, on `HouseholdRepairGiven`), by its name and with its
link if they still see it, and else with neither.

**A dialog covers the page** on a phone, so those of Done and of Give it to someone say which repair it is, and who has it when that is somebody else. Who has a repair is told when
somebody else finishes it (`RepairNotices.js` `finished`).

**A press counts once.** Each carries the revision that its page read. One that comes second writes nothing, and the page says what has happened. From a
dialog it is an error that says what is so now, and the page behind the dialog shows it. Where the person may still do it, the dialog keeps its note and its
files and has the revision of now, so that the same form is sent again knowingly; where not, it says so, and what was typed can be copied. So the dialogs of
**Give it to someone** and **Done** have one place in the page, wherever their buttons are.

**What is written.** The title and the details of a report, and what was done, are text without `<` and `>`, as Mantle's services for a business refuse
them: HOME says so in one sentence, and the dialog stays as it is. The names of things, places and people may have them, and are shown as text.

**A day and a reading.** Done on a day more than a month before the report is refused in words, as it is the wrong day. A reading that is less than
the last is taken once the person ticks that it is right, which is asked only after such a reading. Service done takes any past day.

### 8.2 Contractors, parts, money and big jobs

- **Contractor:** a contact of the household's shared book on the repair, with the role `Contractor`, and a dated
  appointment as an ordinary calendar event linked to the repair, which says who comes and nothing of the repair, since everybody reads it. They need no account, and get no right by it. A quote is a file and a note.
  There is one appointment for a repair: another day moves it, and it is cancelled, if it is still to come, when the contact is taken off, somebody else
  gets the repair, or it is done or dropped. Of one that somebody made repeat, the days that were stay and the later ones end. The repair's page shows it with its link, to who may see it in the calendar.
  It is the household's: an event that somebody moved into another calendar is theirs, and HOME neither shows, moves nor ends it. The form has the event's time as it
  was read, so a change made in the calendar meanwhile is not undone: the form says so, and can be sent again. The day that the repair is planned for goes with the contact whose day it was.
- **Parts:** **Something to buy** puts a line on a shopping list through Kitchen's `AddToShoppingList` dialog, linked to
  the repair. The repair shows those lines and whether they were bought. Without Kitchen, parts are written in the
  notes. There is no stock, requisition or purchase order.
- **Money:** **Record spending** opens Money's dialog with the repair as its record, the contractor or shop as payee,
  and the hint `HomeRepair` or `Vehicle`. The repair shows what Money's `get#SpendingForRecord` answers for the viewer,
  and keeps no amount. Mantle's planned parts, purchase links and maintenance costs are not used.
- **Big jobs:** **Make this a project** creates one in HOME's Projects and sets `projectWorkEffortId`. Several repairs
  can carry the same project. The project lists them; the thing's history keeps them.

### 8.3 Service done

Much care is recorded after the fact: "new wipers", "boiler serviced by the installer". **Service done** on a thing,
vehicle or place asks what, when, by whom, reading, note and files. It makes and closes a work order in one call, so it
is in the same history as a repair. Sent again after an answer that was lost, it opens the record that it made. Its page says what was done, when and by whom, in words of its own. It never asks for a plan. A thing that does not work properly does so until somebody says there that it works again.

### 8.4 Care plans (`next`)

Care by date alone is a chore linked to a thing (§3), and the ideas of §4.8 include it. A care plan is for what a chore
cannot do: a meter, date or distance, or required steps. It is Mantle's `MaintenanceSchedule`, made by
`store#MaintenanceSchedule`, active at once, without a procedure.

- The job `generate_MaintenanceWorkOrders` makes the work when it comes due within the lead days. Mantle seeds it
  paused; Home Lab's readiness list shows it when a household has a plan. The job runs with no user, and a household's
  mode needs one who is in it. So it enters none: it works each plan in the scope of the plan's own organization alone
  (`HA-MEMBER`). One that fails is logged by name and the next go on.
- The work is a repair-like card: To do, take it, Done, with the reading. It keeps one open work order per plan.
- Mantle reminds whoever has the work of a plan a day before. For a household it leaves this out: a reminder is set by the
  person it reminds, as in §4.5.
- A missed service stays due until it is done or skipped. That is right for a vehicle and wrong for a chore, which is
  one more reason for two records.
- **Required steps** (`later`) use Mantle's procedures, for a job such as draining a boiler.

### 8.5 Screens

#### ReportProblem

| Line | Contents |
| --- | --- |
| **Layout** | Dialog, full height on a phone. HOME's own, since BOSS's says "equipment or facility" and links into BOSS Commons |
| **Devices** | Phone: photo first |
| **Navigation** | From `+`, Home, a place, a thing, a vehicle, a label scan. Answers with a link to RepairDetail |
| **Needs** | `HA-MEMBER` |

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `ReportProblem` | single | Say what is wrong | what is wrong, where or on what, photo, how urgent (Now: unsafe or damage; Soon; Some time), I already fixed it (for who may do repairs) | camera; place or thing found by typing or `scan-input`; a photo that is refused refuses the report, and the dialog keeps what was typed | `ironstone.home.RepairServices.report#Problem` over `report#MaintenanceProblem`. The choices and the scan are those of HOME's belongings, since `find#MaintenanceReportTargets` says "(equipment)" and "(facility)" | BOSS `Commons/ReportProblem` |

The notice of a new report (`HouseholdProblemReported`, sent by `notify#RequestTriage`) goes to the household's holders of
`MAINTENANCE_PLAN`, who are the people the report is addressed to, but not to who reported it; each can turn it off
(`HA-MEMBER`). When "Now" is chosen, the dialog also shows the home's
shut-off notes and emergency contacts.

#### RepairsFind and RepairDetail

| Line | Contents |
| --- | --- |
| **Layout** | RepairsFind: one list of open reports and repairs, newest first, Now ones at the top. RepairDetail: detail with the state as a chip, Chatter as a tab, with its notes alone and in the words of a home (`MountPolicy.js`). On a phone the state is under the name in a list. A list that looks through 5,000 of them says that there are older ones |
| **Sections and tabs** | RepairDetail: *What's wrong* with the first four photos, small, and a link to the others under *Files*; *Who and when*; *To buy*; *Money* (what is linked); *Files*; *Messages*; *History* |
| **Actions** | RepairDetail has one solid button, the next step of who has it (Start, Go on, Done), or of anybody who may while nobody has it (I'll do it, else Give it to someone). Who has it finds Done beside Start. All else is under *More*: wait for something, give to someone or a contractor, drop, and, for who may act for somebody else, their steps and taking it over. To come: record spending, make this a project |
| **Views** | RepairsFind: list, and a board by state (`next`) |
| **In Today** | A repair or care that the person has is there with its next step: Start, Go on, and Done beside Start. Planned for today or an earlier day, due, or Now: it is under Today or From earlier and counts on the badge. With no day, or while it waits for something: it is under *Also yours* and does not count. Planned for a later day: it is not there. A planned day that passed is no due date, so only one that is due is late. What nobody has has *I'll do it*. Done asks how a repair went, and what a meter reads, so it opens the page with that dialog; of other care the press is enough. The address has the revision that the day was read with, as that of *Give it to someone* under Needs someone has: where the repair is another by then, the page opens without the dialog and says who has it now. There is no Undo: what was done and taken is changed on the page. *Not today* puts one off for that person alone, but a report that nobody took |
| **States** | Until taken the page reads a `Request`; afterwards the work order, at the same address. A person with only `MAINTENANCE_ASSIGNED_VIEW` sees the repairs given to them |
| **Devices** | Phone |
| **Needs** | `HA-MEMBER`, `HA-HISTORY`, `HC-CONTEXT` |

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `RepairList` | list | Reports and repairs | what, place or thing, state, who, since, waiting for | — | `ironstone.home.RepairServices.find#Repairs` over Mantle's `HouseholdRepairs.js`, which reads reports and work orders in one list | odoo maintenance requests |
| `GiveRepair` | dialog | Who does it, and when | me, a person, a contractor; date | contact lookup | `ironstone.home.RepairServices.take#Repair` over `triage#MaintenanceRequest`, `schedule#MaintenanceWorkOrder` | BOSS AssignSchedule |
| `FinishRepair` | dialog | Say how it went | fixed or not, usable or not, when, reading, note, photo | reading only when the thing has a meter | `finish#Repair` over `transition#MaintenanceWorkOrder` | BOSS CompleteWork |
| `ServiceDone` | dialog | Record care after the fact | what, when, by whom, reading, note, files | — | `record#ServiceDone` over `create#` and `transition#MaintenanceWorkOrder` | lubelog service record |
| `ToBuy` | list, read | The shopping lines linked to it | text, list, bought | **Something to buy** opens Kitchen's dialog | Kitchen's service | new |

#### CarePlansFind and CarePlanDetail

| Line | Contents |
| --- | --- |
| **Layout** | List by next due; detail with the rule in one sentence: "Every 12 months or 15,000 km, whichever is first" |
| **Actions** | Do it now, Skip this one with a reason, Pause, Change, End |
| **States** | "We need a newer reading", with Add reading beside it, instead of a wrong date |
| **Needs** | `HA-EITHER`, `HA-METER`, `HA-MEMBER` |

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `CarePlans` | list | Plans and next dates | what, thing, next date or reading, last done | — | `find#MaintenanceSchedules`, `find#MaintenanceDue` | BOSS Preventive Plans |
| `EditCarePlan` | single | The rule | what, thing or place, every N months, every N distance, first due, warn before, instructions | the next three dates as text | `store#MaintenanceSchedule`, `get#MaintenanceDue` | BOSS PlanDetail; lubelog reminders |

## 9. Settings

#### HomeAutoSettings

| Form | Kind | Purpose | Highlighted fields | Services |
| --- | --- | --- | --- | --- |
| `Units` | single | How consumption is written | per distance or per volume. Kilometers or miles come from the household's units in Household | household preference (`ironstone.home`) |
| `Warnings` | single | When dates show up | days before papers and warranties end (30 and 60), days before care (Mantle's `pmLeadDays`) | household preference, `store#MaintenancePolicy` |
| `WhoLooks` | single | Default for a chore that asks for a look | anyone who may, or one person | household preference |

The three are one page over one row of a household, `ironstone.home.HomeAutoSettings`, which is there once somebody set something. A preference would be one for each person who looks. What is empty
counts as the household's units, 30 and 60 days, and anyone who may look. Who looks by default is filled into the form of a chore that newly asks for a look, and a chore that is there keeps who it has. Days before
care come with the care plans. To read it also asks for `MAINTENANCE_SETTINGS_EDIT`: to others it shows only in what it does.

It shows none of Maintenance's other settings: approval, closing, teams, costs, qualifications or booking.

## 10. Records and rules

### 10.1 Mantle records used

| Record | Package | Used for | Change |
| --- | --- | --- | --- |
| `WorkEffort`, `WorkEffortParty`, `WorkEffortReminder` | `mantle.work.effort` | Each occurrence of a chore, who has it, their reminder | A purpose and a status flow (`HA-CHORE`) |
| `WorkEffortProcessPolicy` | `mantle.work.effort` | A chore that asks for a look | A policy value (`HA-CHORE-LOOK`) |
| `Request`, `RequestRecord`, `RequestWorkEffort` | `mantle.request` | A reported problem | none |
| `MaintenanceWorkOrder`, `MaintenancePolicy` | `mantle.work.maintenance` | Repairs, service done, the household's closing rule | none |
| `MaintenanceSchedule`, `MaintenanceScheduleTerm`, `MaintenanceOccurrence` | `mantle.work.maintenance` | Care plans | `HA-EITHER`, `HA-METER` |
| `Facility`, `FacilityLocation`, `FacilityContactMech`, `FacilityParty` | `mantle.facility` | Homes, rooms, shelves, address, contacts | Types (`HA-PLACES`); on `Facility` where the water and power are turned off (`shutOffNotes`) and the key of a form that is sent twice; on `FacilityParty` what a contact is for (`comments`), in the role `PlaceContact` |
| `Asset`, `AssetIdentification`, `AssetPartyAssignment`, `Container` | `mantle.product.asset` | Belongings, vehicles, boxes | `Asset.besideDate`, so that a change of a code, the meter or a person of a thing raises its revision; fields and classes (`HA-BELONGING`, `HA-PLACES`), how a thing left and when a box was ended (`HA-RETIRE`, §10.2) |
| `AssetMeter`, `AssetRegistration` | `mantle.product.maintenance` | Readings; registration, inspection, insurance | `HA-METER`, `HA-PAPERS` |
| Asset content `AcntPhoto`, `AcntManual`, `AcntCertificate`, `AcntAssetDocument` | `mantle.record.RecordContent` | Photos, manuals, receipts, warranty cards, through RecordFiles | none |

### 10.2 New records

All are in Mantle and usable without HOME; those of chores are built, and the others are proposed. "Own rule" is the organization filter rule on the root record, in
both `MANTLE_USER_ORG` and `MANTLE_ACTIVE_ORG` of
[OrganizationFilters.xml](../../mr-mantle/data/15-seed-initial/OrganizationFilters.xml), with a row in
`MANTLE_PRIVATE_CONTACT`, which keeps households out of an administrator's view. `Asset`, `Facility`, `Container`,
`Request`, `MaintenanceSchedule` and `MaintenancePolicy` have one each, and so have what names a thing or a place:
`AssetMaintenance`, `Measurement`, `ResourceUnavailability` and `ResourceBookingPolicy`. A `Container` names no organization, so its row goes
by its place, and a box at home always has one. A record that names no organization is found by everybody the other
rules let, so every place of a home names the household as its owner, a room too.

**`mantle.work.chore.Chore`** — own rule `({organizationPartyId: filterOrgIds || []})`; the schedule and people fields
are audit logged on update.

| Field | Meaning |
| --- | --- |
| `choreId` | Key |
| `organizationPartyId` | The household. Never changed |
| `choreName`, `instructions` | What to do |
| `statusId` | Active, paused or ended (status type `Chore`, proposed) |
| `facilityId`, `assetId` | The place or thing it is for, both optional |
| `scheduleEnumId` | On certain days, after it was last done, whenever |
| `rrule`, `intervalQuantity`, `intervalUomId` | One of the two forms; the unit is `TF_day`, `TF_wk`, `TF_mon` or `TF_yr`, as in care plans |
| `firstDueDate`, `dueTime` | A local date and an optional local time, never an instant. A time of day is text, `HH:mm`, as in Mantle's schedules, here and in `movedTime` and `reminderTime` |
| `timeZone` | Empty for the household's |
| `assignmentEnumId` | One person, turns, anyone |
| `passedEnumId` | It stays, or it moves on |
| `helpNote` | "An adult helps with the oven" |
| `lookRequired`, `lookReason`, `lookPartyId` | Y needs a reason. Empty party: anyone with `CHORE_ACCEPT` |
| `createdByPartyId`, `revision`, `operationKey` | Who made it; the stale-edit check; the retry of a create |

**`mantle.work.chore.ChoreParticipant`** — key `choreId`, `partyId`, `fromDate`; `thruDate`, `sequenceNum`,
`awayThruDate`, `reminderMinutes`, `reminderTime`, `reminderMethodEnumId`. Filtered through `Chore`. Only the person
changes the last three.

**`mantle.work.chore.ChoreOccurrence`** — key `workEffortId`, one to one with its task. Filtered through `Chore`.

| Field | Meaning |
| --- | --- |
| `choreId`, `occurrenceKey` | Unique together. The key is the scheduled local date, or a number for a chore with no date |
| `scheduledDate` | The local date where the schedule put it |
| `movedDate`, `movedTime` | The local date and time it was moved to, on a page or a phone. The task's `estimatedCompletionDate` is worked out from these or the scheduled date, again when the time zone changes |
| `timeZone` | The zone that date was worked out in, by which the job finds those whose chore has another now |
| `turnPartyId` | Whose turn it is, whoever ends up doing it |
| `outcomeEnumId` | Done, skipped, the day passed, withdrawn (by Undo) |
| `doneByPartyId`, `doneDate`, `outcomeNote` | Who did it or skipped it, and when; with a look, when they said it was ready, kept from then on. The log of `doneByPartyId` keeps who was said to have done it before |
| `closedByPartyId` | Who closed it: they pressed Done or Skip, for themself or for somebody else, or said that it looks good. Undo is theirs (§4.3) |
| `coveredCount` | Scheduled dates that passed while it was open |
| `lookedByPartyId`, `lookedDate` | Who said it looks good, when a look was asked for |
| `revision` | Raised by every change |

**Questions** (swap, help, a look) are not a chore record. They use the `mantle.work.effort.WorkHelpRequest` that
[School](design-school.md) proposes for any task (`HS-HELP`), with its kinds help, review and swap; an empty "who is
asked" means anyone in the household. A question to anyone is shown under *Asked of me* and sends no notice. A question
still open when the occurrence closes is withdrawn with it.

**Fields on `Asset` and `Container`** (built). `Asset.endReasonEnumId` (type `AssetEndReason`: sold, given away, thrown
out, lost, stolen) and `endedToName` say how a thing left, on the day `actualEndOfLife`. The reasons are apart from
Mantle's `AssetDisposalType`, by which Accounting posts a disposal. `Container.thruDate` is when a box was ended: a box
had no state, and deleting one would take the name from the history of what was in it. `operationKey` on both is the key
of a create, so that one sent again makes no second. All are empty for a business. `actualEndOfLife` is audit logged
now, for a business too.

**`mantle.product.asset.AssetValuation`** — key `assetId`, `valuationSeqId`; `valuationDate`, `valuationTypeEnumId`
(replacement, resale, appraised), `amount`, `currencyUomId`, `comments`. Filtered through `Asset`, and read only with
`HOUSEHOLD_VALUE_VIEW`. A separate record keeps the amounts off the `Asset` row that everyone reads, and keeps the
history. No ledger service reads it.

**`mantle.product.asset.AssetLoan`** — key `assetLoanId`; `organizationPartyId`, `assetId` (empty for a borrowed thing),
`itemName`, `isBorrowed`, `otherPartyId` or `otherName`, `loanDate`, `dueBackDate`, `returnedDate`, `comments`. Own rule
on `organizationPartyId`, since a borrowed thing has no asset.

**`mantle.product.maintenance.AssetMeterSetting`** (built) — key `assetId`, `productMeterTypeId`; `meterUomId`, `isCumulative`.
Filtered through `Asset`. `AssetMeter` rows of that type then get the unit and the check that a reading may not go down. Where the thing
has a catalog product with meters, those hold.

**`mantle.product.maintenance.AssetRegistration`** (built) gets `registrationTypeEnumId` (type `AssetRegistrationType`), `providerPartyId`,
`description` (what another paper is called), `renewsAssetRegSeqId`, `isEnded` and `operationKey`. All are empty for a business, and a row with no kind is a
registration. A paper's days are in `fromDay` and `thruDay`, which are dates: 30 June stays 30 June when the household changes its time zone. `fromDate` and
`thruDate` are moments, for a business; a household's paper leaves them empty, and one that has them alone is read by the day they are in where the household lives. Its key has two fields, so it can hold no file of its own:
**`AssetRegistrationContent`** — key `assetId`, `assetRegSeqId`, `recordContentId` — says which files of the thing are of which paper. So who
sees the thing reads them, which is who sees its papers.

**`mantle.product.maintenance.AssetEnergyEntry`** (built) — key `assetEnergyEntryId`; `assetId`, `entryDate`,
`energyTypeEnumId` (type `AssetEnergyType`: gasoline, diesel, autogas, electricity), `quantity`, `quantityUomId`, `isFull`, `missedPrevious`, `chargeBefore`, `chargeAfter`,
`assetMeterId` (its reading), `operationKey`. Filtered through `Asset`, with a `RecordLinkType` row by it. No amount of money.

What is filtered through `Asset` has no filter row of its own: the mark on the relationship holds it in every set that holds `Asset`,
`MANTLE_PRIVATE_CONTACT` too.

### 10.3 Services

| Service (proposed unless linked above) | Does | Checks |
| --- | --- | --- |
| `mantle.work.ChoreServices.store#Chore`, `store#ChoreParticipants`, `store#ChoreReminder`, `pause#`, `resume#`, `end#Chore` | Definition, people, own reminder; makes or adjusts the first open occurrence | `CHORE_EDIT`, or `CHORE_DO` for a chore of one's own or anyone's (§1.1) |
| `add#ChoreGuest`, `remove#ChoreGuest` | A guest on a chore, for an invitation and for the guest's page: after those who are on it, in turn with them; on one for anyone they are named and find it | `CHORE_EDIT`, or the right to invite guests for a chore that one may change; to put one on also `CHORE_DO` (§1.1) |
| `search#Chores`, `find#UnassignedChores` | Chores by name for the search and the palette; those that need someone (§11) | As `find#Chores`; `HOUSEHOLD_MEMBER_MANAGE` |
| `find#Chores`, `find#MyChores`, `find#ChoreOccurrences` | Lists and history | `CHORE_VIEW`; otherwise only chores that name the person |
| `start#`, `complete#`, `skip#`, `move#`, `take#`, `release#`, `give#`, `reopen#ChoreOccurrence` | The actions of §4.3, each with `operationKey`. Move, take, give, skip and reopen also with `expectedRevision`: when it is given and the occurrence has changed since, nothing changes and the person is told, with no error (`isStale`). The pages send it for move, give, skip and Undo, which would set aside what somebody else did, as a start or a Ready that Undo does not bring back; start and complete ask only whether the occurrence is open and theirs to close, since a page may have kept them. Start, complete and skip take `pressedDate`, and a Skip that waited while the day passed counts as in §4.3. Each answers the occurrence and the next one as `find#ChoreOccurrences` has them, with until when Undo is possible | The table of §4.3 |
| `find#ChorePeople`, `find#ChoreDates` | Whom the user may put on a chore, ask, name to look, give one to, or say to have done it, by the rules that the acts refuse by; the next days of a schedule, by the rule of §4.2, for the form | As the act or the change it is for; a guest is told only of those on the chore |
| `correct#ChoreOccurrence`, `delete#Chore`, `create#ChoreContent` | Who did one that is done; a chore of which nothing was ever done, with its files; a file of a chore | `CHORE_EDIT`; who may change the chore |
| `ask#ChoreQuestion` | Asks for a swap, help or a look by `HelpServices.request#WorkHelp`. The chore's answers to that service: every member may see it, who may answer each kind, that each question ends with the occurrence, and that a look goes on to anyone when the one asked leaves. For a look it takes `doneByPartyId`, `pressedDate` and `isForAnyone` too (§4.6) | The assignee; for a look whoever may say Done |
| `answer#ChoreQuestion` | What a yes does: reassigns for a swap, adds the helper, closes after a look. It calls `mantle.work.HelpServices.answer#WorkHelp` | The one asked, or anyone when nobody is named; for a look `CHORE_ACCEPT` and no part in the work (§4.6) |
| `advance#ChoreOccurrence` (from the service ECA), `run#ChoreAdvance` (the job) | The rule of §4.2 | Internal |
| [`mantle.product.BelongingServices`](../../mr-mantle/service/mantle/product/BelongingServices.xml) (built): `store#`, `get#`, `retire#`, `restore#Belonging`, `find#`, `move#`, `search#Belongings`, `store#Box`, `find#Boxes` | §6, on `Asset` and `Container` themselves, which take text as it is written. They refuse stock types, `hasQuantity` Y and the depreciation fields, and make no ledger call. A change of what a thing or box is takes `expectedRevision` and is refused when somebody changed it since. Move, retire and restore change nothing then and say so, with no error (`isStale`); a move is of all that was chosen or of none. Retire answers what is open about the thing (`openList`), each kind for who sees it, and ends none of it | `MAINTENANCE_RESOURCE_VIEW` to read and also `MAINTENANCE_RESOURCE_EDIT` to change, in the household in use, which must be the record's. `HOUSEHOLD_VALUE_VIEW` to read, write or sort by the price: without it a price that is sent is refused, and nothing else of that save is written |
| `store#AssetMeterSetting`, `record#`, `delete#AssetReading`, `find#AssetReadings`; `store#`, `delete#AssetEnergyEntry`, `find#AssetEnergyEntries`; `store#`, `end#`, `delete#AssetPaper`, `find#AssetPapers`, in `BelongingServices` too (built) | Meters, readings, fuel and papers, by days of the household and in its words. A reading is written by Mantle's `record#MaintenanceMeter` rule, and one of fuel is written, changed and taken away with its entry. A change takes `expectedRevision`, and what makes an entry or a paper `operationKey`. `find#AssetPapers` answers the papers of a thing, or what ends soon in the household, each with who is to hear of it | As above |
| `store#AssetValuation`, `store#AssetLoan`, `return#AssetLoan` | The other new asset records | As above |
| `get#AssetHistory`, `get#FacilityHistory`, in `BelongingServices` too (built) | One dated list, the latest first, of parts that [BelongingHistory.js](../../mr-mantle/service/mantle/product/BelongingHistory.js) names, each with a find and a right of its own. Of a thing: added, moved, no longer ours and back with the day that was given, the price at first and as it was corrected, readings, papers on the day they were written down, fuel with its reading, chores done. Of a place and those inside it: chores done there, the things and boxes that came and went, and what was sold or thrown out there. Repairs are a part too; loans and values are added as parts. An entry has a day and no time, and does not say who moved a thing | `MAINTENANCE_RESOURCE_VIEW`; chores with `CHORE_VIEW`, prices with `HOUSEHOLD_VALUE_VIEW`. Who may not see a part is not told that there is one |
| [`mantle.facility.PlaceServices`](../../mr-mantle/service/mantle/facility/PlaceServices.xml) (built): `find#Places`, `get#Place`, `store#Place`, `add#Places`, `store#PlaceAddress`, `close#Place`, `reopen#Place` | §5.1: homes and the places in them. A change takes `expectedRevision` and is refused when somebody changed the place since; one that was sent twice with its `operationKey` makes one place, and rooms that are there already are named and not made again. Close and reopen change nothing then and say so | `MAINTENANCE_RESOURCE_VIEW` to read and also `FACILITY_EDIT` to change, in the household in use, which must be the place's |
| `ironstone.home.HomeAutoServices`: `setUp#Household`, `store#PlaceContact`, `find#PlaceContacts`, `find#SharedContacts`, `search#Found`, `get#BelongingOffer` (built) | What the palette and Search find, and whether the + menu has a belonging; the first home and the household's `MaintenancePolicy`, once; who to call about a place, out of the household's shared contacts | The set-up is called by the app's being turned on and by nobody; the contacts as `PlaceServices` |
| `ironstone.home.ChoreServices` (`search#Found` today), `RepairServices`, `HomeAutoServices` | Household wording, combined calls (take a repair, service done), Today sources, search | Over the services above; no authority of their own |

The new services check with `hasIn(permission, the record's organization)` (`HC-SCOPE`), so their answer does not depend
on the page. Every form carries its household (`HC-CARRY`), and the service refuses a record of another one. A guest's
organization filter is empty, so `find#MyChores` finds a guest's chores by their name on them.

**Which Maintenance services are used.** Everything not in this table is left out.

| Used | Service | Not used, and why |
| --- | --- | --- |
| Repairs | `report#MaintenanceProblem`, `find#MaintenanceReportTargets`, `resolve#MaintenanceReportScan`, `find#`, `triage#MaintenanceRequest`; `find#`, `get#`, `create#`, `store#`, `schedule#`, `take#`, `transition#MaintenanceWorkOrder` | `act#MaintenanceWorkOrders` (bulk dispatch), `find#MaintenanceCandidates` (qualifications and capacity), timers and time, purchase links and `accept#MaintenanceService`, intervention reports, mail intake |
| Care | `find#`, `get#`, `store#MaintenanceSchedule`, `get#`, `find#MaintenanceDue`, `reconcile#MaintenanceSchedule`, the generation job | Compliance report |
| Things and places | `find#MaintenanceEquipment`, `find#MaintenanceFacilities`, `record#MaintenanceMeter` | `store#MaintenanceRegistration` (it takes moments and no files; `store#AssetPaper` instead), `change#MaintenanceCustody` (employees only), `move#MaintenanceEquipment` (needs Warehouse's `STOCK_MOVE`), `store#MaintenanceEquipment` (a smaller set of fields than §6.1), downtime, booking, product maintenance rules |

**Which Maintenance screens are mounted.** None in the first two releases. BOSS's
[EquipmentDetail](../../mr-boss/screen/Shared/EquipmentDetail.xml) and
[FacilityDetail](../../mr-boss/screen/Shared/FacilityDetail.xml) choose their tabs by the name of a BOSS app, show
nothing for an unknown one, and carry the capitalize, adjust and dispose actions. `ironstone.maintenance` refuses any
other root (`MAINTENANCE_CONTEXT`). Teaching them household words would touch every tab, so HOME has its own small pages
over the same Mantle services. Only the panels Chatter, RecordFiles and the map are shared.

### 10.4 States and existing rules on the path

**Chore occurrence flow** (a proposed status flow, named by each occurrence's `statusFlowId`, since a task of no project
takes Mantle's default otherwise): `WeInPlanning` to `WeInProgress`, `WeComplete` or `WeCancelled`; `WeInProgress` to
`WeInPlanning`, `WeComplete` or `WeCancelled`; `WeComplete` and `WeCancelled` back to `WeInPlanning`; and `WeCancelled`
to `WeComplete`, for a Done that arrives after its day passed, which `complete#ChoreOccurrence` alone may use. The
default flow has approval, hold and closed, and leads from completed only to closed or in progress. The flow is written
without `StatusFlow.managedBy`: the moves of a flow that has it are open to all other work.

| Rule on `WorkEffort` | Effect on a chore |
| --- | --- |
| `WorkEffortRecurringTaskNext` | Does nothing: the occurrence has no recurrence row |
| `WorkEffortStartCompleteDates` | Kept: fills the start and completion dates |
| `WorkEffortPartyAssignedNotify`, by `notify#TaskAssigned` | Sends nothing for a task of no project, so naming someone on a chore is silent. The chore is in their Today |
| `WorkItemHistory` and `WorkItemPersonAdded`, then `WorkItemChangedNotify` | Tells nobody of a change of status in household work, nor of the other changes unless the person chose them (`HP-NOTICE`, built) |
| `WorkItemFlow` | Kept: holds every writer to the chore flow |
| `WorkEffortUpdateProject`, `WorkItemClosing`, `WorkItemDuplicates` and the other work item rules | No effect without a project, sub-items or duplicates |
| `ChoreOccurrenceNext`, on `update#` and `store#mantle.work.effort.WorkEffort` | The rule of §4.2. What cannot be worked out is logged and left to the job; a write that fails fails the Done (§4.4). `ChoreOccurrenceHeld` locks the chore before its task, as every writer of a chore does |

**What the pages go by.** Each press has an `operationKey` of its own. An old key that is sent again after an Undo answers
as it did then, `isChanged` true, while the occurrence is to do, so a page shows `occurrence.state`. The day for an Undo
counts from when Done or Skip was pressed, not from when it arrived, so one that waited long for a network may have none.
*Ready to look at* can wait for a network as Done does, with its `pressedDate`. One that was pressed before somebody said
that there is one more thing changes nothing, and one that comes after its day passed finds it over, as nobody has looked
at it. A page sends `doneByPartyId` with every Ready, since One more thing empties it, and finds the look by the
`lookRequestId` of `find#ChoreOccurrences`.

The occurrence's `ownerPartyId` and `organizationPartyId` are the household, its visibility is `WevWorkGroup`, and it
has no `rootWorkEffortId`. Members can see it. By the rule of household tasks every member and child could also change,
reassign and delete it through the generic task services, so that rule gets a line for a chore: its status and date go by
the table of §4.3, and its people, its deletion and its schedule are changed by the Chores services alone. The purposes
of `EngTaskOwnService` are left out of Mantle's Today and of Commons' lists in both suites.

## 11. Children, privacy and access

**What a child does alone.** Sees their chores and everyone's, does them, skips, moves, says "I can't this time", asks
for a swap or help and answers when asked, adds a chore for themselves or for anyone, sets their own reminders, and,
with Home & Auto, reports a problem with a photo and looks up where things are. They see places, belongings, where the water and the power are turned off and who to call, and change none of them, nor add a
file to one, unless an organizer adds the capability, which there is for belongings and not for places (§1.1). Nothing here waits for an adult except a
look that was set, with its reason, before they started.

**What nobody gets.** No notice, report, count or chart of a child's chores, late or done. Everyone sees the same page,
and an organizer has no other. History belongs to the chore: the list of times it was done can be filtered by date, not
by person. Pressing Done records a time, which only ChoreDetail's history shows, and only as a day.

**What an organizer cannot see:** a person's reminders, and their private repeating tasks in Commons. There are no
private chores: a job someone wants to keep to themselves is a repeating personal task there.

**What a guest gets.** Chores alone, with only the chores that name them, and the place or thing's name without a link.
An invitation offers the chore, not one occurrence of it, and a repair is not offered at all. A chore that one person did
alone is done in turns then. *My chores* also lists, for a guest alone, the chores that name them while it is somebody else's
turn. No household names except those on the same chore.

**What is protected beyond the app:** prices and values (`HOUSEHOLD_VALUE_VIEW`), in the service that answers them, and
so in search, exports and Assist too; plate, VIN and policy numbers, with `MAINTENANCE_RESOURCE_VIEW`; Money entries, by
Money's check on every read. A person with Chores alone who opens a belonging's address directly is refused by the root
and by the service. The ChoreDetail service never returns more than the thing's name; a chore's *Files* are the chore's
own, not the manual or receipt on the thing. The map adapters `facility` and `asset` and `get#RecordLinkInfo` go by the
organization, and for a household they ask for `MAINTENANCE_RESOURCE_VIEW` too. A point is chosen with `FACILITY_EDIT` for a
place and `MAINTENANCE_RESOURCE_EDIT` for a thing.

**Someone who leaves the household** keeps their name in the history. They drive none of its vehicles any more, so who hears of the papers
is somebody there. Their turns and reminders end, and the round goes on
with the next one. What they had by a swap goes back to whose turn it is, and nobody is told. Chores that they did alone, chores that
they had taken or been given, and repairs have nobody until someone
takes them, which organizers see as "Needs someone", a repair with *Give it to someone* and for who may also see and give repairs. A repair that a contact still comes for is not there, since somebody has it ([core §4.6](design-core-apps.md#46-leaving-a-household)); a chore that they gave
back before they left is not among them. A look that they
would give goes on to anyone who may. Coming back brings none of it back. Somebody whose account is disabled has not left: they keep
their chores and turns, and who arranges the chores gives those to others. Who becomes a guest has repairs no more either, and what somebody reported stays for who could read it. Who left follows no record of the household any more, of any kind, and who is a guest now those alone that they
may open (`HouseholdLeaving.js` `endFollows`); a notice to followers of a household's record also leaves out who may not open it at that moment. When a person without an account gets one, their
turns, what is theirs and what they drive, what they look at and what they did go with them, in that household; who was said to have done a chore does not look at it
under the new account either.

**Assist.** A child's Assist can add, list and finish the child's own chores through these services, if the household's
child Assist, which is not built yet, allows household tools. It cannot edit another
person's chore, since the services refuse it.

**A repair is a task in Mantle** (`WetTask`, purpose `WepMaintenance`, owned by the household). Commons' household list,
My tasks, Today's tasks, the calendar, a phone's tasks (CalDAV), the tasks of a guest and of an invitation, and the search for
tasks leave it out, as they do a chore. So only Maintenance makes a task of this purpose in a household, or gives a repair another
one: every other service is refused (`RepairTasks.js`).

**A person who also uses BOSS** finds no household chore, belonging or repair in BOSS's Maintenance, Projects or search,
since a business request leaves households out (`HC-HOUSEHOLD`), and their business permissions do not count in the
household (`HC-SCOPE`).

## 12. What the references show

Read in `~/work/moquiwork/3p_other/`, for ideas only. Paths are under that directory.

| Reference | What it does well | What we take | What we leave | Paths read |
| --- | --- | --- | --- | --- |
| donetick (AGPL-3.0) | Schedules worked out in the chore's own time zone, after UTC arithmetic moved them at daylight saving. The next date walks the real sequence, so intervals keep their anchor. People who are away are passed over, and a chore waits when everyone is. History tells done, skipped, missed and rescheduled apart. Undo restores the turn | All of those. Turns by an explicit order | Points, rewards, nudges to assignees, random and least-done assignment, an adaptive interval guessed from history, approval that notifies every approver | `donetick/internal/chore/scheduler.go`, `rotation.go`, `away.go`, `handler.go`, `model/model.go`; `donetick/internal/away/` |
| grocy (MIT) | One open due date per chore. "Roll over" keeps an unfinished chore on today instead of piling up. Undo of a tracked chore. An equipment page with its manual | One open occurrence, the choice of what happens when a date passes, Undo, a manual on the thing's page | The next turn worked out from who did it last, so helping someone changes the order. A battery list as a record of its own: a battery is a chore linked to the thing | `grocy/services/ChoresService.php`, `views/chores*.blade.php`, `views/equipment.blade.php`, `migrations/` (`chores_current`) |
| homebox (AGPL-3.0) | Items, boxes and locations in one tree, with an item's place found by walking up. Labels, a scanner page, templates that fill defaults, sold and warranty fields, scheduled and done maintenance on an item | Adding fast with a place that stays chosen; labels and scan; sold and warranty; a care tab on each thing | One table for rooms and things: Mantle has `Facility`, `Container` and `Asset`, with rules already on them. Sending a barcode to an outside service | `homebox/backend/internal/data/ent/schema/entity.go`, `entity_type.go`, `maintenance_entry.go`, `entity_template.go`; `internal/data/repo/repo_entity_location.go`; `frontend/pages/` |
| lubelog (MIT) | Reminders by date, distance or both, saying which one is due. Fuel entries with partial and missed fills. A planning board, supplies, a kiosk view | Date or distance with the reason shown; the fill rules; service recorded after the fact | A price on every entry, since Money has it. Separate record kinds for service, repair and upgrade. An odometer multiplier; the meter's unit and a correction cover it | `lubelog/Models/Reminder/ReminderRecord.cs`, `Models/GasRecord/GasRecord.cs`, `Models/PlanRecord/`, `Helper/ReminderHelper.cs`, `Helper/GasHelper.cs`, `Views/Vehicle/` |
| Homechart (documents only; no license stated) | A task can repeat from its due date or from completion, and can point at an item, such as a mower. Collections with a QR code for a storage bin | Both schedules in plain words; a chore linked to a thing; the box label | Reward cards and punches | `homechart/docs/guides/plan.md`, `inventory.md`, `reward.md` |
| odoo Fleet and Maintenance (LGPL-3.0) | Vehicle contracts with start, expiry, insurer and days left. Odometer log by driver. A maintenance request that is one record for repair and prevention | Papers with an end date and a warning; one repair card for both kinds | Contract states moved by a daily job, recurring cost generation, failure rates, teams, drivers' history | `odoo/odoo/addons/fleet/models/fleet_vehicle.py`, `fleet_vehicle_log_contract.py`, `fleet_vehicle_odometer.py`; `odoo/odoo/addons/maintenance/models/maintenance.py` |

BOSS's own [Maintenance research](../../mr-boss/plan/research-maintenance.md) covers the business references. Its
[index](../../mr-boss/plan/3p-app-reference.md) names no household app.

## 13. Documents, imports and exports

| Output | Kind | From | Notes |
| --- | --- | --- | --- |
| Insurance list | PDF and CSV | InsuranceList | Photos and values; only with `HOUSEHOLD_VALUE_VIEW` |
| Labels | PDF | BelongingLabels | QR with the HOME link; the name in print below it |
| Thing or vehicle history | PDF and CSV | BelongingDetail, VehicleDetail | For a buyer or an insurer. Prices left out unless chosen |
| Chore week | PDF | Everyone | For the fridge door: names, chores and days, nothing about last week |
| Chore list, belongings, fuel and readings | CSV | Each list | What the viewer may see |
| Belongings import | CSV | BelongingImport | Mapping of columns, a preview, then create; place and box by name; a second run with the same file updates by its import reference |
| Vehicle import | CSV | VehicleDetail, `later` | Readings and fuel entries exported from another log |
| Chores by calendar | CalDAV | Tasks collection, and the layers of §1.3 | §4.4 |

Files, manuals and receipts are RecordFiles of the thing. Their versions, sharing and download are Commons'.

## 14. Delivery and acceptance

Home & Auto ships with stage H2a of [initial-design §7](initial-design.md#7-delivery-proposal), beside Projects. The
slices are in order, and each is usable alone.

| Slice | Contents | Depends on |
| --- | --- | --- |
| **A. Chores** | Chore records and rule; My chores, Everyone as a list, All chores, ChoreDetail, Ideas; one person, turns each time, anyone; swap, help, skip, move, Undo; Today and CalDAV; Done that waits in an open page; own reminders | `HA-CHORE`, `HA-CHORE-DAV`, `HA-IDEAS`, `HA-TODAY`, `HS-HELP`, `HP-UNDO`, `HP-NOTICE`, `HK-PAGEQUEUE`; `HC-SCOPE`, `HC-HOUSEHOLD`, `HC-ADMINVIEW`, `HC-CARRY`, `HC-CONTEXT`, `HC-TODAY` |
| **B. Places and belongings** | Places, adding, find, boxes, files, warranty, no longer ours, map | `HA-PLACES`, `HA-BELONGING`, `HA-MOVE`, `HA-RETIRE`, `HA-HISTORY`, `HA-MAPS`, and the permission of `HA-VALUE`, since a price can be typed from the start |
| **C. Repairs** | Report, take, wait, done, contractors, spending link, project link, service done | B; `HA-MEMBER`. The later app builds each link: Projects "Make this a project", Kitchen the shopping lines, Money the spending buttons |
| **D. Vehicles** | Vehicle page, readings, papers, fuel | B; `HA-METER`, `HA-PAPERS`, `HA-ENERGY` |
| **E. Chores that ask for a look** | §4.6 | A; `HA-CHORE-LOOK` |
| **F. Next** | Care plans by date or distance; loans; values and the insurance list; labels; import; the week grid; turns by week; the calendar layers | C and D; `HA-EITHER`, `HA-VALUE`, `HA-LOAN`, `HA-LABELS`, `HA-IMPORT`, `HK-CALENDAR` |
| **G. Later** | Moving house, cost per distance, required steps, chores in an app started without a network | F; Money; `HK-APPOFFLINE` |

Slice A does not wait for B: a chore's place and thing are optional. Slice E is in the first release, since the initial
design's stage asks that an explicitly chosen review works.

**Acceptance walks**, in `test/acceptance/`, run when asked. They use the fictitious household and consulting fixtures.

- **`ChoresOwnWalk`**: a child adds a chore, does it in Today, skips one, moves one, swaps one with another child and
  asks an adult for help. No adult approves anything. No notice reaches an organizer except the help that was asked of
  them.
- **`ChoreOneRuleWalk`**: the same daily chore is done in Chores, in Today, by a CalDAV update and by a Done that waited
  in a page without a network and is sent twice. Each time there is one next occurrence, on the same date. A daily chore
  left for five days makes one item. One done in the evening west of UTC, and one across a daylight saving change, keep
  their local day and time.
- **`ChoreLookWalk`**: a chore that asks for a look shows its reason before Start; Today's Mark done, Completed by
  CalDAV and a direct service call are refused; the doer cannot accept their own work; the look closes it.
- **`ChoresOnlyWalk`**: a person with Chores alone adds, does, moves, swaps and edits chores without a page of Home &
  Auto. They, and a guest on one chore, reach no vehicle, warranty, value, repair or belonging by link, choice list,
  search, file, map, address or service call.
- **`RepairKeepsHistoryWalk`**: a child reports a leak with a photo; a member takes it, waits for a part, adds a
  contractor and finishes. The place shows the repair, the file and the date a year later. No ledger entry was made.
  Money's plan adds the spending to this walk.
- **`TwoOrganizationsWalk`**: a person in both organizations, with the business active in another tab, saves a belonging
  and finishes a repair in HOME. Both land on the household. A business-only user finds none of it.

Regression specs are small and in Mantle for Mantle's rules: the table of §4.2 as cases, the unique occurrence, Undo,
turns, the filter rules of §10.2, and that `store#Belonging` leaves no ledger transaction.

## 15. Framework and data needs

The `HC-` needs used above are specified in [design-core-apps.md](design-core-apps.md), `HS-HELP` in
[design-school.md](design-school.md), `HP-UNDO` and `HP-NOTICE` in [design-projects.md](design-projects.md), and the
`HK-` ones in [design-kitchen.md](design-kitchen.md). The `HC-` needs, `HP-UNDO` and `HP-NOTICE` are built. `HS-HELP` and
`HK-PAGEQUEUE` are built with Chores, `HK-CALENDAR` with Projects.

| ID | Need | Kind | Where | Used by | Specification |
| --- | --- | --- | --- | --- | --- |
| `HA-CHORE` | Chore records, services, status flow, job | data model, service type, seed data | Mantle, new package `mantle.work.chore` | All chores screens | §4.1–§4.3, §10.2–§10.4. A service ECA on `update#mantle.work.effort.WorkEffort` and a job every 15 minutes, which leaves closed households alone. Purpose `WepChore`, in the group `EngTaskOwnService`; the enumerations of §10.2; a `RecordLinkType` row for `Chore` whose visible and edit services are those of ChoreDetail, for its files |
| `HA-CHORE-LOOK` | A chore that asks for a look | seed data | Mantle | MyChores, ChoreDetail | Policy value `WppChoreLook`, whose rows guard execution; the Chore services write the task themselves, past the generic services, by their own pass (`own()` in `ChoreAccess.js`; `asManagedOwner` is for an owner that calls those). `get#TaskAccess` refuses a household's managed task with the policy's own words, and no address until a chore's time has a page, and a business's with Maintenance's address as before; Commons' `check#TaskUpdate` has the policy's words too |
| `HA-CHORE-DAV` | Finishing, deleting and reopening a chore on a phone | protocol server | Mantle, `CalendarDavServices.xml` | Tasks collection | For a work effort with a `ChoreOccurrence`: Completed and Cancelled call `complete#` and `skip#ChoreOccurrence` with the time of COMPLETED, which `put#DavObject` reads today and passes to nobody; `delete#DavObject` calls `release#ChoreOccurrence` instead of ending the assignment itself, but only ends it for a helper and for a finished one; and a reopen calls `reopen#ChoreOccurrence`, refused when it is too late for Undo (§4.4 says with what answer). Moving the to-do to another day is Move. The Tasks collection leaves out cancelled tasks, so a phone that takes back its Skipped makes a new personal task today; `put#DavObject` must first look for the occurrence by its name |
| `HA-IDEAS` | Chore and seasonal care ideas | list | HOME | ChoreIdeas | HOME's own list as data of its service (`service/ironstone/home/ChoreIdeaList.js`), not as rows: group, name, schedule, season, instructions, translated as the texts of a page are |
| `HA-TODAY` | Chores and repairs in Today | shell item | HOME, over `HC-TODAY` | MyChores, HomeAutoHome | Two sources and their action service, with the item fields of [core §5.2](design-core-apps.md#52-the-item). A chore offers Done, I'll do it and Needs help; Undo after Done; a chore that asks for a look offers Start and Ready to look at, never Done. Today sends *snooze* of any item to Mantle, so the source leaves out what was put off. An action can ask for a sentence and for a person, as Needs help does, of a list that the source gives. Done, Start and Ready to look at wait for a network in Today's page too (`HK-PAGEQUEUE`). Chores and repairs given to the person that are due are on Today's badge, by a count of each app's own. A repair's action has the revision that it was read with, or the address of its page where Done asks for more. Built |
| `HA-MEMBER` | A household's members in Maintenance | data model rule | Mantle, `MaintenanceAccess.js`, `MaintenanceIntake.js`, `MaintenanceDispatch.js`, `MaintenanceProcedures.js`, `MaintenancePlans.js`, `MaintenanceSettings.js` | RepairDetail, ReportProblem, CarePlanDetail | One shared test (`MaintenanceAccess.js` `peopleOf`) in place of a list of `PrtEmployee` and `PrtAgent` in each of these files, which `requireMember`, the triage notice and the others call, admits a current `PrtMember` when the organization has the role `OrgHousehold`. The notices of a report and of planned care find the holders by `Access.js` `heldIn`, which knows scoped permissions. The work generation job works each plan in the scope of its household |
| `HA-PLACES` | Kinds of places and boxes, and who reads them | seed data, data model rule | Mantle | Places, BoxDetail | Facility types home, yard, garage, shed, storage unit; container type box, whose name is `description`. Each kind of a household's is in an enumeration type of its own (`HomeFacilityType`, `HomeContainerType`, `HomeAssetClass`), so no drop-down of a business offers it; the service that writes the record takes both for a household (`Households.js` `kindTypes`). The `RecordLinkType` row for `Container`, which BOSS had for its comments, is Mantle's and has files, for a box's photo. The filter rows of §10.2, and the capability in the map adapters and `get#RecordLinkInfo` (§11) |
| `HA-BELONGING` | Household fields and kinds of an asset | data model, seed data | Mantle | Belongings, Vehicles | `Asset`: `manufacturerName`, `modelName`, `modelYear`, `itemCount`, `acquiredFromName`; the classes of §6.1 and motorcycle, bicycle, camper, in `HomeAssetClass`; an `AssetIdentification` type for a shop barcode; `BelongingServices` |
| `HA-MOVE` | Move things and boxes at home | service type | Mantle | BelongingsFind, BoxDetail | `move#Belongings` for assets and containers of the scope with `MAINTENANCE_RESOURCE_EDIT`, both places in the household. Refuses stock, and a box with stock in it. Built |
| `HA-RETIRE` | No longer ours, and back again | service type | Mantle | BelongingDetail, VehicleDetail | §6.4: status, end date, reason enumeration (`AssetEndReason`), to whom, in `retire#` and `restore#Belonging`. No disposal posting. Built |
| `HA-VALUE` | What it is worth | data model | Mantle | BelongingDetail, InsuranceList | `AssetValuation` and permission `HOUSEHOLD_VALUE_VIEW`; the asset services leave `acquireCost` out of answers without it |
| `HA-LOAN` | Lent and borrowed | data model | Mantle | Loans, BelongingDetail | `AssetLoan` |
| `HA-PAPERS` | Kinds of papers | data model | Mantle | VehicleDetail, HomeAutoHome | `AssetRegistration`: a kind (registration, inspection, insurance, other) and `providerPartyId`; `store#MaintenanceRegistration` takes them, and needs a number only for a registration. HOME goes by `store#AssetPaper` (§10.2, §10.3). Built |
| `HA-METER` | A meter without a catalog product | data model | Mantle | VehicleDetail, CarePlanDetail | `AssetMeterSetting`; `record#MaintenanceMeter` goes by the thing's own setting, built. Care plans are to accept it with `HA-EITHER` |
| `HA-EITHER` | Date or distance, whichever is first | data model | Mantle, `MaintenancePlans.js` | CarePlanDetail | A third trigger on `MaintenanceScheduleTerm` with both intervals. Completion restarts both. The due answer says which one came first |
| `HA-ENERGY` | Fuel and charging | data model | Mantle | VehicleDetail, VehicleCosts | `AssetEnergyEntry`, written with its `AssetMeter` row in one transaction. Built |
| `HA-HISTORY` | One history of a thing or place | service type | Mantle | Detail pages, HomeAutoHome | `get#AssetHistory` and `get#FacilityHistory`, paged by date, each part under its own check (§10.3). Built, with the parts of later phases open |
| `HA-MAPS` | Map layers and routes | tool | HOME, with `HC-MAPS` | PlaceDetail, BelongingDetail | `homePlaces` and `homeBelongings` as [initial-design §3.9](initial-design.md#39-maps-places-and-geographic-information) specifies them, and the `MapRoute` rows `facilityDetail` and `assetDetail`. Built, with the adapters' rows and services in Mantle as those of `homePhotos`, and with no `viewPermission`: the framework tells who lacks one that the layer is missing, so the layers are listed for all and answer nothing to who may not see the records |
| `HA-LABELS` | Labels with the HOME link | tool | HOME | BelongingLabels | `barcodeSvg` with the HOME address; a scan resolver for HOME's links that checks the household |
| `HA-IMPORT` | CSV import of belongings | tool | HOME, over `store#Belonging` | BelongingImport | Mapping, preview, row errors, import reference |

## 16. Decided

| Decision | Notes |
| --- | --- |
| Chores has its own launcher entry over the same records, with its own grant | **The user's**, December 27, 2026 |
| A chore is a small record of its own; each time is an ordinary task | This draft's. The comparison with the two existing engines is in §3 |
| One open occurrence per chore; passed dates are counted, not piled up | This draft's |
| The rule for the next date runs on the task's status change, for every way of closing it | This draft's, following `WorkEffortRecurringTaskNext` |
| Reporting a problem is part of Home & Auto, not of Chores | This draft's, since the user's grant for Chores leaves repairs out |
| Turns follow whose turn it was, not who did it | This draft's; grocy does the opposite |
| "Everyone does their own" makes one chore per person | This draft's; each person can then arrange their own |
| No look, proof, points, streaks or completion notices by default; no count per person anywhere | The initial design's guideline, made specific here |
| Repairs use `Request` and `MaintenanceWorkOrder`; care by date alone is a chore; care by meter is `MaintenanceSchedule` | This draft's |
| Adults of the household hold plan and supervise together, so no approval step exists | This draft's |
| No BOSS Maintenance page is mounted in the first two releases | This draft's; §10.3 has the reasons |
| `ownerPartyId` is always the household; "whose it is" is a note | This draft's, because the organization filter and the ledger read the owner |
| A box is a `Container`; `parentAssetId` is for parts of a thing | This draft's: the rules that move the contents exist |
| Values are a separate record with their own permission | This draft's |
| Belongings never reach the ledger; Money holds every amount that was paid | The hand-off all HOME files share, checked against the rules in §6.2 |
| Chores that are due count on Today's badge: those given to the person, not those for anyone | **The user's**, December 31, 2026, over leaving them out as no alarm |
| Swap, help and look use the one help record School proposes | This draft's, so that Today shows one kind of question |

## 17. Open

| Question | Recommended answer | If the answer is different |
| --- | --- | --- |
| Which chores should suggest a look? (initial-design §8, 4) | None by default. The form offers the note "an adult helps with…" first, and Ideas marks no chore as needing one | A short list in `HA-IDEAS` gets the setting on, with its reason, still shown before adding |
| Are turns in the first release, or an option for later? (initial-design §8, 4) | In the first release, turns each time, hidden under More | Slice A drops `ChorePeople`'s order; `ChoreParticipant` stays, so it can be added without a data change |
| May a member who is not an organizer change other people's chores? | Yes. Agreeing on chores is everyone's; an organizer can take `CHORE_EDIT` away from a person | `CHORE_EDIT` moves to the organizer bundle alone |
| May a child name another child on a chore? | Not directly. They can add it for anyone, or ask | `CHORE_DO` allows naming, and the named person can say no |
| Should a daily chore that was not done stay or move on? | Stay by default, a choice per chore | The default becomes "moves on" for chores with a time of day |
| Can a belonging be private, such as a present or a teenager's own things? | Not in the first release. Leave it out of the list, or keep a private note | `Asset` needs an audience in its filter rule, in search, maps, files and the insurance total |
| Should shop barcodes be looked up outside? | No, as in [Kitchen](design-kitchen.md) | A lookup setting, off by default, that says what is sent |
| Should finished chores feed an allowance in Money? | No. A person enters it in Money | Money asks for finished chores by person and dates. That is a per-person count this app refuses today, so it would be a setting the child is told about |
| Can the family car be reserved? | Later, through the resource booking Mantle already has (`bookable`), in the household calendar | `Asset.bookable` and a booking rule come into Vehicles, and the booking permissions into §1.1 |
| Can a household add its own kinds of belongings? | Later. The seeded kinds and free text come first | Enumerations need an owner organization, which is wider than this app |
