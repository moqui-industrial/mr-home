# IronStone HOME — Projects design

December 31, 2026 — checked against the code and corrected. [Its implementation plan](impl-projects.md) has the phases,
what is built, and the findings of that check (FR1 to FR43). The open questions of [§19](#19-open) are still the user's.

Projects is for anything with more than one step that people want to keep in one place: a kitchen renovation, a trip, a
birthday party, a science fair entry, a vegetable garden, a model railway. An adult plans one with others, a child runs
one alone, and a relative joins one without joining the household. Most projects here are a list of ten things to do and
a few photos, so that is what the first screen shows. BOSS Projects and Mantle are the engine underneath. HOME leaves
out their business side, and a few of their tools can be turned on for one project.

**Inputs:** [initial design §3.3](initial-design.md#33-projects-and-personal-tasks) (scope),
[§1.1](initial-design.md#11-design-guideline-child-autonomy-enablement-and-safety) (children),
[§4](initial-design.md#4-accounts-organizations-and-sharing) (accounts and sharing),
[§7](initial-design.md#7-delivery-proposal) (stage H2a); [core apps design](design-core-apps.md) for the shell, Today,
household mode, access and audiences; BOSS [Projects design](../../mr-boss/plan/design-projects.md) and its
[as-built record](../../mr-boss/plan/impl-projects.md), the screens in
[`mr-boss/screen/Projects`](../../mr-boss/screen/Projects.xml) and the services in `mr-boss/service/ironstone/projects`;
Mantle [`entity/work`](../../mr-mantle/entity/work/EffortEntities.xml) and `service/mantle/work`; seven reference apps
([§14](#14-what-the-references-show)).

**Sections:** [1 Shell](#1-shell) · [2 Screens](#2-screens) · [3 What is reused](#3-what-is-reused) ·
[4 Whose project it is](#4-whose-project-it-is) · [5 Starting a project](#5-starting-a-project) ·
[6 The project page](#6-the-project-page) · [7 Things to do](#7-things-to-do) ·
[8 Trips and events](#8-trips-and-events) · [9 Costs, shopping and repairs](#9-costs-shopping-and-repairs) ·
[10 Options](#10-options-plan-notes-code-time) · [11 Tasks, chores and School](#11-tasks-chores-and-school) ·
[12 Records and rules](#12-records-and-rules) · [13 Children, privacy and access](#13-children-privacy-and-access) ·
[14 What the references show](#14-what-the-references-show) ·
[15 Documents, imports and exports](#15-documents-imports-and-exports) ·
[16 Delivery and acceptance](#16-delivery-and-acceptance) · [17 Framework and data needs](#17-framework-and-data-needs)
· [18 Decided](#18-decided) · [19 Open](#19-open)

**What exists and what does not.** HOME's core apps and Media are built, and with them household mode, scoped
capabilities, audiences, guests, links by app, mounts with HOME's words, and Today. Of the needs here `HP-UNDO` is built,
`HP-NOTICE` for the household's records, `HP-FIND` for tasks and events, and most of `HP-PAGE`. Nothing of the app itself is
there: its screens, `ironstone.home.ProjectServices` and the other needs are proposed. An entity, service or screen of
Mantle, BOSS or the framework named here is in the source on the date above, unless the text says proposed.

**Words on the screen.** Project, thing to do (a work item), step (a sub-item), stage (a milestone), people, notes,
files. The states of a thing to do are To do, Working on it, Done and Skipped, with Needs help beside them. The screens
never say work item, assignee, resource, client, health, sprint or budget cap.

## 1. Shell

### 1.1 Root, group and capabilities

Root `mr-home/screen/HomeProjects.xml`, route `HomeProjects`, icon `sym_o_assignment`, menu title "Projects", artifact
and user group `HOME_PROJECTS`. The root grant opens navigation only. Its artifact group has its own authorization area,
never BOSS's `PROJECTS`: a full grant in that area makes its holder an administrator of every organization's projects
(`areaAdmin("PROJECTS")` in [Access.js](../../mr-mantle/service/mantle/Access.js)).

Taking part in a project comes from being on it ([§4](#4-whose-project-it-is)), not from a capability. These say who may
start and look after projects. Each is granted for one household (`HC-SCOPE`). `yes`: in the starting bundle; `add`: an
organizer can add it; `no`: not for that kind of person.

| Capability | Lets the person | Organizer | Member | Child | Guest |
| --- | --- | --- | --- | --- | --- |
| `HOME_PROJECTS` (root) | Open Projects | yes | yes | yes | turned on with their first project |
| `PROJECT_OWN` (proposed) | Start projects of their own, which belong to them and not to the household | yes | yes | yes | no |
| `PROJECT_ADD` (proposed) | Start a project of the household | yes | yes | yes | no |
| `PROJECT_MANAGE` (existing) | Look after every project of the household: people, settings, putting away | yes | add | no | no |
| `HOUSEHOLD_GUEST_INVITE` ([core §1.2](design-core-apps.md#12-capabilities-of-the-core-apps-by-starting-bundle)) | Invite a guest to a project they run | yes | yes | add | no |

`PROJECT_MANAGE` for a household reaches the household's projects only. It does not open a project that a member or a
child keeps to themselves, and someone let into such a project does not manage it for holding it (`HP-ROLES`; today
Mantle makes its holder a manager of every project they see, and reads it as the account's own permission: one held for a
business would count at home, and one held for the household counts for nothing). `PROJECT_VIEW_ALL` and `PROJECT_CLIENT` are never granted
in HOME: the first shows every project of an organization whatever its audience, and the second makes the account a
client contact in every app.

### 1.2 Menu and landing page

- Projects — `HomeProjects/Home`, the landing page
- To do — `HomeProjects/ToDo`, my things to do in all projects
- Settings — `HomeProjects/Settings`: my starts, and the household's for someone who looks after projects

Three entries are enough. Code, time and plans are inside the projects that use them.

### 1.3 What it contributes to HOME

| To | Contribution |
| --- | --- |
| Today | Things given to the person are in Today already, as Mantle's own tasks (`work/HouseholdToday.js`), which leaves the things of a project that nobody has to this app. The Projects source (`HP-TODAY`) adds things nobody has taken that are due today in projects the person takes part in, and today's day plan of a trip |
| Calendar | A read-only layer **Projects**, off until chosen: due things, stages, and trip days of the person's projects (`HP-CALENDAR`) |
| Quick create (`+`) | Project; Thing to do, with the project of the page already filled in |
| Search and palette | Projects and things to do, from the existing search documents `MantleProject` and `MantleTask`, opened in HOME. At home a search knows four kinds and finds a task by who owns it or is on it, so the kind Project and the things of the projects one sees are added (`search/HomeSearch.js`) |
| Notification topics | `ProjectShared` (proposed: you were added to a project), the existing `WorkItemAssigned` when someone else gives the person something, `WorkHelpAsked` and `WorkHelpAnswered` of `HS-HELP`. Those who chose Follow are told of messages, new files and moved dates |
| Shell record panels | Chatter and RecordFiles on a project and on a thing to do |
| For other apps | The dialog `HomeProjects/PickProject`, to put a record in a project |

Nobody is told that someone finished, skipped or is late with something, followers included. `HP-NOTICE` keeps that for the
work of a household. A person's own project has no organization, and there Mantle still tells the owner, reporter, assignees and
followers of every change on the topic `WorkItemChanged`: a parent would hear when a child finishes something in the
parent's project. The rule is extended to people's own projects. There is no list of who did how much.

## 2. Screens

Paths are under `HomeProjects/`. "BOSS" in **Reused** is a screen of mr-boss mounted here ([§3](#3-what-is-reused)).

| Screen | Path | Archetype | Impl | Purpose | Main record | Reused | Roles | Scope | Context |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ProjectsHome | `Home` | landing | xml | My projects as cards, and starting one | `WorkEffort` (`WetProject`) | own | app | first | list find parameters |
| NewProject | `NewProject` | dialog | xml | Choose a start, name it, say who sees it | `WorkEffort` | own | `PROJECT_OWN` or `PROJECT_ADD` | first | none |
| AllToDo | `ToDo` | list | xml | My things to do in all projects | `WorkEffort` (`WetTask`) | own | app | first | `WorkEffort rows` |
| ProjectDetail | `ProjectDetail` | detail | xml | One project: its name, state, people and tabs | `WorkEffort` | own | who sees it | first | `WorkEffort workEffortId` |
| ProjectToDo | `ProjectDetail/ToDo` | list | xml | The things to do, as a list, board or calendar | `WorkEffort` (`WetTask`) | own | who sees it | first | inherits; `WorkEffort rows` |
| ProjectDays | `ProjectDetail/Days` | list | xml | A trip or event, day by day | `WorkEffort` (`WetEvent`) | own | who sees it | next | inherits |
| ProjectAbout | `ProjectDetail/About` | detail | xml | What it is for, stages, costs, links, conversation | `WorkEffort` | own | who sees it | first | inherits |
| ProjectFiles | `ProjectDetail/Files` | panel | xml | Its files and photos | `WorkEffortContent` | BOSS `ProjectDetail/Files` | who sees it | first | inherits |
| ProjectPeople | `ProjectDetail/People` | detail | xml | Who sees it, who takes part, guests | `WorkEffortParty` | own | who sees it | first | inherits |
| ProjectNotes | `ProjectDetail/Notes` | editor | qvue | Pages of notes, with the option Notes | `WikiPage` | BOSS `Commons/Knowledge`, as BOSS's Docs tab mounts it, after its services know a project's space at home | who sees it | next | inherits; page |
| ProjectPlan | `ProjectDetail/Plan` | calendar | qvue | Bars over time with stages, with the option Plan | `WorkEffort` | BOSS `WorkItems/Timeline`, once it takes its mode and path from its mount | who sees it | next | inherits |
| ProjectCode | `ProjectDetail/Code` | detail | xml | Its repositories, with the option Code | `WorkEffortGitRepository` | own, over BOSS's `CodeServices.get#ProjectCode` | who sees it | next | inherits |
| ProjectSettings | `ProjectDetail/Settings` | settings | xml | Name, picture, options, keep as a start, put away, delete | `WorkEffort`, `ProjectProfile` | own | who runs it | first | inherits |
| ItemDetail | `Items/ItemDetail` | detail | xml | One thing to do | `WorkEffort` (`WetTask`) | BOSS `Shared/WorkItemDetail` | who sees it | first | `WorkEffort workEffortId` |
| StageDetail | `Stages/StageDetail` | detail | xml | One stage and what belongs to it | `WorkEffort` (`WetMilestone`) | BOSS `Projects/MilestoneDetail` | who sees it | next | `WorkEffort workEffortId` |
| CodeScreens | `Code/...` | detail | xml, qvue | One repository, its commits and merge requests | `GitRepository` | BOSS `Projects/Code/*` | who may use the repository | next | repository |
| QuickCreate | `QuickCreate` | dialog | xml | A project or a thing to do in one step | `WorkEffort` | own | app | first | the shell's record |
| PickProject | `PickProject` | dialog | xml | Put a record of another app in a project | `WorkEffort` | own | takes part in one | next | the caller's record |
| ProjectsSettings | `Settings` | settings | xml | My saved starts and the household's | `WorkEffort` (`isTemplate`) | own | app | next | none |
| Chatter, RecordFiles | `Chatter`, `RecordFiles` | panel | qvue | Conversation and files of a record | the shell's record | BOSS `Shared/Chatter`, `Shared/RecordFiles` | the record's own check | first | the shell's record |
| LocalMap | `LocalMap` | dialog | xml | Where something is | the adapter's record | the framework's LocalMap | app | next | adapter key and record key |

Every `xml` screen works in the terminal from its forms. Each `qvue` row brings the terminal twin that BOSS already has.

## 3. What is reused

### 3.1 The decision

HOME has its own screens for what a household sees every day, over BOSS's and Mantle's services, and mounts BOSS's
screens for single things and for the optional tools. A second set of records or rules is never made. Two findings led
to this:

- BOSS's ProjectDetail shows its tabs whatever the project uses, some fifteen of them, and its header has health,
  client, hours, budget and unbilled work. Hiding all of that by conditions would leave little of the screen and put
  HOME's cases all through it. HOME's page takes in the few tabs it wants.
- BOSS's lists of projects and work items are made for people who work in them all day: a long find dialog, bulk
  changes, sums of hours. A household's list has a check box, a name, a person and a day, and is used standing up.

WorkItemDetail is different. One file already serves BOSS's apps and HOME's Commons through a table of what each shows
([WorkItemContexts.js](../../mr-boss/service/ironstone/projects/WorkItemContexts.js)), so Projects is one more row.

### 3.2 What becomes of each BOSS part

| BOSS Projects | In HOME |
| --- | --- |
| Home (counters, approvals, hours by project) | Not mounted. ProjectsHome |
| Projects list, NewProject wizard, QuickProject | Not mounted. ProjectsHome and NewProject |
| ProjectDetail | Not mounted. Its Files, Docs and Plan › Timeline tabs are, with HOME's names. Its Code tab depends on that page's own data and offers to link every repository the person can see, a business's too, so HOME has its own small one |
| Work items list, board, calendar, tree | Not mounted. ProjectToDo over the same find service |
| WorkItemDetail | Mounted as ItemDetail |
| Roadmap, MilestoneDetail | MilestoneDetail as StageDetail; the list of stages is a box in About |
| ReleaseDetail, Backlog, sprints, SprintDetail, components | Not mounted, and not asked for. A child who wants sprints is better served by labels and stages |
| Requests, intake by mail and form | Not mounted. In a household, whoever has an idea adds it |
| Code: repositories, merge requests, commits, Git access | Mounted for projects with the option Code |
| Time: MyTime, timesheets, approvals; Resources: planner, allocations | Never. [§10.4](#104-time) has the small option instead |
| Billing, rates, unbilled, invoices, Money tab, Reports | Never |
| Settings: types, workflows, labels, templates, time, billing, code, intake | Not mounted. They change what every organization on the server shares |
| StatusReport, EstimatePrint | Not mounted. [§15](#15-documents-imports-and-exports) has the printed list |
| Status updates and health | The update is a message in the conversation. Health is never asked for or shown |

Business parts are absent for three separate reasons, so that no single mistake shows them: the screens are not mounted,
a mounted screen is told to leave them out ([§3.3](#33-context-passed-to-mounted-screens)), and Mantle answers a
project's amounts only to holders of `TIME_ENTRY_RATE`, which no household bundle has. Someone who holds it for a
business does not have it in a household request (`HC-SCOPE`).

What a mounted screen leaves out has to be asked by the screen itself (`ScreenMount.js`). WorkItemDetail, Chatter, RecordFiles and
Knowledge do. No screen of BOSS's Projects does today, so Timeline, MilestoneDetail and the Code screens get it with the option
that mounts each.

### 3.3 Context passed to mounted screens

| Mounted screen | Context passed | Left out or renamed by `mountPolicy` |
| --- | --- | --- |
| all | `appRoot` `HomeProjects`, `householdPartyId`, the project | Links resolve to HOME's routes, or are plain text ([`HC-CONTEXT`](design-core-apps.md#61-links-never-lead-into-boss-hc-context)) |
| ItemDetail | a row `HomeProjects` of WorkItemContexts, with the rule of projects and HOME's own path: shows path, people, sub-items, files, records, activity; may edit, add a sub-item, repeat, move, copy, watch, delete. With Plan: links. With Code: development and branch. With Time: time and timer | Type, resolution, points, estimate, remaining, budget, sprint, release, component, visibility and the key are left out, also under Show all fields. Milestone is Stage; Assignee is Who; Sub-items are Steps; the status bar has the four states of [§7.1](#71-states). Convert to request is absent |
| ProjectFiles | the project | Nothing |
| ProjectNotes | the project's space, as BOSS's Docs tab passes it | Review and publishing; linked pages of other spaces; storage in a repository; "Set up documentation" becomes "Start notes" |
| ProjectPlan | the project fixed, items mode, HOME's path | Sprints and releases; the portfolio mode; the link to the terminal's Timeline under BOSS |
| CodeScreens | the repository, and its project | Lists of all repositories, mirrors, storage and server administration. Merge request approval counts stay. Work item keys are shown here, since commits name them |
| StageDetail | the stage | Its key and the project's, the approval gate, the share of billing and invoice, deliverables, hours, remaining hours and points, Roadmap and links to BOSS's items. Begin, Reach and Close are the words of [§7.1](#71-states), and a milestone is a stage |
| Chatter | the project or item | Internal and External, outside mail, health in an update |

Tabs are shown by the project's options. `menu-include` on a subscreen takes an expression today, and a screen's own
`<condition>` also takes it out of the tabs, so HOME's ProjectDetail needs nothing new for this (HOME's Commons does so already). BOSS's design notes
(F24) say that it cannot be done; that was true when they were written.

## 4. Whose project it is

### 4.1 Two owners, three audiences

A project in HOME belongs either to a person or to the household. That is asked as "Who is this for?", in the words of
[core §3.6](design-core-apps.md#36-audiences-hc-audience):

| Choice | Belongs to | Stored in today's records as | Who sees it |
| --- | --- | --- | --- |
| **Only you** | the person | `ownerPartyId` the person; no `organizationPartyId`; visibility `WevWorkGroup`; the person as its `Manager` | The person |
| **You, and people you choose** | the person | the same, with a `WorkEffortParty` row for each person | Those people, members or guests |
| **Everyone in Jones Household** | the household | `ownerPartyId` and `organizationPartyId` the household; visibility `WevGeneral` | Every member. Guests by name |

A person's own project can be opened to the household later, and closed again. It stays theirs: the household becomes
one of its parties and the visibility `WevGeneral`.
[`get#VisibleProjectInfo`](../../mr-mantle/service/mantle/work/ProjectServices.xml) already answers a project to the
people of an organization that is on it in this way.

**How such a project is known as HOME's.** By a mark that is written when it is made in HOME with no organization, and never changed
([§12.2](#122-new-fields-and-settings-all-proposed)). It stays the person's own when they leave the household, are merged with another
record of them, or are gone. Its owner alone would not do: a business has projects without an organization too, and one of its people, or a
client who is a person, can become their owner. The owner of a person's own project changes only when a child's place is taken by the
person's own account, or two records of one person are merged: someone they let run it cannot take it over. HOME shows no project that has
neither mark nor household. Until `HP-FIND` has this rule, a person's own project is listed in BOSS too, since Mantle takes work of no
organization as shown in both.

**Why a private project has no organization.** Mantle's organization filter finds *all* work of an organization for
everyone in it; hiding a Work group project is left to each service
([WorkScope.js](../../mr-mantle/service/mantle/work/WorkScope.js)). A household where the child's private project or a
surprise party belonged to the household would depend on no report, search or export ever forgetting that. Work with no
organization is found only by the people on it, by the filter itself. It also means that a person takes their own
projects along when they leave a household, or has them in both homes.

The visibility is never `WevAllUsers`: on work with no organization that means everybody on the server.

It follows that a project of the household has no hidden parts. HOME does not offer the visibilities Restricted and
Confidential on a thing to do. Whoever wants to plan the birthday without the birthday child makes a project of their
own and chooses people.

**The household's project cannot become a private one.** Mantle fixes the organization of work when it is made
(`ORGANIZATION_FIXED`). The choice says so: "This is the household's. You can make a copy for yourself."

### 4.2 Who does what in it

| On the screen | Role | May |
| --- | --- | --- |
| **Runs it** | `Manager` | Everything: people, options, putting away, deleting |
| **Takes part** | `Assignee` | Add, change, take and finish things; add files; talk; change the days of a trip |
| **Looks on** | `Watcher` | Read, and talk in its conversation |

- In a project of the household every member takes part, without being listed. In a person's project opened to the
  household, its owner chooses whether the others take part or look on, an organizer included. Both need `HP-ROLES`: today only a person's own
  role on a project lets them change it, and any role does, `Watcher` too. The same rows are read apart for pushing code, for
  the pages of a project and for its events, so each follows the rule.
- Someone who looks on and has another role as well takes part.
- Whoever is put on the household's project, or given a thing in it, is of the household or is its guest on that project. Nothing in
  Mantle asks this today.
- Several people can run a project. The last one cannot leave without naming another. When the only person who runs a
  household project leaves the household, a holder of `PROJECT_MANAGE` can take it over.

### 4.3 Guests

A guest is on one project, by name. They see that project, its things to do, people, day plan and conversation, and the
files chosen for them. They do not see the household's other projects, its people who are not on this one, a person's
other things, what was spent, or linked records of other apps.

- **Inviting** is on People: "Invite someone from outside". It is the household's invitation (core §4.3), with the project as a
  new kind of thing it names (`HouseholdInvitationShare`, `party/HouseholdInvited.js`). Nothing is shared until the invitation is
  accepted. The dialog lists what the guest will see before it is sent.
- **Being allowed on it.** Mantle refuses to put a person who works for another organization on a project, except by
  that organization's people. For a business that is right. It would refuse a cousin, since another household is an organization too, and
  a friend who is an employee in BOSS on the same server. An accepted invitation has to be enough (`HP-GUEST`). Its guests are among the people
  a household reaches already (`PartyReach.js`); the check of where somebody belongs (`ProjectPeople.js` `mayPutOn`) is what refuses.
- **Children.** Whether something that one person gives reaches another follows the trust between households
  (core [§4.8](design-core-apps.md#48-trusted-households-and-where-they-could-count)). A place in a project counts as any other part
  in work: a child does not see a project that somebody apart from them put them on.
- **Files.** The chosen files go by being a guest on this project. An account that is only a guest holds `EXTERNAL_USER`, and
  [`get#DriveAccess`](../../../base/framework/service/org/moqui/resource/FileServices.xml) gives it nothing of a records drive, where
  project files are. A guest with a household or a business of their own on the server does not hold it, and would see every file. So nobody
  is a guest on a project until `HP-GUEST` is built.
- **Conversation** is the project's Chatter. A chat room for the project is an ordinary private room of its people, which a guest is in as
  an invited member. It is not the room that belongs to a record, which keeps every account of a guest out. Today a guest reads comments
  only on tasks given to them; `HP-GUEST` adds the project's conversation and the comments on its things.
- **Names.** A guest is shown those who are on the project by name. That everyone in the household takes part is said without names.
- **Ending.** Each guest has an optional last day, and trips suggest a week after the end. The earlier of it and the last day of their place
  in the household counts. When their place ends, or the owner of the project leaves the household, their part ends with it. Ended guests
  keep nothing but the messages they were sent. What they did stays with their name. Mantle lets anybody go on seeing a thing that they made
  or have a part in, also when they are off its project. In HOME's projects a thing is seen through its project alone (`HP-ROLES`).

## 5. Starting a project

### 5.1 ProjectsHome

- **Layout:** landing. Cards, one column on a phone and up to three beside each other. A card has the picture or color,
  the name, who it is for, the next thing to do of mine (else of anyone), "5 of 12 done", and the days left when it has
  an end. The primary action is New project.
- **Sections and tabs:** chips: Under way (first), Someday, Paused, Finished, Put away. A person's pinned projects come
  first. A project that ended by itself (a trip whose last day is past) asks once, on its card, "Is this finished?"
- **Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `ProjectCards` | list | The projects I may see | picture, name, audience mark, next thing, done of all, days left | cards; the next thing has its check box | `ironstone.home.ProjectServices.find#HomeProjects` (proposed), over `get#VisibleProjectInfo` and `get#ProjectStats` | BOSS `ProjectList`; Super Productivity project page |

- **Navigation:** from the launcher, search, Today, a shared notice. A card opens ProjectDetail.
- **States:** with no projects: three ideas to start from and "Start with a blank list". Offline: nothing at first; the
  last answer and its time once `HK-APPOFFLINE` keeps answers for a screen.
- **Devices:** phone first.
- **Source:** Vikunja projects; Super Productivity `project.model.ts` for finished apart from put away.
- **Needs:** `HP-FIND`, `HP-ROLES`.

### 5.2 NewProject

One dialog, three questions, on one page: **What is it?** (a row of starts; Blank list is first), **Name**, **Who is
this for?** Below, folded: when (a start and end, or "someday"), picture or color. Create opens the project with its
first things to do in it and the add line ready.

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `StartProject` | dialog | A project in under a minute | start, name, audience, dates | starts as cards with a line about each; the audience in words with names | `ironstone.home.ProjectServices.create#HomeProject` (proposed) over `mantle.work.ProjectServices.create#Project` or `clone#Project`, `TaskServices.create#Task`, `create#Milestone` | BOSS `ProjectStart`, without key, client, manager and program |

- **"Who is this for?" starts at** Only you, except for the starts Home improvement and Trip, which start at the
  household. A child's always starts at Only you. A person who has just one of the two capabilities is not asked.
- **The key.** Mantle needs a project id of one to eight letters or digits, unique on the whole server, and BOSS
  suggests one from the name. A name-based key would tell another person that "SURPRISE" is taken. HOME makes the key
  from a sequence and shows it only where a project uses code.
- **State.** BOSS starts a project In Planning and has steps to approve and begin it. HOME makes it In Progress, or In
  Planning for "Someday". `clone#Project` and `create#Project` both take the status.
- **Needs:** `HP-CREATE`, `HP-START`.

### 5.3 Starts

A start is a list of things to do, sometimes with stages and options. The shipped ones are small on purpose, are plain
files of mr-home (`mr-home/template/project/`, proposed) that `create#HomeProject` reads, and can be translated. They
are not rows in the project tables: a template without an owner is offered to every organization by
`get#ProjectTemplates`, so HOME's packing list would appear in BOSS's new project wizard.

| Start | Things to do in it | Stages | Options on |
| --- | --- | --- | --- |
| Blank list | none | | |
| Home improvement | Take photos and measurements; ask for quotes; choose materials; order; do or book the work; file receipts and manuals | Decide, Get ready, Work, Finish up | Costs, Shopping |
| Trip | Choose dates; book travel; book places to stay; papers; a packing list as steps; arrange the house while away | Before, Away, After | Days, Costs, Shopping |
| Party or event | Guest list; date and place; invitations; food; things to borrow; tidy up; thank-yous | | Days, Shopping |
| Learn or make something | What do I want to make?; find how-tos; first try; show it to someone | | Notes |
| Garden season | Plan beds; order seeds; sow; plant out; harvest notes | Plan, Sow, Grow, Harvest | Notes, Shopping |
| Moving house | Tell people and offices; pack by room; book movers; meters; first night box | Before, The day, After | Shopping |
| Code project | First commit; a readme; first thing that works | | Code, Notes |

Each thing in a start can have a number of days before or after the project's start or end ("two weeks before"), so a
trip with dates has its reminders and one without dates has none. Work item types stay as they are: every thing made
from a start is `WepTask`.

**Your own starts.** Settings › Keep as a start saves a project's things, steps, stages, order and options, with days
counted from its start or end. It leaves out people, conversation, files and costs, and asks who may use it: only you,
or the household. It is a project with `isTemplate`, made by `clone#Project`, which already takes a flag each for people,
files, notes and messages. `create#ProjectTemplate` copies them all and clears all dates, so HOME does not use it. `HP-SHIFT` keeps
the days. A saved start belongs to a person or the household, and `HP-FIND` keeps it out of BOSS's list of templates, which shows
those of no organization to everybody.

### 5.4 QuickCreate, PickProject and ProjectsSettings

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `QuickThing` | dialog | A thing to do from anywhere | project (the page's, else the last used), name, who, day | who sees it, in words under the form | `ironstone.projects.WorkItemServices.create#WorkItem`, which asks for a role of one's own on the project until `HP-ROLES` | BOSS `QuickWorkItem` |
| `PickProjectList` | dialog | Put a record in a project | the projects I take part in, by name; New project | a repair, belonging, page or learning item opens it with its own title | Answers the project's id and name to the screen that opened it, which stores it: a repair in a field of its own, a learning item in School. It writes `mantle.work.WorkEffortServices.link#WorkEffortRecord` only when asked to | new |
| `MyStarts` | list | Saved starts | name, mine or the household's, things in it | a household start is changed by its maker or a holder of `PROJECT_MANAGE` | `ironstone.home.ProjectServices.get#Starts`, `save#Start` (proposed) | BOSS project templates |

- **Quick create › Project** is NewProject itself.
- **States:** a person with no project sees only New project in both dialogs.
- **Devices:** sheets on a phone.
- **Needs:** `HP-FIND`, `HP-START`, `HP-SHIFT`.

## 6. The project page

### 6.1 ProjectDetail

- **Layout:** detail. Header: picture, name (changed in place), who it is for in words, the state, and people's faces.
  Tabs below. On a phone the header folds to one line when the list scrolls, and the add line stays at the bottom above
  the keyboard.
- **Sections and tabs:** To do (default), Days, Plan, Notes, Files, Code, About, People, Settings. Only To do, Files,
  About and People are always there. Settings shows to those who run it. Four tabs fit a phone; the others are under
  More.
- **States of a project**, with Mantle's behind them:

| Word | Status | Moves offered |
| --- | --- | --- |
| Someday | `WeInPlanning`, `WeApproved` | Start, Drop |
| Under way | `WeInProgress` | Pause, Finish, Drop |
| Paused | `WeOnHold` | Go on, Drop |
| Finished | `WeComplete` | Open again, Put away |
| Dropped | `WeCancelled` | Open again |
| Put away | `WeClosed` | Open again |

These moves are all in Mantle's `Default` flow. Open again from Dropped or Put away goes to In Planning there, so HOME's
one button makes the second move to In Progress as well.

- **Finish** asks about what is still open: leave it, mark it Skipped, or move it to another project (from the
  household's, only to another of the household's). Then it shows one page: what was done, by how many days, the photos
  added, and a line to write what to remember. It congratulates everyone alike and compares nobody. Put away makes the
  project read only and takes it out of lists; search still finds it.
- **Actions:** Add a thing (primary), Share, Follow, Pin; in the menu: Finish, Pause, Print, Copy.
- **Navigation:** from ProjectsHome, Today, search, a notice, a link in School or Home & Auto. A thing opens ItemDetail
  with next and previous of the list it came from.
- **States:** put away shows one line with Open again and nothing that can be changed. A project that is not available
  gives the same page as one that does not exist.
- **Devices:** phone first; from 1200 px a thing opens beside the list. Terminal through the forms.
- **Needs:** `HP-FIND`, `HP-ROLES`, `HP-NOTICE`.

### 6.2 About

Boxes, each absent when it is empty and the viewer cannot add to it. Shopping, Costs and Repairs also stay away while
empty until someone turns them on or the start did: **What it is for** (text), **Stages** (name, date, done of all),
**Costs** ([§9](#9-costs-shopping-and-repairs)), **Shopping**, **Repairs**, **Links** (web addresses, pages, saved maps,
belongings), with rows that other apps add for this viewer, such as School's learning item, **Conversation** (Chatter).

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `AboutText` | single, in place | What it is for | description | markdown | `mantle.work.ProjectServices.update#Project` | BOSS `Description` |
| `Stages` | list | The stages | name, by when, done of all | add line; drag to reorder | `create#Milestone`, `update#Milestone`, `get#ProjectMilestoneSummary` | BOSS `NextMilestones` |
| `ProjectLinks` | list | What it is about | title, app or site | `PickProject` in the other direction | `mantle.work.WorkEffortServices.link#WorkEffortRecord`; a service of each app that keeps the link itself | new |

A link shows only to a viewer who may open what it leads to, so that it gives away nobody's private page or place. The
person adding one that not everyone here can open is told so first.

### 6.3 People and settings

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `WhoSees` | single | Change the audience | the three choices, with names and a sentence on what changes | the same control as NewProject | `ironstone.home.ProjectServices.set#ProjectAudience` (proposed) | core §3.6 |
| `ProjectPeopleList` | list | Who is on it | face, name, runs it, takes part or looks on; guest and last day | role changed in place | `mantle.work.WorkEffortServices.add#WorkEffortParty`, `remove#WorkEffortParty` | BOSS `TeamMembers`, without class, expectation and allocations |
| `InviteGuest` | dialog | Someone from outside | name, how to reach them, takes part or looks on, until | what they will see, before sending | household invitation, `HP-GUEST` | new |
| `ProjectBasics` | single | Name, picture, days | name, picture or color, start, end | moving a trip's days offers to move everything ([§8.3](#83-when-the-dates-move)) | `update#Project` | BOSS `ProjectGeneral` |
| `ProjectOptions` | single | What this project uses | Days, Plan, Notes, Code, Costs, Shopping | one sentence for each | `store#ProjectProfile` (`modules`) | BOSS `ProjectModules` |
| `EndProject` | single | Keep as a start, copy, put away, delete | | delete says what goes | `clone#Project`, `set#ProjectStatus`, `HP-DELETE` | BOSS `TemplateBox`, `CloseProject` |

BOSS's `modules` are fixed words (`backlog`, `requests`, `code`, `docs`, `time`, `money`, `client`). HOME uses `code`
and `docs`, and adds `days`, `plan`, `costs` and `shopping`; `time` waits for `HP-TIME`. The Mantle service stores any
list; it is BOSS's settings that drop a word they do not know, and HOME does not use those.

## 7. Things to do

### 7.1 States

A thing to do has the project's flow, which is Mantle's `Default`. It already allows Done straight from To do, so one
tap is enough.

| Word | Status | Notes |
| --- | --- | --- |
| To do | `WeInPlanning`, `WeApproved` | |
| Working on it | `WeInProgress`; `WeOnHold` as "waiting" with a reason | Optional. Nothing has to be started before it is done |
| Done | `WeComplete`, `WeClosed` | Undo (`HP-UNDO`), and "Not done after all" later, which makes it Working on it |
| Skipped | `WeCancelled` | A reason if wanted. Counts in neither "done" nor "open" |
| Needs help | any open status with an unanswered request of `HS-HELP` | Asked by the one whose thing it is, of a person, or of anyone in a project the whole household sees |

`mountPolicy` gives these words to the mounted screens. They are not new status rows: BOSS and Maintenance use the same
ones with their own words, and Home & Auto shows them with these.

The flow has no move from Complete back to In Planning. Undo is a service that takes back one's own last change within ten
minutes, with the next one of a repeating thing (`undo#TaskStatus`, built). The button is offered for a few seconds.

Mantle does not let a thing be done or skipped while a step under it is open. HOME asks instead of refusing: "3 steps
are still open. Mark them done too, skip them, or go back?" and closes them in one call.

### 7.2 ProjectToDo and AllToDo

- **Layout:** list. Each row has a large check box, the name, small text for who and when, and marks for steps, files
  and "needs help". An add line at the end (at the bottom on a phone): Enter adds and stays. Grouped by stage when the
  project has stages, else in the order people gave. Done things are folded at the end.
- **Views:** list, board (To do, Working on it, Done; Skipped folded), calendar by day. These are the form-list's own
  views. A drag on the board changes the state; in the list it changes the order.
- **Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `ThingsToDo` | list | The things of the project | done, name, who, day, stage, marks | check box, who and day changed in place; `view-board`, `view-calendar` | `ironstone.projects.WorkItemServices.find#WorkItems`, `update#WorkItem`; `mantle.work.TaskServices.set#TaskStatus`, `move#Task` | BOSS `WorkItemList` |
| `AddThing` | list, add line | Add without leaving | name | a pasted list becomes one thing per line, indented lines become steps, after asking | `ironstone.projects.WorkItemServices.create#WorkItem` with an `operationKey` | BOSS `QuickAddWorkItem`; Nextcloud Tasks `textToTask.js` |
| `ThingQuick` | dialog | The few fields of one | name, who (me, a person, anyone), day, stage, notes | people as faces; day as Today, Tomorrow, Saturday, or a date | `update#WorkItem` | BOSS `QuickWorkItem` |

- **AllToDo** is the same list over all projects, with chips Mine, Anyone, This week, Done. It is grouped by project.
- **Actions:** Add; for a row: Take it, Give it to, Move to a day, Skip, Ask for help, Move to another project, open.
  For several rows (a long press on a phone): person, day, stage, skip.
- **Devices:** phone first; rows 48 px high. A row's check box works with one thumb. Keyboard: Enter adds, Space checks,
  arrows move, Tab makes a step of the thing above.
- **States:** an empty list shows the add line and "Paste a list". A finished project's list is read only.
- **Offline:** in PR1 the page says that a tick was not saved. A packing list is ticked in the hall with no signal, so
  `HP-OUTBOX` is in the second slice: an open page keeps the ticks and sends them later (`HK-PAGEQUEUE`), and the apps
  open the list and keep ticks after a restart once `HK-APPOFFLINE` is built. The clients' own outbox takes none of them
  today.
- **Source:** Nextcloud Tasks `TaskBody.vue`; Vikunja quick add; Super Productivity sections.
- **Needs:** `HP-LIST`, `HP-FIND`, `HP-ROLES`, `HP-UNDO`, `HP-OUTBOX`, `HS-HELP`.

### 7.3 ItemDetail

BOSS's page with the row of [§3.3](#33-context-passed-to-mounted-screens): the path (project, thing above), name, state,
who, day, stage, steps, files, conversation. It repeats a thing by the existing rule (`set#TaskRecurrence`). Repeating
work around the house is better as a chore, which has turns and a rule for missed days, and the Repeat dialog says so
with a link for a person who has Chores.

- **Who** offers the people on the project, and for a household project every member, also one without a sign-in (a
  small child, a grandparent). A guest is offered only once on the project.
- **Needs:** `HP-PAGE`, `HP-LINKS`, `HC-CONTEXT`.

## 8. Trips and events

### 8.1 ProjectDays

- **Layout:** list. One section for each day from start to end, with the weekday and "Day 3". In it, what is planned in
  time order: a journey, a stay, a visit, a meal. Things to do with that day are at the end of it. Above the days,
  **Ideas**: places and plans with no day yet.
- **Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `DayPlan` | list | The days | time, name, place, who, files | drag between days and Ideas from 600 px; "Move to day" on a phone | `ironstone.home.ProjectServices.get#ProjectDays` (proposed) over `mantle.work.EventServices.get#FullCalendarData` with `rootWorkEffortId`, and `find#WorkItems` | AdventureLog `TripDayPlanner.svelte` |
| `AddToDay` | dialog | Something on a day | what (journey, stay, visit, other), name, day, from and to, place, link, booking number, notes, who | a stay has nights; a journey has from and to | `mantle.work.EventServices.create#Event`, `mantle.work.WorkEffortServices.link#WorkEffortRecord` | AdventureLog lodging and transportation |

- **Records.** Each entry is an ordinary calendar event (`WetEvent`) made in the project, as its things are (`rootWorkEffortId`), and linked
  to it by `WorkEffortRecord`, which is how the project calendar finds its meetings. An event that somebody only links keeps its own rule.
  Whoever takes part may change an entry, and whoever sees the project may read it. That is new: `check#EventAccess` asks today only for the
  organizer, the people on the event and its calendars, and `get#FullCalendarData` gives a project's events to those with a row of their own
  on it (`HP-ROLES`, `HP-DAYS`). It stays in no shared calendar unless someone puts it there. The people on the entry have it in their own
  calendar and on their phone. An idea is a thing to do with a place and no day; giving it a day makes the event and marks the idea done.
- **Booking numbers** and tickets are for everyone who sees the project, guests too, and the dialog says so. A passport
  scan belongs in the Vault or a private file.
- **Today** on a day of the trip has that day's plan.
- **Print** gives the days as a page to take along.
- **Needs:** `HP-DAYS`, `HP-PLACE`, `HP-ZONE`.

### 8.2 Places

A place on an event or a thing to do has a name (the existing `location` field) and can have a point.

- **Until `HP-PLACE`:** Open in Maps with the text. A trip's places can be a saved map or a places file in the project's
  files, which the Maps app already shows.
- **With `HP-PLACE`:** Choose on map and View map open the framework's LocalMap dialog, and About has a map of the trip.
  Mantle's `postalAddress` adapter cannot serve this. It shows an address only through a contact or a place that the
  viewer may read, and a hotel is neither.
- Searching a place by name follows Maps' setting. Outside search is off as shipped, and then a point is chosen on the
  map.

LocalMap itself is under every root of HOME already; the adapter and the field are what is missing.

HOME does not log where anyone is during a trip. Sharing one's location is Comms' and Maps' own function, asked each
time.

### 8.3 When the dates move

Changing a project's start or end when things have dates asks once: "Move everything by 7 days", "Move only the days of
the trip", or "Leave the other dates". Finished things stay. Mantle has this for one bar on the timeline
(`set#TaskDates` with `shiftDays`); for a whole project it is `HP-SHIFT`.

Times are entered and shown in the viewer's time zone at first. Mantle keeps a zone only for an event that repeats
(`WorkEffortRecurrence.timeZone`). A flight that leaves at 09:10 in another zone needs one on the event (`HP-ZONE`). Until then the
dialog has a line under the time when the project's place is far away:
"Times are in your home time zone".

## 9. Costs, shopping and repairs

**Costs** are Money's. A project keeps no amount.

- **Record spending** on a project or a thing to do opens Money's `RecordSpending` with `householdPartyId`,
  `recordEntity` `mantle.work.effort.WorkEffort`, the `recordId`, today's date and `categoryHint` `Project`
  ([Money §3.5](design-money.md#35-spending-recorded-from-other-apps-and-money-owed-back)). It shows to people with
  Money.
- **The Costs box** has what Money's `get#SpendingForRecord` answers this viewer for the project and its things, with
  Money's own words on what it counts. A person without Money, a guest and a child without Money see no box at all.
- **What it may cost** is text, or a goal in Money for something being saved up for. HOME does not use Mantle's
  `totalClientCostAllowed` or `totalTimeAllowed`: they are caps on billed work.
- **For a business.** A project of Bob's consulting is a BOSS project. A household project is not billed. If a
  household pays for something of the business, Money's rule applies.

**Shopping.** "Add to shopping list" on a thing to do opens Kitchen's `AddToShoppingList` dialog with the name and the
link back ([Kitchen §6](design-kitchen.md#addtoshoppinglist)). The Shopping box shows what was added from this project
and whether it was bought.

**Repairs.** A repair in Home & Auto can name a project (`MaintenanceWorkOrder.projectWorkEffortId`, existing). The
Repairs box lists them for people who may see repairs, and Done happens there. A renovation is a project with repairs in
it, and each repair stays in the history of the thing that was repaired.

**Borrowing and belongings.** A link to a belonging opens it in Home & Auto. Reserving the drill for Saturday is that
app's later work.

## 10. Options: Plan, Notes, Code, Time

An option is off until someone turns it on for one project. Turning it off hides the tab and keeps what is in it. No
option asks for anything in a project that does not have it.

### 10.1 Plan

BOSS's Timeline for one project: bars from start to due, stages, "needs this first" arrows, dragging. It adds a start
date and "needs first" to a thing to do. For a renovation where the plumber comes before the tiler this is enough. There
are no baselines, sprints or hours. BOSS's component draws work items only on a page of BOSS's own path, and goes back to BOSS's
address elsewhere, so it is taught to take both from its mount.

### 10.2 Notes

Without the option, text lives in "What it is for", on things to do, and in files. With it, the project gets pages:
Mantle's `create#ProjectDocsSpace` with storage `db`, shown by BOSS's Knowledge screen as its Docs tab does. Who sees
the pages is who sees the project, so adding or ending a person changes both. Mantle's `sync#ProjectDocsSpaceUsers`
keeps the space's people in step with the project's rows. It gives everyone with a row the right to change pages, someone who
looks on too, and knows nothing of members who take part without a row, so it must follow `HP-ROLES`. In a request of HOME the
wiki knows only the household's space and one's own notes (`party/HouseholdPages.js`), and learns the spaces of HOME's projects. BOSS's
Knowledge leaves out the household's space alone today, and has to leave out these too.

### 10.3 Code

For a homelab, a website or a child's game. It is offered only when the server has git hosting. The project's page gets
a Code tab with its repositories, commits and, once someone uses them, merge requests, all as in BOSS. Things to do show
their keys then, so that a commit can name one.

A repository made here starts private to the people of the project, in the database unless the person chooses disk.
BOSS's Git access screen, mounted with the others, has the SSH keys and access tokens. A child has no SSH key, which the services hold. A
repository that Smithy has takes a push only from an account with a confirmed address. Taking part in the project allows
pushing; looking on allows reading. Mantle's check for git reads the project's rows by itself
(`GitServices.check#GitRepositoryAuthz`, and Smithy's `projectRank`): someone who looks on may push there today, and a member who
takes part without a row may not even read.

A repository's history can be cloned by whoever can read it. When a guest is added to a project with Code, the
invitation says so.

### 10.4 Time

Off everywhere at first, and `later`. It would add a timer and "Time spent" for a hobby or a learning project, and a
sum. It has no weeks, approval, rate or comparison of people.

It cannot simply be turned on. Mantle puts every time entry with a person on that person's **one** timesheet of the week
([TimesheetServices](../../mr-mantle/service/mantle/work/TimesheetServices.xml) `get#PartyTimesheet`), whoever the work
is for. An evening on the garden shed would land in Bob's consulting week, be submitted with it, and be refused once
that week is approved. `HP-TIME` keeps household and personal time off timesheets.

Learning hours are School's own record and do not come from here.

## 11. Tasks, chores and School

| It is | Where | Why |
| --- | --- | --- |
| One thing to remember, for me or someone at home | A task in Commons | No project is needed for "Call the dentist" |
| Something with steps, people, files or an end | A project | |
| Work that comes round again | A chore | It has turns, a next date and one open item at a time |
| Something broken | A repair in Home & Auto | It stays in the thing's history |
| Schoolwork | School | It follows a course, and its hours and evidence count there |
| A project for school | A project, linked from School | Its things to do are in one place only |

All of them are Mantle `WorkEffort` records and each thing is in Today once, from the app that owns it.

- **A task that grows.** Make this a project, on a task in Commons, makes a new project of the same person. The task's steps become its things to
  do, its files and conversation move along, and the task ends with a link to it. A task moves into a project, to another one or out of any with
  `update#Task`, as BOSS's Move to project does. A person's own task that moves into a household project becomes the
  household's for good, and the dialog says so. Mantle refuses this move today (`HouseholdTasks.js`, `AUDIENCE_FIXED`), as it would
  from a private task to a household's; it is allowed for a project the person takes part in, when they confirmed it. The other way
  it is a copy, since Mantle keeps an organization's work in it.
- **A project for School.** The learner, or a helper of the learner, links a project to a learning item. The link gives
  School's helpers no access to the project. The learner shares the project with them, or puts finished things in the
  portfolio. Finishing the project does not finish the learning item; the item shows "Your project is finished" and the
  learner decides. School's plan builds this, on both sides.
- **A child with School and no Projects** can still open a project that School links and that they are on: the page
  opens under School's mount of ItemDetail and a read-only project page, as initial design §7 asks. This is
  for later; no plan has it yet.
- **Assist and agents** act as the person, through the same services.

## 12. Records and rules

### 12.1 Existing records used

| Record | For |
| --- | --- |
| `mantle.work.effort.WorkEffort`, types `WetProject`, `WetTask`, `WetMilestone`, `WetEvent` | Project, thing to do, stage, entry of a day |
| `WorkEffortParty` | People, with from and thru dates |
| `WorkEffortAssoc` `WeatMilestone`, `WeatDependsOn`, `WeatBasedOn` | A thing in a stage; "needs first"; the start it was made from |
| `ProjectProfile` | The options (`modules`) and the notes space |
| `WorkEffortSetting` | The one new setting below |
| `WorkEffortRecord` | Links to records of other apps, and of a day's events to the project |
| `WorkEffortContent`, `WorkEffortCommEvent` | Files and conversation, by RecordFiles and Chatter |
| `WorkEffortRecurrence` | A repeating thing |
| `mantle.record.RecordFollower` | Follow |
| `WorkEffortGitRepository` and the framework's git records | Code |

### 12.2 New fields and settings (all proposed)

No new entity. Everything below is on records whose organization filter rule exists already (`WorkScope.js`, and
`filter-through` for the parts).

| What | Where | Meaning | History |
| --- | --- | --- | --- |
| `isPersonal` | `WorkEffort`, a project, or a task in none; `create-only` | `Y`: a person made it in HOME as their own, with no organization. Written by the rule that gives work its organization, for whatever service makes the project | never changes |
| `WstOrgTakesPart` | an Enumeration of `WorkEffortSettingType` | `Y`: the current members of the organization the project belongs to, or that is on it, take part without a row of their own. Without it, as today | audit log |
| `geoPointId` | `WorkEffort` | The point of an event or thing to do, to `moqui.basic.GeoPoint`, as `PostalAddress` and `Facility` have | audit log |
| `timeZone`, `endTimeZone` | `WorkEffort` | The zone an event's times are meant in | no |
| Picture and color | `WorkEffort` has no such field. The picture is a `WorkEffortContent` with a purpose of its own; the color is one of the shell's names in a `WorkEffortSetting` | How a card looks | no |

### 12.3 Services

`ironstone.home.ProjectServices` (proposed): `find#HomeProjects`, `create#HomeProject`, `get#ProjectPage`,
`set#ProjectAudience`, `invite#ProjectGuest`, `finish#Project`, `complete#ThingWithSteps`, `get#ProjectDays`,
`move#ProjectDates`, `get#ProjectTodayItems`, `get#Starts`, `save#Start`. Each takes `householdPartyId` and checks it
against the project's organization, or the person's own project, before it writes. Each calls the Mantle service that
owns the rule and holds none of its own.

BOSS services that HOME calls are those that ask Mantle for access: `WorkItemServices.find#WorkItems`,
`create#WorkItem`, `update#WorkItem`, `get#WorkItemPage`, and `ProjectServices.set#ProjectStatus`. Not used:
`ironstone.projects.ProjectServices.create#NewProject`, `save#ProjectAsTemplate` and the others that ask
`ProjectAccess.js` whether the person holds BOSS's own project manager screens. For a HOME account the answer is always
no. Services that answer an address (`url`) have BOSS's paths written in (`HP-LINKS`).

### 12.4 Rules on the path

- A finished or skipped repeating thing makes the next one (`WorkEffortRecurringTaskNext`, existing service ECA).
- A change of status goes through the flow and the closing rules, whoever makes it: the screen, Today, a phone's task
  list over CalDAV or an agent. The closing rules tell a person how many open items stand in the way that they may not
  see; in a household request they say only that other work is still open (`HP-FIND`).
- CalDAV's Tasks list has the things given to the person, from every project. A private project's thing is on the
  person's own devices only.
- `WorkEffort` history is Mantle's audit log. The page shows it as "Changes" on ItemDetail and not on the project.

## 13. Children, privacy and access

**A child on their own.** A child starts a project, chooses its things, days, picture and options, finishes or drops it,
and deletes their own, without asking anybody. They share it with members when they want to. Nothing a child does in a
project is reported to an adult: there is no notice, count or log view of it. An adult who takes part in the project
sees what every other participant sees.

**What an organizer cannot see.** That a private project exists. ProjectsHome, search, counts, exports, Household's
pages and the leaving dialog of somebody else show nothing of it. The server's operator can read the database, and
[core §3.8](design-core-apps.md#38-the-servers-administrator) says so in the product.

**What a guest gets** is in [§4.3](#43-guests).

**A child and a guest in one project.** The people of a project see each other's names. When someone who runs a project
with a child on it adds a guest, the dialog names the child: "Sam is on this project and will be able to talk with your
guest". That is as in a chat room that others share with the two: it opens nothing else between them (core §4.8). An adult decides
about adding guests by having `HOUSEHOLD_GUEST_INVITE`; a child does not have it at the start.

| Request made directly | Answer |
| --- | --- |
| ItemDetail or ProjectDetail of a project the person does not see | "Not available", the same as for one that does not exist |
| A BOSS Projects address, by an account with HOME only | Refused by the root's grant |
| A business project's address under HomeProjects, by its own team member | "Not available", as for any other. In a household's request the services do not know a business's records, for its own people either ([core §13.4](design-core-apps.md#134-direct-requests)) |
| A household project under BOSS Projects | Not available there (`HP-FIND`) |
| `git clone` of a project's repository | Decided by the git server with the project's roles |
| A file of the project over WebDAV or SFTP | Decided by the record, as in RecordFiles |

**Leaving a household.** A person's own projects go with them, deleted ones that can still come back too. Their rows on the household's
projects end, their open things become anyone's and are listed under Needs someone, as in core §4.6. A project of theirs that was open to
the household closes to it, and the guests it had invited there end; they can leave a copy. Mantle ends the assignments of open tasks today,
those in projects too, but no row on a project itself, and knows nothing of a person's project open to the household. Both come with this
app, the second by its `leaving` services in `Apps.js`.

**Deleting.** A person can delete a project of their own with everything in it. It is gone from every list at once and can be brought back
for 30 days (`HP-DELETE`), from ProjectsHome, by who runs it or deleted it; who has left the household brings back none of its projects.
BOSS's delete is for an empty project only. A project of the household is put away; deleting it is for someone who runs it, and says who
else has things in it.

## 14. What the references show

Read for ideas only. Paths are under `3p_other/`.

| Reference | Does well | Take | Leave |
| --- | --- | --- | --- |
| Vikunja (`vikunja/pkg/models/project.go`, `project_view.go`, `task_reminder.go`, `project_duplicate.go`, `link_sharing.go`, `project_trash.go`; `frontend/src/modules/quickAddMagic`) | One list with several views of it; reminders relative to a date; a copy leaves out the shares unless asked; a deleted project stays in the trash for 30 days | Views of one list; days relative to the project; copies without people; the 30 days | Symbols typed in the title that set fields; links that give anyone write access; views that each person must set up |
| Super Productivity (`super-productivity/src/app/features/project/project.model.ts`, `project-completion-stats.util.ts`, `src/app/features/section/section.model.ts`, `src/app/features/boards/boards.model.ts`) | Finished is kept apart from archived, and finishing has a moment of its own; headings within a list; a board that is only filters | Finish and Put away as two things; the closing page; stages as headings | Measured time and days worked in the closing page; focus timers; idle detection |
| AdventureLog (`adventurelog/backend/server/adventures/models/collection.py`, `itinerary.py`, `logistics.py`, `backend/server/adventures/access/audience.py`; `frontend/src/lib/components/collections/TripDayPlanner.svelte`, `CollectionCosts.svelte`) | Days with ordered entries and things with no day yet; days that can be numbered before there are dates; one function answers who is looking; time zones on journeys | The day list with Ideas; one access answer for all routes; zones on both ends of a journey | Its own notes, checklists and lodging tables beside general ones; costs kept on the trip; editing by an anonymous link; maps of countries visited |
| Nextcloud Deck (`nextcloud/deck/lib/Db/Acl.php`, `Stack.php`, `Card.php`, `docs/User_documentation_en.md`) | Three plain rights (edit, share, manage); a column that means done; done is not archived | Three roles in words; the board's Done column | Boards whose columns mean nothing to other apps; a card that lives in a column only |
| Nextcloud Tasks (`nextcloud/tasks/src/components/TaskBody.vue`, `src/components/CreateMultipleTasksDialog.vue`, `src/utils/textToTask.js`) | Rows that are read at a glance; a pasted text becomes tasks and steps by its indents; ordinary CalDAV tasks | The row; pasting a list | Lists that are calendars, which a household need not know |
| OpenProject (`openproject/docs/user-guide/projects/project-templates/README.md`, `app/services/projects/copy_service.rb`, `enabled_modules_service.rb`) | A template is a project; modules turned on for each project; roles left out when a template is used | Saved starts; options for each project; no people in a start | A template that only an administrator can make; its many modules shown to all |
| Homechart (`homechart/docs/guides/plan.md`) | Projects of a person or of the household; a packing list as a saved task with steps; shopping and budget linked | Two owners; saved lists; the hand-offs | Projects that hold shopping items themselves; no license is stated, so only its public guide was read |

## 15. Documents, imports and exports

| Document | Form |
| --- | --- |
| Print the list | `html-print` of ProjectToDo: name, who, day, an empty box, steps indented. For the fridge |
| Print the days | `html-print` of ProjectDays: a page for each day or all on one, with addresses and booking numbers |
| Export a project | A zip with the things as CSV, the text as markdown and the files the person may read. For those who run it; a guest gets the printed forms |
| Calendar | The days of a trip as an `.ics` file. Entries a person is on are in their calendar anyway |
| Paste a list | [§7.2](#72-projecttodo-and-alltodo) |
| Import from another tool | `next`: BOSS's CSV wizard (`WorkItems/Import`) has the reading and matching, and needs HOME's fields and words |

The person's own export (core §15) includes their own projects.

## 16. Delivery and acceptance

Stage H2a of the initial design, after H0 and after Home & Auto with Chores. Each slice is useful alone.
[The implementation plan](impl-projects.md#2-phases) has the phases.

| Slice | Contents | Depends on |
| --- | --- | --- |
| PR1 Lists | ProjectsHome, NewProject with four starts (Blank list, Home improvement, Trip, Party or event), ProjectToDo, ItemDetail, Files, About without costs, People for members, Today, quick create, search | H0 (built); `HP-CREATE`, `HP-FIND`, `HP-ROLES`, `HP-LINKS`, `HP-PAGE`, `HP-LIST`, `HP-START`, `HP-UNDO`, `HP-NOTICE`, `HP-TODAY` |
| PR2 With others | Guests, help requests, delete with recovery, checking off without a connection, the calendar layer | PR1; `HP-GUEST`, `HS-HELP`, `HP-DELETE`, `HP-OUTBOX` with `HK-PAGEQUEUE`, `HP-CALENDAR` with `HK-CALENDAR` |
| PR3 Trips | Days, places, moving dates, saved starts, printing | PR1; `HP-DAYS`, `HP-PLACE`, `HP-SHIFT` |
| PR4 Hand-offs | Repairs, PickProject, links. The app that comes later builds a join on both sides, so Shopping comes with Kitchen, Costs with Money and the link of a learning item with School | PR1; Home & Auto's repairs |
| PR5 Options | Plan, Notes, Code | PR1; `HC-CONTEXT` for each mounted screen |
| Later | Time, zones on events, import, a project page under School | `HP-TIME`, `HP-ZONE` |

**Acceptance scenarios** (`test/acceptance/Projects/`, run when asked):

- `ChildProjectWalk`: a child starts "Rocket", adds six things, two with steps, photos and a picture, gives one to a
  parent, finishes it and deletes another project. No adult had to act and no adult got a notice but the one who was
  given something.
- `PrivateProjectWalk`: an organizer with every capability, and another child, search, count, list, export, open by
  address, read by REST and clone. None finds a trace of a member's private project, its things, files or repository.
- `ReunionWalk`: a relative who belongs to another household on the server, and a friend who has a BOSS account there,
  accept an invitation and take part. They see the project, its days, conversation and chosen files. Requests for
  another project, the household's people, costs, a linked repair and a project file not chosen are refused. After the
  last day so is everything else.
- `TwoSuitesWalk`: Bob has household and business projects, with both suites open in two tabs. Neither suite lists or
  changes the other's project. Every link stays in its suite. A thing done in HOME is in no timesheet, report or
  approval of the business.
- `RenovationWalk`: stages, things with days, a repair in Home & Auto, an item on the shopping list, two purchases in
  Money, one from a private account. The project shows each once. The member who may not see the private account sees
  the other amount, and nothing about the private one but what Money's answer says. It needs Kitchen and Money, and is written with
  Money.
- `TripWalk`: a trip from the shipped start with dates; places with and without a point; the trip moves by a week and
  unfinished things move with it; the day's plan is in Today; the pages print.
- `PlainWordsWalk`: every HOME Projects page, in one mode, as a member with all options on: no text about billing,
  rates, clients, health, sprints, approval or timesheets.
- `SchoolLinkWalk`: a science project linked to a learning item. Its things are in Today once; finishing it completes
  nothing in School; a helper who is not on the project does not see that there is one.

Regression specs: `set#ProjectAudience` for each pair of audiences, the three roles against each write, moving dates,
the reading of a start file, pasting an indented list.

## 17. Framework and data needs

| ID | Need | Kind | Where | Used by | Specification |
| --- | --- | --- | --- | --- | --- |
| `HP-CREATE` | Starting projects without managing all | service type | Mantle | NewProject | `requireProjectCreate` in [WorkAccess.js](../../mr-mantle/service/mantle/work/WorkAccess.js) asks for `PROJECT_MANAGE`, which also makes its holder manage every project they see. Accept `PROJECT_ADD` for the organization of the new project, and `PROJECT_OWN` for one owned by the person with no organization. The same for `clone#Project`, and for `writeMap` in [WorkScope.js](../../mr-mantle/service/mantle/work/WorkScope.js), which lets only a holder of `PROJECT_MANAGE` write a project before its people are on it. The two permissions as seed data, in no group of a business. With it the rules of `HouseholdTasks.js`: who may be put on a household's project and its things, and a person's own task moved into one |
| `HP-FIND` | Work of one context | service type | Mantle, BOSS | all lists; Today, Commons' tasks | `get#VisibleProjectInfo` answers every project a person has a role on, and [WorkScope.js](../../mr-mantle/service/mantle/work/WorkScope.js) finds all work a person owns or is on, of any organization. Built for tasks and events (`Households.js` `here`, `ofHome`), and for a household's own projects. Left: a project with the mark `isPersonal` is HOME's alone, with its things, stages, events and templates; `get#VisibleProjectInfo` asks whether a part reaches the person (`WorkGiven.js`); and a business's administrator, for whom services skip the check of each project (`allProjects`) or a record's rule (`get#RecordLinkInfo`), gets no household's or person's project from them. Their own tasks of no project stay in both. Rows that name a private project or a thing in it (comments, files, mail, tags, followers) are found by who finds it, by [a rule](impl-projects.md#rows-that-name-a-private-record) that School, Kitchen and Money add their records to. `find#WorkItems`, `get#UserTodayItems` (`HC-TODAY`), the tasks lists and search follow it; CalDAV, which has no context, gives all of the person's tasks |
| `HP-ROLES` | Who takes part | service type, seed data | Mantle | all | In `get#ProjectAccess` and `get#TaskAccess`: with `WstOrgTakesPart` the organization's current members work in the project; a person whose only role is `Watcher` reads and does not change; `PROJECT_MANAGE` for a household makes its holder a manager of the household's projects, and of no person's own. For a business it is as today, as are the roles of clients and vendors. `get#VisibleProjectInfo` answers the projects a person works in as a list of its own, beside those they have any role on (`memberProjectIds`), and the places in Mantle and BOSS that take the second for the first change over. The same answer in `get#FullCalendarData` and `check#EventAccess`, `check#GitRepositoryAuthz` and Smithy's `projectRank`, and `sync#ProjectDocsSpaceUsers`. A thing of a household's or a person's project is seen through the project alone, not by having made it. In BOSS a watcher then no longer changes, pushes or edits pages, and is told so in its release notes |
| `HP-GUEST` | An invited person on one project | service type | Mantle, framework | People | The kind *project* of `HouseholdInvited.js`. An accepted household invitation that names the project lets that person be put on it, whoever they work for (`mayPutOn`). The same project in what a guest reaches and in what ends with their place (`HouseholdGuests.js`, `HouseholdOutside.js`, `HouseholdThings.js`), and the app turned on for them. For a guest on the project, with `EXTERNAL_USER` or without: its conversation, and those of its files marked for guests, through `get#DriveAccess` by path; no listing of the drive. Their part ends with their place |
| `HP-LINKS` | Project services without BOSS's paths | service type | Mantle, BOSS, HOME | ItemDetail, all mounts | About 150 lines in 40 files under `service/ironstone`, `screen/Projects` and `screen/Shared` have `/qapps/Projects` or `//Projects` written in. About 50 of them, in 10 service files and 4 screens, are in what HOME calls or mounts; the others stay. They take the address from `shared/AppPaths.js`, which gets the pages project, item and stage. Mantle's `RecordRoutes.js` learns the same pages, so that a notice, a mail and a search hit of a project's thing open in HOME |
| `HP-PAGE` | WorkItemDetail for HOME | service type | BOSS | ItemDetail | Built for a household's tasks: a row `HomeCommons` in `CONTEXTS`, `mountPolicy` for words and left-out parts, Undo. Left: the row `HomeProjects`, the facts of a project's thing in HOME's few, and the sections that an option of the project adds. The rows stay in the file |
| `HP-LIST` | The household list | XML Form element | HOME, framework | ProjectToDo, AllToDo | Mostly existing: `form-list` with views, `editable` and row selection, and in Commons' Tasks a quick-add form above the list, Done and Undo. To add: a check box in a row that sets a state in place, apart from the box that selects the row; the add line fixed at the bottom of a phone; paste of several lines |
| `HP-START` | Starts as files | seed data | HOME | NewProject | One JSON file for each start: name, line about it, things with steps, stage, days from start or end, options; texts through localization. Read by `get#Starts`, checked by a spec |
| `HP-SHIFT` | Dates that move together | service type | Mantle | NewProject, ProjectBasics | `clone#Project` clears all dates or, with `clearDates` false, keeps the old ones. It does the first even when new dates are given. Add `moveDatesBy`: start or end, so items, stages and events keep their distance to it; and a service that moves the open dates of an existing project by a number of days |
| `HP-UNDO` | Take back a change of status | service type | Mantle | ProjectToDo, ItemDetail, Today, Commons' tasks | Built: `mantle.work.TaskServices.undo#TaskStatus` (`WorkUndo.js`): the caller's own last change of one item, within ten minutes and when nobody else changed it since, back to the status before it, whatever the flow says, with the resolution, dates and percent it wrote and a request that followed it; removes the next one of a repeating item if untouched. Duplicates completed with it are taken back each by itself. Not for managed work. A chore goes to its own `reopen#ChoreOccurrence`, and a learning task to School's `reopen#LearningItem` |
| `HP-NOTICE` | Quiet changes | service type | Mantle | all; Commons' tasks, Chores, School | In work of a household, by the record's organization, the topic `WorkItemChanged` (built, `WorkNotices.js`) leaves out changes of status for everyone, followers included, and tells the owner, reporter and assignees only when they chose to follow its changes. A business's work is as before. Left: a person's own project and its things, which have no organization and are told of as a business's; they become quiet too. A person's own task of no project stays as it is. `WorkItemAssigned` stays for the items of a project; a household's task of no project sends none (design-core-apps.md §6.5) |
| `HP-DAYS` | The day list | service type | Mantle, HOME | ProjectDays | `get#ProjectDays` as in §8.1; who may read and change a project's event by the project (`check#EventAccess`), but not an event that another app keeps; recurring events left out; at most 60 days |
| `HP-PLACE` | A point on work | data model, service type | Mantle | ProjectDays, ItemDetail, LocalMap | `WorkEffort.geoPointId`; a map adapter `workEffort` that reads by the project's or event's own access and saves for those who may change it (`other/MapPlaces.js` has the pattern); a layer of one project's points |
| `HP-ZONE` | Times in another zone | data model | Mantle, BOSS | ProjectDays, calendar | The two zones of §12.2, read by the calendar, ICS and CalDAV |
| `HP-DELETE` | Delete a project with its contents | data model, service type | Mantle | ProjectSettings | A date of deletion on the project. `get#VisibleProjectInfo`, the organization filters and what reads past them leave it out with all under it: a record by its id, calendars, CalDAV, Today, notices, search, git, its pages and its files by path. A job removes them with files, messages, notes and other apps' links to them after 30 days, undo until then. Refused with invoices, billed time or approvals, so never for a business project that was used |
| `HP-TODAY` | Projects in Today | service type | HOME | Today | `get#ProjectTodayItems`: unassigned things due, the day's plan; items in the shape of core §5.2. BOSS's service of the same name stays BOSS's |
| `HP-CALENDAR` | The Projects layer | seed data, service type | HOME | Calendar | A projected calendar as `HK-CALENDAR` makes one, over the person's projects. `HK-CALENDAR` is built with this app, the first that needs it |
| `HP-OUTBOX` | Check off and add without a connection | protocol client | HOME, over `HK-PAGEQUEUE`; then `HK-APPOFFLINE` | ProjectToDo | Done, not done, skip and add, each with its operation key; a thing changed meanwhile keeps the newer state and says so. In an open page first; in the apps after a restart only with `HK-APPOFFLINE` |
| `HP-TIME` | Time that is nobody's timesheet | service type | Mantle | the option Time | Nothing of it is built. `check#TimeEntryTimesheet` leaves the entry without a timesheet when its work belongs to a household or a person; finds, lock, approval, payroll and billing leave such entries out |

Needs of other files used here: `HC-SCOPE`, `HC-CONTEXT`, `HC-AUDIENCE`, `HC-MOUNT`, `HC-TODAY`
([core apps](design-core-apps.md#17-framework-and-data-needs), built), `HS-HELP` ([School](design-school.md)) and
`HK-PAGEQUEUE` ([Kitchen](design-kitchen.md)), which Home & Auto builds before, `HK-CALENDAR` (Kitchen), which is built here, and
`HK-APPOFFLINE` (Kitchen, and [its own plan](impl-app-offline.md)), which comes later.

## 18. Decided

The user's decisions of December 27, 2026 that apply here: one household ledger (so a project keeps no money of its
own), Chores as its own app over Home & Auto's records (so repeating housework is not a project), and `Watcher` read
only in BOSS as well as HOME (`HP-ROLES`), with a line in BOSS's release notes, since a watcher who works in a
business project needs another role. Of December 31, 2026: a person's own task made in HOME gets the mark of a private
project (§4.1), so an administrator with no organization does not find it; a child may ask somebody of a trusted
household into a project of their own, as into an album; and a child may turn on Code and push, with no SSH key and
nothing that runs on the server. The rest is this draft's:

| Decision | Notes |
| --- | --- |
| HOME has its own project page and lists, over the same records and services | BOSS's page is mostly what a household should not see. Nothing about a project is stored in a second way |
| A private project belongs to a person and has no organization | The organization filter finds all work of an organization, so a private one of the household would rest on every service remembering. It also goes along when a person leaves |
| A household project has nothing hidden in it | One audience for the project, its things, files and conversation |
| Three roles in words; everyone in the household takes part in its projects | Nobody has to be added to help |
| Projects start at Only you, except Home improvement and Trip | The initial design lets new household *tasks* be shared; a project often starts as an idea |
| A child's projects are not reported, counted or shown to an organizer | Initial design §1.1 |
| The states are words over Mantle's `Default` flow; no new status or flow | The same statuses as chores and repairs |
| Shipped starts are files; saved starts are template projects | Template rows with no owner would show in BOSS |
| A person's own project has a mark, made with it | An owner can be changed, and a business's project can have a person as one |
| Keys are made, not asked for, and shown only with Code | A name-based key tells others that a project exists |
| Trips are ordinary projects with events, not a new kind of record | They are then in calendars and on phones |
| Requests, sprints, releases, components, health and reports are left out for good | None helps a household, and each adds words |
| Time is left out until it can stay off the business timesheet | One timesheet a week for each person, whoever the work is for |

## 19. Open

| Question | Recommended answer | If different |
| --- | --- | --- |
| May everyone in the household change any household project? | Yes. A setting lets the ones who run it say "only the people on it" | Off by default means adding people before they can tick something |
| Should a new project ask who it is for, or just start private? | Ask, with the answer filled in as in §5.2 | Always private is simpler, and leaves shared projects to a second step |
| May a child start a household project? | Yes. It is how a child proposes something for all | `PROJECT_ADD` becomes `add` for a child |
| May an organizer delete a household project that others work in? | Yes, after the dialog names them, with 30 days to bring it back | Only the one who started it |
| Is a page a guest can open without an account wanted, for a party's guest list? | No in the first releases. The printed days and a calendar file cover most of it | It needs a public page with its own limits, as Files' links have |
| Should the starts Home improvement and Trip turn Costs on? | Yes. It shows to people who have Money | Someone turns it on in Settings |
| Should Days be in the first slice? | No. A trip works as a list with days until PR3 | PR1 grows by `HP-DAYS`; the first release is later |
