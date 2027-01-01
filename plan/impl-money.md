# IronStone HOME — Money implementation

December 31, 2026 — planned. No phase is built yet; the design was checked against the code and corrected first (BP0), and a
fresh agent reviewed both and rechecked the corrections.

How [design-money.md](design-money.md) gets built, in phases that each end tested. This file names each phase's scope by the
design's sections and needs (`HF-`), and the design stays the place for detail. During the build it is the log: status and what
each phase built, decisions, findings against the code, and what is deferred.

Money records what people did. No phase moves money, connects to a bank or gives financial advice.

**Inputs:** [initial design §3.7](initial-design.md#37-money-simple-entries-over-reliable-financial-records) ·
[core apps](design-core-apps.md) and [their implementation](impl-core-apps.md) · [Media's implementation](impl-media.md) (the
pattern) · the designs of [Home & Auto](design-home-auto.md), [Projects](design-projects.md), [School](design-school.md) and
[Kitchen](design-kitchen.md), which are built before this one, and their plans ([Home & Auto](impl-home-auto.md),
[Projects](impl-projects.md), [School](impl-school.md), [Kitchen](impl-kitchen.md)) · Mantle's
[accounting](../../mr-mantle/docs/AccountingImplementation.md) ·
[Practices-App-Dev](../../../../../docs/dev/Practices-App-Dev.md) · [Build-Test](../../../../../docs/Build-Test.md)

Paths: `MM` is `runtime/components/addon/mr-mantle` of mr-moqui, `MB` mr-boss, `MH` this repository, `FW`
`runtime/components/base/framework`, `CORE` `crates/moqui-core/src`, `JS` `runtime/components/base/webroot/screen/webroot/js`.

Sections: [1 rules](#1-ground-rules) · [2 phases](#2-phases) · [3 order](#3-order) · [4 decisions](#4-decisions) ·
[5 findings](#5-findings) · [6 later](#6-later) · [7 verification](#7-verification)

## 1. Ground rules

- **No account is visible that should not be, after any phase.** A kind of record gets its rule, its rows in the three filter sets and its
  line in the lists of kinds in the phase that makes it, before a screen or a service answers it. A phase that adds a read adds the
  other adult's failed read of a private account to its spec.
- **Every posting goes through one function** (BP3). No other phase calls `post#AcctgTrans` or `post#ReverseAcctgTrans`.
- **What a phase makes, it also takes away.** A phase that makes a record with words, amounts or a reader adds it to `erase#EntryWords`,
  `find#` and `settle#LeavingMoney`, narrowing, hand over, closing, and the export of one's accounts, and extends `LeavingMoneyWalk`.
- **No words or account numbers in an audited field.** The framework's log keeps what such a field had, and nothing can be erased from it
  ([§4.5](design-money.md#45-changing-who-sees-an-account)). Before Money writes a field of Mantle's, its phase looks whether it is audited.
- As for Media: at most three agents at once, a reviewer included. Agents start no helpers of their own, and run focused tests only. Each worker
  has a worktree and the files of its phase; a file that several phases change (`Apps.js`, `MoquiConf.xml`, `PersonalFinanceServices.xml`, the
  services of leaving, `AccountDetail.xml`) belongs to one worker in a batch, and the others' lines are merged after.
- When a batch is complete, a fresh agent that wrote none of it reviews it whole, access first and postings second, with the changes and not
  the workers' conclusions. What it finds goes under [Findings](#5-findings), is fixed, and is rechecked with focused tests before the next
  batch starts.
- One build at a time through `./moq one-build`. A reviewed batch is merged to master in each repository, not pushed. One full run, by
  one agent, after BP22.
- What waits for the user: a locked file, a whole acceptance suite, a higher test budget, an answer that changes the design, and the
  [questions](#4-decisions) by the phase named there.
- With no household on the server BOSS and Mantle answer as before, and a business's ledger finds cost no more than they do now.
- Seed data goes in `10-seed`, with what it names. There are no upgrade paths: databases start fresh before the first release.
- Tests of access show the correct behavior, never a fault. People in examples are those of [the core apps](impl-core-apps.md#1-ground-rules):
  Bob Jones (HOME and BOSS, with Bob Jones Consulting), Carol Jones and Sam Jones (a child), in Jones Household. The design's Alex and
  Ada are Bob and Sam in fixtures and walks.
- **Budget.** `MH/test/budget` is full: 94 s, of which 93.3 were measured. Raising it needs the user's agreement, which is not given; it is
  asked at the end of stage 1 with the measured share. A full run before the answer would report HOME over its budget. The rules are
  checked where they are, in mr-mantle; HOME's specs check roots, bundles, hand-offs and one render of each screen that has a template of
  its own. A guess, by Media's nine HOME specs of 15 s: 12 s in mr-home, 45 s in mr-mantle, all phases together. No spec walks every screen.

## 2. Phases

### Stage 1: books, accounts and entries (slice 1)

Useful alone: an adult sets up Money, keeps private and shared accounts, records, corrects, reads two reports, takes an export away, and can
leave. Until BP8b is merged no bundle has Money, so only specs turn it on.

| Phase | Scope | Status |
| --- | --- | --- |
| BP0 | The design corrected, this file | done |
| BP1 | `HF-02` for accounts, categories, entries, their lines, their links to records, and `PersonalChange` ([§8.1](design-money.md#81-records)), all `generic-access="none"`; `personalEntryId` and `personalAccountId` with an index on the ledger. `HF-05`: `MM/service/mantle/account/PersonalFinanceScope.js` (`visible`, `recordable`, `requireSees`, `requireRecords`, which every later phase asks), and `MM/data/10-seed/PersonalFinanceFilters.xml` with the rows for these records in the three sets ([§8.2](design-money.md#82-organization-filter-rules)). An account's chosen people are added to [the rule for rows](impl-projects.md#rows-that-name-a-private-record) that name a private record (Projects' PP2b), as Kitchen's KP13 leaves it. `HF-07`: three permissions, their words (`MH/service/ironstone/home/Words.js`). `PersonalScope.spec.js` (mr-mantle) reads each as owner, as the other adult, as a child, as an administrator and in a business's request; `kept` of `HouseholdAdminView.spec.js` and `OrganizationRules.spec.js` know the new kinds | |
| BP1b | The finance records that are there already, before a household has one: their rows of [§8.2](design-money.md#82-organization-filter-rules) in the three sets, that of `TimePeriod` excepted, which School's SP9 brings; the aliases of [the views below](#the-views-of-bp1b). `PersonalScope.spec.js` reads each of them and each view too, and a business's reports give the figures they gave: `mr-marble/test/ViewFilterAliases.spec.js`, `mr-mantle/test/OrganizationRules.spec.js`, `mr-boss/test/Accounting/AccountingPayrollOrigin.spec.js`. `AcctgTransDebitCreditSummary` is read by who sees one side of a move, and has no row of it | |
| BP2 | `HF-01`: the template and its eleven accounts, with codes that begin with `HOME-` (Marble's list of accounts shows them, as it shows every account of the server), `setup#HouseholdBooks` with about twenty categories, and `ensureYears(household, day)`, which locks the household's party, then makes the fiscal years from a day to the first or last there is, in order. It looks at fiscal periods only: a school year is a period too. `HF-06`: what is left of it, and `HouseholdBooks.spec.js`, which asks each path of [§4.4](design-money.md#44-every-path-that-could-show-a-private-account) outside Money: Accounting's services and reports, its registries, the search of a business, `get#OrganizationRowFilter`, the list of statement imports, the hourly job, and `setupSources` of `AccountingPolicy.js`, which today answers every organization with a preference to a system administrator and must name neither a household nor the template | |
| BP3 | `HF-03` and `HF-04`: `MM/service/mantle/account/PersonalEntries.js` with the one posting function: checks, `ensureYears`, header with its day in `accountingDate`, lines, post with `reviewed`, `isPosted`, no message of the ledger left, no reason in words on a reversal. The balance as [§3.2](design-money.md#32-the-postings) says, and an opening day that moves back with its balance worked out or given ([§4.6](design-money.md#46-account-screens)). `store#PersonalAccount`, `record#`, `correct#`, `store#…Labels`, `delete#`, `restore#PersonalEntry`, `find#PersonalAccounts`, `find#PersonalEntries`, `get#AccountRegister`, `store#` and `merge#PersonalCategory`, `check#PersonalBooks` with its job ([§8.3](design-money.md#83-services)). Refuses a household that has a `closedDate`. `PersonalEntries.spec.js` posts each row of [§3.2](design-money.md#32-the-postings), a loan's too, and compares lines, sides, sums and the balance of each account after it; two entries at once in a year that is not there yet; a change asked of a move whose other side one does not see answers "not found", the other side checked or not, and one asked by who sees both sides but may record in one says so | |
| BP4 | `HF-23` for entries and accounts: `RecordLinkType` rows with `check#PersonalRecordVisible` and `check#PersonalRecordEditable`, content folders, `get#PersonalHistory`; a contact named as payee (`PartyRemoval.js`, `PartyMerge.js`). Entries and accounts are added to the rule for rows that name a private record: tags, files, comments, mail and followers (`CommunicationEventRecord`, `EmailMessageRecord`, `RecordFollower`), which Projects' PP2b builds, and chosen people, which Kitchen's KP13 adds. They use the household's own tags of KP14. In `get#RecordLinkInfo` (`PARTY/CommunicationServices.xml`), where Projects' [PP1b](impl-projects.md#the-readers-past-the-filters) and School's SP2 have their households' lines: no for a household's `AcctgTrans` or `PaymentMethod`, asked before anything else, and Money's own check asked of an administrator too. The rule for rows counts both as records of Money. For these two it holds a household's alone: rows that name a business's stay as today, with a spec of a file and a comment on a business's journal and bank account. Files and comments served through `RecordFiles` and `Chatter` as the entry is seen | |
| BP5 | `Money` as a root ([§1](design-money.md#1-shell)): `Apps.js`, `HOME_MONEY` in the access data and in `household-account-groups`, `MoquiConf.xml`, routes, `MountPolicy.js`, `ironstone.home.MoneyServices`. Setup, Accounts, AccountSetup for cash and bank, AccountDetail with Register, CountCash and Details, Settings, Categories | |
| BP6 | QuickEntry (`.qvue`, `.tui.json`), Entries with ChangeSeveral and its CSV, EntryDetail, Home; the three lines of the + menu, and the palette over `find#` services ([§1.3](design-money.md#13-what-money-contributes)). `viewers="false"` on every screen with an amount or a word of an entry. Walk `CorrectedWalk` | |
| BP7 | `HF-15`: `PersonalReports.js`, sums of ledger lines over visible accounts with the fixed sentence, `run#Spending` and `run#IncomeAndSpending`; Reports, Spending, IncomeAndSpending with print and CSV. `HF-20`: the zip of one's own accounts ([§11](design-money.md#11-documents-imports-and-exports)), made as it is asked for and not kept. The account statement of §11: a register printed for a period | |
| BP8 | [§4.5](design-money.md#45-changing-who-sees-an-account): `store#PersonalAccountAudience`, `handOver#`, `close#PersonalAccount`, `erase#EntryWords`; AccountDetail's Sharing, Close and Hand over; the topic MoneyAccess, and a service that removes the stored notices about an account for who lost sight of it. `HF-19`: `find#LeavingMoney`, `settle#LeavingMoney` in `Apps.js`. The erase list of §4.5 for what there is by then, the titles among recently opened records (`moqui.screen.UserRecentRecord`) too. Walk `LeavingMoneyWalk`, which looks for each erased word in every table, the audit log included | |
| BP8b | Money can be turned on, over AP8 of [Home & Auto](impl-home-auto.md#a-capability-that-comes-with-its-app). In `MH/data/HomeSetupData02Bundles.xml`: the app for the organizer and the member, not optional, and `PERSONAL_FINANCE_VIEW` and `PERSONAL_FINANCE_RECORD` for both with `appKey` = `Money`. `PERSONAL_FINANCE_MANAGE` stays in `HOME_MONEY_MANAGER` with no app. SetUp's question who looks after the money (`nameMoney`) turns the app on for that person too. The words of [§1.1](design-money.md#11-root-capabilities-and-starting-bundles) on the switch, in the invitation, and when the app is turned off for the only manager. Walks `PrivateStaysPrivateWalk` (each path of §4.4 that is there), `NotTheBusinessWalk` | |

### Stage 2: import and sort (slice 2)

| Phase | Scope | Status |
| --- | --- | --- |
| BP9 | `HF-09`: the readers in a file of their own, `MM/service/mantle/account/StatementReaders.js`: OFX as [§5.2](design-money.md#52-files) says, for cards too, CAMT.053, QIF, and the choice of an account in a file of several. The encoding is decided where a file becomes text (`review#StatementImport`, `preview#CsvStatement`), not in a reader. BOSS's StatementImport and Marble's `BankLines.xml`, whose list is fixed, offer the new formats, with their `StatementImportFormat` rows (`MethodEntities.xml`). A statement picked from Files (`statementDocument`, the framework's `DocumentSources.js`) stays at OFX and BAI2; `OfxServices.xml` reads through the new reader. What changes for a business is in §5.2: the written day, the rows after an empty element, the right account of a file; a number that is not stored is let through for a household alone. `StatementReaders.spec.js` over small files written for it, one for each case of §5.2, and a file imported before that adds nothing again | |
| BP10 | `HF-08`: the household's branch of `bank()` for one named method, the refusals of every other bank service, and what `reconcile#PaymentMethodTrans` compares. A match that follows a corrected entry, in the order of [§3.4](design-money.md#34-correcting-deleting-and-locked-entries): off, reverse, post, match with the line named. `PersonalBankLineEntry`: one bank line over several entries, and the one function that answers an entry's bank line, for later phases too ([§5.3](design-money.md#53-what-is-proposed-for-a-row)). Its spec: such a set when one of its entries is corrected or deleted, and when its category or note changes; one chosen over entries with hand-made lines, which then count once; an entry that has a line is not taken for a second; the other adult asks each service of `HF-08` with the household's id, and with the id of the private method, and gets no row and no count; the payment matches of BOSS and Marble answer as before (`AccountingBankReconciliation`) | |
| BP10b | `HF-10`: `PersonalEntryRule` with its access, `propose#StatementEntries`, `commit#StatementEntries` (one row, one transaction, short; the opening balance worked out once, at the end), `find#EntriesToSort` ([§5.3](design-money.md#53-what-is-proposed-for-a-row)). The words of bank lines and staged files among what is erased. Proposals from plans come with BP17 | |
| BP11 | ImportStatement with the mapping remembered by account, ToSort, Rules, MakeRule on EntryDetail, AccountDetail's Statements, the last digits of the account's number. Walks `GroceriesOnceWalk`, `OneBadRowWalk`, `AnOldDayWalk`, which compares the balance as the old day begins | |

### Stage 3: check a statement (slice 3)

| Phase | Scope | Status |
| --- | --- | --- |
| BP12 | `HF-11` for BOSS too (`reopen#Reconciliation`, with a reason, for a household from a fixed list, and the finished figures kept); `tick#StatementEntry` with hand-made lines; CheckStatement with Money's own balance beside the closing one, the question before an entry is added on a checked day, the lock on EntryDetail, the print of a checked statement ([§5.4](design-money.md#54-checking-an-account)). Its spec takes one bank line of 503.00 over a move of 500.00 and a fee of 3.00: finish, a change to either entry refused, reopen, change, finish refused, match again, finish; and compares the two balances on a first check, on a second, and with an entry of a later day. Walks `LockedWalk`, `MoveAcrossWalk` | |

### Stage 4: cards and spending from other apps (slice 4)

| Phase | Scope | Status |
| --- | --- | --- |
| BP13 | The kinds Card and Loan in AccountSetup, AccountDetail, ImportStatement and CheckStatement, with "what you owe" (a loan without rate and term); `run#CashFlow`, `run#NetWorth` over BP7's sums, CashFlow, NetWorth. Walk `CardAndBillWalk` | |
| BP14 | `HF-16`: RecordSpending over QuickEntry's component, `get#SpendingForRecord` for one record or a list, the household's category for each hint; the buttons and what was spent in [the four apps](#where-spending-is-recorded). VehicleCosts of Home & Auto ([§7.2 there](design-home-auto.md#72-fuel-charging-and-costs)): one report over its fuel entries, repairs, services and readings. `PersonalSpending.spec.js`: each type of record, a record the person may not see, a private entry that gives no sign, and a trip that Kitchen's job removes after 13 months while a private entry links to it. `RenovationWalk` of Projects, and the spending in `RepairKeepsHistoryWalk` of Home & Auto | |

### Stage 5: a budget by month (slice 5)

| Phase | Scope | Status |
| --- | --- | --- |
| BP15 | `HF-12`: the five budget records with their access, `PersonalBudgetMove` for the category of a move out of the budget among them, `PersonalBudgets.js` for monthly amounts ([§6.1](design-money.md#61-what-a-budget-counts), [§6.2](design-money.md#62-monthly-amounts-the-default)): every reader sees every account, in one check that audience changes, hand over and closing call too; the figures computed, never stored, and each month compared with the ledger as §6.2 says, in the spec and in `check#PersonalBooks` | |
| BP16 | Budget with the line of moves out of it and FillMonth (last month, the average of three), BudgetSettings, `run#BudgetReport` and BudgetReport, the topic MoneyBudget, the budget's bar on Home. Walk `NarrowedWalk` | |

### Stage 6: planned money (slice 6)

| Phase | Scope | Status |
| --- | --- | --- |
| BP17 | `HF-13`: `PersonalPlan`, `PersonalPlanDate` with their access, dates by the `ICalendar` tool's `expand`, record and skip, `run#PlannedDates` in the owner's sign-in, which leaves a date open when they no longer have Money or left, suggestions, the proposal Planned of §5.3, "Expect money back" ([§7.1](design-money.md#71-planned-money)) | |
| BP18 | Planned, PlannedDetail, Forecast, MakeRepeating. `HF-18`: the root's `today-source` with `act#TodayItem`, [the calendar layer](#the-calendar-layer), the topics MoneyDue and MoneyCancelBy | |

### Stage 7: goals and pocket money (slice 7)

| Phase | Scope | Status |
| --- | --- | --- |
| BP19 | `HF-14`: `PersonalGoal`, `PersonalGoalMove` with their access, set aside and take out, "Take it from" on an entry with the move undone, changed or made again as the entry is deleted, corrected or restored, their record type; Goals, GoalDetail; what leaving and a narrower audience do to a goal ([§7.2](design-money.md#72-goals)) | |
| BP20 | [§7.3](design-money.md#73-pocket-money-and-a-childs-own-account): PocketMoney, the child's landing and menu, a plan that gives pocket money; then Money in the child's bundle, not optional, and `PERSONAL_FINANCE_OWN` with `appKey` = `Money` in the child's and the organizer's, since an organizer gives only what their own bundle starts with (FB37). A spec: an organizer adds a child, invites one, and turns Money on for one; a child who becomes a member loses OWN, gets VIEW and RECORD, and keeps their account. Walks `PocketMoneyWalk`, `NoAutomaticPayWalk` | |

### Stage 8: envelopes, and the end (slice 8)

| Phase | Scope | Status |
| --- | --- | --- |
| BP21 | [§6.3](design-money.md#63-envelopes) and [§6.5](design-money.md#65-changing-the-method): assigning, MoveMoney, FillMonth for envelopes and from planned bills, a move out of the budget spent from its category, goals as rows, what is taken from a goal counted as assigned ([§7.2](design-money.md#72-goals)), the change of method, "Does this add up?" and its part of `check#PersonalBooks`. The worked month is a feature of `PersonalBudgets.spec.js` with every figure of the table. Others: a purchase taken from a goal whose category changes before it is deleted, and one with a split. Walks `DecemberWalk`, `ChangeOfMethodWalk` | |
| BP22 | The end: the terminal twins checked, words in mr-l10n (Spanish, Chinese), `MH/docs/security/Attack-Surface-Apps-HOME.md` and Mantle's accounting documents, README and release notes, what needs a real phone in mr-moqui's `plans/Testing-Needed.md` (the number keyboard, the camera for a receipt, 48 px targets), §4.4 gone through once more by a fresh agent, and the full run with its fixes | |

A screen's terminal twin comes with the screen.

### Notes to the phases

#### The views of BP1b

A view is filtered by an alias of the field its row compares. `MANTLE_PRIVATE_CONTACT` finds nothing in a view without it, for a business
too. `MANTLE_ACTIVE_ORG` leaves such a view unfiltered. Each new alias is `default-select="false"`, as `atxPayrollOrigin` is. These have a
member with a row of §8.2, by a list made from the entity files on December 31; the phase makes that list again:

- **Ledger:** `PostedAmountSummary`, `OrganizationDueSummary`, `AcctgTransAndEntry`, `AcctgTransAndEntrySummary`,
  `AcctgTransAndEntryGlaSummary`, `AcctgTransEntrySummary`, `AcctgTransEntryGlAccount`, `AcctgTransEntryReceiptSummary`,
  `AcctgTransDebitCreditSummary`, `InvoiceItemDetailTotal`; `GlAccountAndOrganization`, `GlAccountOrgTimePeriodDetail`,
  `GlAccountOrgTimePeriodSummary`, `AssetGlApplAccountOrg`, `FacilityGlApplAccountOrg`.
- **Periods:** `TimePeriodAndType`, `TimePeriodCloseRun`, `BudgetAndTimePeriod`, `TaxStatementPeriodAuthority`, as far as SP9 has not.
- **Payment methods, bank lines, files:** `PaymentMethodAndType`, `PaymentMethodDetail`, `StoreRenewalAndCard`, `BankReconciliationCleared`,
  `RecordContentUserTotal`.
- **Views over a summary,** into which no filter reaches: `InvoiceGlImpactSummary`, `InvoiceOrgGlImpactSummary`, `PaymentGlImpactSummary`,
  `PaymentOrgGlImpactSummary`, `AcctgTransDebitCreditSummary`. The first four start from an invoice or a payment, of which a household has
  none. The last would show who sees one side of a move the total of both. So a row that names the view leaves out a household's
  transactions, in all three sets, as `MNP_SettlementInvoiceBalance` names a view in `01OrganizationFilterSets.xml`.

#### Where spending is recorded

| App | What Money adds | Built by | The record |
| --- | --- | --- | --- |
| Home & Auto | RepairDetail and Service done | AP19 | The repair's `WorkEffort`, a record type today |
| Home & Auto | Record spending on a belonging, and money in when one is sold | AP14, AP16 | `Asset`, a record type today |
| Home & Auto | Add fuel; the same on VehicleDetail; VehicleCosts | AP21, AP22 | `AssetEnergyEntry`, registered by AP21 |
| Projects | Record spending on a thing to do; the Costs box in About | PP8, PP9 | `WorkEffort` |
| School | A curriculum; a resource | SP12; SP18 | `Curriculum`, `LearningResource`, record types by SP12 and SP18 |
| Kitchen | FinishTrip; past trips | KP9; KP28 | `ShoppingTrip`, a record type by KP13 |

`RenovationWalk` also needs PP18 and Kitchen's shopping from other apps (KP11). Kitchen's job for old trips asks Money nothing: `PersonalEntryRecord`
is shown only while its record is there.

#### The calendar layer

By [the contract](impl-projects.md#hk-calendar) of `HK-CALENDAR` (PP5 of Projects), which Money meets so:

- `define#ProjectionOwner` answers for `householdPartyId`; with no mode it enters each household of the person in turn. A plan always belongs
  to a household, so Money answers nothing for what belongs to none. `checkOnly`: whether the person has Money on there, or anywhere.
- An event for each open date of a plan whose accounts the person sees: an all-day event, whose end is the day after. Title: its payee, or its
  kind when it has none. Never an amount, an account or a balance. From 90 days back to a year ahead, or the days asked for, at most 1,000, the
  nearest first.
- `uid`: the plan's id and its original day, in the characters the contract allows, so a moved date stays one event. `lastModified` changes
  with anything else that is shown.
- Not *shown at first*: a layer that is on goes to the calendar of the person's phone, and a private bill's name with it.

## 3. Order

The phases of a batch touch different files and need nothing of each other. A batch starts when the one before it is reviewed and its findings are
fixed. Money comes after the four other apps. What it needs of them: the rule for rows that name a private record (Projects' PP2b, with Kitchen's
KP13) and a household's own tags (KP14), before BP1 and BP4; School's SP9 before BP1b and BP2; AP8 of Home & Auto before BP8b; `HK-CALENDAR` (PP5 of
Projects) before BP18. BP14 waits for the last app it adds buttons to; one that is not built is left out and named in [Later](#6-later).

| Batch | Worker 1 | Worker 2 | State |
| --- | --- | --- | --- |
| A | BP1 | BP9 | |
| B | BP1b | | |
| C | BP2 | | |
| D | BP3 | | |
| E | BP4 | BP5 | |
| F | BP6 | BP7 | |
| G | BP8 | BP10 | |
| H | BP8b | BP10b | |
| I | BP11 | | |
| J | BP12 | | |
| K | BP13 | BP15 | |
| L | BP14 | BP16 | |
| M | BP17 | BP19 | |
| N | BP18 | BP20 | |
| O | BP21 | | |
| P | BP22 | | |

BP10 and BP8 are in one batch: what BP10 makes is added to the services of leaving after BP8 is merged. BP19 does the same after BP17.

No batch has a third worker: most phases build on the one before, or change the same screens.

To be tried first in their phase, as they could change its shape:

- **BP1b: what the condition on `AcctgTrans` costs.** `_exists` on lines for each transaction of a household, on a database with a large business
  ledger. If it is slow, the transaction names its two accounts and the rule compares those.
- **BP3: two households that post at the same time.** The guard locks the shared `GlAccount` rows until the transaction ends (FB17), so an
  import in one home could hold up a purchase in another. If short transactions are not enough, each household gets ledger accounts of its
  own with the same neutral names.
- **BP3: authorization off for the whole of a write**, with a rule or job that runs after the commit still held to its own.
- **BP17: the sign-in of a plan's owner in a job**, in a household and with nobody signed in.

## 4. Decisions

The user's are in [§14 of the design](design-money.md#14-decided), marked so. A raise of a test budget is asked for each time, with the measured
share. The plan's own:

- **Money is off for people already in a household**, until an organizer turns it on. Who joins as an adult starts with it, and the
  invitation says so. No bundle has it before BP8b, and no child before BP20.
- **No bank account number is kept,** only its last four digits: the field for the whole number is audited.
- **A change is refused for the whole entry** when any of its accounts has it in a finished statement, and the page says nothing about an
  account the person does not see.
- **A private entry never keeps, blocks or marks another app's record.**
- **The calendar layer is off until the person turns it on.**
- **The export of one's accounts is in stage 1.** Who leaves is told that they can take their private accounts along.
- **History is a record of Money's own** (`PersonalChange`), not the framework's audit log. An administrator reads that log raw, and nothing
  can be erased from it.
- **In a household's request a finance record without an account is found by nobody.** A rule with "or none" would show each mistake to everyone.
- **The people chosen for an account are rows of `RecordAudienceParty`**, written by `Audience.js` and read by Money's own rule.
- **An account's first day is fixed while a check of it is finished or under way.** Statements follow one another from that day, so an earlier
  day would leave a gap before the first.
- **Money commits a statement's rows itself.** Mantle's commit makes bank lines without entries.
- **A household's branch of the bank's authority is in `bank()`**, the one place its services ask. It answers one account at a time, and never
  opens a deposit, a payment or a payment run.
- **A merged category is one category in a budget**, in every month, as in the reports.
- **No journey is recorded.** A golden path of Money would be a locked file; it is proposed to the user after stage 1.

**Assumed, until the user answers** ([§15 of the design](design-money.md#15-open)). The plan goes by the recommended answers:

| Question, and what is assumed | Answer needed by | If it is different |
| --- | --- | --- |
| Order after statements: cards with RecordSpending, monthly budget, planned money, pocket money, envelopes | BP13 | Stages 4 to 8 change places. Goals and pocket money need stage 1 alone, but for the plan that gives an allowance |
| An adult owns a young child's account and shares it; hand over later | BP5, for the words of AccountSetup | AccountSetup offers a child as owner, and says that an adult sees it only when the child shares it |
| No stand-in for illness or death | none: Later | A phase after BP8 |
| Who leaves may erase the words of their private entries | BP8; it decides `PersonalChange` in BP1 | `erase#EntryWords` is left out |
| A private account does not help to fill the shared budget | BP15 | A contribution line in BP15 and BP16 |
| No encryption against the server's operator | BP1 | Another design: search, rules and reports would be on the device |
| Assist may read Money for adults, as any app; off for a child | BP5 | A switch by household, and `ai-opt-out` on the root until it is on |
| A later correction of a category changes an old month's report | BP7 | A closed month with its figures kept, a phase of its own |
| Amounts owed between members | none: Later | A phase after BP14 |

## 5. Findings

FB1 to FB33 are of the check of the design against the code and the references, FB34 to FB46 of a fresh agent's review of the two documents,
FB47 to FB54 of the recheck of its corrections, all December 31, 2026. The design is corrected in each.

| # | The design said | The code | Now |
| --- | --- | --- | --- |
| FB1 | Every `PERSONAL_FINANCE_*` is proposed | `PERSONAL_FINANCE_MANAGE` is in `MM/data/10-seed/Households.xml`, with the bundle `HOME_MONEY_MANAGER` and SetUp's question (`MH/service/ironstone/home/SetUp.js`) | Three are new |
| FB2 | `PersonalAccountPerson` keeps who may record | `RecordAudienceParty` has a permission (`AupView`, `AupEdit`) and dates; leaving and party merges take care of it (`MM/service/mantle/party/Audience.js` `choose`, `endChosen`, `mergeChosen`) | No such entity |
| FB3 | The shared `Audience.js` decides where it is enough | Its household is every member, children too; `choose` takes guests; it asks no capability, and an owner who left still reads their record | Money's rule is its own, for finds and for rows |
| FB4 | Money answers `get#LeavingItems` | `Apps.js` `leaving: {find, settle}`, two services by the interfaces `define#LeavingItems` and `define#LeavingAnswers`; the default is settled after the place has ended | `find#LeavingMoney`, `settle#LeavingMoney`, the second also for somebody who is no member any more |
| FB5 | No new entry once `close#Household` has run; the household's export | There is no such service, only `HouseholdProfile.closedDate`, which is read; the export is Later in the [core apps](impl-core-apps.md) | BP3 refuses a household with that day; `HF-24` waits for closing |
| FB6 | `AccountingPolicy.js`, `Currencies.js`, `PaymentTerms.js`, `ProductionCostClose.js` and `get#OrganizationRowFilter` must leave households out | They do, by `Households.js` `businessIds` and `everyBusiness` | `HF-06` is the hourly job, `financeHidden` and a spec |
| FB7 | HC-ADMINVIEW covers `ADMIN`'s REST API | `MANTLE_PRIVATE_CONTACT` has rows for people, work, tags and files, none for a finance record (`MM/data/10-seed/01OrganizationFilterSets.xml`; a payment method alone goes by its owner), and `kept` in `HouseholdAdminView.spec.js` lists the kinds | BP1 and BP1b add each, before the first row is stored |
| FB8 | A `writeMap` lets a transaction's header in before its lines | `disableAuthz()` of one call does not hold for services beneath it (`docs/dev/JS-Core-API.md`), and these find the header again. `HouseholdTasks.js` turns authorization off for the whole of the work | No `writeMap`; checks first, then the whole write with authorization off |
| FB9 | A line with no `personalAccountId`, or a visible one, is found | So a household's line that lost its account by a mistake would be everybody's | In a household's request only a visible account |
| FB10 | Nothing | A filter on a view needs an alias of its field, and with `allowMissingAlias="N"` the view finds nothing. `PostedAmountSummary` and other summaries have none (`MM/entity/ledger/AccountAndConfigAndReportAndTransactionViews.xml`) | BP1b adds the aliases; a business's reports are in its spec |
| FB11 | The nightly job enters the household first | Entering needs a signed-in member (`Households.js` `enter`); with no user the guard's scope is empty and refuses | Plans record in their owner's sign-in (`EntityLib.js` `inLogin`) |
| FB12 | Years are made as `init#PartyAccountingConfiguration` does with `startYear` | It answers at once when there is a preference, and `check#NextFiscalTimePeriods` steps back one year. `getOrCreate#NextTimePeriod` makes a second one where the chain has a gap | `ensureYears`, each year from the day's to the first there is, in order |
| FB13 | The template has the role `OrgAccountingTemplate` | `AccountingPolicy.js` `setupSources` offers each party with it to businesses | Another mark; the service names its template |
| FB14 | Nothing | An account's assignment to an organization has dates, and the guard refuses a day outside them (`ACCOUNT_INACTIVE`) | No start day on the template's |
| FB15 | The day is the one in the organization's zone | `create#AcctgTrans` leaves out `accountingDate`, and without it each read works out the day again, so a new zone moves old days | BP3 stores it; a reversal copies it |
| FB16 | The household's zone must become the organization's | Household's settings write `OrganizationTimeZone` already | Nothing to build |
| FB17 | Nothing | The guard locks the organization and each `GlAccount` until the transaction ends (`MM/service/mantle/ledger/PostingGuard.js`), and all households share the eleven | Short transactions, one for each row of an import; measured in BP3 |
| FB18 | `hasPermission` on Money's path moves to `Access.js` | Those checks are of a person's call and pass beneath a Mantle service (`EntityLib.js` `personCall`) | They stay |
| FB19 | Accounts are found by universal search | `HomeSearch.js` knows people, tasks, events and pages; Media asks its catalog | Money's `find#` services, from the palette |
| FB20 | Payee, note, names are audited fields; erasing clears payee, note, tags, files, lines | `EntityAuditLog` keeps both values, readable in System, and only grows. The words are also in `PaymentMethodTrans` (`transName`, `transMemo`) and `StatementImport.rowsJson` | `PersonalChange`; erasing covers each place |
| FB21 | The record type's check holds files, comments and tags | Their rows are filtered by organization alone, and name the record and the file (`MM/data/15-seed-initial/OrganizationFilters.xml`) | Money's records are added to the rule for such rows that Projects' PP2b builds and Kitchen's KP13 widens (BP1, BP4) |
| FB22 | Tags are the household's vocabulary | `RecordTags.js` needs `SUPPORT_POLICY_EDIT` for a new one and offers Billing, Shipping and three more to every organization | Kitchen builds a household's own tags; BP4 uses them |
| FB23 | `check#BankAccess` accepts an owner in place of `BANK_RECONCILE` | Right, and `review#`, `create#`, `store#`, `finish#Reconciliation` always ask it, not only for a person's call | In `bank()`, for read and reconcile alone, of one named method (FB34) |
| FB24 | Candidates are limited to the bank account's lines | `reconcile#PaymentMethodTrans` compares the ledger account and the amount, not the side. A move has two lines on one ledger account, so without the line's id it is refused as ambiguous | Money finds its own candidates and names the line; Mantle compares account and side |
| FB25 | The row's bank line, entry and posting stand or fall together, over `commit#StatementImport` | It makes the lines, each in a transaction, with no entry; one that broke off stays `SimCommitting` for good (`ReconciliationServices.xml`) | `commit#StatementEntries` alone, which can be taken up again |
| FB26 | A check asks for the last day | `create#Reconciliation` allows no gap and nothing before the first; `clearable` takes only lines of the period's days | The first begins on the account's first day. A hand-made line of an older entry has the period's first day |
| FB27 | OFX for bank statements is read | Only the first `STMTTRNRS`. A bank account with no stored number refuses every file. A time without a zone is UTC, so midnight is the day before in America. An empty element of OFX 1 takes in the rows after it (`BankReconciliation.js` `parseSgml`). Files are read as UTF-8 | [§5.2](design-money.md#52-files), BP9. Actual closes empty elements and takes the written day (`ofx2json.ts`) |
| FB28 | CAMT.053 and QIF each need a reader | Actual says it takes pending entries too, and splits a batch only when each part has an amount (`xmlcamt2json.ts`); ezBookkeeping reads a QIF year after an apostrophe, a padded day and `[Account]` as a move (`qif_transaction_data_table.go`) | The cases are in §5.2, each with a file in BP9's spec |
| FB29 | To be assigned starts from the balances "on that day", and opening balances count "after the first day" | An opening balance dated on the first day was in neither or in both. With the start before that day the equation holds in every case; the worked month was worked again by hand, and December's 3,360.00 and January's 2,890.00 are right | The words of [§6.3](design-money.md#63-envelopes) |
| FB30 | The arithmetic is as Actual's | It is: what is left below zero without carry-over is taken from the next month (`envelope.ts` `last-month-overspent`). Actual also holds money for next month, and leaves entries without a category out | No holding; "No category yet" stays |
| FB31 | Who leaves can export (slice 1) | The export was in slice 3 | `HF-20` in stage 1 |
| FB32 | Callers name a registered record | Kitchen, School and Chores register theirs; `AssetEnergyEntry` of Home & Auto had no row in its design | AP21 registers it |
| FB33 | Nothing | `RecordAudienceParty` is found by everyone of the organization (`MANTLE_USER_ORG_RecordAudienceParty`), so its rows tell that a person has an account shared with chosen people, and with whom | Of Money's records they are found as the record is (BP1) |
| FB34 | `bank()` answers for a household by the account | It also takes an organization with no method, and `find#BankAccounts`, `openLines`, `testRule`, `match#PaymentMethodTransUnmatched` and `PaymentMethodAccess.js` then work over all of its methods, which share one ledger account | One named method, and a list of services that refuse a household's (`HF-08`, BP10) |
| FB35 | Nothing | `AcctgTrans` and `PaymentMethod` are record types with a rule in code (`MM/data/10-seed/RecordLinks.xml`); that of the second asks `bank()`, so BP10 would open it for comments, files and followers | `HF-23`, BP4 |
| FB36 | Rows of files, tags and comments | `CommunicationEventRecord` and `EmailMessageRecord` have no rule at all (`MM/test/OrganizationRuleReasons.js`), and `RecordFollower` none in `MANTLE_PRIVATE_CONTACT` | Projects' PP2b makes the rule; Money's records join it in BP4, §8.2 |
| FB37 | OWN is for a child alone | `requireGive` and `mayPlace` (`MM/service/mantle/party/Household.js`) let one give what one holds or one's own bundle starts with, so no organizer could add a child | OWN in the organizer's bundle too (BP20) |
| FB38 | Balances are summed by `personalAccountId` | A purchase's spending line has it too, so the sum is nothing | The account's lines on its own ledger account (§3.2, BP3) |
| FB39 | The opening balance is posted again on the earlier day | With the same amount, older entries change today's balance, and no check finds it | The balance is asked for or worked out (§4.6, BP3, BP10b) |
| FB40 | A locked entry is refused "for that account's side" | A reversal takes both sides, and `check#BankLineOpen` refuses the finished side's line | The whole entry; words that say nothing of the unseen side (§3.4); one bank line over several entries (§5.3) |
| FB41 | A move out of a budget needs a category | It had no field, and the budget's other readers cannot open the entry | `PersonalBudgetMove` (BP15) |
| FB42 | What is erased | Bank lines, imports, payment methods and recently opened records keep words too. `statementReference`, `noReconcileReason`, balances and account numbers are audited, and clearing one writes its old value to the log | The list and what stays, §4.5; Money leaves the fields for words and account numbers empty |
| FB43 | "Take it from" makes a move and an assignment | Neither names the entry, so deleting it leaves both | `PersonalGoalMove.personalEntryId` (BP19); no stored assignment (FB53) |
| FB44 | A finished check means that the account agrees with the bank | `figures` adds up the bank's lines, ignored ones too, and never asks for Money's balance | Both balances on the page (§5.4, BP12) |
| FB45 | Both methods agree with the ledger | Only envelopes had an equation | One for monthly amounts (§6.2, BP15) |
| FB46 | "In use" fixes a category's kind; a repair of the books is told to the household; a shared record shows that spending is recorded | Each tells of something the reader cannot see | The kind is fixed at the start; the owner alone is told; a link gives no sign (§3.6, §8.3, §3.5) |
| FB47 | One bank line over several entries, marked `noReconcile` | Mantle then has no link to the entries: the lock, the proposals, the ticks and the check would take them for entries without a line. `unreconcile#PaymentMethodTrans` clears the mark alone | One function for an entry's bank line, one line for each account, and the set taken off when an entry of it changes (§5.3, BP10, BP12) |
| FB48 | Money's balance beside the closing one leaves out entries on no statement | The opening balance is no line to tick, so every first check would be off by it | It always counts (§5.4, BP12) |
| FB49 | `AcctgTransDebitCreditSummary` is held by its transaction | Who sees one side of a move finds the transaction, and the two summaries beneath add up both sides | A row that names the view (§8.2, BP1b) |
| FB50 | A person's own call is refused for `create#`, `update#` and `reconcile#PaymentMethodTrans` | `unreconcile#` and `noReconcile#PaymentMethodTrans` ask `bank()` alone in such a call, and the second writes any text into an audited field | Both are refused too (`HF-08`, BP10) |
| FB51 | A statement is reopened with a reason; the last digits of a number are kept | Mantle's reason for reopening a period is audited (`AccountingCloseRun.reopenReason`). The digits were not on the erase list | A fixed list for a household; the digits are erased (§5.4, §4.5) |
| FB52 | Kitchen builds the rule for rows that name a record; some are never found | Projects' PP2b builds it, by a list of entities, and a row is found by who finds its record. Businesses have `AcctgTrans` and `PaymentMethod` too | §8.2 says the same; for these two a household's alone (BP4) |
| FB53 | The assignment of "Take it from" goes with the entry | `PersonalBudgetAmount` is one sum for a month and category, so a category changed before a delete leaves one too high and one too low | Counted from the goal's move, not stored (§7.2, §6.3, BP21) |
| FB54 | "Part of this move is in an account that you do not see", to who may not record in one | Somebody who sees both may record in one alone, and would be told of an account that is not there | Words of their own (§3.4, BP3) |

What was relied on outside the code, for the formats: search results on the time zone of OFX (a time without one is GMT by the
standard, and banks differ, [KMyMoney's list](https://mail.kde.org/pipermail/kmymoney/2019-January/003154.html)) and on the
reversal mark of CAMT.053 (the entry's own direction holds,
[Luminor's description](https://www.luminor.lt/sites/default/files/dokumentai/bendri/xml_statment_camt053_structure.pdf)). The
standards themselves were not opened; BP9 reads them first.

## 6. Later

| What | Why |
| --- | --- |
| `HF-17`, entries without a network | Money's use of `HK-APPOFFLINE`: what waits by Kitchen's operations (KP10), a page opened without a network by [the plan for the apps offline](impl-app-offline.md). The receipt's files are built here |
| `HF-21`, accounts in another currency | `post#AcctgTrans` has one rate for a transaction |
| A loan's rate and term with a split suggested, things owned with a value | [§4.1](design-money.md#41-kinds-of-account). From BP13 on a loan is an account, and its payment a move with an interest line |
| `HF-22`, a link to a business's record | Needs a read and a write across organizations |
| `HF-24` and the scenario Closing | Household has no way to close a household and no export of one. BP3 refuses new entries when the profile has the day |
| A stand-in, amounts owed between members | [Open](design-money.md#15-open) |
| Links to banks | Not planned here; a file is how a bank's lines come in |

## 7. Verification

- A phase: its focused specs (`./moq test <component> --nobuild --spec <Name>`, `./moq test-client <component> --serve --spec <Name>`), those of
  what it touched (`AccountingBankReconciliation`, `AccountingControls`, `AccountingReports`, `LedgerWriteGuards`, `HouseholdAdminView`,
  `OrganizationRules`, `HouseholdAccess`), and `moqui lint --screens`.
- The scenarios of [§12.2](design-money.md#122-acceptance-scenarios) are acceptance walks in `MH/test/acceptance`, each run alone when it is
  written, in the phase that names it. `PrivateStaysPrivateWalk` runs again in each later phase that adds a read, and gets that read.
- After each batch the reviewer goes through [§4.4](design-money.md#44-every-path-that-could-show-a-private-account) row by row for what the
  batch added, and through [§3.2](design-money.md#32-the-postings) for each kind of entry it posts.
- `check#PersonalBooks` runs at the end of each walk and finds nothing. It does not find a wrong opening balance: walks compare balances with
  the figures they expect.
- The pages are looked at in a running server as Bob, Carol, Sam and a guest, at 1280 and 390 px.
