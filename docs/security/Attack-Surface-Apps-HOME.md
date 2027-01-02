# Attack surface: household applications (mr-home)

IronStone HOME and the household services of Mantle it calls. The controls every request passes are in mr-moqui's
[Attack-Surface-Web.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Web.md), and the row filters in
[Attack-Surface-Data.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Data.md#entity-authorization-and-row-filters). HOME adds no
REST root, one token route ([an invitation](#an-invitation)), whose three services of Mantle answer without a signed-in user, and none of its services
is remote.

## What opens an app

| Root | Group | Grant |
| --- | --- | --- |
| `/qapps/Today` | `HOME_USERS` | the same, for whoever is or was in a household; it opens with no household too |
| `/qapps/HomeCommons` | `HOME_COMMONS` | the same, for whom an organizer has turned the app on, a child and a guest too |
| `/qapps/HomeComms` | `HOME_COMMS` | the same |
| `/qapps/Media` | `HOME_MEDIA` | as Today, for a member or a child, not a guest; with `scan#MediaSource` and `move#MediaItems` for the work that goes on in the background |
| `/qapps/Chores` | `HOME_CHORES` | as Today, for a member or a child, and for a guest whom an organizer turns it on for |
| `/qapps/HomeAndAuto` | `HOME_AND_AUTO` | as Today, for a member, and for a child whom an organizer turns it on for, not a guest |
| `/qapps/HomeLab` | `HOME_LAB` | as Today, for a member or a child, not a guest |
| | `HOME_LAB_OPERATORS` | the same grant, for who looks after the server, in a household or in none |
| `/qapps/Household` | `HOME_HOUSEHOLD` | `AUTHZT_ALLOW`, `AUTHZA_ALL`, inherited, with `MANTLE_USER_ORG` and `MANTLE_PRIVATE_CONTACT` |
| `/qapps/Household/SetUp` alone | `ADMIN` | as Household, for `Household/SetUp.xml` and `ContextServices.get#HouseholdContext` |

A grant opens navigation: no root group holds a permission, `ADMIN` has a grant for the page that makes a household and no other, no group of BOSS
opens a root of HOME, and none of HOME's opens one of BOSS. Who runs the server opens HOME as somebody of a household, but for Home Lab,
which its operators open without one.

What a person may do in a household is a permission of theirs in that household (`mantle.party.OrganizationPermission`), which each
service asks for (`Access.js` of mr-mantle). A record of a household the person is not in is answered like one that is not there.

## Which household

`householdPartyId` of a request only chooses among the households the person is in now, read from their records
(`HouseholdContext.js`). One that is not theirs gives none, and the page asks. The rest of the request is in that household's mode, or in none,
so the row filters find that household's records alone. A write names the household its page was opened for, or is refused
(`required-on-write` of the root's parameter). Who is in several and chose none has the day of their own things alone in the tray and the terminal, in the
mode of no household, and only there a write under Today names none. A transition of an app that is off for the person there is refused, though another
household may have given them the app's group; the data of a screen (`actions`) is held by its services alone. What the service answers of permissions and apps is for showing and hiding.

## What a mounted screen leaves out

HOME's roots leave parts of the screens of BOSS and Comms out and rename others (`screen/Shared/MountPolicy.js`,
[Parts and words of a mounted screen](https://github.com/moqui/mr-moqui/blob/master/docs/ui/Qvt-Client.md#parts-and-words-of-a-mounted-screen)).
That is for showing and hiding alone: the map comes from the root and never from a request, and it neither gives nor refuses anything. What a person may
not have is refused by the service.

## Beside a business

A person may have both suites. A page of HOME asks HOME's providers alone, in the page's household (`ContextServices.enter#Provider`, as the pages choose
it), and BOSS's pages BOSS's: [The suite of a page](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Web.md#the-suite-of-a-page).
Where the app is off for the person in that household its providers have nothing, and refuse everybody. Whom a person may find, write to, call or
share a place on the map with is said by Today, which everybody of HOME has, so it holds for who has no Comms too (below).
A person of both sees and sets the topics of a suite's apps on that suite's pages alone (`store#TopicSetting`).

The App List offers Set up a household by the person's own grant of that page.

## Comms

- **Whom one may reach** (`CommsServices.check#Targets`, `Comms.js`, for `chat-target` and `call-target`): the people of the households one is in as a member or child, their guests
  with them; those one shares a room with, but not by a public room or one of a business's record; and for an adult the people of their own contacts who have an account here, and the
  chat accounts of the agents they may use (`AgentUse`; whether an agent may be in a room or a call the framework asks of everybody there). A guest,
  and who is in no household, reaches those of their rooms alone. A child is found by nobody through a contact, and finds nobody that way. A room shared with a child counts for that room alone where the two are kept apart. Between two households, and around a child, [trust](#trusted-households) decides. Everybody else is answered as somebody who does not
  exist, in the search of Comms and of the map, for a room, a call and a location share. On a page of a business's apps, for who has none of them that says whom they may reach,
  HOME refuses nobody: the page is as it is on a server with no HOME. An adult who keeps somebody's email address learns by the search whether it has an account here.
- **Rooms, mail and calls are the person's**, by their membership and accounts, in every household's page. No permission of a household opens another person's: an organizer is told of no room,
  message, mail or call they have no part in.
- **What a page hides its service refuses.** HOME mounts the framework's screens with what BOSS adds to them, and the mount's policy hides parts of them, which decides nothing. So
  Mantle asks in the services (`HouseholdComms.js`, `HouseholdShares.js`, `CommsHousehold.secas.xml`), in a request of HOME and in any other of who is here only at home: who lives here, works
  for no business and is in none of the groups of `mantle@household-staff-groups`.
- **No public room**, and no private one listed in Browse for everybody to ask into (`check#PublicRooms`): none is made, set, listed, searched or read there. A household's room is made one
  by no request, a business's neither.
- **No mailbox of a business.** It is not there for any service that lists, reads, joins, leaves or changes one, and none is made. One that a forum of a business opens is there
  for who is at home alone, outside HOME's pages.
- **Calls.** The settings and a transfer name the ring groups and queues one is in, and one's own schedules. A rule sends calls to nobody else, and to no person one may not call.
- **Text blocks** are shared with the household and no other group; one that was shared otherwise is offered to its owner alone. A rule of one's mail makes no record of a business.
- **Whiteboards changed lately.** `find#ChangedBoards` asks of each wiki space whether its boards are offered (`check#BoardSpace`, Mantle's `HouseholdPages.js`): in a request of HOME
  those of the household in use and of its people's rooms, in one of BOSS those of no household. It is a choice of what to offer, made before the limit; each board is then asked for by
  `get#WikiPageAccess`, as is one that is opened by its address.
- **What HOME leaves out of Calls** (the form for a number, links) is no refusal: the call and link services refuse by their own rules.
- **Invite somebody from outside**, beside a room's people, carries the room's key to the invitation and gives nothing. The invitation asks whether the room is theirs to moderate.
- **Meetings in 3D.** The page of a meeting names its notes and board to who may read them, in the household that they are of. A household's room, and one among its people, is no
  choice for the town's administrator and is refused if named (`MeetingAdmin.js`), one bound already stays.
- **Mail accounts.** One made or changed in a request of HOME is of one person: several people's, and a further person on one, are refused. Its mail goes on no record by itself
  (`ErfLinkedOnly`). Of who is here only at home no mail does, whoever made the account and when: that is asked as a mail is filed.
- **Records of a message.** The hooks answer for the household of the page, under its filters: a record is named to who may see it, a message is put on a contact, a task or an event and not
  on a person of the household, and becomes a task or an event of the person's own. The addresses and numbers for a mail and a call are those of the contacts, and of the household's
  people what they show there.

## Today

- **The day.** `get#TodayView` is Mantle's `get#UserTodayItems` under Today's root, in the household of the page: one's own work and the household's. The household's view leaves out
  what is anybody's own, and a guest has none. There is no parameter for another person. The sources are those of HOME's apps that are on for the person there
  (`Today.js` `sources`), read from the page's shell and never from the request; one that fails is named and the rest is shown.
- **What is done there** is a call of the owner's service in the person's own name, with authorization on: Mantle's for a task or an event, and `act#TodayItem` beside its today-source
  for another app's. The request gives a name of an action and the item, not a service, and where the action asks for them a person and a sentence. The list of people in the
  page is only for choosing: the owner's service asks again whether that person may be asked. A press has a key, so one that is sent again is done once.
- **Chores on it** are what `find#MyChores` gives the person, and each press is the service that the chore's card calls. Nobody is told there of a chore that somebody else has, and no adult of
  what a child did, left or put off.
- **Repairs on it** are those that the person was given, and what nobody has that is Now or that a care plan made due, each as `HouseholdRepairs.js` `read` gives it to that person and only where they may take it. Each press
  is the service of the repair's page with the revision that the day was read with. Nobody is told there of what somebody else has, and a guest or a person without the app has nothing of it, in the count neither.
- **The counts.** `TodayServices.get#ShellCounts` counts for somebody else only when authorization is off, as the push does. An app that is on for the person adds its own number
  (`count#TodayItems`), by the person's row and not by the page. The push names no household, so for a person in several
  it gives no number for the day, and the page asks. A child is given no number of what is late.
- **What is made.** `create#HomeTask` and `create#HomeEvent` make things in the household of the page or for oneself alone; a calendar that is asked for has to be among
  those the person may write to there, and a file goes where the drive's own service lets them. The line on Today makes a task that only its owner sees.
- **Links.** `/apps/Today/openRecord` opens a record by its type and id where the person may see it, and a link by which nothing opens says no more than that.
- **Photos** come from `/apps/userPhoto`, open to every signed-in account, which decides whose photo is shown to whom
  ([Photos by user](https://github.com/moqui/mr-boss/blob/master/docs/security/Attack-Surface-Apps-BOSS.md)).

## Commons

`/qapps/HomeCommons` mounts the Calendar, Contacts, Files, Notes, Knowledge, Tasks and Vault of BOSS, with the settings of calendars, contact books, devices and the vault key, and with their transitions. A request of it is in the household's mode, so the services below answer by the household's
rules and not by what the person may do at work. BOSS's own pages answer a business as before ([Attack-Surface-Apps-BOSS.md](https://github.com/moqui/mr-boss/blob/master/docs/security/Attack-Surface-Apps-BOSS.md)).

- **Tasks.** `get#TaskAccess` decides every read and write ([a household's task](https://github.com/moqui/mr-mantle/blob/master/docs/Upgrading.md#tasks-of-a-household-and-a-change-of-status-taken-back-december-2026)).
  The people a task is offered to are those of the household and no account of the server. A guest sees and writes the comments of the tasks they are on, and no other. A task that is not there,
  somebody's private one and another household's have one answer, which has no id. The parts of projects, requests and recorded time are refused by their services.
- **Notes and pages.** A request knows the household's space and the person's own notes; a space of a business, of another household or that all of the server may read is not there, an administrator's too
  (`HouseholdPages.js`). Nobody of the household opens another's note, a child's included. Sharing one makes a copy as a page (`Notes/shareNote`), and the note stays its writer's. A guest has no
  page of the household. Importing makes a page only where the person may add one, and pictures and downloads come through the same check. They are not encrypted: who runs the server can read them, and the choice of where a new page goes says so.
- **Contacts.** The list has the household's people, whose email, phone and birthday are there as each shares them (`PersonPrivacy.js`), the contacts that the household shares, and the person's own, which nobody else
  sees. A guest finds themself and their own. The directory, roles, employees, consent and requests of a business are not answered. Shared contacts are changed, imported, merged and deleted by `HOUSEHOLD_CONTACTS_EDIT`;
  nobody changes another person of the household there. A contact's page has the notes, history and files of the household's contacts and of one's own, and the messages that the reader takes part in. A page of somebody of
  the household, one's own too, has none of these, and its calendar has only events that the reader may open: `get#RecordLinkInfo` (`withRecords`), `get#RecordTimeline`, the note and file services and the exports ask
  `HouseholdContacts.js` `keepsRecords`. `Contacts/contactShare` copies names, birthday and ways to reach a contact of one's own to the household's, and no note written about it. One's own contact is not merged into a shared one.
- **What a relationship is.** A label that gives nobody anything: Contact, Friend, Spouse or Child, between two that the person sees. A business's request finds none that leads to or from a contact of a household.

- **The calendar.** The calendars that take events are the person's own and the household's; an event is not put in a business's or another household's from there, by the forms, an import or a copy (`CalendarChoices.js`). An event that is not there and one that
  the person may not see have one answer, without an id. The forms say who sees an event of a calendar before it is saved, and "everyone" is no choice, as it would be everyone on the server. Rooms, equipment and the
  projected calendars of a business are not answered.
- **Files.** A request knows the household's drive, the person's own files, a shared drive that only people of the household are on, and what they shared with the person. One's own shared drive stays
  when somebody on it has left, so that they can be taken off it. The drive of the records, mirrors, drives
  kept in git, a business's and another household's are not there, for an administrator either (mr-mantle's `HouseholdFiles.js`, by which `get#DriveAccess` answers every service of the files). A guest has no drive of their
  own there, and finds what was shared with them. Previews, downloads and uploads name the household of their page. A new drive is a plain folder; a holder of
  `DATABASE_ADMIN` alone is also shown **Add a directory**, a drive on a directory of the server, which the framework's `create#Drive` asks for itself. The files of a
  household's record are read by the record, a picture and a PDF in the page; their versions, which are read from the drive of the records, are not there.
- **Sharing.** With somebody of the household or with all of it, and nobody else (`HouseholdShares.js`). The people search of these pages finds the people of the household and its guests, and nobody to a guest.
- **Search.** `Today/Search` and the palette of the header find by the rules of mr-mantle's `search/HomeSearch.js`: people and contacts, tasks, events and pages, with no other kind of record. For who lives in the household: its people, the contacts it shares, its tasks,
  the events of its calendar, its pages, and the person's own of each. A guest finds what is their own or names them. The index is asked with that as its filter, and each hit is then read again and asked of the record's own rule, so a business's thing, another household's or another person's
  private one is no hit, no suggestion and in no count. A person of the household is found by their name alone, and nothing else of their document is answered: an address or a number that they told nobody at home finds nobody. Files come from the drives of the request.
  In a business's request no page of a household, no event in its calendar and no file of its drive is found, by who belongs to both either.
- **Links that open without an account**, to a file or a calendar, are given by who has `HOUSEHOLD_LINK_SHARE` in the household, after a [recent sign-in](https://github.com/moqui/mr-moqui/blob/master/docs/security/Recent-Auth.md#a-household). So are links
  into a call or a chat room and to a live location, a later end of that, and the address of a room's link, in a household's request, and into a household's room in any request (mr-mantle's `LinkHousehold.secas.xml`). A member has the permission from the start, a guest never, and
  for a child the policy of the account counts ([What a child is allowed](#what-a-child-is-allowed)). Of the household's files only an organizer gives one. A link that is there goes on until somebody ends it ([Shared outside](#what-is-shared-outside-and-what-a-guest-reaches)). What a visitor may do with one is in mr-moqui's
  [Attack-Surface-Web.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Web.md).
- **Devices.** `HomeCommons/Settings/Sync` makes the app passwords of the framework, after a recent sign-in. One opens the calendars, contacts and files of the person's whole account, those of their work too, by CalDAV, CardDAV and
  WebDAV: it is of no household.
- **Vault.** `HomeCommons/Vault` and `HomeCommons/Settings/VaultKey` are for who has `HOUSEHOLD_VAULT_USE` in the household: a member from the start, a child when an organizer gives it, a guest never. The
  menu, the pages' `setup`, the search of people to share with, the names on a vault and the tab of private contacts under Contacts all ask for it (`VaultAccess.js`). A vault is shared with the members and children of the
  household, not its guests; a name is given only for who is on the person's own vault records, as at work. No organizer opens a child's vault, and helping a child sign in does not open it: the vault's passphrase is needed
  apart, and the server does not have it. The pages have the vault screens' own script policy ([Vaults](https://github.com/moqui/mr-moqui/blob/master/docs/security/Vaults.md)).
  The capability is of HOME's pages alone. The framework's `/rest/s1/vault`, which `moqui vault` and the native apps use too, is open to every account for its own vaults and knows no household, so an
  account without the capability can keep a vault there, and what was made stays when the capability is taken away. It gives nobody anything of another person's vault.

**Maps.** The dialog `HomeCommons/LocalMap` calls Mantle's adapters as the signed-in person, in the household in use. A contact's address is
read by who its page shows it to and the event's place by who sees the event; a place is chosen by who has `PARTY_LOCATION_EDIT` there (an
organizer and a member) and, for an event, may change it. The framework's Maps (`MAPS_USERS`) is under no root of HOME, so it is in no household:
the dialog passes it the place and not the record, the layers of a business have nothing of a household, for an administrator either, and a
saved view that somebody of a household shares is listed for who lives with them or works where they do. HOME's map profile is a choice only of
who is in a household. A location is shared with the
household's own group, and with none that opens an app, as those have the people of every household. Nobody in a household has
`MAPS_OUTSIDE_SEARCH` by it, so what they search for is sent to no service outside.

## Media

Its pages are Home, Photos with one photo at its address, the photos on a map, Albums with one album at its address, the page that shares (`Share`), Music with an album and a playlist at theirs, Now playing, Videos with a video at its address and the page that plays it, Books with a book, a shelf and the reader at theirs, those of the libraries (Libraries with the steps that make one, a library with its folders and problems), and Settings. A page writes through a service of Mantle, which asks the right itself.

- **One rule.** `MediaAccess.js` of mr-mantle says what a person may do with a library, an album, an item or a file: their own, and what a share gives them or the household in use. The row filters,
  the services, the address below and `get#DriveAccess` all ask it. An organizer has nothing of another person's library for being one, nor has who runs the server: the data tools of an administrator refuse every entity of Media (`generic-access`), and the drive of a library does not have its name. They do have the names of files that are kept in the database (`DbResource`), those of a library as any others. Who can read the server's disks and database by themself can read them there. What somebody read, played, rated or marked is found by
  them alone, and is in no audit log. A share of one item, and an item in an album, count while who shared it or put it there may contribute to its library. A household's things are for who
  has a place there now, a guest to see alone.
- **What a page of a library says.** Who sees it alone is told its name, kind and count of items, and what they may do. Its folders, their state and paths are for who adds to it, and who can see it, with what else
  opens its files, for who manages it. Problems opens for who manages it. Taken out and trash opens for who adds to it, who sees there only what they added, unless they manage it. A press on either acts on the file that the page showed, or not at all. A library that is not theirs is answered like one that is not there. A child makes libraries of their own.
- **Photos.** The months with their counts, the filters and the photos on Home are of what the person sees, by one condition of the same rule in the find (`MediaScope.js`), and nothing says that there are others. The address of one photo, `/qapps/Media/Photos/View?mediaItemId=`, opens it for who may see it and says
  the same of one that is not there, one that was removed and one that is not theirs. Its library and who added it are told to who sees that library, its path in the storage and who else can see it only to who adds to that library, and where it was taken as below. The filter by who added something knows of those libraries alone too. What is done with many photos is done with all of them or refused: the page asks before which of them the person may change. What is taken away has to be as the page showed it, and an Undo leaves what somebody else changed since, with how many. It gives back only what the person may still change.
- **Adding photos** goes through the framework's uploads. The page names a library and never a folder; `target#MediaUpload` asks at the start and again before the file is put in its place whether the person adds to that library, takes photos and videos alone by their names, and replaces nothing. The parts come to an address that names no household, so the
  library is then looked for in all households of the person. That the library had the same file is told of that library alone, and of one that was removed only to who may put it back.
- **Music.** Albums, songs, artists, genres and their counts are of what the person sees, by the same condition. An album or a playlist that is not theirs is answered like one that is not there, and a song that was shared alone names no album. The player asks `/apps/Media/Music/playSource` before each song, so a share that
  ended ends the queue there. **A playlist** is a collection as an album is (below): to put a song into one that is shared shares the song with who has it, while who put it there may add to its library, and the page says before who hears it. Each person sees and counts in it the songs that they may hear. A file of a playlist that is imported opens no path: its lines are compared with the songs that the person sees, one that may be another song is asked about, and one that was not found is said to be so in the words of the file,
  whether there is none or it is not theirs. An exported one has the paths in a library only for who adds to it. What the files say of themselves (titles, names, chapters) is shown as text, and their covers are drawn anew.
- **Videos.** Films, series, episodes, home videos, what the person goes on with and their counts are of what the person sees, by the same condition. A series has the episodes that they see and says nothing of others, nor is one named as the next. The player asks `/apps/Media/Videos/playSource` before each
  video, so a share that ended ends it there. Versions, subtitles, chapters and their pictures have the access of the film they are of. Names, titles, chapters and subtitles come from files and are shown as text; subtitles reach the browser as WebVTT that the server wrote anew, with bold, italic, underline and positions alone.
  A place in a video is the person's own (below). A converted copy is made once for all who ask, one at a time by default, and broken off when nobody waits; only who manages the library keeps one as a file (`keep#VideoVersion`), in a folder that Media may write to.
  What is said in a video is written down (`transcribe`, a job of the framework's `transcribe#File`) and given to Assist only from a library of the person's own or of a household whose member they are, with the right to its original, asked again as the job runs: never through a
  share, nor for a child or a guest of the household. The text is the requester's alone, does not come to the browser, and goes with the job after some days unless they save it.
- **Books.** Books, authors, series and their counts are of what the person sees, by the same condition; a book or a shelf that is not theirs is answered like one that is not there. The reader has an EPUB by its parts from
  `/apps/mediaBook?mediaFileId=&revision=&part=` (`package`, `member` with `memberPath`, or `search` with `query`), of no app as `/apps/mediaFile` is, for a signed-in user alone: `MediaBookServices` asks the rule above at each request, another revision is 409, and what is not
  there, not theirs or not a file of the book is 404. A page of a book comes cleaned, without scripts, forms and addresses outside, and is shown in a frame of no origin that may ask for nothing
  ([Books](https://github.com/moqui/mr-moqui/blob/master/docs/interfaces/Books.md)). A PDF comes by ranges from `/apps/mediaFile`. Who may not save the files gets no whole EPUB and no whole PDF at an address, and of a PDF ranges of 4 MB at the most, with no `If-Range`. That
  keeps the offer to save away from them and not the words: whoever reads a book can copy what they read. A shelf is a collection as an album is (below).
  Opened at its own address a page of a book has no origin and runs no script (`sandbox`), and nothing of the answer is kept by the browser. A note or a highlight that the server has not taken yet waits in the browser, sealed as
  drafts are, until it is sent or the person signs out.
  Stars, favorites, bookmarks, highlights and notes are the person's alone, as their place is, and an agent for them is told none, and the file of them (`export#BookNotes`) is made for who is signed in and takes nobody else's name. How the reader looks is kept in the browser.
- **Folders to choose from** are read one level at a time: in a drive that the person manages in Files, or below the folder of an offer to the household, for who may connect it (`MEDIA_SOURCE_USE`).
- **Where the files are.** A folder that somebody connected to a library is opened by the library's shares while who connected it owns its drive or may edit there, as with a share in Files, and lives in the household when the library is the household's, and storage that was offered to the household
  while the offer is in effect. From then nobody has its files by the library, at any address, and who manages the library alone finds its items.
- **What a find has.** Who only sees a library finds its items, and the creators, series and tags of those. Files and sources, with their paths and messages, are for who contributes to it. A sharing service
  tells a contributor of the people of the household, and of others only that there are some.
- **The address of a file**, `/apps/mediaFile?mediaFileId=&revision=` (`screen-extend/webroot/screen/webroot/apps.xml`), is of no app, so no app's grant covers it: a signed-in user alone is answered, and
  `MediaItemServices.open#MediaFile` says at each request, a request for a part too, what is theirs in any household of theirs. What is not there, what is not theirs and what they may not have in that form are all 404. Another revision than
  the file has is 409, and only for who may see it, also when the file was changed in its storage and not yet scanned. `size` (320, 960 or 2048) asks for a smaller picture; one whose turn has not come is 503, to be asked for again. `playable=true` asks for a copy of a sound or a film that browsers play, which the first who asks has made (503 until then, 404 where none can be made). That of a film is one for all, made of the copy without the place; who may see the place has one of the file itself where there is no such copy. That of a sound is of the copy without the place for who is not to see that. While a film is converted the header `Media-Progress` says how far it is. `subtitles=true` of a subtitle file, or `track` of a film, answers subtitles as WebVTT, and `chapter` a picture of a chapter, each to who may play the film. The original of a photo and `download=true` take the right to download; sound and films are played
  from the original without it, so that right does not keep anybody from the bytes of what they may play. Books are read by their parts (above).
- **Where a photo was taken.** Who is not to see it is sent a copy without metadata, and nothing when none can be made. So with a video and a sound: the media helper copies its
  picture and sound without the rest and reads the copy again ([A copy without metadata](https://github.com/moqui/mr-moqui/blob/master/docs/interfaces/Media-Helper.md#a-copy-without-metadata)). Until it is there the answer is 503, and
  404 with `NO_COPY_WITHOUT_PLACE` where none can be made, only for who may play the file. What is seen and heard, and the file's name, are as they were, and so are the title, artist, album and track of music, which the catalog shows anyway.
  Of a trimmed film the copy keeps the picture from the last whole one before the start on, often up to 5 seconds or more, and up to 0.1 second of the sound, marked as not shown.
  Subtitles and other text go to them only in a library of films, music or books; in one of photos or of everything they come from a camera or a drone, and are not sent. **A PDF and an EPUB are sent as they are**: they may name an author, a program and dates, and their pictures may have
  metadata of their own, a place too, so who does not share places does not put a PDF of their own photos in a library.
  The place itself is a record of its own (`MediaItemPlace`), which no find of a user has and `MediaItemServices.get#MediaPlaces` answers to who may see it.
- **The revision in the address**, and the `ETag`, of a file on a disk are an HMAC by a key of the server of its size and the times it was changed, or in the address a digest of its content, not these. Where files of one size and time swap names the file at a path is not sent as the one it was, until a scan has told which is which. FAT, and FUSE and SMB on Linux, do not say that, so there only another size or time is noticed before a scan, which tells such files apart by their first and last 64 KiB: until then who one of two such files is shared with may be sent the other. Copies made of a file (to play, or without its place) are kept under its content and not its path, and sent after the access check of the file that is asked for.
- **What stays in a browser.** An answer is kept by the browser it went to for up to `resource-facade@pinned-max-age`, also when the share ended meanwhile; the next request to the server is refused. The titles of added photos that a library had already are kept in the browser, sealed as unsent text is, until the person says what becomes of them; a sign-out removes them. A page served over plain http cannot seal them, and keeps the ids for its tab, with no title.
- **The same file in Files, WebDAV and SFTP.** These send the original, so a share opens a file at its path there only when it gives the download and the place. It gives sight of that file and its versions, and nothing of its folder,
  the drive or a clone. A drive made for a household's library has no owner and no members, so no list of drives has it.
- **Sharing** is in a household's request, with its people or all of it, also where a service shares with authorization disabled. With a guest, or by one, it takes `MEDIA_SHARE_OUTSIDE`. Whoever shares names nobody they could not share a file with.
  Somebody else's own library, or one item of it, goes to who does not live with its owner only while the owner may share outside, refused as it is shared and asked again as it is read.
  A household that a child's trusts ([Trusted households](#trusted-households)) is asked for in these rules of a child, each time: its people's shares open for a child without Media, its people see what is the child's own (their personal library, its items and their albums), and the child shares that with
  a guest who lives there without that permission. Of the household's library, or of anybody else's, a child's word opens nothing to a guest. A share that a child made with a guest opens while the child may share
  outside, or while the trust lasts, so it is closed at the next request when neither holds, and stays in the list of the thing's shares.
  A guest is invited to a library or an album (`party/HouseholdInvited.js`) by who manages it and has that permission, asked again as it is given; they see it, without the originals and without places.
  The page that shares names the people of the household, and its guests only to who may share with one.
- **What was shared**, `/qapps/Today/MediaOpen` (and hidden under the other roots of HOME), is for whoever opens Today, a guest too, who has no Media: the list of what was shared with them here, and each library, album, playlist
  and photo by its id. It grants nothing: every read asks the rule above, and a share that ended, a thing that is gone and an id that was guessed have one answer. A photo in it says neither library, path nor who else sees it. A playlist and a library of music open there in the pages of Music, a film and a library of videos in those of Videos, and a book, a shelf and a library of books in those of Books with the reader, which show what the person sees and nothing beside it.
- **Albums, playlists and shelves** are their owner's. Who has one by a share sees in it what the person who put it there may share. With a guest in it, or by a guest, adding takes `MEDIA_SHARE_OUTSIDE`. A guest sees by it what is there of who may share outside, asked as it is read, so a child's photos stay hidden from the guests of others, and the page that shares says whose photos a guest has and whose stay hidden. A child for whom Media is off at home has nothing that another household shares with them as its guest, nor what a guest of their household shares of their own, and who shares and does not live with them is told only that the child's own household decides. A share of an album gives files and places only of what its sharer may show, and the page says of how many. Who adds to an album is told by name who has it, and of people they do not know only that there are some.
  What is taken out is put back by the server's own record of who had put it there, which no request names. An album that was deleted is closed to everybody at once, and its owner alone can have it back, for 30 days.
- **Where a person is** in a video, an audiobook or a book, their bookmarks and what they finished are theirs alone (`MediaProgressServices`, by the current user in each service and in the row filters). No page of Media, Household or Home Lab says anything of it about somebody else, a child neither: no title, count, notice or search, and no line in the audit log. An agent
  that works for the person, or reads a page as them, is told nothing. `/apps/Media/place` takes the place that the player or a reader posts, for what the person sees at that moment, and answers what they do not see with nothing. Who loses access keeps their rows and is told neither title, place nor words of the book, until they have it again. Of what is removed for good their place alone is kept, for a year, with a digest in place of what it was, and is theirs again when the same is added and they open it. Settings of Media forgets all of it at once. A place that
  was not sent for want of a connection waits in the browser, sealed as drafts are, until it is sent or the person signs out. Who can read the server's database can read these rows, and Media's Settings say so.
- **An audiobook** (`Media/Books/Listen`, in the page of its book and in Now playing, also for a guest or a child in `Today/MediaOpen`) is opened, played and marked by `ironstone.home.AudiobookServices`, which ask Media's own services for each: who does not see the book is answered as for one that is not there. A note that is not saved yet waits in the browser as other drafts do, and a sign-out asks first. To say that an album is a book, or a book is music (`Media/Libraries/AudiobookTurn`), takes managing its library; the page says how many playlists and shelves it changes, how many shares of single songs show nothing then, and how many people have bookmarks or notes in the book, which go after a day; other people's too, and not whose.
- **Search and the map.** Media in the palette and in Search (`search#Media`, and the finds of Music, Videos and Books for a few songs, albums, artists, films, series, authors and books by title) and the photos of a map (`find#PhotoPlaces`, the layer `HOME_PHOTOS`) have the rule in the find, so no count or "more" tells of anything else. The map has a photo only for who may see its place. What a map asks of other servers is that of the household's map profile;
  the places of photos are not sent there, though a basemap of another server is told which area is looked at.
- **The notice of a share** (`MediaShared`) has ids, and says neither what was shared nor its name, as a lock screen shows it to whoever is near.
- **When a place ends** (`media/MediaPeople.js`, by `follow#HouseholdPeople`, in the transaction of the end): what the household's libraries gave the person, by a share of the library or of one item, the items of these
  that they shared, the shares of their own libraries and albums with the whole household, and what its people shared with them by name, as with files. Their albums are of the household no more, and what they put into the albums of others is there by the album's owner, if both may add to its library, or not at all. A folder they connected from a drive of their own is disconnected. Each next request,
  at `/apps/mediaFile`, in Files, WebDAV and SFTP, is refused. A download or a film that is being sent goes on to the end of that one answer, and a file that is open over SFTP until it is closed.
  A library that no member manages any more gets an organizer as its manager, at once or that night. A child does not count, and the last member's share can neither be ended nor lowered by hand.
  Whoever moves many items is asked for the right again before each.
- **Who is told what.** An organizer is told that a guest has something in a library of the household, and what it is only where they see it themselves; of an album or a library of a person's own nobody but them and who shared it. Before somebody leaves, they alone are told which folders of theirs are in the
  household's libraries (`find#LeavingFolders`) and which albums of theirs it is shown (`find#LeavingAlbums`), and may leave copies. Who manages a library reads on its page who took a folder along and until when its items are kept, and no name of a file. The notice
  of it has ids and no name of a person or a library, as the records of notices are read by administrators.
- **Children.** An organizer sees and sets whether a child has the app and what they may do in the household's libraries. Whether a child has a library, what is in it and what they read, hear or watch is answered to no adult.

## Chores

`/qapps/Chores` has My chores, the page of one chore and its form. Every read and press is Mantle's `ChoreServices`, by the permissions `CHORE_VIEW`, `CHORE_DO`, `CHORE_EDIT` and
`CHORE_ACCEPT` in the household of the page, which come and end with the app. A card has the buttons that the service said this person may press, and the service asks again at each press.

- **A guest** holds `CHORE_DO` alone: they see the chores that name them, with the name of a place or thing and no link, and of the people the ones on those chores. Any other chore is answered
  like one that is not there.
- **A child** adds a chore for themself or for anyone, changes one that only they are on, and names nobody else. Nothing tells an adult what a child did, skipped or left.
- **Files.** `Chores/RecordFiles` answers for a chore alone, whose files those read who see it and those change who change it (`create#ChoreContent`, `check#ChoreEditable`). The root (`RecordPanels.js`) has a list of the
  requests that it lets through, each for a chore, and refuses any other by its name, whatever is sent with it, before the panel runs: so also those for one's drives (`pickerData`, `pickerFolder`,
  `pickerSearch`, `addFromFiles`), whose files are Commons'. Chores alone is no way to a file of anything else.
- **The map.** `Chores/LocalMap` answers for a place or a thing, and only for who holds `MAINTENANCE_RESOURCE_VIEW` here.
- **Links.** A chore, and one time of it, open at `ChoreDetail` for who sees the chore; for anybody else the link is plain text.
- **A press** carries a key of its own (`operationKey`), so one that comes twice is done once. One that waited in the page for a network says when it was pressed, which the service takes only between
  the making of that time and now.

## Home & Auto

`/qapps/HomeAndAuto` has the household's places, belongings and vehicles: a start page, the tree of homes and rooms, one place, the list of belongings and of boxes, the vehicles, one of each, and the app's settings. Every read and change is Mantle's `PlaceServices` and `BelongingServices`, or
`HomeAutoServices` for the contacts, by `MAINTENANCE_RESOURCE_VIEW` to read and also `FACILITY_EDIT` to change, held in the household of the page, which must be the place's. A place of
another household is answered like one that is not there.

- **A child** who has the app sees places, belongings, the notes on where the water and the power are turned off and who to call. `FACILITY_EDIT` is not to be had by a child or a guest, and a guest has no
  part of the app. Chores alone opens nothing here, and its tab on a place is there for who has Chores.
- **The map.** `HomeAndAuto/LocalMap` answers for a place or a thing, as in Chores, and only for who holds `MAINTENANCE_RESOURCE_VIEW` here. Where a place is, is chosen with `FACILITY_EDIT`, and a thing with
  `MAINTENANCE_RESOURCE_EDIT`; Mantle's adapters ask again at each save, with the household held. The area of a postal code is shown as that and refused as the place. The layers Places and Belongings of Maps are listed for everybody
  who has HOME's map profile and have for each person what their households have there, nothing for a guest and nothing of a business. As installed nothing of it asks
  anything outside. Once an administrator turns on an outside map provider, the browser of who opens the dialog or a map loads that provider's tiles for the area shown, which is where the home is: the provider then sees the area and,
  unless the server asks for the tiles in place of the browser, the person's address on the network.
- **Found by words.** `search#Found`, for the palette and Search, has the names of places, boxes and things, and serial and box numbers, of the household in use for who has the app and `MAINTENANCE_RESOURCE_VIEW` there. It says nothing of a
  price or a note, and looks for no word in them. What has left, a closed place and a box that has ended are not found there. The index of records gives a household's to nobody.
  Repairs are found by what is wrong, by the thing or the place and by number, by `search#Repairs`, which looks through what the person's own list of repairs has and nothing else: who sees no repair but their own learns of no other, by a count neither.
- **Repairs of who left** are under Needs someone (`find#UnassignedRepairs`) for who holds `HOUSEHOLD_MEMBER_MANAGE` and may also see and give repairs. Who leaves or becomes a guest has none from then on, and a page that was open before is refused.
- **Links.** A place, a thing and a box open from a stored link, a notice or the map in the household they are of, for who sees them there; for anybody else there is no link.
- **Who to call.** `store#PlaceContact` takes a contact of the household's shared book and no other: not somebody's own, not a person of the household, and not one of elsewhere. One that the household shares
  no more is left out when the place is read. The choice offers names alone.
- **Files.** `HomeAndAuto/RecordFiles` answers for a place, a thing and a box alone, by the same list of requests as in Chores. Who sees one reads its files, and who may change it adds and removes them.
- **Belongings** are changed with `MAINTENANCE_RESOURCE_EDIT`, which a child has only where an organizer gives it, and a guest never. What one cost is read, filtered, exported as CSV and written by who holds `HOUSEHOLD_VALUE_VIEW` alone. For anybody else the
  services leave it out, its changes in the history too.
- **Photos.** `HomeAndAuto/Belongings/photo` sends a photo of a thing or a box that the household of the page has, made smaller and as an image, for who sees it. What is uploaded goes the way of every file of a
  record, and is refused when it is no picture.
- **Scans and choices.** A code that is scanned or typed is looked up among the household's own things and boxes, and nothing is asked outside. `Belongings/choices` and `Chores/ChoreForm/resources` answer 30 rows
  at most, and none to who lacks `MAINTENANCE_RESOURCE_VIEW`.
- **Take back** deletes a thing for good: for who added it, within a day, and while nothing else names it and nobody else has changed it or added a file.
- **The place or thing of a chore** is chosen with `MAINTENANCE_RESOURCE_VIEW`, asked in `store#Chore`. With Chores alone a person reads their names on the chore, without their ids, and keeps them.
- **Vehicles** are belongings, read and changed by the same two permissions in the household of the page: their readings, fuel, papers, plate, VIN and who drives them. `Vehicles/asks`, which a form asks as
  somebody types a reading, needs the right to write one and writes nothing. `Vehicles/contacts` offers the names of the contacts that the household shares to who may change a paper, and nothing to anybody else.
- **Papers that end soon.** Today, the start page and Vehicles tell of one only to who holds `MAINTENANCE_RESOURCE_VIEW`. Driving the vehicle gives no right: a driver without it is told nothing, and those who may change belongings are told instead.
  The link on Today names the paper and the revision it was read at, and opens no form for one that was renewed, ended or taken away since. For one that was
  changed since, the form opens with what the paper says now, and says that somebody changed it. A form that was opened to add something is never a change of a record that an address names.
- **Files of fuel and readings** (CSV) have what the page shows the person and no more. A cell that a spreadsheet would read as a formula is written as text, by the framework's rule for every list.
- **Settings of the app** (`get#`, `store#Settings`, entity `ironstone.home.HomeAutoSettings`) are for `MAINTENANCE_SETTINGS_EDIT`. Who looks at chores by default must be somebody who may, and it gives them no right. What is set shows
  to others only in what it does.
- **The set-up.** `setUp#Household` makes the first home and the household's `MaintenancePolicy` row as an organizer's household first has the app. It is for no business, runs only inside the server, and a
  failure of it leaves the app off.
- **Two people at once.** A change carries the revision that its page read, and is refused when somebody changed the place since.

## An invitation

`/h/<token>` (`screen/JoinHousehold.xml`, mr-mantle's `party/HouseholdInvitations.js`) is the page of an invitation to a household. Its
token is a [credential](https://github.com/moqui/mr-moqui/blob/master/docs/security/Credentials.md): 43 random characters, kept as a digest,
for one use and seven days, a child's one day.

- **Who invites.** `HOUSEHOLD_MEMBER_MANAGE` in the household, and for guests `HOUSEHOLD_GUEST_INVITE`, which sees and ends its own
  invitations alone. The inviter may give every permission the invitation starts with, and has signed in lately. That is what they hold, and for who
  organizes also what their own starting bundle lists, which they may turn on for themself; the money keeps its own rule. For a household
  that nobody was ever in, who runs the server invites its first organizer, and after that nobody.
- **What is asked again.** At each opening of the page and as it is accepted: the inviter's account is not closed (a lock after
  failed sign-ins does not count), they are still there and may still give all of it as the bundle is now, and the household is in use.
  One for a person who is there already is over when their kind or bundle there has changed. So an organizer's rights and the money go
  no further than who gives them has them on that day.
- **What a guest is invited to** (`party/HouseholdInvited.js`). Only what the inviter owns or manages, by the answer of the service that owns it, in the
  household's request: a room they moderate that only people of the household are in, a drive they manage or something in it, a calendar they manage,
  an event they may change, an open task of the household. Anything else is refused as one that is not there. The household's drive is never
  given as a whole. Once the guest is in, each thing is given in a login of the inviter and asked again then, so nobody passes on what they lost since. The
  page names only what would still be given, and the list of invitations names a thing to who could give it alone. Another organizer who makes the link anew is who invites from then
  on: what they may not give is not given, and the list and the link say so. To be a guest gives nothing of the household by itself.
- **What the page says.** A link that is used, ended, run out, replaced, unknown or no longer given answers one sentence, the
  same for all. That it was accepted is told to the account and the session that accepted alone. It does not tell whether an address or a person has an account: an address
  that another account has is left out of the new one, and the page says before that this is so. A username that is taken is
  told, as on every page that makes an account; `household-join` (`POST /h/*/*`, ten a minute) limits the tries of a client.
- **What it makes.** One account, by the framework's rules for usernames and passwords, for the person invited, with no address where
  none was given. Nobody is signed in by it. An address counts as the one it was mailed to only while the link was not shown.
- **Whoever has the link may use it.** It is handed over to somebody the household knows and binds no account: an account
  that accepts is seen by name among the household's people, and an organizer ends its place.
- **A child of two households.** The household that made a child's account keeps the sign-in. When the child accepts another
  household's invitation, an organizer of the first agrees before anything is given (seven days).

## Setting up a household

`/qapps/Household/SetUp` makes a household for who runs the server (`Access.js` `serverAdmin`), after a recent sign-in, with themself or
somebody they invite as its first organizer. While it waits for that person they may invite again or end the invitation. Once
somebody is in it, who runs the server has no more say in it than their own place gives. The first organizer goes on there: what the household shares
(its drive, calendar, contact book, chat room and pages) is made as them, for the household's people alone.

## What a child is allowed

A child's account is a guarded one of the framework ([Guarded accounts](https://github.com/moqui/mr-moqui/blob/master/docs/ai/Guarded-Accounts.md#what-it-is-allowed)). Its policy, one for the account in
every household and at work, is set by `ChildAccountServices.store#ChildSwitch` alone (`ChildAccount.js`), from MemberDetail:

- **Who sets it.** `HOUSEHOLD_ACCESS_MANAGE` in the household that keeps the child's sign-in, for a child who is there now, never for oneself. An organizer of the child's other household and the child read the
  switches, and nobody else is answered any. When the sign-in passes on, the policy stays and the next household's organizers set it.
- **With no household that keeps the sign-in.** As the last one goes, what was allowed goes off and nothing goes on (`AccountPolicyServices.withdraw#Allowances`). An organizer of any household of the child may turn a switch off, and nobody turns one on.
- **An organizer with a guarded account**, a child of another household, sets none.
- **Recent sign-in.** Asked for turning one on, and not for turning one off.
- **Links** are the policy's `allowLinks` and `HOUSEHOLD_LINK_SHARE` in that household by one switch, so only an organizer who may give out links allows them. The policy decides.
- **The child is told** of each change, by whom and what it means, in the application.
- **What stays.** Links and mail accounts that were made while they were allowed go on when a switch goes off. The page says so, and that the child ends the links; it does not tell the organizer whether there are any.
- **Outside sites** are the links on HOME's own pages. The child's browser is not controlled, and the switch says so.

## Trusted households

A household's organizers name others that it trusts in `Household/Settings` (Mantle's `HouseholdServices` `add#` and `end#TrustedHousehold`, `TrustedHouseholds.js`).

- **Who.** `HOUSEHOLD_ACCESS_MANAGE` in that household, asked by the service, and a recent sign-in to add one, as turning a child's switch on; ending one asks for none. The other people of the household read which are trusted; a guest does not.
- **It is no way to learn which households there are.** Offered are those that a guest of the household lives in, those where one of its people is a guest, and those whose invitation of a child, whose sign-in this household keeps, waits for its organizer. Any other id is refused as one that does not exist, after the same reads. A
  household's own name is shown only where somebody who lives here is or was in it, or where that invitation gave it, and else it is called by the guest: one who is a guest here and has moved is said to have lived there before. That a trusted household was closed is said to the people of the one that trusts it.
- **What it gives.** Nothing by itself: no place, no sight of people or things. Each rule that asks for it says what it opens, in the one direction but for the first below, and asks as something is read, so an end counts at the next request.
  - *Finding people* (Mantle's `HouseholdReach.js` `reachOf`, asked by `CommsServices.check#Targets`): where two households trust each other, all who live in the two find, write to and call each other, children too. Where one trusts alone,
    a child of it who is a guest there and the people who live there do, and for nobody else anything changes. Without it such a child and they have each other in the rooms with others that they share, each for itself alone: it opens no other room, no conversation of two and no call. A
    room whose only people are such two stays to be read by both, and nobody writes, reacts or starts or joins a call in it as long as they are kept apart (`HouseholdComms.js` `settleRoom`, after `get#RoomAccess`). It is every room that takes in only whom a member adds: a direct one, a private one, also once a third has left, and one of a type that an application adds.
    An agent, a device and a closed account are no third person; with a third person in it, it goes on as others do. A household's own room, whose people are the household's, a public one, and the room of a record (a file, an event) go by their own rules. It is asked at each message and each joining of a call, so a call that is going on is not cut off. Somebody there who is also a guest of the child's household is a guest as the others: the child may write to them first, and they answer there. A guest with a child's account who has no home on this server is a child whom nobody's trust covers.
  - *What is shared with such a child by name* (`apartFrom`): files, folders, drives, calendars, events and tasks, contact books, saved views of the map and live locations of that household, or given by somebody who lives there and not with the child, reach the child only while a household of the child's trusts it. It is asked at each read, over WebDAV, CalDAV, CardDAV and SFTP
    too, and at each push of a position, so it opens and closes with the trust, a move and a closing. The share is there for who made it, who is told nothing, and a notice with a file's name, a note or an event is not sent, with the same answer. An event counts by who put the child on it: one that somebody else asked the child to stays. What goes to a room of several people is the room's. What an invitation gave the child of these is by name too.
  - *What such a child, or a child at home, gives a guest by name* (`mayGive`, the other side of the same rule): the same things, to a guest only where they live in a household that one of the child's trusts, or where the child holds `HOUSEHOLD_GUEST_INVITE` there. The child reads that an organizer says who may share with a guest, lists of people leave the others out, and the list of what is shared says what does not open now. What an adult gives that guest, of the same thing too, stands.
  - *Media*, for what is shared with a child and from a child's own library ([Media](#media)).
  - A vault, which no guest is given, and a page of the household are no part of it.
- **Whom children write to first at home.** Every guest of the household; or, where an organizer sets it (`store#ChildWriting`, with a recent sign-in to go back), those guests alone who live in a household that it trusts.
- **A child shares what is their own** with a guest as above, and, where their household and another trust each other, may ask in somebody who lives in that one and has an open account (`TrustedGuests.js`): by sharing one file or folder, calendar, event, or library or album of Media that is the child's own. It makes an invitation
  as a guest with no link and no new account, which that person alone sees and answers in Today, for that thing alone. For a child of the other household who does not help themself sign in, the organizer who does is asked as always. The organizers are told as they come in, and end the invitation or the place as any other. The place ends with the trust, unless an organizer keeps the guest (`keep#Guest`, with a recent sign-in). Offered are those
  whom the child finds already, so it says nothing of who lives where. For anybody else an organizer invites them first.
- **Where an organizer reads why.** The page that asks whether the household agrees to another's invitation of a child says what does not work there without trust, and can trust it in the same step, with a recent sign-in. The child's own page says it afterwards, to organizers alone. The child, and whoever is
  refused, read what they read of somebody who is not here.
- **Who is told.** The household's other organizers. The household that is trusted is told by nothing, and who shares with a child from outside reads the same words whatever is set.
- **The record** is a relationship that no find of a user has, at work or at home, and that the services and pages of relationships refuse to make or change. Who made it and who ended it is in the audit log.

## What is shared outside, and what a guest reaches

`Household/SharedOutside` and the page of a guest ask mr-mantle's `HouseholdOutsideServices` (`HouseholdOutside.js`, `HouseholdGuests.js`), which answer in a
request of that household alone, and nobody who is a guest there. In a business's request there is nothing.

- **Links, and what is shared by name with somebody from outside.** Each person is answered their own, a child too. An organizer is answered also what is
  shared of the household's own drive, calendars and chat room. Of Media it is one's own libraries and albums. That another person shares something of their own is told to nobody: not its name, not how many, not that there is any. The
  secret of a link is in no answer.
- **What a guest reaches.** An organizer is answered what is the household's; anybody there what they gave the guest or what is theirs. The page says in
  general words that what another person gave is not shown, whether there is any or not.
- **Ending one** is done as the person by the service that owns it, after the thing is found in what they are answered: any other answers as one that is not there. A link into a
  call of the household's room is ended by who made it alone.
- **A guest's last day** (`store#GuestLastDay`) is for who may invite a guest there. More time than the guest had asks for a recent sign-in. The guest is told each time.
- **What is of one's work**, or of another household, by its owner, its record or the people on it, is not listed, and neither are such rooms on a guest's page. A link into a call
  with no room, and one to a live location, does not say where it was made and is listed. So the page says to who works for a business here that what they share at work may not be listed.

The pages that such a link opens (`/s`, `/cal`, `/call`, `/join`) do not name the household or the product, but show the name of the thing that is shared and of who shares it. The page of an
invitation names the household.

## What is shown of a person

`get#Member` gives the household's people a name and what somebody is there. The birthday (month and day), the email address and the phone number are in its
answer only when the person lets the others see them, and Mantle's contact services answer the others no more than that in a household's request
(`PersonPrivacy.js`). The address of the account, by which a forgotten password is replaced, is on one's own page alone (Today, Settings, About you); an organizer reads
only whether a child whose sign-in the household keeps has one. Changing it asks for a recent sign-in, and one that another account has is
refused without saying so. The apps and rights are for the person and for the organizers. The name of a person without an account is changed by who may add one of their kind (`MemberDetail/rename`).
Nothing, not the page and not the answer of a service, tells an organizer of a last sign-in, a device, a message, a file, a place or that somebody keeps something private; the
pages say in general words that people may. Before somebody leaves, an app names to them alone what of theirs it holds there
(`define#LeavingItems`); an organizer who ends their place is not told that there was any. Commons names the files and drives they share with everyone there, and leaves a copy in the household's
drive only of those they choose; when an organizer ends the place, nothing is copied (`LeavingFiles.js`). Media names the folders of their own that they connected to the household's libraries, and their albums that it is shown, in the same way (`LeavingMedia.js`).
The copies are made before the place ends, file by file; where one fails the person is told why and is in the household still, with what was copied. Asked again within a day it goes on in the same folder: of the copy that stopped, what it wrote, by who and when, goes to the trash, and nothing that was there before or that somebody else wrote. Who may not leave is refused before any copy.

## Leaving, and what ends with a place

What a person shares with one other person by name stays when either of them leaves by themself or is taken out, but for what the household's people shared with who leaves, and an album of the household. They read and end theirs under Today, Settings, Your
households (`find#NamedShares`, `end#NamedShare`), in no household too; nobody else is answered it.

`end#Member` ends in one transaction the row, the apps and permissions, and the person's part in the household's drive, calendar, contact
book, room, pages and audience, what they shared with the household, and what its people shared with them by name: drives, files, calendars and contact
books, but between two who also work for one business here or are in another household together. A drive, a calendar or a contact book of no organization that somebody
is on who never was of the household may be of work and stays, and so does a contact book of a business; a folder or file of the household's own drive ends for everybody. A child does not leave by themself; the last organizer cannot. Joining, a change of kind and
an end all pass through `HouseholdThings.js` `follow`, so nobody keeps one of these things without a place.

The live locations that its people shared with them by name end too. With a guest's place also end the rooms its people took them into,
their part in its events and those of its people, and the live locations they showed to its people by name, with the same exceptions: a room or an event of no organization that somebody is on
who never was of the household stays. The household's open tasks pass on from whoever leaves. What they follow of its
records ends (`HouseholdLeaving.js` `endFollows`), for a guest what they may not open, and a notice to the followers of a household's record is sent to nobody who may not open it then. A room
the guest made, and a conversation of two, are theirs and stay. The shares of a location end right after the rest is committed, each on
its own. A guest with a last day (`untilDate`) is ended by the job `end_PastHouseholdGuests`, every quarter of an hour, and their link gives nothing after it.

## Home Lab

`HOME_LAB` opens the pages and no more; who looks after the server is told by the framework's own permissions, which no place in a household gives.
Somebody in `HOME_LAB_OPERATORS` opens them with no household, or where the app is off for them in theirs: the pages have their own devices and
the server's state, and nothing of a household, whose mode is entered only for its people. Nothing else of HOME opens for them.

- **Whether it works** (`HomeLab/Status`) is the framework's `ServiceStatusServices.get#ServiceStatus`, the same for whoever is signed in: a closed list
  with a state and times ([Attack-Surface-Admin](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Admin.md)). When the last
  backup was is shown to an organizer of the household and to who looks after the server. A reason comes from `get#Readiness` called as the
  person, for the line's own checks that are not in order, so somebody without the check's permission has none, and `HOME_LAB_OPERATORS` is told to ask an administrator about the protocols.
- **Backups and server** (`HomeLab/Server`, `HomeLab/Backups`) opens for whoever has the app, and its services refuse who holds none of
  `ADMIN_OVERVIEW_VIEW`, `ADMIN_BACKUP_VIEW` and `ADMIN_BACKUP_RUN`. Each part is asked as the person. What needs attention is the framework's own
  checks of the server, never one that a business of it has added. Backing up is the framework's `run#Backup`
  with its permission, reason and recent sign-in; nothing is brought back or downloaded here. Links to System are for whom their own grant opens it.
  The two steps ticked by hand are written with authorization off after that check, by a fixed list of two keys.
- **My devices** (`HomeLab/Devices`) lists the asker's own apps and app passwords, and ends one by the framework's services, which take one's own alone.
  Nobody in the household, an organizer included, has a list of another's. Without an address in the conf the page shows the one the request came to,
  to that person only; it is stored nowhere and in no mail.
- **Storage** (`HomeLab/Storage`) answers the asker's own use and that of the household's drive, whose folders its members and children have in Files. Its
  drives are those of `get#UserDrives` in the household's request; another person's drive that is shared with the asker is left out, so that no size,
  folder or account of somebody else is told, to an organizer neither. Mail and messages are summed with authorization off, by the asker's own user id
  alone. A count kept in the cache is read only after the drive was answered to the asker. The server's disks are for who looks after it.
- **Media storage** (`HomeLab/MediaStorage`, `HomeLab/MediaOffer`) is for who runs the server, who needs no place in a household. A disk is shown by its name in the conf and never by its path. Of an offer they read its
  name, the household, and how many files and bytes are in use, and of no library a name or a title. The folders below an offered one are not listed to them, nor those in a drive that has an owner or members and is not theirs, and no folder in or around such a drive can be offered; an offer from before that drive opens nothing while it is there. That they can read the disks and the database by other
  means is said to people in Media's Settings. The household's own libraries on `HomeLab/Storage` are those that the asker has in Media.
- **An app password** (`HomeLab/Sync`, and Commons' settings) belongs to the account, which knows no household: it opens what the person can sync at
  home and at work, and the page says so before one is made. One for contacts alone is offered. One for SFTP is refused under HOME's roots.

## The user groups

| Group | Who is in it | Holds |
| --- | --- | --- |
| the root groups, and the framework's `MAPS_USERS` | who has the app on in a household; `HOME_USERS` whoever is or was in one | nothing |
| `HOME_GUESTS` | a guest who is no member or child of a household and works for no business of the server | `EXTERNAL_USER` |
| `HOME_CHILDREN` | a child of any household, or whose last place, a guest's aside, was a child's | `GUARDED_ACCOUNT` |
| `HOME_LAB_OPERATORS` | whom the server's administrator puts there | `ADMIN_OVERVIEW_VIEW`, `ADMIN_BACKUP_VIEW`, `ADMIN_BACKUP_RUN`, and the grant of Home Lab's root |

- **Who writes them.** `HouseholdAccess.js`, by rules on the records (`entity/HouseholdAccess.eecas.xml`), in the transaction of the write that
  changed a place in a household or a business, an account's person or a membership. The groups are a fixed list in code (`Apps.js`);
  no request, row or setting adds one. `HOME_LAB_OPERATORS` is not in it.
- **What holds for a write.** It runs with authorization disabled, since it may come from a page without a grant for memberships. The framework's
  rules of a membership run all the same: a group that somebody made privileged, or gave a sealed permission that the caller
  does not hold, is not given, and the whole change is undone.
- **By hand.** A membership without `byHousehold` was given by an administrator, and HOME neither ends nor changes it. Given while HOME's
  is open, it takes its place, so an organizer who turns the app off takes nothing away that somebody else gave. HOME's own, ended
  or deleted by anybody else, is put back as the records say: a child's mark ends with the records alone.
- **When work ends.** A separation, a fixed term's end or a removal from a business ends the groups of the business and leaves those of
  HOME and the account (mr-mantle's `party/Lifecycle.js`). An operator's disable closes the account.

Giving a permission to `HOME_HOUSEHOLD` or another root group gives it to everybody who has the app, in every household. Give it to a person in
their household, or to a group of your own.

## Who may change what somebody has

`AccessServices` calls Mantle's `HouseholdServices`, whose rules hold for every caller: `HOUSEHOLD_ACCESS_MANAGE` in that household; only what
the caller may give and the person's kind may have; one's own access only down; always one organizer who can sign in; a recent sign-in
to make an organizer or name who looks after the money, to hand on or take over the help for a child to sign in, and to invite
([Recent sign-in](https://github.com/moqui/mr-moqui/blob/master/docs/security/Recent-Auth.md#a-household)). Changes are in the audit log and told
to the person.

HOME turns on [sign-in codes](https://github.com/moqui/mr-moqui/blob/master/docs/security/Sign-In-Pathways.md#a-sign-in-code-from-somebody-who-helps)
(`user-facade/password@sign-in-codes`) and names its groups in `mantle@household-account-groups`: an account in any other group gets none.
