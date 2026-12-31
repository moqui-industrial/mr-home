# IronStone HOME — School implementation

December 31, 2026 — planned, and corrected after a review of the plan and a recheck. No phase is built yet.

How [design-school.md](design-school.md) gets built, in phases that each end tested. This file names each phase's scope by the design's
sections and needs (`HS-`), and the design stays the place for detail. During the build it is the log: status and what each phase built,
decisions, findings against the code, and what is deferred. Section numbers without a document are the design's.

School is the third of the five apps, after Home & Auto with Chores and Projects. It uses what they build and nothing of Kitchen or Money.

**Inputs:** [initial design §3.4](initial-design.md#34-school-schoolwork-at-home-and-basic-homeschooling) · [core apps](design-core-apps.md)
and [their implementation](impl-core-apps.md) · [Media's implementation](impl-media.md) (the pattern) ·
[Home & Auto's implementation](impl-home-auto.md), for [HS-HELP](impl-home-auto.md#hs-help) and
[HK-PAGEQUEUE](impl-home-auto.md#hk-pagequeue) · [Projects' implementation](impl-projects.md), for [HK-CALENDAR](impl-projects.md#hk-calendar) ·
[Practices-App-Dev](../../../../../docs/dev/Practices-App-Dev.md) · [Build-Test](../../../../../docs/Build-Test.md)

Paths: `MM` is `runtime/components/addon/mr-mantle` of mr-moqui, `MB` mr-boss, `MH` this repository, `FW`
`runtime/components/base/framework`, `CORE` `crates/moqui-core/src`, `JS` `runtime/components/base/webroot/screen/webroot/js`. `WORK` is
`MM/service/mantle/work`, `PARTY` `MM/service/mantle/party`, `LEARN` `MM/service/mantle/learning` (new).

Sections: [1 rules](#1-ground-rules) · [2 phases](#2-phases) · [3 order](#3-order) · [4 decisions](#4-decisions) ·
[5 findings](#5-findings) · [6 later](#6-later) · [7 verification](#7-verification)

## 1. Ground rules

These are Media's rules, applied here as for Media.

- At most three agents at once, a reviewer included. Agents start no helpers of their own, and run focused tests only.
- Each worker has a worktree and the files of its phase. A file that several phases change (`Apps.js`, `MoquiConf.xml`, the filter sets,
  `HomeSearch.js`, `RecordRoutes.js`, `QuickCreate.xml`, `Demo.js`, `LearningItemDetail.xml`) belongs to one worker in a batch, and the
  others' lines are merged after.
- When a batch is complete, a fresh agent that wrote none of it reviews it whole, access first. It gets the changes, not the workers'
  conclusions. Its findings go under [Findings](#5-findings), are fixed, and are rechecked with focused tests before the next batch.
- One build at a time through `./moq one-build`. A reviewed batch is merged to master in each repository, not pushed. One agent does one
  full run, in SP22.
- What waits for the user: a locked file, a raise of a budget, a whole acceptance suite, and a decision that changes the design.
- SP2 and SP2b change rules that businesses use too: the filter for work, the rule for rows that name a private record, record links, the log of a
  work item, notices, and the search for tasks. They run the specs of BOSS and Mantle named in [Verification](#7-verification), and say in their
  status what a business sees of it, which should be nothing.
- No migrations and no notes for existing databases. Seed data goes in `10-seed`. Tests of access show the correct behavior, never a fault.
- The people are those of [the core apps](impl-core-apps.md#1-ground-rules): Bob, Carol and Sam Jones (a child), the Jones Household, and
  Bob Jones Consulting. In the walks Sam is the design's Ada, Carol is the helper, Bob is Dan, the organizer who is no helper, and a guest
  is Tess. Where two learners are needed, the walk makes a second child, Ann Jones, for Ben.
- **Nothing reports on a learner.** No phase adds a notice, a count, a list or a log view of what a learner finished, skipped or moved, or of when
  they were here (§11). A page that leaves something out says no number of it, and **what a person cannot find changes nothing they see**: no pace,
  forecast, coverage, preview, question or refusal (§10.2). The reviewer checks both in every batch.
- **No legal advice, and no list of any state or country**, in seed, demo data, examples or help text (§8, Checklist).
- **Budget.** mr-home's `test/budget` is full (94 s, 93.3 s measured), and mr-mantle's was over its own in the last runs. No raise is agreed for
  this app. Expected, as an estimate: mr-mantle 18 s (access and its paths 7, items and the rule of the task 4, the plan 3, curriculum and records
  4), mr-home 13 s and 2 s of client specs. `PlanRule.js` is tried without a database and costs next to nothing. The raise is asked for with the
  measured share at the end of each stage; without it older specs are trimmed first.

## 2. Phases

### Stage 1: records, access and the rules

No screen shows a learner's record before this stage is reviewed.

| Phase | Scope | Status |
| --- | --- | --- |
| SP0 | The design corrected, this file | done |
| SP1 | `HS-MODEL`, the learner's part, and `HS-RULE` (§10.1, §10.2): the package `mantle.learning` with `Learner`, `LearnerHelper`, `LearningSubject`, `LearnerCourse`, `LearningItem`, `LearningPlanChange` with its items, and `LearnerNoteLink`; statuses and enumerations; the permissions `LEARNING_*`. `LEARN/LearningScope.js` and `MM/data/10-seed/LearningFilters.xml`, in the form of `MediaFilters.xml` and in its three sets. In a request with no mode, or in HOME with no household, `LearningScope.js` answers none of a household's records, the learner's own neither (§10.2), with a spec in BOSS, by REST and for a job. `LEARN/LearnerServices.xml`, where `store#LearnerHelper` refuses a guest until SP21, and `store#LearningSubject` for a subject of one's own | |
| SP2 | The task of an item closed, before the first one is stored: `HS-WORK`, the part of Mantle. Who finds a task of the purpose, what keeps the purpose, its log, notices, search and lists. [Below](#the-paths-of-sp2) | |
| SP2b | School's part of [the rule for rows that name a private record](impl-projects.md#rows-that-name-a-private-record), which Projects' PP2b builds: its entities in the list, the tasks of the purpose, the writer's organization of notes, records by id, and requests for help. `HS-RECORDLINK`, the part of Mantle, with the `RecordLinkType` rows of `Learner` and `LearningItem`. [Below](#the-paths-of-sp2) | |
| SP3 | `HS-PLAN` for one item (§10.4), in `LEARN/PlanServices.xml`: `store#LearnerCourse`; `create#`, `update#`, `start#`, `finish#`, `reopen#`, `skip#`, `replace#` and `place#LearningItem`, and the steps. `create#`, `update#`, `replace#` and `store#LearnerCourse` refuse "Only me" where §10.2 does not allow it, with a spec for an item from an outline, one of a helper's and a course that a helper started; SP11 adds the one of a shared activity. The four that a page may send late take `clientRef` and `pressedDate` from the start, within the bounds that Chores' AP5 sets, and the day of a finish is the day it was pressed. The item that follows its task, as an entity ECA in `MM/entity/Learning.eecas.xml`; the topic `LearningPlanChanged` | |
| SP3b | The same from a phone (§10.4): what it sends, in `WORK/CalendarDavServices.xml`; the reminder of a day with no time and its words, in `WORK/EventServices.xml` | |
| SP4 | `HS-PLAN`, the rule (§10.3): `LEARN/PlanRule.js` with placing, the moves of the job, the forecast, the shift of CatchUp, Undo, routines and the comparison with an outline, as functions of plain values. [Its example](#the-rule-on-one-example) is its spec | |

#### The paths of SP2

Each line is tested from the side of who must not find it: Bob, who organizes and is no helper; Carol, a helper, for an "Only me" item; another
child of the household; a colleague at Bob Jones Consulting; a guest; an administrator with no organization active, in BOSS and by REST.

| Phase | Path | What changes |
| --- | --- | --- |
| SP2 | Finds of `WorkEffort` and what hangs on it | `WepLearning` joins `EngTaskOwnService`. In `MANTLE_PRIVATE_CONTACT` a task of the purpose is found by its owner alone: one more part of the condition that Projects' PP1 builds in `Households.js`, as a not-`_exists` on `WorkEffort` by `workEffortId`, in the form of `limitWork`. It is no part of `here(field)`, which also serves notes and, by `conditionOf`, services. A step has the purpose too. `WorkScope.js` needs no change: a member finds only what they own or are on, and no helper is put on it |
| SP2 | A task by its id | `get#RecordLinkInfo`: neither `orgIds == null` nor `staffSees` counts for the purpose, so its owner alone gets a yes. The fallback of `get#TaskAccess` with `managesUnprojected` follows. The answer is the same as for an id that does not exist |
| SP2 | What keeps the purpose | A line for it in `WORK/WorkAccess.js` and `WORK/HouseholdTasks.js`, as AP3 has for a chore. Generic services change neither its purpose, owner, organization, project, parent, people nor repeat rule, and neither clone nor delete it, and a task put under it takes the purpose and owner. Status, title, text, day and due date stay generic, and the item follows. School's services pass |
| SP2 | The log of a work item | `WORK/WorkHistory.js` `record` leaves the purpose out. The rule `WorkItemHistory` would keep the old and new title, text and day of each task, so each move by the job and the words of an "Only me" item |
| SP2 | Search | Tasks of the purpose leave the document MantleTask, for home and business. Learning's own documents come in SP7 |
| SP2 | Lists and counts of tasks | Those that do not ask for the group today and that AP3 has not taken: [below](#lists-that-do-not-ask-for-the-group) |
| SP2 | Notices | `WORK/WorkNotices.js` tells nobody of a change of such a task, a follower neither |
| SP2b | Records of learning by id | The `visibleService` and `editService` of their record types over `LearningScope.js` decide for an administrator too; again neither `orgIds == null` nor `staffSees` counts, for a comment on one neither |
| SP2b | Rows that name a record: comments, mail, followers, tags, files | `Learner` and `LearningItem` join the list of `PrivateRecords.js` with the condition of `LearningScope.js`; SP12, SP15, SP17 and SP18 add theirs. A task of the purpose is private work there, found by its owner alone, so its rows and comments are held as a private project's are |
| SP2b | Comments | A note on a record of learning gets the learner's household as its `noteWriterOrganizationPartyId` (`MM/service/mantle/record/RecordNotes.js`), which the rule goes by |
| SP2b | Files | `RecordContent` rows name no organization; `RecordContent.js` `parentScope` finds none on a record of learning but `Learner`, which takes no files (§13). The file of a comment is found as the comment is, by the rule |
| SP2b | Requests for help | AP2 brings the rows of `WorkHelpRequest`. A spec shows that an administrator finds none that names an item, and a missing row is added here |
| all | Generic services and the entity REST | `generic-access="none"` on each entity; nothing in `mantle.rest.xml` |

**A view without the alias.** `MANTLE_PRIVATE_CONTACT` allows no missing alias: the find is then closed with `1 = 0` and an error in the log
(`filter.rs`; Attack-Surface-Data.md of mr-moqui), so the list would be empty for a business. These views have a member over `WorkEffort` and no
alias of its purpose, which is why the condition goes by `workEffortId`: `SmithyIssueTask`, `SmithyReleaseTag`, `ProjectTaskCounts`,
`MilestoneSummary`, `ParentWorkEffortSummary`, `WorkEffortChange`, `WorkEffortPartyChange`, `WorkEffortAssocChange` (two members),
`WorkEffortItemCommEvent`, `WorkEffortItemGitCommit`, `MaintenanceWorkOrderDetail` and `TaskTimeSummary`. A spec reads each as a business user and
as an administrator with no organization, on a server with a household. A server with no household still gets `{}`.

**Specs of SP2b**, as an administrator with no organization, as a colleague, and as Bob and Carol: a comment with a file, a file, a tag, a follower
and a filed mail, on an "Only me" item and on a task of the purpose; a business's mail filed on an item is found by a colleague, who finds no link;
every record type of `mantle.learning` is in the list; no row that names a record
of learning is found in a request with no mode.

**What keeps the purpose, by REST too.** The spec goes through `create#Task`, `update#Task`, `update#WorkEffort`, `clone#WorkEffort`, assignment
from a business request, and the paths of `MM/service/mantle.rest.xml` for tasks. Projects' "Make this a project" (PP18) and a move into a
household's project (PP3) refuse the purpose by the same line.

##### Lists that do not ask for the group

A spec opens each as an adult learner in BOSS: `mr-boss/screen/Commons/Home.xml`; Commons' `TaskServices.xml` (the tasks offered for time) and
`ContactServices.xml` (the tasks of a contact); `projects/WorkItemFind.js` and `projects/TimeServices.xml` of mr-boss; `MyTasks.xml` and
`PartyTasks.xml` of mr-marble; `get#MyTasks`, which REST answers; both `get#FullCalendarData`.

Not closed, as for every app: the framework's System and Tools apps, the database and its backups, and signing in as a person ([core
§3.8](design-core-apps.md#38-the-servers-administrator)). The status log of a task stays with them (§11). The event of a shared activity is as every
private event of HOME: an administrator finds its title and people (§10.6).

#### The rule on one example

One course of 1 item a day, Monday to Friday, planned by itself, for Sam: L1, L2 and so on. L5 is a museum visit with Ann, held on Friday of
week 1. L1 to L10 are placed on the ten days of weeks 1 and 2. Ann has the same outline on Monday, Wednesday and Friday, planned by hand.

| What happens | What the rule gives | In the references |
| --- | --- | --- |
| L1 is done, L2 is not done on Tuesday | L2 Wednesday, L3 Thursday. Friday is full with the held L5, so L4 is on Monday, L6 to L9 on Tuesday to Friday, and L10 on Monday of week 3: it keeps a day, past the two weeks | homeschool rolls the rest on from today in the same way, but has no held item |
| The museum is not visited on Friday | L5 stays under "From earlier" with its Friday, and moves nothing | Gibbon's bump moves it with the rest |
| From the ten days as placed at first, with L1 to L5 done: Carol, a helper, makes Wednesday of week 2 a day off for Sam, "Move that day's work?" | Yes: L8 Thursday, L9 Friday, L10 Monday of week 3. No: L8 is held on Wednesday, so the job leaves it there. Ann's plan is untouched | |
| The same day off, made by Bob, who organizes and is no helper | He is asked nothing and told nothing of work. That night the job moves L8 to L10 as with Yes. A course planned by hand keeps its item on that day. Sam is told of the day off | |
| Instead, Sam is away the whole of week 2 and nobody says so | On Monday of week 3: L6 to L10 on Monday to Friday. The same if the job did not run all week | homeschool: the same |
| L7 is put before L6 in the order, which moves neither; L6 is missed on Monday and L7 on Tuesday | By the day they had, then by order: L6 Wednesday, L7 Thursday, L8 Friday, L9 and L10 on Monday and Tuesday. The same from two nights and from one late run | |
| Ann is away in that week | Her three items stay under "From earlier". CatchUp, Carry on: they take her next three days and the others follow; a held visit stays apart, with Move | |
| Sam takes L6 back to Not placed by hand | The job passes it by; its day stays free | |
| Sam finishes L7 a day early, or skips it before its day | The day stays free. L8 keeps its own | homeschool fills it |
| Monday of week 2: L6 is done in the morning, and in the afternoon the course is paused and resumed | Monday is full until it ends, with what was done or skipped on it. L7 is on Tuesday, L8 to L10 on Wednesday to Friday | |
| Sam presses Done on L6 at 23:50 on Monday without a network, and it arrives after the job moved L6 to Tuesday and L7 to Wednesday | L6 is finished, on Monday. Tuesday stays free and L7 keeps Wednesday, as after any item finished early | |
| Sam adds an "Only me" item to the course on Wednesday of week 2, beside L8 | It takes no room, and only Sam places and moves it. For Carol all is as without it: L8 on Wednesday, the forecast, coverage and preview. Her shift leaves it where it is, and is not refused when Sam changes it before she saves | |
| With L6 to L10 on days, the outline gets a new activity between L7 and L8, another text for L8 and L12, another order of L14 and L15, and loses L9 and L13 | The new one comes first of those ahead, before L11. L12 takes its text, L8 only when ticked. L15 comes before L14. L9 stays, as it has a day; L13 is taken out. Ann's course is asked on its own. An order that Sam gave L16 and L17 is no difference | |
| Only three days are left in the term | Three items get them, the others stay Not placed; the forecast says what is left | homeschool goes on past the end; Gibbon leaves a lesson where it was |
| Monday of week 2, L6 to L15 on the ten days of weeks 2 and 3: "A little more" on Tuesdays until the end of the month | Placed again from today: L6 Monday, L7 and L8 Tuesday, L9 to L11 Wednesday to Friday; L12 Monday, L13 and L14 Tuesday, L15 to L17 Wednesday to Friday. Two on a Tuesday also after the next shift | |
| That is undone on Wednesday, with L6 to L8 done | L9 to L15 are back on their old days, L16 and L17 Not placed, and the extra Tuesdays are gone, so the job leaves it so. L8, which it had moved, stays done and is named; L6 and L7 it had not moved | |
| Piano practice, a routine for Monday to Friday, is not done on Monday | The same item is on Tuesday. Done on Tuesday, the next one is on Wednesday; done again on Tuesday, for Wednesday, the next one is still on Wednesday. Done pressed on Monday at 23:50 and arriving after the job: finished on Monday, and the next one is on Tuesday | |
| Ann missed L1 to L3 in week 1, and L4 to L6 stand in week 2. On Monday Carol carries on: L1 to L3 in week 2, L4 to L6 in week 3. Then Undo | At once: L1 to L3 stand under "From earlier" again, and L4 to L6 in week 2. On Wednesday, after Ann did L1: the same, but L1 stays done and is named | |
| Ann adds an "Only me" item after L1 and fills week 2: L1 and her item on Monday, L2 Wednesday, L3 Friday. Carol presses Undo | L1 to L3 are Not placed again. Ann's item stays on Monday, and Carol is told nothing of it. Had Ann filled in her item alone, Carol's Changes would have no line. Ann's own Undo takes back all four | |

### Stage 2: schoolwork, slice S1

| Phase | Scope | Status |
| --- | --- | --- |
| SP5 | The app (§1.1, §1.2): root `School.xml`, `HOME_SCHOOL` and its artifact group with an area of its own, `Apps.js`, optional in all four bundles, the rows of `HouseholdBundlePermission` for `LEARNING_*` tied to it by `appKey` ([Chores' contract](impl-home-auto.md#a-capability-that-comes-with-its-app)), `household-account-groups`, menu, help topics, `MountPolicy.js`, `Words.js`. The rule that turns the app on with a first learner or helper row, as an entity ECA in `MH/entity`, by that contract's `keepApp` as a row is made and not at every write of one, so that an app an organizer turned off stays off; for a member too, whose app no last row turns off. Learners, with "Who can see my schoolwork" (§9); the topic `LearningAccessChanged` | |
| SP6 | MyLearning without `MyRequests`, over all the learner's households; LearningItemDetail with its fields, steps, reminder, Move, Skip or replace, Do again and Remove (§4). Done, Working on it and Skip through `HK-PAGEQUEUE`'s `m-queued`, with the item as its record. RecordFiles, Chatter and LocalMap under the root, `HS-CHATTER`, `HS-RECORDLINK` with the routes. Quick create's Schoolwork. A learner in the demo household | |
| SP7 | Around schoolwork: `HS-WORK`, the part of HOME, with School's Today source and `act#TodayItem`, asked in every household of the learner (`Today.js` `sources`). Snooze there is Mantle's, so the source leaves out what was put off, and `act` carries the item's own household. Items and courses in search and the palette (`HomeSearch.js`), each hit by the item's rule, and none of their documents in a business's search (`MM/service/mantle/search/SearchScope.js`), an administrator's too; a learner or helper who leaves, a child who becomes a member, and a learner who gets an account (`PARTY/Household.js` `takePlace` and `mergeParties`, `HouseholdLeaving.js`, the `leaving` services). `HomeworkWalk`, and School's item in `TodayOneItemWalk` | |

With SP7 the app is useful to a household whose children go to school.

### Stage 3: help and the week, slice S2

| Phase | Scope | Status |
| --- | --- | --- |
| SP8 | Help and review (§10.5), on `HS-HELP` (Chores' plan): `LEARN/ReviewServices.xml`; School's service for `define#WorkHelpOwner`, named by `helpService` on the record type of `LearningItem`; the condition `askedOf` in `LearningScope.js`; `end#WorkHelp` for open and answered questions as the item closes, with or without a task (an optional look still open stays), as a helper's row ends and as a required review is dropped; `withdraw#LearningHelp`, by which a learner takes back an open or an answered one. A spec for each: the one asked reads the item no more, by list, id, comment or file, and the answer is kept; `HS-FLOW` in `WORK/WorkClosing.js` `refusal` and `heldOf`; `AskForHelp`, `ReadyToReview`, `AnswerReview`, `MyRequests`; Needs help and Ready to review in Today, the second for another helper too, from a service of School's own. `FinishedElsewhereWalk` | |
| SP9 | `HS-PERIOD` and `HS-DAYOFF`, with SchoolYears (§9) without its feed: `store#SchoolYear`, `store#LearningDayOff` without its question, the two checks that count any period (`MM/service/mantle/ledger/AccountingSetup.js`, `SetupServices.xml`). The rule for `TimePeriod`, which Money uses too: two sets have one, `MANTLE_PRIVATE_CONTACT` gets it by `timePeriodId`, since `TimePeriodAndType`, `TimePeriodCloseRun`, `BudgetAndTimePeriod` and `TaxStatementPeriodAuthority` have no alias of `partyId`; the spec of SP2's views reads these too | |
| SP10 | `HS-PLANNER` with WeekPlanner (§5), as `.qvue`, `PlannerDays` and `.tui.json`, with the household's calendar as its layer and without `FromSchoolCalendar`; `plan#LearnerWeek` on SP4; Print the week (§13). `TwoHomesWalk` | |
| SP11 | `HS-NOTE` with My private note; shared activities (`join#LearningActivity`, "Do together", which asks to share an "Only me" item first, the event's side) and the link to a project on both sides (§10.6), with Projects' PickProject and About, and its clearing of `projectWorkEffortId` when a project is removed (PP12). `SchoolPrivateWalk`, `TogetherWalk`, `SchoolLinkWalk` | |

### Stage 4: the curriculum, slice S3

| Phase | Scope | Status |
| --- | --- | --- |
| SP12 | `HS-MODEL`, the household's part: `Curriculum`, `LearningOutline`, `LearningOutlineItem` with their rules, the record type of `Curriculum`, which Money's BP14 names, with its place in [the list](#the-paths-of-sp2) of private records, and `LEARN/CurriculumServices.xml`. Subjects, Curricula, CurriculumDetail without Record purchase, OutlineDetail (§6). `HS-OUTLINEFILE`. Two made-up curricula as demo data | |
| SP13 | `HS-PLAN` for courses: `assign#LearningOutline`, `create#LearningItems`, `move#LearningItem`, `get#CoursePlan`, and the job `plan#UpcomingWork` with routines: each hour, and each course once after its learner's day has ended; it leaves closed households alone. AssignOutline, and CourseDetail without its Changes (§5, §6). `TwoLearnersWalk` | |
| SP14 | `HS-PLAN`, the rest: `preview#` and `apply#PlanShift`, `undo#PlanChange`, `get#` and `apply#OutlineChanges`; "Move that day's work?" for a day off, over the work that the person finds; CatchUp, OutlineChanges, and CourseDetail's Changes. Undo and Changes are also tried as Carol with an "Only me" item in the action (§10.4). `WeekAwayWalk`, `OutlineChangesWalk` | |

### Stage 5: portfolio and records, slice S5

| Phase | Scope | Status |
| --- | --- | --- |
| SP15 | `HS-RECORDS`, the portfolio: `PortfolioItem` with its rule, its record type and its place in [the list](#the-paths-of-sp2) of private records, with a spec as an administrator with no organization, and `store#PortfolioItem` in `LEARN/RecordServices.xml`; Portfolio and PortfolioItemDetail (§8), "Add to portfolio" from an item, quick create's Portfolio item, search, and "Add to my school records" on a finished book of Media | |
| SP16 | `HS-RECORDS`, the rest: `LearningRequirement`, `LearningRequirementSubject`, `LearningEvidence`, `LearningDay`, `LearningTime`; Checklist and LearningDays (§8), "What it counts toward" on LearningItemDetail, quick create's Learning day, the lists as CSV and XLSX. The audit log of days and hours has numbers and who, and no words | |
| SP17 | `HS-EXPORT` with PrintRecords (§8, §13): `get#LearnerRecord`, print, PDF, zip; Keep this copy with `LearnerRecordCopy`, its rule, its record type and its place in [the list](#the-paths-of-sp2) of private records, tried as Bob, as a helper without records and as an administrator with no organization. `LearningDaysWalk`, `ChosenRecordsWalk`; the export is added to `SchoolPrivateWalk` | |

### Stage 6: resources, calendars and guests, slices S4 and S6

| Phase | Scope | Status |
| --- | --- | --- |
| SP18 | `HS-RESOURCE` with Resources (§7): `LearningResource` with its record type, which Money's BP14 names, and its place in [the list](#the-paths-of-sp2) of private records, `LearningResourceUse`, `LEARN/ResourceServices.xml`, Use this in an item, an outline and a course, suggestions; the links to Media, files, places and Home & Auto's belongings; search. `LinksAloneWalk` without its guides | |
| SP19 | `HS-WIKI` (§7): the two kinds of School space in `PARTY/HouseholdPages.js`, beside those of Projects' option Notes, and their people in step with School; the guide page of a subject and an outline. Guides in `LinksAloneWalk` | |
| SP20 | `HS-CALENDAR` on `HK-CALENDAR`; the outside school's calendar (`SchoolFeed`), `FromSchoolCalendar` and "The school moved this", its layer in the Planner, days off from its events (§5, §9, §10.6). The calendar is added to `SchoolPrivateWalk` | |
| SP21 | `HS-GUEST` (§11): the kind *course* in `HouseholdInvited.js`, `HouseholdGuests.js`, `HouseholdOutside.js` and `HouseholdThings.js`, the invitation from Learners, `store#LearnerHelper` for a guest, the menu and lookups cut, comments, files and guides of the one course (`Households.js` `guestTasks` and `guestNotes`, `RecordNotes.js` `guestReads`). `TutorWalk` | |
| SP22 | Wrap-up: the terminal twins checked, words in mr-l10n (Spanish, Chinese), [the attack surface document](../docs/security/Attack-Surface-Apps-HOME.md) and `docs/security/Attack-Surface-Data.md` of mr-moqui, README and release notes, `plans/Testing-Needed.md`, the full run | |

A screen's terminal twin comes with the screen.

## 3. Order

Three workers at most. Phases in one batch touch different files, except those named in [the rules](#1-ground-rules).

| Batch | Worker 1 | Worker 2 | Worker 3 | State |
| --- | --- | --- | --- | --- |
| A | SP1 | SP4 | | |
| B | SP2, then SP2b | SP3, then SP3b | | SP3's specs of a helper run after SP2 is joined |
| C | SP5 | | | |
| D | SP6 | SP9 | SP12 | |
| E | SP7 | SP10 | | S1 is complete |
| F | SP8 | SP13 | | |
| G | SP11 | SP14 | | S2 and S3 are complete |
| H | SP15 | SP18 | | |
| I | SP16 | SP19 | SP20 | |
| J | SP17 | SP21 | | |
| K | SP22 | | | with the full run |

What it needs of the other plans, which the order of the apps gives:

| Phase | Needs | For |
| --- | --- | --- |
| SP2 | Projects' PP1 and PP1b, Chores' AP3 | The rows for work and their condition in parts, `get#RecordLinkInfo`, `get#MyTasks`, `WorkNotices.js`; tasks of the group out of the lists |
| SP2b | Projects' PP2b | The rule for rows that name a private record |
| SP3 | AP5 | The bounds of `pressedDate` |
| SP3b | AP6 and PP5 | `CalendarDavServices.xml` |
| SP5 | AP8 and AP9 | A capability that comes with its app; bundles, `Apps.js` |
| SP6 | AP1 | `HK-PAGEQUEUE` |
| SP7 | AP12 and PP10 | `HomeSearch.js`, `HouseholdLeaving.js`, Today |
| SP8 | AP2 | `HS-HELP` |
| SP11 | PP18 | PickProject, and the links in About |
| SP19, SP20 | PP20; PP5 | The kinds of spaces; `HK-CALENDAR` |
| SP21 | AP12 and PP11 | Guests, on one record with files |

What others take from it: Money's BP1b and BP2 use SP9's rule for periods, and BP14 the record types of SP12 and SP18.

To be tried first in their phase, as they could change its shape:

- **SP1:** the filter of a helper. It joins items to courses to helper rows with dates, on every find. If a view over it is too slow with ten
  learners and 5,000 items, the rule gives lists of the courses a person covers, once a request, as `WorkScope.js` does with projects.
- **SP2:** the further condition on every find of work, measured in BOSS's lists of tasks and plans with a household on the server.
- **SP2b:** the condition of a helper inside the filter of comments, measured again as PP2b did it, with ten learners and 5,000 items.
- **SP3b:** a phone that sends a task back without its start day, or in its own zone. One that finished a task offline after the job moved it: its
  entity tag is old, so the answer is 412, and the phone has to read the task again and keep its Done.
- **SP10:** the grid from a keyboard and on a touch screen. If a drag to a day is not dependable, Move is the way there and the drag is left out.
- **SP13:** the job in a household's mode, with no user, for one course after the other, as Home & Auto tries it for care plans.
- **SP21:** files for a guest. Projects finds the way for a project; this phase takes the same.

## 4. Decisions

The user's: the first records are the checklist, the portfolio, and learning days and hours entered by hand (December 27, 2026); School needs
neither the Projects nor the Commons root (initial design §3.4). The plan's own:

- **A learning task stays without an organization**, as the design has it. Made at home it also has the mark of a person's own task (PP1 of Projects);
  the purpose is still needed, as the job makes some and the rule is narrower: its owner alone. An organization would show it to the household. What a missing one
  opens to an administrator is closed by the purpose of the task, in one place for each path.
- **`LearningScope.js` is a rule file of its own.** `Audience.js` knows chosen people of one record in one household. A learner's helpers are for
  a course and a time, and a learner has their own in every household. The words and ids of the audiences are the shared ones.
- **Whoever is not the learner reaches a task only through `mantle.learning`.** No helper is put on it, and the filters hide it from them. So
  `LearningScope.js` is asked first, and then `create#Task` and `update#Task` are called with authorization off; the rules of a home pass a Mantle
  service (`EntityLib.js` `personCall`). Nothing of a learner is on a helper's phone, in their task lists or in a notice. Ending a helper row ends
  everything at once, as School ends the questions to them, the answered ones too (§10.5).
- **An "Only me" item in a course that helpers see takes no room and is the learner's alone to place** (§10.3). Otherwise a day that takes nothing,
  a forecast or a refused save would tell of it. It is for what the learner added alone (§10.2): an outline, a shared activity or a helper's own
  memory would tell of any other that is gone.
- **A person's change is counted, not dated.** The item has a number that rises as a person changes its day, order or state, and not as the job
  moves it. Undo reads it to know what changed since. A time there would be a log of what a learner does.
- **Only an action on a plan is kept in Changes** (§10.4), with its name and not its items. One move, skip or finish leaves no row.
- **The day is the item's, a date.** The task's start follows it. A week is found and compared without a time zone, and one that changes moves
  nothing.
- **The rule of a plan is a file of plain values** without a database, as Chores' next date is. Services lock the course, read, ask it and write.
- **A routine is one open item.** A cancelled task for each day not practiced would be the record that §10.4 says there is not.
- **An item follows its task, whatever changed it.** So School does not refuse the generic ways to finish, as the core apps' plan expects of an
  app in `EngTaskOwnService`. It refuses only what a required review or an open step holds.
- **A request for help names the item.** Then an item without a task can be asked about, and the link opens School's page.
- **Only people with School are asked.** The page of an item is School's. To ask somebody else, an organizer turns the app on for them.
- **Guides stay in spaces of their own**, as the design has them. Every member and child can write the household's own pages.
- **S5 is built before S4.** Nobody needs the library of resources to keep a portfolio; an item can have a link in its text.

### Assumed until the user answers

The open questions of design [§17](design-school.md#17-open), with the recommended answers this plan goes by, and one of the plan's own.

| Question | Assumed | Needed by | If different |
| --- | --- | --- | --- |
| Who sees work a child adds without choosing an audience? | The child's helpers, when they have any; "Only me" one tap away and remembered by subject | SP3 | The default in `create#LearningItem`, and the words under the add line |
| Is an organizer who adds a child as a learner ticked as a helper? | Yes, shown and changeable, and the child is told | SP5 | The box starts empty |
| Which planning is offered first for an outline? | By itself, with this week and next week filled | SP13 | The default in AssignOutline |
| May a child skip an item an adult planned? | Yes; it shows in the plan as skipped, without who or when, and tells nobody | SP3 | A field on the course, asked in `skip#` and in `WorkClosing.js`, as a required review is |
| May a child enter their own learning days? | Yes, on by default, with who entered each row | SP5 for the switch, SP16 | `mayEnterDays` starts as no |
| Does a learner in two households see both in one list? | Yes, each row with its household's name; helpers never do | SP6 | Services and Today's source ask the household in use alone |
| May a portfolio item be shared with the whole household? | Yes, portfolio items only | SP15 | The choice is left out |
| Which curricula and record layouts are the first examples? | Two made-up curricula and a plain layout; two or three homeschooling households are asked before stage 5 | SP12, SP17 | Other demo data; what the households say can change §8 before SP15 |
| Which learning platform comes first after links? | None until S1 to S5 are in use | — | A plan of its own |
| A raise of `test/budget` of mr-home and mr-mantle by the measured share | To be asked for | the end of stage 2 | Older specs are trimmed, or checks move to acceptance |

## 5. Findings

Of the review of the design against the code, December 31, 2026. The design is corrected in each. Nothing was run: these come from reading.

| # | The design said | The code | Now |
| --- | --- | --- | --- |
| FS1 | A task with no organization is its own people's | `MANTLE_PRIVATE_CONTACT` lets work of no organization through (`Households.js` `here`), `get#RecordLinkInfo` answers yes to an administrator (`staffSees`), and a business's search finds such a task for one. A child's items would be in BOSS's views and in REST | Closed by the purpose; SP2 |
| FS2 | The rule is over `Audience.js` | It reads chosen people from `RecordAudienceParty` rows of one record, takes one field as the owner, and never finds a row of another household one is in. Learner, helper for a course, and all households of a learner do not fit | A rule file of its own; §10.2 |
| FS3 | Rules in `OrganizationFilters.xml` | Two sets are there. An administrator's grants without an organization go by a third, and Media keeps all three in a seed file of its own | SP1 |
| FS4 | Files and comments are the item's | A `RecordContent` row is found by everyone in the organization it names. A note on a record names no organization, and the filter `NoteWriter` lets those through for every user; `get#RecordLinkInfo` answers yes for one to an administrator | §10.2; SP2 |
| FS5 | Steps by `create#Task` and `set#TaskStatus` | In a home `HouseholdTasks.js` `making` refuses a task whose owner is somebody else ("A private task is only yours"), and `get#TaskAccess` lets only owner and assignee change one. A helper could add no step | Services of School, beneath which Mantle's pass; SP3 |
| FS6 | Done in Commons counts; an item opens from Commons | Purposes of `EngTaskOwnService` are left out of a home's lists already (`MB/service/ironstone/commons/TaskLists.js`), and of a business's with Chores | The phone's list and REST remain; §10.4 |
| FS7 | Reopening uses the flow | True. But `undo#TaskStatus`, which Today offers, refuses the group (`WorkUndo.js`) | Today takes back through `act#TodayItem` |
| FS8 | The item follows its task's status | A phone also changes title, text, day and due date, and its delete ends the assignment and no task (`CalendarDavServices.xml`). `put#DavObject` writes an empty start when the phone sends none | A table in §10.4; SP3, SP3b |
| FS9 | Four states | The flow has a fifth, `WeOnHold`, and `WeClosed` after Complete | §10.4 |
| FS10 | One notice in place of `WorkItemChanged` | Its quiet rule for homes asks for the organization of the work (`WorkNotices.js` `householdOf`). A learning task has none, so owner, assignee and followers would be told of each change by a helper or the job | Silent for the purpose; SP2 |
| FS11 | The refusal of `WorkClosing.js` covers the review | It is asked by all writes, by CalDAV before anything changes, and by `set#TaskStatus`. `heldOf`, which lists ask, is a second place. It refuses to cancel a task with an open step | §10.5, §10.3; SP8 |
| FS12 | The planned day is `estimatedStartDate` | A moment, read in the time zone of who looks. The job has no user, and a helper can be elsewhere | `plannedDay` on the item; §10.4 |
| FS13 | A reminder counts from the planned day | A day starts at midnight, and `store#WorkEffortReminders` takes 0 to 30 days before. "At 8 on the day" is not possible, for any task with a day alone | §15; SP3b |
| FS14 | Lists of periods must select by type | They do, by type or purpose. Two checks count any period of the organization: `PERIODS` in `ledger/AccountingSetup.js` and the findings of `ledger/SetupServices.xml`. Marble's FindTimePeriod lists all. `create#TimePeriod` asks a person for a right in the ledger, and no row keeps a household's periods from an administrator | `HS-PERIOD`; SP9 |
| FS15 | The task of an item opens LearningItemDetail | `RecordRoutes.js` opens every `WetTask` in Commons, its pages are code, and the household of a record is the organization it names | SP6 |
| FS16 | School's records are found in search | The kinds of `HomeSearch.js` are code. The task is indexed as a task as well, so it would be found twice | SP2, SP7 |
| FS17 | School's source reads all households, whichever is in use | `Today.js` `sources` asks the apps that are on in the household in use, and `act` passes that household. Its badge asks no source, and Chores alone for a count (AP11) | A mark in `Apps.js`; the item's own household; SP7 |
| FS18 | A calendar layer, one line a learner and day | In a home no projection is listed before `HK-CALENDAR`. Each event needs a uid of its own and may name one record | `Learner` is registered, and the line opens the week; SP20 |
| FS19 | A restricted School space, and one for a guest's course | A request of HOME knows the household's space and one's own notes alone, and a guest no shared one (`HouseholdPages.js`). A guest is let into a space by a row of their own | SP19, after Projects' Notes |
| FS20 | A private note is read by that user only | Also by who runs the server, who sees every page; HOME says so of all notes already. `PrivateNotes.js` is no better place: it is read by holders of a permission, and needs a task | The words in §4; SP11 |
| FS21 | Nothing | A learner without an account gets another party with one, and two parties can be joined. `takePlace` hands on the household's tasks and the chosen audiences, no private task and nothing of a new app | §11; SP7 |
| FS22 | School turns on with a first row, by `AccessServices` | `store#MemberApps` asks for `HOUSEHOLD_ACCESS_MANAGE`, which a learner who adds a helper does not have | A rule of HOME's on the records; SP5 |
| FS23 | A guest is found through their helper row | Invitations, a guest's things and Shared outside each have a list of kinds, and end each thing by its own service | The kind *course*; SP21 |
| FS24 | `HS-HELP`: pages call it; withdrawn when the task ends; anyone on a shared record | [Its contract](impl-home-auto.md#hs-help) has the owning service call `request#` and `answer#`, carries the household, and asks the owner by kind who may answer and whether closing withdraws | §10.5 and §15 corrected |
| FS25 | An optional review may be answered after Done | On a task, the first contract would have withdrawn it as the task closes | School registers its review as one that stays; requests name the item |
| FS26 | Any member can be asked | Someone with School off has no page that shows the item, and no source that shows the request | People with School; §10.5 |
| FS27 | A notice before another site opens; the child's switch | Built in the framework for guarded accounts, for every link of a page (`allowOutsideSites`) | `HS-RESOURCE` is smaller |
| FS28 | Chatter's `hide` takes five values; words are missing | So it does (`Chatter.qvue`). `MountPolicy.js` has words for a home, and none of School | `HS-CHATTER`; SP6 |
| FS29 | Holidays from Mantle's `WcatHoliday` | Those are an employer's or shared by the server, read by People's screens. A household has none and none is shipped | §9: offered when there are any |
| FS30 | A PDF where the server has an engine | `xslFoTransform` is built in. A zip is written from files at locations (`writeZip`), so parts are stored for a moment | §13 |
| FS31 | A project linked by PickProject | Its `link#WorkEffortRecord` leaves a row with the item's id that all who see the project find | School stores the link; §10.6. The dialog has to answer the project to the caller, as it does for a repair |
| FS32 | A shared activity is an event | In the household's calendar everybody reads its title | Its people's own unless chosen; §10.6 |
| FS33 | The next learning day, and those after it shift | Not said: whether a held item takes up the pace, what happens past the two filled weeks, after nights without the job, to an item in progress, and to a held one whose day passed | §10.3, by [the example](#the-rule-on-one-example) |
| FS34 | A routine's item is taken away | As a cancelled task it would be Skipped, and a record of each missed day | One open item that moves on |
| FS35 | "Do a little more" adds items on chosen days | Nothing kept it, so the job's next shift would undo it | Two fields of the course |
| FS36 | Back to Not placed | The job would place the item again the next night | Held without a day |
| FS37 | Undo restores what nobody changed | The job changes days too, and an old day may have passed | §10.4 |
| FS38 | Pause, a new activity among placed items, one learner's item of a shared activity, the end of the period | No rule | §10.3, §10.6 |
| FS39 | homeschool's forecast repairs itself; Gibbon's bump finds the next free slot | True. But homeschool goes past the year's end without looking at breaks (`get_next_course_day` in `schools/models.py`), and Gibbon looks at ten lesson times only and leaves a lesson that finds none (`planner_bumpProcess.php`) | §12; both cases are in the example |
| FS40 | `HC-*`, `HP-UNDO` and `HP-NOTICE` as needs | Built | The top of the design |

Of the review of this plan, the same day. "Said" is what this plan or the design said then.

| # | Said | The code, or the example worked | Now |
| --- | --- | --- | --- |
| FS41 | The purpose joins the condition of `here()` | Twelve views over `WorkEffort` have no alias of it, and a find that misses one is closed, so lists of businesses would be empty. `here(field)` also serves notes and `conditionOf` | By `workEffortId`, beside `here`; SP2 |
| FS42 | `staffSees` does not count | `get#RecordLinkInfo` says yes on `orgIds == null` alone too, for a comment as well, and `writerReader` on `systemAdmin()` | Neither counts; SP2, SP2b |
| FS43 | Comments and files are closed | `CommunicationEventRecord` and `EmailMessageRecord` have no rule (`MM/test/OrganizationRuleReasons.js`), `RecordFollower` none in the third set, and `RecordTag` names the household. Each tells an item's id | One rule and one list, Projects' PP2b; SP2b |
| FS44 | The purpose closes the task | Nothing keeps it: `WorkAccess.js` `keepsKind` holds production work alone, a task under it gets `WepTask`, `clone#WorkEffort` copies it | A line for the purpose; SP2 |
| FS45 | A missed day is never stored | `WorkHistory.js` `record` logs the old and new start, title and text of every `WetTask` | Left out for the purpose; SP2 |
| FS46 | A day off asks about that day's work | An organizer who is no helper learns from the question that there is work | It asks about what the person finds; §10.4, SP14 |
| FS47 | "Only me" items are not told of | They counted for the pace, so a gap, the forecast or a refused save told of them | They take no room; §10.3 |
| FS48 | A kept copy is a file of `Learner` | Helpers without records and organizers find that record, and it names the household, so every member would find the file | `LearnerRecordCopy`; §13, SP17 |
| FS49 | Undo puts nothing back on a passed day, and restores items alone | Ann's plan then has two items on each day of week 2. Extra weekdays and a day off stayed, and the job moved all again | The whole action, to the old days; §10.4 |
| FS50 | "A little more", and No to "Move that day's work?" | Both weeks were full, so the extra day began in week 3. The job moved the item off the day off the next night | Placed again from today; held; §10.3, §10.4 |
| FS51 | Changes lists who changed the plan | With each move and skip in it, it is the list of what a learner did, with times | Actions on a plan alone; §10.4 |
| FS52 | Passed items "in order"; a daily job; "the next day" of a routine | The order was not defined and gave two results, a learner further west still has the evening before, and a Done that arrives late had no day | §10.3, each with a line of the example |
| FS53 | An order of the outline is compared by dates | `changedDate` cannot tell it from the learner's own order | `copiedSequence`; §10.3 |
| FS54 | Search and lists are closed by the document and the group | A business's search shows an administrator every type of document (`SearchScope.js`), and nine lists do not ask for the group | SP7; SP2 |

Of the recheck, the same day:

| # | Said | The code, or the example worked | Now |
| --- | --- | --- | --- |
| FS55 | A private item's files are closed | The file of a comment is a `RecordContent` row that names the `CommunicationEvent` and no organization (`log#RecordNote`), so an administrator finds its name and place | Found as the note is; PP2b |
| FS56 | The filter goes by the note's id | `link#CommunicationEventRecord` files mail too, so a business's own mail on an item would be hidden from it. Four views have no alias of the event's id | Three parts, and the aliases; PP2b |
| FS57 | An "Only me" item is not told of | One from an outline is missing beside its outline, and one of somebody else's or of a shared activity to who knows of it | For what the learner added; §10.2, SP3 |
| FS58 | An answered question ends with the helper's row | "Asked before the row ended" compares two fields, which a filter map cannot (`filter.rs` `map_conditions`) | School ends it, `end#WorkHelp` keeps the answer; §10.5, SP8 |
| FS59 | Undo takes back the whole action, and Changes shows it | By a helper it would move an "Only me" item, or show a line with no effect | §10.4, SP14 |
| FS60 | School builds the rule for rows | The filter rows for work reach none of a private project's files, tags, followers and comments, and Projects comes first | Projects builds it, PP2b; School joins it, SP2b |

What held up: a member finds a private task only as its owner or by a part in it (`WorkScope.js` `filterMap`), so helpers find none; the notice of an
assignment is for tasks of a project alone; `create#Task` beneath a Mantle service puts nobody else on the task (`WorkAccess.js` `putMakerOn`);
CalDAV asks the closing rule first and answers 409; the outside calendar can be subscribed to and shared by name in a home.

## 6. Later

| What | Built by, or why it waits |
| --- | --- |
| Record purchase on a curriculum and a resource, and what was spent (§6) | Money, with `RecordSpending` (BP14) |
| SharedCourse, a course of learners in several households | The design's later: it needs records that two households share |
| Results: marks, course results, transcripts (§10.7) | The user's decision; the model leaves room |
| A project page under School, for a child without Projects (Projects §11) | Open: no plan has it. Until then the item says that an organizer can turn Projects on |
| Assist on an item, a guide or a week (§7) | For a child, Child Assist ([core §11](design-core-apps.md#11-child-assist)), which is not built. For an adult it comes with it, by the same tools |
| A connector to a learning platform | Open question; not before S1 to S5 are in use |
| Schoolwork in an app that was started without a network | `HK-APPOFFLINE`, by [the plan for the apps offline](impl-app-offline.md) |
| The planner as others change it | `HK-LIVE`, with Kitchen. Until then it is as fresh as the page, and a save refuses what changed meanwhile |
| A learner's records in "My data", and the library in the household's archive (core [§15](design-core-apps.md#15-documents-imports-and-exports)) | Neither archive is built. `get#LearnerRecord` is the part they will take |

## 7. Verification

- A phase: its focused specs (`./moq test <component> --nobuild --spec <Name>`, `./moq test-client <component> --serve --spec <Name>`) and
  `moqui lint --screens`.
- A phase that adds an entity, a service, a permission or a topic also runs the specs that check all of a kind: `OrganizationRules`,
  `FilteredGrantWrites`, `OwnRightsLists` and `SecurityDocuments` of mr-mantle, and BOSS's `Notifications` where a topic changed.
- SP2, SP2b, SP3 and SP3b also run Mantle's `WorkTaskAccess`, `HouseholdToday`, `RecordLinks` and `SharedRecordNotes`, the specs of CalDAV's tasks
  and of reminders, BOSS's of Commons' Tasks, Chatter, tags and the history of a work item, and HOME's `HomeToday` and `HomeSearch`. SP5 adds the
  app to what `HouseholdAccess`, `HomeMounts` and `HomeSuite` check of every app.
- Access is shown from each side of [SP2's list](#the-paths-of-sp2), in each phase that adds a way to a learner's record: by list, search, count,
  calendar, comment, file, tag, follower, export, REST and id. The answer is that of a record that does not exist. A phase that adds a page or a
  number is also read as Carol with and without an "Only me" item of Sam's: the two are the same.
- SP2 shows that the log has no row after a move by the job and none with the title of an "Only me" item; SP16 none with the words of a day.
- The scenarios of [§14](design-school.md#14-delivery-and-acceptance) are acceptance walks in `test/acceptance/`, each run alone when it is
  written, in the phase that names it:

| Scenario | Walk | Phase |
| --- | --- | --- |
| 1 Homework only | `HomeworkWalk` | SP7 |
| 2 Two learners, one outline | `TwoLearnersWalk` | SP13 |
| 3 A week away | `WeekAwayWalk` | SP14 |
| 4 An outline changes midway | `OutlineChangesWalk` | SP14 |
| 5 Finished elsewhere | `FinishedElsewhereWalk` | SP8 |
| 6 Private stays private | `SchoolPrivateWalk` | SP11; its export in SP17, its calendar in SP20 |
| 7 Together | `TogetherWalk`, `SchoolLinkWalk` | SP11 |
| 8 Days and hours | `LearningDaysWalk` | SP17 |
| 9 Chosen records only | `ChosenRecordsWalk` | SP17 |
| 10 Two households | `TwoHomesWalk` | SP10 |
| 11 A guest | `TutorWalk` | SP21 |
| 12 Links alone | `LinksAloneWalk` | SP18, its guides in SP19 |

- The pages are looked at in a running server as Bob, Carol, Sam and a guest, at 1280 and 390 px, and in the terminal.
- What needs a real phone goes into mr-moqui's `plans/Testing-Needed.md`: the task lists of iOS and of an Android CalDAV client with a learning task
  that has a day and no due date (finished, also offline after the job moved it, moved, retitled, deleted), a photo for the portfolio, and the
  planner by touch.
