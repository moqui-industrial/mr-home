# App offline — an app's screens in the desktop and phone apps without a network

December 31, 2026 — planned, and corrected after its review. No phase is built yet.

Somebody opens the shopping list in a basement store, and there is no signal. Today the desktop and phone apps open only chat, mail and a few
more of the framework's own screens then. This plan is for the screens of any app: an answer kept with its time, and a way to open
the screen. It belongs to no app and names none in the framework.

What waits to be sent is not here: [the operations of `HK-APPOFFLINE`](impl-kitchen.md#hk-appoffline-operations) are built with Kitchen (its
KP10), with what a page reads back after a restart and the list of what was refused. This is the rest of that need ([Kitchen's
needs](design-kitchen.md#13-framework-and-data-needs)). It is built after Kitchen and Money, or when the user asks for it sooner; it needs KP10
and one screen that uses it.

**Inputs:** [Kitchen's implementation](impl-kitchen.md) · [Desktop-Client](../../../../../docs/ui/Desktop-Client.md) ·
[Mobile-Client](../../../../../docs/ui/Mobile-Client.md) · [Qvt-Client](../../../../../docs/ui/Qvt-Client.md) ·
[Build-Test](../../../../../docs/Build-Test.md)

Paths: `CLIENT` is `crates/moqui-client/src` of mr-moqui, `TAURI` `crates/moqui-client-tauri/src`, `CORE` `crates/moqui-core/src`; `MH` is this
repository.

Sections: [1 rules](#1-ground-rules) · [2 phases](#2-phases) · [3 order](#3-order) · [4 decisions](#4-decisions) ·
[5 findings](#5-findings) · [6 later](#6-later) · [7 verification](#7-verification)

## 1. Ground rules

Those of [Kitchen](impl-kitchen.md#1-ground-rules): three agents at most with the reviewer, a fresh reviewer for each batch, one build at a time,
focused tests, one full run in OP5, nothing pushed. Besides:

- The framework names no app. An app declares on its root screen, and the specs of the framework use a test component.
- Chat, mail and the offline maps work after each phase as before it. Their tests are run in each.
- A device has private things on it. OP2 and OP3 have a security review of their own, by somebody who wrote none of them.
- **Budget.** Rust tests that take little, 1 s of webroot's client specs, 1 s of mr-home's. A raise is asked for with the measured share.

## 2. Phases

| Phase | Scope | Status |
| --- | --- | --- |
| OP1 | Tried: the [two ways](#a-way-to-open-a-screen) to open an app's screen without a network, each for one screen of a test component, in the desktop app and on Android. A written answer with what each keeps, what it lets run and what it costs. It merges nothing and goes to the user | |
| OP2 | [Kept answers](#kept-answers): the declaration beside that of operations, in the screen's XSD and `/qapps/clientConfig`; `CLIENT/offline.rs` and the store, keyed by page parameters, with the menu data and `/shellData` of an app too; when they go. In mr-home the service that says which households a person may open, from `get#HouseholdContext` | |
| OP3 | The way that was chosen: a screen opened from the app's menu, from a link and after a restart, with "No network, as of 10:12"; what a screen of an app says that has none kept. A [weak signal](#a-weak-signal) | |
| OP4 | Kitchen's list on it: Shop with its kept list and the waiting changes drawn over it; a recipe that was opened in the last 30 days, in Cook. A spec shows that no food note is in the store. The part of K7 that KP10 leaves. Walk: the list opened in the Android app with no network, changed, closed, and sent when there is one | |
| OP5 | Wrap-up: the documents of both clients and `docs/security/` (what is kept on a device, by app), words in mr-l10n (Spanish, Chinese), release notes, `plans/Testing-Needed.md`, the full run with `./moq test-clients` | |

### A way to open a screen

- **The server's page, kept.** The page, its scripts and the compiled screen are kept as the server gave them, and opened where the server's pages
  open: an app window on the desktop, the one web view on Android. No code comes to the shell. The session token is taken out before a page is
  kept: the proxy signs in by a header and needs none (`CLIENT/proxy.rs`). To solve: `/qapps` is large.
  - It has the version it was kept at. What waits may be sent first, on Android with no page at all, so a declared transition takes the earlier
    form of an operation, or refuses it in words.
  - Once the server answers, the addresses of the page's scripts and the texts of its compiled screens are compared with those kept. If one
    differs, the page is replaced after the person's press, or when nothing is being typed.
- **A second list of bundled screens**, which an app's build takes from its components. It opens in the shell as chat does. To solve: these
  screens then run beside the shell's commands, and can be older or newer than the server.

The first is recommended.

### Kept answers

What OP2 builds:

- **Declared.** The root screen of an app names each answer to keep, its transition and for how many days, and a service that answers which values
  of its page parameters this person may open now. The framework knows no households: `/qapps/clientConfig` gives what that service says.
- **Kept** is only what a page got; nothing is read ahead. An answer is of one account, one path with its query, and one set of page parameters.
  All server pages in the apps have one origin, so pages, scripts and answers are found by account, never by address alone.
- The answer of a declared transition says the page parameters it was made for, in the header that menu data has (`tell` in
  `CORE/screen/root_parameters.rs`). If the request
  named a value and the answer has another, nothing is kept, and what was there goes. If it named none, as when the app is opened from the
  menu, the answer is kept for that request and for the values it says.
- Without a network it comes with the time it was kept, which the page shows. It is read only.
- **No food note is in one.** A note is about somebody's health, and one added since would be missing without a word. A kept recipe shows the fixed
  sentence of [Kitchen §3](design-kitchen.md#foodnotes) and "Food notes need a network". The device keeps an answer whole, so a recipe's page
  gets its food notes by a transition of their own (KP16, KP24 of Kitchen), which is not declared.

One rule says when all of it goes, for pages, compiled screens and answers alike:

- **At every sign-out**, also on a personal device, where chat and mail stay: a tablet in a kitchen is used by several. A key that was revoked or
  ended is one too: it is done in `signed_out_in` (`TAURI/commands.rs`). An answer still on its way is kept only if the account still has the key
  that asked.
- **When anything is gone:** the config no longer has a household or an app that it had. Then all kept answers of apps go, as one may hold several
  households (Today, a learner's week). They are only copies.
- One alone goes when its request is answered with a 4xx other than 401, 408, 425 and 429, and when the store is full, the least recently read
  first (`CLIENT/store/cap.rs`).
- After its days it is not read, and it is deleted at the next start. One dated in the future counts as past.

Without a network nobody can know of a change, so a list may be readable for the 30 days it was declared for.

### A weak signal

What OP3 builds. Few places have no signal at all. Today the store answers only after a request failed, which takes 10 seconds to connect and
up to 10 minutes for the whole:

- With no answer after 3 seconds the kept screen opens. After one failure the store answers at once, while the host goes on trying.
- "No network" stands only where that is so. Where the server refuses an old app or its key, the page says that.

## 3. Order

| Batch | Worker 1 | Worker 2 | State |
| --- | --- | --- | --- |
| A | OP1 | OP2 | the user's answer |
| B | OP3 | | |
| C | OP4 | | |
| D | OP5 | | with the full run |

OP1 is the trial. If neither way is good enough, OP2 stands without it: an open page that lost its network can still show what was kept.

**The builder stops and asks the user:**

- after OP1, always;
- before a script that a server sent runs in the shell's own origin, or `SHELL_CSP` (`CLIENT/assets.rs`) gets wider;
- if a kept page needs a session or a token that is kept with it;
- if an answer has to be sealed, which the store does not do today;
- if the store of an account that is there already would have to be emptied.

## 4. Decisions

This plan's, open to the user's change: this part stands apart from Kitchen; answers of an app go at every sign-out and when anything of the
person's households or apps is gone, while what waits to be sent stays on a personal device; no food note is kept.

The user's, December 31, 2026: a kept answer is readable for 30 days, and Today's for one. A device that stays without a network shows a list or a
recipe that long after its person left the household, or after the list changed. So the page says since when it is, and from the eighth day on
in its first line ("This is from December 3. It may have changed"); `docs/security/` names the time.

| Assumed | Needed by | With another answer |
| --- | --- | --- |
| The server's page is kept, rather than screens bundled | OP3 | The other way of OP1 |
| Plain SQLite under the device's own encryption is enough, as for mail | OP2 | Sealing with a key of the account's key store: a phase before OP2 |

## 5. Findings

From reading the code, December 31, 2026. Nothing was run.

| # | Expected | The code | Now |
| --- | --- | --- | --- |
| FO1 | Kept answers are sealed | An account's store is plain SQLite, protected by the device's own encryption (`docs/ui/Desktop-Client.md`) | Said so; a question only if OP1 needs it |
| FO2 | An answer is kept for a household | `CLIENT/offline.rs` finds one by path and query. The page parameters, where the household is, are in a header and not in the key. The shell's own answers are kept by path alone (`CLIENT/cache.rs`) | OP2 |
| FO3 | A sign-out removes what was kept | On a shared device. A personal one keeps everything until the account is removed | An app's answers go at each, OP2 |
| FO4 | A component's screens are bundled at build | The bundled ones are compiled into a file of mr-moqui that a test compares (`CORE/screen/tests/qvt.rs`), which would fail without the component | OP1 |
| FO5 | An app window opens a page without a network | It answers 502. On Android there is one web view, which shows the shell or a page of the server | OP1, OP3 |
| FO6 | The iPhone has it too | There is no iOS app, and the web app keeps no private page | [Later](#6-later) |
| FO7 | A refusal of the server ends a kept answer | "Not found" is answered 400 (`docs/logic/Services.md`). For somebody who left, HOME's root refuses no read, and the transition may answer 200 with no household (`MH/screen/Shared/HouseholdRoot.js`) | The answer says its page parameters; any 4xx but four |
| FO8 | `/qapps/clientConfig` names the households of an app | It is made outside every app's root, and the framework knows page parameters alone | A service of the app's root, OP2 |
| FO9 | The kept answer is there when the signal is weak | A request waits 10 seconds to connect and up to 10 minutes in all (`CLIENT/http.rs`, `CLIENT/proxy.rs`) | OP3 |

## 6. Later

Each app that uses this does so in its own plan, with a declaration on its root. What waits in Chores and Projects is declared by KP10 already:

| Who | What | Days |
| --- | --- | --- |
| Chores (Home & Auto) | My chores, opened and pressed without a network | 30 |
| Projects (`HP-OUTBOX`) | A project's things to do | 30 |
| School | The week, read only | 30 |
| Money (`HF-17`) | An entry with its receipt. Names of accounts and categories are kept, balances not. Files with an operation are built there: declared with it, kept in the account's store and removed with it. Mail's chunks go to Compose's own `uploadChunk`, so an app needs a server side for them | 30 |
| Today (`HC-OFFLINE`) | The day as it was last read | 1 |
| Media (`HM-PROGRESS-OUTBOX`) | The place in a video or book. It needs KP10 alone | none |
| An iPhone | Needs an iOS app, or an exception of the web app for chosen screens ([Kitchen §15](design-kitchen.md#15-open)) | |

## 7. Verification

- The tests of `moqui-client` and `moqui-client-tauri` for each phase, with `cargo lint`; `./moq test-clients` in OP5 alone.
- Two households of one person: neither's answer is shown for the other. Then their place in one ends, and no
  answer of an app is left after the next config.
- One path on two servers, two accounts on one server, and another account chosen while a page loads.
- A personal and a shared device: sign out, with an answer still on its way, and look into the store and the files beside it. The same with a
  key that the server revoked.
- An answer of eight days with its line, one past its 30 days, and one from a clock that was ahead.
- A server that is newer, one that is older, and one that lists nothing.
- On real phones, by `plans/Testing-Needed.md`: no signal from the start, a weak one, the app ended by Android, a full store.
