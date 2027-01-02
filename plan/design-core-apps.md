# IronStone HOME — Core apps design

December 27, 2026 — corrected against the source before the build, and its open questions answered; the phases and the
findings are in [impl-core-apps.md](impl-core-apps.md)

This file is for whoever builds the parts of HOME that every household uses first: signing in, the household and its
people, Today, Commons, Comms, Maps and Home Lab. Media, a core app too, has [its own file](design-media.md). This
file also specifies what the other HOME files rely on: the roots and groups, access scoped to one household, the
household context, audiences, Today, and the links between apps.

Most of these screens exist in BOSS and the framework. This file designs the difference: what HOME mounts, what it hides
or renames, the context it passes, the access it needs, and what is new. It was written before the build, so a name it
calls **proposed** may exist by now, in another shape: what is built, and what differs from this text, is in
[impl-core-apps.md](impl-core-apps.md).

**Inputs:** [initial design](initial-design.md) · BOSS [guide for these files](../../mr-boss/plan/design-doc-guide.md),
[style guide](../../mr-boss/plan/style-guide.md),
[drawers, Commons and Comms](../../mr-boss/plan/design-drawers-commons.md),
[crosscut](../../mr-boss/plan/design-crosscut.md), [Admin](../../mr-boss/plan/design-admin.md) · framework
[Qvt client](../../../../../docs/ui/Qvt-Client.md), [Comms](../../../../../docs/tools/Comms.md),
[Maps](../../../../../docs/tools/Maps.md), [Sync](../../../../../docs/interfaces/Sync.md),
[Assist](../../../../../docs/ai/Assist.md), [Run and deploy](../../../../../docs/Run-Deploy.md),
[Monitoring](../../../../../docs/tools/Monitoring.md),
[sign-in pathways](../../../../../docs/security/Sign-In-Pathways.md).

