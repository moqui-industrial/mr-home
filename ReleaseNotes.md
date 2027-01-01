# IronStone HOME Release Notes

## Release 0.1.0 - Not Yet Released

IronStone HOME 0.1.0 is the first release of the suite of household apps on the capabilities of IronStone BOSS, released with
[MR Moqui 0.1.0](https://github.com/moqui/mr-moqui/blob/master/ReleaseNotes.md). It is being built: it has Today,
Household, Commons, Comms, Home Lab, Maps, Media, Chores and the places and belongings of Home & Auto, and the other apps are designs.

It is for you to customize, with no institution behind it and no assurance that it is fit or safe for your use ([Read
this first](https://github.com/moqui/mr-moqui#read-this-first)).

What this release includes:

- User groups, app grants and starting bundles for an organizer, a member, a child and a guest of a household.
- One person in several households, with other apps in each. A page belongs to one of them; Today says which, and is the way to another.
- A child's account is a guarded one: no AI works for it or around it. A guest's account is an outside user's.
- Today, the page HOME opens on: one's own day in the household with what anyone can do and what waits for an answer, the household's day, a line to
  add something that only oneself sees, and Undo for ten seconds; in the tray and the terminal too. Another app adds its items by a today-source.
- Notices with their settings for HOME's topics, quick create for a task, an event, a note, a contact and a file, and a person's own settings: photo,
  name, birthday, contact address and phone with who sees them, time zone, and the households they are in, which a guest leaves there.
- Commons, on BOSS's screens with a home's words, in the browser and the terminal: tasks that are private or the household's, with what anyone can do, sub-tasks, comments and Undo, given to
  anybody of the household, with an account or without; one's own notes, which nobody else opens, a child's included, and a copy of one for the household; the household's pages, from files too; and contacts:
  one's own, the household's, and its people with what each shares, with an import.
- Commons' calendar: one's own calendars, the household's, those shared with one and those one follows, with tasks as a layer, who sees an event said before it is saved, an import of a calendar file, and
  the addresses for a phone or a computer.
- Commons' files: one's own, the household's and what was shared, with previews, versions and uploads; sharing with somebody of the household or with all of it; links that open without an account, by who may give
  them; and a copy for the household of what somebody shared, when they leave and want it.
- Commons' vault: passwords, codes and private contacts, for oneself or shared with the household's members and children. A child has it when an organizer turns it on, and nobody who organizes a household can open it.
- Search, in Today and in the header (Ctrl+K): the household's people, contacts, tasks, events, pages, files and what is in Media, and one's own. A guest finds what was given to them.
- Comms: the household's room, direct messages and rooms among its people, each person's own mail, calls with one's own history, voicemail and whiteboards. A message becomes a task or an event, or is put on a contact. There are no public rooms. A
  notice opens in the Comms app that its reader may open, a household's in HOME's.
- Home Lab: how to have HOME on one's own phone or computer, what of one's own is signed in, what one's files, mail and messages take, and whether calendar sync, mail, messages, maps and backups work. Who looks after the server (the group
  `HOME_LAB_OPERATORS`, also from outside every household) has the backups with what is not in them, Back up now, what needs attention, the disks and the first steps of a new server, and is told in Today of a failed backup or a full disk.
- Media's libraries, in the browser and the terminal: one's own or the household's, of photos, music, videos, books or some of everything, with their files in HOME, with full history if wanted, in a folder of Files
  or in one that who looks after the server offers. A library says where its folders are and whether they are there, who can see it, and what waits for an answer: files not found, edited or doubled, and an empty folder.
  What was taken out, and the files in the trash, are on a page of their own, to put back or to delete for good.
  A household from before Media: an organizer turns it on for each person in Household, Apps and access, and making libraries of the household on the person's page.
  Home Lab's Media storage has the server's disks, what is offered to which household, the small pictures and the media helper. Films of any size are added in parts, which go on after a lost connection.
- Media's Photos: photos and videos by month, with a viewer, favorites, dates and titles corrected for one or many with Undo, and a map of where they were taken. Phones add their photos on the page, and one that is there already is said.
- Albums, playlists and shelves, one's own or the household's, and sharing: with the household, with chosen people, or with a guest where one may. The page that shares says who will see what, whether they may save files and
  see where a photo was taken, and what stays hidden from whom. What was shared opens in Today, also for who has no Media.
- Chores: what is to do in the house, for one person, for anyone, or in turns, whenever it needs it, on certain days, or some time after it was last done. A card has one main button, and Done, Start and Skip wait in the page
  where there is no network. Somebody can take one, move it, swap, ask for help or say "I can't this time", and nobody is told of what was done, skipped or is late. A chore can ask that somebody looks at the work, with the reason
  said before it starts. Each has its instructions, history, files and one's own reminder. A guest does the chores that name them.
- Home & Auto: the homes of a household, their rooms, storage and yards, with where the water and the power are turned off and who to call. Belongings are added one after the other on a phone, with a photo and a name; they are found by word, number or
  barcode, moved, put in numbered boxes, and kept in the history once they are no longer there. It shows warranties that end soon, and where things are on a map once somebody chose the place. What something cost is seen only by who may see it. Repairs and vehicles are not built yet.
- Trusted households: an organizer names another household, a grandparent's, say, whose people may share with the children here and see what is a child's own once it is shared with them.
- Media's Music: albums, artists, songs and playlists of all the libraries one has, to find by words, library, genre and favorites. Music goes on from page to page, with Now playing for its cover and queue. What the files say of an album or of
  many songs is corrected in the catalog, with Undo. Playlists are put in order by hand or by keys, and come from and go to M3U8 files. The terminal has the lists.
- Media's Videos: films, series by season and home videos, with versions, subtitles, chapters and one's own place, which goes along to another device. A film that a browser does not play is converted by the media helper while one waits.
- Media's Books: EPUB and PDF, with authors, series, stars and shelves, and a reader with contents, search, bookmarks, highlights and notes, which are one's own alone and can be saved as a file.
  What a book brings along runs no script and asks nothing of another server.
- Media's audiobooks, in Books: a file with chapters or a folder of files plays as one book, beside the one to read where there is one, with speed, skips, a sleep timer, bookmarks with notes, and one's own place, which goes along to another device. A
  book sets the music aside, which is there again, paused, when the book is closed. An album that may be an audiobook is music until who manages the library says that it is a book, which can be taken back for a day.
- Maps, with a profile of HOME's: the place of a contact's address or of an event is chosen on the map, and a location is shared with the household, which says how many people see it and as of when. Nobody of a household searches addresses at a service
  outside the server unless its operator grants `MAPS_OUTSIDE_SEARCH`.
- Guests, invited to chosen chat rooms, drives, folders, files, calendars, events and tasks, until a last day if there is one. When their time is over these end with it, but not between people who also work together or share another household.
- Shared outside, in Household: the links and shares that reach people outside, and what each guest has, to be ended there. The pages that links open name no product.
- What a child may do outside, as switches of an organizer: make links that work without an account, open other sites, add outside mail accounts, call and text outside numbers, and be where others' AI agents and captions are. The child is told of each
  change. A link to another site first shows where it goes.
- Household: people and what each may use and do, adding a person in steps, invitations, apps by person, the household's
  settings and address, who runs the server, and leaving.
- Setting up a household, with a drive, a calendar, contacts, a chat room and pages that its people share. The demo data has one for `john.doe`.
- Help for a child who forgot the password, by a code from an organizer; another household of the child can take it over.
- Invitations to a household, by mail or by a link and QR code that is handed over, also for a child without an email address, and
  the page where they are accepted.

It is recorded in these files:

- [README.md](README.md): what sets it apart from BOSS, [the planned apps](README.md#the-planned-apps), and its
  [state](README.md#state)
- [plan/initial-design.md](plan/initial-design.md): the draft design of the suite
- The draft design of each app, with the questions still open: [core apps](plan/design-core-apps.md),
  [Media](plan/design-media.md), [Projects](plan/design-projects.md), [School](plan/design-school.md),
  [Home & Auto and Chores](plan/design-home-auto.md), [Kitchen](plan/design-kitchen.md) and
  [Money](plan/design-money.md)
- [plan/impl-core-apps.md](plan/impl-core-apps.md): the core apps' implementation plan and its state
- [plan/impl-media.md](plan/impl-media.md): Media's implementation plan and its state
- [plan/impl-home-auto.md](plan/impl-home-auto.md), [plan/impl-projects.md](plan/impl-projects.md), [plan/impl-school.md](plan/impl-school.md),
  [plan/impl-kitchen.md](plan/impl-kitchen.md), [plan/impl-money.md](plan/impl-money.md) and [plan/impl-app-offline.md](plan/impl-app-offline.md): the
  implementation plans of the other apps, and of apps without a network; nothing of them is built yet
- [AUTHORS.md](AUTHORS.md) and [LICENSE.md](LICENSE.md): the contributors' signatures, and CC0 1.0 with a Grant of
  Patent License

**A server that had HOME before this release loads the seed data of mr-home and mr-mantle again** (`moqui load types=seed`, with the server stopped), whatever day its build is of. In it are the addresses at which things open: until it is loaded, Search and
the palette leave out what has none yet, as artists, series, authors and music albums of Media, and say nothing of it. In it are also Media's app with its grants, notices, jobs and row filters, the grants of Home Lab, and the job that ends a guest's place.
Photos on a map also need mr-mantle's initial `data/15-seed-initial/Access.xml` once, by `moqui load location=...`. A server of before December 29, 2026 also loads the framework's `seed-initial` for `MAPS_OUTSIDE_SEARCH`, and indexes
`MantleTask` and `MantleEvent` again once (mr-mantle's [Upgrading](https://github.com/moqui/mr-mantle/blob/master/docs/Upgrading.md)). In a household from before, an organizer turns the vault on in People, for themself and for the others.
