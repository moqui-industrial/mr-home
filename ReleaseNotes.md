# IronStone HOME Release Notes

## Release 0.1.0 - Not Yet Released

IronStone HOME 0.1.0 is the first release of the suite of household apps on the capabilities of IronStone BOSS, released with
[MR Moqui 0.1.0](https://github.com/moqui/mr-moqui/blob/master/ReleaseNotes.md). It is being built: it has Today,
Household and Commons, and the other apps are designs.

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
- Household: people and what each may use and do, adding a person in steps, invitations, apps by person, the household's
  settings and address, who runs the server, and leaving.
- Setting up a household, with a drive, a calendar, contacts, a chat room and pages that its people share.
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
- [AUTHORS.md](AUTHORS.md) and [LICENSE.md](LICENSE.md): the contributors' signatures, and CC0 1.0 with a Grant of
  Patent License