**Sections:** [1 Shell](#1-shell) · [2 Screens](#2-screens) ·
[3 Access and the household in use](#3-access-and-the-household-in-use) · [4 Household](#4-household) ·
[5 Today](#5-today) · [6 Commons](#6-commons) · [7 Comms](#7-comms) · [8 Maps](#8-maps) · [9 Media](#9-media) ·
[10 Home Lab](#10-home-lab) · [11 Child Assist](#11-child-assist) · [12 Records and rules](#12-records-and-rules) ·
[13 Children, privacy and access](#13-children-privacy-and-access) ·
[14 What the references show](#14-what-the-references-show) ·
[15 Documents, imports and exports](#15-documents-imports-and-exports) ·
[16 Delivery and acceptance](#16-delivery-and-acceptance) · [17 Framework and data needs](#17-framework-and-data-needs)
· [18 Decided](#18-decided) · [19 Open](#19-open)

## 1. Shell

### 1.1 Roots and groups

The one table of HOME's app roots. Each root is `mr-home/screen/<Route>.xml`, mounted under the framework's apps screen
(`webroot/screen/webroot/apps.xml`) by HOME's `MoquiConf.xml` as BOSS mounts its own. The artifact group and the user
group of a root have the same name. All are proposed but the framework's Maps. O, M, C and G are the starting bundles
organizer, member, child and guest: `on` at the start, `can` when an organizer turns it on, `no` never through a
household. The app files own what a bundle can do inside their app; an app the household does not use is off for
everyone.

| App | Route | Root group | O | M | C | G | Default screen | Designed in |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Today | `Today` | `HOME_USERS` | on | on | on | on | `Today/Home` | §5 |
| Commons | `HomeCommons` | `HOME_COMMONS` | on | on | on | on | `HomeCommons/Calendar` | §6 |
| Comms | `HomeComms` | `HOME_COMMS` | on | on | on | on | `HomeComms/Chat` | §7 |
| Media | `Media` | `HOME_MEDIA` | on | on | on | no | `Media/Home` | [Media](design-media.md) |
| Maps | the framework's `maps/Browse?profileId=HOME&routeApp=home` | the framework's `MAPS_USERS` | on | on | on | can | Browse | §8 |
| Projects | `HomeProjects` | `HOME_PROJECTS` | on | on | on | can | its file | [Projects](design-projects.md) |
| School | `School` | `HOME_SCHOOL` | can | can | can | can | its file | [School](design-school.md) |
| Home & Auto | `HomeAndAuto` | `HOME_AND_AUTO` | on | on | can | no | its file | [Home & Auto](design-home-auto.md) |
| Chores | `Chores` | `HOME_CHORES` | on | on | on | can | its file | [Home & Auto](design-home-auto.md) |
| Kitchen | `Kitchen` | `HOME_KITCHEN` | on | on | on | no | `Kitchen/Home` | [Kitchen](design-kitchen.md) |
| Money | `Money` | `HOME_MONEY` | on | on | on | no | `Money/Home` | [Money](design-money.md) |
| Home Lab | `HomeLab` | `HOME_LAB`, and `HOME_LAB_OPERATORS` in a household or none | on | on | on | no | `HomeLab/Devices` | §10 |
| Household | `Household` | `HOME_HOUSEHOLD` | on | on | on | no | `Household/People` | §4 |

Rules for every root:

- **A root grant opens navigation and nothing else.** Every read and write is checked by its owning service (§3).
  Turning an app on for a person also gives them the ordinary capabilities that their bundle ties to that app, as scoped
  permissions of their own (§3.5).
- School turns on for a person with their first learner or helper row. A guest gets an app root only when what they were
  invited to needs one (a course, a chore, a project, a map overlay), and a shared album or file opens from Shared with
  me without Media's root.
- Each root's grant is `AUTHZT_ALLOW`, `AUTHZA_ALL`, bound to the existing filter sets `MANTLE_USER_ORG` and
  `MANTLE_PRIVATE_CONTACT`, as BOSS binds `BOSS_COMMONS`. It must **never** bind `MANTLE_ACTIVE_ORG` alone: Mantle reads
  such a grant on an app root as administration of that area for every organization (`areaAdmin` in
  [Access.js](../../mr-mantle/service/mantle/Access.js), rows from the framework's `GrantGuard.js`).
- It is never `AUTHZT_ALWAYS`: such a grant would pass over the denies BOSS has on some mounted screens. What an allow
  leaves open: an always-allow grant of the user's own with no filter set, on a nested service, replaces the page's
  filters, so there only the service's own check protects. A Mantle spec lists those grants, each with its reason.
- HOME seeds no `ADMIN` grant on its roots. The server's administrator opens HOME as a member of a household or not at
  all, but for SetUp, where the first one is made, and Home Lab where they are also in `HOME_LAB_OPERATORS`.
- Each artifact group has its own `authorizationArea` (`HOME_COMMONS`, `HOME_COMMS` and so on), never a BOSS area.
- No HOME group is a member of a `BOSS_*` group or a reason to grant one, and no `BOSS_*` group opens a HOME root.
- Every root mounts four hidden subscreens: `Chatter`, `RecordFiles`, `LocalMap` and
  [Media's](design-media.md#1-shell-and-menu) `MediaOpen`. The names are fixed, since the shell loads the first two as
  `<current app root>/<name>`.
- Group membership has no organization, so a person in two households has the union of their apps in the launcher. An
  app that is off for the household in use shows one line, "Kitchen is not turned on for you in Jones Household", and a
  switch to a household where it is on. The check is `get#HouseholdContext`'s (§3.4), not the launcher's, and a transition of
  the app is refused there with the same line. The page that
  says so is the root's hidden subscreen `HouseholdChoice`, the same one for every root.

Three groups beside the roots. HOME's services alone keep the first two; the server's administrator gives the third:

| Group | Members | Holds |
| --- | --- | --- |
| `HOME_GUESTS` | Accounts that are a guest somewhere, or last were, and a member of no household and no business. Who works for a business of the server, or is in `ADMIN` or `BOSS_USERS`, is not from outside, for as long as that lasts | The framework's `EXTERNAL_USER`: no agents, no record rooms, nobody else's presence, no records drive |
| `HOME_CHILDREN` | Accounts that are a child in any household, and those whose last place in one, a guest's aside, was a child's. A guest's place, held before or taken after, does not end the mark. A place as a member does, and one in a business for as long as it lasts | The framework permission `GUARDED_ACCOUNT` (§11.2, HC-GUARDED) |
| `HOME_LAB_OPERATORS` | People who look after the server, added by the server's administrator, never by an organizer | `ADMIN_OVERVIEW_VIEW`, `ADMIN_BACKUP_VIEW`, `ADMIN_BACKUP_RUN` (existing), and Home Lab's root |

### 1.2 Capabilities of the core apps by starting bundle

A capability is a Mantle permission granted to one person for one household (§3.2). Each app's file has the same table
for its own. `yes`: in the bundle; `add`: not in it, an organizer can add it; `no`: refused for that kind of person.

| Capability | Lets the person | O | M | C | G |
| --- | --- | --- | --- | --- | --- |
| `HOUSEHOLD_VIEW` | See the household's people, its name and address | yes | yes | yes | no |
| `HOUSEHOLD_SETTINGS_MANAGE` | Change the name, picture, address, language, time zone and units | yes | add | no | no |
| `HOUSEHOLD_MEMBER_MANAGE` | Add, invite and end people | yes | add | no | no |
| `HOUSEHOLD_ACCESS_MANAGE` | Turn apps and capabilities on or off for a person, and have a sign-in code made for a child whose sign-in the household keeps; this is what makes someone an **organizer** | yes | no | no | no |
| `HOUSEHOLD_GUEST_INVITE` | Invite a guest to something they own or manage | yes | yes | add | no |
| `HOUSEHOLD_LINK_SHARE` | Make a link that works without an account: a file, a calendar, a call, a room, a live location | yes | yes | add | no |
| `HOUSEHOLD_CONTACTS_EDIT` | Change the household contact book | yes | yes | yes | no |
| `HOUSEHOLD_VAULT_USE` | Keep passwords and codes in a vault, in the household's apps | yes | yes | add | no |
| `HOUSEHOLD_ASSIST_MANAGE` | Set the Child Assist policy; has no effect until §11 is built and verified | yes | add | no | no |
| `PARTY_LOCATION_EDIT` (existing) | Choose the map location of an address in the household contact book | yes | yes | no | no |

All but the last are proposed. Sharing something of one's own with the household or with its members needs no
capability.

Money management, access administration and server operation stay apart:

- `HOUSEHOLD_ACCESS_MANAGE` does not include Money's `PERSONAL_FINANCE_MANAGE`. Setup asks once who looks after the
  money, and in a household of one adult that is them. After that only a holder can give it to someone else, so an
  organizer who has no part in the money cannot grant it to themselves. While nobody holds it, any organizer may name
  someone. They name themselves only as the first there ever was, or when they are the household's only adult.
- Server operation is not a household capability at all. It is membership of `HOME_LAB_OPERATORS`, or the framework's
  `ADMIN`.

### 1.3 Menus

| Root | Menu |
| --- | --- |
| Today | Today · Notifications · Search · Settings (Account, Preferences, Notifications) |
| Commons | Calendar · Contacts · Files (Shared by me and with me) · Notes · Household pages · Tasks · Vault · Settings (Calendars, Contact books) |
| Comms | Chat · Mail · Calls (History, Dialer, Voicemail, Recordings; no Queues) · Whiteboards · Settings (Mail accounts, Signatures, Rules, Out of office, Text blocks, Chat, Calls) |
| Household | People · Invitations · Apps and access · Shared outside · Settings · Child Assist |
| Home Lab | My devices · Is it working? · Storage · Media storage (operators) · Backups and server (operators) |

Today holds what every account needs even with no other app: its own account, preferences, notifications and the shell's
panels. Those paths must work for a guest, so they do not live in Commons.

### 1.4 The shell when a person uses both suites

Today the shell takes its tray, quick create, mail button, badge service, record panels and avatar address from theme
values of the user's Quasar theme ([Shell data](../../../../../docs/ui/Qvt-Client.md#shell-data-and-providers)). BOSS
writes its own on `DEFAULT_QUASAR` in
[BossSetupData03CommonsAndPermissions.xml](../../mr-boss/data/BossSetupData03CommonsAndPermissions.xml), and a path the
user may not open becomes null. So on an installation with BOSS, a HOME-only account would have no tray, no quick
create, no mail button and no avatars.

- **The suite (HC-SUITE):** each HOME root says `suite="home"` on its `shell-providers`, and Today's root declares the
  suite once in a `shell-suite`: its tray, quick create and counts service, and with HOME's Comms its mail, messages and
  calls screens. HOME-only accounts and people with both suites use the same declaration. It is not a theme: a person who
  picks another theme would lose the tray, the counts and the pictures with it.
- The shell reads these for the suite of the app in the page. BOSS's roots say `suite="business"` and declare no shell of
  their own, so theirs are the theme's values. An app of neither suite, such as Maps, keeps the suite the person came from.
  How it works: [Suites](../../../../../docs/ui/Qvt-Client.md#suites).
- **The server filters by suite**, not each screen: BOSS's Today, Notifications and settings read the providers of the
  page's suite, and a hook such as `chat-target` asks those alone, or a person with both suites could write to neither
  colleagues nor family. A hook called with no page (XMPP, an invite link) passes when
  either suite allows it.
- **Pictures:** the avatar address is part of the page's config and not of the suite, so it is one address that every
  signed-in user may open: `/apps/userPhoto`. The service decides whose picture is shown to whom: one's own household's, and
  the business's to who works there. A client of the business's projects is shown their own alone.
- The **launcher** lists both suites in two groups, Home and Business, with titles as registered: HOME's say "Commons
  (Home)" and "Projects (Home)" only while BOSS's Commons or Projects is also listed.
- Palette groups, quick-create kinds, Today sources and go-to keys are those of the suite of the app in the page.

### 1.5 What the core apps contribute to the shell

Declared as `shell-providers` of the root named. The other files list their own for their roots.

| Kind | Root | Entries |
| --- | --- | --- |
| Tray | Today | `Today/Panel/Today`, `Today/Panel/Notifications` |
| Tray | Comms | `HomeComms/Panel/Chat`, `HomeComms/Panel/Dialer` |
| Quick create | Today | Task, Event, Note, Contact, File |
| Quick create | Comms | Message, Email, Call |
| Today source | Household | Invitations and requests waiting for the viewer |
| Today source | Home Lab | For operators only: a failed backup, storage nearly full |
| Palette | Commons | Records, People (`@`), Pages, Files, Events |
| Palette | Comms | Mail, Chat |
| Notification topics | Today | The existing `ChatterMention`, `RecordFollow`, `WorkItemChanged`, `WorkEffortReminder`, `EventInvitation`, `EventInvitationResponse`, `FileShare`, `AccountReminder`, `VaultMember`, `LocationShared` and its companions |
| Notification topics | Household | Proposed `HouseholdJoined`, `HouseholdAccessChanged`, `HouseholdInvitation` |
| Account menu | Today | About you, Your households, Preferences, Sign-in and devices. Your households is the way to another household, which HOME then opens until one goes to a third |
| Shell item | Media | The player bar at the bottom of the page, above a phone's navigation; it stays while a person moves between HOME's apps and is absent when nothing plays (`HM-PLAYER`) |
| Go-to keys | Today, Commons, Comms | `g t` Today, `g c` Contacts, `g l` Calendar, `g f` Files, `g n` Notes, `g m` Mail, `g h` Chat |
| Hooks | Comms | `inbox-source`, `record-lookup`, `record-link`, `create-from`, `recipient-source`, `chat-target`, `call-target`, `contact-card`, `invitation` (§7) |

The framework runs a provider as its app root, with that root's grant and entity filters, but does not run the root's
`always-actions` (`run_in_app` in `crates/moqui-core/src/screen/shell.rs`). The organization the filters use is
therefore set by the root's `context-service` (HC-PROVIDER; HOME's is `ContextServices.enter#Provider`), and ends with the
provider. A Today source is not run this way at all: Mantle calls it under the page that asked, so the suite filter keeps
the two apart.

`Today/Search` and the palette are BOSS's, over the search index of Mantle. In a household's request `HomeSearch.js` of Mantle says what is
found, in place of the business's scopes: people by their names alone and contacts, tasks, events by the calendar they are in, pages and
notes. An app that brings another kind of record adds its document there, with the clauses that show it, and as a `palette-type`. People,
events and files' names are read as they are now; the rest is found once the index has it, which takes some seconds after a change.

### 1.6 Words, and parts a mounted screen leaves out

A mounted BOSS or Comms screen keeps its layout and behavior. HOME's root sets a map `mountPolicy` in its
`always-actions` (`screen/Shared/MountPolicy.js` by `HouseholdRoot.js`), and the screen reads it, as the framework's report screens read `reportPolicy` from the app that
mounts them. It hides parts and changes words; it never grants.

| Where | BOSS shows | HOME shows |
| --- | --- | --- |
| Everywhere | Organization, organization picker | Household, shown as text; on Today beside the date, where who is in several goes to another |
| Contacts | Directory, customer and supplier roles, 360 links, HR and sales parts | Household, My contacts, Household contacts |
| Files | Records, Mirrors, version-controlled drives | My files, Household files, Shared with me; a new drive is a plain folder, or a directory of the server by who administers it |
| Knowledge | Knowledge, spaces, review and publish | Household pages: one space at first, no review |
| Tasks | Requests, projects, timesheets, assignee from the directory | Tasks, projects of HOME, household members |
| Calendar | Rooms and equipment | Left out at first; Home & Auto adds bookable belongings later |
| Mail | Requests from a message, mailboxes, shared accounts, mail put on customers' records | Each person's own accounts |
| Task states | The status flow's names | To do, Working on it, Waiting, Done, Skipped; Needs help is a request beside the task |
| Tray | Approvals waiting | Waiting for you |

Not mounted at all: Commons' Requests, People self-service, Report a problem and Duplicates; Comms' Consent, Moderation,
Delivery, Message templates, Sending profiles and Suppressions.

## 2. Screens

Scope: `first` is the app's first usable release, `next` follows it, `later` is not scheduled. Impl and archetypes are
the [style guide's](../../mr-boss/plan/style-guide.md#3-screen-archetypes). An `xml` screen has its `tui` rendering from
its forms; a `qvue` screen has a `.tui.json`, or a `*Tui.xml` twin that is a screen beside it, so HOME mounts the twin
too, hidden. A mounted screen keeps BOSS's name in its address, so that the relative links in it work; only its title
differs.

| Screen | Path | Archetype | Impl | Purpose | Main record | Reused | Roles | Scope | Context |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Today | `Today/Home` | landing | xml | The day of one person and their household | `WorkEffort` and sources | own; BOSS `Commons/Home` is the precedent | every account | first | household |
| TodayPanel | `Today/Panel/Today` | panel | xml | The same items beside any page | as above | own; BOSS `Commons/Panel/Today` | every account | first | household |
| NotificationsPanel | `Today/Panel/Notifications` | panel | xml | Unread and recent notifications | `NotificationMessage` | BOSS `Commons/Panel/Notifications` | every account | first | none |
| Notifications | `Today/Notifications` | list | xml | The notification center | `NotificationMessage` | BOSS `Commons/Notifications` | every account | first | find |
| QuickCreate | `Today/QuickCreate` | dialog | xml | Create one thing in a few fields | by kind | own; BOSS `Commons/QuickCreate` | by kind | first | household, record |
| Search | `Today/Search` | list | xml | Everything the person may see | search index | BOSS `Commons/Search` | every account | next | find |
| Account | `Today/Settings/Account` | settings | xml | Name, photo, sign-in, password, second factor | `UserAccount` | BOSS `Commons/Settings/Account` | every account | first | own |
| Preferences | `Today/Settings/Preferences` | settings | xml | Appearance, sizes, language, start page | `UserPreference` | BOSS `Commons/Settings/Preferences` | every account | first | own |
| NotificationSettings | `Today/Settings/Notifications` | settings | xml | What tells me, and how | `NotificationTopicUser` | BOSS `Commons/Settings/Notifications` | every account | first | own |
| Calendar | `HomeCommons/Calendar` | calendar | qvue | My, household and shared calendars | `WorkEffort` (`WetEvent`) | BOSS `Commons/Calendar` | Commons | first | household |
| EventDetail | `HomeCommons/Calendar/EventDetail` | detail | xml | One event | `WorkEffort` | BOSS `Commons/Calendar/EventDetail` | Commons | first | event |
| Contacts | `HomeCommons/Contacts` | split | xml | People and organizations the household knows | `Party` | BOSS `Commons/Contacts` | Commons | first | household |
| Files | `HomeCommons/Files` | split | qvue | Files and folders, mine and shared | `ResourceDrive` | BOSS `Commons/Files` | Commons | first | household |
| Shares | `HomeCommons/Files/Shares` | list | xml | What I share and what is shared with me | `ResourceShare` | BOSS `Commons/Files/Shares` | Commons | first | own |
| Notes | `HomeCommons/Notes` | editor | qvue | Private notes | `WikiPage` | BOSS `Commons/Notes` | Commons | first | own |
| Pages | `HomeCommons/Knowledge` | editor | qvue | Household pages: how-tos, lists, traditions | `WikiPage` | BOSS `Commons/Knowledge` | members | next | household |
| Tasks | `HomeCommons/Tasks` | list | xml | Personal and household tasks of no project | `WorkEffort` (`WetTask`) | BOSS `Commons/Tasks` | Commons | first | household |
| Vault | `HomeCommons/Vault` | split | qvue | Passwords and codes, private or shared | vault items | BOSS `Commons/Vault`, `Commons/Settings/VaultKey` | `HOUSEHOLD_VAULT_USE` | first | own |
| CommonsSettings | `HomeCommons/Settings` | settings | xml | Calendars, Contact books and Vault key | `Calendar`, `ContactBook` | BOSS `Commons/Settings/Calendars`, `ContactBooks`, `VaultKey` | Commons | first | own |
| Chat | `HomeComms/Chat` | split | qvue | Rooms and direct messages | `ChatRoom` | framework `BasicComms/Chat` | Comms | first | room |
| Inbox | `HomeComms/Inbox` | split | qvue | Mail of the person's own accounts | `EmailMessage` | framework `BasicComms/Inbox` | Comms | first | account |
| Calls | `HomeComms/Calls` | list | xml | Calls, voicemail, dialer | `CallSession` | framework `BasicComms/Calls` | Comms | next | call |
| Boards | `HomeComms/Boards` | list | xml | Whiteboards | whiteboard | framework `BasicComms/Boards` | Comms | next | board |
| CommsSettings | `HomeComms/Settings` | settings | xml | Mail, chat and call settings | several | framework `BasicComms/Settings` | Comms | first | own |
| People | `Household/People` | list | xml | Who is in the household | `HouseholdMember` (proposed) | own | members | first | household |
| MemberDetail | `Household/People/MemberDetail` | detail | xml | One person: apps, access, sign-in help | `HouseholdMember` | own | self; organizer | first | member |
| AddPerson | `Household/People/AddPerson` | wizard | xml | Add, invite, or both | `HouseholdInvitation` | own | organizer | first | household |
| Invitations | `Household/Invitations` | list | xml | Waiting, accepted and ended invitations | `HouseholdInvitation` | own | organizer | first | household |
| Access | `Household/Access` | list | xml | People by app, one switch each | `HouseholdMemberApp` | own | organizer | first | household |
| SharedOutside | `Household/SharedOutside` | list | xml | What reaches people outside the household | shares of several kinds | own | own; organizer for the household's | next | household |
| HouseholdSettings | `Household/Settings` | settings | xml | Name, address, language, zone, units | `HouseholdProfile` | own | organizer | first | household |
| SetUp | `Household/SetUp` | wizard | xml | Make a household on a new server | several | own | server's administrator, then the first organizer | first | none, then household |
| ChildAssist | `Household/ChildAssist` | settings | xml | The Child Assist policy, off | `AgentUserPolicy` (proposed) | own | organizer | later | child |
| JoinHousehold | top-level `screen/JoinHousehold.xml` at `/h/<token>` | wizard | xml | Accept an invitation | `HouseholdInvitation` | own; BOSS `AcceptInvitation.xml` is the precedent | by token | first | none |
| LocalMap | `<App>/LocalMap` | dialog | xml | Where a record is | adapter's | framework `Maps/LocalMap` | the host's | next | adapter key |
| MapsBrowse | `/qapps/maps/Browse?profileId=HOME&routeApp=home` | landing | qvue | The full map | places, overlays | framework | `MAPS_USERS` | next | profile |
| OfflineMaps, MyLocationShares | `/qapps/maps/Offline`, `/qapps/maps/MyShares` | list | framework's | Own offline maps; where I share my location | packages, `LocationShare` | framework, unchanged | `MAPS_USERS`; every account | next | own |
| Media | `Media/...` | | | Photos, music, videos, ebooks, audiobooks: [its file](design-media.md#2-screens) | | | Media | | |
| Devices | `HomeLab/Devices` | landing | xml | Set up a phone, tablet or computer | `UserAppPassword`, device keys | BOSS `Commons/Settings/Sync`, plus own | Home Lab | first | own |
| ServiceStatus | `HomeLab/Status` | landing | xml | Is it working, in plain words | readiness checks | own | Home Lab | first | none |
| Storage | `HomeLab/Storage` | report | xml | How much I use, and the household | drives, usage | own | self; organizer | next | household |
| MediaStorage | `HomeLab/MediaStorage` | settings | xml | Register server folders for Media and offer them to a household ([Media §4](design-media.md#4-identity-and-scanning)) | `MediaSourceOffer` (proposed) | own | operators | first | none |
| Server | `HomeLab/Server` | landing | xml | Backups, checks and links to System | readiness, backup coverage | framework System's `Data/Backups` | operators | first | none |

## 3. Access and the household in use

This is stage H0. Nothing household-specific should be stored before it is built, because every later app relies on it.

### 3.1 What the source does today, and why a new check alone is not enough

The household and the business are two organizations with the role `OrgInternal`, and a person may be in both. Read
against the code, a check that takes the record's organization is right for new services and closes only part of the
gap:

| What the source does | Consequence for a household |
| --- | --- |
| `has(permission)` in [Access.js](../../mr-mantle/service/mantle/Access.js) takes no organization; Mantle's services call it, or `ec.user.hasPermission` directly, in several hundred places, and find the organization separately | A new check would have to be added at each caller, and one missed caller leaks |
| `has` answers yes to every member of `ADMIN`. `areaAdmin(area)` is also true for a holder of a BOSS app's administration group, such as `BOSS_ACCOUNTING_ADMIN`. With no organization active, `scope(area).ids` is then null, meaning every organization; some forty files call it, and each has to be read for what it does with that | The person who runs the server would manage every household, and a business's accounting administrator would read every household's finances |
| An always-allow grant of the user's own on a nested service replaces the page's filter sets with its own ([authz.rs](../../../../../crates/moqui-core/src/user/authz.rs)). Those of `ADMIN` and of the BOSS administration groups filter only while an organization is active; `ADMIN`'s grant on Mantle's REST API has no filter | A server administrator who is only a guest somewhere would read unfiltered from a HOME page, and over REST reads every household |
| [PartyServices](../../mr-mantle/service/mantle/party/PartyServices.xml) `get#PartyInternalOrgIds` counts a `PrtMember` of an `OrgInternal` organization as working in it, and `get#PartyOrganizationInfo` puts all of a person's organizations in the filters when none is active | A household member who also has BOSS's accounting permission would find the household in BOSS Accounting, private accounts included |
| The organization in use is one preference, `ACTIVE_ORGANIZATION`, for all tabs and both suites | Choosing the business in BOSS changes what HOME shows and where it writes |
| [WorkScope.js](../../mr-mantle/service/mantle/work/WorkScope.js) finds the work a person owns or is on, whatever its organization. Calendars, contact books, drives and rooms are found by their shares and members | Leaving an organization out of the filters hides neither a person's household tasks from BOSS nor their consulting tasks from HOME |
| `isEvery` in Access.js and its copies look at every `OrgInternal` organization | Adding a household to a one-company server would stop that company's administrator changing shared lists |
| Group memberships and permissions (`UserGroupMember`, `UserGroupPermission`) have no organization; the invitation, membership and account services need `ADMIN_IDENTITY_MANAGE`, and granting needs the sealed `ADMIN_ACCESS_MANAGE` | An organizer cannot use them, and giving an organizer those rights would reach every account on the server |

So H0 has four parts that only work together: grants for one household and the explicit check for new services (§3.2), a
household mode for the whole request (§3.3), and households kept out of what an administrator of a business reads
(§3.8).

### 3.2 The scoped grant and the check (HC-SCOPE)

**Record** `mantle.party.OrganizationPermission` (proposed): one capability, for one account, in one organization, for a
period. Fields in §12.2. Written only by `mantle.party.HouseholdServices` (proposed), read by Access.js uncached, so an
ended grant counts at once.

**Functions of Access.js.** Existing functions keep their names and callers.

| Function | In a business request (as today, but) | In a household request |
| --- | --- | --- |
| `has(permission)` | unchanged | Yes only with a current `OrganizationPermission` for the household in use. `ADMIN` and global grants count for nothing. A withheld permission stays withheld |
| `systemAdmin()`, `areaAdmin(area)`, `managesMoney()` | unchanged | No |
| `organizations()`, `scope(area)` | Households are left out. For an administrator with no organization active `ids` stays null, so HC-ADMINVIEW names what is left out | The household alone; `all` is false, and `ids` is never null |
| `heldBy(userIds, any, all)` | unchanged | Those who hold it in the household |
| `isEvery(ids)`, and its copies in `Identity.js`, `Organizations.js`, `StoreSubscriptions.js`, `AccountingPolicy.js`, `Currencies.js` and `ProductionCostClose.js` | Households are not counted | Households are not counted; never "every" |
| `others(ids)` of OrganizationScope.js | unchanged, households included: it lists whose records to **hide** (cards, bank accounts, pay rates) | unchanged |
| `holds(permission)` (proposed) | `ec.user.hasPermission`, as those callers ask today | as `has` |
| `hasIn(permission, organizationPartyId)` (proposed) | A household: the scoped grant. Any other: `has` and within `scope` | the same |
| `heldIn(userIds, permission, organizationPartyId)` (proposed) | as `hasIn`, for other people | the same |
| `household()` (proposed) | null | The household in use |

- **New services** (chores, learning, kitchen, personal finance, media, household) call
  `hasIn(permission, record's organization)`. Their answer never depends on the page that called them.
- **Existing services** need no edit where they ask `Access.has`: the mode answers for them. Those that call
  `ec.user.hasPermission` directly still see a global grant in household mode, so a Mantle or BOSS service file is used
  from a HOME screen only once its checks ask `Access.holds`, which changes no answer for a business. The checks for
  `EXTERNAL_USER` stay direct, since they describe the account. `PROJECT_CLIENT` says what a person is to a business, so
  it does not count in household mode. `get#RecordLinkInfo`, which Chatter and files ask, also takes an entity grant
  of the user's own as leave to see every record of a type; in a household request it counts for nothing.
- A scoped grant is never written for a sealed permission or for an organization without the role `OrgHousehold`. A
  business keeps its global grants, so a HOME grant never reaches it.

Files with a direct check other than those two account markers, by the app that needs them moved first:

| Needed by | Mantle files |
| --- | --- |
| Commons, Comms | `party/ContactBookServices.xml`, `party/PartyServices.xml` and its `findParty.js`, `party/MessageServices.xml`, `party/MessageDeliveries.js`, `party/CommunicationServices.xml`, `work/CalendarServices.xml`, `work/TaskServices.xml`, `work/WorkAccess.js`, `work/WorkScope.js`, `work/WorkRules.js`, `work/PrivateNotes.js` |
| Projects | `work/ProjectServices.xml`, `work/WorkProcesses.js`, `work/TimeServices.xml`, `work/TimesheetServices.xml` |
| Home & Auto | `work/ResourceServices.xml`, `facility/WarehousePolicy.js` if stock is used |
| Money | the direct checks under `account/` and `ledger/`, listed by its own file |
| Not used by HOME | `party/Identity.js`, `Invitations.js`, `Lifecycle.js`: HOME has its own services (§3.5) |

BOSS's own services behind the mounted screens have some fifty more, in `service/ironstone/projects` (11 files),
`commons` (`ContactServices.xml`, `PaletteServices.xml`, `TaskServices.xml`, `VaultPeopleServices.xml`) and `comms`
(`ConsentServices.xml`, not mounted).

### 3.3 Household mode (HC-HOUSEHOLD)

A request is in business mode, the default, in the mode of exactly one household, or in HOME with **no household**.

- **Entering.** `mantle.party.HouseholdServices.enter#Household` (proposed; `organizationPartyId`, `appKey`) checks that
  the signed-in person has a current `HouseholdMember` row there and that the organization has the role `OrgHousehold`,
  then sets the mode for the rest of the request. It never touches the `ACTIVE_ORGANIZATION` preference. Every HOME root
  calls it through `get#HouseholdContext` in its `always-actions`, which run before each screen and transition.
- **No household** is what a HOME page has for a person in none: who sets the first one up, an operator from outside, a
  person who left their last household. No permission is held, the organization filters are empty, and only the person's
  own rows and server operation work. A screen that needs no household (SetUp, Account, Server) says so.
- **The mode is kept in the user context**, under one key with the user it was entered for. Nested calls and those in a
  transaction of their own share it; an async call, a job and a sign-in as another person do not. A nested render and a
  provider put it back as it was.
- **The mode is answered by `get#PartyOrganizationInfo`**, not only written to the user context: Access.js asks that
  service again at every check and overwrites the context with its answer. In household mode `userOrgIds`,
  `filterOrgIds` and `activeOrgId` are the household alone, also for a person who works for a business too. Asked about
  another person, it answers the household when they are a member of it and nothing otherwise.
- **Business mode leaves households out.** The same service drops organizations with the role `OrgHousehold` from
  `userOrgIds` and `filterOrgIds`, and does not accept one as the active organization, from an administrator either. In
  household mode it answers before the step that clears a choice the person may not have, or HOME would erase BOSS's.
  `get#PartyInternalOrgIds` keeps answering all of a person's organizations, because account protection depends on it:
  BOSS's identity operator needs `ADMIN_IDENTITY_GLOBAL` to disable an account that is also in another organization, and
  a household must count there.
- **A person's own work and shares** are not decided by the filters (§3.1). `HP-FIND` limits a person's own work to the
  household in use in household mode, and to work of no household in business mode. What a share opens is shown in both
  suites to the person it is shared with and nobody else, always under its owner's name: the household calendar is one
  of that person's calendars in BOSS, off until they turn it on, and the business's is the same in HOME. What is off in the one suite
  says nothing of the other (`isElsewhere` of `get#UserCalendars`; `CalendarRail.js` of mr-mantle).
- **Outside a HOME root** (REST, a job, an agent's tool, a BOSS page) nothing enters a household, so household rows are
  not found through the organization filters. That is the safe default, and the exceptions are in §3.8. Services for
  DAV, mail and chat find records by share or membership and keep working: a calendar shared with a household's party is
  found through the relationship itself
  ([CalendarServices.xml](../../mr-mantle/service/mantle/work/CalendarServices.xml)).
- **One person's own rows from all their households.** A request has one household, but some lists are about a person:
  a learner's own work in School, and Maps' household layers. Such a service takes the signed-in person's households
  from `HouseholdMember`, enters each in turn, and answers only rows that are the person's own (School) or that the
  household shares (Maps). Each row carries its `householdPartyId` and name, and opening or changing it uses that one.
  No service does this for another person, and an app's file must name the lists that do.
- **The household's people are found by membership.** A member's party may be owned by a business or by another
  household (§12.1), and the party filters know owners only. In household mode they admit the current members too, or
  nobody could give such a person a task.
- **Work queued from HOME** keeps its household: `setup#QueuedContext` puts it in the stored scope and checks membership
  again. A scope with no household has no such key, so calls queued before the change still run.
- **A guest** enters with `userOrgIds` and `filterOrgIds` empty and an `activeOrgId` that is no party's id, since the
  administrators' filter sets apply only while one is set. They read what was shared with them, through the services
  that check the share. What an app lets a guest do (a chore that names them, one course) is decided by that app's
  service, which reads past the filter for exactly those records.

### 3.4 Household context (`get#HouseholdContext`)

`ironstone.home.ContextServices.get#HouseholdContext`, called by every HOME root (`screen/Shared/HouseholdRoot.js`) and by each
provider service of HOME. It also puts the request in the household's mode (§3.3).

| In | |
| --- | --- |
| `householdPartyId` | The household the page or form was opened for. One the person is not in gives none, and the page asks |
| `appKey` | The route of the root, to answer whether the app is on here |

| Out | |
| --- | --- |
| `householdPartyId`, `householdName`, `householdPictureUrl` | The household in use; null for a person in none. The picture comes with its first page |
| `households` | `[{householdPartyId, name, experience, appOn}]`, the person's own only |
| `householdMemberId`, `experience` | `standard`, `child` or `guest` |
| `capabilities` | The names held in this household, for showing and hiding. Never a parameter of a service |
| `apps` | The app keys that are on for this person here |
| `appOn` | Whether `appKey` is among them |
| `notice` | Why the page has only a line or a choice to show: `none`, `choose`, `unavailable`, `appOff`; null when it goes on |
| `timeZone`, `locale` | The person's own, else the household's, else the server's |
| `unitSystemEnumId`, `currencyUomId` | The household's units, else metric; the person's own currency, until a household has books |

**Which household.** The parameter only chooses among the person's own households: scope comes from their records, never
from the request (rule I52 of the [threat model](../../../../../docs/security/Threat-Model.md)). It is the request's
`householdPartyId` when given; else the person's last choice, kept in their own preference `home.household`;
else their only one; else the page asks. A child or guest is asked the same way.

**Forms that write (HC-CARRY).** Every form, link and dynamic load under a HOME root carries `householdPartyId`. Each
root declares it as an optional screen parameter, a page parameter of the framework
([Qvt-Client](../../../../../docs/ui/Qvt-Client.md#page-parameters)): the root stays in the launcher, and links, forms,
Clear and saved finds have it. A `.qvue` screen builds its requests in the page, so the page also sends the value as a
request header (`X-Moqui-Page-Parameters`), which the native clients pass on. A write never has it in its address, since
a transition with actions refuses parameters there. A post from a person who has a household is refused with "Open this
page again" when it names none, two that differ, or one they are not in; it never falls back to the last choice. The root asks for that with
`required-on-write="households.length > 0"` on the parameter, so a person in none still makes their first. Today's root asks for it wherever
the page is of a household: with none chosen its tray and terminal show one's own things alone, and what is done with them needs none. The
service then checks the record's own organization against it. Switching household opens the page anew. So two tabs on
two households, or on HOME and BOSS, each write where they were opened. The root's always-actions settle the household
and set `householdPartyId`, which is what the page then keeps and its address says; where they leave it null the page asks.

### 3.5 Membership, bundles and roots

`mantle.party.HouseholdServices` owns the household, its people and their scoped grants. HOME's
`ironstone.home.AccessServices` calls it, and rules on the records keep the root groups in step
(`entity/HouseholdAccess.eecas.xml`), so they follow whichever service, page or import changed a place. One call changes all of
it in one transaction:

1. The `PartyRelationship` (`PrtMember`, to the household) for a member or child. A guest has none: the staff rules of
   the table below would otherwise treat them as working for the household.
2. The `HouseholdMember` row with the kind and dates.
3. `HouseholdMemberApp` rows from the bundle, then the person's adjustments.
4. `OrganizationPermission` rows from the bundle, then the adjustments. A row that names an app is given only while that
   app is on for the person.
5. The household's audience group (§3.6), for members and children with an account.
6. HOME's root groups: added when an app is first on in any household, ended when it is off in all of them. Only groups
   in a fixed list in HOME's code are written (`service/ironstone/home/Apps.js`), each a plain `UserGroupMember` row marked
   `byHousehold` (a field of Mantle's, which its seats in the audience group have too). A membership without the mark was given by somebody
   else: it is not ended, and none is added beside it; one given while HOME's is open takes its place. HOME's own that anybody else
   ends is put back. The
   framework's rules of a membership still hold, and HOME's groups are never privileged and hold no permission but the two marks.
7. `HOME_GUESTS` and `HOME_CHILDREN` (§1.1), over all of the person's households and businesses. Today's group, and these, stay
   when somebody leaves their last household: they are then still a child, or from outside, and keep their own page.

The first time an app is on for anyone in a household, a rule on `HouseholdMemberApp` calls that app's set-up service
(`setUp` in `Apps.js`), once for each household, so an app can make the rows it needs (Home & Auto its maintenance policy and the first home,
Kitchen its measures and places). It must be safe to call again. Money's books wait for its own set-up page, because
the currency is asked there.

A bundle is a starting point. Changing it later changes nobody's access; the Access screen shows who differs from the
current one. The rules below hold in the service, not only on the screen:

- A household always has at least one organizer with an enabled account. The last one names another before leaving,
  stepping down or being ended.
- An organizer gives only capabilities they hold, or that their own starting bundle lists, and Money's as in §1.2.
- An organizer changes their own access only by giving something up. Another organizer, or the bundle, is the way up. A
  household's one organizer may turn on an app for themselves that their bundle does not start with.
- Every change names who made it, is in the audit log, and is told to the person it is about (the topic
  `HouseholdAccessChanged`), who reads that something changed and by whom; the page has what.
- What a person may do in a household is each of their accounts'. One made for a person who is there already has what their others
  have, a closed one's too, and where there was none what their bundle gives, whoever makes it.
  An account that goes to another person takes nothing of this one along. When it comes back, or they get another, that one has what the
  person had, but not what was taken from them meanwhile. While they have no account at all, that is shown as theirs, and an organizer
  takes it as any other.
- A merge of two records of one person keeps their places, apps, permissions and marks. Two with a place in the same household are not
  merged: an organizer ends one of them first.
- The end of somebody's work for a business ends what the business gave, and neither their place at home nor their account (Mantle's
  `Lifecycle.js`). The business reads that the account is used beside the work, and not that it is a household.
- Today is on for everyone and is not switched.
- A capability can come with its app: a row of the bundle names the app, and is given as the app turns on, however it does,
  and ended as it turns off. What an organizer added by hand stays, and what one took away does not come back with the app.
  An organizer's or a money right is never tied to an app. A rule of an app can turn it on with a thing that is given to somebody
  ([its contract](impl-home-auto.md#a-capability-that-comes-with-its-app)), and off with a guest's last. An app that an organizer turned
  off stays off until the next thing is given, and one that they turned on by hand stays on. What comes back by an Undo is not given: it brings back
  only an app that the rule had turned off.
- An invitation for somebody who is there already gives what they have. An organizer is not asked whether they may give what came with
  an app; what was given by hand, or is the money's, they are. Who adds people and organizes nothing is asked for all of it, also as the
  invitation is accepted: they choose where the link goes.
- An organizer confirms who they are with a recent sign-in to invite someone, show a link, make a sign-in code, or give
  organizer or money rights. An app switch or an ordinary capability does not ask: a switch opens navigation and gives
  ordinary capabilities alone, and the root groups it writes count as given by a rule ([Recent sign-in](../../../../../docs/security/Recent-Auth.md)).

### 3.6 Audiences (HC-AUDIENCE)

One vocabulary and one implementation, so every app says the same words and applies the same rule:

| Audience | Id (proposed, `HouseholdAudience`) | Who reads it | Words on the form |
| --- | --- | --- | --- |
| Private | `HhaPrivate` | The owner | "Only you" |
| Chosen people | `HhaChosen` | The owner and the people named, members or guests | "You, and the 2 people you chose", with their names |
| Household | `HhaHousehold` | Every current member, children included | "Everyone in Jones Household (4 people)", with the names on tap |

- **Fields.** A record that has an audience has `ownerPartyId`, `audienceEnumId` and its organization. Chosen people are
  rows of `mantle.party.RecordAudienceParty` (proposed), which carry the record's organization too, unless the record
  already has its own members (a drive, a calendar, a project, a room). A record that only an account can have uses
  `ownerUserId` in place of `ownerPartyId`, as drives and contact books do; the rule reads either.
- **Three apps say who is meant in their own way**, with the same words for private: Media keeps `MediaShare` rows,
  since a share there also allows adding or downloading ([Media §8](design-media.md#8-privacy-and-access)). School's
  chosen people are a learner's helpers ([School](design-school.md)). In Money the household means its members who
  hold `PERSONAL_FINANCE_VIEW`, not everyone, and chosen people are members, never guests; the form says so
  ([Money](design-money.md)).
- **The rule is one script**, `service/mantle/party/Audience.js` (proposed): `sees(row)`, `condition(...)` for a
  service's own find, and `filterMap(...)` for the entity's row in Mantle's organization filters. The filter covers
  every find made under the page's grant. It does not run where a service turns authorization off, as many of Mantle's
  do to read past a grant, so such a service, a report's source and the search index (Mantle's `SearchScope.js`) apply
  `condition` themselves, and each has a spec with a private record of someone else.
- **A total counts what its reader may see and says so in one fixed line**, "Counts only what you can see", the same
  whether or not something is left out, so it never tells a reader that a private thing exists.
- **The household as a target of existing shares** is the household's audience group: one `UserGroup` per household,
  kept by §3.5, that holds no permission and no grant. Existing shares take it: a drive
  (`ResourceDriveMember.userGroupId`), a file (`ResourceShare.userGroupId`), a contact book
  (`ContactBookShare.userGroupId`), a calendar (`CalendarShare`, by group or by the household's party) and a location
  share (`LsaUserGroup`). A wiki space has only `WikiSpaceUser` rows, so §3.5 also keeps one per member for the
  household's pages.
- **A guest's chosen rows** are read by the service, past the organization filter, which is empty for a guest.
- **Changing the audience** is an act of the owner. Making something private again says what the others may have kept.
- An existing `RecordAudience` enumeration (`RecInternal`, `RecExternal`, `RecPublic`) says which side of a business
  record a note is for. It is a different question, and HOME does not use its values for this.

### 3.7 Where a member is read as staff

`PrtMember` to an `OrgInternal` organization is read as working for it in about forty Mantle files. In household mode
most do no harm, because a household has no customers, cases, stores or payroll. These need a decision:

| Where | What it does with a member | In HOME |
| --- | --- | --- |
| [AccountingApprovers.js](../../mr-mantle/service/mantle/account/AccountingApprovers.js), `approval/Approvals.js` | The organization's people may be asked to approve, if they hold the permission globally | Household money has no approvals. `usersOf` and `mayDecide` use `heldIn` for a household |
| [MapPlaces.js](../../mr-mantle/service/mantle/other/MapPlaces.js) | A colleague sees a person's work address only; an organization's home address is left out | Right for home addresses of people outside the household. The household's own address is kept as `PostalPrimary`, never `PostalHome`, or no member would see it on a map |
| [SupportCases.js](../../mr-mantle/service/mantle/request/SupportCases.js), `Knowledge.js`, `Sla.js`, `CaseFeedback.js` | Staff of the desk | Not used; household requests do not exist |
| [PartyReach.js](../../mr-mantle/service/mantle/party/PartyReach.js) | Colleagues are findable to each other | Right within a household. In business mode a household relation counts as an employer that is never reached. It is not left out: a person with no employer is reached by everybody, so a child would be found by the whole business |
| `party/Identity.js`, `Invitations.js`, `Lifecycle.js`, `SharedDevices.js` | The person is staff of the organization | Account protection keeps counting the household; HOME uses its own services for everything else |
| `ledger/AccountingPolicy.js`, `Currencies.js`, `ProductionCostClose.js`, `account/PaymentTerms.js` | List every `OrgInternal` party themselves, past the filters | They leave households out from the first slice, or a business with one set of books loses its default once a household exists; the rest is Money's (`HF-06`) |
| `humanres/*`, `work/TimesheetServices.xml`, `ProjectPeople.js`, `MaintenanceDispatch.js` | Leave, time, dispatch, line reports | Not reached by HOME's screens. Projects' file decides who may be assigned |
| BOSS [ShareGroups.js](../../mr-boss/service/ironstone/commons/ShareGroups.js) | A group may be shared with when all its members work for the sharer's organizations | Accepts the household's audience group, as wanted |

A guest has no `PrtMember` row and is reached by none of these.

### 3.8 The server's administrator

HOME says plainly who can see household data beside its members, on Household › Settings under "Who runs this server":

- In HOME, a member of `ADMIN` has only what their own membership gives (§3.2).
- **Closed by HC-ADMINVIEW**, for each kind of record before HOME first stores one (slice 1: people and their relations,
  tasks, events, contact books, tags; each later app its own): BOSS's views of every organization, which `ADMIN` and a
  holder of a BOSS app's administration group have while no organization is active, and `ADMIN`'s Mantle REST API. The
  rows go in `MANTLE_PRIVATE_CONTACT`, which nearly all of those grants have already; ordinary business grants have it
  too, so the row for parties admits one's own. They leave out rows whose organization is a household, for every entity
  a HOME app stores household rows in, and the services that read a null `scope(area).ids` as every organization add the
  same condition. Rows with no organization stay, so the condition is "not a household", never a list of the businesses.
  There are two exceptions, which name no organization. A learning task is left out by its purpose
  ([School's plan](impl-school.md#2-phases), SP2). A person's own project or task that was made in HOME is left out by a
  mark ([Projects' plan](impl-projects.md#whose-a-project-is), PP1), but for its own people.
  Mantle's `MANTLE_NO_PAYROLL` is such a set.
- **Not closed**, since it is what running a server means: `ADMIN` reads household rows in the framework's System and
  Tools apps, in the database and its backups, and by signing in as a person (`ADMIN_LOGIN_AS`).
- The card names the accounts that hold these rights and says that a vault's contents are the exception, since the
  server holds them only sealed.
- A household that also runs the server is advised, in setup, to use a separate administrator account for server work.

## 4. Household

The Household app is for organizers most of the time, and for everyone when they want to know who sees what. Root
`mr-home/screen/Household.xml`, icon `sym_o_groups`.

### 4.1 Situations it must handle

| Situation | How |
| --- | --- |
| One adult | They are the organizer and the money manager. No step ever needs a second person |
| Several adults | Any number of organizers with equal rights. No owner above them |
| A person with no account: a baby, a grandparent who does not use a computer | A person and a member row without an account. They can be named on chores, meals, school and events; someone else marks these done for them |
| A child without an email address | An account with a username; the child chooses the password; the household keeps their sign-in help (§4.4) |
| Shared custody, or an adult child between two homes | One person, one account, a member row in each household. Private things are the person's and follow them; each household's records stay in it |
| A relative or friend | A guest of the things they were invited to, or a full member if that is what is meant |
| Someone who also uses BOSS | The same account gets a member row; their business access is untouched |
| A child becoming an ordinary member | A new kind from a date, never a new account (§4.5) |
| Leaving | Access ends, history stays (§4.6) |

### 4.2 People (`Household/People`) and MemberDetail

- **Layout:** cards on a phone, a dense list on a wide screen: photo, name, "Organizer", "Child" or "Guest", and "No
  sign-in" where there is none. Guests are in their own group with who invited them, and to what when that is the
  household's. For something of a member's own it says only "something of Dan's", so no private project shows here.
- **MemberDetail** has three boxes: **About** (name, birthday if shared, contact details they share), **Apps**, and
  **What they can do**. For a child whose sign-in this household keeps there is also **Sign-in help**. A person sees
  their own page in the same form, with "What others can see of me", "If you forget your password" (the email address of their account)
  and **Leave this household**.
- Of a guest it has **What they reach**: rooms, drives, folders, files, calendars, contact books, events and tasks, by the rows as they are and not by
  the invitation. An organizer is told what is the household's, and anybody what they gave or what is theirs, and each ends one thing at a time
  (Mantle's `HouseholdGuests.js`). Whoever may invite a guest gives them a last day here, changes it and takes it away. The guest is told, and more
  time than they had asks for a recent sign-in.
- What others can see holds in every service: in a household's request Mantle's contact services answer the others no more of a person
  than that (`party/PersonPrivacy.js`).
- An organizer does **not** see: last sign-in, devices, messages, notes, files, reading, locations, or a list of what
  the person made private. The page says that such things exist only in general words, never a count.

| Form | Kind | Purpose | Highlighted fields | Services |
| --- | --- | --- | --- | --- |
| `PeopleList` | list | Who is here | name, kind, organizer | `HouseholdServices.find#Members` |
| `MemberApps` | list, switches | Turn an app on or off | app, on, "from the Child bundle" | `ironstone.home.AccessServices.store#MemberApp` |
| `MemberCapabilities` | list, switches | Adjust one capability | what it lets them do, on, bundle or changed | `ironstone.home.AccessServices.store#MemberCapability` |
| `ChangeKind` | dialog | Child to member, member to organizer | new kind, from, what changes in a sentence | `HouseholdServices.change#MemberKind` |
| `GuestThings` | list | What a guest reaches | what, kind, where, may change it | `HouseholdOutsideServices.find#GuestThings`, `end#GuestThing` |
| `LastDay` | dialog | The last day of a guest | the day, empty for none | `HouseholdOutsideServices.store#GuestLastDay` |

- **Photos** come with Account (slice 3), where a person sets theirs; until then the cards have the name alone.
- An organizer keeps the Household app while they organize: without it nobody could turn it on again.
- **States:** one member shows "It is just you so far" with Add a person.
- **Devices:** phone and wide; switches are 48 px on a phone.
- **Needs:** HC-MEMBER, HC-BUNDLE, HC-SCOPE.

### 4.3 AddPerson and JoinHousehold

**AddPerson** asks who the person is, what they will be (member, child, guest), of a guest what they are invited to and until when,
and how they will sign in, then shows one summary: "Adds a child, Sam (example), to Jones Household with Today, Commons, Comms, Media, Maps, Projects, Chores,
Kitchen, Money, Home Lab and Household. Sam chooses the password." Step two depends on the kind:

| How | For | What happens |
| --- | --- | --- |
| No sign-in for now | Any member or child | A person and a member row. "Give them a sign-in" is on their page later |
| By email | Adults and guests | The mail has the link |
| By a link or code you hand over | Anyone, also with no email | The link and its QR code are shown to who invites. They work once and end in 7 days, 1 day for a child. A new one ends the one before |
| Someone who already has an account here | Anyone | The same link; they sign in and accept. The organizer is never told whether an email address has an account |

**What a guest is invited to** is a choice among what the inviter owns or manages: chat rooms they moderate that only people of the household
are in, drives they manage with the folders and files in them, calendars they manage, events they may change, the household's open
tasks, and chores that they may change, for who does chores ([Home & Auto §1.1](design-home-auto.md#11-roots-groups-and-capabilities)). The household's own drive is never given as a whole, and a private task not at all. "Invite somebody from outside" beside the
people of an event, and in the sharing of a file or folder, comes here with it chosen. As the guest is in, each thing is given by its own service as
the inviter, whose right to it is asked again. One that fails keeps neither the others nor the guest out; both of them are shown it. An organizer who
shows or sends the link again invites from then on: what they may not give is marked as not given, in the list and beside the link. A
guest's last day is optional.

Existing invitations cannot serve this: `invite#User` in
[IdentityServices.xml](../../mr-mantle/service/mantle/party/IdentityServices.xml) requires an email address, at least
one group bundle and `ADMIN_IDENTITY_MANAGE`, and `reveal#InvitationLink` shows a link only on a server that cannot send
mail. HC-INVITE is a household invitation with its own record and page, using the same single-use token rules.

Inviting, sending again and showing the link each need a recent sign-in, and what is given is asked of who invited again as it is
accepted. Who runs the server invites the first organizer of a household that nobody was in yet. An invitation for somebody who is
there is over when they become another kind of person, start from another bundle, leave, or have an account by other means: they are invited again.

**JoinHousehold** (`/h/<token>`) says who invites, to which household, as what, which apps and rights come with it, and what a guest is invited to and until when,
before anything is accepted. Then: sign in with an existing account, or make one (username, password, and an email
address where the link was not mailed to one; it is optional, with a line for adults on what it is for). The name is the one of the invitation. Both ways are always
there, so the page does not say whether somebody has an account. An existing account keeps its own person and takes the place that was made for
them. A child sees, with "Only you know this password. If you
forget it, an organizer of this household can help you make a new one."

**A child who already has an account in another household.** The child signs in at the link first, since only then does
the server know, and saying it earlier would tell the inviter that an account exists. An organizer of the household that
keeps the child's sign-in then confirms, within seven days; until then the child is not in the second household. It adds a membership and changes nothing in the first household. The second
household's name is shown to the first household's organizers only for that decision; afterwards they see "Also in
another household".

- **Refusals:** an ended, used or unknown token gives one page with one sentence, the same for all.
- **Needs:** HC-INVITE, HC-MEMBER, HC-BUNDLE.

### 4.4 Sign-in help for a child

`org.moqui.impl.UserServices.reset#Password` mails a password to the account's address and does nothing for an account
without one, so a child without email has no way back today.

- The household that made the account keeps the child's sign-in (`HouseholdMember.managesSignIn`), one household at a
  time. It can be handed to another household of the child when both agree, and passes to one when the child leaves the
  household that kept it or is a child there no more. With no other what was allowed to the account goes off (§4.7). The household that has it offers it to the others, the organizers there are told, and one of them agrees within
  seven days (`HouseholdServices.hand#SignInHelp`, `accept#SignInHelp`), each with a recent sign-in.
- It is kept only for an account this household's invitation made, never for an existing one that accepts, and there is
  no code for an account that also has access outside HOME: the code opens the whole account. That is one in a user group
  other than a household's audience group and the groups of `mantle@household-account-groups` (none as Mantle ships; HOME's
  `MoquiConf.xml` names its own), one with access the organizer lacks (`heldBeyond`), one related to or owned by an
  organization that is no household, and one that joined or signed in to a PASS site. Nor is there one for a person who is
  an adult member of another household: the code would open that household too, with what they organize or look after there.
  A child or a guest elsewhere is still helped. The organizer is told only that the household cannot, and that who runs
  the server can help; the server's log has the reason.
- **Help with sign-in** on MemberDetail makes a one-time code for an organizer with a recent sign-in: sixteen digits, shown
  once, good for 15 minutes, one at a time (`HouseholdServices.issue#SignInCode`, `end#SignInCode`; `party/HouseholdSignIn.js`).
  The child enters username and code on Change Password of the sign-in page, the code as the old password, and chooses a new
  one. The organizer never sees or sets a password, and cannot use the code unnoticed: it ends the account's other sessions,
  keys and app passwords, and the child is told by name who made it and when, in the application only. It is a reset
  password that is shown and not mailed, so the password form redeems it, and it does not count against the child's own
  mailed resets. A wrong one counts as a failed sign-in, and a second factor is still asked for.
- A code that is open ends when the child leaves the household that keeps their sign-in, is a child there no more or joins
  another household as a member, and when who made it organizes the household no more or their account is closed.
- The framework makes codes only where `user-facade/password@sign-in-codes` is true, which HOME's `MoquiConf.xml` sets. The
  Change Password form then says where a code goes; on a server without HOME it speaks of a reset password alone.
- With an email address of their own, a child uses the ordinary reset, and the code stays as the second way while they
  are a child.
- An organizer cannot do this for an adult member. An adult uses their email or a recovery code, else the server's
  administrator ([Factor recovery](../../../../../docs/security/Factor-Recovery.md)).
- This is a new way to sign in, so it needs its row in
  [Sign-In-Pathways](../../../../../docs/security/Sign-In-Pathways.md), the same limits on guessing as other codes, and
  the account notice of [Account-Notices](../../../../../docs/security/Account-Notices.md).
- **Needs:** HC-RECOVER.

### 4.5 A child becoming an ordinary member

An organizer changes the kind; no age does it. The new row starts, the child bundle's grants end and the member's begin,
adjustments that went beyond the child bundle are kept, the `HOME_CHILDREN` marker ends if they are a child nowhere
else, and `managesSignIn` ends at once. The person is asked for a recovery email first: the page tells the organizer to ask, and that
only the server's administrator could help later without one. It says whether there is one only where this household keeps the sign-in.
The person gives it on their own page, which says the same to them. Nothing that was private becomes visible to anyone, before or after.

### 4.6 Leaving a household

Self, or ended by an organizer with a reason that the person is shown.

| What | Happens |
| --- | --- |
| Membership, apps, capabilities, audience group, wiki rows | End now, dated, never deleted (a row of the space for pages, which has no dates, is deleted) |
| Root groups | End when no other household of the person has the app on |
| Things they own and shared with the household | The share ends unless they choose to leave a copy: files go to the household drive, a calendar event stays, a recipe or household page is the household's already |
| What people of the household shared with them by name | Ends, but between two who also work for one business here or are in another household together, and but for a drive, a calendar or a contact book that somebody from outside is on too, who never was of the household, and a contact book of a business. A folder or file of the household's own drive ends for everybody. What they shared with one person stays, and is theirs to end |
| A live location that its people share with them by name | Ends, with the same exception; of a guest, theirs to its people too |
| A guest's rooms and events | The rooms that the household's people took them into, and their part in its events and its people's, end, with the same exceptions; its own events end for everybody. A room they made and a conversation of two stay |
| Open tasks and chores of the household | Unassigned, and listed for the organizers as "Needs someone". A chore that people take in turns goes on with the next of them |
| Their private records that belong to the household's books or plans (a private account, a private goal) | Each app answers what it has through one hook and what the choices are; Money's file decides for accounts. Leaving waits until each is answered, or an organizer ends the membership with the default each app names. The organizer is not told whether there were any |
| Their account, private notes, files, mail, chats | Stay theirs. With no household left they keep Today, their settings and an export |
| What they did | Stays in the history with their name |

The hook is in the row of an app in `Apps.js` (`leaving`): one service answers what the person has (`define#LeavingItems`) and one
settles it with the answers. When an organizer ends the place, the default of each app is applied once the end is committed, so an app that
fails does not keep somebody in. Files to the household drive come with Commons Files, as the first such answer.

Who leaves their only household comes to the list of apps, since the Household app does not open for them any more.
A person who leaves by themself is told nothing afterwards, since they did it; one whose place was ended reads the reason in the notice.

Mantle's own hook for this, `define#LeaverResources` with the setting `mantle@leaver-resources-service`, takes one
service for the whole installation and BOSS sets it, so HOME asks its own apps directly.

### 4.7 Access, SharedOutside, HouseholdSettings, SetUp

- **Access** (`Household/Access`): a grid of people by app on a wide screen, one app at a time on a phone. Turning an
  app off keeps its records. The header explains in one line that private things stay private whatever is switched here.
- **SharedOutside** (`Household/SharedOutside`): one list of what reaches people who have no place there, then the guests and what each reaches. The
  list has the links to files, calendars, calls, chat rooms and live locations, and the files and calendars shared by name with somebody from outside; a
  link that ran out is not in it. Everyone sees and ends their own. An organizer sees also those of the household's own drive, calendars and chat
  room, and ends them, but for a link into a call, which its maker ends. That a member shares something private is not told: the page says so in
  general words. Each is read and ended by the service that owns it (Mantle's `HouseholdOutside.js`); a kind that cannot be read is named, and the
  others are there. What is known to be of somebody's work, or of another household, is not listed, nor is a room of either on a guest's page; a link into a call with no room, or to a live location, does not say where it was made and is. A calendar somebody subscribes to reaches nobody outside and is not here.
- **MemberDetail** of a child has the switches of the guarded account (§11.2): links without an account, outside sites,
  outside mail, outside calls, and agents and captions around the child (`ChildAccount.js`). An organizer of the household that keeps the
  child's sign-in sets them, for every household the child is in; the other households' organizers and the child read them. Turning one on asks
  for a recent sign-in, turning one off does not.
- **While no household keeps the sign-in** an organizer of any household the child is in may turn a switch off, and nobody turns one on. As the last
  household that kept it goes, what is on beyond the start goes off, and the child is told: who agreed to it looks after the child no more. Nothing goes
  on by that: links to other sites that were off stay off.
- Links a child has made stay when the switch goes off. The child ends them in SharedOutside; the organizer's page says that and no more.
- **Links of a child** are one switch: it sets the policy's `allowLinks` and `HOUSEHOLD_LINK_SHARE` in the household together, and stands in
  the place of that capability on the page. What counts is the policy, in each household the child is in, so it holds as the sign-in passes on.
- **Who gives out a link** is asked the same for a file, a calendar, a call, a chat room and a live location (Mantle's `HouseholdShares.js`,
  `LinkHousehold.secas.xml`): in a household's request, and of a household's room, record's room or board in any request. A guest gives out none.
  A later end of a live location's link is asked as a new one is. Who may give out none is shown the address of none in the household's room, and who may
  says first who they are.
- **What stays** as a switch goes off: links until they end, and mail accounts of other servers. The page says so, and that the child ends them.
- **HouseholdSettings:** name, picture, address and its map location, language, time zone, units; "Who runs this server"
  (§3.8); the household's export (§15). Currency is Money's to set once books exist. Organizers also choose the **trusted households** there: a
  `PartyRelationship` `PrtTrustedHousehold` to another household ([design-media §8](design-media.md#8-privacy-and-access)), which Media asks for first.
- **SetUp** has two parts at one address. The server's administrator: 1 name the household, 2 the first organizer (yourself or someone
  else, by an invitation), 3 address, zone, units. The first organizer, once in: what the household shares, the address, the people and their
  apps, and who looks after the money, since the administrator has no say in a household that somebody is in. `ADMIN` has a grant for
  this page alone, and nobody else opens it without a household. The first part makes the
  organization with the roles `OrgInternal` and `OrgHousehold`, its profile and audience group. The household drive,
  calendar, contact book, a room called Household and a space for household pages are made as the **first organizer**
  comes in, at once when that is the administrator: whoever makes them owns them or is in them. A drive, calendar and pages are everybody's to change, the contacts are
  read by all and changed with `HOUSEHOLD_CONTACTS_EDIT`; a guest has none of them. The address is kept as
  `PostalPrimary`. A step that fails is named and can be run again; the rest stays. The time zone is written to Mantle's
  organization setting `OrganizationTimeZone` as well, which its services and Money's book day read. It never makes a
  `PrtOrgRollup` between a household and a business.
- **Needs:** HC-MEMBER, HC-AUDIENCE, HC-BUNDLE.

### 4.8 Trusted households, and where they could count

A household names those it trusts in its settings (§4.7). The relationship gives nothing by itself; each rule that asks for it says what it
opens. Media asks for it for what is shared with a child without Media ([design-media §8](design-media.md#8-privacy-and-access)). The others are
from a look through the rules between households, decided by the user on December 29, 2026.

| | Rule before | With a trusted household | Decided |
| --- | --- | --- | --- |
| **Closed today, could open** | | | |
| T1 | A child's photos in somebody else's album, and anything a child shares, stay hidden from guests without `MEDIA_SHARE_OUTSIDE` | Guests who live in a trusted household see them, and a child may share with them | yes |
| T2 | A child invites no guest (`HOUSEHOLD_GUEST_INVITE` is `add`) | A child may let somebody of a trusted household into something of the child's own: a file, an album, an event | yes |
| T3 | Two people of two households find each other only when one is the other's guest, by a room, or by an adult's contacts | Where both households trust each other, their people find and message each other, children too | yes, both ways only |
| T4 | A guest sees nobody's presence and nobody sees theirs | People of a trusted household do, where the person shows it | later |
| T5 | Sharing takes one person at a time, who is a guest first | "Everyone in Gran's household" as somebody to share with | later: it tells who lives there |
| **Open today, could need trust** | | | |
| T6 | A child who is a guest elsewhere can be written to and called first by everybody of that household | Only in the rooms they are in there, unless their own household trusts that one | yes |
| T7 | In that household its people share files, calendars and live locations with such a child by name | Only from a trusted household, as with Media | yes |
| T8 | An organizer agrees when another household invites their child, and is not asked again about what the child is given later | The page says whether that household is trusted, and offers to trust it then | yes |
| T9 | A child may write first to any guest of their own household, a tutor or a tradesman too | Only to guests of trusted households; to others in their rooms | a setting of the household, off at first |
| T10 | A child shares their own files, events, calendars and place by name with any guest of the household | Only with a guest who lives in a trusted household, as with photos; a child who holds `HOUSEHOLD_GUEST_INVITE` with any | yes |

How they are built (P28): in T2 the person has an account and lives in a trusted household, is one whom the child may find (T3), accepts an
invitation for that thing alone, and the organizers are told. In T6 a room with others in it counts for that room alone, and a conversation of
two rests while the two are apart. T7 holds for whatever carries somebody's words or a name they chose to the child, so events and notices too;
who shares is not told. All of it is asked as it is read, so a trust that ends, a move and a household that closes count at once.

Trust changes none of these: what a guest reaches of the household's own things, Money, Kitchen, vaults, Home Lab, links without an
account, a child's outside mail, sites and phone numbers, agents and captions around a child, and help with a child's sign-in.

## 5. Today

### 5.1 How BOSS does it, and what HOME needs

`mantle.work.WorkEffortServices.get#UserTodayItems` finds the person's open tasks and events, leaves out managed
maintenance work, then calls each `today-source` service of the app roots the person may open, each in its own
transaction. BOSS's `ironstone.commons.CommonsServices.get#TodayView` adds links and actions from fixed BOSS paths.
What did not fit HOME was that it mixed consulting work into the household's day, that the links lead into BOSS, that a
source could not bring its own actions, and that every task with a past start or due date is overdue.

In a household's request, and in HOME with none, the same service gives a home's day (HC-TODAY, built in P17; Mantle's
`work/HouseholdToday.js`): work of the household, and the person's own work that belongs to no organization, a private
task with nobody on it too, as its owner has it to do. A task of no organization that somebody gave them is there when that
person lives in the household in use. One that a colleague made at work is not, though it names no organization either: its owner is the
colleague (`onToday` of `work/WorkScope.js`). An event that a friend invites them to stays. In BOSS the
same person sees the business's work and, again, their own. Personal tasks show in both, as they are the person's. For an
event the calendar decides, since most events carry no organization: one in a household calendar is the household's. Today
shows it, from `get#FullCalendarData`, which expands recurring ones, to every member who has that calendar on, whether or
not they are on it, and once to who is. BOSS's Today and its badge leave it out, unless it is also in a calendar of the business
or of the person's own. A private event of another member is Busy, with nothing to open, to who may only read the
calendar. The badge counts with authorization off, so the scope is a condition of the service itself and
not only of the filters (`onToday` and `eventsElsewhere` of `work/WorkScope.js`), and it counts what the page lists as from earlier
and today; what anyone can do is nobody's count. In HOME an app can name a count of its own in `Apps.js`; Chores does, so chores that are
due count (the user's, December 31, 2026). Home & Auto does for the repairs and the care that the person has: those planned for today or
before, those that are due, and those marked Now, also with no day, but none that waits for something.

`ironstone.home.TodayServices.get#TodayView` (proposed) calls that service with the sources of HOME's roots.

### 5.2 The item

An item has the fields that service returns in BOSS, and these:

| Field | Meaning |
| --- | --- |
| `itemKey` | `<entity>:<id>`, the one identity of the thing. Two sources that name one thing give one line; the owning app's version wins over Mantle's built-in one. The occurrences of an event share it and differ in `instanceStart`, and all those of the version that wins are there |
| `appKey` | The owning app. Its service is the only one that completes the item |
| `state`, `stateText` | A key (`toDo`, `working`, `waiting`, `done`, `skipped`) and its word: To do, Working on it, Waiting, Done, Skipped. The owner maps its own statuses, and Needs help is a key of the app that has it. An event has none |
| `group` | `earlier`, `today`, `later`, `open`, `anyone`: From earlier, Today, Later today, Also yours, Anyone can do these. `open` is for what an app gives of the person's own that is for no day or waits for something. `groupList` has the items by it, and in each what has `isNow`, since it cannot wait, comes first |
| `isLate` | Whether its due date has passed |
| `forPartyIds` | Whose it is. Empty is anyone's |
| `actions` | Up to three that the viewer may do now: `key` and `label`, and what it asks for or how it is shown, `needsText`, `textLabel`, `isTextOptional`, `needsPerson` with `personList` and `anyoneText`, `isButton`, `mayWait`. With a `revision` the press sends it back as `expectedRevision`, and one that comes second is refused in words; with a `url` the button opens that page in place of a press. Whom one may choose is said by the source alone, and the service refuses anybody else |
| `whenText`, `detailList` | When it is due in the app's own words, and lines that are read before one does it, such as why somebody looks at the work |
| `note` | One short caption, such as "in Garden shed" or "for dinner" |
| `othersSee` | Whether anybody else sees it: the mark of §5.4 |
| `record` | As in BOSS, but only a record that the person sees in this request, and by its name alone. A business's order that their own task is linked to is not named |

**What the built-in part leaves out.** Tasks of the purposes `WepChore` and `WepLearning` (both proposed) belong to an
app that has a source, so Mantle's part leaves them out in both suites, as it does managed maintenance work. Mantle names
neither: the app that brings such a purpose adds it to the enumeration group `EngTaskOwnService`. Only a
passed due date is late. A passed planned day puts an item in "From earlier" and nothing more; one that is due today is
today's, whenever it was planned for. A household's task is on the day of who it is given to, not of who follows it, and one
of a project that nobody has is for the source of Projects.

**The actions of Mantle's part** are Done and Working on it (`set#TaskStatus`), and "I'll do it" for a task that nobody has
(`add#WorkEffortParty` of oneself), each only while its service would do it: a task held by an open one under it has no Done.

`ironstone.home.TodayServices.act#TodayItem` (`itemKey`, `appKey`, `actionKey`, `text`, `personPartyId`, a key of the press and when it was)
finds the owner's registered service and calls it. It holds no rule of its own. What an app brings is described once, by `define#TodayItems`,
`define#TodayAct` and `define#TodayCount` of `TodayServices.xml`, for the page, the terminal and Assist. Work whose owner requires evidence or a
look by someone else has no Done in `actions`, so Today cannot go around it; Mantle refuses the generic completion of
managed work already. An answer to a thing with a revision has it (`revision`), and the Undo sends it back
(`expectedRevision`): what somebody else did with the thing since stays then, and the person is told.

### 5.3 Sources

All are proposed, in the package `ironstone.home`. A source gets `userId`, `partyId`, `fromDate`, `thruDate` and
`householdPartyId`, and answers `items` with the fields of §5.2; those it leaves out are filled in. `get#TodayView` gives with each
source the `appKey` of the app whose root declares it, which the shell data has on the app and not on the source.

| App | Gives | Service |
| --- | --- | --- |
| Commons | Tasks and events | built in |
| Chores | The person's chores and chores for anyone that are due, questions waiting for their answer | `ChoreTodayServices.get#TodayItems` |
| Home & Auto | Repairs and care given to the person; what nobody has that is Now or that a care plan made due. To come: papers about to run out, things to return | `RepairTodayServices.get#TodayItems` |
| School | A learner's own work from all their households; requests to a helper | `SchoolServices.get#TodayItems` |
| Kitchen | Dinner, who cooks, use first | `KitchenServices.get#TodayItems` |
| Money | Planned money due, entries to sort, statements to check | `MoneyServices.get#TodayItems` |
| Projects | Items given to the person are built in, with the project's name; the source adds items for anyone that are due | `ProjectServices.get#ProjectTodayItems` |
| Household | Invitations and requests waiting for the person | `HouseholdTodayServices.get#TodayItems` |
| Home Lab | Operators only: a problem that needs a person | `HomeLabServices.get#TodayItems` |

Media gives nothing by default; a person can pin "Keep going". A source that fails is named in one line and the rest
shows.

A source is asked when its app is on in the household in use. School's is asked in each household where the person is a
learner, since a learner sees their own work of all of them (proposed, with School).

### 5.4 Screens

**Today** (`Today/Home`), landing. On a phone one column: the date with the household's name, what waits for an answer, the person's items by group,
"Anyone can do these", the next events. Dinner and pinned things come with their sources, and no place is kept for them.
On a wide screen the events are beside the list. Above everything is a one-line add box: a title and Enter makes a task
planned for today, with no due date, so it is never late. The page, the tray's tab and the terminal's twin read the same view.

- **A child's Today is the same screen**, with larger rows and their own plans first. It shows no score, streak or
  comparison with anyone, and an item from earlier is plain, not red.
- **Whose day:** the person's own. A member may look at "Household", which has shared items only. There is no view of
  another person's day, for organizers either.
- **Finishing** shows Undo for ten seconds and moves focus to the next item. An Undo that is pressed while another item is on its way waits for it. Undo is the owning app's service; for tasks
  and project items it is Mantle's `undo#TaskStatus` (`HP-UNDO`, within ten minutes), because the usual status flow leads from
  Done back only to Working on it. "Needs help", with the first app that builds `HS-HELP`, asks for a sentence and whom
  to ask, one person or anyone (`HS-HELP`).
- **Privacy in the page:** an item that others see too has a small household mark; no mark means only the viewer sees
  it.
- **States:** "Nothing planned for today" with the add box. Offline: the clients keep chat and mail today and no other
  screen, so Today says it needs the server until HC-OFFLINE keeps its last answer.

**TodayPanel**, **NotificationsPanel**, **Notifications:** as BOSS's, over the same services. Approvals become "Waiting
for you", which holds only invitations, access requests and an app's request for a look.

**QuickCreate** (`Today/QuickCreate?kind=...`): HOME's kinds, each at most six fields. Who sees it is a choice of sentences
in the form, "Everyone in Jones Household sees it" or "Only you see it", for an event with its calendar and for a file with
its place, where one's own that is shared or has a link says that others see it too, so changing it keeps what is typed. A new task, event or file starts with the household; a note, a contact
and a line typed in Today's add box start private. The kinds of other apps open their own dialogs.

**Settings** (`Today/Settings`): About you (photo, name, birthday, contact email and phone, each with who sees it, time
zone, and the address for a forgotten password), Sign-in and devices, Preferences, Notifications and Your households, where
one leaves a household, a guest too. They are a person's own in whichever household the page is.

**With no household:** one's own things, and the word to open the link of an invitation. Who runs the server has Set up a
household. An invitation is not looked up by an address, as an address of an account proves nothing.

**Forms**

| Form | Kind | Purpose | Highlighted fields | Services |
| --- | --- | --- | --- | --- |
| `TodayItems` | list | The day | title, state, time, note | `get#TodayView`, `act#TodayItem` |
| `AddToday` | single | One line for today | title | `add#TodayTask` over `mantle.work.TaskServices.create#SimpleTask` |
| `HomeTask` | dialog | A task | title, by when, notes, who sees it, for whom | `create#HomeTask` over the same |
| `HomeEvent` | dialog | An event | title, when, calendar, who comes | `create#HomeEvent` over the service of BOSS's QuickCreate |
| `HomeNote`, `HomeContact`, `HomeFile` | dialog | A private note, a contact, an upload | text; name and phone; file and folder | the services BOSS's QuickCreate uses |

- **Notifications:** each app's topics, off or in-app by default except mentions, invitations, event reminders and
  "Needs help" sent to a person. **No one is notified that a child did, skipped or missed something.** Only an act the
  child addresses to someone is told. The existing topic `WorkItemChanged` tells a task's owner, reporter, assignees and
  followers of each change of status in a business. Of a household's work it tells nobody of a status (`HP-NOTICE`).
  The feed of all changes (topic `MantleTask`) tells nobody of a household's task at all.
- **Devices:** phone first; tray panel on wide screens; terminal through the list forms.
- **Needs:** HC-TODAY, HC-TASK, HC-SUITE, HC-PROVIDER, HC-CONTEXT; `HP-FIND`, `HP-UNDO`, `HP-NOTICE`.

## 6. Commons

Everything here is BOSS's Commons under HOME's root, with BOSS's screens, forms and services. This section says only
what differs. Screens with the words and parts of §1.6 hidden need HC-MOUNT; links need HC-CONTEXT.

### 6.1 Links never lead into BOSS (HC-CONTEXT)

BOSS resolves a record's link in `ironstone.commons.PaletteServices.get#RecordLink`, which has BOSS's paths written in,
and `/qapps/Commons` or `/qapps/Comms` is written in some forty files of its services and screens. `AppAccess.js` knows
only `component://mr-boss/screen/` roots. A HOME user following such a link would get a refusal at best.

The framework's `moqui.maps.MapRoute` is the registry to build on: a route key, an app and a URL template, where another
app's rows are never used and the person's own grants are asked. `mantle.record.RecordLinkScreen` is not: it decides who
is **told** of a record's changes, and has one row for a record type and app, though a task, an event and a project are
one type. HC-CONTEXT:

- HOME seeds `MapRoute` rows with `routeApp` `home` and keys of their own, apart from those of the maps, with
  `{householdPartyId}` in the template.
- `mantle.record.RecordRouteServices.get#RecordRoute` (entity, id, optional `routeApp`) answers the URL, icon
  and title of the first screen of that app the person may open. In household mode the app is `home`. A record with no
  HOME screen has **no link**: its title is plain text. The title is the page's name, never the record's, and a record
  the person may not see has the same answer as none.
- A row is a link only once its screen is there, the person's own grant opens the root, and the app is on for them in
  the household. So all rows are seeded at once.
- `get#RecordLink` asks it first in household mode and keeps its own code otherwise, so BOSS is unchanged. The services
  HOME mounts take their paths from one BOSS script (`shared/AppPaths.js`) that answers today's path for a business and HOME's
  route in household mode: Drive, Knowledge, Calendar, Event, Schedule, Chatter, RecordFiles, Contact, Task,
  QuickCreate, Commons, Inbox, Compose, Chat and Comms home. A service does not see the page's `appRoot`, so the mode
  decides.
- Chatter and RecordFiles ask no app root who may see a record. They ask the visibility service that the record's type
  names in `mantle.record.RecordLinkType`, so each app's file registers one for its own types.
- A link in a mail, a push or a notice of a household's record stores the record, not a finished URL, and is resolved when opened by `openRecord`
  (`screen/Shared/OpenRecord.xml`; on the Household root until Today has its own; BOSS Commons has the same transition). The
  household of the record is entered first, so an old message from another household opens rightly. A record of no household, such as a file shared out of
  somebody's own drive, opens in the household in use, else in the first of the person's where they see it. A business's record opens
  in BOSS from HOME and a household's in HOME from BOSS, for a person of both. Without a right to it, as for a record that
  is not there, the person reads one line. Which app's link a person gets is by what they may open and never by the suite of
  the sender: a notice has the business's link and HOME's, and each recipient the first they may open.

### 6.2 Calendar and EventDetail

**Context passed:** `appRoot` `HomeCommons`, `householdPartyId`, `mountPolicy` without rooms and equipment.

- Calendars on the left are Mine, Household, Shared with me and Subscribed. The household calendar has kind
  `CalkShared`, the household as its owner and a `CalendarShare` to the audience group with edit permission.
- Layers from other apps (birthdays, meals, chores, school plans, bills) are switches, read-only here, each opening its
  own app. A layer shows only what its app would show the viewer. Birthdays come from contacts who have one. Each app
  adds its layer as a row of Mantle's `CalendarProjection` with an owner service. Which layers show at first is a fixed
  list in BOSS's `get#CalendarSetup` today and becomes a field of that row (`HK-CALENDAR`),
  with the app a layer belongs to, so HOME's calendar lists HOME's layers for the household in use.
- An event is in one calendar. "Who sees it" follows the calendar: moving an event from Mine to Household says so before
  saving. An event made in the household calendar is owned by the household; one moved there keeps its organizer, and is
  the household's by its calendar (§5.1).
- A published link (`/cal/<token>`) needs `HOUSEHOLD_LINK_SHARE`. A child's own calendar can be shared with members
  without it.
- **Added:** nothing. **Not here:** meeting rooms, business hours, holidays of an employer.

### 6.3 Contacts

**Context passed:** as above, with roles, pipeline, 360 links and HR parts hidden.

- Three lists: **Household** (members, from `HouseholdMember`, not a contact book), **Household contacts** (one shared
  `ContactBook`: doctor, plumber, school, neighbors) and **My contacts** (personal books).
- A new contact goes to My contacts, with "Also for the household" beside Save: one contact of the household's then, in both books. One that is there already is shared by a copy, so what its
  owner wrote about it stays theirs, and the list marks each with who sees it.
- How people are related is a label on a contact and grants nothing. It uses the existing `PrtSpouse`, `PrtChild`,
  `PrtFriend` and `PrtContact`, and free words for the rest; in a household's request no other kind is given or shown. Birthdays and important dates are fields; reminders for them are events in
  the person's own calendar.
- A member's own details are what that person shares with the household. A home address of another person is read by
  Mantle's rule. Their page has no notes, messages, history or files, one's own page neither: they may be from where the person works. Its calendar has the events that the reader may open, and says nothing of others.
- A shared contact is every party that the household owns but its people, a contact's company too. It stays in the shared book until it is deleted. Its page has the household's notes and files, and of messages each reader their own.
- One's own contact is shared by a copy and never merged into a shared one, so its notes stay its owner's. Sharing it again leads to the one that is there. An import into a book matches the contacts of that book's kind alone.
- **Needs:** HC-CONTEXT, HC-MOUNT, HC-MEMBER.

### 6.4 Files, Shares and RecordFiles

**Context passed:** as above, without the records drive, mirrors, drives kept in git and the choice of a storage.

- **My files** is the person's own drive. **Household files** is one shared drive owned by the first organizer, with the
  audience group as a member that may edit. Its owner can change (`transfer#DriveOwner` exists), so a leaving organizer
  hands it over. More shared drives are possible; one is enough to start. The drive of one's own stays there when somebody on
  it leaves the household, for its owner to take them off.
- Sharing takes a member, the household, or a guest by name. A link needs `HOUSEHOLD_LINK_SHARE` and a recent sign-in, and says "Anyone who
  has this link". Of the household's files an organizer gives one.
- Who leaves is asked which of the files they share with everyone stay as a copy in the household's drive.
- Office documents are kept, versioned and shared, and open in the device's own program. Editing them in the browser is
  `later` (H5): BOSS plans an outside editor over WOPI, and none of it is built.
- `/s/<token>` shows BOSS's `PublicShare` page, which names no product (HC-PAGES keeps it so).
- **RecordFiles** and **Chatter** are the hidden mounts of every HOME root. The host record's service decides who reads
  and who adds. An attached file is read by its record: a picture and a PDF open in the page. It has no versions there, as those are read from the
  records drive. In HOME, Chatter has no outside mail from a record, no Internal and External switch, and followers are
  household members.
- **Needs:** HC-CONTEXT, HC-PAGES, HC-MOUNT.

### 6.5 Notes, Pages, Tasks, Vault

- **Notes** are the person's own space, private, a child's included, also from an organizer. Sharing a note copies it to a household page or
  sends it in chat.
- **Pages** is Knowledge with one space, Household, and no review or publishing. Every member edits. More spaces come
  under More options.
- **Tasks** shows tasks of no project and no other app's: mine, the household's, done. A task says who sees it. Chores
  and school items are not here (§5.2); a project task is only a link to its own app. BOSS's assignee picker becomes the
  household's members, with or without sign-in. The phone's task list keeps working through CalDAV, which holds the
  person's assigned tasks.
- **A household task (HC-TASK).** A task has two audiences: Private, with the person as its owner, or Household, with
  the household as its owner, which gives it the household's organization. Any member may make one, for themselves,
  someone else or nobody, and take, change and finish it. The audience is chosen as the task is made and does not change
  afterwards: a task's organization is fixed then, so a household task given to one person would read Private while
  everyone still saw it. Whoever made it, or an organizer, may delete it; the next one of a repeating task has the maker of the first. It is given
  only to somebody who is in the household now, by party, with an account or without, and a private task to nobody else.
  A guest makes no household task but one for themself under a task that names them, and nobody has any of this outside a
  request of the household, an administrator neither. Mantle holds every way to a task to this rule
  ([HouseholdTasks.js](../../mr-mantle/service/mantle/work/HouseholdTasks.js), `get#TaskAccess` with `canDelete` and
  `householdPartyId`). Naming a person on it sends them no notice; it is in their Today. `WorkItemAssigned` is for the items of a project.
- **Vault** is BOSS's vault as it is: private vaults and shared ones by name, encrypted for their members in the
  browser. A child gets it when an organizer turns it on (`HOUSEHOLD_VAULT_USE`, which a member has from the start and a
  guest never). The organizer cannot open a child's vault, and the page and the person's page in People say so to both.
  A vault is the person's and not the household's: who is in BOSS too has the same vaults in both. It is shared from
  HOME with the household's members and children, not its guests, and Contacts of HOME has the private contacts of an open vault. Recovery by an
  organization's key is not offered: a household has none. In a household from before, an organizer turns the vault on
  for themself and for the others, and can invite as ever (§3.5).
- **Needs:** HC-MOUNT, HC-TASK, `HP-FIND`.

## 7. Comms

HOME mounts the framework's `component://basic-comms/screen/BasicComms/` screens as BOSS does
([For app authors](../../../../../docs/tools/Comms.md#for-app-authors)), with HOME's own hook providers. BOSS's
extensions of these screens apply under every mount, so each part they add that belongs to BOSS must be hidden by
`mountPolicy`.

**Context passed:** `appRoot` `HomeComms`, `householdPartyId`, `mountPolicy`; default screen Chat, since a household
writes messages before mail.

- **Chat:** a room named Household for every member, made at setup and kept in step with membership. Direct messages and
  small groups are made by anyone. Guests are in the rooms they were invited to and see only those people. A project,
  event or trip can have a room.
- **Who may find and message whom** (`chat-target`, `call-target`: `ironstone.home.CommsServices.check#Targets`): people of
  the caller's households, guests of them too, people they already share a room with, and for an adult the people in their
  contacts who have an account here, by the contact's email address. A public room and a room of a business's record make no
  acquaintance. A guest reaches those of their rooms. Today declares it, not Comms, so it holds for the map of who has no
  Comms. BOSS answers by business organization; a person who uses both suites is findable in each by its own
  rule, never through the other. On a page of BOSS for who has none of its apps that says whom they reach, HOME refuses nobody.
  Reach, like rooms, is of the person and not of the household in use: who shares a private room or a direct message is found in
  every page, a colleague at home too; who left a household is still reached by the direct messages they had, though its
  room is closed to them; and with no household chosen the people of all of one's households are reached, and no contacts offered.
- **For a child** the same rule without the last part, and nobody outside a shared household or room can start a
  conversation with them. "Ask for someone to talk with" is an ordinary message, written for the child to send to an
  organizer they pick; the organizer allows a friend by adding them as a guest, which the child sees.
- **What a mounted page hides, its service refuses**: `mountPolicy` decides nothing, so Mantle has the rule
  (`HouseholdComms.js`, `CommsHousehold.secas.xml`), in a household's request and in any of who is here only at home. **No public
  room**, and none listed for everybody to ask into (`ChatServices.check#PublicRooms`); a household's room is never one. No
  mailbox of a business, no name of its ring groups, schedules and queues, no rule of mail that makes its records, and a text
  block is shared with the household alone. Who lives here and is of the staff keeps at work what they had:
  `mantle@household-staff-groups` names its groups.
- **Mail:** each person's own accounts. No shared account and no campaigns, which the services refuse, and no mail goes on a
  record by itself, which is asked as it is filed. To, Cc and Bcc offer the contacts, and of the household's people what they show. An account is added by the person. For a
  child, outside mail and phone calls to outside numbers are off at the start and an organizer can turn them on
  (HC-GUARDED); the child sees that it is so.
- **Calls:** between people who may message each other. The history is the person's own, work calls included, in every household's page.
  Phone numbers, voicemail and SMS appear only when the server has them: without a phone service, or for who has no number, Calls and
  the dialer say so in words and have no form for a number, and Voicemail is there for who has one kept. A link into a call is made by who may
  give out links (an organizer's choice); in the terminal the form for one asks first for a recent sign-in.
- **Whiteboards:** one's own, and under them the boards of the household in use and of its people's rooms that one changed lately
  (`find#ChangedBoards`; Mantle's `HouseholdPages.js` answers `check#BoardSpace`). BOSS's list has none of a household's, and another
  household's are in neither. A page of the household can be a board, and opens in HomeComms with its household in the address.
- **A guest for a room:** beside the people of a private room is Invite somebody from outside, for who moderates it and may invite a guest;
  it opens the invitation (§4.3) with the room chosen.
- **A meeting in 3D** (IronStone THREE): its notes and board lead who has HOME alone to HOME, or are not named. A household's room is not
  offered to a business's town, and a guest joins by the ordinary call.
- **Left out of Chat, Call and Voicemail:** BOSS's Report a problem and Log call. BOSS hides them by a deny for its own
  users, which a HOME-only account is not, so the mount has to.
- **Privacy:** an organizer sees no message, room list, call or contact of anyone else. A room says who is in it.

**Links in notifications and mail.** `comms@app-root` is one value for the installation, and BOSS sets it to
`/qapps/Comms`; a HOME-only person may not open that. HC-APPROOT, built (docs/tools/Comms.md of mr-moqui, "Links to
Comms"): a Comms root says `comms="true"` on its `shell-providers`, and mounts the BasicComms screens under their own
names. A person's own links go to the root of the page's suite, else to one of no suite, else to one they may open. A
notice or push to others has the page under every root, and each recipient gets the first they may open; the room's suite
goes first, which `ironstone.home.CommsServices.get#RoomSuite` answers (`comms@room-suite-service`) for a household's own
room, the room of its record, and a private room or direct message whose members with an account are all people of one
household, guests with them; two who also work for one business here stay with the setting's app. It names the household,
and HOME's link then has it. The setting goes first where no suite decides, and is the fallback. A live location's
text, which all of a room read, has a link only where each of them may open one root.

**Token routes that BOSS owns** work without a BOSS grant, because the page checks its token and nothing else:

| Route | Page | For HOME |
| --- | --- | --- |
| `s` | BOSS `PublicShare.xml` | Used; it names no product (HC-PAGES) |
| `cal` | BOSS `PublishedCalendar.xml` | Used, the same |
| `u` | BOSS `Unsubscribe.xml` | Used only for list mail, which HOME does not send |
| `i` | BOSS `AcceptInvitation.xml` | Not used: staff invitations. HOME has `h` |
| `r` | BOSS `RequestIntake.xml` | Not used |
| `call`, `join` | framework | Used: call guests and room links, with `HOUSEHOLD_LINK_SHARE` |
| `location` | framework | Used: a live location guest link, with `HOUSEHOLD_LINK_SHARE` |

- **Needs:** HC-APPROOT, HC-PAGES, HC-MOUNT, HC-GUARDED, HC-PROVIDER, HC-CONTEXT.

## 8. Maps

Maps in HOME is the framework's app with HOME's profile, and the framework's record dialog under HOME's roots. The
[initial design §3.9](initial-design.md#39-maps-places-and-geographic-information) stands except as changed here, and
the framework guide says how each part works.

### 8.1 What changed since the initial design

| Then | Now, in the source | For HOME |
| --- | --- | --- |
| Sharing a person's location was "not part of this mount" | Built: [Live location](../../../../../docs/tools/Maps.md#live-location). A person shares until a time they choose, at most 24 hours at once unless the server allows ongoing shares; people, a group, an invite-only room or one guest link; every sharer sees and stops their own | HOME offers it as it is, in Maps and in a room. Only the person starts one. The guide states that a household's organizer has no reader of it |
| No offline maps | Built: [Offline packages](../../../../../docs/tools/Maps.md#offline-packages) for the Android app and the desktop client, never the web page; each person builds their own | Offered to members. It needs a registered archive, so Home Lab says whether there is one |
| Mantle's dialogs needed a context organization from the mount | Household mode gives it (§3.3): the adapters read the filters, which hold the household alone | No separate parameter. The initial design's Mantle change is replaced by HC-HOUSEHOLD |
| Organizer needs `ADMIN_SETTINGS_MANAGE` for the household's own address, granted for the household only | Mantle's adapter asks for that name with `has` | The adapter accepts `HOUSEHOLD_SETTINGS_MANAGE` for a household (HC-MAPS). Granting the broad name, even scoped, would also answer yes to unrelated settings services |
| Transaction addresses not mentioned | Mantle has a fifth adapter, `transactionAddress`, for orders, shipments and invoices | Not used |

### 8.2 LocalMap under HOME's roots

`mr-home/screen/Shared/LocalMap.xml` wraps the framework's dialog by the
[thin-wrapper rule](../../../../../docs/tools/Maps.md#under-an-apps-route), taking in `getConfig` and `storeLocation`.

**Context passed:**

| Parameter | Value |
| --- | --- |
| `profileId` | `HOME`: no basemap of its own, so it is drawn over the server's default profile. A choice in Maps' settings only for who is in a household |
| `routeApp` | `home`, so only HOME's `moqui.maps.MapRoute` rows and those of no app give links |
| `routeLinks` | true: unlike BOSS, HOME uses the framework's own list of links |
| `passRecord` | false: Open in Maps carries the place and not the record, as Browse is under no root of HOME (§8.3) |
| `adapterKey`, `recordKey`, `addressPurpose` | The host's record: `postalAddress`, `party`, `event`, `facility` or `asset` |
| `householdPartyId` | The household in use, carried as on every page (§3.4) |

- **View map** shows beside: an address in Contacts, the household's address, an event's address, a place, belonging or
  vehicle in Home & Auto, a project's address and a photo in Media. Never beside a transaction.
- **Choose location** needs `PARTY_LOCATION_EDIT`, `FACILITY_EDIT` or `MAINTENANCE_RESOURCE_EDIT` for this household;
  the adapter checks again when saving.
- HOME's `MapRoute` rows (`data/HomeSetupData07MapRoutes.xml`): `partyDetail` to the contact, `facilityDetail` and `assetDetail` to
  Home & Auto (with their pages), `eventDetail` to the event, and the keys Media names. No row, no link. An adapter's link has no
  household, so a row opens the record by itself, which enters its household (`Today/openRecord`).
- **An event's place** is the text of its location. Mantle's adapter `event` reads it for who sees the event, and a point is chosen by who may
  change the event and has `PARTY_LOCATION_EDIT`; another text has no point until one is chosen again. BOSS's event page offers no map.
- **A contact of the household** has on the map the addresses that their page shows.

### 8.3 Browse in the launcher

The launcher entry opens `/qapps/maps/Browse?profileId=HOME&routeApp=home`, among HOME's apps. Who has a business's apps too has the plain entry beside
it (`screen/Shared/Launcher.js`); the drawer lists the framework's. HOME adds its people to the framework's `MAPS_USERS`, one
of the groups in HOME's fixed list (§3.5). It never grants the Maps app to a group of its own: the framework denies
`MAPS_ADMIN` to `MAPS_USERS`, and a grant of the app's root to another group would be inheritable, which the framework's
own checks then have to catch.

- **Browse is not under a HOME root**, so no household is entered for it. HOME's layer services (`homePlaces`,
  `homeBelongings`, `homePhotos`) take the households of which the viewer is a member or child from `HouseholdMember`,
  never one where they are a guest, and enter each for its rows.
- **A saved view that somebody shares** goes to every Maps user in the framework; one of a person in a household goes to who lives with
  them or works where they do.
  Mantle's own layers `MANTLE_FACILITIES` and `MANTLE_ASSETS` stay out of the `HOME` profile and, on a server with both
  suites, out of the installation's default profile.
- **A household collection** is a places file or an overlay in the household drive, or shared in Files. There is no
  other model.
- **Postal areas:** an address without a point shows its postal area, labeled approximate, and is never saved as the
  exact place.
- **A child** uses the same map, with their own places private. HOME turns on no outside address search for anyone. The
  operator can, and then it is there for who has `MAPS_OUTSIDE_SEARCH` (HC-GEOCODER), which HOME gives nobody; the server's own
  address index, which sends nothing outside, stays for everyone.
- **What nobody gets:** a household map of where people are, a history of a person, a child's searches or last view. The
  live layer shows only what someone shared with the viewer.

### 8.4 Acceptance

`MapsHomeOnlyWalk` and `MapsDualSuiteWalk` of the initial design, changed as follows: the dual-suite walk opens a
household record's dialog in HOME while the consulting business is active in BOSS and it works; and an added part shares
a location with the household's group, adds a member afterwards, and sees that the new member reads nothing until the
owner adds the group again.

- **Needs:** HC-MAPS, HC-HOUSEHOLD, HC-CONTEXT, HC-GEOCODER.

## 9. Media

Media has its own file, [design-media.md](design-media.md). What it takes from this one: the root and group (§1.1),
household mode and scoped capabilities (§3), the audiences (§3.6), the place of the player bar and the hidden mount
`MediaOpen` (§1), the operators' screen under Home Lab (§10), and opening a shared album without the app (§13.3).

## 10. Home Lab

Home Lab answers two questions for two readers: "How do I get this on my phone?" for every member, and "Is it all
right?" for the person who looks after the server. Root `mr-home/screen/HomeLab.xml`, icon `sym_o_dns`. It controls no
device in the home and runs no other software.

### 10.1 Who sees what

| Screen | A member or child | An organizer | An operator (`HOME_LAB_OPERATORS` or `ADMIN`) |
| --- | --- | --- | --- |
| My devices | Their own | Their own | Their own |
| Is it working? | Plain states | the same | the same, with the reason and a link |
| Storage | What they use | also the household drive and totals of shared libraries, never another person's folder names | also the server's disks |
| Media storage | absent | absent | Folders on the server's disks, offered to a household by name |
| Backups and server | absent | One line on "Is it working?": "Last backup: this morning" | Everything of §10.4 |

An organizer is not an operator, and an operator is not an organizer. In many homes one person is both, by two separate
grants.

An operator may be from outside: `HOME_LAB_OPERATORS` opens Home Lab's root for somebody in no household, and for whom the app is
off in theirs, as a guest. They have My devices, "Is it working?", Storage with their own use and the disks, and "Backups and
server", and nothing of a household; Home Lab is the one app of HOME in their launcher. `ADMIN` alone, with no household, does not open it: it has the framework's System app.

### 10.2 My devices (`HomeLab/Devices`)

Landing on a phone; the first card depends on the device that opens it.

| Card | Leads to | Built on |
| --- | --- | --- |
| This phone or computer | The Android app or desktop client, with this server's address filled in or shown as a QR code | [Desktop](../../../../../docs/ui/Desktop-Client.md), [Mobile](../../../../../docs/ui/Mobile-Client.md) |
| Calendar, tasks and contacts | Steps by device; makes an app password for that device with scope `dav`, or `carddav` for contacts alone, shown once | BOSS `Commons/Settings/Sync`; [Sync](../../../../../docs/interfaces/Sync.md) |
| Files as a folder | The WebDAV address and steps; no SFTP, which a home has no use for | the same |
| Music, books and photos on other apps | Media's own page | [Media](design-media.md) |
| My apps and devices | Devices signed in with a key of their own, app passwords with last use, and offline maps on each; Sign out ends one | `get#UserAppPasswords`, `get#UserDeviceKeys`, `/qapps/clientDevices` |

- **Context passed to Sync:** `appRoot` `HomeLab`, `householdPartyId`, `mountPolicy` with the guides reordered: phone
  first, git and ssh left out, and a password for SFTP refused when it is asked for all the same. The policy also has the
  page's title, what a password opens, and the choice of contacts alone, which BOSS's own page does not offer.
- The address is the conf's. Where nobody set one (it is this machine's own name for itself) it is the one the person's page is
  open at, and there is no QR code of an address that no other device can open.
- Commons' settings lead here, and keep Sync itself for who has no Home Lab, as a guest.
- One password for one device. Making it needs a recent sign-in. An app password opens everything the person can sync,
  with no household or folder scope, and the page says so before making one.
- The Android app [syncs contacts](../../../../../docs/interfaces/Sync.md#the-phones-contacts-sync) both ways itself and
  makes its own password; BOSS's guide has a person install a CalDAV app on Android for calendars.
- **A child** sets up their own devices alone. The household sees no list of them.
- **iPhone and iPad** use the browser and their own calendar and contact accounts; the mobile client is for Android.
- **Needs:** HC-CONTEXT, HC-MOUNT.

### 10.3 Is it working? (`HomeLab/Status`) and Storage

One line per service in the household's words, each "It works", "Not working", "Not set up" or "Not known", with the time
it was checked, since nothing records when a service broke, and with what to do in the meantime: "Phones keep your
calendar; changes wait until it works again".

| Line | From the framework's readiness checks and coverage |
| --- | --- |
| Signing in and pages | This page having loaded |
| Calendar, contacts and files on devices | The DAV server's setting and `admin.protocols` |
| Mail going out | `admin.mailServer` |
| Messages and calls | `admin.protocols` |
| Photos and videos being prepared | `media.helper` |
| Maps and address search | `maps.archives`, `maps.geodata`, `maps.providers` |
| Backups | The state from `org.moqui.admin.BackupServices.get#Coverage` |

`org.moqui.admin.ReadinessServices.get#Readiness` answers only the checks its caller may read, and a member may read
none of these, whatever a mark on the provider said, since each provider's own service asks again. HC-LAB is a second,
deliberately small answer (`org.moqui.admin.ServiceStatusServices.get#ServiceStatus`): a closed list of services, each
with one of the four states and the time it was checked, and for backups the last success. No reason, host, path, count or
name. The server asks the checks for itself and keeps the answer for a minute. Mail that has a server set is "Set up", not
"It works": its state is not known, and that it is set up is said beside it. Backups are "It works" only while the last one is
no older than its check allows and another is planned; a database on another server is "Not known".

The time of the last backup is told to an organizer and an operator, the reasons to an operator, by `get#Readiness` as that
person. The two lines that rest on `admin.protocols` need `ADMIN_CONNECTION_VIEW`, which `HOME_LAB_OPERATORS` does not have:
there the page says that an administrator sees why. A line gives the reasons of its own checks only: of `admin.protocols`, which
has a row for each protocol, those of the line's protocols that are not ready.

**Storage** shows the person's own use: their files with the largest folders, recordings of calls, drives of their own that they
share, mail by account, and what they sent in messages, from the sizes that the rows have. What has a quota is shown
against it, and from nine tenths "nearly full" is a sentence. Then the household's drive with its largest folders, for its members and
children, as in Files; totals of shared libraries come with Media. An operator also has the server's disks, by the
thresholds of `resource-watch`. The page says what is not counted: earlier versions, files of records, texts, notes, calendar and
contacts. Another person's drive that is shared with one is not named, since its size is that person's use.

The files are counted by the folders at the top of a drive, in ten seconds at most ("more than 3 GB" past them); 100,000 files take
under a second. A count that took more than half a second is kept for five minutes, by drive (cache `ironstone.home.storage`), and
the page says from when it is; who may see the drive is asked first, each time.

- **Needs:** HC-LAB.

### 10.4 Backups and server (`HomeLab/Server`), for operators

- **Backups first**, because a household has no one else to notice. The card states, from `get#Coverage`: when the last
  good one ended, what it holds, whether a copy leaves the machine, and what is **not** in it: the `.env` file, the
  field-encryption key and resource files. "Not in the backup" is always visible, since media originals on the
  filesystem fall under it. **Back up now** calls `run#Backup`, which asks for a reason and keeps it in the audit log.
- The seeded daily backup job is paused until someone turns it on. The card says so in red until it runs, and setup asks
  about it.
- No restore was ever verified unless someone did it; the page says that and links the steps
  ([Backups](../../../../../docs/Run-Deploy.md#backups)).
- **Checks:** for a holder of `ADMIN_OVERVIEW_VIEW`, what needs attention, worst first: the framework's own checks of the server
  (`get#Readiness` for System and Maps, `instanceOnly`), at most ten, and no check of a business that is on the same server.
- **Links** to the framework's System app (Monitor, Jobs, Configuration, Backups) appear only for a person who may open
  it. HOME wraps the framework's `System/Data/Backups` as BOSS Admin does, and copies nothing else. It never links to
  BOSS Admin.
- **Reading the state away from home** is not offered. The failure alert of the backup job
  (`database-backup@alert-webhook`) is the operator's to set.
- **First steps** for a new server, as a checklist that ticks itself: HTTPS works, a mail server is set, backups run, a copy
  leaves the machine, keys are kept elsewhere, two people know where. The last two are ticked by hand, once for the server:
  a preference of the group `HOME_LAB_OPERATORS` with who and when, in the audit log.
- **Today** tells an operator of a backup that did not go well or is too old, and of a disk past the conf's `resource-watch`
  thresholds. A backup that nobody turned on is on this page, not on each day.

## 11. Child Assist

**No child account gets any AI until the controls below are built and verified.** This includes assistants, summaries,
translation, speech and image making. H0 enforces the refusal; the rest is a later stage. An adult member's Assist is
the framework's ordinary one, for those the server's administrator gave `AgentUse`; HOME gives it to no bundle at first.

### 11.1 Why refusing `AgentUse` is not enough

| Way in | Needs `AgentUse` | What refuses an outside user today |
| --- | --- | --- |
| The Assist drawer and its runs | yes | the run start and each step |
| Chat agents in rooms, and chat commands | the sender | the same, in the chat paths |
| Any text service: Summarize, Translate, Extract, Generate, "Update with AI" | no | `LlmFacade::complete` |
| Semantic find and other embeddings | no | the embedding call |
| Speech to text, read aloud, captions | no | the speech and speak paths |
| Image and video making | no; a permission for each | the one admission check both use |
| MCP and A2A | yes, with their own permission | those permissions are withheld |
| The gateway | no; `LlmGatewayUse` alone | that permission is withheld |
| A child's words in a shared room | the other person's | the rule that keeps every agent out of a room with an outside person (`outside_rooms` in `chat.rs`, `find#AgentHiddenRooms`) |
| A child's words in a call: captions, a transcript, its summary | the other person's | nothing: an outside person may not start captions, and is captioned when someone else does |

Three more ways a child's words reach a model under someone else's name: speech to text of a child's voice note or of a
recorded call; a voice agent's own hearing in a call; and the background jobs that embed stored records for semantic
search, which run as nobody.

So the framework already has one place in each path that asks "is this an outside user" (`is_external_user`, in some ten
places of `crates/moqui-llm`), and that is the seam. A drawer user is also offered **every** enabled drawer agent: an
agent's role group bounds what it may touch, not who may talk to it. Giving a child `AgentUse` with one suitable agent
would open all of them.

### 11.2 The guarded account (HC-GUARDED), for H0

A framework permission `GUARDED_ACCOUNT` ([Guarded accounts](../../../../../docs/ai/Guarded-Accounts.md)), held through `HOME_CHILDREN`. For an account that holds it, the
framework:

- refuses each AI path above, in the same places as for an outside user, and withholds the same agent permissions;
- keeps its words out of other people's requests at the start: agents are silent in a room with a guarded account in it,
  by the rule that silences them in one with an outside person, and none is added to it. A call with one has no
  captions, transcript or voice agent, and its recording and the child's voice notes are not turned into text. An
  organizer can turn this off for a child (below). A text an adult copies into a request themselves cannot be stopped,
  and the page says so. An adult's own agent may read what the child shared with the household, and the page says that
  too;
- has its records embedded only by a model on this server, else found by word search. A stored document does not say
  reliably who wrote it, so while any child has an account the server embeds **nothing** with an outside model, a
  business's records included. Outside models are off for this as shipped;
- makes no link that works without an account, unless the account's policy allows it;
- opens a link to an outside site from a HOME page only after a dialog that shows the full address and says that it leaves
  this site ([Links to other sites](../../../../../docs/ai/Guarded-Accounts.md#links-to-other-sites)); with the policy's
  `allowOutsideSites` off, the address is shown as text. This covers HOME's own links. HOME does
  not control the child's browser, and the setting says so;
- adds no outside mail account, unless the policy allows it. Calls and texts to outside numbers, and forwards and transfers to
  them, need the policy's `allowOutsideCalls` beside what an administrator allows an account; an emergency number is never refused;
- is not listed in the people search for anyone who shares no household or room with it, and accepts no first message
  from them, nor they from it. The framework knows shared rooms. The household is the word of HOME's `chat-target` and `call-target`
  provider, which names whom somebody may reach in `allowedUserIdList` (not refusing them is not enough).

It differs from `EXTERNAL_USER`, which would also hide presence, record rooms and record folders from a child in their
own home. The policy is a row of the framework's that an organizer sets through HOME (§12.2), so the framework reads it
itself and knows no household. A policy that cannot be read refuses.

**Agents and captions around a child** (the policy's `allowAgentsAround`, off at the start). An organizer decides it for
each child, and the child is told by whom and what it means.

- An agent may be in a room, and captions and a transcript in a call, only when **every** child in it has the switch on.
  When a child without it joins, the switch is turned off, or somebody there becomes a child of a household, agents fall silent in the
  room, with a line that says why, and the captions and agents of a call stop at once.
- It gives the child no AI of their own. An agent does not answer a child's message, and a child cannot start captions.
- The agent is listed among the people of the room, and a call says that captions are on, as for everyone.
- Before the switch goes on, the page says where the words go (this server or a named company), that the child also
  reads what the agent writes, that no safety check has seen it, and that words already sent cannot be called back.
- For a child in two households the household that keeps the sign-in sets it, as the rest of the policy.
- The page asks the bindings which models would answer now, and names the companies (`ModelPlaces.js`): the captions', the summary's, Assist's
  and that of each agent that is a member of rooms, each with the model that stands in when it is not reached. With none it says that who runs the server may set one up later.
- The child is told of each switch's change in the notice itself (`HouseholdAccessChanged`), by whom and what it means for them. Every other
  change of access is told without what it was.

### 11.3 The policy, and what must be enforced (HC-ASSIST, later)

`moqui.agent.AgentUserPolicy` (proposed), one row per account that has one: the activities allowed, and for each the one
agent, model binding, tools, sources, retention and daily limit. The framework, not a screen or a prompt, must make each
of these true on every path:

| Rule | Where |
| --- | --- |
| Only an agent named by the policy starts, in every surface, also when a page, a mention, a watch or another client names one | the run start, the drawer's list, chat |
| The model is the policy's. No choice of tier, no fallback to another endpoint, no judge or worker outside it | model resolution |
| Every other path (text services, embeddings, speech, images, MCP, A2A, gateway) stays refused unless the policy names it | the seam of §11.1 |
| Input, retrieved text, attachments and output pass the policy's safety check, also what is streamed, before the child sees it. No check available means no answer | a new step; the framework has none, and its docs say so for images and video |
| Tools are the policy's list crossed with the child's own rights. No web, code, canvas programs, payments, public links or messages to people | tool offering |
| Writes ask the child, never an adult's credentials, and never Auto-approve | approvals |
| Business facts and household facts about other people stay out of the prompt, the organization facts Mantle adds included | context providers |
| The policy cannot be changed by the child, and the personal switches of Assist can only narrow it | settings |

**Privacy.** The organizer sees that an activity is on, and the daily limit, never a conversation, title, count or
topic. Transcript access stays with `AgentAudit`, which HOME gives to no one; a private conversation is opened only with
a stated reason that its user is told. The child has "Share this answer" with a person of their choosing.

### 11.4 ChildAssist (`Household/ChildAssist`)

Until HC-ASSIST is built: one paragraph that says Assist is off for children, that no setting turns it on, and why.
Afterwards, per child: three switches (Learn and create first, Plan and organize, Explore approved sources), each with
what it can do, what it uses, where the words go (this server or a named company), and how long they are kept. A switch
is unavailable, with the reason, while a control or the approved model is missing. The child has the same page read
only, and is told of each change.

"Verified" means: an adversarial test set per activity run against the chosen model and check, reviewed by a person who
is not its author; the specs of §16.3; and a decision by the household that is told plainly that no check is complete.

- **Needs:** HC-GUARDED, HC-ASSIST.

## 12. Records and rules

### 12.1 Existing records used

| Record | Use here |
| --- | --- |
| `mantle.party.Party`, `Person`, `Organization`, `PartyRole` | People and households. A household has the roles `OrgInternal` and `OrgHousehold`; both exist, and no code reads `OrgHousehold` yet. A person that a household adds has it as `ownerPartyId`: with the default `_NA_`, every business on the server would find a child by name. Someone whose party has another owner already keeps it, and is found in household mode by their membership (§3.3) |
| `mantle.party.PartyRelationship` | `PrtMember` from the person to the household, dated. Family relations between people are labels |
| `moqui.security.UserAccount`, `UserGroupMember`, `UserGroupScreenTheme` | Accounts (email is optional at this level), root groups, the theme of HOME-only accounts |
| `mantle.work.effort.WorkEffort`, `WorkEffortParty` | Tasks and events. A household task has the household as owner and organization; a private one has no organization; an event is the household's by its calendar |
| `mantle.work.calendar.Calendar`, `CalendarShare`, `CalendarSubscription` | Personal, household and subscribed calendars |
| `mantle.party.contact.ContactBook`, `ContactBookParty`, `ContactBookShare` | My contacts and Household contacts |
| `moqui.resource.ResourceDrive`, `ResourceDriveMember`, `ResourceShare` | My files, Household files, shares and links |
| `moqui.resource.wiki.WikiSpace`, `WikiPage`, `WikiSpaceUser` | Notes and household pages |
| `moqui.chat.ChatRoom`, `ChatRoomMember` | Rooms |
| `mantle.record.RecordLinkType`, `RecordLinkScreen`; `moqui.maps.MapRoute`, `MapAdapter` | Links and maps |
| `moqui.security.UserAppPassword` | Devices |

### 12.2 New records

All proposed. Mantle's unless noted, with a surrogate key, dated rows ended and never deleted, `enable-audit-log` on
what gives or ends access, `generic-access="read"`, and written only by their services. **Filter rule** is the entity's
row in Mantle's organization filters (`MANTLE_USER_ORG` and `MANTLE_ACTIVE_ORG`), which every new entity must state and
which holds writes as it holds finds ([rules](../../../../../plans/Security-Review2.md#organization-filter-rules)).

| Entity | Fields that matter | Filter rule |
| --- | --- | --- |
| `mantle.party.HouseholdProfile` | `organizationPartyId` (key); `audienceUserGroupId`, `timeZone`, `locale`, `unitSystemEnumId`, `pictureLocation`, `driveId`, `calendarId`, `contactBookId`, `wikiSpaceId`, `chatRoomId`, `setUpDate`, `closedDate` | its organization |
| `mantle.party.HouseholdMember` | `householdMemberId`; `organizationPartyId`, `partyId`, `memberKindEnumId` (`HmkMember`, `HmkChild`, `HmkGuest`), `householdBundleId`, `partyRelationshipId`, `managesSignIn`, `untilDate` (when a guest's place is to end by itself), `fromDate`, `thruDate`, `endReason`, `endedByUserId` | its organization; also the person's own rows |
| `mantle.party.HouseholdMemberApp` | `householdMemberAppId`; `householdMemberId`, `appKey`, `fromDate`, `thruDate`, `isAdjustment`, `byRule` (Y where a rule of the app turned it on, N where an organizer turned such a one off) | through the member |
| `mantle.party.OrganizationPermission` | `organizationPermissionId`; `organizationPartyId`, `userId`, `partyId` (whose account it was as it was given; every writer fills it, as what a person has is read by it), `userPermissionId`, `fromDate`, `thruDate`, `householdBundleId` (empty for an adjustment), `grantedByUserId`, `endedByUserId`, `endedWithAccount` (Y where it ended only as the account became another's), `endedWithApp` (Y where it ended as its app went off) | its organization; also the user's own rows |
| `mantle.party.HouseholdBundle` | `householdBundleId`; `memberKindEnumId`, `description`, `isExtra` (Money manager), `sequenceNum`. HOME seeds the rows; Mantle names none | none: shared setup data, no household's |
| `mantle.party.HouseholdBundlePermission`, `HouseholdBundleApp` | the bundle and a permission; the bundle and an app key, with `on` or `can`; of a permission also `appKey`, the app it comes with | none |
| `mantle.party.HouseholdInvitation` | `householdInvitationId`; `organizationPartyId`, `partyId`, `firstName`, `lastName`, `memberKindEnumId`, `householdBundleId`, `emailAddress` (optional), `message`, `untilDate`, `tokenHash`, `expireDate`, `statusId`, `inviterUserId`, `sentDate`, `sendCount`, `mailSent`, `linkShownDate`, `confirmingOrganizationId`, `confirmedByUserId`, `acceptedUserId`, `acceptedDate`, `acceptVisitId`, `revokedDate`, `revokedByUserId`, `operationKey` | its organization; the confirming household reads it through the service |
| `mantle.party.HouseholdInvitationShare` | an invitation and one thing a guest is invited to (`recordEntityName`, `recordId`, `path` of a folder or file in the drive, permission), and `givenDate`, when they got it | through the invitation |
| `mantle.party.RecordAudienceParty` | `recordAudiencePartyId`; `recordEntityName`, `recordId`, `partyId`, `organizationPartyId`, `permissionEnumId`, `fromDate`, `thruDate`; index on entity and record, and on party | its organization, which the service copies from the record; also the person's own rows |
| `moqui.agent.AgentUserPolicy` (framework) | `userId`; `disabled`, `allowLinks`, `allowOutsideSites` (on at the start), `allowOutsideMail`, `allowOutsideCalls`, `allowAgentsAround`, `setByUserId`, `setDate`; later the activities of §11.3 | none in the framework; HOME's service scopes it to the household that keeps the child's sign-in |

`HouseholdMember` beside `PartyRelationship`: the relationship is what Mantle's filters, calendars and reach read and
says "belongs to"; the member row holds what a relationship has no place for (kind, bundle, sign-in help) and exists for
a guest, who has no relationship. The service writes both in one transaction and a rule on the entity refuses a member
row that disagrees.

### 12.3 Services

| Service file (proposed) | Services |
| --- | --- |
| `mantle.party.HouseholdServices` | `create#Household`, `update#Household`, `enter#Household`, `find#Members`, `get#Member`, `add#Member`, `change#MemberKind`, `store#MemberApps`, `store#MemberPermissions`, `end#Member`, `get#LeavingItems`, `apply#Bundle`, `close#Household` |
| `mantle.party.HouseholdInvitationServices` | `invite#Person`, `find#Invitations`, `reveal#Link`, `resend#Invitation`, `revoke#Invitation`, `confirm#Invitation`; for who has the link `check#InvitationToken`, `get#InvitationSummary`, `accept#Invitation`; `build#InvitationMessage` for the mail |
| `mantle.party.HouseholdServices`, by `HouseholdSignIn.js` | `issue#SignInCode`, `end#SignInCode`, `hand#SignInHelp`, `accept#SignInHelp`; making, redeeming and ending the code itself is the framework's (HC-RECOVER) |
| `ironstone.home.ContextServices` | `get#HouseholdContext`, `set#Household` |
| `ironstone.home.AccessServices` | `store#MemberApp`, `store#MemberCapability`, `update#RootGroups`, `get#AccessGrid` |
| `ironstone.home.ChildAccountServices` | `get#ChildSwitches`, `store#ChildSwitch` |
| `ironstone.home.TodayServices` | `get#TodayView`, `act#TodayItem`, `add#TodayTask`, `snooze#TodayItem` |
| `ironstone.home.HomeLabServices` | `get#ServiceStatus`, `get#Devices`, `end#Device`, `get#Server`, `store#FirstStep`, `get#TodayItems`, `get#StorageUse` |
| `ironstone.home.CommsServices` | `check#Targets`, `get#RoomSuite`, `get#RecordLookup`, `create#FromMessage`, `get#RecipientSource`, `get#CallContext` |

Every household service takes `householdPartyId`, checks with `hasIn`, and answers a record of another household as one
that does not exist.

### 12.4 States

| Record | States |
| --- | --- |
| Household | Setting up, In use, Closed. A closed household is read only. An organizer can export it, or delete it after a waiting time in which each person exports their own things. Each app answers what is deleted and what each person is told; [Money §4.5](design-money.md#45-changing-who-sees-an-account) has the hardest case |
| Member | Invited, Here, Left. Derived from the invitation and the dates, never stored twice |
| Invitation | Waiting, Accepted, Ended; Waiting past its date reads as Ended, and so does one whose person's place is no longer as it was. With a second household: Waiting for the other household after the person has signed in and accepted |
| Task, for all apps | To do (`WeInPlanning`, `WeApproved`), Working on it (`WeInProgress`), Done (`WeComplete`), Skipped (`WeCancelled`), Needs help (a request beside the task, not a status) |

### 12.5 Existing rules on the path

| Rule | Effect here |
| --- | --- |
| Framework `UserGroupMemberPrivileged`, `UserGroupMemberGrantGuard`, `UserGroupMemberSealed` (`entity/Security.eecas.xml`) | Run on each root-group write. HOME's root groups pass. A root grant with `MANTLE_ACTIVE_ORG` alone would make every app switch fail, and `GUARDED_ACCOUNT` must not be sealed, or no organizer could add a child |
| Framework `RecentAuthGrantUserGroupMember` | Asks for a recent sign-in on each write that gives a membership. HOME's root groups count as given by a rule (§3.5) |
| Mantle `ForumTrackingGroupChange` | Runs on every `UserGroupMember` write; no effect without a forum |
| Mantle `entity/OrganizationScope.eecas.xml` | A record's organization is fixed once stored, so a household task cannot be moved to the business |
| Mantle `entity/PeopleMembership.eecas.xml` | Ends team memberships when a `PrtAgent` row ends. `PrtMember` rows are not touched |
| Mantle `entity/ShellCounts.eecas.xml` | Recounts the badges. The counts are the user's, over both suites, so a count service per suite is part of HC-SUITE |
| Framework `ChatRoomMemberInviteOnly` | Not on the household room, which is an ordinary private room |

### 12.6 Household wording of the location share

A location share with the household uses the audience group. The framework keeps a snapshot of a group's members, so
someone who joins later reads nothing until the owner adds the group again. HOME keeps that behavior and does not hide
it: the share says "4 people, as of Tuesday" to its owner, and has the household's name (the framework's `find#ShareGroups`, which Mantle
answers for a household). The groups that open an app are not offered, as they have the people of every household. An invite-only room, which grows with its members, is not used for this,
so that an organizer who adds a person never adds a reader of anyone's location.

## 13. Children, privacy and access

### 13.1 What a child does alone

Everything in the apps that are on for them: plan their day, keep notes, a calendar, files, contacts and books, message
people in the household, finish or skip their work, set up devices, change their password and appearance, and share or
stop sharing what they made. None of it asks an adult or tells one. These need a grown-up's act, and the screen says so:
joining a household, a new outside contact in Comms, a link that works without an account, outside mail and calls, a new
app, and a forgotten password without an email address.

### 13.2 What nobody in the household sees of another person

| Thing | An organizer | Another member |
| --- | --- | --- |
| Private notes, files, calendars, contacts, mail, messages, vault | no | no |
| That a private thing exists | no, not even as a storage total | no |
| Location, map searches and places | only what is shared with them | the same |
| Reading, listening and viewing; search history; time spent | no | no |
| Last sign-in, devices | no | no |
| Apps and capabilities of a person | yes | their own |
| Shared household work and who did it | yes | yes |
| That help was given with a child's sign-in | yes, and the child | the child |

No screen, report, export or notification gives an organizer the "no" rows, for a child or an adult.

### 13.3 What a guest gets

Today with what they were invited to, the rooms, files, events, projects, chores or course named in the invitation, and
their own account settings. Not: the household's people beyond those in the same shared thing, its address, search
beyond their shares, a household place on a map, Home Lab, Household. An account that is only a guest reaches no records
drive today, so seeing a project's chosen files needs `HP-GUEST`. An invitation has an end date by default for a project
or a course, and none for a room. Built: whoever invites may give the guest's last day, in the household's time zone and none by default. After it
a job ends the place within a quarter of an hour, with all that ends as an organizer ends it. The day is changed on MemberDetail (§4.2).
A guest's phone has their own files and calendar and the tasks given to them: it lists whole drives and calendars, so a folder, a file or
an event given by itself is on the pages alone.

### 13.4 Direct requests

The mounted screens are a view; the services decide. Each of these is refused by the service or answers as if nothing
were there, and each has a spec: a post without or with another household; a record id of the other household or of the
business; a capability name or `experience` sent by the client; a BOSS path typed by a HOME-only person; REST and entity
routes for the new entities; a member of `ADMIN` in HOME without membership; DAV with an app password after the
membership ended; a used invitation token; a chat with a child from outside; an AI service called as a child.

### 13.5 Shared devices

A tablet on the kitchen wall is a member signed in, or later the framework's
[shared device](../../../../../docs/security/Shared-Devices.md), which shows one group of screens as an account that is
no person. Until then the advice is an account of its own with Kitchen and the household calendar only.

## 14. What the references show

Paths are under `3p_other/`. Ideas only; no code, text or data is taken.

| Reference | Does well | Take | Leave | Read |
| --- | --- | --- | --- | --- |
| Homechart (no license stated) | One account in many households with a primary one; permission by component, then by label on one thing; a session can be narrower than the person | A person's own choice of household; app access apart from record access | None, View or Edit for a whole app as the main control; signing in as another person by delegation; permissions on a session, for now | `homechart/docs/guides/permissions.md`, `homechart/docs/guides/settings.md`, `homechart/docs/guides/secrets.md` |
| Kolibri | A person needs no email address; roles belong to a place (facility, class, group), not to the account; learner freedoms are settings | Accounts by username; roles by household; saying what a learner may change | Picture passwords kept readable for a coach; sign-in with no password | `kolibri/kolibri/core/auth/models.py`, `kolibri/kolibri/core/auth/constants/role_kinds.py`, `kolibri/kolibri/core/auth/backends.py` |
| Jellyfin | One page for all limits of an account; access schedules by day and hour; unrated items refused by default | The rule that what is not judged is not shown, for Child Assist | Schedules and rating limits as the way to raise a child; hidden accounts; an administrator's switchboard of forty flags | `jellyfin/MediaBrowser.Model/Users/UserPolicy.cs`, `jellyfin/src/Jellyfin.Database/Jellyfin.Database.Implementations/Entities/AccessSchedule.cs`, `jellyfin-web/src/apps/dashboard/features/users/components/ParentalControl.tsx` |
| Nextcloud server | A group's own administrator who manages only that group's people; shares by person, group or link with a clear list; setup checks that name the fix | An organizer's rights end at their household; the shares list; checks as sentences | The group administrator's power to set a person's password | `nextcloud/server/lib/private/SubAdmin.php`, `nextcloud/server/apps/files_sharing/src/components`, `nextcloud/server/apps/settings/lib/SetupChecks` |
| Nextcloud Calendar and Contacts | Calendars on the left with share state; contacts and circles in one list | Layers as switches; household beside personal contacts | Circles as a second kind of group | `nextcloud/calendar/src/components/AppNavigation/CalendarList.vue`, `nextcloud/contacts/src/components/CircleDetails.vue` |
| Monica | Contacts in separate vaults; relations and important dates as first-class; reminders | Dates and relations in plain words | A log of every contact with a person | `monica/app/Models/Vault.php`, `monica/app/Models/Relationship.php`, `monica/app/Models/Reminder.php` |
| Vikunja | The same three levels for people, teams and links; a link names what it is; tokens kept as hashes | One set of levels everywhere; a link has a name and an end | Invitation links with unlimited uses | `vikunja/pkg/models/permissions.go`, `vikunja/pkg/models/link_sharing.go`, `vikunja/pkg/models/user_invite_link.go` |
| YunoHost | Diagnosis in named groups a person can ignore on purpose; backup with a list of what is in it | "Not set up" as a state apart from "broken"; saying what a backup holds | Installing and configuring services from the page | `yunohost/src/diagnosis.py`, `yunohost/src/diagnosers`, `yunohost/src/backup.py` |
| Uptime Kuma | A status page for readers apart from the monitors, with four overall states | A small public answer apart from the operator's detail; "Not known" is not "Working" | Uptime percentages and history for a household | `uptime-kuma/server/model/status_page.js`, `uptime-kuma/src/util.ts` |
| Homepage | Services in groups with one state each | One line per service | A wall of widgets with counters; settings in files | `gethomepage/docs/configs/services.md`, `gethomepage/src/components/services` |

## 15. Documents, imports and exports

| What | From | Form |
| --- | --- | --- |
| Invitation | AddPerson | A mail in the household's name, or a card with a QR code to print or show; no password in either |
| Contacts, calendars | Commons | vCard and iCalendar in and out, as BOSS |
| My data | Today › Settings › Account | One archive of the person's own: files, notes, calendars, contacts, tasks, and each app's own part; made in the background, theirs alone to download. A child makes their own |
| Household data | Household › Settings, an organizer | One archive of the household's shared records, one folder per app from that app's exporter. It always says "Each person's private things are not in this file", whether or not there are any. Money's part is the accounts of household money; each person exports the others they own |
| Import from another system | Commons, Media | By the existing contact, calendar and file imports. Moving a whole Nextcloud account over is later work of its own |

A backup of the server is not an export and is the operator's (§10.4).

## 16. Delivery and acceptance

### 16.1 Slices

| # | Slice | Usable result | Depends on |
| --- | --- | --- | --- |
| 1 | Scoped access | Specs only: a household and a business on one server keep apart in both directions | HC-SCOPE, HC-HOUSEHOLD, HC-MEMBER, HC-AUDIENCE, HC-ADMINVIEW; `HP-FIND` for a person's own work |
| 2 | Household | SetUp, People, AddPerson, JoinHousehold, Access, Settings, sign-in help, leaving | 1; HC-BUNDLE, HC-INVITE, HC-RECOVER, HC-GUARDED's AI refusal |
| 3 | Shell and Today | HOME-only people sign in, see Today and add a task; people with both suites switch between them | 2; HC-SUITE, HC-PROVIDER, HC-CARRY, HC-TODAY, HC-TASK; `HP-NOTICE`, `HP-UNDO` |
| 4 | Commons | Calendar, tasks, contacts, files and notes for a household | 3; HC-CONTEXT, HC-MOUNT |
| 5 | Comms | Chat and mail; links lead to HOME | 4; HC-APPROOT, HC-GUARDED in full |
| 6 | Home Lab, first part | My devices, Is it working?, Backups and server | 3; HC-LAB |
| 7 | Guests | Invitations to one thing; SharedOutside; neutral public pages | 4, 5; HC-PAGES |
| 8 | Maps | View map, Browse with HOME's profile, live location with the household | 4; HC-MAPS |
| 9 | Pages, Vault, calls, whiteboards, search, Storage | the `next` screens | 4 to 6 |
| 10 | Child Assist | One activity for one child | HC-ASSIST, verified |

Slice 1 is H0 and gates every HOME app. Slices 4 to 6 are H1a and 8 is H1c of the initial design; Media (H1b) needs 1 to
4.

### 16.2 Rules for the tests

Two organizations as fixtures, Jones Household and Bob Jones Consulting, with fictitious people. Focused specs in
the regression suite for each rule of §3; the walks below in the acceptance suite, each run alone when it is added or
changed. Mantle's `OrganizationRules` spec already refuses an entity without a filter rule.

### 16.3 Named scenarios

| Scenario | Passes when |
| --- | --- |
| `HouseholdScope` (spec) | A global `ACCOUNTING_ADMIN`, `CONTACT_ADMIN` or `FACILITY_EDIT` holder who is a household member can do nothing with it in the household; a household grant does nothing in the business; a member of `ADMIN` who is no member of the household finds nothing in HOME; one who is a guest finds only what was shared |
| `HouseholdMode` (spec) | In a business request no lookup, filter or choice names the household, also for a person in both; the mode holds after a service asks for the person's organizations again; an async call queued from HOME runs in its household; changing the active organization in BOSS changes nothing in HOME |
| `HouseholdAdminView` (spec) | With no organization active, `ADMIN` and a holder of a BOSS app's administration group find no household row in that app or over Mantle's REST API, and still find rows with no organization |
| `OneCompanyUnchanged` (spec) | With a household added, the administrator of the only business still changes shared lists |
| `TwoTabsWalk` | One person opens a task form for each of two households and a BOSS task; each save lands where its form was opened; a post without its household is refused |
| `HomeOnlyWalk` | A HOME-only member sees HOME's launcher, tray, quick create and avatars, follows links from a record, a notification, search and Today, and never meets a BOSS path; typed BOSS paths are refused |
| `DualSuiteWalk` | The shell changes with the app; Today in HOME has no consulting item and BOSS's has no household item; personal tasks are in both |
| `ChildAccountWalk` | An organizer adds a child without email, the child joins by a code, chooses a password, forgets it and gets back in with an organizer's code; the child sees who helped; the organizer still cannot open the child's note, room or location |
| `TwoHouseholdsWalk` | A child in two households has one account and one private calendar; neither household finds the other's records or people; only the one that keeps the sign-in can help with it |
| `GuestReunionWalk` | A relative invited to a project, a room and a folder sees those and nothing else, also by search, DAV and typed addresses; ending the invitation ends all three |
| `LeaveHouseholdWalk` | The last organizer cannot leave; a member who leaves keeps private things, loses the household's, and their open tasks are listed as needing someone; DAV stops |
| `TodayOneItemWalk` | A chore, a school item and a task each appear once and are finished through their own app; one that needs a look has no Done; no one is told that a child finished |
| `BackupHonestyWalk` | With the job paused, after a failed run, and with an external database, a member and an operator each read a true sentence, and none says "Working" |
| `ChildAssistOffWalk` | As a child, every way in of §11.1 is refused, also with `AgentUse` granted by mistake; an adult cannot add an agent to a room, or start captions in a call, with a child in it whose `allowAgentsAround` is off. With it on for one of two children both are still refused; with it on for both the agent answers the adult and never the child; turning it off removes the agent at once |
| `MapsHomeOnlyWalk`, `MapsDualSuiteWalk` | As §8.4 |

## 17. Framework and data needs

| ID | Need | Kind | Belongs in | Used by | Specification |
| --- | --- | --- | --- | --- | --- |
| HC-SCOPE | A capability for one person in one organization, and the check | entity, service rule | Mantle | every HOME app | `OrganizationPermission`; `hasIn`, `heldIn`, `household` in Access.js; direct permission checks of the files HOME uses go through Access.js (§3.2) |
| HC-HOUSEHOLD | Household mode for a request | service rule | Mantle | every HOME app | `enter#Household`; `get#PartyOrganizationInfo` answers the mode, for the caller and for another person; households left out of it and of `isEvery` in a business request, kept in `others`, and never reached in `PartyReach.js`; members found by membership; approvers by `heldIn`; the queue restores the mode; a state for no household (§3.3, §3.7) |
| HC-CARRY | A root's context parameter carried by links, forms and loads | renderer, client | framework | every HOME root | A root with an optional parameter stays in the launcher; single and header forms send it; the page sends it as a header, which the native clients pass on; a post without it fails (§3.4). Before the first HOME screen |
| HC-MEMBER | Household, member and leaving | entities, services | Mantle | Household, all apps | §3.5, §4, §12.2 |
| HC-BUNDLE | Starting bundles, adjustments, app switches, root groups, and an app's set-up service for a household | seed data, services | Mantle; rows and root groups in HOME | Household | §1.1, §1.2, §3.5. Each app's file adds its rows |
| HC-INVITE | Invitation without an email address, for an existing account, and confirmed by a second household | entity, services, page, token route `h` | Mantle, HOME | JoinHousehold | §4.3; same token rules as staff invitations |
| HC-RECOVER | A one-time sign-in code from the household that keeps a child's sign-in | service, sign-in page | framework; Mantle's service checks the household | Sign-in help | §4.4; a shown reset password with its own end (`UserServices.issue#SignInCode`, `impl/SignInCode.js`); a row in Sign-In-Pathways, an account notice |
| HC-GUARDED | An account kind with safe limits | permission, checks | framework; policy row set by HOME | child accounts, Comms, Commons | §11.2. The AI refusal is first and small: the same places that refuse `EXTERNAL_USER`, and the one rule that keeps agents out of rooms with an outside person. For calls the check is new. Both read the policy's `allowAgentsAround` |
| HC-AUDIENCE | Private, chosen people, household | enumeration, entity, script, group | Mantle | every record with an audience | §3.6; a filter map, so lists, totals, search and exports agree |
| HC-SUITE | Shell values, providers, hooks and counts by suite | shell | framework | Shell | §1.4; `suite` on `shell-providers` and one `shell-suite`; without it, as today |
| HC-PROVIDER | A provider runs with its own app's context | shell | framework | Today, palette, Comms hooks | A root names a context service that the framework calls before a provider and restores after (§1.5) |
| HC-CONTEXT | Record links by app, with no path written into a shared service | registry, service | Mantle over the framework's `MapRoute`; changes in BOSS's shared services | Commons, Comms, Today, Chatter, RecordFiles | §6.1 |
| HC-MOUNT | Mounted screens hide parts and change words by the mount's policy | screens | BOSS, basic-comms | Commons, Comms, Home Lab | §1.6; data set by the root, never by a request |
| HC-APPROOT | Links to Comms for the person who opens them | service | framework (basic-comms) | Comms | §7; built: `CommsLinks.js` in place of direct reads of `comms@app-root`, which stays the fallback |
| HC-PAGES | Public pages without a product name of the other suite | check | BOSS | Shares, calendars | `/s`, `/cal`, `/call`, `/join` and `/h` name none; `PublicPages.spec.js` keeps it so. Showing the household's name to whoever has the link is not wanted |
| HC-TODAY | Scope and richer items | service | Mantle; view in HOME | Today | Built: `get#UserTodayItems` has no parameter for the scope. It is the request's: the household in use and the person's own work of no organization, or with none in use their own alone (§5.1). A household calendar's events come by the calendar, and tasks of purposes that have a source are left out; fields of §5.2. `HouseholdToday.js` has a home's day, and `WorkScope.js` what is on it for the page and the badge |
| HC-TASK | A household's tasks of no project | service rule | Mantle | Today, Commons' tasks | In a household request `requireCreate`, `takesOwner` and `get#TaskAccess` let a current member make, take, give, change and finish a task that the household owns (§6.5). A guest does so only with a task that names them. Built: `HouseholdTasks.js` |
| HC-OFFLINE | Today's last answer kept on a device | store of the clients | framework (moqui-client) | Today, `next` | `get#TodayView`'s answer kept with its time, read only, as the chat and mail answers are; uses the kept answers of `HK-APPOFFLINE`; an act waits in the outbox only if its owner's service takes a client reference |
| HC-LAB | A small service status that any member may read | service | framework | Home Lab | Built: `ServiceStatusServices.get#ServiceStatus`. A closed list of services; state and time only (§10.3) |
| HC-MAPS | Household addresses, routes and layers | service rule, seed data | Mantle, HOME | Maps | The adapter takes `HOUSEHOLD_SETTINGS_MANAGE` for a household's own address; `MapRoute` rows; HOME's profile |
| HC-GEOCODER | Outside address search apart from the rest of Maps | permission | framework | Maps | `MAPS_OUTSIDE_SEARCH`, asked where an outside provider is chosen; an artifact split has no effect below an inherited grant. Granted to `ADMIN` and `BOSS_USERS`, not to `MAPS_USERS` |
| HC-ADMINVIEW | Household rows out of a business administrator's view of every organization | filters, service rule | Mantle; bindings in mr-marble and mr-three | every HOME app | §3.8. Rows of `MANTLE_PRIVATE_CONTACT`, and the same condition for services where `ids` is null. Before the first household record of each kind is stored; a spec names each kind |
| HC-ASSIST | The Child Assist policy and its enforcement | entity, run rules, safety check | framework; choices in HOME | Child Assist, `later` | §11.3 |

Media's needs (`HM-`) are in [Media §12](design-media.md#12-needs).

**Needs that several apps share.** Each is specified once, in the file named, and built once, by the phase named. The
other files refer to it. The order of the apps: Home & Auto with Chores, Projects, School, Kitchen, Money. A plan uses
what an earlier app's plan builds, and where two apps join, the later one's plan builds the join on both sides.

| ID | What | Specified in | Built by | Also used by |
| --- | --- | --- | --- | --- |
| `HP-UNDO` | Take back a change of status | [Projects](design-projects.md) | built, for Commons' tasks | Projects; Chores through its own `reopen#ChoreOccurrence` |
| `HP-NOTICE` | No notice of a routine change of status | [Projects](design-projects.md) | built, for Commons' tasks; for a person's own project PP1b | Chores, Projects, School |
| `HP-FIND` | Lists of one household, or of a person's own work | [Projects](design-projects.md) | built, for Today; for projects PP1 | Projects, Commons' tasks, search |
| `HK-PAGEQUEUE` | Changes that wait in an open page | [its contract](impl-home-auto.md#hk-pagequeue) | AP1 | Chores, Projects, School, Kitchen |
| `HS-HELP` | Ask one person or anyone in the household for help, a look or a swap | [its contract](impl-home-auto.md#hs-help) | AP2, with Chores | School, Projects, Today |
| | A capability that comes with its app (§3.5) | [its contract](impl-home-auto.md#a-capability-that-comes-with-its-app) | AP8 | every app after it |
| `HK-CALENDAR` | An app's calendar layer, and which layers show at first | [its contract](impl-projects.md#hk-calendar) | PP5 | Chores, School, Projects, Kitchen, Money |
| | Rows of comments, files, mail, tags and followers that name a private record | [its contract](impl-projects.md#rows-that-name-a-private-record) | PP2b, with Projects, also for Home & Auto's records | School (SP2b), Kitchen (KP13, with chosen people) and Money (BP4) add theirs |
| | School years and other periods of a household, `TimePeriod` | [School's plan](impl-school.md#2-phases) | SP9 | Money (BP1b, BP2) |
| `HK-LIVE`, `HK-WAKE` | A followed list that updates by itself; a screen that stays on | [Kitchen's plan](impl-kitchen.md#hk-live) | KP3 | Projects and School, later |
| | A household's own tags | [Kitchen's plan](impl-kitchen.md#2-phases) | KP14 | Money (BP4) |
| `HF-16` | Record what was spent, from another app's record | [Money's plan](impl-money.md#where-spending-is-recorded) | BP14 | Home & Auto, Projects, School, Kitchen |
| `HK-APPOFFLINE` | App operations in the clients' outbox | [Kitchen's plan](impl-kitchen.md#hk-appoffline-operations) | KP10 | Chores, Projects, Media (`HM-PROGRESS-OUTBOX`) |
| `HK-APPOFFLINE` | An app's screens and kept answers without a network | [a plan of its own](impl-app-offline.md) | after Kitchen and Money | Kitchen, Chores, Projects, Money (`HF-17`), Today (`HC-OFFLINE`) |

## 18. Decided

| Decision | Notes |
| --- | --- |
| One household ledger; both budget methods; school records of the first design; Chores as its own launcher entry over Home & Auto's records | The user's, December 27, 2026. This file only gives them roots, bundles and audiences |
| Today is the landing page, not an app to switch on | The initial design's |
| Household is an app with its own launcher entry | This draft's; the initial design left it open |
| A request is for the business or for one household, answered in Mantle's access code; a new explicit check is added for new services | The user's, December 27, 2026, over a check for new services only and over separate servers. §3.1 has the reasons |
| In HOME a server administrator has no more than their membership gives | This draft's; §3.8 says what they can reach elsewhere |
| Business requests never see a household's records; HOME requests see one household. What a person's own share opens shows to them in both | This draft's; §3.3 |
| Households are kept out of a business administrator's view of every organization, before any household record is stored | This draft's; §3.8 says what stays open |
| `get#PartyInternalOrgIds` keeps answering households | This draft's, so BOSS's account protection still counts them |
| A guest has a member row and no `PrtMember` relationship | This draft's, so no staff rule reaches them |
| Three kinds (member, child, guest); organizer is a set of capabilities | This draft's; the bundles are still four |
| Money management is not in "organizer"; setup asks who has it | The initial design keeps the two apart; the first-holder rule is this draft's |
| A child account is marked in the framework, apart from outside users | This draft's; the outside user's mark would hide a child's own family from them |
| Organizers help a child sign in with a one-time code, and never set or see a password | This draft's |
| One household keeps a child's sign-in | This draft's, for shared custody |
| No time limits or schedules on a child's use | This draft's, from the autonomy guideline |
| Household location shares use the audience group, not an invite-only room | This draft's (§12.6) |
| Maps needs no context organization parameter in Mantle's adapters | This draft's; household mode replaces it |
| The household's own address needs `HOUSEHOLD_SETTINGS_MANAGE`, not a scoped `ADMIN_SETTINGS_MANAGE` | This draft's; the initial design's decision with a narrower name |
| Child Assist stays off until its controls are built and verified | The initial design's; the refusal for every AI path moves into H0 |
| Agents and captions stay away from a child at the start, and an organizer can allow them for each child, who is told | The user's, December 27, 2026 (§11.2). While one child in the household room has the switch off, adults have no agent there either |
| Is Household an app or an area of settings? An app. Every member uses it to see who is here and what they may do, and an organizer uses it often | The user's, December 27, 2026, as this draft recommended |
| Is Home Lab in everyone's launcher? Yes: it is where a person sets up a phone. The operator's part shows only to operators | The user's, December 27, 2026, as this draft recommended |
| Should a member of `ADMIN` who is not in the household have any HOME access? No. Support is given on the operator's side, by backup and checks | The user's, December 27, 2026, as this draft recommended |
| May an organizer end another organizer's rights? Yes, told to both and in the history. No owner stands above the others | The user's, December 27, 2026, as this draft recommended |
| Does a child in two households have one Assist and link policy? Yes, set by the household that keeps the sign-in; the other sees it | The user's, December 27, 2026, as this draft recommended |
| Should there be hours or limits for a child's use? Not in HOME's core. Agree on it at home; a device's own controls exist | The user's, December 27, 2026, as this draft recommended |
| Can a household be made without the server's administrator? No at first: SetUp is theirs. Later a member may start one for another family on the same server | The user's, December 27, 2026, as this draft recommended |
| Which guest scenario comes first? A relative in one project with its room and folder | The user's, December 27, 2026, as this draft recommended |
| May a child open outside sites from a HOME page, such as a school link? Yes, after a page that shows where the link leads; an organizer can turn it off for a child | The user's, December 27, 2026, as this draft recommended |
| Is outside mail off for a child at the start? Yes, with one switch | The user's, December 27, 2026, as this draft recommended |
| Should children have outside address search in Maps? Same as others until HC-GEOCODER; it is off for everyone unless the operator turns it on | The user's, December 27, 2026, as this draft recommended |
| Should the scoped check live in the framework's `hasPermission` instead of Mantle's Access.js? No. The framework's own permissions (agents, backups, vaults) describe the account and must not change by household | The user's, December 27, 2026, as this draft recommended |
| An organizer's recent sign-in is asked for invitations, links, codes and organizer or money rights, not for app switches | The user's, December 27, 2026 (§3.5) |
| A child's records are embedded only on this server; an adult's agent may read what a child shared | The user's, December 27, 2026 (§11.2) |
| The administrator view is closed for each kind of record before HOME stores the first | The user's, December 27, 2026 (§3.8) |
| An organizer who is the household's only adult may take up the money when nobody holds it any more | The user's, December 28, 2026 (§1.2) |
| An administrator's REST calls keep every private record out, not a household's alone | The user's, December 28, 2026 (§3.8) |
| A person's own task made in HOME is kept from an administrator with no organization, as their own project is | The user's, December 31, 2026 (§3.8). Built with Projects (PP1, PP1b, PP2b) |
| Examples, fixtures and demo data use made-up people | The user's, December 27, 2026: Bob, Carol and Sam Jones |

## 19. Open

Nothing is open for slices 1 to 6. What the build finds is in [impl-core-apps.md](impl-core-apps.md).
