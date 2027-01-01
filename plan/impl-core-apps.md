# IronStone HOME — Core apps implementation

December 29, 2026 — P0 to P27 are built and reviewed, and all of it has been through one full run ([P21 to P27](#p21-to-p27), [Verification](#7-verification)).
What is not built is under [Later](#6-later). The state as the first phases ended:

December 27, 2026 — P0 to P6 are built, with their focused specs. A fresh review's findings are fixed, and stage 1 had
its full run on December 27, whose failures are fixed and rechecked alone. The user reviewed stage 1 on December 28; stages 2 to 6
follow without a stop. P7 to P16 are built; their commits have had no full run yet. On December 28 the commits fetched meanwhile
(meetings in 3D, calls in several tabs, page reviews, the expected close of a deal as a day) were merged into them without a conflict
in git; what the two needed to work together is F69 to F78. Two more merges between P15 and P16 are in
[After the merge](#after-the-merge) and [After the third merge](#after-the-third-merge).

How [design-core-apps.md](design-core-apps.md) gets built, in phases that each end tested. This file names each phase's
scope by the design's sections and needs, and the design stays the place for detail. During the build it is the log:
status and what each phase built, decisions, findings against the code, and what is deferred.

**Inputs:** [initial design](initial-design.md) · BOSS [impl-people](../../mr-boss/plan/impl-people.md) (the pattern) ·
[Practices-App-Dev](../../../../../docs/dev/Practices-App-Dev.md) · [Build-Test](../../../../../docs/Build-Test.md)

Paths: `MM` is `runtime/components/addon/mr-mantle` of mr-moqui, `MB` mr-boss, `MH` this repository, `FW`
`runtime/components/base/framework`, `CORE` `crates/moqui-core/src`.

Sections: [1 rules](#1-ground-rules) · [2 phases](#2-phases) · [3 order](#3-order) · [4 decisions](#4-decisions) ·
[5 findings](#5-findings) · [6 later](#6-later) · [7 verification](#7-verification)

## 1. Ground rules

- One worker for a phase and a fresh reviewer; at most two workers at once. From P21 on a phase is cut into packages of a batch: at most five
  workers at once, the reviewer of a batch included (the user's decision, December 28, 2026). One build at a time through
  `./moq one-build`. No worker starts helpers of its own.
- Focused specs for a phase. One full run at the end of stage 1 and one at the end of stage 7. An acceptance walk runs
  alone when it is written.
- Commits on master in each repository a phase changed, not pushed.
- With no household on the server BOSS answers as before.
- Seed data that existing databases need goes in `10-seed`. It loads before `15-seed-initial`, so a set or a grant that
  it names is defined there too.
- Tests of access show the correct behavior, never a fault.
- Examples and fixtures use made-up people: Bob Jones (both suites) with Bob Jones Consulting, Carol Jones (HOME only)
  and Sam Jones (a child), in Jones Household.
- Test budgets rise by the measured share at the end of a stage (the user's agreement, December 27, 2026).

## 2. Phases

### Stage 1: scoped access (slice 1), then the user's review

| Phase | Scope | Status |
| --- | --- | --- |
| P0 | The design corrected, this file | done |
| P1 | Records: the entities of design §12.2 but the invitation's and the policy's, their filter rules in `MANTLE_USER_ORG` and `MANTLE_ACTIVE_ORG`, `Households.js`, the mesh lists | done |
| P2 | HC-SCOPE and HC-HOUSEHOLD: the mode with its three states, `Access.js`, `get#PartyOrganizationInfo`, members found by membership, the queue, reach, `isEvery` and its copies, direct checks through `holds`, caches; a spec that lists grants with no filter set | done |
| P3 | HC-MEMBER: `HouseholdServices` for household, members and scoped grants | done |
| P4 | HC-ADMINVIEW for people and relations, tasks, events, contact books, tags; Mantle's REST; services that read no limit as everyone | done |
| P5 | HC-AUDIENCE: `Audience.js`, the audience group | done |
| P6 | `HP-FIND`: a person's own work by context, as a filter and as a condition; the badge | done |

### Stage 2: Household (slice 2)

| Phase | Scope | Status |
| --- | --- | --- |
| P7 | HC-CARRY: page parameters of an app root in the framework (`crates/moqui-core/src/screen/root_parameters.rs`) | done |
| P8 | HC-RECOVER: a sign-in code in the framework (`UserServices.issue#SignInCode`, `end#SignInCode`, `impl/SignInCode.js`), and who may have one made in Mantle (`HouseholdServices.issue#SignInCode`, `end#SignInCode`, `party/HouseholdSignIn.js`) | done |
| P9 | HC-GUARDED, first part: every AI path, rooms, calls, embedding ([Guarded accounts](../../../../../docs/ai/Guarded-Accounts.md), `CORE/user/models.rs`) | done |
| P10 | HC-BUNDLE: `MoquiConf.xml`, groups, root grants, bundles, `ContextServices`, `AccessServices`; `test/` and its budget. Household is mounted with a first People list; the other roots come with their screens | done |
| P11 | HC-INVITE and JoinHousehold: `HouseholdInvitationServices` (`party/HouseholdInvitations.js`), the page at `/h/<token>` | done |
| P12 | The Household app: SetUp in two parts, People, MemberDetail, AddPerson, Invitations, Access, Settings, leaving, handing on sign-in help, the three topics, the household's own address (`PeopleServices`, `SetUpServices`; Mantle's `party/HouseholdThings.js`, `HouseholdSettings.js`, `HouseholdLeaving.js`); `ChildAccountWalk` | done |

### Stage 3: shell and Today (slice 3)

| Phase | Scope | Status |
| --- | --- | --- |
| P13 | HC-PROVIDER and HC-SUITE, hooks and counts included ([Suites](../../../../../docs/ui/Qvt-Client.md#suites), `CORE/screen/suites.rs`); `ContextServices.enter#Provider`; the launcher's groups (`screen/Shared/Launcher.js`) | done |
| P14 | HC-CONTEXT: `RecordRouteServices` over `MapRoute` (Mantle's `record/RecordRoutes.js`), the rows of `data/HomeSetupData04Routes.xml`, `screen/Shared/OpenRecord.xml`, and `shared/AppPaths.js` in BOSS's services and screens | done |
| P15 | HC-MOUNT: the reader of `mountPolicy` ([Parts and words of a mounted screen](../../../../../docs/ui/Qvt-Client.md#parts-and-words-of-a-mounted-screen), the framework's `ui/ScreenMount.js`); HOME's map by app (`screen/Shared/MountPolicy.js`); its checks in the screens of Commons and Comms; `app-root` on `ext-action` and `ext-panel` | done |
| P16 | HC-TASK (Mantle's `work/HouseholdTasks.js`), `HP-UNDO` (`TaskServices.undo#TaskStatus`, `work/WorkUndo.js`), `HP-NOTICE` (`work/WorkNotices.js`), and a home's words of a status in one place (`work/StatusWords.js`) | done |
| P17 | HC-TODAY: `get#UserTodayItems` in a household (Mantle's `work/HouseholdToday.js`), and what is on Today for the page and the badge alike (`work/WorkScope.js`) | done |
| P18 | The Today app, without "Needs help" until `HS-HELP` (`screen/Today.xml`, `TodayServices.xml` over `Today.js`): the day in the page, the tray and the terminal, `act#TodayItem` with Undo, quick create, notices and their settings, a person's settings, the counts by household; `/apps/userPhoto` | done |

### Stages 4 to 6: Commons, Comms, Home Lab (slices 4 to 6)

| Phase | Scope | Status |
| --- | --- | --- |
| P19 | The first half of Commons (`screen/HomeCommons.xml`, over BOSS's screens and services): Tasks (`HomeCommons/Tasks.xml`; `HouseholdTasks.js` `choices`), Notes with a copy for the household (`NoteSharing.js`), the household's pages (Mantle's `party/HouseholdPages.js`) and Contacts (`party/HouseholdContacts.js`), with the links of Today, notices and quick create to them | done |
| P20 | The rest of Commons: Calendar, Files with Shares, FilesTui, and Settings (`HomeCommons/Settings.xml`), over Mantle's `party/HouseholdShares.js` and `HouseholdFiles.js` and BOSS's `commons/CalendarChoices.js`; links, and the copy of shared files for who leaves (`LeavingFiles.js`) | done |
| P21 | HC-APPROOT (`CORE/screen/shell.rs`, `ui/CommsLinks.js`); HC-GUARDED, the rest: `moqui.agent.AgentUserPolicy`, what it asks (`user/models.rs`, `CallGuarded.js`), the page before another site, and the five switches on MemberDetail (`HouseholdAccess.js`) | done |
| P22 | The Comms app (`screen/HomeComms.xml`), `CommsServices` over `Comms.js`: whom one reaches, the suite of a room, tasks and events from a message; Mantle's `party/HouseholdComms.js` | done |
| P23 | HC-LAB (`ServiceStatusServices.get#ServiceStatus`) and the Home Lab app (`screen/HomeLab.xml`, `HomeLab.js`): My devices, Status, Server | done |

### Stage 7: guests, Maps and the next screens (slices 7 to 9)

Added on December 28, 2026, by the user's decision to go on with slices 7 to 9 after P23.

| Phase | Scope | Status |
| --- | --- | --- |
| P24 | Slice 7: `HouseholdInvitationShare` (a room, a folder or file, a calendar, an event, a task), what ends with a guest's place, SharedOutside, what a guest reaches on MemberDetail, HC-PAGES (Mantle's `party/HouseholdInvited.js`, `HouseholdOutside.js`, `HouseholdGuests.js`) | done |
| P25 | Slice 8: HOME's map profile and routes, HC-GEOCODER, the words of a location share with the household (`service/HomeMaps.secas.xml`, Mantle's `MapsHousehold.secas.xml`) | done |
| P26 | Slice 9: Search with the palette's sources (Mantle's `search/HomeSearch.js`), and the Vault | done |
| P27 | Slice 9: calls and whiteboards in HOME's Comms, and Home Lab's Storage | done |
| P28 | Trusted households beyond Media ([design §4.8](design-core-apps.md#48-trusted-households-and-where-they-could-count)): T2, T3 and T6 to T10, in Chat, Calls, Files, Calendar, Maps and invitations. After MP14b of [impl-media](impl-media.md), which makes the relationship and its choice in Settings | done |

## 3. Order

P1, P2, P3, then P4 to P6, then the review. P7 to P9 in any order, P10, P11, P12. P13, then P14 and P15, then P16, P17,
P18. P19, P20, P21, P22. P23 any time after P15. No child account is made before P9, and none chats before P21.

From P21 on, in batches that are each reviewed before what needs them goes on: P21's links and the framework's half of the guarded account, P23, P25 and
Search; then P22, the switches of the guarded account, the Vault and the invitation of a guest; then P27 and the rest of P24; then the walks and the full run.

## 4. Decisions

- `MoquiConf.xml` and `test/` come with P10, which has the first content for them.
- The rest of what was decided is in the design's [§18](design-core-apps.md#18-decided).

- A household has no approvals: nobody in one is asked to approve, whatever they hold (P2).
- `party/Household.js` is the only writer of the household entities, and its services are not remote. The entities are read only for
  the generic tools, so no EECA keeps the member's row and its `PartyRelationship` in step (P3).
- `add#Member` makes a new person. Someone the server knows already joins by accepting an invitation (P11), so an organizer
  learns nothing about other accounts (P3).
- A child does not end their own place; an organizer does. An organizer is made by `change#MemberKind` with the organizer's
  bundle. The first holder of an extra bundle's permission (money) is named by an organizer, the next only by a holder, and when
  nobody holds it any more by an organizer: themself only as the household's one adult (P3).
- `create#Household` asks for the server's administrator (`Access.js` `serverAdmin`), which is no rank inside the household (P3).
- The filter set `MANTLE_PRIVATE_CONTACT` is bound to `MANTLE_API_ADMIN` whole, as planned. So an administrator's REST calls also follow the
  set's rules for personal contacts, private notes, confidential cases and requests of no organization and no type
  ([Upgrading](../../mr-mantle/docs/Upgrading.md)). The user keeps it so (December 28, 2026; P4).
- With no household on the server the filters are no condition, and a business stays "every business" when a household is
  added (P2, P4).
- A record whose audience is not set is its owner's alone. One's own record is found in its household, and where one has left it, never
  in another household one is in (P5).
- The household's audience group is named "People of a household" on the server's lists, which administrators read (P5).
- A person's own work of no organization is on both suites' Today. A phone's task list (CalDAV) has all of a person's tasks (P6).
- What a page is opened for is a **page parameter** of its app root, in the framework and without a word of households: any
  `<parameter>` of a root with no `from` or `value`. The root's always-actions settle it, the server tells the page the value
  (`X-Moqui-Page-Parameters`, the name the page sends it back in), and the page keeps it until it loads anew (P7).
- The check of a write is an attribute of that parameter, `required-on-write`, `true` or a condition read after the
  always-actions. HOME's roots say `households.length > 0`, so who has none can still make one in SetUp (P7, P10).
- Two values that differ are refused before the always-actions run; none, or one the root did not take, after them, since only
  they know the person's households. A value of the request goes before the header's in a read; in a write they must agree (P7).
- A page with a household keeps it while it shows an app that declares none (BOSS), and has it again on the way back (P7).
- A sign-in code is sixteen digits, as the code of a lost second factor, good with or without its spaces; one is open at a time,
  and making another ends it. The framework's services run only for a caller with authorization disabled, so no page or grant
  reaches them, and refuse one's own account, a closed one and one that holds access the maker lacks (P8).
- Only an organizer has one made (`HOUSEHOLD_ACCESS_MANAGE`). `HOUSEHOLD_MEMBER_MANAGE`, which can be given to an ordinary member,
  no longer includes it: the code opens a child's whole account (P8).
- A code is refused for an account in a user group that is neither a household's audience group nor named by
  `mantle@household-account-groups` (empty in Mantle, so nothing is allowed by accident), also one it will be in later; for one
  with any relationship to an organization that is no household, not only an employer; and for one of a PASS site. The organizer reads
  one sentence for all of these, since the reason would tell them what else the child has; the server's log has it (P8).
- The child is told who made the code, and when, as it is used and not as it is made; also where the operator turned the account
  notices off. The notice of the new password itself goes out as for any change, also by mail, and names nobody (P8).
- `GUARDED_ACCOUNT` is the framework's, granted to no group there. One file answers for it and for `EXTERNAL_USER`:
  `models_refused(user, use)` for the person, `agents_kept_from(user)` for the agents, captions and transcripts of others, and
  `outside_embedding_refused` for the server's embeddings. `use` changes nothing yet; it is for HC-ASSIST (P9).
- `allowAgentsAround` has one reader to come, `agents_allowed_around` in that file. It answers no for everybody until P21, and there
  no for an account with no policy or one that cannot be read (P9).
- A guarded account may come into a room an agent is in; the agent stays listed and is silent. The other way round, and both at
  once, is refused with a line that says why (P9).
- A call it joins loses captions, transcript, Assist, voice agents and presenters in the transaction of its leg, before its sound, and
  they do not start again by themselves. A voice agent also stays out while it is a member of the call's room (P9).
- Recording a call stays allowed: only its text and summary are refused. The words of a transcript kept before it joined stay
  readable, and are not summarized (P9).
- Outside embedding stops for the whole server, business records and the gateway's `/embeddings` included, whoever asks.
  An account locked for a while still counts, else five wrong passwords would turn it on again (P9).
- HOME's groups follow the records by entity rules in the write's transaction, not by the services that write them: Mantle's
  `Household.js` knows no HOME group, and an employment, an account or a membership is written in many places. Somebody who never
  was in a household is not touched, so a server without one is as before (P10).
- The groups are written with authorization off, not on as planned: the write may come from a BOSS page or a job, which has no grant
  for a membership. The framework's rules of a membership (privileged, sealed, beyond the giver's own) hold all the same, and
  what they refuse undoes the whole change; `HouseholdAccess` shows it. Only the recent sign-in is not asked again (P10).
- `UserGroupMember.byHousehold` marks what a household gives: HOME's groups, and Mantle's seats in the audience group. The field is Mantle's,
  as the end of somebody's work leaves those rows. A membership given by hand is never ended or doubled by HOME; given while HOME's is open
  it takes its place, and HOME's own that anybody else ends is put back (P10).
- What a person may do in a household is each of their accounts', a closed one's too (P10).
- A household keeps no group of a business and closes no account: when the last work of a person at home here ends, the business's groups
  end and the account stays open, also where HR asked to close it. HR and the operators read that the account is used beside this work,
  not for what. An operator's disable still closes it (P10).
- A merge of two parties moves the place in a household, for which `HouseholdMember.partyId` and `RecordAudienceParty.partyId` are
  no longer create-only. Two with a place in one household are refused, as an organizer decides which stays (P10).
- An app that is off refuses its transitions, but for the framework's `actions`, the data of a screen: the shell asks for that
  first and is then sent to the page that says why. The services hold it (P10).
- `MAPS_USERS` is in `mantle@household-account-groups` too, though it is the framework's: a child has Maps by the bundle, and would
  get no sign-in code otherwise (P10).
- Who left every household keeps Today, and the mark of a child or a guest. Leaving must not make a child's account an ordinary
  one (P10).
- A household asked for that is not one's own gives none and the page asks; it does not open another in its place. The four pages
  with nothing to open are one hidden subscreen of each root, `HouseholdChoice`, and a request for another screen is sent there (P10).
- Mantle tells a person of a change (`HouseholdAccessChanged`), since all three services that change something are there. The
  notice does not say what changed: others may see it on a screen (P10).

- Who works here (the village's people, who hears a knock) is who works for an organization that is no household, whatever
  the request is of (`worksHere` in `Entry.js` of mr-three). Somebody who is only at home here, a child too, comes into a meeting in
  3D as into its call, by the chat room they are in, and learns nothing of the village by it (the merge of December 28).
- A permission's row in a household keeps whose account it was (`OrganizationPermission.partyId`), and whether it ended only as the
  account became another's (`endedWithAccount`). What a person has there is read by the person, so it comes back with
  an account of theirs, and nobody has it by an account that was somebody else's (the merge of December 28). While they have no
  account, `get#Member` shows what waits as theirs, an organizer takes it, and who organizes is ended by an organizer alone (F75).
- The rules of an invitation's token are one file for staff's and households' (`party/InvitationTokens.js`); the rest of the two has little
  in common (P11).
- Every invitation, every new link and every showing of one asks for a recent sign-in, not only the showing. Who makes the link
  is who invites from then on, so another organizer can send again what its inviter may no longer give (P11).
- What an invitation gives is asked of the inviter's records at each opening and at the accept, with the bundle as it is then; a
  person who is there already gets what waits for them, asked the same. An invitation whose inviter lost the right is not ended, but
  reads like one that is, and `find#Invitations` says that it does not work. A sign-in lock on the inviter's account changes nothing (F84). When the inviter's account closes, moves its address or is revoked, what it made ends (P11).
- An invitation for a person who is there is for the place as it was then. When their kind or bundle changes, they leave or have an
  account by other means, it is over: it does not follow the change, as its holder, and an organizer of another household who agrees, were
  told of the old one. The next invitation ends the row (P11, F83).
- Who runs the server invites the first organizer of a household that nobody was ever in, and nobody else there (P11).
- An invitation binds no address and no account: whoever has the link may use it, as a code that is handed over. An address
  that it was mailed to is the new account's, unless the link was shown since (P11).
- The page never says that somebody has an account, also not to the reader of the mailbox: the way to sign in is always there beside
  the way to make an account. An address that another account has is left out of the new one, which the page says for everybody beforehand. So an adult's
  address is optional too, with a line on what it is for. A taken username is told, as everywhere (P11).
- An existing account keeps its own person and takes the place that was made for them: kind, bundle, an organizer's changes and
  what was shared with it. The person made for the place is marked disabled when the household owns them and they are nowhere
  else, and stays for the records that name them. A task that is given to them stays theirs: P12 says so where it is ended, or gives it on with the
  person's page (P11).
- A child whose sign-in another household keeps waits for its organizer whatever they were invited as, for seven days. The
  organizer agrees without a recent sign-in, as they give nothing of their own household. The inviting one reads that another household has to agree, not which (P11).
- That an invitation was accepted is told to the account, and to the session, that accepted. For everybody else it is over (P11).
- An account of a shared device and one with no person cannot accept (P11).
- `HouseholdInvitationShare` is there and nothing writes or reads it: a guest's invitation gives the place, and what they were invited to
  comes with slice 7 (P11).
- What a household shares is made as system work, with the first organizer as the one who made it, once their coming in is committed: a drive,
  calendar or room that fails does not undo a join. `make#SharedThings` makes what is missing, each in its own transaction (P12).
- One seam keeps the drive, calendar, contacts, room and pages in step with the household's people: `HouseholdThings.js` `follow`, in the
  transaction of a join, a change of kind and an end. The room is joined after the commit. Who left the room by themselves stays out (P12).
- Members change the drive, the calendar and the pages and read the contacts, which `HOUSEHOLD_CONTACTS_EDIT` changes; organizers manage them. A guest has none.
  When the person who owns the drive leaves, another organizer owns it (P12).
- SetUp stays one page at `Household/SetUp`, with a grant of its own for `ADMIN`. It is in no launcher; the README has its address. Which apps
  are used and who looks after the money are the first organizer's to choose, as who runs the server has no say in a household once somebody is in it (P12).
- A household that waits for its first organizer under the same name is not made twice (`HOUSEHOLD_WAITS`) (P12).
- Who organizes keeps the Household app (`APP_NEEDED`) (P12).
- A switch is a link button with a toggle icon that says On or Off, in the browser and in the terminal; XML screens have no switch widget. `.m-touch` makes it 48 px on a
  phone (P12).
- The answers of AddPerson are kept in the session between its steps, not in addresses, which a browser keeps (P12).
- Who leaves by themself gets no notice of it. Who is ended is told the reason. That the help for a child to sign in passed on as they left is not told; the
  child's page in the household that has it now shows it (P12).
- An app's own answer to a leaving (`Apps.js` `leaving`) is asked before the end of who leaves by themself, and applied by its default after an organizer's
  end has committed. No app has one yet (P12).
- Mr-three's `MeetingMembers.js`, which keeps the people of a meeting's room by itself, is left as it is beside `keep#RoomMember` (P12).
- `Shared/LocalMap.xml` came with this phase, for the household's address. HOME's own map profile comes with Maps: until then the dialog says that it
  shows the framework's outline (P12).
- The suite of a request is that of the app root in its path. Elsewhere it is what the header `X-Moqui-Suite` says, which only chooses among the suites the
  person has an app of; what a false one gains is in
  [Attack-Surface-Web](../../../../../docs/security/Attack-Surface-Web.md#the-suite-of-a-page). A rule that must hold for one household belongs in the service (P13).
- BOSS's roots, Marble and the village say `suite="business"`. Tools, Maps, System and the other roots of the framework say none (P13).
- A business has no `shell-suite`: the theme's values are its shell, so a server without HOME answers as before (P13).
- For whom a person may reach, a suite without a provider of the hook leaves the other suites' asked, and a provider that fails refuses everybody in its
  suite. `sms-consent` asks every suite: a number's consent is one (P13).
- `/shellData` lists the apps of both suites with their `suite`, as the client goes from one to the other without loading it again; everything else is
  narrowed by the server, the recent records too, before their limit (P13).
- What is a choice among all of a person's apps has both suites': the app to start in, and the titles of the apps in a list of notifications (P13).
- A topic is of the suites whose apps register it, and of both when none does. The split starts with HOME's own shell, since until then the theme's tray
  is the only place to read HOME's topics. BOSS's settings of notifications list what its lists do (P13).
- Between the suites what was opened in the tray stays as it was, windows and typed text too: only one's own shell is in sight (P13).
- HOME's `shell-suite` is not declared yet: its screens come with Today's root (P18). `HomeSuite.spec.js` has one on a root of the test (P13).
- The launcher's groups are Home and then Business; without HOME's group BOSS's keeps its name. Who runs the server and has no app of HOME finds Set up a household in
  Home, by their own grant of that page (P13).
- The palette's apps and recent records are those of the suite too; the drawer and the launcher list all (P13).
- The rows of all screens to come (P18 to P23) are seeded now. A row whose screen is not there gives no link, so each phase has its links with its
  screens, and changes the row where it gives a screen another path (P14).
- The title of a route is the page's name. A route says nothing of a record: one the person may not see has the answer of one that is not there, and
  only a record they see without a page has the icon of its kind (P14).
- `openRecord` is on the Household root, for who has that app, until Today has its own; the row `page.open` is all that P18 changes (P14).
- A stored link says no household. Its record does, and the person is asked about in that household first. A record of the person's work opens in
  BOSS only where their own grant opens that app (P14).
- The three topics of HOME keep the links to their own pages: the notice names its household, whose root says why where the person cannot go on, and
  one of them is about no record (P14).
- BOSS's requests, its Knowledge and Vault pages, Consent, Moderation and Projects are not mounted by HOME, so their own links are as they were. Comms
  settings' link to Preferences is HOME's own page where HOME shows it (P14).
- A notice of a record is sent with two links, the business's and HOME's `openRecord` (`noticeLinks`), and the framework gives each recipient the first they may
  open, as it does with the links of a topic. A person of both suites gets BOSS's, which leads a household's record to HOME. A business's record keeps its page's
  address, so BOSS's notices are as they were (P14).
- In a household's request a copied link to a file or a note names the household of the page (P14).
- The reader is the framework's `ScreenMount.js`, not one of BOSS: basic-comms reads it too, and may not depend on BOSS. A part has the name of what it
  hides, given by the screen that has it, and HOME's map names it. `HomeMounts.spec.js` fails for a name in the map that no screen asks for (P15).
- HOME's map is one file by app, with what all apps share, put into the context by `HouseholdRoot.js` `settle` before anything else. So a root of P18 to P23 has
  its policy by calling `settle`, and nothing of it is written in a root (P15).
- BOSS's sixteen roots and BasicComms set the map to null. Marble's root sets none, so the two panels of BOSS under it (`screen/marble/`) set it to null themselves. Every
  other root mounts no screen that reads it (P15).
- A policy hides and renames. Where a screen's data comes from a service that answers more, the screen leaves it out (the drive Records), and the service is as it was (P15).
- The words of the statuses are by `statusId`: To do for WeInPlanning and WeApproved, Working on it, Waiting for WeOnHold, Done for WeComplete and WeClosed, and Skipped for
  WeCancelled. The table of design §1.6 has no word for WeOnHold. Needs help is no status: it comes with `HS-HELP`. In the list of tasks the statuses of
  one word are one option of the find and one column of the board (P15).
- A project of BOSS is hidden in Tasks and on a task, its place in the path too. HOME's own projects come with Projects, which takes the part out of the map or shows
  its own (P15).
- Files keep the choice of storage under More options, as the design says; mirrors have no place there, since only who runs the server's git may add one (P15).
- The kinds of a contact's roles, the employee's card, the tabs Requests and Consent, Find duplicates and the contacts of Commons' vaults are left out. The last was the
  open line of P14 for P19 (P15). Relationships are shown, as far as they say who somebody is to somebody else (P19).
- In Comms also what BOSS puts beside a message (Create a case, Report a problem), public rooms, and the reply for people inside the organization (P15).
- In Mail a request made from a message, BOSS's mailboxes, a mail account of several people and the choice to put mail on the records of customers and suppliers, as each has
  their own accounts (design §7). An account that is shared already still shows it, so that its people can be seen and taken off (P15).
- A status said in a message, a history, a conflict or a record's card is in HOME's words too. The service answers the `statusId` and the screen has the word; only
  `get#Timeline` takes the words (`statusWords`), as its lines are made of them. An event has the same statuses, and keeps their own names (P15).
- `app-root` names the roots an addition is for (`Comms,BasicComms`), and without it an addition shows under every mount. A name the screen would refuse is an error of
  `moqui lint --screens` (P15).
- What an app adds for a business's own work names BOSS's roots. Create a task and Create an event do not: the hook `create-from` of the page's suite
  answers them, and HOME gives its own provider in P22. Mr-three's Join in the world has none either: it shows in a meeting's room, and the world is no part of BOSS (P15).
- The rule of a home's task is in one script, `HouseholdTasks.js`, which the services ask for an answer in words, and the rules of the entities for every other write: a
  copy, a sub-task, the next one of a repeating task. A Mantle service, which else checks its own, cannot put somebody from outside on one either (P16).
- A household's task has the household as its owner whatever the service names, so a sub-task and a copy are the household's as what they are under or made of. A task
  that was made private stays so: neither another owner nor a parent of the household's makes it the household's (P16).
- A guest makes no new task of the household, as nothing names them yet, but one for themself under a task that names them (P16).
- A task of the household is not there for anybody outside a request of the household, by any rank, and its assignee neither: Bob changes it in HOME and not in BOSS. A
  phone's list, which asks for all of a person's work at once, has it while they are in the household (P16).
- Who made a task is read from the audit log. The next one of a repeating task has the maker of the first, or whoever finishes one could delete the next (P16).
- A status is taken back within ten minutes (`WITHIN` of `WorkUndo.js`): Today shows Undo for ten seconds, and "Not done after all" is the way after that. A change by somebody else
  meanwhile refuses it; the user's own other changes stay. What is taken back once is not taken back again, so a second press does nothing (P16).
- With a finished item go its resolution, its date, the percent that came with it (back to the one before), the next one when nobody touched it, and a request that moved with it. Nothing in Mantle closes time or
  reminders when an item is finished: a reminder is due again as the item is open. Duplicates completed with it are items of their own, and notices already sent stay sent (P16).
- Of `HP-NOTICE`'s two texts the plan's holds: quiet by the record's organization. The resolution is left out with the status. Subscribers to every notice of the topic are BOSS's
  choice, so a household's work tells only its followers with changes on, and none of being put on it. `WorkItemAssigned` needs a project, and stays for a household's (P16).
- A reader is asked in the household's request, under the screen the change was made on, so somebody of HOME alone is told too, with HOME's link (P16).
- The percent of an item is in the audit log from now on, for this alone: no history shows it and no notice tells it, so BOSS's are as before (P16, its review).
- In a household's request what a person may do with other work (`askOwnAccess` of `WorkItems.js`) is asked there: a task of no project by its own rule, which needs no screen,
  so it holds for who has HOME alone, and the rest under the first work screen they have. A change from a phone, which names no household, asks in the household of the item. A guest is
  told of other work by name only when all of it is theirs to see (P16, its review).
- A copy of a household's task is a task that is made: a guest's only for themself, under one that names them, with its people (P16, its review).
- Whoever was on a person's own repeating task, as a colleague on one from work, is on the next one too, also when it is finished in HOME: that gives them nothing new. Everybody else is
  kept off a private task there, whatever service writes the row (P16, its review).
- A home's words of a status are chosen in Mantle by the request or by the record's organization, and `MountPolicy.js` reads them there. Chosen over words that a caller gives: a refusal of the
  framework's kind and a notice after the commit have no caller to ask (P16).
- One service serves both suites: `get#UserTodayItems` answers a home's day in a household's request and in HOME with none, and a business's as before, without a new field. What differs is
  `HouseholdToday.js`; what decides whose work it is, the page and the badge ask of `WorkScope.js` (P17).
- `WepChore` and `WepLearning` are not there yet, so Mantle does not name them. The enumeration group `EngTaskOwnService` holds the purposes an app works by its own service: Today leaves them out in both
  suites and `undo#TaskStatus` takes none back. It is empty until an app adds its own (P17).
- An event that is in a household's calendar and also in one of the business, or of the person's own, is on both days: the person put it there. An invitation to a calendar that is
  only to see it (`viewOnly`) does not make it that calendar's. The rule goes both ways: an event in a business's calendar is not on HOME's Today (P17).
- A task of the household is on the day of who it is given to. Who only follows it does not have it to do. A guest is offered nothing in "Anyone can do these" (P17).
- Due today goes before planned earlier: such a task is under Today. A free task is under "Anyone can do these" whatever its dates, late or not, and neither those nor the apps' sources are in the badge (P17).
- The badge's second number is of what is past its due date, which in a home is fewer than all that is from earlier (P17).
- An item offers an action only while its service would do it for this person: by the rule of P16, the moves of the task's flow, its rules of fields, and the open work under it or before it. The
  finder of what an action calls, `act#TodayItem`, is left to P18: it is HOME's, and a Mantle service in between would answer for itself, not for the person (P17).
- A private task that nobody is on is its owner's to do in a home, as P16 has it, and so on their Today and in the badge there. An item of a project is not. BOSS's Today stays by who is on a task (P17, its review).
- One thing that two sources name is there by one of them, with all of that one's occurrences of an event (P17, its review).
- A home's item names a record only when the person sees it in the request, and by its name alone. A page has to be of the household's space or the person's notes, as one of a business
  may be open to all of its server (P17, its review).
- Which calendars are off is one rule of Mantle, `CalendarRail.js`, moved from BOSS. A household's calendar is on in HOME until the person turns it off (P17).
- The `shell-suite` of Today names the tray, quick create and the counts. Mail, messages and calls join it with HOME's Comms (P21, P22), as a screen that is not there would be a button that opens nothing. There is no
  theme of HOME (P18).
- One component is the page and the tray's tab (`Today/Day.qvue`), and one screen the terminal's twin (`DayTui.xml`), where Undo is a link, as nothing there runs out after ten seconds (P18).
- `act#TodayItem` finds another app's service by its name beside the app's today-source: `act#TodayItem` in the same file, with `itemKey`, `actionKey`, `text` and `undo`. The sources come from the page's shell alone (P18).
- The line on Today plans a private task for the day and sets no due date, so it is not late tomorrow (P18).
- What is put off without a part in it is kept in an entity of its own, `WorkEffortSnooze`. A row of `WorkEffortParty` would put the person on the work (P18).
- "Household" has what others have to do, by name, and late to nobody but who has it. It is a view of what is shared, not of a person (P18).
- Who sees a new thing is a choice of sentences in the form and not a link Change, so nothing typed is lost. Contacts and notes have the household's since P19, and quick create makes a contact for all of it (P18, P19).
- A push names no household. For who is in several it names the numbers of the day that it cannot tell (`byPage`), the shell keeps those it has, and the page asks for its own. A null is
  a count that failed, and nothing asks again for it (P18, its review).
- The household is named beside the date in the page, the tray and the terminal. For who is in several the name is the way to another, as Your households in the account menu is, and the one
  they go to is kept (`set#Household`). A link to the day of a household opens it for that page and changes no choice (P18, its review).
- Under Today a write names the household wherever the page is of one, and none where none is chosen: one's own things are done there. Where the page's household is no more theirs
  the day can be read, and has no action (P18, its review).
- What was put off counts only until the person has a part in the work (P18, its review).
- An account with no time zone takes that of the first household it opens, once, and keeps it as its own (P18).
- A waiting invitation is not looked up by the address of an account: an address there is not proof of whose it is. Who is in no household is told to open the link (P18).
- The avatar address is `/apps/userPhoto`, of the framework's apps root and added by BOSS, and one rule says whose photo is shown to whom (`Photos.js`). The old address under Commons is gone (P18). A
  client of a project is shown their own alone, and who left their household is no more shown to the business than before (P18, its review).
- A topic is listed and set in the suite whose app registers it; one that both suites have in the page's own. The topics of messages come with HOME's Comms (P18).
- A shared contact is a party that the household owns, in its book. "Also for the household" on a new one makes one, in both books; one that is there is shared by a copy, as its owner's notes and
  relationships would go with it otherwise. The list marks who sees each (P19). Nor is one's own merged into a shared one, for the same reason (P19, its review).
- Nothing written about a person of the household, sent to them or kept with them is on their page in HOME, one's own neither: a party has one set of these, whoever wrote it (P19, its review).
- What a contact is to who asks, and who may change it, is one file for BOSS's services, Mantle's and the merge (`HouseholdContacts.js`). `CONTACT_ADMIN` counts for nothing in a household's request (P19).
- A relationship at home is Contact, Friend, Spouse or Child, between two whom the person finds there. The membership of the household is a row of the same entity and is not one of them, nor is an employment (P19).
- Which pages a request of a household knows is said where the framework decides who reads a page, by service ECAs, and not in each service of Knowledge: the household's space and the person's notes. The pages
  of a chat room keep the room's rule. Spaces, reviews, publishing and limits by page are refused, and the lists of spaces and reviews are empty (P19).
- A note is shared by a copy among the household's pages, and stays its writer's. BOSS moves it to a space, which would take a child's note from them (P19).
- Nobody of the household changes another's contact page there: each shares what they like under About you. The name of a person without an account is changed under Household, by who may add one of their kind (P19).
- Requests, consent, duplicates and time of BOSS are refused by their services in a household's request, beside being hidden (P19).
- Whiteboards are left out until HOME's Comms has their editor (P19; P22).
- An app of households is asked who is told of a change by its row of `RecordLinkScreen` with `forHouseholds`, about a household's records alone. With the plain row HOME would have been a reader of a
  business's tasks (P19).
- Tasks has a root of HOME's own (`HomeCommons/Tasks.xml`), for the title of a task's page; the list and the page are BOSS's (P19).
- The app is Commons. "(Home)" is added in the App List alone, and only where a person has BOSS's too (P19).
- What a household owns is shared with its own people whichever suite asks, and a request of a household shares everything with them alone: one file for calendars, drives, files, contact books and every list of
  user groups (`HouseholdShares.js`). The people of the household's drive follow the household, so nobody is added or removed there by hand (P20).
- Which drives a request of a household knows is said by service ECAs on the framework's services of files, as for pages: every service that asks `get#DriveAccess` has the rule. A business's request keeps the
  framework's answer. The drive Records is not there at home, for an administrator either (P20).
- A drive made at home is a plain folder. The design had the other storages under More options; they are left out, as none of them is a home's question (P20).
- A link of a file or calendar asks for `HOUSEHOLD_LINK_SHARE` in the household of the thing, else in the one in use, and for a recent sign-in, as does showing a calendar's address. In a business's request a
  child is held to it too. Of the household's files only who manages the drive gives a link, an organizer (P20).
- An app's calendars from elsewhere, an employer's or another household's, stay listed and off, as in P17, and take no new event at home. The household's calendar is offered as Household, and in BOSS by the household's name (P20).
- What the people of a household shared with somebody by name ends as that one leaves, since they could share it because they were there together. It stays between two who also work for one business here or are in
  another household together, and on a business's drive. What who leaves shared with one person stays, and they can end it in HOME with no household too (P20).
- The files of a record have no versions at home. To read them would open the drive of the records there, and no home asked for them (P20).
- "Share my location" on the Maps page goes on to list the household's group: a location is one's own and no business's, and Browse is under no root of HOME (design §8.3, §12.6; P20).
- Moving an event says who sees it from then on, in the form, before Save. There is no "everyone" at home (P20).
- Who leaves is asked for each file or drive they shared with the whole household whether a copy stays, and a copy goes to a folder with their name. A copy that fails keeps them in the household. When an organizer
  ends the place nothing is copied, and the organizer is not told that there was something (P20).
- The page of addresses for phones is under Commons' settings until Home Lab has it (P20; P23).

## 5. Findings

Found in the source on December 27, 2026, before the build. The design has the corrected text; the reasons are here.

| # | Finding | Where |
| --- | --- | --- |
| F1 | `others()` lists whose records to hide, so households stay in it | `MM/service/mantle/OrganizationScope.js`, `humanres/RateAccess.js`, the PaymentMethod filters |
| F2 | "Every business" is worked out in seven places, not one | `Access.js`, `party/Identity.js`, `party/Organizations.js`, `product/StoreSubscriptions.js`, `ledger/AccountingPolicy.js`, `Currencies.js`, `ProductionCostClose.js` |
| F3 | A person with no internal employer is reached by everybody | `MM/service/mantle/party/PartyReach.js` |
| F4 | `MANTLE_PRIVATE_CONTACT` is on ordinary business grants too, and all sets are joined with "and" | `MB/data/BossSetupData01GroupsAndLaunchers.xml` |
| F5 | `queuedActiveOrgId` also means "all of this person's organizations" | `MM/service/mantle/work/WorkAccess.js`, `WorkCommits.js`, `MB/service/ironstone/admin/Lifecycle.js` |
| F6 | A stored scope is compared for equality when queued work runs | `CORE/service/queued_authz.rs` |
| F7 | A root with any declared parameter is left out of the shell | `CORE/screen/shell.rs`, `AppList.xml` |
| F8 | A nested render and a provider leave the caller's context changed | Fixed in P13: `ExecutionContext::keep_user_context` around both, and around a screen run as an agent's tool |
| F9 | `call#Providers` asks every app the person may open, and refusals add up | Fixed in P13: `CORE/screen/suites.rs`, `Refusals` in `CORE/service/shell.rs` |
| F10 | A task's organization is fixed when it is made | `MM/service/mantle/OrganizationScope.js` |
| F11 | `RecordLinkScreen` decides who is told of a change | `MM/service/mantle/record/RecordReaders.js` |
| F12 | A work item page opens only for an app listed in its table | `MB/service/ironstone/projects/WorkItemContexts.js` |
| F13 | BOSS hides Report a problem and Log call by denies for `BOSS_USERS`, which who has HOME alone is not in. Fixed in P15: the additions name BOSS's roots in `app-root` | `MB/data/BossSetupMaintenanceData.xml`, `BossSetupSalesData.xml` |
| F14 | A search document does not say reliably who wrote it, and embedding runs as nobody | `CORE/search/mod.rs` |
| F15 | Whoever makes a drive, calendar, contact book, room or space owns it or is in it | the framework's and Mantle's create services |

Found while building:

| # | Finding | Where |
| --- | --- | --- |
| F16 | The filters check a service's nested `call` too, so the household services write past them after their own checks | `ledger/EntityLib.js`, `party/Household.js` |
| F17 | Three grants for ordinary users lacked `MANTLE_PRIVATE_CONTACT` beside the four planned; a spec now checks every shipped grant with an organization set | `10-seed/Integrations.xml`, `10-seed/PartyAndIdentity.xml`, mr-three |
| F18 | "No limit" was also read as every organization in the area checks (`covers`, `owns`) and some 20 lists of BOSS | `sales/SalesAccess.js`, `work/MaintenanceAccess.js`, `product/StoreAdmin.js`, `marketing/MarketingAccess.js` |
| F19 | A refused password named every internal organization, households too | `party/PartyServices.xml` `find#PasswordRefuseWords` |
| F20 | The rule for a guest's own work needs the household in use though its records are closed to them | `party/Households.js` `here` |
| F21 | A provider or a nested render does not restore the user context (F8), so until P13 a HOME provider enters a household by `inHousehold` | Fixed in P13: the root's `context-service` enters it |

A fresh review of P3 to P6 found these, all fixed:

| # | Finding | Now |
| --- | --- | --- |
| F22 | Views over a household's kinds of record without an alias of the compared field found nothing once the server had a household: Marble's task, run and picklist lists | The views have the aliases; `OrganizationRules` checks every view, `HouseholdAdminView` reads three |
| F23 | A comment on a household's task had no organization, so a business's administrator found it | `record/RecordNotes.js` `householdScope` gives it the household's |
| F24 | An organizer could end who looks after the money and then name themselves; a right taken from an organizer could still be given to a new person | `Household.js` `mayGive`: oneself only as the first there ever was; another only what one holds now; only a holder takes the money from another |
| F25 | Mantle's right check of a party answered an administrator before the household was asked | `party/PartyNotes.js` `byHousehold` |
| F26 | Who left a household could still choose people for their record there | `Audience.js` `choose` |
| F27 | The report engine's row filter, the counts of projects and events in a search, and `get#MyTasks` did not leave households out | each does |
| F28 | In a transaction that had made a record with the key of an older one, and no foreign key to it, the framework no longer found the older one with a further condition; the household filter gives every find of work one, so a project's modules were not saved on a server with a household | mr-moqui: the transaction cache takes only a real foreign key for a parent it has just made |

The new specs take 5 s of the regression suites, which are within their budgets, so no budget was raised.

Open after stage 1, each for the phase named: direct `PROJECT_CLIENT` checks in the Projects services (P19, done); an event with no organization
in a household's calendar is still on a business's Today for who is on it (P17, done);
the pickers that list user groups offer a household's group in that household alone (done in P20); services that read projects past the filters
when `allProjects` is true (open: Projects, before HOME stores projects; in a household's request it is never true); a relationship from a household or between its people is held only by
where it leads (P19, done); a guest does not read the comments of a task they are on (P19, done).

P7 found these:

| # | Finding | Now |
| --- | --- | --- |
| F29 | mr-three's Doors had its own copy of the launcher's rule | `Doors.js` leaves out only an app that needs a parameter, as the launcher |
| F30 | Four requests of the page went by a plain `fetch` and named neither the tab nor the household: Chat's view-once photos, stickers and sealed files, a dashboard's inspect | They take `moqui.tabHeaders()` |
| F31 | Chat's outbox is one for all tabs, so a waiting message could be sent by a tab of another household | Each message keeps the values of the page it was written in |
| F32 | The url of the page took the request's value even where the root had settled on another | The root's value goes into the links, the menu data and the forms |

A review of P7 found these, all fixed:

| # | Finding | Now |
| --- | --- | --- |
| F33 | The menu data saves its parameters in the session for the next request, which may be another tab's: a read could answer for the other household, a right save could be refused, and one that named none could pass | A page parameter the session kept never counts, and none is saved there (`root_parameters.rs` `filled`, `render.rs` `kept_parameters`) |
| F34 | A write naming a value the root did not take (the person has left the household) was saved under the root's fallback | It is refused like one that names none, whatever the condition of `required-on-write` says |
| F35 | A saved find sent by email forgot its page's household and would render for the default one | `ScreenScheduled.pageParameters` keeps it; nothing is sent once the root settles on another. A find is scheduled for each household on its own, and Marble's Scheduled Finds opens it there |
| F36 | A form's own field named as the page parameter can only hold the page's value in the web client | Said in Qvt-Client: the choice of another household on a form takes a name of its own, such as `toHouseholdPartyId` |
| F37 | The App List's rule and Doors' had no test | `PageParametersPage` and `Village` have one |

Open after P7: links from notifications and records to
name one (P14, P18); downloads and images of a HOME `.qvue` screen take `moqui.withPageParameters(url)` (done, P20); the desktop app's
sends other than Chat's, and what it keeps for offline, know no household (P22, HC-OFFLINE); an agent that writes under a HOME root has to
give the parameter itself (P21).

P8 found these:

| # | Finding | Now |
| --- | --- | --- |
| F38 | Between a right old password and the second factor's code the session keeps only what kind of proof it had, for ten minutes, so a sign-in code ended meanwhile would still have counted | The session keeps which code it was, and `ec.user.preAuthenticated` asks that it is still open (`user/pre_authc.rs`) |
| F39 | Nothing held to one household the keeping of a child's sign-in: a second `join` with it would have set it too | `Household.js` `join` sets it only while no other household has it |
| F40 | Sign-In-Pathways said that the login form takes a mailed reset password; only a password change does | Corrected |
| F41 | The Change Password form said nothing of where a reset password goes | One line under Old Password, in English, Spanish and Chinese; on every server, for the mailed reset password (F45) |

A review of P8 found these, all fixed:

| # | Finding | Now |
| --- | --- | --- |
| F42 | A code was made for a child who is an adult member of another household, and would have opened that household's records and their part in it | `HouseholdSignIn.js` `helped` refuses it; joining a household as a member ends an open code (`Household.js` `join`). A child or a guest elsewhere is still helped |
| F43 | An open code outlived its maker's right to make it | It ends with the maker's organizer grant (`Household.js` `endGrant`) and with their account (`IssuedAccess.js` `codesMade`, and `SignInCode.js` `open` as it is used). What the child's account is given in the code's fifteen minutes, such as a user group, does not end it: accepted, in Sign-In-Pathways |
| F44 | No spec held the refusals for access the maker lacks, a closed account, a party a business owns, a site's session, and a member who is no child | `ResetPassword` and `HouseholdSignIn` have them; each was seen to fail with its rule taken out |
| F45 | The sign-in page of every server spoke of a sign-in code, also where none can be made | `user-facade/password@sign-in-codes`, false as it ships: no code is made and the form names only the reset password |

Open after P8: HOME's `MoquiConf.xml` sets `user-facade/password@sign-in-codes` to true, else no code is made at all, and names its
root groups in `mantle@household-account-groups`, else no child with an app gets one (P10); an accepted invitation passes `managesSignIn` to `join` only for an account it made (P11); Help with sign-in on MemberDetail,
which shows the code once, and handing the help to another household of the child, also when they leave the one that kept it (P12).

P9 looked for every path to a model again. All of these ask `models.rs` now, by the account, around it, or both:

- Agents: the Assist drawer and terminal, agents in chat rooms and their approval cards, `!assist`, remote members, watches, triggers,
  jobs, workers, A2A, MCP and the presenter all start and step in `run/mod.rs` and `run/step.rs`; MCP, A2A and the gateway also by
  their permissions. Reading and posting in rooms: `find#AgentHiddenRooms` (Chat's tools, wiki pages, the documents of Assist).
- Text: `ec.llm` and `AiTaskServices` (Mantle's case classification, expense and payable reading, content), the local classifier,
  the summary of a call's transcript.
- Embedding: `ec.llm.embed`, the search index's job, a search's query and ranking, the jobs and writes of vector fields, the
  skills, the gateway.
- Speech: dictation in the drawer, voice notes, voicemail, call recordings, files, Mantle's check notes, live captions (here and on
  an edge node), the voice agent's own hearing, reading aloud and greetings.
- Pictures: images and videos, by the agents' tools, the services and the gateway.

| # | Finding | Now |
| --- | --- | --- |
| F46 | Dictation in the Assist drawer goes to the speech model past `speech::transcribe`, held only by `AgentUse` | `assist/extras.rs` asks itself |
| F47 | The gateway's `/embeddings` and the skills' own embedder do not go through the search facade | Both ask `refused_outside` (`embed.rs`) |
| F48 | A vector field without an embedder of its own takes the search's at start, so a refusal there would have left it without one until a restart | It takes the installed one (`installed_embedder`) and asks at each use, by the entity facade's hook `outside_embedding_refused` |
| F49 | A room that keeps transcripts starts one when a host's leg binds, past the checks of the button | `turnOn` in `CallCaptions.js` asks as well |
| F50 | Attack-Surface-AI said that the embedding path does not check for an external user; it has since SEC-AI-07 | Corrected |

A review of P9 found these, all fixed:

| # | Finding | Now |
| --- | --- | --- |
| F51 | A forwarded voice note counted as the forwarder's: a child's was turned into text, and anybody else's could go to an outside model as one's own | The copy keeps who recorded it (`ChatAttachment.firstUploadedByUserId`, also over a second forward), and `transcribe#VoiceNote` asks by that |
| F52 | A merge moves a person's leg to the other call, so the first call no longer knew that a child was in it, and its recording got a text and a summary | `CallGuarded.js` `heardIn` also reads the call's `CallUserLog`, which stays; a merge now also puts right the log of somebody who had missed the call they are merged into |
| F53 | The media server's "off" came before the page asked, so nobody was told why the captions went off | The page tells it from the call's signal (`WebrootCall.js` `captionsGuarded`), once. The one who joined is not told, and a guest or a phone cannot be |
| F54 | No spec held the voicemail's rule and the check of the recording's waiting job | `GuardedAccount` runs both; each was seen to fail with its rule taken out |
| F55 | In a room with an outside person and a child the presenter still took requests | The child's rule wins (`rooms_without_agents`, `agents_kept_from`), so nothing of an agent goes on there |

Open after P9: HOME's children's group is granted `GUARDED_ACCOUNT` (P10); the policy and its switches, links, mail, outside sites and
people search, and what the parents read of it, with a child who is host in a room that keeps transcripts (P21); the parents see that a call or room has no AI only by the refusal's line
until then (P21); an administrator is not told that documents wait for a local embedding model (P10, with the grant). Not covered,
and said so in Guarded-Accounts: guests and phone callers, what somebody types or uploads about a child, dictation on the
person's own device, and business jobs that run as their own account.

P10, while it was built:

| # | Finding | Now |
| --- | --- | --- |
| F56 | An account made for a child who was in the household already got no permissions there and no seat in its audience group; only a new call of `start` gave them | A Mantle rule on `UserAccount.partyId` (`Households.eecas.xml`, `Household.js` `accountChanged`); an account moved to another person loses both |
| F57 | `accountOf` took any account of a person, also a closed one beside the one they use | It prefers one that may sign in |
| F58 | An organizer could turn on for themselves an app beyond their bundle, while the same was refused for a permission | Refused while there is another organizer |
| F59 | `HouseholdSignIn` failed with HOME loaded, since its children are then in HOME's groups, which its setting did not name | The spec adds its group to those the server names |

A review of P10 found these, all fixed:

| # | Finding | Now |
| --- | --- | --- |
| F60 | A second account of a person whose first one was closed got nothing in the household, and an organizer saw it as given and could not give it; of an only organizer's, nobody could | `Household.js` `followPerson`: each account has what the person has there |
| F61 | A child who was also a guest elsewhere lost the child's mark when their own household ended their place, or as a guest later | `HouseholdAccess.js` `wantedOf`: a guest's place says nothing of a child |
| F62 | Taking somebody out of a business, or an administrator, ended HOME's groups too, and nothing put them back | Mantle leaves them (`Lifecycle.js` `currentMemberships`), and HOME's rule puts back what anybody else ends |
| F63 | A household counted as another employer: a leaver kept every group of the business, and its HR read the household's name | `Lifecycle.js` `otherOrganizations`, `atHome`; also for a fixed term, a removal, and what the leaver owns |
| F64 | Maps could not be given by hand while the household gave it, so an organizer's switch decided over the business's | `makeRoom`, before the write. The group's row after a given one that ends is written ahead (`settle`), so a guest's mark too between two jobs |
| F65 | A merge of two parties left the place in the household behind and ended all the account had, a child's mark too | `Household.js` `mergeParties`, `checkMerge`; `Audience.js` `mergeChosen` |
| F66 | An app that is off in the household in use answered its transitions | `HouseholdRoot.js` `settle` |
| F67 | Found with F63: HOME's rule held the account's row, and the end of its sessions, in a transaction of its own, waited for it until both failed: nobody of a household could be taken out of a business | The rule holds a lock by name (`held`) |
| F68 | Found with F65: a contact administrator of a business could merge a person whom a household owns, by the id | `PartyMerge.js` `partiesOf`: not available |

The merge of December 28 with the commits fetched meanwhile, all fixed:

| # | Finding | Now |
| --- | --- | --- |
| F69 | A call's view told an external member of a record's room the room's name, which the chat keeps from them | `Calls.js` `roomNameOf` |
| F70 | A knock at a meeting door told who knocks to people in the meeting who are only in a household, a child too | `MeetingKnocks.js` tells it to `staffOf` (`Rights.js` of mr-three) |
| F71 | Whether somebody works here was asked by the mode of the request: in a household's, one of that household alone counted as staff, and somebody of the staff who is not in it did not. The rule that keeps the two general rooms of the village runs in such a request too, after a change of a household's guests | `Entry.js` `worksHere` asks for an organization that is no household |
| F72 | `moqui.fetchHere`, by which whiteboards read and save, sent neither the tab nor the page's household | It adds `moqui.tabHeaders()`, to this site alone and beside the caller's own headers |
| F73 | `WorldRoom`, where a chat room meets, had no organization rule and no reason for having none | The reason, in `OrganizationRuleReasons.js`: who may join the room's call is asked |
| F74 | An account moved to another person by mistake and back had no permission in the household again; where it was the only organizer's, nobody there could give it. One that had been somebody else's in the same household got nothing either | `Household.js` `followPerson` goes by the person's rows and not the account's |

A review of the merge found these, all fixed:

| # | Finding | Now |
| --- | --- | --- |
| F75 | While a person's only account was away nothing could be taken from them, and nobody was told so: it came back with their next account. An organizer without an account could be ended by whoever manages the members | `Household.js` `grantsOf` answers what waits for the next account, and `endGrant` takes it |
| F76 | A permission's row made before `OrganizationPermission.partyId` has none, so a person's next account got what had been taken from them | A statement in Upgrading fills it, before accounts are moved |
| F77 | The fetched commits brought an entity lint error (50 for P10's 49): the venue's grant for a call's requests was one pattern of 496 characters, and the name holds 255 on MySQL, where nobody could have joined a call from a meeting in 3D | Four rows in `ThreeSetupData.xml` of mr-three; the 49 are from before this work |
| F78 | The design's table of `OrganizationPermission` lacked the two new fields | §12.2 |

Two changes of the fetched commits need something of a database made before them: a column that changes by hand, and a seed load
([Upgrading](../../mr-mantle/docs/Upgrading.md#the-day-a-deal-is-expected-to-close-december-2026)). One that has a household already
needs the statement of F76
([Upgrading](../../mr-mantle/docs/Upgrading.md#the-end-of-somebodys-work-leaves-what-their-household-gives-december-2026)).

Open after the merge, for P12: MemberDetail says of a person without an account (`hasAccount`) that what is on waits for their sign-in. A
person whose kind is changed meanwhile starts with the new bundle alone; what an organizer had given beside the old one is given again.

Open after P10: the invitation's join passes through the same rules, so P11 writes no group. For P12: the notices of joining and
leaving, a link in `HouseholdAccessChanged` to MemberDetail, the household's picture in `get#HouseholdContext`, and `SetUp` named in
`settle`'s `withoutHousehold`, so who is in no household can open it. P18, P19, P22 and P23 mount their roots with
the few lines at the top of `HouseholdRoot.js`. A guest's job that ends on a known date is marked from that date. An organization that becomes a business of the server later does not
move its people by itself (`update#RootGroups` does).

P11, while it was built:

| # | Finding | Now |
| --- | --- | --- |
| F79 | Rights chosen for a person without an account were given at their first sign-in without asking the giver again (found in stage 1) | By an invitation they are asked again, of who invited. An account that who runs the server makes for the person still gets what waits, as in P10 |
| F80 | `queue#Delivery` of the mail ledger, called with authorization disabled, makes its row under the page's grant, or none, so an organizer's page could not queue the mail | The invitation's delivery is queued as the system, after the right is checked (`HouseholdInvitations.js` `queueMail`) |
| F81 | The mail ledger keeps the address of an invited person, and nothing held a household's rows from a business's administrator | `MPC_HOME_MessageDelivery` in `MANTLE_PRIVATE_CONTACT`; `HouseholdAdminView` names it |
| F82 | `accept#Invitation` runs as nobody for a new account, so who gave the rights was empty | `Household.js` `givenBy` names the inviter |

A review of P11 found these, all fixed:

| # | Finding | Now |
| --- | --- | --- |
| F83 | An invitation for a person who was there kept its kind when an organizer changed the person's: the page told the old kind and lifetime, the accept gave the new one, and who may invite guests alone could still show the link of a guest who had become a member | `HouseholdInvitations.js` `stands`: such an invitation is over |
| F84 | A sign-in lock after wrong passwords, which ends by itself, counted as a closed account: the inviter's invitations read as no longer valid, a child's waiting accept could not be agreed to, and a locked organizer did not count as one, so the only one could have left the household without any | `Household.js` `mayAct` asks the framework's `closed` (`AccountMail.js`) |
| F85 | An invitation that could not be sent again still refused a new one for the same address or person, and each refusal named the other way | `invite#Person` ends it. Where somebody else's stands in the way, it says so |
| F86 | No spec held that the inviter is asked again when the other household agrees | `HouseholdInvitation.spec.js` |

Open after P11, for P12: where an organizer changes the kind of a person who has an invitation, the page says that it is over and offers to invite them
again (`find#Invitations` leaves it out but with `includeEnded`). The pages Invitations and AddPerson, with `find#Invitations`' two lists (`confirmationList` is what another household asks), and the
household's three topics: nobody is told yet that somebody joined, or that a confirmation waits. For slice 7: the rows of `HouseholdInvitationShare`, made with the
invitation and given at the accept. For P18: the page's last button opens `/qapps`, and may open Today. For P21: the line about AI for a child
says that all of it is off.

P12, while it was built:

| # | Finding | Now |
| --- | --- | --- |
| F87 | The root put every name of `get#HouseholdContext` in the page's context, also `householdMemberId`, `timeZone` and `locale`, which took the place of what a form or link had sent: a person's page showed the reader, and the settings saved what was there before | `HouseholdRoot.js` puts six names, and the whole answer in the map `householdContext` |
| F88 | A root's always-actions run for a page beneath it too, so a grant for that page alone does not open it | `HOME_SET_UP` has the page and the service of the context |
| F89 | The framework had no way for an application to keep the people of a chat room by a record of its own: `add#Member` and `remove#Member` are a member's acts, with their messages and rules | `ChatServices.make#KeptRoom`, `keep#RoomMember` |
| F90 | A live location that somebody shared with a group went on after they left the group | `LocationServices.end#GroupShares`, called as a place ends |
| F91 | `People` is a container now and is the same for everybody, so the browser gets it without the root's check; the page in it has the check | `HouseholdContext.spec.js` asks for `People/List` |
| F92 | "On" is translated as the preposition | The switches say `On##Switch` |

A review of P12 found these, all fixed:

| # | Finding | Now |
| --- | --- | --- |
| F93 | After a change of kind the page of a person still said that an invitation waits, and no page was left to invite them from; the same for one that ran out | `HouseholdInvitations.js` `openFor` says what there is; a new invitation takes the place of one that ran out |
| F94 | Who left their only household, or made themself a guest there, came to a page that does not open for them | They come to the list of apps (`People.js` `opensHousehold`) |
| F95 | The household's calendar was on in BOSS's calendar at once, with an id for its owner's name | Off until its person turns it on there, and a business's the same in HOME (`Households.js` `elsewhere`, `CalendarRail.js` of mr-boss) |
| F96 | Mantle's contact services answered a member's own email address and phones to the others of the household, whatever the person lets them see | `PersonPrivacy.js` `peopleAtHome`, which the contact services, the party search, the duplicates check, the map and BOSS's contact pages ask. The search index has no contact of a person whom a household owns |
| F97 | The page asked for a recent sign-in at every switch and change of kind | Only for an organizer's right and the money's, as the service does (`Household.js` `asksWho`) |
| F98 | What a change of kind changes left out rights that were added beside the start and end with it, as the care of the money | `People.js` `changeOptions` asks what the new start allows (`Household.js` `allows`) |
| F99 | An organizer was told to have a person add an email address on a page that had no field for it | One's own page has it (`store#OwnEmail`). Where another household keeps the sign-in the organizer is told to ask, and not whether there is one |
| F100 | An address form sent empty changed nothing and said that it was saved | It removes the address |
| F101 | A child's sign-in code was shown, and used up, on the page of whichever child was opened next. The same of the recovery code on UserDetail and the carrier's rates in BOSS | `ShownOnce.js` `take` takes the value of the page's record alone |
| F102 | The household's picture was not in `get#HouseholdContext` | `hasPicture` |

HOME's server budget went from 5 to 7 s for `HouseholdApp.spec.js` (1.8 s; all of HOME's specs took 5.3 to 6.1 s).

`ChildAccountWalk` has what slice 2 can carry: adding, joining by the link, the password forgotten and set again with a code, and who helped. The last is
read on a page of the tests until HOME has one for notices (P18). To add: the organizer cannot open the child's note (its page is there since P19, and `HomeCommons.spec.js` checks it), location (Maps) and
room (P22).

Open after P12:

- P18: a guest leaving by themself from a page of their own, as the Household app is off for guests; the page of notices, which the three topics are read on; a photo of a person;
  one's own name, birthday, and the contact email and phone that others may be let see, which no page of HOME takes yet (an invitation gives the address to the account alone).
- P19: the tasks under Needs someone open the task, and are given on there; the name of a person without an account is changed on their page. Done.
- P20: a copy of shared files in the household's drive for who leaves, by the hook in `Apps.js`. Done.
- P21: the switches of a guarded account on MemberDetail.
- Slice 7: SharedOutside, and what a guest reaches on MemberDetail. Slice 10: Child Assist. After stage 6: the export, and closing a household, also one
  made by mistake that nobody came into.

P13, while it was built:

| # | Finding | Now |
| --- | --- | --- |
| F103 | The App List runs `arrange` under a grant that reaches every screen, so `isPermitted` said yes to anybody for SetUp | `isPermittedOwn` (`Launcher.js`) |
| F104 | Two apps that register the same provider are asked once, for the first of them. With two suites the one left out could be the only one of its suite | The suite is taken before what is equal, and equal is by suite (`declared_providers`) |
| F105 | BOSS's Mark all read marked every topic, so one of HOME's would have been read unseen | `mark#InboxRead` and `mark#NotificationsViewed` leave the other shell's topics |

A review of P13 found these, all fixed:

| # | Finding | Now |
| --- | --- | --- |
| F106 | BOSS's settings of notifications left out HOME's three topics, which its tray still listed, so their emails could not be turned off anywhere | The settings leave out only what `get#OtherSuiteTopics` says, as the lists and counts do. The rows of a notification have the title of an app of the other suite too |
| F107 | The palette's recent records were the newest 15 of both suites and split after that in the client, so none of the page's could be left; the page's own screens, shown when there are none, were not split | `get#ShellRecentRecords` leaves the other suite's out first (`get#OtherSuiteApps`), and the clients ask again after a change |
| F108 | BOSS's Preferences no longer offered an app of HOME to start in | `sri.getShellProviders(kind, true)` |
| F109 | A quick-create kind with a condition was asked for no household, or the kept one, and kept for the session whatever the household | The shell data is asked for what the address says, again when the page has another value (`followsPage`), and the kept providers are by it |
| F110 | The terminal went on showing the business's counts in a suite without counts | The counts are the new shell's when the suite changes, none too |
| F111 | A tab opened in the suite the browser was last in did not keep it for its own reload | `loadShellData` keeps it |
| F112 | Going to the other suite closed a tray window and dropped what was typed in it | `changeTrayShell` in `WebrootVue.qvt.js` |
| F113 | No test held marking all as read by the framework's service, the user context after an agent's tool, and the counts sent by suite | `CORE/screen/tests/{suites,agent_tools}.rs` |

`enter#Provider` answers `available` false where the app is off for the person in the household of the page; its providers then have nothing, and refuse everybody.

HOME's server budget went from 7 to 8 s for `HomeSuite.spec.js` (1.0 s).

Open after P13:

- P18: the `shell-suite` on Today's root (tray, quick create, mail, calls, the counts service), and with it the avatar address, which is of the page and not of the suite.
  From then on BOSS neither lists nor sets up HOME's topics for a person of both, so HOME's page of notices comes with their settings (in app, email, digest) in the same phase.
- P19: the header still says "Commons (Home)" as the app's title where BOSS's Commons is not listed; only the App List drops the suffix. Done.
- P21: HOME's Comms root for the desktop and mobile shell, which is of the suite of its Comms app. It takes the place of `test/screen/HomeCommsTest.xml`.
- Not in a phase yet: a screen in a window of its own (a float of kind `screen`) opened in one suite asks as the page under it, so after going to the
  other suite its lists are of that one. Whom it may reach still follows the services' own checks.
- P22: HOME's `chat-target` and `call-target` (`check#ChatTarget`). Until then a person of both suites reaches in HOME whom BOSS lets them reach, and
  no provider holds back who has HOME alone, as before.

P14, while it was built:

| # | Finding | Now |
| --- | --- | --- |
| F114 | HOME's groups hold the grants of roots that are not built, so `isPermittedOwn` alone would have linked to pages that are not there | A route also needs `ec.screen.pathTarget` |
| F115 | With authorization turned off by a caller, `get#RecordLinkInfo` answers yes for any record that is there | `RecordRoutes.js` `sees` turns it on for the question, and what fails is not seen |
| F116 | A script file whose top level only declares is kept for the whole outer run, with a `Map` it fills, so an app turned off in it was still a link | The answers are in a `let`, which is of one caller |
| F117 | The notice of one moved occurrence of a series rewrote `workEffortId` in its link, and a link by record has `id` | Both, in `update#EventOccurrence` |

A review of P14 found these, all fixed but for the one that did not hold:

| # | Finding | Now |
| --- | --- | --- |
| F118 | The link stored in a notice was of the sender's suite. A household's event changed in BOSS sent an address of Commons to who has HOME alone, and an answer given in HOME sent an address of HOME to a colleague who has BOSS alone | `stored` is by the record's household and always the business's link, HOME's goes with it, and each recipient gets the first they may open: `noticeLinks` (`RecordRoutes.js`), `link` with an array (`CORE/notify`) |
| F119 | A stored link to a drive or room of no household led nowhere in BOSS, as `get#RecordLink` knows neither, and what a link says of the page (an instance, a review, a file) was lost for every business's record. Commons' `openRecord` did not take it | `businessPage` in `AppPaths.js`; the transition has the same parameters as HOME's |
| F120 | An error of the question where a record opens ended `openRecord` in an error response | `open` logs it, leaves no error and answers none, so the link ends as one to nothing |
| F121 | `//Commons/Notifications` under "Open all approvals" was thought to lead out of HOME. It does not: the link shows only where another app of BOSS mounts the page for its own topics (`topicFilter`), and leads from there to all approvals | As it was. Another did: saving the appearance in Preferences went to Commons' page; it is the app's own now. `AppPaths.spec.js` holds the pages of Commons to relative links, with those named that have a reason |

HOME's server budget went from 8 to 8.6 s: all its server specs took 7.7 s before the review, and `HomeLinks.spec.js` 0.6 s more after it, 1.8 s.

Open after P14:

- P18: `openRecord` on Today's root, with the row `page.open`; until then a link in a mail opens for who has the Household app. The links of the topics that both suites use
  (`WorkItemChanged`, reminders, mentions, the account's own) still lead to BOSS's pages by `NotificationTopicLink`, so HOME's rows for them come with its page of
  notices.
- P19: `VaultContacts.qvue` under Contacts names Commons' Vault, which HOME has not: hide it there, or give the vault a page (slice 9). The tabs Requests and Consent of
  a contact, and the project of a task's path, are BOSS's: HC-MOUNT hides them (P15). The titles in Tasks' own list are links by the row of its page. Done.
- P20: a file of a household's drive has no link until HOME has Files, as its row says. Done in P20.
- P22: the texts of the Comms settings card say Commons Preferences. A chat's own notices (`ChatServices`, `ChatInvites.js`) have one link, by the page the message was
  written on or `comms@app-root`: give them HOME's Chat as a second.
- Slice 9: Knowledge and Vault name Commons in their own links, and the request for a page's review has the one link that Knowledge gives it.
- Home & Auto: `get#TaskAccess` names a Maintenance page in its refusal for managed work (design-home-auto.md, `HA-CHORE-LOOK`).

P15, while it was built:

| # | Finding | Now |
| --- | --- | --- |
| F122 | The terminal said the title of a field that its `hide` hides in the header of a column it shares with others (Project / Est / rem) | Left out, as its cell was (`ScreenTui.js`) |
| F123 | An `ext-action` that the load leaves out was only a line of the server's log | An error of `moqui lint --screens` |
| F124 | The page of Knowledge had Commons' address of the notes in the browser's file, so P14 did not see it | `Knowledge/setup` answers `notesUrl` by `AppPaths.js`; without a page the row is not shown |

Every `ext-action` there is. There is no `ext-panel`, and none of either in mr-mantle, mr-marble and basic-comms. "In HOME" is what a HOME root that mounts the
screen shows.

| Component, screen of Comms | Addition | What held it back before | In HOME |
| --- | --- | --- | --- |
| mr-boss, Chat | `boss.createTask`, `boss.createEvent` | the hook `create-from` | with HOME's provider (P22) |
| mr-boss, Chat | `boss.createRequest` | the hook alone | no: `app-root` |
| mr-boss, Chat | `boss.createCase`, `boss.addToClaim`, `boss.createApplication`, `sales.createLead`, `sales.createRfq` | the hook and a permission of BOSS | no: `app-root` |
| mr-boss, Chat and Calls/Voicemail | `maintenance.reportProblem` | a deny for `BOSS_USERS` (F13) | no: `app-root` |
| mr-boss, Calls/Call and Calls/Voicemail | `sales.logCall` | a deny for `BOSS_USERS` (F13) | no: `app-root` |
| mr-boss, Calls/Voicemail and Inbox/Mail | `boss.createCase`, `sales.createLead`, and in Mail `sales.createRfq` | a permission of BOSS | no: `app-root` |
| mr-three, Calls/Call | `three.joinMeeting` | the room of the call | yes, for who may open the world |

A review of P15 found these, all fixed:

| # | Finding | Now |
| --- | --- | --- |
| F125 | Contact books asked for the household by the request's whole mode, so its name was missing and a shared book was made for no organization, which is then in BOSS's lists too | `Access.js` `household` |
| F126 | Mail offered a request from a message, mailboxes, a shared account and the filing of mail on customers' records as soon as an app answers the Inbox | The parts `mailRequests`, `mailboxes`, `mailShared` and `mailFiling` |
| F127 | A contact's tasks, the links of a task, a task's history and card, and the messages of a move or of a save that met another's change had BOSS's names of the statuses | HOME's words, by the `statusId` that each now has |
| F128 | Under Marble's root the two panels of BOSS took a map that came with the request | They set it to null |
| F129 | The spec of a task would have passed with nothing hidden, as its task was in no project and served no request | It opens `IRON-7`, which has both in BOSS |
| F130 | `HomeMounts` and `HomeSuite` in one run made the same grant twice, and the second failed | `HomeSpecLib.js` `opens` |

HOME's server budget went from 8.6 to 11.1 s, by the 2.5 s of `HomeMounts.spec.js`, which takes 2.6 s since its review, most of it renders of BOSS's screens under HOME's policy. What the `.qvue` pages show was seen
in a browser, under HOME's policy and under BOSS's own root, and has no client spec: a page of the shell costs more than the client budget.

Open after P15. Hiding is no refusal: each line that names a service is one that still answers when it is called by hand, by who has the root's grant.

- P18: Preferences has its words for a household (`organizationZone`), and `Approvals waiting` is Waiting for you in the page and the panel of notices. The help and texts of
  the tray beyond that title are not looked through.
- P19: `find#ContactRows` and `get#ContactRecord` still give the parties with a role (scope `directory` and `all`) that the page's row filters let through, and the scope `all`
  shows them; `search#Assignees` finds whoever `PartyReach.js` lets the person reach, by accounts, and so nobody of the household who has none. `convert#TaskToRequest`, `clockIn#Task` and the
  transitions of a contact's consent answer for a task or contact the person may see. Contacts brings the pages Duplicates, Compare and Import with it, and Tasks a task's page: mount the
  screens one by one, or refuse there. `WorkItemContexts.js` needs a row for `HomeCommons`. Done.
- P19: `publish#Version` and the request for a page's review answer who may change the page. The pages Review and Spaces are beneath Knowledge by address. Done in P19: refused, and those pages are empty.
- P20, done (the drives by `HouseholdFiles.js`, rooms refused in a household's request): `get#FilesData`, `get#UserDrives` and the pages of a drive give the drive Records; `create#SharedDrive` makes a drive with git (`gitDb`, `gitLocal`) for anybody, by design, and a mirror only
  for `GIT_REPOSITORY_ADMIN`. `get#CalendarSetup` lists the bookable rooms its row filters let through, `book#EventResource` and Find a time take one, and Calendar/Schedules is a page by address.
  ContactBooks still offers a share with "a user group", which a household has no use for.
- P22: HOME's `inbox-source` decides what it answers: `prepare#CreateFromMessage` for a request, `search#Recipients` for mailboxes. BOSS's extension of Mail has its `mailbox` transitions
  under every mount, for who has them. `save#AccountOptions` and `create#EmailAccount` still make an account shared, and one hosted here puts every message of a known
  contact on their records by default (`defaultFiling`), with no choice shown. The texts of the wizard say "this business hosts".
- P22: `create#Room` and a room's settings take `CrvUsers`, by which every account of the server reads the room: a household's room must be refused that, or made so that
  only its people are meant. `find#ChatRooms` with `joinableOnly` lists the public rooms of the business. `report#MaintenanceProblem` and the case from a message ask for a
  permission of BOSS, which nobody has by HOME; BOSS's screens for both are beneath the mounted message by address. The texts of calls that name the organization ("outside this organization's
  own servers") and of the Comms settings card (Commons Preferences) are as they were.
- P23: an app password of scope `ssh` is made for who asks, and SFTP takes it: Sync hides it only.
- Slice 9 and later: a root of HOME that mounts Boards, Meetings or another screen not named here goes through its organization words first.

### After the merge

Between P15 and P16 the commits fetched meanwhile were merged, in mr-moqui, mr-boss, mr-mantle, mr-l10n and mr-marble. They are File Opening
([its plan](../../../../../plans/archive/File-Opening.md)): what a file is by its name in one place (`FileKinds.js`), previews of archives, mail, databases and SVG pictures, any text
edited, a file shown and edited in the terminal, a picture marked up or kept as a PNG, and [the openers of a file](../../../../../docs/ui/Qvt-Client.md#openers-of-a-file), by which a file of Files, a
message or a page opens in CalcGrid, on a board or a map, or is imported as a page, events, contacts or mail. With them came that session's merge of P7 to P13.

| # | Finding | Now |
| --- | --- | --- |
| F131 | Since P13 the web shell had no apps, tray or palette: the answer of `/shellData` was compared by identity with what was asked, of which Vue keeps a proxy | Fixed by the fetched `a2e63aa0c` (`markRaw`), kept whole. Seen in a real page of both suites |
| F132 | The terminal's file view, Make a page and a note's files in the terminal had links to `//Commons/...`, some of them in lines that merged without a conflict | Relative; `AppPaths.spec.js` found them, and `HomeMounts.spec.js` holds the file view under another root |
| F133 | Make a page offered every space the person may add pages to, also where the mounting app leaves out the choice of a space | With `pageSpaces` left out: the notes, and the space of the page it was opened from |
| F134 | The pictures and downloads that the browser fetches itself did not name the page's household: those of a note and of Files, which marking up a picture uses too, and, found by the review, the zip and the played sound or film of Files, those of Knowledge, a record's files and Chatter, a calendar's export, the workbook of CalcGrid and every avatar, with no spec of any | `moqui.withPageParameters` in each, and in `m-avatar` for its picture. `BrowserAddresses.spec.js` (mr-boss, client) holds the screens to it, and the shell's `records` page the avatar |

The openers are of the suite of the page, in the browser and in the terminal, so HOME offers none of BOSS's. Whoever may open Dashboards or Maps, which are of no suite, has
their openers in HOME too. `HomeMounts.spec.js` takes 0.1 s more, within HOME's budget.

Open after the merge:

- P19: HOME's root of Commons needs the subscreen PageImport and its own `file-opener` for Make a page and Import contacts; without them Notes has no New note from a file. The text "My notes (you and
  administrators only)" is BOSS's. Done.
- P19, P20: `import#WikiPage` takes any space the person may add pages to, a business's too, as `create#Page` does. Done in P19: a request of a household knows its space and the person's notes alone.
- P20, done without CalcGrid, which HOME does not take: HOME's root needs FilesTui beside Files, and its own openers for Add to a calendar and, if HOME wants it, Open in CalcGrid. That one also needs the subscreen CalcGrid, `reportPolicy` set in the
  root's `always-actions` as in BOSS's Commons, and a grant of `CALC_PROFILE_FILES` to HOME's groups, as `BOSS_USERS` alone has it. FilesTui and `preview` show a file of the drive Records by its
  address, to whoever may see its record.
- P22: `DocumentSources.js` lets a file of a message be opened only by who may open BasicComms or BOSS's Comms (`comms`), so who has HOME alone gets none until it knows HOME's root. HOME's Comms needs its
  own openers for Import into mail and Add to a board.
- P22: the pictures, sounds and downloads of the framework's Comms do not name the household yet, but for the avatars: `Chat.qvue` (files, posters, stickers, an event's calendar file),
  `Inbox/Mail.qvue` (attachments and the pictures in a message), `Calls/Recordings.qvue`, `Calls/Voicemail.qvue`, `Settings/Phone.qvue` and the pictures of `Boards/Board.qvue`. They take
  `moqui.withPageParameters`, and a feature each in the way of `BrowserAddresses.spec.js`.
- P22 or slice 9, with Boards: `find#ChangedBoards` lists the boards the person changed lately, a business's and a household's together.
- Slice 8: the opener of Maps shows in HOME for whoever has Maps, and Maps has no household.
- The commits that were fetched while this merge was made are in since the [third one](#after-the-third-merge).

The script lint counts 6 more finds of an entity no definition has, for information alone: all are the calls of a helper named `one` in the framework's `WebrootWhiteboard.spec.js`, which finds
shapes on a board.

### After the third merge

What was fetched on December 28 at 12:09 was merged before P16: 23 commits of mr-moqui (`c1e28d791`) and 25 of mr-three (`df6d433`, which has no commit of ours beneath it and needs the
former). mr-moqui's have [voices in a place](../../../../../docs/tools/Comms.md#voices-in-a-place): who is in one space of a place talks to each other, by an engine beside the calls' (`crates/moqui-rtc/src/voices.rs`,
`moqui-host` `notws/room/voice.rs` and `rtc/place_voices.rs`, `WebrootVoice.js`), with `room-voices`, `room-voice-people` and `room-voice-lines` of the `/notws` endpoint. A block of
the chat holds at once where the two meet (`forget#UserNames`), a user from outside is told nobody's status, and `call#Providers` asks the providers of every suite with
`everySuite`. mr-three's have talking in the town, three venues, guarded accounts kept out of the village, and a page that goes from meeting to meeting, for which the venue's root
declares no parameters. No text was in conflict.

| # | Finding | Now |
| --- | --- | --- |
| F135 | With `everySuite` a provider that two suites register under one name was asked for the first suite alone (F104 again), so a meeting would not have found the event of a household's calendar. The same held for `sms-consent` | Where every suite is asked, what is equal is by suite (`declared_providers`, `CORE/screen/tests/suites.rs`) |
| F136 | `knock#MeetingDoor` refused who is from outside and left everybody else to the page above it | It asks for the entry to the village (`MeetingKnocks.js`, mr-three's `Meetings.spec.js`) |

What was looked at where the two sides meet, and holds:

- `everySuite` counts for no hook that refuses users: on a page of a suite `chat-target` and `call-target` are asked as without it. Each provider runs with its own app's `context-service`, so HOME's
  is in its household. The checks of an `ext-action` ask the page's suite, after `app-root`.
- Into the street, a house or a voice there comes who `Entry.js` `mayEnter` lets in: the pages, the services and `admit#Person`, which the socket asks as the user every 35 seconds. It refuses who is from
  outside, a guarded account and who is here only for a household, whatever group they are in. A zone has a sound only where the person may enter it, a meeting has none beside its call.
- The two general rooms follow a mark or a grant as it is committed, and the call that goes on there with them. Work that ended is found by the job every 15 minutes; the doors are shut before.
- A meeting is the call of its chat room, and the right to it is that call's: a guarded account, or somebody of a household, who is a member of the chat room is in its call, and so in its room in 3D.
  They are told of no house of the town, and hear no knock. That is mr-three's rule by the owner's decision; who may be in which chat room is P21's and P22's to say.
- The venue's root declares no page parameters, so a meeting named before is never taken for the one asked for. A tab that came from a household's page still names that household in the header: it says nothing to
  the venue, and tells HOME's providers whose they are asked for.
- Every writer of a block goes through `ChatBlocks.js`, which has both ways forgotten. The readers of whom one may reach ask as before.

Open after the third merge:

- P21: the places and voices of the framework ask for no mark of an account. Nobody guarded comes into the village, so P21 has no switch to add for it; the switches on MemberDetail for being seen
  and for talking in a place come with HOME's own world.
- P22: the page of a meeting (`/qapps/venue`) links to the chat, the notes and the board by the apps Comms and Commons of BOSS, and asks for the calendar's event only of who has BOSS's Comms
  (`Meetings.js` `view`, `agenda`). For who has HOME alone it needs HOME's addresses, as `AppPaths.js` has them, and HOME's Comms a `meetings-source`. Opened by its address the page names no household, so the provider answers
  for the one the person last chose, unless it looks through all of theirs.
- Who has the village's grant and is refused by `Entry.js` (a guarded account, or a person of a household put into that group) reads the framework's words of a refused screen, with its location, where everybody
  else reads "You may not open this page". No group of HOME has the grant.
- P22: `three.joinMeeting` shows in a call of HOME's Comms for whoever has a room that meets in 3D. An administrator of the village can bind a household's room that they are in to a door of the
  business's town (`MeetingAdmin.js` `rooms`): leave those out, or say that it is one.

### After the fourth merge

What was fetched on December 28 at 13:07 was merged before P16: 36 commits of mr-moqui (`80d709ff0`). They have [client telemetry](../../../../../docs/tools/Monitoring.md#client-events) (which events a page
or an app may send, at a level the server sets and a person may lower), the regressions of clients and the datasets of what people meet, [object stores](../../../../../docs/security/Attack-Surface-Files.md#object-stores)
(a directory or an S3 bucket), a [service over the model gateway](../../../../../docs/ai/Gateway.md#from-a-services-script), sealed files in chunks (`moqui-vault` `stream.rs`), sign-in asked for by a page of
the mobile app, protected paths of a branch, and `moqui journey` and `moqui surface` with their locked files. No text was in conflict, and no file of the batch was changed on our side since `c1e28d791`; where both
changed one since December 27 (the conf, `QvtConfig.js`, `render.rs`, `forms.rs`, the lists of services) both changes are there.

| # | Finding | Now |
| --- | --- | --- |
| F137 | The gateway's service called a model for whoever was signed in, a guarded account too: the gateway knows only the key's user | `call#Model` asks first and answers `MODEL_REFUSED` (`ModelGateway.js`, `GuardedAccount.spec.js`) |
| F138 | The client level alone, without browser telemetry, had each page send what the server then refused, with an error in the log each time | The server takes errors, declared events and attempts at that level, and no other span and no replay (`browser.rs` `takes`) |
| F139 | A link outside the apps was named in telemetry by the last step of its path, which for a link such as `/h/<token>` is the token | Only a link to a screen of an app has a name (`WebrootRum.js` `controlOf`) |
| F140 | The menu of the desktop's sign-in page had Report an issue, which did nothing where the app has no such thing, and the bundled screens were not made again | The menu is there only with something to report to; `bundled-screens.js` has the page |

What later phases have to know:

- **Models (P21, Child Assist).** A script of HOME uses `ec.llm`, which counts for the person and asks `user/models.rs`. `call#Model` is a call of it too
  ([T2](#t2-callmodel-on-ecllm-and-the-vaults-streams)); an answer it keeps goes to the same person who asks with the same `idempotencyKey`, whatever household they are in: such a key has the household in it.
- **Telemetry (P21, P23).** Off by default, and then a page of Commons or Household loads no script for it and sends nothing (looked at in a browser). Turned on, it knows no household and no guarded account: a child's pages are
  measured as anyone's, with the names of forms, fields and screens, never a value, and each record has the user's id. The datasets leave out groups of fewer than five *records*, not people, so on a
  home's server one person can be such a group. P21 decides whether a guarded account is `off` whatever the server says; until then a home's server leaves the level `off`. Home Lab (P23) shows none of it.
- **The dataset of cases.** It names the first user group of who changed a status. No entity of a household is to be declared in `telemetry/cases`.
- **Object stores (Media; no screen of Commons in HOME uses one, P20).** Their services ask nothing of whose an object is: a service of HOME that uses one checks the household first and makes the key itself.
- **Tests.** `test/journeys` with its budget, `test/surface` and `ci.xml` change only with the user's approval, file by file. HOME has none of them. A golden path is a journey from now on, so P18's and P22's
  "usable when" may ask for one: propose it, and it is recorded once the user agrees. HOME's own `test/budget` still goes up by the measured seconds of a phase's new specs, with a dated line; no other
  component's does. A generated file is made again by its command and its diff read.

### P16

| # | Finding | Now |
| --- | --- | --- |
| F141 | A sub-task in Commons was made as a private task and then moved under its parent, which would have made it the household's afterwards, and is refused now | `add#SubTask` makes it under a household's task |
| F142 | Commons' list, a task's page and the bulk delete compared the owner themselves, who is the household here | `canDelete` of `get#TaskAccess`, and `HouseholdTasks.js` in `decorate#TaskRows` |
| F143 | A repeating task gave the next one to its people and followers without a look at whether they are still here | Those who left the household are left out |
| F144 | Projects' rule of an administrator (`managesUnprojected`, `seenByUser`) counted a household's task as anybody's | Not outside the household's request |
| F145 | Nobody was told of a household's item at all: the readers were asked in a business's request, where it is not there | Asked in the household's |

A review of P16 found these, all fixed, each with a check in `HouseholdTasks.spec.js`:

| # | Finding | Now |
| --- | --- | --- |
| F146 | A finished task of a household left its duplicates open, and a refusal hid the person's own open sub-item: what a person may do was asked in a business's request, and of who has a work screen | Asked in the household, a home's task by its own rule |
| F147 | A to-do made on a phone had no owner, so its own person could not delete it in HOME | The person is its owner. One stored without is theirs in HOME by the audit log |
| F148 | Undo emptied a percent of 100 that the change did not write, and did not bring back the one before | The percent is logged, and goes back when the change wrote it |
| F149 | A guest who may change a household's task could copy it by the service's own rule | A copy is asked for as a new task. One a guest may make is written, which their filters refused |
| F150 | A Mantle service could put a second person on a private task in HOME, as a task made of a chat message | The rule of the row refuses it |

The builder's open checks are there too: a request that moved with the item, work with a service of its own and managed work, and a task changed, added and taken off by a phone. The sentences of the
phase have their Spanish and Chinese (mr-l10n, `EsMantleHousehold.xml`, `ZhMantleHousehold.xml`).

Mr-mantle's specs `HouseholdTasks` and `HouseholdNotices` take 11 s, within its budget. `HomeMounts.spec.js` has the household's tasks through BOSS's services, for which HOME's
server budget went from 11.1 to 11.6 s.

Open after P16:

- P17, P18: Today's list has a household's task for who it is given to alone. "Anyone can do these" needs a find of those with nobody. The Undo of Today calls `undo#TaskStatus`; it
  answers `nextWorkEffortId` when the next one stays.
- P19: `mantle.record.RecordLinkScreen` has no screen of HOME. Until it has, whoever has only HOME is told of a change made on a HOME screen, and of none made by a phone; and
  of the items of a household's project a history or a refusal names none to them. A refusal says the id of a task before its name, which a home does not use. The form of a task offers Private or Household (`ownerPartyId`), and `householdPartyId` of
  `get#TaskAccess` says which it is. `search#Assignees` offers accounts only. Done.
- P19: a copy in Commons (`WorkItemCopy.js`) is private to who makes it, unless it stays under a parent of the household's. Done.
- Chores and School (their own plans): `undo#TaskStatus` refuses the purposes `WepChore` and `WepLearning` (`OWN_SERVICE` of `WorkUndo.js`), which no data has yet (by a registered group since P17). The app that
  brings one checks that its item is refused there.
- Projects (its own plan): the items of a household's project go by the rules of projects, and nothing checks there that who is put on one is of the household.

### P17

| # | Finding | Now |
| --- | --- | --- |
| F151 | Whoever was invited to an event of a household's calendar had it on a business's Today and in its badge, as most events name no organization | The calendar decides, in both |
| F152 | An event that recurs was on Today for its first occurrence alone | A home's are expanded. A business's are as before |
| F153 | `undo#TaskStatus` named the purposes of apps that are not there | The registered group |
| F154 | No mail digest reads Today: the digest of notices goes by their topics | Nothing to leave out there |

Found by the review of P17, and fixed:

| # | Finding | Now |
| --- | --- | --- |
| F155 | A private task made with a title and a date alone, as the add box makes it, was on nobody's Today, for it names only its owner | On its owner's in HOME and in the badge there |
| F156 | Of two occurrences of one event that a source gave the second was dropped | Both are there |
| F157 | The service's text said that the shell data has the app of a source (`appKey`). It has it on the app | The text says that the caller adds it |
| F158 | A home's item had the kind and the id of a business's record that the person's own task is linked to | No record there |
| F159 | Nothing failed when confidential work, a business's event, one that an app keeps, a snooze or a task that waits for another was let through | Checks in `HouseholdToday.spec.js`, each seen to fail with its rule taken out |
| F160 | The design's row HC-TODAY had parameters that were not built | It says what was built |

`HouseholdToday.spec.js` of mr-mantle takes 4 s, within its budget. Its checks were seen to fail with the calendar's rule, the group of purposes, the follower's rule, the rule of open work and Busy
each taken out. For a household of ten with a year of tasks (3,650), 40 recurring events and 400 others, on the measuring machine: the list takes 90 to 100 ms with 105 statements, and the badge 35 ms with
49, against 10 ms with 24 for the business's list of the same person, which had nothing on it. No find is of one item: 24 of the 105 are the permissions that the filter of requests asks one by one in any
household's request (`RequestScope.js`). Most of the badge's time is the read of the calendar.
The review added a find of the person's own tasks, two more when some have nobody on them, and for each record that an item is linked to one check of whether they see it. The times were
not measured again.

Open after P17:

- P18: the page, and `act#TodayItem` with Undo. `done` and `start` are `mantle.work.TaskServices.set#TaskStatus` to `WeComplete` and `WeInProgress`, `take` is
  `mantle.work.WorkEffortServices.add#WorkEffortParty` of oneself as `Assignee`, called in the person's own name under HOME's screen.
- P18: `get#TodayView` adds to each source of the shell data `appKey`, the name of the app whose root declares it. Without it no source is known as the owner of what it names, and its items
  have no `appKey` for `act#TodayItem` to find the service by.
- P18: `snooze#UserTodayItem` writes on the person's row of the work, so it refuses an item that has none: their own task with nobody on it, and an event of the household's calendar.
- P18: a change of the badge reaches only the parties on the work (`ShellCounts.eecas.xml`), not the owner of a private task with nobody on it, and `publish#ShellCounts` counts with no
  household entered. HOME's badge is counted in the household as the page asks for it; a push of it needs that too.
- P18: the days are of the person's time zone. Who has set none gets the server's, not the household's.
- Not of a phase: in BOSS the badge, which counts with authorization off, counts the task of a confidential issue for who is on it and may not see it, and the page does not list it. New
  rows of that kind are refused (`check#TaskParty`). It was so before P17.
- P20: Commons' home page in BOSS ("events of the next 7 days") and the meetings on Comms' read the calendar themselves and still have a household's event for who is on it. Done (`WorkScope.js` `eventsHere`).
- Chores and School ([their](impl-home-auto.md) [plans](impl-school.md)): each adds its purpose to `EngTaskOwnService` with its source. Neither refuses the generic completion of an item but where somebody has to look at it first: the chore's next one, and the learning item, follow the task's status.
- Projects (its own plan): the items for anyone of a household's project come from its source.

### P18

| # | Finding | Now |
| --- | --- | --- |
| F161 | The count of a badge is asked under no app, so the filters of the page's app did not hold and its calendar was refused | The day is counted under Today's root, as its page is |
| F162 | A push of the counts to who is in several households had the number of the wrong one | No number, and the page asks |
| F163 | A private task that nobody is on reached no badge as it was made, done or put off | Its owner's |
| F164 | Nothing could be put off that a person has no row on | `WorkEffortSnooze` |
| F165 | A phone number that lost its country code in the form kept the old one | The old number ends and the new one is its own |
| F166 | After leaving the only household a person came to the App List | To Today, which opens with none |
| F167 | In the terminal's program mode (`moqui tui --agent`) `do <label>` in a menu of actions did the entry the menu stood on, not the one named | Open, of the framework |
| F168 | The page and the panel of notices say that a sign-in code was made, but not by whom; the notice has it, and so has its mail | Open, below |
| F172 | The photos of the business were shown to the clients of its projects, whom Commons is denied | Their own alone |
| F173 | Who was in no household any more was taken for one of the business, and staff was shown their photo | Any place in a household, past ones too, keeps it from who works here |
| F174 | Today did not say which household it is of, no button changed the choice for good, and the Join page opened the household chosen before | Its name beside the date, Your households in the account menu, and the household just joined |
| F175 | A calendar of one's own that is published by a link, and a folder of one's own that is shared, said "only you see it" | "others see it too" |
| F176 | With no household chosen every action of the tray and the terminal was refused | Done, as one's own |
| F177 | "You are working on ..." was said of somebody else's task | "Working on it: ..." |
| F178 | A phone number as phones fill it in (`+` and digits alone), and one with a group of one digit, was refused | The country codes of E.164 are known, and other marks are taken out |
| F179 | What a person put off while it was anybody's stayed hidden once it was given to them, and what one only follows was not hidden by Not today | By the part a person has, else by `WorkEffortSnooze` |
| F180 | A count that failed made every page ask again at each push, in BOSS too | Only the counts named in `byPage` are asked for |
| F181 | An Undo pressed while another item was on its way was lost | It waits for it |
| F182 | For a person of both suites a title on Today opened Commons of the business | HOME's own page, or plain text |
| F183 | The terminal's header told a child how many are overdue | No number of it for a child |
| F184 | HOME's Preferences named the Account for the time zone, and §1.5 of the design had the shell's parts on other roots | About you; the design has what is built. `g t` is Today, so `g h` is free for Chat |

`HomeToday.spec.js` takes 5.1 s and the client's `TodayPage` 1.5 s, of which its review's checks are 0.7 s and 0.5 s; the budgets went up by that. The checks of the page were seen to fail with the focus and
the child's color taken out, and those of the review with their rules taken out. Looked at in a running server as Bob, Carol, Sam, a guest and a person in no household, at 390 px and wide, and in the terminal as Carol alone; after
the review again as Bob, Carol and Sam, with the way between BOSS and HOME by the app menu, and in the terminal as Bob and Sam. `ChildAccountWalk` reads the notice on Today's page.

Open after P18:

- P19: Today's tasks, notes and the task of a notice open once their pages are there; until then a title is plain text. The kinds Note and Task link nothing. Done.
- P20: the same for events, contacts and files; a contact for the whole household in quick create. Done.
- P21, P22: mail, messages and calls in the `shell-suite`, and their topics in the settings; the shell asks for the active calls of everybody, also of who has no app with calls, and is refused each time.
- Search in HOME: its route names no page, so it is no link until there is one.
- Not of a phase: who made a sign-in code is shown beside the notice in both suites (F168), which matters to a child without an email address.
- An app that adds a today-source gives `act#TodayItem` beside it, and says a refusal in words for a home.

### P19

| # | Finding | Now |
| --- | --- | --- |
| F195 | Five of Mantle's views of parties, the one of an employee's ways to be reached and the one of a person's tasks lacked the fields that the row filter of relationships reads | Aliases, and a check in `OrganizationRules.spec.js` |
| F196 | `WorkEffortSnooze` (P18) had no reason beside the rules of organizations, so that check failed | It has one |
| F197 | The service of a contact's access refused a household's own record, which its settings are on | It is known as the household, by `HOUSEHOLD_SETTINGS_MANAGE` |
| F198 | The comments beside a task showed its id and a filter for time, and its page was titled Work item | Left out, and Task |
| F199 | A guest who opened the household's pages by address was offered to create a space | It says whose the pages are |
| F200 | A member's page of contacts had their membership of the household as a relationship | What people are to each other alone |

A fresh review found these, all fixed:

| # | Finding | Now |
| --- | --- | --- |
| F204 | A contact's page had what BOSS keeps with a party: notes, messages, history and files, which for a person of the household may be from where they work | Of one's own contacts and the household's alone (`HouseholdContacts.js` `keepsRecords`), asked by `get#RecordLinkInfo` (`withRecords`), the timeline, notes, files and exports; a person's page has no Notes, Activity or Files |
| F205 | Mail is filed on every party that has its addresses, so a shared contact's page is where the mail of several people meets | In a household's request each has the messages they take part in, of whatever type (`MessageAccess.js` `homeCondition`) |
| F206 | The calendar of a contact shows an event that the reader may not open as Busy | In a household's request it is left out, in `get#FullCalendarData` |
| F207 | A merge moves notes and messages with the contact | One's own is not merged into a shared one, and Compare says to share a copy; a second share leads to the first |
| F208 | A shared contact taken out of the household's book was in no list, nor was the company of one | It stays in the book until it is deleted, and the lists read what the household owns |
| F209 | An import into the household's contacts matched the person's own | It matches the contacts of the kind it makes; somebody of the household is never updated by one |
| F210 | A business's request found the label of a household's contact | `limitRelationship` leaves out those that lead to or from one, but one's own |
| F211 | Some refusals of contacts, and of the panels of a record, named ids; the plan of an import said "directory contacts" | A home's words |

`HomeCommons.spec.js` takes 7.4 s, by which HOME's server budget went up (1.0 s of it since the review). Its checks of pages and contacts were seen to fail with the rules of `HouseholdPages.js` and `HouseholdContacts.js` taken out. Looked at in a
running server as Bob, Carol, Sam and a guest, at 390 px and wide, and in the terminal as Bob, Sam and the guest. `HomeMounts` and `HomeLinks` have the new links and hidden parts; `HomeToday` needed no change.

Open after P19:

- P21: `get#RecordInfo` answers a person of the household for their name alone (`nameOnly`); who files a mail on them from HOME is refused.
- P20, done: the calendar and files of Commons, their settings, and with them the links of an event and a file; Calendar takes the place of Tasks as the page that Commons opens on. The tabs Calendar and Files of a contact
  show the household's and link nothing until then.
- P22: the editor of whiteboards (`pageBoards` in `MountPolicy.js`), the pages of a room, a note sent in chat, and `HomeOnlyWalk`, which can now go through Tasks, Notes and Contacts. `ChildAccountWalk` gets the child's note with
  the room.
- Slice 8: a contact's addresses on HOME's maps. Slice 9: the Vault, and its tab under Contacts, which is hidden until then.
- Search in HOME, and the palette's sources, find no page or contact of the household yet.
- More spaces for pages under More options, as the design has them, are in no phase.
- Projects (its own plan): the services that read projects past the row filters for an administrator with no organization chosen, before a household's projects are stored.

### P20

| # | Finding | Now |
| --- | --- | --- |
| F215 | The search of people for sharing and mentions listed every account of the server on HOME's pages | The people of the household in use and its guests; nobody to a guest (`ChatterServices.search#Users`) |
| F216 | The group of a household was a choice in BOSS's pickers of user groups (sharing a file, a calendar, a contact book, a report of Insights or of Marble), without its name | Offered in that household alone, by the household's name. The framework's own pickers: F227 |
| F217 | The drive of a household, its calendar and its book could be shared with anybody by who manages them | With the household's people alone |
| F218 | Commons' home page of BOSS and the meetings on Comms' had a household's events for who is on them | Left out by the rule of Today |
| F219 | The list of drives kept an empty column Storage when the column was hidden: a list made on the server knows the header's `hide` not | The list of drives is made by the page |
| F220 | On a phone the choice for each item on the Leave page was behind "+1" | Under the item's name |
| F221 | What a person shared with the whole household was listed as shared with them | Left out of what others shared |

A fresh review found these, all fixed (F215 to F222 were given twice: below, under T3, they are others):

| # | Finding | Now |
| --- | --- | --- |
| F223 | A shared drive of one's own was gone from HOME, for its owner too, once somebody on it left the household or the owner did, and who left was on it still | It stays for its owner, unless somebody on it is from the owner's work or from another household of theirs. What was shared with who leaves by name ends with their place |
| F224 | A file attached to a household's task, event or contact had no picture and no preview, as those are read from the drive of the records | Read by the record, without versions |
| F225 | Who may edit a folder that somebody shared could not delete in it, and Shares had the id of a drive for its name | Who has something of a drive knows whose it is |
| F226 | The link of a file out of somebody's own drive did not open for who had last chosen another household than the one they share | It opens in the first household of theirs where they see it |
| F227 | The dialogs of the framework that share a dashboard, a playlist, an alert or a sheet, those that send one, and Accounting's list for an administrator of every organization offered a household's group | Left out, and refused as one is saved (`ReportHousehold.secas.xml`, `HouseholdShares.js`) |
| F228 | An import and Duplicate put an event in a calendar of work from HOME, and the copy of an event of the household's was on who copied it | In one's own calendar or the household's, and on nobody more |
| F229 | The refusals of a household's drive told who has no part in it that it is a household's | The answer for a drive that is not there |

`HomeCalendarFiles.spec.js` takes 3.5 s, by which HOME's server budget went up. Its checks of drives, shares and events were seen to fail with the rules of `FileHousehold.secas.xml` and `eventsHere` taken out. Looked at in a running
server as Bob, Carol, Sam and a guest, at 390 px and wide, with a picture, an upload and a download in each of two tabs of two households, and in the terminal as Carol, Sam and the guest.

Open after P20:

- P21: the people of `search#Users` are the household's; whom a person may write to or call from HOME comes with the chat targets.
- P23: Home Lab takes over the page of addresses (`HOME_SYNC` in `HomeSetupData04Routes.xml`), and says who on a phone sees what of work and of home: an app password opens both.
- Slice 8 (Maps): the household's group is there by the words of every household's group, "People of a household". The share of a location says which household, and as of when (design §12.6).
- `HK-CALENDAR`, with the first app that has a layer: birthdays and other layers of HOME's calendar.
- Not of a phase: the index of a copied file is made as who made it. After they left, the first try is refused and logged, and a later run makes it.

### P21 to P27

Built on December 28 and 29, 2026, in packages by five workers at once, in four batches. Each batch had a fresh reviewer, and its fixes were reviewed with the next.

Decided:

- **Links to Comms.** An app root that mounts the Comms screens says `comms="true"` on `shell-providers`. A link is of the first such root that its reader may open: of the page's suite, of none, of another. For somebody else the suite of the room
  counts, which `comms@room-suite-service` answers. A private room all of whose members are of one household opens in HOME's Comms, but where all of them also work for one business (P21).
- **A guarded account's policy** has what its keepers allow beyond the start, and `disabled` allows nothing. Turned off, the captions and agents of running calls stop at once. A guarded account and who shares no chat room with it do not find, write to or
  call each other, on another XMPP server either, unless a provider names them as somebody who may be reached (P21).
- **The switches** are of the household that keeps the child's sign-in. With no such household any organizer of the child's may turn one off, and nobody on. Turning on asks for a recent sign-in. The child is told of each change. A child's link policy
  counts in every household (P21).
- **Another site** is asked about in a dialog with its whole address, and a child's page stays. Where other sites are off, the address is shown as text. It is for the links on the pages here, and does not control the browser (P21).
- **Whom one reaches** (`chat-target`, `call-target`) is declared on Today, which everybody of HOME has. A public room and a room of a business's record make no acquaintance. A contact with an account is found by an adult, a child never through a
  contact. An adult with `AgentUse` finds the agents they may use; HOME gives that to nobody (P22).
- There are no public rooms at home, and no shared mailbox of a business. `mantle@household-staff-groups` names the groups of the staff: `ADMIN` in Mantle, `ADMIN,BOSS_USERS` in HOME (P22).
- **Home Lab** opens for `HOME_LAB_OPERATORS` from outside every household too; `ADMIN` alone does not open it. The state of a service is one of four with a time, and no reason, host or count but for who looks after the server. SFTP is left out (P23).
- **A guest** is invited to what is the inviter's or theirs to manage, by the rule of the service that has it, and is given it as that person when they accept. Members too may invite a guest to the household's events and tasks. With the place ends what its
  people gave: rooms, events, tasks, files, calendars, contact books, live locations. What somebody who never was of the household is on stays. A last day is optional (P24).
- **Shared outside** is one list with whose each thing is, and a second one of the guests. What is shared at work is left out. A link into a call is ended by its maker alone (P24).
- **Maps** has HOME's profile over the server's basemap, and passes a point, never the record. `MAPS_OUTSIDE_SEARCH` is granted to `ADMIN` and `BOSS_USERS`, so nobody of a household asks a service outside for an address unless the operator grants it (P25).
- **Search** finds people and contacts, tasks, events, pages and notes in a home's words. A person of the household is found by name alone (P26).
- **The Vault** is `HOUSEHOLD_VAULT_USE`: an organizer and a member have it, a child when an organizer turns it on, a guest never. An organizer gives what their own starting bundle lists, also what they do not hold at the moment (P26).
- **Call history** is the person's own, work calls included, as a call belongs to no household (P27).
- **Storage** counts what is the person's own. No other person's use or folder name is on it (P27).

What was wrong before this and was found on the way, all fixed:

| # | Finding | Now |
| --- | --- | --- |
| F230 | With HOME beside BOSS every link of Comms went to BOSS's: who has HOME alone was told of a mention, a call or a voicemail by a link they may not open | Each gets their own (P21) |
| F231 | Assist's document tools knew two Comms apps by name and refused who has only HOME's | Any registered one counts |
| F232 | A password for SFTP was made for who asked, where Sync does not offer one; and on a phone Sync hid the addresses | Refused; the addresses are there, in BOSS too |
| F233 | A saved map view that somebody shares went to everybody with Maps, a household's to businesses too; the groups for sharing a location had the groups that open an app | To who lives with them or works where they do; those groups are not offered or taken |
| F234 | At work Search and the palette found the events, pages and files of a household for who is in both | Left out |
| F235 | Commons Search had no next page where the total counts the page alone | It has one, in BOSS too |
| F236 | The vault's session in the browser kept the first app's address | It asks again for another app |
| F237 | In a household's request the search for sharing and mentions asked BOSS's provider, which refuses the household's people to who is in both | They are found first |
| F238 | Calls, transcripts and the mail account wizard named an organization or a business to a family | Neutral words |
| F239 | A list of whiteboards changed lately took one's last changes and then dropped what did not fit, so work elsewhere emptied it | The spaces are chosen first (`check#BoardSpace`) |
| F240 | The terminal's Boards named BasicComms in every app and listed nothing | The app's own address, and its boards |
| F241 | With `webapp@leave-notice` on, a link to this server counted as another site where its address has a port | Compared as written |
| F242 | A line added on Today was a private task that nobody was on, so a phone's task list did not have it | It has its person |
| F243 | Who is on a household's task was told as a child finished it, by the feed of all changes | Told to who follows it alone |
| F244 | A child of two households was not found by name in the one that does not own their party; a done task of who left said "Someone" | Found in both; the name stays for members and children |
| F245 | An event that somebody marked "Everyone on this server" at work, on a calendar of their own, was on every household's calendar, a child's too | At home only what nobody owns, as holidays are |
| F246 | At work the searches of people listed who is only in somebody's household | Left out (`PartyReach.js` `reached`); a customer or a colleague who has a household is found as before |
| F247 | A task of no organization that a colleague gave was on HOME's Today | Only the person's own, the household's people's, or nobody's |
| F248 | A Commons page that was left asked BOSS for its data | It keeps its path until it is gone |
| F249 | A notice of a mention named a task by its id | By its name |
| F250 | Who is not in a room got a failed request for its live location | The answer that it is not there |

The reviewers' findings on the work itself (one must in the first batch, two in the second, three in HOME's Comms, one in the switches, none in the third) are fixed, each with a check but where a check would be only of words.

Open after P27:

- In the framework: the rules after a write run before the entity cache is cleared, so one that reads its own entity by the cache sees the old row. No rule that decides access does. A terminal's wizard goes on to the step that was next before the
  answer. A search for files finds nothing inside a folder that is only shared with one. The short text actions of the Assist drawer choose a model by its tier, though Assist is bound to a local one. The words that tell a child that no agent
  answers them name a permission.
- Lists: Commons' Tasks still shows a task of no organization that a colleague gave (Today does not). A line planned without a due day is on HOME's Today and not on BOSS's. Who is in two households has two calendars and two rooms named Household.
- Links: a link to a room names no household for who is in two where its people share more than one. A work message opened from HOME's notices opens in HOME's Comms (kept).
- Shared outside does not list live locations shared by name with somebody outside, nor the outside members of a shared drive of one's own. A private room of people of two households is on neither household's page. The form for links is hidden with no
  household in use.
- Calls: a rule made at work with a shared schedule cannot be edited at home. A mail rule with an app's action, made at work, runs on for who is here only at home.
- Speed: the boards changed lately take about 265 ms with 200 rooms and 200 changed pages, and a meeting's list of rooms about 225 ms. `ChatAttachment` has no index on who uploaded.
- A new, empty whiteboard saves a version with nothing drawn, in BOSS too. A guest's last day is told in the reader's time zone where the household has none. Who is invited to a household's event also gets "Event Updated".
- The words of `Settings/PhoneDevices` about registering are in English only.
- For their apps: chores and school items in `TodayOneItemWalk`, a project in `GuestReunionWalk`, the libraries of Media in Storage.

### P28

| Found | Done |
| --- | --- |
| Words reached a child by the notice of a file that did not open, and by the title of an event | Whatever carries somebody's words or a name they chose is not told where the two are apart; who shares is not told either |
| One group room together, or a private room of the two alone, opened everything again | A room counts for itself alone; one whose only people are two who are apart rests, whatever its type |
| A child who is a guest here and has no home here had no rule | They are apart from whoever is not trusted, as nobody's trust covers them |
| A live location was ended by the services and not as it is read | Asked at each read and push |
| An invitation gave more than the child chose | The chosen permission is kept exactly |
| A search spec failed by people whom another spec had left | A spec's names are its own; the specs that leave records clean them up |

A call that is going on as a trust ends is not cut off.

### T1: what comes after the client telemetry

Not a phase of this plan: the follow-ups of the merged client telemetry that the owner decided on December 28, 2026. They are in mr-moqui
([Client events](../../../../../docs/tools/Monitoring.md#client-events)): the setting is the framework's page `webroot/screen/webroot/apps/ReportsOfUse.xml`, in the account menu of everyone who is
measured, and BOSS's `Commons/Settings/Preferences.xml`, which HOME mounts, includes its form. Its words are in mr-l10n.

Decided: the account of a child is measured as anyone's and has the same setting. A person's own `off` ends browser tracing for them too and deletes what was sent: the
server deletes by the user, in whatever browser it was, and each browser and phone asks for its token's records as well. A level that an administrator lowers deletes nothing. The client datasets
and `cases` leave out groups of fewer than 5 people, by a keyed digest of the person in `cases`. A key that is built into an app can be marked for client events only.

| # | Finding | Now |
| --- | --- | --- |
| F169 | A form of a screen posts past `moqui.request`, so the page does not apply a preference that its own save set (`X-Moqui-Preferences`), as the shell's comment says it does | The page learns it from the answer to its next batch (`WebrootRum.js`). The form itself (`submitGo` of `WebrootVue.qvt.js`) is as before |
| F170 | A record of an Android app names no user, so the deletion by the user misses it | The app keeps a token for each account and asks by it when it next comes to the front |
| F171 | The hourly totals of client events are summed up to days, which stay 730 days and not 90 | The documentation says so |
| F185 | The clients of a project, who may not open Commons, and users of MARBLE alone were measured and had no page with the setting | A page of the framework's for every user, opened by the account menu while the server offers a choice |
| F186 | With browser tracing on, the choice of crashes said that it was all, and no choice named the script errors or the recorded visits | The setting says what tracing sends beside each choice but nothing, and the recordings where they are on |
| F187 | A server that traces browsers with the client level off, which is the default, offered nobody a choice | It offers the tracing or nothing. The setting is hidden only where the server collects neither |
| F188 | Counting people left the crash panel of the Client experience dashboard empty for good: the Android shell's records name nobody | The panel is gone, and the documentation points to Monitor › Errors and the regressions. The dataset stays for an app that sends its users |
| F189 | A phone's deletion request counted as taken when the server had failed to delete, and nothing else can delete its records | The server refuses the request (`failed`), so the app asks again |
| F190 | On PostgreSQL a person's deletion ran in the service's transaction, so one failure took back all of it | Each batch has a transaction of its own |
| F191 | The server's client events of a person's work went to an outside collector too, where `off` deletes nothing | They stay in the server's own search |
| F192 | On OpenSearch the records of the last second were not found by the deletion | The index is refreshed first |
| F193 | The regression search left out with the level off, and the rule that only the person sets the level, had no check | `monitor_client_regressions.rs` and `monitor_rum.rs` have one each |
| F194 | The Android app had not compiled since December 25: `ScreenShare.kt` read a number from an intent that may be none | It compiles, and the tests of the telemetry's rules pass in Gradle |

For the owner: whether crashes of the Android app are to be shown in groups after all, with the phone's deletion token counted as the person (`minGroupField`), as the regressions
count it. The decision that a record with no user is nobody's leaves them out.

Open: the Android app on a phone (`plans/Testing-Needed.md` of mr-moqui). `submitGo` applying the header of the answer, by who next works in the shell.

### T2: call#Model on ec.llm, and the vault's streams

Not a phase of this plan: two follow-ups of the merged pull request 327 that the owner decided on December 28, 2026, both in mr-moqui
([From a service's script](../../../../../docs/ai/Gateway.md#from-a-services-script), [Chunked streaming cipher](../../../../../docs/security/Vaults.md#chunked-streaming-cipher)).

Decided:

- `call#Model` keeps its aliases, codes, schema and the answer of an idempotency key, and `ec.llm` makes the call for the current user. `ec.llm.complete`, `stream` and `estimate` take an `alias` of the gateway's
  for it, whether the gateway is on or not. `apiKey`, `gatewayBaseUrl`, `temperature` (the model's own setting) and the conf's `client-url` are gone.
- `check#ModelReadiness` answers for the aliases it is asked for alone, and sends nothing. A quota that is used up is `MODEL_UNAVAILABLE`, whose text says so.
- A stream of the vault has an id, and the session holds it from its start to its end; no call seals with a header or a chunk's number. Any call that fails ends its stream. A session holds 16, and one more
  takes the place of the one not used for the longest, so a page that left files half way is not kept from others.
- Bytes of a range are read with nothing held (`stream_decrypt_range`), as only reading in order tells whether a file is whole.

| # | Finding | Now |
| --- | --- | --- |
| F195 | `ec.llm` takes a message of the role `system` for one of the user | The service gives those to the model as its instructions, and refuses a tool's message or a picture |
| F196 | `ec.llm` checks no bounds of a schema (`minimum`, `maxLength`, `maxItems`), which the gateway's service did | The service checks them on the answer |
| F197 | The app's bridge may answer calls that a page makes at once in any order, which would mix up a file | The client makes the calls of one stream one after the other (`MoquiVaultStream`) |
| F198 | The test of the crypto inventory failed: the client telemetry's digest of a person and its token on Android were not listed | They are |

After the review:

| # | Finding | Now |
| --- | --- | --- |
| F201 | An alias of a model reasons at `ec.llm`'s default level, `low`, where the gateway sends none, and a caller could not choose | `call#Model` takes `reasoning`. The default stays that of `ec.llm`, and the documentation says it |
| F202 | The documentation sent a model's temperature to its `api-config` | It is the model's own setting. An Anthropic endpoint and most models of the built-in engine take the `api-config` |
| F203 | A conversation of the model's turns alone was sent, though the refusal's text asks for one of the user | It is refused (`MODEL_INVALID_REQUEST`) |

Nothing uses the streams yet. They were tried on the page of a running server. Not tried in the desktop and mobile apps, whose vault runs the same module natively.

### T3: a page's sign-in in the apps, and the issue reporter's key

Not a phase of this plan: the other two follow-ups of the merged pull request 327 that the owner decided on December 28, 2026, both in mr-moqui
([A page that asks for a sign-in](../../../../../docs/ui/Mobile-Client.md#a-page-that-asks-for-a-sign-in), [The reporter's key](../../../../../android-libs/README.md#the-reporters-key)).

Decided:

- The host has the command (`client_require_sign_in`, moqui-client-tauri's `sign_in_ask.rs`), for the phone and the desktop, and keeps the ask and the way back itself. The page gives a path of its own
  server and one of three reasons, and hears `signin`, `waiting` or `later`. The sign-in names the server from the account's own record.
- One sign-in shows at a time, and none for 30 seconds after an account's last one ended. On the desktop it shows only for the window in front, and not during a call.
- A sign-in as the same account, while its key was still good, leaves the pages' browser storage, so a text not sent yet stays.
- That sign-in replaces the key: the server ends the old one, and with it what was made for it. So a live location stops, and the contacts sync and a mesh radio's command key are turned on again by the
  person. The new key was not made a renewal of the old one, which keeps those: a renewal is no sign-in, and the server's sign-in does not know the device's old key.
- A link, a call or a notification for the signed-in account goes before a sign-in that a page asked for.
- moqui-report has no key of its own. Without one it sends nothing, and says so in the log for the developer and in one line for the person. The upgrade note names both.

| # | Finding | Now |
| --- | --- | --- |
| F212 | The bridge kept the page's ask in the browser storage of the page's origin, which the shell, another origin, never reads; and it would have shown the sign-in again after signing in | The host keeps it, and it ends with the sign-in, Cancel or another account |
| F213 | With telemetry on, the Android shell never watched for an app that does not respond: the library starts that watch on the main thread alone, and only logged that it had not | The SDK is started on the main thread; in the emulator the library logs no failure any more |
| F214 | `android-libs/run-tests.sh` took json-smart for the JSON library when both were there | It looks for `json-<version>.jar` |

After the review:

| # | Finding | Now |
| --- | --- | --- |
| F215 | A sign-in while the account's key was good left the old key alive on the server, also after a later sign-out. And a key added to the list of keys to revoke, while others of it were being revoked, was dropped from it | The old key waits to be revoked at the next pass; the list is changed in one step |
| F216 | Cancel left a single sign-on waiting in the browser, which then signed in after all | It is given up with the sign-in |
| F217 | A call or a notification that came while an asked sign-in was still loading was not shown | Keeping its link ends the ask, a page's ask shows nothing while one waits, and the shell keeps a poke that comes before anything shows |
| F218 | On the desktop, once a web tab had been open, the shell's own ask was always answered `later`; its sockets' frames, the news of the outbox and the clearing of its cache did not reach it either | They look for the page's webview or window, which web tabs do not change |
| F219 | No test held that only the current account's page may ask | One does |
| F220 | Telemetry turned off was shut down off the main thread, so its observer stayed | It is shut down on the main thread, the exporters' connections off it |
| F221 | `IssueReport.configure` with a route and an action alone took away the key and the directory action of the manifest | It keeps what it is not given |
| F222 | The tables of the clients' attack surface and the desktop's page did not name the new command, and lacked older ones; Testing-Needed asked again for checks that had run | They are in step with the capabilities, and the row has what is left |

The Android app was built whole and walked in the emulator. What needs a real phone, and the desktop app itself, is in mr-moqui's `plans/Testing-Needed.md`.
Nothing in the web client calls `requireSignIn` yet: a page that wants it calls it.

## 6. Later

- A world of HOME's own, apart from the village, with children in it (the owner's decision, December 28, 2026, in mr-three's
  [plan](../../mr-three/plan/impl-rooms-people-venues.md#decisions)); nothing of it is planned. The engine, the places and the voices are there to use and leave who comes in to its
  `socket-room` service. That service is asked with no page and no household: it takes the household from the place's name and asks `Households.js` `membershipOf` and what those who look after a child allow; each
  household has places of its own; and it says who is a guest. Names there come from `same-organization`, which counts employers and
  no household, so the people of a household would have usernames only. A membership that ended holds until the service is asked again, 35 seconds at most, where a block or a call holds at once.

- HP-GUEST's part for a project (`mayPutOn`, a project's files by path) comes with the Projects app, which is the first to use it; guests are otherwise P24. The layers
  `homePlaces`, `homeBelongings` and `homePhotos` come with Home & Auto and Media. "Open in Maps" passes the point and
  not the record, since Browse is outside every HOME root.
- HC-ASSIST, the exports and closing a household are not begun. HC-OFFLINE waits for `HK-APPOFFLINE` ([its plan](impl-app-offline.md)): without a connection the apps open only the framework's own bundled screens, so an answer kept for Today
  would have no page to show it. Slice 10: Child Assist (HC-ASSIST).
- MediaStorage with Media. The exports of design §15 and closing a household: a phase of their own after stage 6, before
  real use. `HK-CALENDAR` with the first app that has a layer.

## 7. Verification

`./moq test <component> --nobuild --spec <Name>` and `./moq one-build cargo test -p <crate> <filter>`. The scenarios are
the design's [§16.3](design-core-apps.md#163-named-scenarios); `TodayOneItemWalk` starts with tasks, and chores and school
items join with their apps.

The full run of December 29, 2026 was on mr-moqui `6e68eca6fc`, mr-boss `9b8c4da0`, mr-home `252bae1`, mr-l10n `7d63ce5`, mr-mantle `ad7363bb8`, mr-marble `65104cec`, mr-pass `67304f4` and mr-three `da95e6c`, and covers every commit since the one of
December 27. What it found in tests is fixed and rechecked alone; no fault of an app was among it.

| Set | Time | Result |
| --- | --- | --- |
| `./moq test-framework` | 14 m 6 s | 32 Rust tests, a spec of the example, which 12 browser specs waited for, and a check of the demo failed |
| `./moq test-apps` | 11 m 5 s | 6 of 7,833 features failed |
| `cargo lint`, `cargo lint-min` | 57 s, 21 s | passed |
| `./moq test-clients` | 8 m 51 s | passed |

Three were not settled. mr-boss's `Resources` missed a person's day of leave: it passes alone, with every component's data, and after each quarter of the specs that ran before it, so the cause is not known. The tests of the SSH prompt and of Assist's files
(`moqui-host`) fail for reasons outside this work, and their fixes were under way elsewhere. The run had 12 workers, so the times of the specs are longer than alone: several components were over their budgets, HOME's by more than half. The user
decided not to measure them again; `test/budget` is as it was.

The walks in `test/acceptance/` passed, each run alone as it was written. The pages were looked at in a running server as Bob (1280 px), Carol, Sam and a guest (390 px), ten of them in Spanish and Chinese. Not looked at: the terminal with
all of it together, a real phone or the desktop app, real calls, mail and push.
