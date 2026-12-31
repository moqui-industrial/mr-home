# IronStone HOME — School design

December 31, 2026 — checked against the code and corrected. [Its implementation plan](impl-school.md) has the phases and
the findings of that check (FS1 to FS60). Nothing of this app is built yet.

School is for learners of any age in a household, for the adults who plan with them, and for a tutor or co-op teacher
who is invited to one course. It covers work brought home from a school and learning organized at home from an
established curriculum. Its areas are My learning, Planner, Subjects & curricula, Resources, Portfolio & records, and
Settings.

**Inputs:** [initial-design §3.4](initial-design.md#34-school-schoolwork-at-home-and-basic-homeschooling) (scope),
[§1.1](initial-design.md#11-design-guideline-child-autonomy-enablement-and-safety) (children),
[§4](initial-design.md#4-accounts-organizations-and-sharing) (accounts); the user's decision of December 27 on the first
records (§16); [design-core-apps.md](design-core-apps.md) for the shell, Today, the household context and `HC-SCOPE`;
BOSS [Projects §5](../../mr-boss/plan/design-projects.md#5-work-items) (work items), [Commons §7, §9 and
§10](../../mr-boss/plan/design-drawers-commons.md#7-calendar-and-schedules) (calendar, files, wiki) and [People
§10](../../mr-boss/plan/design-people.md#10-skills-and-training) (training, not reused: §16); Mantle `entity/work`,
`service/mantle/work`. In this file "proposed" means that nothing of the kind is in the source today. The needs of the
core apps (`HC-`), `HP-UNDO` and `HP-NOTICE` are built.

**Sections:** [1 shell](#1-shell) · [2 screens](#2-screens) · [3 how School works](#3-how-school-works) · [4 My
learning](#4-my-learning) · [5 Planner](#5-planner) · [6 subjects and curricula](#6-subjects-and-curricula) · [7
resources](#7-resources) · [8 portfolio and records](#8-portfolio-and-records) · [9 settings](#9-settings) · [10 records
and rules](#10-records-and-rules) · [11 children and access](#11-children-privacy-and-access) · [12
references](#12-what-the-references-show) · [13 documents](#13-documents-imports-and-exports) · [14
delivery](#14-delivery-and-acceptance) · [15 needs](#15-framework-and-data-needs) · [16 decided](#16-decided) · [17
open](#17-open)

---

## 1. Shell

### 1.1 Root, groups and capabilities

Root `mr-home/screen/School.xml`, route `School`, icon `sym_o_school`, artifact group and user group `HOME_SCHOOL`. The
root grant opens navigation only. It needs neither the Projects nor the Commons root. School is off for everyone at
first. It turns on for a person when an organizer turns it on in Household, or with their first `Learner` or
`LearnerHelper` row, by a rule of HOME on those records ([core design
§3.5](design-core-apps.md#35-membership-bundles-and-roots)): whoever adds a helper need not hold the right to turn apps
on. Turning it off hides the pages and ends no row.

Who may do what for a learner comes first from the learner's own list of helpers, not from a role in the household:

- **The learner** acts on their own plan because they are the learner (§11). No capability is needed.
- **A helper** is a person on that learner's list (`LearnerHelper`, §10.1): for everything, or for one course; with or
  without the right to keep records. The learner sees the list, and every change to it is told to them.
- **An organizer who is not on the list** can add a child as a learner and put people on that child's list, and does not
  see the plan.

The capabilities below are granted per household (`HC-SCOPE`). They come with the app: a bundle's row for each names
School, by the field that Home & Auto adds, so turning School on brings them.

| Capability | Allows | Organizer | Member | Child | Guest |
| --- | --- | --- | --- | --- | --- |
| `LEARNING_MANAGE` | Add and end child learners, change a child's helpers, school years, terms and days off (one for a single learner that learner and a helper for every course can make too), School settings | yes | no | no | no |
| `LEARNING_LIBRARY_EDIT` | Household subjects, curricula, outlines and resources | yes | add | add | no |
| none (the learner) | Own subjects, plan, notes, portfolio, learning days; suggest a resource | if a learner | if a learner | if a learner | no |
| none (`LearnerHelper`) | Plan with the learner; keep records when the row says so | when listed | when listed | when listed | when listed, for one course |

`LEARNING_LIBRARY_EDIT` can be given to a member or an older child who wants to build their own outlines.

### 1.2 Menu and landing

- My learning — `School/MyLearning`
- Planner — `School/Planner`
- Subjects & curricula — `School/Subjects`, with Curricula and Outlines
- Resources — `School/Resources`
- Portfolio & records — `School/Records`, default Portfolio, with Checklist, Learning days and Print & export
- Settings — `School/Settings` (`LEARNING_MANAGE`); a learner opens their own part of it from My learning, as Who can
  see my schoolwork

**Landing.** My learning for someone who is a learner. For a helper who is not, the Planner with their learners. A guest
has only the Planner and Resources, each limited to the course they were invited to. An entry a person cannot use is
left out.

### 1.3 What School gives the shared shell

| Contribution | What |
| --- | --- |
| Today source | `ironstone.home.SchoolServices.get#TodayItems`: the learner's own planned items and due schoolwork, "From earlier" items as ordinary items, and for a helper only requests for help or review addressed to them. Never "overdue" for a planned day (§10.4). `ironstone.home.SchoolServices.act#TodayItem` does Start, Done, Ready to review, Skip and Needs help from Today, in the household of the item. The source is asked wherever School is on for the person in any household, not only in the one in use (§11) |
| Calendar layer | School, read-only, off until chosen (`HS-CALENDAR`): one all-day line per learner and day, such as "Ada: Math 12, Reading ch. 4", which opens that learner's week, and each real due date. Outings and lessons at a set time are ordinary events already |
| Quick create | Schoolwork (title, subject, due), Portfolio item (a photo or file from the phone), Learning day |
| Search and palette | Learning items, courses, outlines, resources and portfolio items, each by the rule in §10.2. A private item is found by its learner only |
| Notification topics | `WorkHelpAsked` and `WorkHelpAnswered`, for help and review (`HS-HELP`); `LearningPlanChanged` (someone else changed my plan, one notice a change), `LearningAccessChanged` (who can see my schoolwork). There is no topic for finishing, skipping or moving work |
| Hand-offs | To Money: `RecordSpending` from a curriculum or resource, with the category hint `School`. From Media: "Add to my school records" on a finished book opens AddPortfolioItem (§8). Media, Files, wiki and Maps are opened from a resource (§7) |

## 2. Screens

| Screen | Path | Archetype | Impl | Purpose | Main record | Reused | Roles | Scope | Context |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| MyLearning | `School/MyLearning` | landing | xml | The learner's day and week, with adding and finishing work | `LearningItem` | own | learner | first | none |
| LearningItemDetail | `School/MyLearning/LearningItemDetail` | detail | xml | One piece of learning: what to do, with what, help and review | `LearningItem` | own | learner, helper | first | `LearningItem learningItemId` |
| WeekPlanner | `School/Planner` | calendar | qvue | A week for one or more learners, by day and subject | `LearningItem` | own | learner, helper, guest | first | `Learner learnerId`, week |
| CatchUp | `School/Planner/CatchUp` | dialog | xml | Move a plan after missed days, with a preview | `LearnerCourse` | own | learner, helper | first | `Learner learnerId` |
| CourseDetail | `School/Planner/CourseDetail` | detail | xml | One learner's course: order, pace, coverage and forecast | `LearnerCourse` | own | learner, helper, guest | first | `LearnerCourse learnerCourseId` |
| Subjects | `School/Subjects` | list | xml | The household's subjects, each with its courses, outlines and guide page | `LearningSubject` | own | app, not guests | first | none |
| Curricula | `School/Subjects/Curricula` | list | xml | The curricula the household uses | `Curriculum` | own | app, not guests | first | none |
| CurriculumDetail | `School/Subjects/Curricula/CurriculumDetail` | detail | xml | One curriculum: edition, source, materials, outlines | `Curriculum` | own | app, not guests | first | `Curriculum curriculumId` |
| OutlineDetail | `School/Subjects/OutlineDetail` | detail | xml | Units, topics and activities in order, and who is using it | `LearningOutline` | own | app, not guests | first | `LearningOutline learningOutlineId` |
| AssignOutline | `School/Subjects/AssignOutline` | dialog | xml | Start an outline for a learner with their own days and pace | `LearnerCourse` | own | helper, learner for self | first | `LearningOutline learningOutlineId` |
| OutlineChanges | `School/Subjects/OutlineChanges` | dialog | xml | Bring changes of an outline into a course that is using it | `LearnerCourse` | own | helper, learner for self | first | `LearnerCourse learnerCourseId` |
| Resources | `School/Resources` | list | xml | Links, books, videos, pages and things to learn with | `LearningResource` | own | app | first | none |
| Portfolio | `School/Records/Portfolio` | list | xml | Chosen work, reading and activities | `PortfolioItem` | own | learner, helper with records | first | `Learner learnerId` |
| PortfolioItemDetail | `School/Records/PortfolioItemDetail` | detail | xml | One item, its files and the learner's words | `PortfolioItem` | own | learner, helper with records | first | `PortfolioItem portfolioItemId` |
| Checklist | `School/Records/Checklist` | list | xml | The requirements the household chose, with what supports each | `LearningRequirement` | own | learner, helper with records | first | `Learner learnerId` |
| LearningDays | `School/Records/LearningDays` | list | xml | Learning days and hours entered by hand, with totals | `LearningDay` | own | learner, helper with records | first | `Learner learnerId` |
| PrintRecords | `School/Records/PrintRecords` | report | xml | Choose what goes in a printed or exported record | `Learner` | own | learner, helper with records | first | `Learner learnerId` |
| Learners | `School/Settings/Learners` | settings | xml | Learners of the household and who can see and plan with each | `Learner` | own | `LEARNING_MANAGE`; a learner for their own row | first | `Learner learnerId` |
| SchoolYears | `School/Settings/SchoolYears` | settings | xml | School years, terms, days off, outside school calendars | `TimePeriod` | own | `LEARNING_MANAGE` | first | none |
| RecordFiles, Chatter, LocalMap | under the root, hidden | panel | qvue | Files, comments and the map dialog on School's records | the host record | [Commons §9](../../mr-boss/plan/design-drawers-commons.md#recordfiles-sharedrecordfiles), [§15](../../mr-boss/plan/design-drawers-commons.md#chatter-sharedchatter), HOME's LocalMap | app | first | the host's |
| SharedCourse | `School/Planner/SharedCourse` | detail | xml | A course taken by several learners of different households | `LearnerCourse` | own | helpers | later | — |
| Results | `School/Records/Results` | list | xml | Marks, course results and transcripts | a later record (§10.7) | own | — | later | — |

Quick create's Schoolwork, Portfolio item and Learning day are forms of these screens (§4, §8). The `xml` screens draw
in `tui` as they are; WeekPlanner has a list for it (§5).

## 3. How School works

| Word on the screen | What it is | Record |
| --- | --- | --- |
| Learner | A person who learns, in one household | `Learner` |
| Helper | Someone who plans with a learner, or teaches them one course | `LearnerHelper` |
| Subject | Math, Reading, Piano | `LearningSubject` |
| Curriculum | The published course or book set the household chose: title, provider, edition, source | `Curriculum` |
| Outline | The household's own ordered list of units, topics and activities, usually following a curriculum | `LearningOutline`, `LearningOutlineItem` |
| Course | One learner taking one subject for a period, at their own pace. It may have an outline or none | `LearnerCourse` |
| Item | One piece of that learner's learning: a lesson, a chapter, tonight's worksheet | `LearningItem` |
| Task | The item once it has a day or a due date. This is the shared task that a phone's task list shows; Today shows it by School's source | `WorkEffort` |

The outline is a pattern. Starting it for a learner copies its activities into that learner's course as items. From then
on the learner's plan is theirs: it is reordered, skipped, replaced and finished without touching the outline or anyone
else.

```
Curriculum ── Outline ── units, topics, activities
                 │ start for a learner (copy)
                 ├── Ada's course ── items ── a task for each item that has a day
                 └── Ben's course ── items ── a task for each item that has a day
Schoolwork from a school ─────────── item ─── its task, at once
```

Only items near in time have a task. A year of six subjects for two learners is over two thousand items; as tasks with
no date they would fill every task list, count and phone that reads tasks. Days further ahead are a forecast, worked out
when shown and never stored, so there is nothing to repair when a week is missed. The rules are in §10.3 and §10.4.

## 4. My learning

### MyLearning

- **Layout:** landing for a phone first: one column, no counters. Three groups: **Today**, **From earlier** (planned for
  a past day and not done; shown only when there is one, in the same plain style), and **This week** by day. Below them
  **When you like**: items without a day. A learner in two households sees the work of both, each row with its
  household's name, and can show one alone (§11).
- **Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `AddSchoolwork` | list, first row; a dialog on a phone | Add work in one line | title, subject (choose or type a new one), due | `drop-down` with `combo-box`; due is optional | proposed `mantle.learning.PlanServices.create#LearningItem` | Gibbon student homework; Commons `NewTask` |
| `MyItems` | list | The day and the week | state button, title, subject chip, resource link, due if there is one | two taps at most: Working on it, Done; swipe-free row menu: Move, Skip, Ask for help. A press without a network waits on the page (`HK-PAGEQUEUE`) | proposed `ironstone.home.SchoolServices.get#MyLearning`; `finish#LearningItem`, `start#LearningItem`, `place#LearningItem`, `skip#LearningItem` of `mantle.learning.PlanServices` (proposed) | Kolibri learner home; homeschool week schedule |
| `MyRequests` | list, read | My open requests for help or review, and answers | item, person, their answer | Take back, on an open or an answered one | proposed `mantle.work.HelpServices.find#WorkHelp` (`HS-HELP`), `withdraw#LearningHelp` | new; these are the full fields |

- **Actions:** Done (primary on each row), Add. Done never asks for a confirmation and offers "Add to portfolio" in its
  message. A finished item can be reopened the same day or later.
- **States:** with nothing set up the screen is only `AddSchoolwork` with its cursor, "What do you have to do?" and one
  line on who can see it. An adult who is not a learner is asked "For me" or "For someone in the household" once.
- **Devices:** phone; `tui` by the XML macros, with `d` for Done and `a` for Add.
- **Source:** initial-design §3.4; Kolibri `plugins/learn`; homeschool `students/models.py` week schedule.
- **Needs:** `HS-PLAN`, `HS-WORK`, `HS-HELP`.

**Homework only, in three screens.** No year, subject list, curriculum or outline is asked for at any point.

1. **My learning, empty.** The learner types "Fractions worksheet", types "Math", picks Thursday, Enter. The service
   makes them a learner of the household, makes a subject of their own named Math, the item and its task. "Only you can
   see this" stands under the row, with Share.
2. **The item** (LearningItemDetail), if they open it: add steps, a photo of the sheet, a reminder, or ask for help.
3. **This week** on My learning, or the Planner: Thursday's worksheet with whatever else is due, to be spread over the
   days.

A learner whose helpers were set up first starts at the same screen 1, with "You and Carol can see this" under the row.

### LearningItemDetail

- **Layout:** detail, one page without tabs. Header: title (edited in place), subject and course, the everyday state
  with its buttons, day and due. A dialog shows the same page for an item that has no task yet.
- **Sections and tabs:** What to do (instructions, unit, goal); Use this (resources with what to use of each, such as
  "pages 40–52"); Steps; Files; Help and review; Comments; at the foot **Who can see this** in words and, for a helper
  with records, What it counts toward (requirements it supports).
- **Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `ItemFields` | single, edited in place | Change the item | title, instructions, subject, day, due, expected minutes, optional | `editable`; a field changed by someone else meanwhile is not overwritten | `update#LearningItem` (proposed) | Projects "Fields in place" |
| `ItemSteps` | list, first row | Break it down | step, done | Enter adds the next | proposed `store#LearningStep`, `finish#LearningStep`, `end#LearningStep`: tasks under the item's task, which the task services refuse to a helper (§10.4) | Projects `SubItems` |
| `MoveItem` | dialog | Another day | day, keep on that day | next learning days of the course as buttons | `place#LearningItem` | homeschool bump; Gibbon `planner_bump.php` |
| `SkipOrReplace` | dialog | Not doing it, or doing something else | skip, or replace with (title, resource) | | `skip#LearningItem`, `replace#LearningItem` (proposed) | initial-design §3.4 |
| `AskForHelp` | dialog | Ask a person | person, message (optional) | helpers first, then other people of the household who have School; says "Ben will be able to see this item" for one who is not a helper. School always names a person, never anyone in the household | proposed `mantle.learning.ReviewServices.ask#LearningHelp` over `HS-HELP` | new |
| `ReadyToReview` | dialog | Ask someone to look | person, message, files to show | | `ask#LearningHelp` with kind review; a required review holds Done until it is answered (§10.5) | Projects review status |
| `AnswerReview` | single | The helper's answer | Looks good, or Please look again; words | no mark, no score | proposed `mantle.learning.ReviewServices.answer#LearningReview` | Gibbon homework feedback, without marks |
| `ItemReminder` | dialog | The learner's own reminder | when, by notification | before a due time; for a day with no time also at an hour of that day, which Mantle's reminders cannot do today (§15, `HS-WORK`) | `mantle.work.EventServices.store#WorkEffortReminders` | Commons reminders |
| `ItemFiles`, `ItemComments` | component | Files and comments | | `record-files`, `chatter` showing comments only (`HS-CHATTER`) | Shared RecordFiles and Chatter | |

- **Actions:** Working on it; Done; Ready to review when a review is required. More: Move, Skip or replace, Ask for
  help, Add to portfolio, Do together (§10.6), Do again (a new item; the finished one stays as it is), My private note,
  Remove (one the learner added themselves).
- **My private note** opens a page in the learner's own notes ([Commons
  Notes](../../mr-boss/plan/design-drawers-commons.md#notes), `ensure#UserNotesSpace`). The item page shows the note to
  its writer only, and nobody else is told that one exists (`HS-NOTE`). It says what HOME says of all notes: "only you,
  and who runs this server".
- **Navigation:** from My learning, the Planner, Today, a notification, search and a linked project.
- **States:** steps still open on Done: "Two steps are open. Finish them too?" A helper has the same page with the
  actions their row allows. A required review says so in the header before work starts: "Carol looks at this before it
  is done".
- **Devices:** phone. `tui`: the same page; dialogs open as screens.
- **Source:** Kolibri lesson page; Frappe LMS `course_lesson`; Projects WorkItemDetail for steps and files.
- **Needs:** `HS-PLAN`, `HS-WORK`, `HS-FLOW`, `HS-HELP`, `HS-NOTE`, `HS-CHATTER`, `HS-RECORDLINK`.

## 5. Planner

### WeekPlanner

- **Layout:** calendar as `.qvue`: days across, subjects down, one learner; or learners down when a helper chooses
  several. Each item is a card with its title and state. Left rail: the courses, each with its next items to drag in,
  and **Not placed**. Days off are shaded with their name. A layer shows the outside school's events and the household
  calendar.
- **On a phone and in `tui`** the planner is an XML list by day (`PlannerDays`), one learner at a time, with Move in
  place of dragging. It is the same data and the same transitions.
- **Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `WeekGrid` | component | The week | day, subject, items, day off, total expected minutes of a day | drag to a day or back to Not placed; a dragged item stays on that day (§10.3) | proposed `ironstone.home.SchoolServices.get#WeekPlanner`; `place#LearningItem` | homeschool week schedule; Homechart Plan |
| `PlannerDays` | list | The same by day | day, title, subject, state | row menu: Move, Skip, Hold on this day | same | new; these are the full fields |
| `FillWeek` | dialog | Place the next items | learners, courses, up to day | preview of what goes where; the result can be edited before saving | `plan#LearnerWeek` with `previewOnly`, then without (proposed) | homeschool `students/models.py` `_build_course_tasks` |
| `AddToWeek` | dialog | One item on a day | title, subject, course, day, learners, time and place | with a time, place or several learners it also makes an event (§10.6) | `create#LearningItem`, `join#LearningActivity` (proposed) | Gibbon `planner_add.php` |
| `FromSchoolCalendar` | dialog | Use an event of the outside school | Add as schoolwork, Make it a day off | says when it was added already, by an item that the person finds | `create#LearningItem` with the event as its source; `store#LearningDayOff` | new; these are the full fields |

- **Actions:** Fill this week (primary), Catch up, Add, Print the week, previous and next week, copy last week's
  outings.
- **States:** a week with no learning days says "Spring break, no school planned". Expected minutes are the planner's
  own help; they are never offered as hours done (§8).
- **Devices:** desktop and tablet as a grid; phone as `PlannerDays`.
- **Needs:** `HS-PLANNER`, `HS-PLAN`, `HS-DAYOFF`, `HS-CALENDAR`.

### CatchUp

Used after an illness, a trip or a week that went another way. It is offered in the Planner and on CourseDetail, never
pushed as a warning. A course that plans by itself has carried on already (§10.3), so there it serves to skip work or to
do a little more.

- **Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `CatchUpChoice` | single | What happened and what to do | learners, courses, days missed, mark them as days off, what to do, note (optional) | radio: **Carry on from here** (default), **Skip what was planned**, **Do a little more** (extra items on chosen weekdays until a day) | `preview#PlanShift` (proposed) | Homeschool Planet's reschedule helper; Gibbon bump forward |
| `CatchUpPreview` | list, read | The effect before saving | course, items that move, new day of each planned item, forecast finish before and after, target | items that stay because they are held, have a real due date or are shared are listed apart, each with Move too | same; `apply#PlanShift` | homeschool `schoolyear_forecast.html` |

- **Do a little more** is kept with the course (`extraWeekdays`, `extraThruDate`): one item more on those weekdays until
  that day, also as the plan moves on. The items that are not held are placed again from today (§10.3).
- **Actions:** Save the new plan (primary); Undo is offered in the message and on CourseDetail's list of changes
  (§10.4).
- **Needs:** `HS-PLAN`, `HS-DAYOFF`.

### CourseDetail

- **Layout:** detail. Header: subject and course name, learner, curriculum with its edition, period, weekdays and pace,
  a status chip (Not started, Active, Paused, Finished, Stopped).
- **Sections and tabs:** **Plan** (units with their items: done with its day, planned with its day, ahead with its
  forecast day in muted text, skipped, replaced); **Coverage** (per unit: done, planned, ahead, skipped; counts, no
  percentage of the learner); **Changes** (what was done to the plan as a whole, by whom, on which day, why; §10.4);
  **About** (goals, resources, guide page, who can see).
- **Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `CoursePlan` | list, `view-tree` | The order of work | title, state, day or forecast, expected minutes, optional | drag to reorder; add, skip, replace; select several to move or skip | `get#CoursePlan`, `move#LearningItem`, `skip#LearningItem` (proposed) | homeschool `course_tasks.html`; Gibbon unit blocks |
| `CoursePace` | single | Pace | weekdays, items a day, start, target end, planning (by itself, by hand, routine) | shows the forecast finish as the pace is changed | `store#LearnerCourse` (proposed) | homeschool `CourseForm` |
| `CourseItems` | dialog | Add several items | one title per line, or "Lesson 1 to 30" | | `create#LearningItems` (proposed) | homeschool `bulk_create_course_tasks`, and `create_copies` for a numbered run |
| `PlanChanges` | list, read | History of the plan | day, who, what was done (no list of items), note, Undo | | `undo#PlanChange` (proposed) | new; these are the full fields |

- **Actions:** Plan the next days; Catch up; Pause or Resume; Finish; Start again for another learner or year; Changes
  from the outline when there are any (OutlineChanges).
- **States:** when the forecast passes the target: "At this pace it finishes June 12, two weeks after the term" with the
  three ordinary answers: more a day, skip optional items, move the target. The text is informational, not a warning
  color.
- **Devices:** phone for reading and small edits.
- **Needs:** `HS-PLAN`, `HS-MODEL`.

## 6. Subjects and curricula

### Subjects

- **Layout:** list, one row a subject: name, color, the learners taking it now, its outlines, its guide page. Subjects a
  learner typed for themselves are listed for that learner only, with **Make it a household subject**, which can join it
  to an existing one.
- **Forms:** `SubjectEdit` (dialog: name, color, order, guide page) over proposed
  `mantle.learning.CurriculumServices.store#LearningSubject`; `merge#LearningSubjects`. Derived from Gibbon departments
  and courses.
- **Actions:** New subject; Start an outline; Open the guide (a wiki page made on first use, §7).
- **Needs:** `HS-MODEL`, `HS-WIKI`.

### Curricula and CurriculumDetail

- **Layout:** list of cards (title, provider, edition, subject, used by), and a detail with About, Materials (resources)
  and Outlines.
- **Forms:** `CurriculumEdit` (single: title, provider, author, edition or version, subject, source link, identifiers,
  notes) over `store#Curriculum`; derived from Frappe LMS `lms_course` without content or price.
- **Actions:** New outline from this curriculum; New edition (`copy#CurriculumEdition`: a new record that names the one
  it replaces, so courses taken with the old edition keep it); Record purchase (Money's `RecordSpending`; what was spent
  is read back with `get#SpendingForRecord`, HF-16 of [design-money.md](design-money.md), and no amount is kept here).
- **States:** a curriculum in use keeps its title, provider and edition; "To use another edition choose New edition".
- **Needs:** `HS-MODEL`.

### OutlineDetail

- **Layout:** detail with the outline as a tree list: unit, topic, activity; per activity its kind, expected minutes,
  optional mark, target week, resources and instructions. A side box lists the courses using it.
- **Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `OutlineHeader` | single | What it is | name, subject, curriculum, description, guide page | | `store#LearningOutline` (proposed) | Gibbon `units_edit.php` |
| `OutlineTree` | list, `view-tree` | The order | title, kind, expected minutes, target week, optional | drag, indent and outdent; edited in place | `store#OutlineItem`, `move#OutlineItem`, `end#OutlineItem` (proposed) | Gibbon unit blocks; Frappe LMS chapters and lessons |
| `PasteItems` | dialog | Enter a table of contents fast | text: one line each, an indented line goes under the one above; or a numbered run such as "Lesson 1 to 120" | preview as a tree | `create#OutlineItems` (proposed) | homeschool bulk task form |
| `OutlineItemEdit` | dialog | One activity | title, kind, instructions, goal, expected minutes, target week, optional, resources | markdown | `store#OutlineItem`, `link#LearningResource` | Frappe LMS `course_lesson` |

- **Actions:** Start for a learner (AssignOutline, primary); Duplicate; Retire; Export and Import (§13).
- **States:** the box of courses says "Ada and Ben use this outline. Changes here do not change their plans until you
  bring them in." After a change it has **Review for Ada**, **Review for Ben**. A viewer sees only the learners they
  help.
- **Needs:** `HS-MODEL`, `HS-PLAN`.

### AssignOutline

- **Forms:** `AssignForm` (single): learner or learners, course name, school year or term, first day, start at (a unit,
  for a learner who is partway), leave out (units), weekdays, items a day, target end, planning (by itself or by hand),
  who can see. The forecast finish is shown beside the pace. Service `assign#LearningOutline` (proposed), one course per
  learner chosen, each on its own. Derived from homeschool course copying and Gibbon's deployment of a unit to a class.
- A learner may start an outline for themselves.
- **Needs:** `HS-PLAN`.

### OutlineChanges

- **Forms:** `ChangeRows` (list, bulk): each difference between the outline and this learner's course: new activity,
  changed text, other order, removed activity; for each what it would do, ticked by default for items ahead. Services
  `get#OutlineChanges`, `apply#OutlineChanges` (proposed). Derived from Gibbon's copy back and copy forward, with a
  choice per row.
- Items that are done, skipped, or changed by hand are listed as "stays as it is" and cannot be ticked. The rules are in
  §10.3.
- **Needs:** `HS-PLAN`.

## 7. Resources

### Resources

- **Layout:** list with a find bar (text, subject, kind) and cards on a phone. Groups: In the library, Suggested (for
  those with `LEARNING_LIBRARY_EDIT` and the person who suggested it).
- **Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `ResourceList` | list | Find something to learn with | title, kind, source, subject, where it is used | a mark for "Opens another website" | proposed `mantle.learning.ResourceServices.find#LearningResources` | Gibbon `resources_view.php` |
| `ResourceEdit` | dialog | Add or change one | kind, title, web address or HOME record, source (publisher, author), subject, how to use it | the kind decides the picker: address, Media item, file, wiki page, place, thing at home | `store#LearningResource`; `suggest#LearningResource` for others (proposed) | Gibbon `resources_manage_add.php` |
| `UseResource` | dialog | Attach it to work | outline, activity, course or item; which part | | `link#LearningResource` | Frappe LMS lesson content, as a link |

- **Kinds and how each opens:**

| Kind | Opens | Access |
| --- | --- | --- |
| Web page, video or course elsewhere | In a new tab. The framework shows a child the whole address first, or leaves it as text where the account's switch is off | None by HOME. The row shows the address and "Opens another website" |
| Book, video or audio of the household | Media's reader or player | Media's own check. A person without access is told whom to ask; School shares nothing |
| File | Files' preview | the file's own share |
| Wiki page | the page in the School wiki reader | the wiki's own rule |
| Place or saved map | HOME's LocalMap dialog | as Maps |
| Book or thing at home | Home & Auto's belonging if linked, else only its description and where it is | as Home & Auto |

- **Actions:** Add; Suggest (a learner, also from an item); Accept or Not now, with words back to the one who suggested
  it; Retire.
- **States:** a link that is broken is reported by a person; HOME does not fetch pages, check addresses or copy content.
- **Devices:** phone. `tui` lists the address as text to copy or open.
- **Needs:** `HS-RESOURCE`, `HS-MODEL`, `HS-WIKI`.

**Guides and notes in the wiki.** School makes one restricted wiki space for the household on first use, with a page per
subject and, when asked, a page per outline. The household's School users can read it and those with
`LEARNING_LIBRARY_EDIT` can write; the framework's page restrictions apply (`WikiServices.get#WikiPageAccess`). Guides
hold readable material and links. The outline holds the order, and nothing is read back from a page into the plan.
Learner notes are never in this space. A guest's course guide goes in a space of its own when a guest is invited,
because space access is by whole space. HOME's pages know only the household's space and one's own notes today
(`HouseholdPages.js`), so both kinds of School space are added there.

**Assist.** Optional. For a child it stays off until Child Assist exists ([initial-design
§6.1](initial-design.md#61-assist-ordinary-access-and-curated-child-options)); an adult has ordinary Assist under its
own access. A learner may ask it to break an item into steps, explain a page the household wrote, or draft a week, and
confirms each change. It gets no web address from a resource, marks nothing done, met or reviewed, and reads no private
note unless the learner attaches it.

## 8. Portfolio and records

One learner at a time, chosen at the top, with the school year or term. A helper needs the right to keep records on
their `LearnerHelper` row. The learner always sees their own, and each screen says "Carol and you can see this".

### Portfolio and PortfolioItemDetail

- **Layout:** list of cards by month: picture, title, subject, kind, the learner's words. Kinds: Work, Reading,
  Activity, From outside (a certificate or a result from a course elsewhere, as a file and words, never as a mark HOME
  calculates with).
- **Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `AddPortfolioItem` | dialog; whole screen on a phone | Keep something | kind, title, subject, day, files or photo, what I think about it | camera and `file`; for Reading: author, finished or not. Media opens it with the title, the dates and the learner's note filled in; it passes no progress | proposed `mantle.learning.RecordServices.store#PortfolioItem` | HSLDA record types (§12); Frappe LMS submissions, without assessment |
| `PortfolioRows` | list | Look back and choose | title, subject, kind, day, Include in records | `row-selection` to include or leave out | same | new; these are the full fields |

- An item a learner adds is **theirs alone until they share it**. One made from a finished item takes that item's
  audience. "Include in records" is only possible for a shared one.
- PortfolioItemDetail shows the files, the learner's words, the item it came from, comments, and the requirements it
  supports. Only its learner changes its words; a helper writes a comment.
- **Needs:** `HS-RECORDS`, `HS-RECORDLINK`.

### Checklist

- **Layout:** list grouped by subject: the requirement, where it comes from, target or due day, what supports it, and
  its state (Open, Met, Not needed). Beside a target of days or hours stands the current total.
- **Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `RequirementEdit` | dialog | What the household has to keep track of | title, kind (check, days, hours), target number, subjects it counts, place it counts (anywhere, at home), source text and link, due day | several subjects as chips | `store#LearningRequirement` (proposed) | Missouri's hours by subject and place (§12); new; these are the full fields |
| `AddSupport` | dialog | What shows it | a done item, a portfolio item, a file, a sentence | several at once; only items shared with helpers are offered, and one made private later is taken off | `add#LearningEvidence` (proposed) | Gibbon outcomes, by hand |
| `CopyRequirements` | dialog | Start a list | from another learner or year | due days moved by the difference of the years | `copy#LearningRequirements` (proposed) | |

- **Actions:** Mark met, Not needed, Open again: each is a person's decision with an optional note
  (`set#RequirementStatus`, proposed). Reaching a number, finishing a course or adding support never changes the state.
  The screen says so in one line: "HOME keeps your list. It does not decide whether a rule is met."
- HOME ships no list for any state or country, and no link that suggests one is current.
- **Needs:** `HS-RECORDS`.

### LearningDays

- **Layout:** a month as rows of days: day, kind, hours by subject, note, entered by. Above it the totals for the term
  and the year. Weekends and days off are muted and can still be learning days.
- **Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `DayEntry` | dialog | One day | day, kind (learning day, half day, no learning), rows of subject, hours and minutes, place, words; note | beside it, read only: what was finished that day, for memory | `store#LearningDay` (proposed) | homeschool `AttendanceReportContext`, entered instead of inferred |
| `SeveralDays` | dialog | A week or a range at once | days, learners, kind, rows of subject and time | preview; a day that has an entry is left as it is unless ticked | `store#LearningDays` (proposed) | |
| `DayTotals` | list, read | Totals | subject by term or month: days, hours, of which at home | CSV and XLSX | `get#LearningTotals` (proposed) | Homeschool Planet class hours report |

- **By hand only.** Nothing fills this in: not finished items, expected minutes, Commons time entries, timers, sign-ins
  or reading progress. What was finished that day is shown beside the form to help memory and is never copied into it.
- A household that needs only days leaves the rows empty. One that needs neither never opens the screen; no other screen
  asks for it.
- **Correction:** change or remove the entry. The day shows "Changed December 3 by Carol", and the earlier value is in
  its history. There is no lock. A printed record that was kept stays as it was printed (§13).
- **Devices:** phone. `tui`: the same list and form.
- **Needs:** `HS-RECORDS`.

### PrintRecords

- **Layout:** report: choices on the left, a preview of exactly what will be printed on the right (below on a phone).
- **Forms:** `RecordChoice` (single): learner, year or term; parts: courses and curricula, checklist, learning days and
  hours, reading list, portfolio items (each ticked), work finished by subject; heading text; include the learner's
  words or not. Services `get#LearnerRecord` (proposed) for the content, then print, PDF or zip (§13). Derived from
  homeschool `reports/contexts.py` (attendance, coursework, resources).
- **Rules:** nothing is included that is not ticked. Private items, notes, comments, help requests and plan changes are
  not offered. The screen says "Only items shared with you can be included" and gives no count of others. The learner
  can make and keep a record of their own at any time, including after they leave the household's School.
- **Needs:** `HS-EXPORT`, `HS-RECORDS`.

## 9. Settings

### Learners

- **Forms:** `LearnerList` (name, since, helpers); `LearnerEdit` (dialog: a child of the household or yourself, usual
  learning weekdays, may enter their own learning days, outside school's calendar); `Helpers` (list, editable rows:
  person, everything or one course, may keep records, from, thru). Services
  `mantle.learning.LearnerServices.store#Learner`, `store#LearnerHelper`, `end#LearnerHelper` (proposed). Derived from
  Gibbon guest roles on a lesson and Kolibri coach roles.
- The learner opens their own row and reads **Who can see my schoolwork** in plain words. They can add a member of the
  household as a helper, and end one they added themselves; an adult learner can end any. A change by an organizer is
  told to them.
- Whoever adds a learner becomes their first helper unless they untick it.
- **Needs:** `HS-MODEL`, `HS-RULE`, `HS-GUEST`.

### SchoolYears

- **Forms:** `YearEdit` (name, first and last day, terms under it); `DaysOff` (list, editable rows: name, first and last
  day, repeats, which learners); `HolidaySuggest` (days to pick from an outside calendar the household subscribed to, or from a
  holiday calendar that this server shares, Mantle's `WcatHoliday` categories without an owner; left out when there is
  neither, as HOME ships none); `SchoolFeed` (link an outside school's calendar to a learner). Services
  `store#SchoolYear`, `store#LearningDayOff` (proposed), `mantle.work.CalendarServices.subscribe#Calendar` (exists).
  Derived from homeschool `SchoolYear` and `SchoolBreak`.
- **Needs:** `HS-PERIOD`, `HS-DAYOFF`.

## 10. Records and rules

Everything in this section is proposed unless it is marked existing. The records are in Mantle, package
`mantle.learning`, in `entity/learning/LearningEntities.xml`, with services in `service/mantle/learning/`. The generic tools and
the entity REST get none of them (`generic-access="none"`), as with Media. Mantle names neither HOME nor BOSS.

### 10.1 Records

**Existing records used**

| Record | Used for |
| --- | --- |
| `mantle.party.Person`, `Party`, `PartyRelationship` | The learner and helpers as people; membership of the household. A family relationship grants nothing here |
| `mantle.party.time.TimePeriod` | School years and terms (terms by `parentPeriodId`), owned by the household in `partyId`. Needs two rows of `TimePeriodType` (`HS-PERIOD`). It has an organization filter rule already, but none that keeps a household's from an administrator. Its key allows one period of a type on a start day, so the household's learners share its years and terms |
| `mantle.work.effort.WorkEffort`, `WorkEffortParty` | The task of an item that has a day, and the event of a shared activity |
| `WorkEffortCategory` of type `WcatHoliday` | A source of holidays to copy from |
| `mantle.work.calendar.CalendarSubscription`, `CalendarShare` | The outside school's calendar, subscribed to and opened to the learner and their helpers |
| `mantle.record.RecordContent`, `RecordLinkType` | Files and comments of items and portfolio items |
| `moqui.resource.wiki.WikiSpace`, `WikiPage` | Guides, and the learner's own notes |

`WorkEffort` time entries, People's training records (`mantle.humanres.ability`) and `AttendanceDay` are not used. They
are made for employment: rates, payroll and an employer's organization come with them.

**New records**

| Entity | Fields that matter | Notes |
| --- | --- | --- |
| `Learner` | `learnerId`; `partyId`; `organizationPartyId`; `learningWeekdays`; `mayEnterDays`; `schoolCalendarId`; `fromDate`, `thruDate` | One row for each person in each household. Made on first use |
| `LearnerHelper` | `learnerId`, `partyId`, `fromDate`; `learnerCourseId` (empty: every course); `mayKeepRecords`; `addedByPartyId`; `thruDate` | Audit-logged |
| `LearningSubject` | `learningSubjectId`; `organizationPartyId`; `learnerId` (a learner's own subject); name, color, `sequenceNum`; `wikiPageId`; `thruDate` | A joined subject names the one it became |
| `Curriculum` | `curriculumId`; `organizationPartyId`; title, provider, author, edition, `sourceUrl`, identifiers, notes; `learningSubjectId`; `replacesCurriculumId` | Title, provider and edition are fixed once a course uses it |
| `LearningOutline` | `learningOutlineId`; `organizationPartyId`; name, description; `learningSubjectId`, `curriculumId`; `copiedFromOutlineId`; `wikiPageId`; `thruDate` | |
| `LearningOutlineItem` | `outlineItemId`; `learningOutlineId`; `parentItemId`; kind (unit, topic, lesson, reading, practice, discussion, experiment, outing); title, instructions, goal, expected minutes, target week, optional; `sequenceNum`; `changedDate`; `thruDate` | Ended, never deleted, once a course has copied it |
| `LearnerCourse` | `learnerCourseId`; `learnerId`; name; `learningSubjectId`, `curriculumId`, `learningOutlineId` and `timePeriodId` (the last three may be empty); goal; weekdays, items a day, first day, target end; `extraWeekdays`, `extraThruDate` (§5, CatchUp); planning (by itself, by hand, routine) and `routineTitle`; audience; `movedThruDay`; `statusId` | Status audit-logged. `movedThruDay` is the last day of the learner's that the job has closed |
| `LearningItem` | `learningItemId`; `learnerId`; `learnerCourseId` (may be empty); `learningSubjectId`; `outlineItemId`, `copiedDate`, `copiedSequence`, `isAdapted`; title, instructions, unit name, expected minutes, optional; `sequenceNum`; `plannedDay`; `isHeld`; `planRevision`; `workEffortId`; `eventWorkEffortId`; `sourceWorkEffortId`; `projectWorkEffortId`; `replacesItemId`; `reviewByPartyId`, `reviewedByPartyId`, `reviewedDate`; audience; `statusId`, `finishedDate`; `addedByPartyId` | `plannedDay` is a date with no time zone, and the task's start follows it (§10.4). The due date is the task's alone. `finishedDate` is a day too. `planRevision` rises as a person changes the day, order or state, and not as the job moves the item |
| `LearningPlanChange` | `planChangeId`; `actionId`; `learnerCourseId`; kind, note; `changedByPartyId`, date; `dayOffId` of a day off it made; the course's pace, planning and state before | What Undo reads, with a row of `LearningPlanChangeItem` for each item that it changed. One for each course; what one choice did for one learner has one `actionId`. Only an action on a plan makes one (§10.4) |
| `LearningPlanChangeItem` | `planChangeId`, `learningItemId`; the item's day, order and state before, and the `planRevision` it was left with | Found as its item is |
| `LearningDayOff` | `dayOffId`; `organizationPartyId`; `learnerId` (empty: everyone); name; `fromDate`, `thruDate`; repeats yearly | No reason is asked for |
| `LearningResource` | `learningResourceId`; `organizationPartyId`; kind; title, source, how to use it; `url` or `recordEntityName` and `recordId`; `learningSubjectId`; `suggestedByPartyId`; `statusId` (Suggested, In use, Retired) | No content of the source is stored |
| `LearningResourceUse` | `learningResourceId` with one of outline, outline item, course or item; which part | |
| `PortfolioItem` | `portfolioItemId`; `learnerId`; kind; title, day, `learningSubjectId`; the learner's words; author and finished (reading); result text (from outside); `learningItemId`; `recordEntityName`, `recordId` (a Media item); audience; `includeInRecords` | Files are `RecordContent` rows, which name no organization (§10.2) |
| `LearningRequirement` | `requirementId`; `learnerId`; `timePeriodId`; title; kind (check, days, hours); target; place counted; source text and `sourceUrl`; due day; `statusId`, with who and when | With `LearningRequirementSubject` rows. Not Mantle's existing `mantle.request.requirement.Requirement`, which is for procurement and projects |
| `LearningEvidence` | `requirementId` with one of item, portfolio item, file; or a sentence | |
| `LearningDay` | `learnerId`, `dayDate` (unique); kind (learning day, half day, no learning); note; `enteredByPartyId` | The day, kind and who are audit-logged, not the note |
| `LearningTime` | `learningDayId`, sequence; `learningSubjectId`; minutes; at home or elsewhere; words | The minutes, subject and place are audit-logged, not the words |
| `LearnerRecordCopy` | `recordCopyId`; `learnerId`; title, first and last day covered; made on, `madeByPartyId`; audience | A printed record that is kept (§13). Its PDF is a `RecordContent` row, which names no organization |
| `LearnerNoteLink` | `userId`, `learningItemId`, `wikiPageId` | Read by its own user only (`HS-NOTE`) |
| `mantle.work.effort.WorkHelpRequest` | Built by Home & Auto (`HS-HELP`) | Outside `mantle.learning`. School's requests name the `LearningItem`, never its task (§10.5) |

### 10.2 Who finds and changes what

One rule file, `service/mantle/learning/LearningScope.js`, answers the organization filters, the services, search and
the calendar layer, as `MediaScope.js` does for Media (existing). Every entity above has its rule there or by
`relationship@filter-through` to its learner, course or item (`HS-RULE`), in the three filter sets, the one for an
administrator with no organization active too. In a request with no mode, such as a page of BOSS, REST or CalDAV, it
answers none of a household's records, to the learner too, and the same in HOME with no household. A service that has to
read them there enters each household of the person first (`Access.js` `inHousehold`); a job, and the rule by which an
item follows its task, read with authorization off.

| Records | Found by |
| --- | --- |
| A learner's courses, items, portfolio, days, requirements | The learner, all of it: in the household in use, or in all of theirs where a service enters each (§11). A helper in effect: what their row covers and whose audience is "me and my helpers"; portfolio, days and requirements only with `mayKeepRecords`. A person asked for help or review: that one item |
| `LearningResourceUse` | Who finds the course, outline or item it names |
| `LearningPlanChange` | Who finds the course; shown to who finds something that it changed, of the course or an item (§10.4) |
| `LearningEvidence` | Who finds the requirement and what the row names. A row left out is not mentioned |
| A subject of a learner's own | The learner, and a helper through a course or an item in it that they find |
| A portfolio item for the whole household | The household's people without its guests, with its files and comments. What it was made from follows its own rule |
| `LearnerRecordCopy` | The learner, and helpers with `mayKeepRecords`. A copy that the learner made with an "Only me" row in it is theirs alone, and the page says so |
| `Learner`, `LearnerHelper` | The learner, their helpers, and the household's holders of `LEARNING_MANAGE` |
| A day off of one learner | The learner, their helpers, and the holders of `LEARNING_MANAGE` |
| Subjects without a learner, curricula, outlines, resources, days off for everyone | The household's people. A guest helper: the resources used in their course |
| `LearnerNoteLink` | Its own user |

Being in the household, holding `LEARNING_MANAGE` or having a parent relationship finds none of a learner's work. A
screen that leaves something out never says how much, and **what a person cannot find changes nothing they see**. The
forecast, coverage, minutes, previews, questions and the refusal of a save are made from the rows that the person finds,
and an "Only me" item in a course that helpers see takes no room in it (§10.3). Changes ask the same rule again in the
service with the row's `organizationPartyId`, through `HC-SCOPE`'s check, not only in the screen.

**What goes with an item follows the same rule.** Each of these has a rule of its own today, which would tell others:

| Path | Today | With School |
| --- | --- | --- |
| The task, for an administrator with no organization active: BOSS's views, the REST API, a link by id | Work of no organization stays in view | A task of the purpose `WepLearning` is found by its owner alone, in every request |
| The purpose itself | A generic service can change it, copy the task, put one under it or move it into a project, and the task is then an ordinary one | Kept: generic services leave its purpose, owner, organization, project, parent, people and repeat rule, and neither clone nor delete it. A task under it takes the purpose |
| The log of changes of a task | Its old and new title, text and day are kept at each move | Not for `WepLearning` (§11) |
| The task in search and in lists of tasks | Found as the owner's, and by an administrator | Left out of the index of tasks and of all lists of tasks; the item is found as an item |
| A comment | A note on a record names no organization, and every user's filter lets it through | It names the learner's household, and the filter asks `LearningScope.js` for notes on School's records |
| The rows that say what a comment, mail, follower or tag is on | No rule, or the organization's | Found by who finds the record they name. One rule and one list of kinds of records for every app, which Projects builds ([its contract](impl-projects.md#rows-that-name-a-private-record)) and School adds to. A business's mail filed on an item stays its own |
| A file | Its row is found by all people of the organization it names | It names none; `RecordContent.js` answers it after the record's `visibleService`. The file of a comment is found as the comment is |
| A notice of a change of the task | Quiet only for work that names a household | None for `WepLearning` (§10.9) |
| A link to a project | `link#WorkEffortRecord` leaves a row that all who see the project find | Kept on the item alone (§10.6) |

A helper is never put on the task as one of its people: that would show it in their lists and on their phone.

**Audience** of a course, an item or a portfolio item uses the shared vocabulary ([core design
§3.6](design-core-apps.md#36-audiences-hc-audience)): `HhaPrivate`, called "Only me" in this file, or `HhaChosen`,
called "Me and my helpers". Its rule file `Audience.js` is not used: it knows chosen people by `RecordAudienceParty`
rows of each record and an owner by one field, while here the `LearnerHelper` rows say who, for a course and for a time.
The screen names them: "You and Carol can see this". A portfolio item can also be `HhaHousehold`. An item starts with
its course's audience. **In a course that helpers see, "Only me" is for items the learner added themselves.** An item
from the outline, from somebody else or of a shared activity has the course's audience, and the service refuses another;
an item that replaces one, or does it again, is as that one was. Without a course, one that somebody else added or that
is of a shared activity is "Me and my helpers". An item that is "Only me" is shared before it becomes a shared activity.
A course that somebody else started is not made "Only me" either. Work a learner adds without a course starts as "Me and
my helpers" when they have helpers, else "Only me"; the add line can change it, and it is remembered by subject. A
helper cannot make their own copy of an "Only me" item, or widen one.

### 10.3 Plans, holds and outline changes

- **Order.** A course has its items in order. Placing takes the next ones that are not placed, as many a day as the
  course's pace says, on its weekdays, after the last one placed. It passes over days off and stops at the end of the
  period; what finds no day is Not placed. Weekdays are the course's, else the learner's, else Monday to Friday. What
  was done or skipped on its own day takes room on that day until the day ends, so nothing is put in its place.
- **"Only me" in a shared course.** Such an item, always one the learner added (§10.2), takes no room, and only the
  learner places and moves it: the job, another person's Fill, shift, pause or new pace pass it by. The learner's own
  Fill and shift take it along, on the day of the item before it in the order. An open one stays under "From earlier"
  when its day passes.
- **Held items.** An item dropped on a day by hand, one with a real due date and one of a shared activity is held.
  Filling and catching up go around it. On its day it counts for the pace of its course. When its day passes it stays
  under "From earlier", whatever the planning, and moves nothing else.
- **Three kinds of planning.**

| Planning | Who places items | An item not done on its day |
| --- | --- | --- |
| By itself | A job keeps this week and next week filled (`plan#UpcomingWork`), each course in its own household | Goes to the next learning day and the ones after it shift, in order |
| By hand | A person, with Fill this week or by dragging | Stays under "From earlier" until someone moves, skips or does it. Fill this week offers it first |
| Routine (practice, a daily reading time) | One open item at a time, with `routineTitle`; the days after it are worked out and not stored. Once it is done, the next is on the first day of the routine after the day it was done, as pressed | Moves on to the next day of the routine. No gap is shown, counted or stored |

- **How the job moves a plan.** It starts from today and not from the day before, so a night without the server, or a
  week, changes nothing in the result. When the learner's day is over, the open items of a passed day that are not held
  come first, then those already placed, both by the day they had and then by order. Each takes the first day with room
  that is not before its own day. So nothing moves nearer, a free day takes up the shift, and an item once placed keeps
  a day, also past next week, as long as the period has one. An item that is being worked on moves like the others and
  stays "Working on it". The job runs each hour and takes each course once after its learner's day has ended, by their
  time zone.
- **What frees a day.** Skipping or finishing early leaves the day free. Nothing moves up by itself; the learner takes
  more from the course when they like. The one exception is "Do a little more", which places the open items that are not
  held again from today, in order: with this week and next week full, the extra day would else begin in two weeks.
- **Taken off by hand.** An item moved back to Not placed is held without a day: the job passes it by until someone
  places it.
- **Paused, stopped, finished.** The course places and moves nothing. Its items with a day that are neither started nor
  held go back to Not placed; Resume fills from today.
- **The job is nobody.** Its moves are no `LearningPlanChange`, tell nobody and have no Undo. It takes one course at a
  time under a lock on its row, as every change of a plan does.
- **Moving back to Not placed.** The item lets go of its task first, and the task is then cancelled, so the item is not
  taken for skipped. An item with steps or a due date keeps its task, without a day. Skipping an item cancels its open
  steps first, since a task with an open step is not cancelled.
- **A change of an outline** changes no course. OutlineChanges compares each activity with the course's copy
  (`changedDate` after `copiedDate`, new, ended, moved) and applies what the person ticks. A new activity is added at
  its place among the items ahead, or first of them when its place is among items that are done or on a day; several at
  one place keep the outline's order. A new order is offered where the outline's own has changed since the copy
  (`copiedSequence`), not where the learner chose another, and is taken by the items ahead only. An item that is taken
  out keeps its row with that state, so that Undo can put it back. For the rest:

| The course's item is | Changed text | Ended activity |
| --- | --- | --- |
| ahead, not adapted | takes the new text | is taken out |
| ahead, adapted by hand | stays as it is | stays as it is |
| on a day, not adapted | takes the new text when ticked; not ticked at first | stays; it can be skipped by hand |
| done, skipped or replaced | never changes | never changes |

- **What finished work keeps.** Its own title, instructions and unit name, and through its course the curriculum record
  with the edition it was done with. A new edition is a new `Curriculum`, so the reference stays right.
- **Reuse.** Another learner or a later year starts the same outline again: a new course with new items. Duplicate makes
  a separate outline when the household wants a different one. No course is ever copied from another learner's course,
  so no progress, note or date travels with it.

### 10.4 Tasks, forecast, Today and catching up

- **When a task is made.** When an item gets a day or a due date: by the learner, a helper, or the job. It is an
  existing `WorkEffort` of type `WetTask` with a new purpose, `WepLearning`, made by
  `mantle.work.TaskServices.create#Task` beneath the plan service. The learner owns it and is its `Assignee`. The
  planned day is `estimatedStartDate`; `estimatedCompletionDate` is set only for a real due date.
- **A day is the learner's.** A task keeps a moment, and the job has no person and a helper may be in another time zone.
  So the item keeps the day itself, and the task's start is that day's midnight in the learner's zone: their account's,
  else the household's. The job puts it right after the learner's zone changed.
- **It carries no organization and no project.** Work with an organization is found by all of that organization's people
  through `WorkScope.js`; a task with neither is its own people's, and an administrator's, which §10.2 closes. Helpers
  read and change it through School's services, which check §10.2: in HOME the task services themselves refuse a private
  task of somebody else (`HouseholdTasks.js`), its steps too. An adult learner's task would otherwise appear in a
  business Today as personal work. The purpose joins the group `EngTaskOwnService`, whose tasks are left out of both
  Todays and, with Chores, of the lists of tasks in both suites.
- **States.** To do is `WeInPlanning` or `WeApproved`, Working on it `WeInProgress` (and `WeOnHold`, for which School
  has no word), Done `WeComplete` or `WeClosed`, Skipped `WeCancelled`. An item with no task has its own state, and
  finishing one makes no task. The day it was finished is the day the person pressed Done, in the learner's zone, also
  when that arrives later (`HK-PAGEQUEUE`). Reopening uses the flow's own moves: a finished item goes back to Working on
  it, a skipped one to To do. Mantle's Undo refuses a purpose of that group, so Today and My learning take back through
  School.
- **The item follows its task.** The learner's phone shows it as a to-do (CalDAV) and can change it, and so can any other
  way to a task. A rule on `WorkEffort`, as `WorkEffortRequirementFromWork` does for requirements (existing), brings it
  back:

| On the phone | In School |
| --- | --- |
| Completed, cancelled, reopened | Done, Skipped, open again. An answer 409 where a required review or an open step holds it |
| Another day | The item has that day and is held |
| No start day in what the phone sends | The day stays: some apps leave it out |
| Another title or text | The item has it and counts as changed by hand |
| Another due date, or none | The task's own; the item is held while it has one |
| Deleted | An open item goes back to Not placed; without a course it stays under "When you like". A finished one stays finished |
| A new to-do | An ordinary private task, not schoolwork |

- **Forecast.** `get#CoursePlan` walks the order over the coming learning days and answers a day for each item ahead and
  a finish for the course. It is worked out for the page and never stored.
- **Today.** Learning tasks are left out of the built-in groups of `get#UserTodayItems`, whose rule calls any task with
  a past start or due date overdue, and out of generic task counts. School's Today source gives them instead
  (`HS-WORK`), under the task's own `itemKey`, so an item that both name is one line. The badge asks only
  Chores for a count, so schoolwork is not in it. Only a passed real due date is worded as late: "Was due Thursday".
- **Catching up.** `preview#PlanShift` and `apply#PlanShift` do the three choices of §5 for the chosen courses. The
  preview answers a token over the rows it read; saving refuses when they have changed since ("Ada finished two of
  these. Look again"). Both go by the rows that the person finds. A saved shift is one `LearningPlanChange` for each
  course and one notice to the learner when someone else made it.
- **What Changes keeps.** An action on a plan: Fill, a shift, a new pace, Pause, Resume, Finish or Stop, and changes
  from the outline. It says what was done, by whom and on which day, and lists no items. A change is shown to who finds
  something that it changed, of the course or an item. One item moved, skipped or finished leaves no row there, so there
  is no list of what a learner did; when somebody else moved it, the learner is told.
- **Undo** takes back the whole action for the learner: the items to their old day, order and state, the course's old
  pace and extra weekdays, and the day off that the action made. An item of the action that a person changed since stays
  as it is and is named; a move by the job is no such change. Undo by somebody else than the learner leaves items they
  do not find, without a word. An item whose old day has passed goes back to it and stands under "From earlier"; in a
  course that plans by itself the job moves it that night. Somebody who finds only some of the learner's courses takes
  back those, without a word on others; the day off goes with them when they may change it. A missed day is never
  stored: there is no such state in the model.
- **Days off** come from `LearningDayOff`. When there is work on that day that the person finds, adding one asks "Move
  that day's work?" and uses the same shift. With No those items are held on that day. Of work they do not find, nothing
  is said: courses that plan by themselves move with the job, and the rest stays on its day. So an organizer who is no
  helper is asked nothing. The learner is told of the day off. For days that have passed nothing is asked of courses
  that plan by themselves.

### 10.5 Help and review

- **Asking.** `ask#LearningHelp` checks who asks, and records the question with `request#WorkHelp` (`HS-HELP`): who asks
  whom, help or review, with a message. It always names the item and not its task, so an item without a task can be
  asked about. That person gets a notification and read access to that item, its files and comments, while the question
  is open, and after their answer until the item is finished or skipped; a guest only as long as their course lasts. It
  ends at once when the learner takes the question back or the person's row as a helper ends, for what they answered
  before too: School ends the question then, and the answer is kept. Only people who have School are offered, as the
  page is School's. The asker can take it back, open or answered (`withdraw#LearningHelp`), and asking someone else
  replaces the first. A learner with nobody to ask, an adult alone, has no button for it.
- **Needs help** is an open request, shown beside the state. The task stays To do or Working on it.
- **A review is a request, unless it was required.** "Looks good" and "Please look again" with words go to the learner.
  The item can be finished before, after or without an answer. School ends the questions of an item (`end#WorkHelp`),
  open and answered, when it is done or skipped, with or without a task, or its learner leaves. Only an optional look
  that is still open stays, and ends with its answer.
- **A required review** is set for one item, by a helper or the learner, and names the reviewer in the header before
  work starts. A course or a learner has no such setting, so it cannot become the default. Done is then "Ready to
  review"; "Looks good" by the named reviewer or another helper who sees the item finishes it. That other helper finds
  what is ready in School's own list, as `find#WorkHelp` answers only the two people named. When a helper's row ends,
  School ends the questions to them, open and answered. When it was the learner's last, what they had not reviewed needs
  no review any more and the learner is told, so no item is stuck.
- **How it holds.** The closing rules in [WorkClosing.js](../../mr-mantle/service/mantle/work/WorkClosing.js), which the
  entity rule `WorkItemClosing` applies to every write, also refuse Complete, Closed and Cancelled for a task whose item
  needs a review that has not been given (`HS-FLOW`), and `heldOf` beside it, which lists ask. So skipping such an item
  is the reviewer's to agree to, the one exception to skipping freely. School, a phone's task list and every other way
  to the task meet it. A status flow with moves kept for a reviewer was considered and left: the existing `takesFlow`
  lets whoever may change a task of no project give it another flow, and each `WorkFlow` is offered to projects.

### 10.6 Shared activities, projects and an outside school

- **Shared activity.** Learners who do something together have one event (`WetEvent`, all-day when it has no time), made
  by `mantle.work.EventServices.create#Event` (existing), and each has an item of their own that names it in
  `eventWorkEffortId`. Done asks about the one learner. A helper of several gets a line for each item that they find:
  "Ada: done · Ben: not yet". Moving the event asks to move the items with it. Moving one learner's item takes that
  learner off the event. The event is its people's: it names no organization and is in no calendar of the household
  unless whoever makes it chooses that, with "everyone in Jones Household sees it". Like every private event of HOME it
  can be found by an administrator of the server, with its title and people; it says nothing of anybody's item.
- **A project.** An item can name a project of HOME's Projects (`projectWorkEffortId`), such as a science fair. The item
  is one line in School; the project's own tasks come to Today from Projects. Neither is copied into the other. The link
  is kept on the item alone. Projects' dialog PickProject chooses the project and School stores it, since a row on the
  project would tell its people that there is an item. A helper sees the link only when they may open the project, and
  in the project it is shown only to who may open the item.
- **An outside school's calendar** is subscribed to once (`subscribe#Calendar`) and shared with the learner and the
  helpers (`share#Calendar`), both existing. Its events are shown and nothing is made from them. Add as schoolwork makes
  an item that remembers the event. When the school moves the event, the item says "The school moved this to Friday"
  with Move; it does not move by itself.

### 10.7 Room for marks and transcripts

Marks, course results and transcripts are later work. The model keeps what they need and stores none of it now. A result
would be a record of its own that names a `LearningItem` or a `LearnerCourse`, with its scale, who gave it and when; the
item needs no new field. A course already has its name, subject, curriculum with edition, period and status, which is
what a line of a transcript is made of; credits and a level would be added to the course. Attainment and effort can be
separate results, as Gibbon keeps them. Until then a result from outside is words and a file in the portfolio, and HOME
calculates nothing from it.

### 10.8 Services

All are proposed, in `mantle.learning` unless the table says otherwise. `ask#LearningHelp` and `answer#LearningReview`
call `request#WorkHelp` and `answer#WorkHelp`, which no page calls; for a required review the second finishes the item.
For a helper these services ask `LearningScope.js` and then call the task services without the person's own filters,
which hide the task from them. Each takes the household the form was opened for and checks the row's own organization.

| Service file | Services |
| --- | --- |
| `LearnerServices` | `store#Learner`, `store#LearnerHelper`, `end#LearnerHelper` |
| `PlanServices` | `create#LearningItem`, `create#LearningItems`, `update#`, `start#`, `finish#`, `reopen#`, `skip#`, `replace#`, `place#`, `move#LearningItem`; `store#`, `finish#`, `end#LearningStep`; `store#LearnerCourse`, `assign#LearningOutline`, `get#CoursePlan`; `plan#LearnerWeek`, `plan#UpcomingWork` (the job); `preview#PlanShift`, `apply#PlanShift`, `undo#PlanChange`; `get#OutlineChanges`, `apply#OutlineChanges`; `join#LearningActivity`; `store#LearningDayOff`, `store#SchoolYear` |
| `CurriculumServices` | `store#LearningSubject`, `merge#LearningSubjects`, `store#Curriculum`, `copy#CurriculumEdition`, `store#LearningOutline`, `create#OutlineItems`, `store#OutlineItem`, `move#OutlineItem`, `end#OutlineItem` |
| `ResourceServices` | `find#LearningResources`, `store#LearningResource`, `suggest#LearningResource`, `answer#LearningSuggestion`, `link#LearningResource` |
| `ReviewServices` | `ask#LearningHelp`, `answer#LearningReview`, `withdraw#LearningHelp` (one's own question: an open one by `withdraw#WorkHelp`, an answered one by `end#WorkHelp`), `find#ReadyToReview`, `define#LearningHelpOwner` (for `HS-HELP`) |
| `RecordServices` | `store#PortfolioItem`, `store#LearningRequirement`, `copy#LearningRequirements`, `add#LearningEvidence`, `set#RequirementStatus`, `store#LearningDay`, `store#LearningDays`, `get#LearningTotals`, `get#LearnerRecord`, `store#LearnerRecordCopy` |
| `mantle.work.HelpServices` | `find#WorkHelp` for the pages; `request#`, `answer#`, `withdraw#` and `end#WorkHelp` beneath School's own (`HS-HELP`) |
| `ironstone.home.SchoolServices` (HOME) | `get#MyLearning`, `get#WeekPlanner`, `get#TodayItems`, `act#TodayItem`, `get#CalendarEvents` |

### 10.9 Existing rules on the path

These run on a learning task's writes today, and the plan services must pass them: `WorkItemFlow` (moves of the
`Default` flow), `WorkItemClosing` (an item with an open step is not completed, which is why Done offers to finish the
steps), `WorkItemHistory` (which leaves the purpose out, §10.2), `WorkItemPersonAdded`, and in `WorkEffort.secas.xml`
`WorkEffortStartCompleteDates` and `WorkEffortRecurringTaskNext`. The last does nothing here because a routine is made
by School's job and not by a repeat rule. The generic assignment notice is sent for tasks of a project only, so not for
these. The generic change notice (`WorkItemChanged`) would tell a learner of each item an adult moves: it is quiet only
for work that names a household, and a learning task names none. It is silent for the purpose, and School's one notice
replaces it (`HS-WORK`).

## 11. Children, privacy and access

| Person | Sees and does | Does not see |
| --- | --- | --- |
| A learner, child or adult | Everything of their own; adds, plans, moves, skips, replaces and finishes without asking; asks for help; suggests resources; enters their own learning days (an organizer can turn that off for a child) | Another learner's work, unless they are that learner's helper |
| A helper | The learner's courses and items shared with helpers; plans with them; answers requests; records only when allowed | "Only me" items and that there are any; private notes and that there are any; when the learner was last active; a timer; reading or video progress |
| An organizer who is not a helper | That the person is a learner, and who the helpers are | The learner's work |
| A brother or sister | Shared activities they take part in; the library; a portfolio item shared with the household | The rest |
| A guest tutor or teacher | One course of one learner: its plan, items, resources and comments | Other courses, records, the household's other people, the library beyond that course |

- **Agency.** A child's account needs no approval for any routine action here. An adult and a child can both change a
  plan; each change of the plan shows who made it, and either can undo it (§10.4).
- **No monitoring.** There is no page that compares learners, no streak, no percentage of a person, no "last seen", no
  digest and no notification of finishing, skipping or moving. Coverage (§5) counts a course's items and is the same
  page for learner and helper.
- **What the server keeps.** The task's own log of its states, with times, stays, as for all work: it is what the shared
  task system runs on. No page of HOME or BOSS shows it to anyone but the learner, and it can be read only by who runs
  the server, with its tools. Titles, texts and days are not logged for schoolwork, nor the words of a learning day.
- **An adult learner** adds themselves; nobody else can. Their helpers are only those they choose.
- **Changing who can see.** An organizer can add a helper for a child. The child is told at once, by name. From then on
  the helper sees what is marked "Me and my helpers"; an "Only me" item stays the learner's.
- **Two households.** Each has its own `Learner` row, helpers, courses, days off and records. My learning, the learner's
  own week and School's Today source read the learner's rows in every household they are in, since a child has one
  evening however many homes they have. Such a service enters each household in turn (`Access.js` `inHousehold`); Today
  asks an app's source only where the app is on in the household in use, so School's is marked to be asked in every one.
  Each row carries its own household when it is changed (`HC-CARRY`), whichever household is in use. Everything else
  shows the household in use. A helper sees one household's side; an "Ada has other schoolwork" line is not shown. An
  adult of the other household who should see more is added there as a helper, by that household.
- **Guest accounts** are HOME's guests (group `HOME_GUESTS`) with the School root and one `LearnerHelper` row naming a
  course (`HS-GUEST`). They are found through that row, not through the organization filters, which are empty for a
  guest. When the row ends, access ends; their comments stay with their name.
- **Leaving, and becoming an ordinary member.** Neither deletes anything or opens anything private. When a learner
  leaves, their `Learner` row ends, helpers can no longer change anything, tasks with a day stay the learner's, and the
  learner keeps reading and exporting their own. When a child becomes an ordinary member, their helpers stay until the
  learner changes them, which from then on only the learner does. A helper who leaves has their rows ended, and §10.5
  says what becomes of what they had to review. A child with no helper left goes on planning and finishing alone, and
  can add a member. Settings › Learners shows an organizer that the child has no helper; the organizer can add one,
  themselves included, and the child is told.
- **A learner without an account**, such as a small child, is planned for by their helpers, who also mark work done. When
  they get an account, or two records of one person are joined, their learner and helper rows, their tasks and their own
  subjects go along.
- **Links out.** Whether a child may open outside sites is a switch of the guarded account ([core design
  §11.2](design-core-apps.md#112-the-guarded-account-hc-guarded-for-h0)). It is built, and holds for every link on a page:
  the framework shows a child the whole address first, or leaves it as text with who can allow it. Adding a link here gives Assist no right to read
  it.
- **Direct requests.** Every service refuses a learning id the caller may not find with the same answer as one that does
  not exist. The same holds for search, the calendar layer, CalDAV, files by id and exports.

## 12. What the references show

Homechart's checkout has its documentation only, so what is said of it comes from the guides. homeschool's forecast goes on
past the last day of a year without looking at breaks, and Gibbon looks at ten lesson times ahead for a free one and
leaves a lesson that finds none where it was, without a word; the rules of §10.3 say what happens in both cases.

| Reference | Does well | We take | We leave | Read |
| --- | --- | --- | --- | --- |
| homeschool (School Desk) | Planned days are worked out from today over the course's weekdays and breaks; only the finished day is stored, so a missed week repairs itself | The forecast that is not stored; breaks for all or for some students; numbered copies of a task ("Lesson 1" to "Lesson 30"); a year-end set of documents | One admin and no student sign-in; attendance taken from finished work; no way to hold work on a day; copying with no link back to the source | `homeschool/homeschool/schools/forecaster.py`, `homeschool/homeschool/students/models.py`, `homeschool/homeschool/courses/models.py`, `homeschool/homeschool/courses/views.py`, `homeschool/homeschool/reports/contexts.py`, `homeschool/docs/school-years.rst` |
| Gibbon | A unit's master and a working copy for each class, copied forward or back; moving lessons to the next free slot; students' own homework entries; marks separate from effort | Outline and copy, with changes offered; catch up as one action; the learner's own additions; room for two kinds of result | Row-by-row moves that can stop halfway, and that move every later lesson, a fixed one too; weekly summary mail to parents; the size of a school's system | `gibbon/gibbon.sql`, `gibbon/modules/Planner/planner_bumpProcess.php`, `gibbon/modules/Planner/units_edit_copyBack.php`, `gibbon/modules/Planner/units_edit_copyForwardProcess.php` |
| Kolibri | An ordered list of resources given to a group or to chosen learners; attendance as a record of its own that a person enters; works offline on shared devices | Assigning to chosen learners; attendance entered, not inferred | Session and attempt logs with time spent and last interaction; coach reports on activity | `kolibri/kolibri/core/lessons/models.py`, `kolibri/kolibri/core/courses/models.py`, `kolibri/kolibri/core/logger/models.py`, `kolibri/kolibri/core/attendance/models.py` |
| Frappe LMS | A clear course, chapter, lesson order; submission kept apart from the lesson; personal lesson notes | Three levels of outline; evidence as its own record; private notes beside an item | Hosted courses, quizzes and certificates; watch-time records | `frappe/lms/lms/lms/doctype/lms_course`, `frappe/lms/lms/lms/doctype/course_lesson`, `frappe/lms/lms/lms/doctype/lms_lesson_note`, `frappe/lms/lms/lms/doctype/lms_video_watch_duration` |
| Homechart | Repeats that can count from the day of completion; an event with participants tells only them | One plan view for a household; notices to those taking part only | Reward cards punched for tasks | `homechart/docs/guides/plan.md`, `homechart/docs/guides/calendar.md`, `homechart/docs/guides/reward.md` |

**Web pages, for the kinds of record a household may choose to keep.** They describe practice and one state's text;
School gives no legal advice and ships none of their lists.

- [HSLDA, types of homeschool records](https://hslda.org/post/types-of-homeschool-records): work samples, book lists,
  attendance, hours where they are asked for, results, activities, correspondence. These became the portfolio kinds and
  the print choices.
- [Coalition for Responsible Home Education, record keeping](https://crhe.org/?p=12374): a marked calendar, a yearly
  plan by subject and a portfolio; what is asked for, and what it is called, differs from place to place. Hence a list
  the household writes itself.
- [Missouri Revised Statutes §167.012](https://www.revisor.mo.gov/main/OneSection.aspx?section=167.012): an example of
  hours counted over several named subjects and partly by place. Hence a target over several subjects, and at home or
  elsewhere on a time row.
- [Homeschool Planet, features](https://homeschoolplanet.com/features/): a rescheduling helper that asks what to do with
  past work, items left out of rescheduling, class hours. Hence held items and the choice in CatchUp.

## 13. Documents, imports and exports

| What | How |
| --- | --- |
| Week plan, for the wall | `html-print` of WeekPlanner's data, one page a learner, with boxes to tick by hand |
| Learner record | `get#LearnerRecord` rendered as `html-print`; as a PDF through `ec.resource.xslFoTransform`, which is part of the server. Page heads have the learner's name, the period and the day it was made |
| Learner record as files | A zip of the PDF, the ticked portfolio files and CSV files of days, hours and requirements (`ec.resource.writeZip`, over files in a temporary folder that are deleted after) |
| Keeping a copy | Keep this copy stores the PDF, dated, on a record of its own (`LearnerRecordCopy`), which the learner and helpers who keep records find (§10.2), and nobody else. Later corrections do not change it; the list says "Entries were corrected after this copy" when they were |
| Days and hours, course plan, reading list | CSV and XLSX by the list's own export |
| Outline | Export and Import as a CSV of level, kind, title, minutes, optional and instructions, so a household can give one to another (`HS-OUTLINEFILE`). Import previews the tree and makes a new outline; it never changes an existing one. Lessons and text of a published curriculum are the household's to have the right to share, and the dialog says so |
| Calendar | The School layer in Commons and over CalDAV (`HS-CALENDAR`), and learning tasks in the learner's own CalDAV task list |

An export contains only what the person who makes it may see and has ticked. Private notes, "Only me" items of a learner
(for a helper), comments, help requests, plan changes and Assist conversations are not in any export except a learner's
export of their own data.

## 14. Delivery and acceptance

School is stage H2b of [initial-design §7](initial-design.md#7-delivery-proposal). It needs H0 (accounts, `HC-SCOPE`,
`HC-CONTEXT`, household context) and H1a's Commons mounts (tasks, files, wiki, calendar).

| Slice | Contents | Depends on |
| --- | --- | --- |
| S1 Schoolwork | Root, My learning, LearningItemDetail, Learners, the rule file, tasks and Today | H0; `HS-MODEL` (learner, helper, subject, item), `HS-PLAN` (one item), `HS-RULE`, `HS-WORK`, `HS-RECORDLINK`, `HS-CHATTER` |
| S2 Help and week | Help and review, WeekPlanner by day and as a grid, days off, private notes | S1; `HS-PLAN` (placing), `HS-HELP` (built with Chores), `HS-FLOW`, `HS-NOTE`, `HS-PLANNER`, `HS-DAYOFF` |
| S3 Curriculum | Subjects, curricula, outlines, AssignOutline, CourseDetail, planning by itself, CatchUp, OutlineChanges, school years | S2; `HS-MODEL` and `HS-PLAN` in full, `HS-PERIOD` |
| S4 Resources | Resources, guides, Media and Maps links, outline files | S1, Media (H1b) for its links; `HS-RESOURCE`, `HS-WIKI`, `HS-OUTLINEFILE` |
| S5 Records | Portfolio, Checklist, LearningDays, PrintRecords | S1; `HS-RECORDS`, `HS-EXPORT` |
| S6 Beyond the household | Calendar layer, outside school calendars, guest tutors | S2, HOME's guest accounts; `HS-CALENDAR`, `HS-GUEST` |

S1 and S2 are useful alone to a household whose children go to school. S5 can come before S3. The plan builds S4 after
S5.

**Acceptance scenarios.** The household is Jones Household; Carol and Dan are adults, Ada and Ben learners, Tess a
tutor. All are fictitious.

1. **Homework only.** Ben, with the School root and neither Projects nor Commons, adds "Fractions worksheet, Math,
   Thursday" on an empty My learning, sees it in Today on Thursday and finishes it. No year, curriculum or outline
   exists.
2. **Two learners, one outline.** Carol starts one outline for Ada at 5 days a week and Ben at 3, starting at unit 2.
   Ada finishes ten items; Ben's order, days and coverage do not change.
3. **A week away.** Ada misses a week. Nothing in Today, the planner or a notice says late or missed. A course that
   plans by itself has moved on. For one planned by hand CatchUp shows the new days before saving; a held museum visit
   stays; Undo restores all but the item Ada finished in between.
4. **An outline changes midway.** Carol rewrites, adds and ends activities. Ada's finished items and those on a day are
   unchanged until Carol ticks them in OutlineChanges; an item Ada adapted cannot be ticked. A new edition leaves the
   old course naming the old one.
5. **Finished elsewhere.** Ada marks the task done in her phone's task list; the item and coverage follow. A required
   review refuses the same action there, and Carol's "Looks good" finishes it.
6. **Private stays private.** Ada makes an "Only me" item and a private note. Carol, a helper, finds neither by list,
   search, calendar, count, id or export. Dan, an organizer and no helper, finds none of Ada's work.
7. **Together.** A science outing with both learners is one event; finishing it for Ada leaves Ben's open. A project
   linked to an item shows its tasks once in Today; a helper who is not on the project does not see that there is one
   (`SchoolLinkWalk`, with [Projects §16](design-projects.md#16-delivery-and-acceptance)).
8. **Days and hours.** Carol enters a week, corrects a day and prints the term. Totals by subject and place match the
   rows, finished items changed none of them, and the kept copy is as it was printed.
9. **Chosen records only.** A record has the ticked items and none of the notes, comments or private items. The
   checklist changes no state when its target is reached.
10. **Two households.** Ada is a learner in two. She sees both in one week; each side's helper sees one, and no sign of
    the other.
11. **A guest.** Tess sees and plans Ada's piano course. Other courses, records, people and outlines answer as if they
    did not exist, and nothing answers after her row ends.
12. **Links alone.** Guides and web links work with no learning-platform connector and with Assist turned off.

## 15. Framework and data needs

| ID | Need | Kind | Belongs in | Used by | Short specification |
| --- | --- | --- | --- | --- | --- |
| `HS-MODEL` | Learning records | data model | Mantle | all screens | The entities of §10.1 except those named by other needs, statuses and enumerations, `LEARNING_MANAGE` and `LEARNING_LIBRARY_EDIT`, and the services of `LearnerServices` and `CurriculumServices` |
| `HS-RULE` | Who finds a learner's records | data model | Mantle | all screens | `LearningScope.js` for the organization filters, services, search and calendar (§10.2), with the words of `HC-AUDIENCE` and not its `Audience.js`, with a rule for each entity in the three filter sets and write maps, and the paths of §10.2 closed: the condition for the purpose goes by the task's id, as many views have no alias of the purpose, and the records of School added to the rule for rows that name a private record, which Projects builds. A learner finds their own rows in every household by services that enter each; a guest finds rows through their helper row. Household capabilities by `HC-SCOPE` |
| `HS-PERIOD` | School years and terms | seed data | Mantle | SchoolYears, CourseDetail, §8 | `TimePeriodType` rows for a school year and a term with a purpose of their own, `store#SchoolYear`, which writes them itself, as `create#TimePeriod` asks a person for a right in the ledger. The lists of fiscal and payroll periods select by type already. Two checks of a set of books count any period, and would take a school year for a fiscal one: they get the type. A line in the third filter set keeps a household's periods from an administrator, by the period's id, as four views have no alias of its owner; the other two sets have theirs |
| `HS-PLAN` | Planning services | service type | Mantle | MyLearning, WeekPlanner, CatchUp, CourseDetail, AssignOutline, OutlineChanges | `PlanServices` with placing, forecast, shift with preview and token, undo, outline changes, and the hourly `plan#UpcomingWork` job, one transaction a course (§10.3, §10.4) |
| `HS-WORK` | Learning tasks in the shared task system | service type | Mantle, HOME | Today, MyLearning, a phone's task list | Purpose `WepLearning` in the existing group `EngTaskOwnService`; what keeps the purpose and leaves it out of the log (§10.2); the item follows its task (§10.4); learning tasks given by School's source with the actions of `HC-TODAY`, in every household; one `LearningPlanChanged` notice in place of `WorkItemChanged`. A reminder on a task with no due date already counts from its planned day, but its text says "due": for these it says "planned". A day has no time and starts at midnight, and a reminder is always before that: one may also be up to a day after the start of a day with no time, so that "at 8 on the day" is possible |
| `HS-FLOW` | Required review holds everywhere | service type | Mantle | LearningItemDetail | The refusal of `WorkClosing.js`, and its `heldOf`, cover an item whose required review is not given (§10.5), with the reviewer's name in the message. CalDAV asks that refusal before it changes anything, so it answers 409 and the phone's next sync restores the task |
| `HS-HELP` | Ask for help, a look or a swap | data model, service type | Mantle | Chores first; LearningItemDetail, MyLearning, Projects, Today | See below |
| `HS-NOTE` | A private note beside a record | data model | Mantle | LearningItemDetail | `LearnerNoteLink` to a page of the user's own notes space (`ensure#UserNotesSpace`, existing), read by that user only. The existing `WikiPageWorkEffort` would show others that the note exists, and Mantle's private notes of work items (`PrivateNotes.js`) are read by holders of `RECORD_NOTE_PRIVATE_VIEW` and need a task |
| `HS-CHATTER` | Comments alone on a record | Vue component | BOSS | LearningItemDetail, PortfolioItemDetail | Shared Chatter's `hide` takes message, log, activity, followers and files today, so School can leave out all but notes. Missing: a value that leaves out the tracked changes of the timeline, and household wording (Comment in place of Log note), both set by the built `mountPolicy` (`MountPolicy.js`, `HC-MOUNT`) |
| `HS-RECORDLINK` | School's records registered | seed data | HOME, Mantle | files, comments, links | `RecordLinkType` rows for `Learner`, `LearningItem`, `PortfolioItem`, `LearnerRecordCopy`, `Curriculum` and `LearningResource`, each with its entity, with a `visibleService` and an `editService` over `LearningScope.js`, `helpService` on that of the item, content folders for the items of both kinds and the copies, and `RecordLinkScreen` rows for School's screens; the task of an item opens LearningItemDetail from Today, notifications and links: `RecordRoutes.js` opens every task in Commons today, and knows a household only by the organization a record names |
| `HS-PLANNER` | The week grid | Vue component | HOME | WeekPlanner | A `.qvue` grid of days by subject or learner with drag, keyboard moves, a list form for a phone and a `.tui.json` with the same transitions |
| `HS-DAYOFF` | Days off for learners | data model | Mantle | WeekPlanner, CatchUp, SchoolYears | `LearningDayOff` for everyone or one learner, copied from an outside calendar's event or a shared holiday category when chosen, and read by placing and the forecast |
| `HS-CALENDAR` | School in calendars | protocol server | HOME, Mantle | Commons calendar, CalDAV, WeekPlanner | A `CalendarProjection` on `HK-CALENDAR`, whose owner service `ironstone.home.SchoolServices.get#CalendarEvents` implements the existing `define#ProjectionOwner`, with no mode enters each household of the person, and answers one event with a uid of its own for a learner and day; the outside school's subscription shared with a learner and helpers, and items made from its events |
| `HS-RESOURCE` | Resources and links that leave HOME | data model, XML Form element | Mantle, HOME | Resources, LearningItemDetail | `LearningResource`, `LearningResourceUse`, `ResourceServices`, and a row that shows its full address. The notice and the switch of a child's account are the framework's (built, `allowOutsideSites`). The server never fetches the address |
| `HS-WIKI` | School guides space | service type | HOME | Subjects, Resources | A restricted space per household with its `WikiSpaceUser` rows kept in step with School access and `LEARNING_LIBRARY_EDIT`, following `ProjectServices.sync#ProjectDocsSpaceUsers`; a separate space for a guest's course; both known to `HouseholdPages.js` and the search of pages |
| `HS-RECORDS` | Portfolio, checklist, days and hours | data model, service type | Mantle | §8 | The five record entities of §10.1 for these screens with `RecordServices`, unique learner and day, audit log, totals by subject, period and place, evidence |
| `HS-EXPORT` | Printed and exported records | render mode | HOME | PrintRecords, WeekPlanner | The `html-print` screens, the zip, and kept copies (`LearnerRecordCopy`); built only from `get#LearnerRecord` |
| `HS-OUTLINEFILE` | Outline as a file | tool | Mantle | OutlineDetail | CSV out and in with a preview, size and depth limits, text only |
| `HS-GUEST` | A tutor for one course | seed data | HOME, Mantle | Learners, WeekPlanner | A course helper row for an account of `HOME_GUESTS`, which turns the School root on and ends it with the last row; the kind *course* in invitations, a guest's things and what is shared outside; menus cut to Planner and Resources; no household directory in any lookup |

**`HS-HELP`, one record for every app that asks someone.** Home & Auto with Chores builds it, before School, by [the
contract in its plan](impl-home-auto.md#hs-help), which holds where the two differ. Mantle has only the reason
`WepdrNeedSupport` on an assignment today, which no service uses.

- `mantle.work.HelpServices`: `request#`, `answer#`, `end#`, `withdraw#` and `find#WorkHelp`, on a task or a registered
  record. A page calls `find#`, and `withdraw#` for one's own question; the owning app's service calls the others, after
  it checked who asks or answers. One open request of a kind for each record and asker. Asking another person withdraws
  the first and makes a new one.
- A request names its household, also where the record names none.
- **Kinds:** help, review (a look) and swap. An answer is yes or no with words, and keeps who and when. What a yes does
  is the owning app's: Chores reassigns after a swap ([Home & Auto
  §4.3](design-home-auto.md#43-what-a-person-can-do-with-an-occurrence)), School finishes the item after a required
  review, a project's helper is put on the thing.
- **The owner registers one service**, named by `helpService` on the record type, which implements
  `define#WorkHelpOwner`. It answers for a record and a kind whether every member may see the record, whether this
  person may answer, and whether the question ends as the record closes. School says: never every member; for help the
  one asked, and it ends; for a review the one asked and, for a required one, another helper of the learner who sees the
  item, and it does not end.
- **Who is asked:** one person, or nobody named, which the owner must allow. The first answer closes it. A request to
  anyone sends no notice; it is shown in the asked app and in Today. School never asks anyone.
- **One person asked** is told by the topic `WorkHelpAsked`, the asker of the answer by `WorkHelpAnswered`, and nobody
  else of either. The person asked may read that one record by the condition `askedOf`, until the owner ends the request
  or their place in the household ends. An owner may narrow it; School does not, and ends its questions instead.
- **Found by** the asker, the one it names, and for one that names nobody whoever the owner admits. So Ready to review
  for another helper comes from School's own service. A child's request is not found by an organizer as such.
- **Ended by** `end#WorkHelp`, open or answered, without a notice, by the owner of the record. An answered one keeps its
  answer and gets the date it ended, and `askedOf` leaves it out. School's requests name the item, which is no task, so
  School calls it as an item closes, as a helper's row ends while their place in the household stays, as a required
  review is dropped, and as the learner takes an answered one back. A request by or to a person whose place in the
  household ends is ended by Mantle.

## 16. Decided

| Decision | Notes |
| --- | --- |
| **User:** the first records are the checklist, the portfolio, and learning days and hours entered by hand | December 27, 2026. Marks, course results and transcripts are later; §10.7 leaves room |
| **User (initial design):** School is its own app and needs no Projects or Commons root | initial-design §3.4 |
| **Draft:** a learner has a list of helpers, and household roles give no view of schoolwork | Keeps organizer and "sees my work" apart (§1.1); the same rows serve a tutor and a second household |
| **Draft:** starting an outline copies it into the learner's course; later changes are offered, never applied by themselves | Finished work keeps its context; each learner keeps their own pace |
| **Draft:** only items with a day or due date are tasks; days ahead are a forecast that is not stored | Keeps task lists short and leaves nothing to repair after a missed week |
| **Draft:** the planned day is a start date and is never overdue; only a real due date can be late | Needs `HS-WORK`, because the generic Today counts either date |
| **Draft:** a learning task carries no organization | Otherwise the existing rule shows it to the whole household. What then lets an administrator find it is closed by its purpose (§10.2) |
| **Draft:** a required review is a rule on one item, not a status flow | §10.5 says why |
| **Draft:** routines are made by School's job and leave no record of days not done | Not `set#TaskRecurrence`: its next item comes from the one before being finished. One open item moves on, since a cancelled task for each day would be such a record |
| **Draft:** learning days and hours are never filled in from anything else | Finished items are shown beside the form only |
| **Draft:** `TimePeriod` for years and terms; new records for the rest of learning | People's training and attendance belong to employment; Mantle's requirement to procurement and projects |
| **Draft:** an adult is a learner only by their own choice | §11 |
| **Draft:** links open the source in a new tab with the address shown | No embedded viewer, no fetching, no copies |

## 17. Open

| Question | Recommended | If different |
| --- | --- | --- |
| Who sees work a child adds without choosing an audience? | The child's helpers, when they have any, with "Only me" one tap away and remembered by subject | "Only me" first: helpers see homework only after a child shares it, and a helper's week plan has gaps nobody mentions |
| Should an organizer who adds a child as a learner be ticked as a helper? | Yes, shown and changeable, and the child is told | Not ticked: one more step at setup, and a plan with no adult until someone adds one |
| Which planning is offered first when an outline is started? | By itself, with this week and next week filled | By hand: more control and a weekly task for someone |
| May a child skip an item an adult planned? | Yes. It shows in the plan as skipped, without who or when, and tells nobody | Ask first: a setting for a course, which makes approval a habit |
| May a child enter their own learning days and hours? | Yes, on by default, with who entered each row shown | Off by default: records are the adult's alone |
| Should a learner in two households see the work of both in one list? | Yes, in My learning and their own week, each row with its household's name; helpers never do | One household at a time, as the rest of HOME: a child must switch to see what is due from the other home |
| Should the whole household be offered as the audience of a portfolio item? | Yes, for portfolio items only | Leave it out: sharing beyond helpers goes through Files or Media |
| Which curricula and record layouts should the first examples follow (initial-design §8, question 8)? | Two made-up curricula, one book in chapters and one online course, and a plain record layout; ask two or three homeschooling households before S5 | A named curriculum or a state's form as the example: check rights to its outline first, and keep it out of the shipped data |
| Which learning platform comes first after links? | None until S1 to S5 are in use; then decide from what households ask for | An early connector: its account, data terms and matching of work come before the planner is settled |
