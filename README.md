# IronStone HOME - Home Organization-Mechanization Ensuite

> **Read this first.** HOME is for you to customize, not a finished product, and it is still being built: it has
> Today, Household, Commons, Comms, Home Lab, Maps, Media, Chores and the places and belongings of Home & Auto with its repairs and vehicles, and the others are a design so far. There is no company
> behind it, and no assurance that it is fit or safe for your use: whether to run it is your decision and your
> responsibility. The project's security review has not read HOME yet. More on that, and on security, is in [MR
> Moqui's README](https://github.com/moqui/mr-moqui#read-this-first). Until 0.1.0 the data model and stored data
> change without migrations: use development machines and demo data only, off the public internet.

IronStone HOME is a suite of household applications for [MR Moqui](https://github.com/moqui/mr-moqui), the
Moqui framework in Rust. Today, Household, Commons, Comms, Home Lab, Maps, Media and Chores are built, and Home & Auto has its places, belongings, repairs and vehicles; the other apps are planned. The suite is to help people
organize life at home: their shared digital space, photos, music, videos and books, maps and places, conversations,
projects, schoolwork and homeschooling, chores, the house and vehicles, the kitchen, and money. It is a start to change as your
household needs, and should be useful to one person, a family, or another household arrangement, with selected
participation by extended family and friends.

HOME uses the capabilities behind [IronStone BOSS](https://github.com/moqui/mr-boss), the business suite, with
applications designed around what a household does. A meal plan starts with what to eat this week; cleaning starts
with what needs doing; personal finance starts with money coming in and going out. Nobody should have to learn
purchasing, manufacturing, HR or bookkeeping to do these things.

## What sets it apart from BOSS

- **Household wording and feel.** Warmer and less formal, with "Who's doing it?" and "What's for dinner?" where BOSS
  has assignments and orders, and more weight on the phone.
- **Children act on their own.** A child can plan, learn, create, contribute and ask for help within what the adults
  of the household have chosen. HOME is not a tool for monitoring children, and child safety is a high priority,
  including a curated, server-enforced variation of Assist.
- **One installation, a household and a business.** A household and a business can be separate organizations on one
  server. One person uses both with one account; another household member sees only HOME, and the BOSS apps stay
  out of their sight and reach.
- **A personal cloud first.** Home Lab begins as the self-hosted files, media, calendars, contacts, mail, chat and
  calls MR Moqui already has, with setup and status in one place. Home automation is later research.

## The planned apps

**Today** is the landing page: a person's tasks and events and what waits for them, their chores, and later schoolwork and the
household's meals, each linking to the app that owns it.

| App | For |
|---|---|
| Commons | Calendar, contacts, files, notes, household knowledge and personal tasks |
| Comms | Family and friend conversations: email, chat, calls and video |
| Media | Personal and shared photos, music, videos, ebooks and audiobooks, with each person's own reading and listening progress |
| Maps | Places, personal and shared, with maps beside addresses, usable from local map data |
| Projects | Home improvements, trips, hobbies, events and personal projects |
| School | Schoolwork at home, and homeschooling: subjects and curricula, learning plans, assignments, portfolios and records |
| Home & Auto | Belongings, repairs, preventive care, vehicles, service history and manuals |
| Chores | Cleaning and other chores, taken in turns or by anyone, over Home & Auto's records |
| Kitchen | Recipes, meal plans, shared shopping lists, and the pantry, fridge and freezer when that is useful |
| Money | Account registers, income and spending, bills and reminders, budgets, savings goals and reconciliation, as simple entries over a balanced ledger |
| Home Lab | Personal-cloud setup, device sync, service readiness, storage and backup visibility |
| Household | Members and invitations, sharing, access choices and household preferences |

Sales, Marketing, Commerce and the other business departments stay in BOSS, for a home business.

## State

The [initial design](plan/initial-design.md) sets the application set, the shared foundations, accounts and sharing,
and a delivery order from access and the personal cloud through Media, Maps, work around the home, School, Kitchen and
Money. Each app has a draft design with its screens, records, access, needs and delivery slices, and ends with its
decisions and the questions still open:

- [Core apps](plan/design-core-apps.md): the shell and Today, accounts and access, Commons, Comms, Maps, Home Lab,
  Household and Child Assist; the other files build on it. [Its implementation plan](plan/impl-core-apps.md) has the
  phases, and what is built
- [Media](plan/design-media.md), with [its implementation plan](plan/impl-media.md), which is built
- The apps that are not built yet, each with its implementation plan, in the order they are to be built:
  [Home & Auto and Chores](plan/design-home-auto.md) ([plan](plan/impl-home-auto.md)), [Projects](plan/design-projects.md) ([plan](plan/impl-projects.md)),
  [School](plan/design-school.md) ([plan](plan/impl-school.md)), [Kitchen](plan/design-kitchen.md) ([plan](plan/impl-kitchen.md)) and
  [Money](plan/design-money.md) ([plan](plan/impl-money.md)). [What several of them share](plan/design-core-apps.md#17-framework-and-data-needs)
  is built once. [Apps without a network](plan/impl-app-offline.md) is a plan of its own, after them

Of the apps, eight are there. Today has the day of a person and of the household, a line to add something, notices, quick create, and the settings of a
person: photo, name, birthday, how to reach them and who sees it, time zone, sign-in, and the households they are in. Household has its people, what each may use and do, invitations, settings, the households it trusts and whom its children write to first, and help for a child to sign in. Commons has the calendar, files with what is shared, tasks (private
or the household's), notes, the household's pages and contacts, and a vault for passwords, on BOSS's screens with a home's words. Search, in Today and in the header, finds the household's
things, and one's own that nobody else finds. Comms has chat, mail, calls and whiteboards with the people of one's households, of one that trusts it and is trusted, one's rooms and, for an adult, one's contacts, and no public rooms. Home Lab has one's own devices and storage,
whether the server's services work, and for who looks after the server its backups, checks, disks and first steps. Maps is the framework's, with HOME's profile. Media has libraries of photos, music, videos, books and audiobooks with their players
and reader, on [mr-mantle's catalog](https://github.com/moqui/mr-mantle/blob/master/docs/Media.md), albums, and what is shared with whom. Chores has what a person has to do in the house, what anyone can take, the week of the household and ideas to add, with turns, schedules, swaps, help and a look at the work; its services are
[mr-mantle's](https://github.com/moqui/mr-mantle/blob/master/service/mantle/work/ChoreServices.xml). Home & Auto has the homes of a household and their rooms, with what is where, where the water and the power are turned off and who to call, and their belongings with photos, boxes and warranties, each found by Search and shown on a map, and the repairs, from a report to what was done, on the day of who has them and in Search too, and the vehicles with their readings, fuel, charging and papers, which the driver is told of before they end; care plans come later. A guest is invited to chosen things, until a last day if there is one, and Household's
Shared outside lists what reaches people without a place there. What a child may do outside, and AI agents around the child, are switches on the child's page. Child Assist comes later. A development runtime's demo data loads the plan as the Knowledge space *Plans: mr-home*, and [a household for `john.doe`](#set-up-a-household).

## What is here

- `MoquiConf.xml`: the mounted apps, and the settings HOME changes
- `data/`: the user groups, the grants of the apps' roots, and what a new organizer, member, child or guest starts with; and the demo data
- `entity/HouseholdAccess.eecas.xml`: the rules that keep the user groups in step with the records; `HomeAutoEntities.xml`: what a household sets for Home & Auto
- `service/ironstone/home/`: `ContextServices` (the household of a page, and of a provider of the shell), `TodayServices` (the day, what is done with
  an item of it, the counts, quick create, and what an app brings to add to the day: `define#TodayItems`), `HouseholdTodayServices` (what of Household waits for a person), `AccessServices` (who may use and do what), `PeopleServices`
  (adding, inviting and leaving, and what trusting another household opens), `SetUpServices` (making a household), `DemoServices` (the demo data's household), and `Apps.js`, the list of apps, with the services by which an app sets
  itself up and says what somebody who leaves has in it (`LeavingFiles.js` for the files of Commons); `CommsServices` (whom one reaches, which rooms are a household's, a task or an event from a
  message), `HomeLabServices` (services, backups, storage), `MediaServices` (the pages of Media's libraries and of Media storage), `PhotoServices` (Media's Photos, on its Home and on a map), `AlbumServices` (albums, sharing, what was shared, and Media in the search), `MusicServices` (Media's Music and what the player is told), `VideoServices` (the same of Videos), `BookServices` (Media's Books, its shelves and the reader), `ProgressServices` (where a person is in what they watch, hear or read), `Chores.js` (a chore's card, words and form, for every page that shows one), `ChoreTodayServices` (the chores of a day on Today, what is done with them there, and their number on the badge), `HomeAutoServices` (the first home of a household, who to call about a place, what a scan finds, and the app's settings, in `HomeAutoSettings.js`; the places and belongings themselves are mr-mantle's `PlaceServices` and `BelongingServices`), `PlacePages.js` (the pages of places), `BelongingPages.js` (those of belongings and boxes), `VehiclePages.js`, `VehicleFuel.js`, `VehiclePapers.js` and `VehicleWords.js` (those of vehicles, and the papers on Today), `TypedNumbers.js` (a number as a person types it), `RepairServices` (the presses of a repair from the report to the end, in `Repairs.js`, with its pages in `RepairPages.js`; who sees which is mr-mantle's `HouseholdRepairs.js`), and the profile of Maps
- `docs/screen/`: the help topics of the screens
- `screen/`: the app roots, and `JoinHousehold.xml` at `/h/<token>`; `screen/Shared/HouseholdRoot.js` is what each does first
  (`Shared/MountPolicy.js` is what the screens it mounts from BOSS and Comms leave out, and HOME's words in them)
- `screen-extend/`: the App List's groups Home and Business (`screen/Shared/Launcher.js`)
- `test/`: the specs and their budget. Run one with `./moq test mr-home --spec HouseholdAccess`, a browser's with
  `./moq test-client mr-home --serve --spec HouseholdPage`. `test/acceptance/` has the scenarios of the design:
  `./moq accept mr-home --spec ChildAccountWalk`, those of a browser in `client/`. `HomeSpecLib.js`, `HomePagesLib.js` and `HomeWalkLib.js` have the people and what they do
- [docs/security/Attack-Surface-Apps-HOME.md](docs/security/Attack-Surface-Apps-HOME.md): what opens the apps, and what checks a request

## Set up a household

Sign in as who runs the server and open Set up a household among the applications (`/qapps/Household/SetUp`). Name the household and invite its first organizer, by mail or by a link to
hand over, or be that person with the same account. The organizer finds the household's apps in the launcher, and goes on under
Household: what the household shares, its address, its people, and who looks after the money.

The demo data has one already: the Doe Family, which `john.doe` organizes, with Jane and with Sam, a child, who have no sign-in, and a few tasks and
events dated from the day of the load. Loading it again (`./moq load demo components=mr-home`) puts those back as they were, on the new day.

An organizer can also trust another household there, in Settings: a grandparent's, say, once somebody of it is a guest here or somebody of yours is a guest there. What its people
share in Media then opens for the children, also for one who has no Media, and its people, as guests here, can see what is in a child's own library once it is shared with them. Without trust, a child who is a guest somewhere has of the people there
only the rooms with others that they share, and a child shares nothing by name with a guest. Where two households trust each other, a child can ask somebody of the other to be a guest, by sharing one thing of their own.

Who looks after the server is put in the group `HOME_LAB_OPERATORS` by its administrator, in System, and then has Home Lab with no household too.

The records of a household and their services are mr-mantle's (`mantle.party.HouseholdServices`).

To get it, with BOSS, in an [mr-moqui](https://github.com/moqui/mr-moqui#quick-start) checkout:

```sh
./moq component-get mr-home   # With mr-boss and mr-mantle, which it depends on
```

## Moq it

No two households work the same way. To *moq* is to make by customizing or extending: your own fields, screens and rules
go in a component of your own beside this one, and HOME stays as it came. [Moq your apps](https://github.com/moqui/mr-moqui/blob/master/docs/dev/Customizing.md) has how, with an
example.

## License and Contributing

[CC0 1.0 Universal with a Grant of Patent License](LICENSE.md). To contribute code, sign
[AUTHORS.md](AUTHORS.md) in a commit from the account that submits the pull request; its Contributing
section has the details.
