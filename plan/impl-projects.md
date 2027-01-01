# IronStone HOME — Projects implementation

December 31, 2026 — planned. No phase is built yet; the design was checked against the code and corrected first, and a fresh agent reviewed this
plan. PP2b came here from School's plan, since Projects needs it first.

How [design-projects.md](design-projects.md) gets built, in phases that each end tested. This file names each phase's scope by the
design's sections and needs (`HP-`), and the design stays the place for detail. During the build it is the log: status and what each
phase built, decisions, findings against the code, and what is deferred.

**Inputs:** [initial design §3.3](initial-design.md#33-projects-and-personal-tasks) · [core apps](design-core-apps.md) and
[their implementation](impl-core-apps.md) · [Media's implementation](impl-media.md) (the pattern, and what its build learned) ·
[Home & Auto with Chores](design-home-auto.md) and [its plan](impl-home-auto.md), most of which is built before this one · `HK-CALENDAR` in
[Kitchen's needs](design-kitchen.md#13-framework-and-data-needs) and `HS-HELP` in [School's](design-school.md) · BOSS's
[Projects](../../mr-boss/plan/design-projects.md) and [its record](../../mr-boss/plan/impl-projects.md) ·
[Practices-App-Dev](../../../../../docs/dev/Practices-App-Dev.md) · [Build-Test](../../../../../docs/Build-Test.md)

Paths: `MM` is `runtime/components/addon/mr-mantle` of mr-moqui, `MB` mr-boss, `MH` this repository, `FW`
`runtime/components/base/framework`, `CORE` `crates/moqui-core/src`, `JS` `runtime/components/base/webroot/screen/webroot/js`. `WORK` is
`MM/service/mantle/work`, `PARTY` `MM/service/mantle/party`, `BPROJ` `MB/service/ironstone/projects`.

Sections: [1 rules](#1-ground-rules) · [2 phases](#2-phases) · [3 order](#3-order) · [4 decisions](#4-decisions) ·
[5 findings](#5-findings) · [6 later](#6-later) · [7 verification](#7-verification)

## 1. Ground rules

These are Media's rules, applied here as for Media.

- At most three agents at once, a reviewer included. Agents start no helpers of their own, and run focused tests only.
- Each worker has a worktree and the files of its phase. A file that several phases change (`ProjectServices.xml` of Mantle and of HOME,
  `MountPolicy.js`, `Apps.js`, `MoquiConf.xml`) belongs to one worker in a batch, and the others' lines are merged after.
- When a batch is complete, a fresh agent that wrote none of it reviews it whole, access first. It gets the changes, not the workers'
  conclusions. Its findings go under [Findings](#5-findings), are fixed, and are rechecked with focused tests before the next batch.
- One build at a time through `./moq one-build`. A reviewed batch is merged to master in each repository, not pushed. One agent does one
  full run, in PP22.
- PP1, PP1b, PP2, PP2b and PP3 change what businesses use today. Each runs the specs of BOSS's Projects and Commons and of Mantle's work that touch
  the rule, and says in its status which callers changed. A change that a business sees goes into BOSS's release notes in the same phase.
- What waits for the user: a locked file, a raise of a budget, a whole acceptance suite, and a decision that changes the design.
- No migrations and no notes for existing databases. Seed data goes in `10-seed`. Tests of access show the correct behavior, never a
  fault. The people in examples are those of [the core apps](impl-core-apps.md#1-ground-rules): Bob, Carol and Sam Jones (a child), the
  Jones Household, and Bob Jones Consulting.
- **Children act on their own.** No phase brings a notice, a count, a list or a log view of a child's project to an adult.
- **Budget.** mr-home's `test/budget` is full (94 s, 93.3 s measured), and no raise is agreed for this app. Expected, as an estimate: mr-mantle 8 s
  (whose a project is, roles, rows that name a private record, who may be put on it, deleting, moving dates), mr-boss 3 s (links, calendar layers,
  mounts), mr-home 10 s and 3 s of client specs. The raise is asked for with the measured share at the end of each stage. Without it the older specs
  are trimmed first, which the budget file names.

## 2. Phases

### Stage 1: whose a project is, and who works in it

No screen of HOME shows a project before this stage is reviewed.

| Phase | Scope | Status |
| --- | --- | --- |
| PP0 | The design corrected, this file | done |
| PP1 | The rest of `HP-FIND` (§4.1): whose a project is, as [below](#whose-a-project-is). The mark on the project, and on a person's own task; the function and the condition in one file of `WORK`; the condition in `Households.js` `here` and `limitWork`, `AreaFilters.js` and `WorkScope.js`; the lines that read `allProjects`, sorted; `get#ProjectTemplates` | |
| PP1b | The readers that go past the filters, for whose it is and for the trust between households (`WorkGiven.js`): [the list below](#the-readers-past-the-filters). `HP-NOTICE` (§1.3) for a person's own project | |
| PP2 | `HP-ROLES` (§4.2), as [below](#who-works-in-it): the list of projects one works in, `WstOrgTakesPart`, `Watcher` reads, `managesProject`, a thing of HOME's projects through its project alone. The same answer for a project's events, git, Smithy, its pages and a phone. BOSS's release notes | |
| PP2b | Rows that name a private record: files, comments, mail, tags and followers of a person's own project and of a household's work, by [the rule below](#rows-that-name-a-private-record) in `MM/service/mantle/record/PrivateRecords.js`, with `WorkEffort` as its first entity, then those that Home & Auto has by then. School, Kitchen and Money add theirs | |
| PP3 | `HP-CREATE` (§4.1, §5.2, §11). `PROJECT_OWN` and `PROJECT_ADD` as seed data, `requireProjectCreate`, `requireCopy`, `writeMap`. `PROJECT_OWN` counts in a request of HOME only. Owner and organization of a copy come from the request, not from what is copied: `clone#Project` keeps the base's today, so a start of the household would make one's own project the household's. A marked project is copied in HOME alone. In `HouseholdTasks.js`: who may be put on a household's project or given a thing in it, and one's own task moved into a project of the household. A task whose purpose is in `EngTaskOwnService` (a chore, a learning task) is refused | |
| PP4 | `HP-LINKS` and the rest of `HP-PAGE` (§3.3). The pages project, item and stage in `MB/service/ironstone/shared/AppPaths.js` and `MM/service/mantle/record/RecordRoutes.js`; the lines of [finding FR17](#5-findings); the row `HomeProjects` in `BPROJ/WorkItemContexts.js` with its facts in `WorkItemPage.js`. BOSS's pages are as before | |
| PP5 | `HK-CALENDAR`, as [the notes below](#hk-calendar) correct it. In use at once by BOSS's own layers; HOME's calendar lists none until an app of HOME brings one | |

#### Whose a project is

- **A field of its own on `WorkEffort`**, `isPersonal`, `create-only`, so the entity engine refuses every later change. It is written in one
  place, `OrganizationScope.js` `work`, which runs before each create of the entity: for a `WetProject`, on every path of a create, after
  its organization is known. One with none, made in a request of HOME (`Households.js` `mode()`), gets Y; every other gets none, whatever
  the caller gave. So `create#Project`, `clone#Project`, `clone#WorkEffort`, `create#ProjectTemplate` and a direct create cannot forget it;
  a spec goes through the five. A load keeps the Y it brings, by `isLoading()` of the framework's `AccountNotice.js` (seed, import, sync)
  and not by the wider `loading()` of `work`'s file. A spec exports a marked project and loads it again. The same place refuses a marked
  project under another, and a change of kind into or out of `WetProject`.
- **A person's own task made at home has the same mark** (the user's, December 31, 2026). The same place writes it for a `WetTask` that ends up with
  no organization and under no project, in a request of HOME; a step gets its task's. A task made on a phone comes in no request of HOME. It gets
  the mark when its person has a place in a household and works for no business. For who has both nothing tells the two apart, so it stays in
  view, as a task made in BOSS does, and Household › Settings says so.
- **A marked task is found by its owner and who is on it**, in both suites as today, and by nobody else. So in `here` and `limitWork` a request
  with no mode leaves out a marked task that is not the person's, while a marked project is left out for all. Under a project the mark of a task
  says nothing: the project does. A task that names an organization by now, as one moved into a household's project (PP3), is that organization's.
- **The function**, of the project's row: with a household as its organization it is the household's; with the mark it is a person's own;
  every other is a business's, one with no organization and no mark too. A stage, a thing or an event with the project as its root is as the
  project; an event that is only linked keeps its own rule.
- **The condition** says the same. A business finds no marked project and nothing under one. HOME finds of the work with no organization the
  marked projects, what is under them, and work of no project as today. It is built of parts, since School's SP2 adds its purpose.
  It asks by `_exists` on the work's id, as `limitWork` does: a view over work that has no alias of a field the condition names finds nothing at
  all, with an error in the log (`allowMissingAlias="N"`, `docs/security/Attack-Surface-Data.md`), so a new field in it would empty lists of
  businesses. A spec reads each view over `WorkEffort` as a user of a business and as an administrator with no organization selected.
- **`allProjects` keeps its meaning.** The lines that read it are sorted into three lists. A right stays as it is (rates of no project in
  `BPROJ/BillingServices.xml`, a group's git grant in `CodeServices.xml`, `RateAccess.js`). A check of one project by id asks the function.
  A find past the filters takes the condition.
- **The owner of a marked project** is who made it, and changes only by taking a child's place or a merge of parties. `takesOwner` (`WorkAccess.js`)
  refuses every other change and an empty owner; today who runs a project can make themself its owner.
- Specs for a task: an administrator with no organization finds no marked one, in a list, in a view, by its id or in a search, and still finds a
  task of a business that names no organization (`HouseholdAdminView.spec.js` gets a row for each). Its owner finds it in BOSS too. It is made by the
  add box, quick create, a phone and as a step, then moved into a household's project.
- Specs: the owner leaves the household, is merged, or has no account, and the project stays a person's own. Carol runs Sam's project and
  can neither take it nor clear its owner. A manager of a business makes themself the owner of a project without an organization, and it
  stays the business's.

#### The readers past the filters

PP1b goes through these, each with a line in one spec that asks as an administrator of a business and as somebody of another household:

- `get#RecordLinkInfo` (`PARTY/CommunicationServices.xml`): `ofHome` is true for the mark, a task's too, and what is under it, and there neither
  `orgIds == null` nor `staffSees` counts. An owner's or a part's yes comes after the question of trust, and one on a thing of HOME's projects
  counts only for who sees its project. Chatter,
  RecordFiles, `SearchScope.js`, `RecordRoutes.js` and the fallback of `get#TaskAccess` get their answer there.
- `get#VisibleProjectInfo`, `AreaFilters.js` `projects`, `WorkAccess.js` `sees`, `get#MyTasks`, and `onToday`, `ofHome` and `eventsElsewhere` in
  `WorkScope.js`; `get#FullCalendarData`, where `ProjectScope.js` `all` opens every project's events.
- `check#GitRepositoryAuthz` and Smithy's `projectRank` ask `WorkGiven.js` `isApart`.
- `WorkAccess.js` `projectSeen` and `get#ProjectTemplates` offer a template of no organization to everybody: a marked one is its people's alone.
- `WorkNotices.js`: quiet for the mark as for a household.

#### Who works in it

- **Works in it:** any current role but `Watcher` alone; a watcher with another role works in it. The four roles of a client (`Customer`,
  `CustomerBillTo`, `ClientManager`, `ClientBilling`) and a vendor's two stay in each place as they are today, in BOSS too: `get#ProjectAccess`
  counts them, `get#TaskAccess`, git and Smithy leave out the client's, `sync#ProjectDocsSpaceUsers` leaves out all six. A spec holds that.
- **`managesProject(row)`** takes the place of the direct checks and of `Access.js` `holds('PROJECT_MANAGE')` where one project is meant. It goes by
  whose the project is, not by the request: a household's by `hasIn('PROJECT_MANAGE', its organization)`; a person's own never; a business's
  as today, and never in a request of HOME. Its callers: `TaskServices.xml`, `WorkRules.js`, `WorkScope.js` and `WorkAccess.js` of `WORK`;
  `WorkItemCreate.js`, `WorkItemServices.xml` and `ProjectActivity.js` of `BPROJ`; Commons' `TaskServices.xml`; the 17 lines of
  [FR4](#5-findings). The business's managers lose nothing, with a spec for a project of a client's organization and one of none.
- **Git, SSH, WebDAV and the pages' sync have no household in use.** So taking part and looking on are asked by the project: of the household
  that it belongs to or is open to, and `Households.js` `membershipOf`, where a guest's place does not count as living there. On a household's
  project a row counts only while its person has a place there. A person's own project is open to a household only while its owner lives
  in it, so it closes as they leave, whatever else fails. For git, HOME's projects are asked before the branch for a business's clients, which
  answers first today.
- A thing is seen through its project on a phone too, so a part that ended takes its things out of the list. `get#TaskObjectTags` asks the
  project's function: `get#VisibleProjectInfo` answers a phone as a business, and would leave out a person's own.
- Four cases for the specs. Sam opens their own project to the household to look on: Carol, who organizes and holds `PROJECT_MANAGE`, reads and
  talks, and changes nothing, in a page and by git. Bob manages a client's project for Bob Jones Consulting as today, and at home does not find
  it. Carol leaves the household: it no longer sees their open project, and it is still in no list of BOSS. A guest's row on Bob's own project
  ends: the project and the things they were given are gone for them, by address and on their phone.

#### Rows that name a private record

A record is private when its household, or a person in it, keeps it from others. This is the contract that School (SP2b), Kitchen (KP13) and Money
(BP4) add their records to:

- **The rows:** `CommunicationEventRecord`, `EmailMessageRecord`, `RecordFollower`, `RecordTag` and `RecordContent`, and `CommunicationEvent` for a
  note. `PrivateRecords.js` has one list of record entities, with the scope file that is asked for each.
- **The condition.** A row passes when it names no entity of the list, or a record that the person finds, by an `_exists` on the record's id with
  the condition of its scope file. For an entity that businesses have too, a row passes also when its record is no private one, by a not-`_exists`,
  so every row of a business is as today.
- **Work is the first entity.** Private is a household's work, a marked project with what is under it, and a marked task. Who finds it: in
  `MANTLE_PRIVATE_CONTACT` as PP1's condition says, in the two other sets as `WorkScope.js` `filterMap` does. The second is needed at home: a tag
  names the household in use, so its members would find one on somebody's own project. Today the filter for work reaches only what hangs on it by
  `filter-through`: the join of a comment (`WorkEffortCommEvent`) and `WorkEffortContent`.
- **Home & Auto's records are next,** in the same phase: `Asset`, `Facility`, `Container`, `Request` and `Chore`, of which a household's are
  private. Notes on them get the household as their writer's organization, which `householdScope` gives for work alone today, so that every
  user would find them.
- **Filter rows of its own.** Each entity gets one in each of the three sets, with `someRecordsOnly="Y"`. `RecordContent` has `joinOr="Y"` in two
  sets, so a part in its map would widen it, and `CommunicationEventRecord` and `EmailMessageRecord` have no row today. Without the mark a data
  document over them would count as held by organization. Today's rows hold beside it: a file with no organization is in no find of a member, and
  the services read it, so a spec asks them and not a find.
- **A note on a record of the list**, by three parts joined by *or*: its `noteWriterOrganizationPartyId` is empty; no `CommunicationEventRecord` of
  it names an entity of the list; one names a record that the person finds. A mail has no writer's organization, so a business's mail filed on a
  private record stays its own, and only the row that files it is hidden.
- **A comment on work** hangs on it by `WorkEffortCommEvent`, and on a person's own project it has no writer's organization (`RecordNotes.js`
  `householdScope` gives one for a household's work only). So `CommunicationEvent` gets one more row: no note (`isRecordNote`, read by its id) that
  a `WorkEffortCommEvent` puts on private work which the person does not find. `writerReader`, which answers changes by id, asks the same before its
  lines for an empty organization and for `systemAdmin()`.
- **The file of a comment** is a `RecordContent` row that names the `CommunicationEvent` (`log#RecordNote`). It is found by who finds that note, by
  the same condition on the note's id.
- **Views.** A view that has no alias of a field finds nothing, as [above](#whose-a-project-is). In four over `CommunicationEvent` the
  `communicationEventId` is another member's, so each gets an alias of the event's own with `default-select="false"`: `ForumPostSearch`,
  `ForumPostAppeal`, `CommunicationEventPartyPair` and `CommunicationEventPartyAndEvent`. The list of a contact's messages reads the first and the
  last, and would else show posts that it leaves out. A server with no household gets `{}`.
- **A person's own task in no project** is private by its mark ([above](#whose-a-project-is)), and its rows with it. A task that has none is as
  today, with its rows: an administrator with no organization finds both.

**What an app does to join:**

- its record entities in the list, each in the phase that makes it, since a filter that names an entity that is not there closes the find;
- the condition of its scope file for each, and for an entity that businesses have too, which of its records are private;
- its household as the writer's organization of notes on them;
- its own spec, as an administrator with no organization, over a comment with a file, a file, a tag, a follower and a filed mail.

Specs of PP2b: that list for a thing in a person's own project, for their own task in none, for a household's task and for a belonging, asked by an
administrator with no organization, by a colleague and by another member at home; a business's mail filed on a household's task is found by a
colleague, who finds no link; the rows and comments of a business's work, and of its project without an organization, are as before; the four views.

#### HK-CALENDAR

The contract that Home & Auto, School, Kitchen and Money build their layers on:

- **The row.** `CalendarProjection` gains the app of a layer, as the key that `HouseholdMemberApp` has, and *shown at first*. `PeopleMyShifts`,
  `PeopleMyInterviews` and `MaintenanceMyWork` get Y. A household's calendar lists the layers of HOME's apps, a business's the others. The page,
  `CalendarTui.xml`, `CalendarTools.js` (Assist), `Settings/Sync.xml` and CalDAV take the list from one function.
- **What is on** is kept apart for home and for work, and as what was turned on and what was turned off, as `WORK/CalendarRail.js` keeps calendars.
  A layer not yet chosen is as its *shown at first* says. The preference `CALENDAR_PROJECTIONS` goes away. The page shows every layer that is on;
  today it stops at 20 without a word.
- **The call.** `get#ProjectionObjects` takes `householdPartyId` and passes it to the owner, beside `checkOnly`, `start` and `end`. The owner goes by
  `mode()`, not by whether an id is given. In a household's request it answers for that household, and once what belongs to none; an id that is
  another's is refused. In HOME with no household it answers what belongs to none. With no mode, as from CalDAV, it enters each household of the
  person in turn and then HOME with none (`Access.js` `inHousehold`, with null).
- **`checkOnly`** answers whether the person has the app on: in that household; with no mode, in any; or, in none, by their grant of the app.
- **What belongs to no household**, as a person's own project, is answered once, not once for each household, and for somebody in none too.
- **A phone** gets only the layers that are on: CalDAV takes HOME's by the choice made at home, and BOSS's by the one at work. It calls each
  owner with no dates at each poll, so an owner has a window of its own (90 days back, a year ahead) and at most 1,000 events, the nearest
  first.
- **The fields.** `uid` of `[A-Za-z0-9@._:+-]` alone, as any other event is dropped without a word, and the same in every household. Title;
  start and end, or days, where the end of an all-day event is the day after its last. `lastModified` for a change in anything but uid,
  title, times and status, since the entity tag knows those only. The record's entity and id, from which `get#RecordLink` makes the address.
  No amounts.

### Stage 2: lists (PR1)

| Phase | Scope | Status |
| --- | --- | --- |
| PP6 | The app: root `HomeProjects.xml`, group and artifact group with an area of its own, `Apps.js`, capabilities (§1.1), `MoquiConf.xml`, menu (§1.2; Settings with PP15), help topics, routes, its row in `MountPolicy.js`. In no bundle until batch E is merged, since the cards lead to a page of PP8. `ironstone.home.ProjectServices` with `find#HomeProjects`, `create#HomeProject` (refused outside a request of HOME, where it would make a business's project), `get#Starts`. ProjectsHome, NewProject, QuickCreate; `HP-START` with the four starts of PR1 | |
| PP7 | `HP-LIST` in the framework: a check box in a row that sets a state in place, the add line that stays above the keyboard, and a pasted list read into lines and steps, in qvt and tui, with their documents. Commons' Tasks takes the check box | |
| PP8 | `get#ProjectPage`; ProjectDetail, ProjectToDo and AllToDo with their views (§6.1, §7), ItemDetail (§7.3), `complete#ThingWithSteps`, Undo (`HP-UNDO`, built in the core apps' P16); a thing to do in QuickCreate | |
| PP9 | ProjectAbout without costs, shopping and repairs, its stages as text until PP19, ProjectFiles, ProjectPeople for members, ProjectSettings, Chatter and RecordFiles (§6.2, §6.3). `set#ProjectAudience`, `finish#Project` and the states of a project; picture and color (§12.2); the topic `ProjectShared` | |
| PP10 | Around Projects: `HP-TODAY` with `get#ProjectTodayItems` and `act#TodayItem`; search and palette (`MM/service/mantle/search/HomeSearch.js`); BOSS's projects stay hidden in Commons' Tasks and HOME's own show there; leaving, taking a child's place and moving out (`PARTY/HouseholdLeaving.js`, the `leaving` services); a project in the demo household (`Demo.js`). `PrivateProjectWalk`, `TwoSuitesWalk` | |

### Stage 3: with others (PR2)

| Phase | Scope | Status |
| --- | --- | --- |
| PP11 | `HP-GUEST` (§4.3, §13) with `invite#ProjectGuest`, as [below](#guests-and-deletion): the kind *project*, `mayPutOn`, files, conversation, names, and the end. The app on from the first project to the last (`keepApp` of AP8, called also as a member becomes a guest). `ReunionWalk`, to which PP16 adds the days and PP18 a linked repair | |
| PP12 | `HP-DELETE` (§13), as [below](#guests-and-deletion): the date on the project, every reader, Bring back, the job after 30 days. `ChildProjectWalk` | |
| PP13 | Asking for help in a project, on `HS-HELP`, and `HP-OUTBOX` in an open page, on `HK-PAGEQUEUE` (§7.1, §7.2). Both are built with Chores (`impl-home-auto.md`). Mantle's owner service for `WorkEffort` (`define#WorkHelpOwner`) learns the things of a project: only who sees the project is asked or answers, anyone only where the whole household sees it, and a yes puts them on the thing | |
| PP14 | `HP-CALENDAR` on PP5; Print the list, and Export a project (§15) | |

#### Guests and deletion

PP11, beside the kind *project* in `HouseholdInvited.js`, `HouseholdGuests.js`, `HouseholdOutside.js` and `HouseholdThings.js`:

- **`mayPutOn`** refuses somebody of another household as it does somebody of an employer, since a household is an internal organization and
  its members have `PrtMember` to it. The accepted invitation is enough for both.
- **Files** go by being a guest on this project, not by `EXTERNAL_USER`: a cousin of another household and a friend with an account in BOSS do
  not hold it, and would get every file. `get#DriveAccess` gives a guest the chosen ones alone.
- **Conversation.** `Households.js` `guestTasks` and `guestNotes`, `RecordNotes.js` `guestReads` and the filter `MANTLE_USER_ORG_NoteWriter` let a
  guest read comments on tasks given to them. They get the project's conversation and the comments on its things.
- **Names.** People and Who list for a guest those with a row alone. Members who take part without one are not named to them.
- **The end.** The guest's row has the earlier of two last days, the project's and their place's, and moves with either. When the place is ended, the
  service ends their row on the project and on its things in the same transaction, on a person's own project too. `HouseholdGuests.js` finds
  a task's household by `householdOf`, which is none for a project's things, so it learns them. When an owner leaves the household, the
  guests it had invited to their projects end as well.

PP12: one spec asks each of these for a deleted project and a thing in it:

- the lists and filters; `get#RecordLinkInfo`; `get#FullCalendarData`; CalDAV's tasks and events; the calendar layer; Today, reminders and notices;
  the search index; git and Smithy; the space of its pages (`WikiSpaceUser`); files by path. A repeating thing makes no next one.
- **Bring back** is in ProjectsHome, under the finished projects, for who runs it and who deleted it, on a household's project while they
  live there; there a holder of `PROJECT_MANAGE` too. An owner who leaves takes their own along. With the owner's account deleted, the job
  removes a deleted project of their own at once.
- The job clears the links other records have to the project. Each app that adds such a link adds its own clearing, listed in `Apps.js` as
  `leaving` is: Home & Auto's repairs with PP18, School's with SP11. Money's links and Kitchen's shares need none: each shows its record only
  while it is there.

### Stage 4: trips and saved starts (PR3)

| Phase | Scope | Status |
| --- | --- | --- |
| PP15 | `HP-SHIFT` with `move#ProjectDates`, saved starts with `save#Start`, ProjectsSettings, and the other four starts (§5.3, §8.3) | |
| PP16 | `HP-DAYS` (§8.1): `get#ProjectDays`, ProjectDays and AddToDay, each event made by `create#Event` with `rootWorkEffortId` beside the link, so that all rules for a project's things reach it; who may read and change it, the day in Today, Print the days, the `.ics` file. The option Days | |
| PP17 | `HP-PLACE` (§8.2): `WorkEffort.geoPointId`, the map adapter, LocalMap from a day and a thing, the map in About. `TripWalk` | |

### Stage 5: hand-offs and options (PR4, PR5)

| Phase | Scope | Status |
| --- | --- | --- |
| PP18 | Repairs on both sides: the box in About, "Make this a project" and the project on a repair in Home & Auto, over `MaintenanceWorkOrder.projectWorkEffortId`. PickProject answers `{workEffortId, workEffortName}` to the screen that opened it, and writes a link only when asked to; Home & Auto and School store it themselves. Links also takes rows from a service of each app, listed in one place as `leaving` is in `Apps.js`, each answering for this viewer: School's shows a row only to who may see the learning item. A task that becomes a project (a new one, to which its steps, files and conversation move; the task ends with a link to it) or moves into one (§9, §11); one whose purpose is in `EngTaskOwnService` is refused | |
| PP19 | The option Plan: ProjectPlan and StageDetail (§10.1), with `Timeline.qvue` taught to take its mode and path from its mount, and `ScreenMount` in both screens. In StageDetail, beside what §3.3 leaves out: the link of the project's key to Roadmap, the links to `//Projects`, the cards of hours, remaining hours and points, the words Begin, Reach, Close and "milestone", and the id in "not available". Its transitions `decideGate`, `saveShare`, `invoiceMilestone` and `saveDeliverable` stay reachable, so their services refuse a household's and a person's project; `decideGate` asks for `PROJECT_CLIENT` as the account's own today | |
| PP20 | The option Notes: ProjectNotes (§10.2). What `PARTY/HouseholdPages.js` knows becomes a list of kinds of spaces, each saying which spaces this request knows, a guest's by a row of their own (`shared` answers a guest none); School's SP19 adds two kinds. `HomeSearch.js` `spaces` and `pageSpaces`, and `limitBoards`, keep the spaces of HOME's projects out of BOSS's Knowledge, as they do the household's | |
| PP21 | The option Code: ProjectCode of HOME's own, and CodeScreens from BOSS (§10.3). Their links to `//Projects/Code` (`MergeRequests.xml`), to a work item (`CommitDetail.xml`) and to GitAccess (`RepositoryDetail.xml`). BOSS's lists of repositories leave out those of HOME's projects. Smithy's issues are not reached from HOME: `SmithyIssues.js` makes their projects as rows, which would get the mark and no owner. No SSH key for a child: `create#UserSshKey` of the framework and Smithy's `add#SshKey` refuse a guarded account (`GUARDED_ACCOUNT`), beside the hidden button. `PlainWordsWalk`, and the clone in `PrivateProjectWalk` | |
| PP22 | The terminal twins checked, words in mr-l10n (Spanish, Chinese), `docs/security/Attack-Surface-Apps-HOME.md` and BOSS's, README and release notes, `plans/Testing-Needed.md`, and the full run with its fixes | |

A screen's terminal twin comes with the screen.

## 3. Order

The phases of a batch touch different files and need nothing of each other. A batch starts when the one before it is reviewed and its
findings are fixed.

| Batch | Worker 1 | Worker 2 | Worker 3 | State |
| --- | --- | --- | --- | --- |
| A | PP1 | PP5 | PP7 | |
| B | PP1b, then PP2 | | | |
| C | PP3 | PP4 | PP2b | |
| D | PP6 | | | |
| E | PP8 | PP9 | | |
| F | PP10 | | | |
| G | PP11 | PP13 | | |
| H | PP12 | PP14 | | |
| I | PP15 | PP16 | | |
| J | PP17 | PP18 | | |
| K | PP19 | PP20 | | |
| L | PP21 | | | |
| M | PP22 | | | with the full run |

PP4 follows PP2, since both change `WorkItemCreate.js`, `WorkItemServices.xml` and `ProjectActivity.js`. PP2b follows PP1 and PP2, whose conditions
it asks, and comes before PP8 and PP9, which first show comments and files. Its files are `PrivateRecords.js`, `RecordNotes.js`,
`MM/data/10-seed/01OrganizationFilterSets.xml` and the views over messages; PP3's `writeMap` is in `15-seed-initial`.

**Against the other plans.** Home & Auto changes some of the same files. [Its table](impl-home-auto.md#3-order) has the order and what both change:
AP6 before PP5; AP3 and AP18 before PP3; AP8, AP9 and AP15 before PP6; AP12 and AP20 before PP10; AP12 before PP11; AP1 and AP2 before PP13; AP20
before PP18; and PP5 before AP29. Four pairs more change one file and are not in work at the same time, in either order: AP3 with PP1 and PP1b
(`WorkScope.js`, `get#MyTasks`), AP13 with PP1b (`get#RecordLinkInfo`), AP7 with PP2 (`get#TaskAccess`), AP6 with PP2 (`get#TaskObjectTags`). PP5
can wait for AP6 without holding the others. PP1 and PP1b come before School's SP2: both change `Households.js` `here` and `limitWork`, the filter
rows for work and `get#RecordLinkInfo`. PP2b comes after AP3 and AP13, whose filter rows and records it builds on, and before School's SP2b, Kitchen's
KP13 and Money's BP1 and BP4.

In batch E, PP8 makes `ProjectDetail.xml` with all its tabs named, and PP9 fills its own. PP9's `finish#Project` uses PP8's
`complete#ThingWithSteps`, so its closing step is joined after both.

To be tried first in their phase, as they could change its shape:

- **PP1:** the condition in the filter of every find of work, measured with 5,000 projects and 100,000 things. If the look at the root project is
  too slow, what is under it gets a field of its own that follows the root, as its organization does.
- **PP2:** the callers that take "has a role on it" for "works in it" ([FR5](#5-findings)). If BOSS's specs show that a watcher needs more
  than reading and talking, that is a question for the user before the batch ends.
- **PP2b:** the filter of comments. It is on every find of a message on the server, with one more row for notes on work, so both are measured in
  BOSS's Chatter and mail first. If they cost too much, notes on private records get a mark of their own, which one plain condition leaves out.
- **PP7:** the add line over a phone's keyboard, in the browser and in the apps.
- **PP11:** files for guests by path. The refusal of `EXTERNAL_USER` in `get#DriveAccess` stands after the other rules, so that no share passes it. If
  the rule for a guest on the project is not clean there, they get the chosen files by a service of the project, as Media has one address for
  bytes, and nothing by path.
- **PP19:** `Timeline.qvue` under another path. If it takes more than the mode, the path and the hidden parts, Plan stays with BOSS's
  component for the bars and a page of HOME's around it.

## 4. Decisions

The user's decisions that apply are in design [§18](design-projects.md#18-decided): one household ledger, Chores as its own app, and
`Watcher` read only in BOSS as well. Of December 31, 2026: a person's own task is as private as their project; a child may ask somebody of a trusted
household into a project of their own, as into an album (PP11); a child may turn on Code and push, in the database only, with no SSH key, no hook
and nothing that runs on the server (PP21); a raise of a test budget is asked for each time, with the measured share. The plan's own:

- **A person's own project has a mark, made with it and never changed** ([above](#whose-a-project-is)). An owner says too little: a business's project
  without an organization can get a person as its owner, and one's own can lose its. One place writes the mark for every creator, and
  a load keeps it. A call outside HOME makes none, which `PROJECT_OWN` does not allow.
- **A phone gets the calendar layers that are on, and no others.** BOSS's three layers are on at first, so phones keep them until turned off.
- **Nothing changes in BOSS for the roles of clients and vendors.** The answers that differ today go on differing.
- **`memberProjectIds` keeps its meaning.** It answers the projects that someone has any role on, which lists "My projects" need. A new list
  answers those one works in, and the checks of writing move to it one by one.
- **"Read only" for a watcher covers what a project's rows open elsewhere:** pushing code, editing the project's pages, logging time and
  moving things. They may still talk in the conversation and follow. This is how the plan reads the user's decision.
- **What a person may do with a project is asked in one place** (`get#VisibleProjectInfo` and `get#ProjectAccess`). HOME's services call
  Mantle's and add no rule. Each service that writes checks for itself, since a `writeMap` only widens (FM34 of [Media](impl-media.md#5-findings)).
- **A place in a project is like a place in a chat room.** It counts for that project alone, and opens nothing else between a child and a
  guest there.
- **A project's things are not offered in Commons.** One that is given to a person is in Today and AllToDo, and opens in Projects.
- **The Code tab is HOME's own small screen.** BOSS's depends on its project page and offers every repository a person can see.
- **What HOME hides in a mounted screen of BOSS is asked by that screen**, so BOSS shows what it did. No copy of a BOSS screen is made.
- **Joins with later apps are built by those apps**, on both sides ([Later](#6-later)).

### Assumed until the user answers

The open questions of design [§19](design-projects.md#19-open), with the recommended answers this plan goes by.

| Question | Assumed | Needed by | If different |
| --- | --- | --- | --- |
| May everyone in the household change any household project? | Yes, with a setting for "only the people on it" | PP2 | `WstOrgTakesPart` is not set at first; the rule stays |
| Should a new project ask who it is for? | Yes, filled in as in §5.2 | PP6 | NewProject loses a question |
| May a child start a household project? | Yes | PP6 | `PROJECT_ADD` becomes `add` in the child's bundle |
| May an organizer delete a household project that others work in? | Yes, after the dialog names them, with 30 days to bring it back | PP12 | The one who started it is asked for |
| Is a page for guests without an account wanted? | No | PP11 | A public page with limits of its own, as a phase after PP16 |
| Do Home improvement and Trip turn Costs on? | Yes. Nothing shows until Money is there | PP6 | One word in two files |
| Should Days be in the first slice? | No | PP6 | PP16 moves before PP10 |
| A raise of `test/budget` of mr-home, mr-mantle and mr-boss by the measured share | To be asked for | the end of stage 1 | Older specs are trimmed, or checks move to acceptance |

## 5. Findings

Of the review of the design against the code, December 31, 2026, and from FR31 on of the review of this plan. The design is corrected in each.

| # | The design said | The code | Now |
| --- | --- | --- | --- |
| FR1 | Nothing of HOME is built; every need is proposed | `HP-UNDO` (`WORK/WorkUndo.js`), `HP-NOTICE` (`WorkNotices.js`), most of `HP-FIND` and `HP-PAGE`, and all it uses of `HC-` are built, some in another shape | The introduction and §17 say what is left |
| FR2 | A person's own project shows at home only | `get#VisibleProjectInfo` and `WorkScope.js` go by `households.here()`: work of no organization is in both suites. A private project would be listed in BOSS for its own people, and a business's project without an organization in HOME | §4.1, by the mark; PP1 |
| FR3 | Nothing | The filter `MPC_HOME_WorkEffort` keeps work of a household's organization out of every filtered find of a business, an administrator's too. What gets through is a read with filters or authorization off, and a person's own project, which has no organization. For an administrator with no organization selected `allProjects` is true, and about 120 lines read it: some skip a check, and others take it as a right, so it cannot turn false | PP1, PP1b, before HOME stores one |
| FR4 | `PROJECT_MANAGE` manages every project its holder sees | It is read by `ec.user.hasPermission` in `get#ProjectAccess` (`WORK/ProjectServices.xml`) and in 15 places more, four of them in Mantle. At home a business's grant would count, and the household's would not. Where `Access.js` `holds` is asked, as in `get#TaskAccess`, it answers for the household in use and not for the project's ([FR32](#5-findings)) | PP2 |
| FR5 | Any role lets a person change a project, `Watcher` too | So it is, and `memberProjectIds` is taken for "works in it" in 16 places beside `get#ProjectAccess`, though some only list "my projects": 4 in Mantle (`AreaFilters.js`, `TimeServices.xml`, `RequestScope.js`, the request for a milestone's approval), 11 in BOSS (`WorkItemCreate.js` `mayAdd`, `WorkItemServices.xml`, `PlanningServices.xml`, `CodeServices.xml`, `ProjectServices.xml`, `TimeServices.xml`, Commons' `TaskServices.xml`), one in Marble. `get#TaskAccess` reads the rows itself and leaves out the four roles of a client, which `get#ProjectAccess` counts | A list of its own; PP2 |
| FR6 | Taking part allows pushing, looking on allows reading | `check#GitRepositoryAuthz` and Smithy's `projectRank` read the rows themselves: each role but a client's may push, a watcher's too, and a member without a row may not even read | PP2 |
| FR7 | `sync#ProjectDocsSpaceUsers` keeps the pages' people in step | It gives everyone with a row, a client's and a vendor's roles aside, the right to change pages, and knows accounts by rows alone | PP2, and PP20 for the household |
| FR8 | Whoever takes part may change an event of the project | `check#EventAccess` knows the organizer, the people on it and its calendars, not the project. `get#FullCalendarData` gives a project's events to those with a row on it. `WorkAccess.js` `requireChange` does let the team, so two answers differ | PP2 for reading, PP16 for changing |
| FR9 | After a guest's last day everything is refused | An item stays visible and changeable to who made it or has a part in it, also when they are off the project (`get#TaskAccess`, `WorkAccess.js` `sees`, `WorkScope.js`) | In HOME's projects through the project alone; PP1b for `get#RecordLinkInfo`, PP2 |
| FR10 | Nobody is told that somebody finished something | `WorkNotices.js` is quiet by the record's organization. A person's own project has none, so a parent is told as a child finishes something in the parent's project | Quiet too; PP1b |
| FR11 | A part in a project opens it | Since P28 a part given by somebody apart from a child does not reach the child (`WorkGiven.js`). `get#VisibleProjectInfo` does not ask, so a project would be the way around. `get#RecordLinkInfo`, git and Smithy do not either | PP1b |
| FR12 | `requireProjectCreate` and `writeMap` ask for `PROJECT_MANAGE` | They do. `create#ProjectTemplate` copies people and files always, where `clone#Project` has a flag for each | Saved starts use `clone#Project`; PP3, PP15 |
| FR13 | The people on a household's project are the household's or its guests | Nothing asks: `HouseholdTasks.js` has rules for tasks of no project only (noted by [the core apps' build](impl-core-apps.md)) | PP3 |
| FR14 | A person's own task moves into a household project | `HouseholdTasks.js` `guard` refuses it with `AUDIENCE_FIXED` | Allowed for a project, when confirmed; PP3, used in PP18 |
| FR15 | `mayPutOn` and `PartyReach` refuse a cousin or a friend | `PartyReach.js` answers the household's guests already. `ProjectPeople.js` `mayPutOn` refuses who belongs to another organization, an employer or another household | Only the second changes; PP11 |
| FR16 | An invitation names the project | `PARTY/HouseholdInvited.js` has the kinds room, drive, calendar, event, task, library and collection. What a guest reaches, what is shared outside and what ends with a place have lists of their own | PP11 |
| FR17 | About 150 lines have BOSS's path | 151 in 40 files. About 50 of them are in what HOME calls or mounts: `WorkItemCreate.js`, `WorkItemFind.js`, `WorkItemPage.js`, `WorkItemServices.xml`, `ProjectServices.xml`, `PlanningServices.xml`, `CodeServices.xml` and `ProjectActivity.js` of BOSS's Projects, one line each for chatter and for calls (`MB/service/ironstone/shared`), and `WorkItemDetail/Development.xml`, `MilestoneDetail.xml`, `Timeline.xml`, `Code/MergeRequests.xml` | PP4 for the services and Development; the other three screens in PP19 and PP21 |
| FR18 | A link to a project's thing opens in HOME | `RecordRoutes.js` knows a task and an event, and no project or stage; a thing of a project would open under Commons. `AppPaths.js` has no page of Projects | PP4, PP6 |
| FR19 | Rows of `CONTEXTS` are registered by a component | They are written in `WorkItemContexts.js`, with one for `HomeCommons`. A row with the rule `projects` gets BOSS's addresses and facts (`WorkItemPage.js` `pageUrl`, `FACTS`) | The row stays in the file, and both follow it; PP4 |
| FR20 | `mountPolicy` leaves parts out of the mounted screens | A part is left out only where the screen asks `ScreenMount.js`. No screen under `MB/screen/Projects` does | With each option; PP19, PP21 |
| FR21 | Timeline mounts as it is | It draws work items only under a path with `ProjectDetail` or `Timeline`, falls back to BOSS's address and offers the portfolio (`Timeline.qvue` `resourceMode`, `ownPath`). `Timeline.xml` links to BOSS's twin for the terminal | PP19 |
| FR22 | BOSS's Code tab is mounted | It reads `recordFound`, `canManage` and `clientUser` from its parent, and Link offers every repository of `find#GitRepositories`, a business's too | A small screen of HOME's own; PP21 |
| FR23 | BOSS's Knowledge shows a project's pages | In a household's request `HouseholdPages.js` knows the household's space and one's notes alone, and refuses all others | PP20 |
| FR24 | `HK-CALENDAR`: today every row whose owner admits the user is listed | In a household's request there is none (`CalendarServices.xml` `get#CalendarSetup`, `get#CalendarEvents`). What is chosen is one list for both suites, of what is on, saved from what the page shows: saving at home would clear the choices at work, and a later layer that shows at first would stay off | [Above](#hk-calendar); PP5 |
| FR25 | `define#ProjectionOwner` gains the household | It takes `checkOnly`, `start` and `end` alone, and CalDAV enters no household for an owner | PP5 |
| FR26 | Search finds projects from the existing documents | `HomeSearch.js` has four kinds, without `MantleProject`. A task is found by its owner, its people or its household, so not by who takes part in somebody's own project | PP10 |
| FR27 | Leaving ends a person's rows on projects | `HouseholdLeaving.js` ends the assignments of open tasks, in projects too, but no row on a project. A person's project that is open to the household stays open | PP10 |
| FR28 | A business project's address under HOME says where to open it | In a household's request the services do not know a business's records, and each page of HOME says "not available" | §13 says so |
| FR29 | Undo for ten seconds; `HP-UNDO` is a need | `undo#TaskStatus` takes back within ten minutes. Commons' Tasks offers it above the list after a tick | §7.1. The time the button shows is the page's |
| FR30 | LocalMap comes with `HP-PLACE`; events are in the viewer's zone | LocalMap is under every root of HOME. Only an event that repeats has a zone | §8.2, §8.3; PP17 adds the adapter and the field |
| FR31 | A project with no organization that a person owns is that person's | `create#Project` stores no owner for a project made without one, and `takesOwner` lets a manager become it, or clear it. A client can be a person | A mark; PP1 |
| FR32 | Someone let into a person's project does not manage it for holding `PROJECT_MANAGE` | Sam opens their own project to the household to look on. `holds` answers for the household in use, so Carol, who organizes, would manage it in every place that asks `holds` and sees the project | `managesProject`; PP2 |
| FR33 | Whoever asks by an id gets the rule of the project | `get#RecordLinkInfo` answers yes to a system administrator for what has no household as its organization, and to an owner or a part before it asks about trust | PP1b |
| FR34 | An account that is only a guest sees no project file until `HP-GUEST` is built | A guest who has a household or a business of their own does not hold `EXTERNAL_USER`, and would see all | §4.3; PP11 |
| FR35 | Ended guests keep nothing | On a person's own project nothing follows the place in the household, and the end of a place skips a project's things | §4.3; PP11 |
| FR36 | About links a School course | The link is on the learning item alone ([School §10.6](design-school.md)) | A row of School's service; §5.4, §6.2, PP18 |
| FR37 | The wiki learns the spaces of HOME's projects | BOSS's Knowledge leaves out the household's space alone, so it would list and search a project's for who has a row on it | §10.2; PP20 |
| FR38 | Deleted is gone from every list | Records are also reached past the lists: by id, on a phone, in the index, by git, by path | §13; PP12 |
| FR39 | Rows on a private project are as private as it | Its files, tags, followers and filed mail are rows that name it and are found by organization or by no rule (`MM/test/OrganizationRuleReasons.js`); `RecordFollower` has none in the third set. A comment on it has no writer's organization, so every filter lets it through. An administrator with no organization finds them all | [Above](#rows-that-name-a-private-record); PP2b |
| FR40 | Nothing | The file of a comment names the comment and no organization (`log#RecordNote`) | Found as the comment is; PP2b |
| FR41 | Nothing | `link#CommunicationEventRecord` files mail too, so a rule by the event's id alone would hide a business's own mail. Four views have no alias of that id | Three parts, and the aliases; PP2b |
| FR42 | Nothing | At home a tag names the household in use, so members find one on somebody's own project | The rule asks `WorkScope.js` in the organization sets; PP2b |
| FR43 | A person's own work is theirs alone | An administrator with no organization finds a person's own task in no project, by §3.8 and its spec | The user's answer: the mark on such a task too; PP1, PP1b, PP2b |

What held up: menu entries by an expression, one setting for whether members take part, the `Default` flow with its moves, and
`WevGeneral` with the household as a party to open a person's project. `WevAllUsers` would open such a project to everybody on the server, so
HOME never writes it.

## 6. Later

| What | Built by, or why it waits |
| --- | --- |
| Costs in About, Record spending on a project and a thing (§9) | Money, with `RecordSpending` |
| Shopping in About, Add to shopping list (§9) | Kitchen (KP11) |
| A learning item linked to a project (§11), `SchoolLinkWalk` | School |
| A project page under School, for a child with School and no Projects (§11) | Open: no plan has it yet |
| `RenovationWalk` | Money, the last app it needs. PP18 has a spec for its repair |
| Handing one's own project over to another person | In no design. The other can make a copy |
| A person's own events kept from an administrator with no organization | They name no organization either, so they stay in view, as core §3.8 has it. The user's answer was for tasks |
| `HP-TIME`, the option Time (§10.4) | It changes timesheets, approval, payroll and billing. Nobody asked for it yet |
| `HP-ZONE`, times in another zone | It changes the calendar, ICS and CalDAV. The dialog says whose zone the times are in |
| `HP-OUTBOX` after a restart of the apps, and lists without a connection | `HK-APPOFFLINE`: what waits by Kitchen's operations (KP10), the lists by [the plan for the apps offline](impl-app-offline.md) |
| Changes seen as others make them | `HK-LIVE` is there from Kitchen's KP3; no phase adds the follower here yet. Until then a list is as fresh as the page |
| Import from another tool (§15) | BOSS's wizard needs HOME's fields and words first |
| A person's projects in "My data" and the household's in its archive (core [§15](design-core-apps.md#15-documents-imports-and-exports)) | Neither archive is built. PP14's export of a project is the part it will take |

## 7. Verification

- A phase: its focused specs (`./moq test <component> --nobuild --spec <Name>`, `./moq test-client <component> --serve --spec <Name>`) and
  `moqui lint --screens`.
- PP1, PP1b, PP2, PP2b and PP3 run Mantle's `WorkTaskAccess`, `WorkProjectClients`, `HouseholdToday` and `RecordLinks`, and BOSS's `ProjectsAccess`,
  `Projects`, `ProjectDetail`, `WorkItems`, `WorkItemLinks`, `WorkItemNotices`, `ProjectsClientWork`, `NewProject` and `Code`. Of these
  `WorkTaskAccess`, `WorkProjectClients`, `ProjectsClientWork` and `WorkItemLinks` have a watcher in them, and are read before they are changed.
  PP2b also runs Mantle's `SharedRecordNotes`, `HouseholdAdminView`, `OrganizationRules`, `ClosedViews`, `Mailboxes` and `MailingLists`, BOSS's
  `Shared/Chatter`, `InboxMailboxes` and `ChatterMail`, and Marble's `ViewFilterAliases`.
- PP5 runs BOSS's `Commons/Calendar` and `CalendarTools`, which set `CALENDAR_PROJECTIONS` and change with it, `CalendarRail`,
  and HOME's `HomeCalendarFiles`, which says today that there is no layer.
- PP6 adds the app to what `HouseholdAccess`, `HomeMounts` and `HomeSuite` check of every app.
- The scenarios of design [§16](design-projects.md#16-delivery-and-acceptance) are acceptance walks in `test/acceptance/`, each run alone
  when it is written, in the phase that names it.
- The pages are looked at in a running server as Bob, Carol, Sam and a guest, at 1280 and 390 px, and BOSS's Projects as Bob beside them.
- What needs a real phone (the add line over the keyboard, a drag of a day, ticking with no signal in the apps, the places on a map) and a
  real calendar app goes into mr-moqui's `plans/Testing-Needed.md`.
