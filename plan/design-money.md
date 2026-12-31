# IronStone HOME — Money design

December 31, 2026 — checked against the code and corrected. [Its implementation plan](impl-money.md) has the phases, what
is built, and the findings of that check, of a review and of its recheck (FB1 to FB54).

Money is for the people of a household who want to know what they have, what they spent and what is coming: an adult
who notes a purchase on a phone at the shop, two adults who share some accounts and keep others to themselves, a child
with pocket money. Nobody needs to know bookkeeping. Underneath, every entry is a balanced posting in Mantle's ledger.

**Inputs.** [initial-design.md §3.7](initial-design.md#37-money-simple-entries-over-reliable-financial-records),
[§4](initial-design.md#4-accounts-organizations-and-sharing) and [§7](initial-design.md#7-delivery-proposal) (stage
H4); the user's decisions of December 27, 2026 (§14); [design-core-apps.md](design-core-apps.md) for the shell, Today,
access and the shared contracts; BOSS's [design-accounting.md](../../mr-boss/plan/design-accounting.md); the as-built
accounting documents of [Mantle](../../mr-mantle/docs/AccountingImplementation.md) and
[BOSS](../../mr-boss/docs/AccountingImplementation.md); the ledger, bank and budget sources named in §2.3; seven
reference apps (§10).

**Sections.** [1 shell](#1-shell) · [2 screens and foundation](#2-screens-and-foundation) · [3 entries](#3-entries) ·
[4 accounts and who sees them](#4-accounts-and-who-sees-them) · [5 statements](#5-statements-import-sort-and-check) ·
[6 budgets](#6-budgets) · [7 planned money, goals and pocket money](#7-planned-money-goals-and-pocket-money) · [8
records and rules](#8-records-and-rules) · [9 children, privacy and access](#9-children-privacy-and-access) · [10
references](#10-what-the-references-show) · [11 documents, imports and exports](#11-documents-imports-and-exports) ·
[12 delivery and acceptance](#12-delivery-and-acceptance) · [13 needs](#13-framework-and-data-needs) · [14
decided](#14-decided) · [15 open](#15-open)

**What exists and what does not.** Money is not built. Everything in the package `mantle.account.personal`, every service
of `mantle.account.PersonalFinanceServices`, the permissions `PERSONAL_FINANCE_VIEW`, `_RECORD` and `_OWN`,
`ironstone.home.MoneyServices` and every screen under `mr-home/screen/Money` is proposed here. `PERSONAL_FINANCE_MANAGE`
is there: Household's SetUp asks who looks after the money and gives it with the bundle Money manager. Other entity and
service names are in the source today, unless the text says proposed.

**Words on the screen.** Account, entry, category, budget, planned, goal, statement. The screens never say debit,
credit, journal, posting, fiscal period, reconcile or ledger. "Money out", "Money in" and "Move" are the three kinds
of entry.

## 1. Shell

### 1.1 Root, capabilities and starting bundles

Root `mr-home/screen/Money.xml`, route `Money`, icon `sym_o_account_balance_wallet`, root group and artifact group
`HOME_MONEY`. The root grant opens navigation only. A household can have Money without any other HOME app.

The capabilities are Mantle's, granted to one person for one household with dates ([`HC-SCOPE`](design-core-apps.md)).
A global grant of the same permission, or any BOSS accounting permission, counts for nothing in a household. None of
them shows a person someone else's private account.

| Capability | Allows | Organizer | Member | Child | Guest |
| --- | --- | --- | --- | --- | --- |
| `PERSONAL_FINANCE_VIEW` | See household money: the accounts, budgets and goals open to every adult of the household (§4.2) | yes | yes | no | no |
| `PERSONAL_FINANCE_RECORD` | Keep own accounts, budgets and goals; record in accounts one owns or may record in | yes | yes | no | no |
| `PERSONAL_FINANCE_OWN` | See and use only the accounts, budgets and goals that name this person | adds nothing | — | yes, with PocketMoney (slice 7) | no |
| `PERSONAL_FINANCE_MANAGE` | Set up the household's books, its categories, rules and shared budget | asked | no | no | no |

"Asked" means that household setup asks, once, who looks after the money; it is not part of being an organizer. After that
only a holder can give it to someone else, a member who is no organizer included; while nobody holds it, an organizer may
name the first ([core §1.2](design-core-apps.md)). Account administration (Household) and the server (Home Lab) grant
nothing in Money.

**On and off.** Money is off for people who are in a household already, until an organizer turns it on for them. Who
joins as an adult starts with it, and the invitation says so. Who says in setup that they look after the money has the
app turned on with it. VIEW, RECORD and OWN come and go with the app ([Home & Auto's
plan](impl-home-auto.md#a-capability-that-comes-with-its-app)); MANAGE never does. An organizer has OWN because one
gives only what one has, or starts with, and organizers add children. The switch on the Access page says what it opens:
"They see all household money, from its first day." Turning it off ends VIEW and RECORD and nothing else: the person's
accounts stay as they are, those they shared stay shared, and planned items that record themselves leave their dates
open. When it is turned off for the only one who looks after the money, the page says that only they can give that to
somebody else.

### 1.2 Menu and landing page

- Home — `Money/Home`
- Entries — `Money/Entries`; To sort — `Money/ToSort`, with a count
- Accounts — `Money/Accounts`
- Budget — `Money/Budget`
- Planned — `Money/Planned`; Forecast — `Money/Planned/Forecast`
- Goals — `Money/Goals`
- Reports — `Money/Reports`
- Settings — `Money/Settings` (categories and rules; the household's part for `PERSONAL_FINANCE_MANAGE`)

A person who holds only `PERSONAL_FINANCE_OWN` lands on `Money/PocketMoney` and has a menu of Pocket money, Goals and
My budget. A menu entry that would open an empty area (no goals yet) still shows, with its first step on the page.

### 1.3 What Money contributes

| To | Contribution | Seen by |
| --- | --- | --- |
| Today | From the root's `today-source`, `ironstone.home.MoneyServices.get#TodayItems`, with `act#TodayItem` beside it: planned money that is due or late: name, day, amount; actions Record and Skip | Who may record in the account, narrowed to the person named on it when there is one |
| Today | From the same source: "4 entries to sort", which counts only what this person recorded or imported, and "Statement not checked since October"; one line each, no amounts | The account's owner and people who may record in it |
| Calendar layer | Bills and pay days: name and day, never the amount. Off until the person turns it on, since a layer that is on also goes to the calendar of their phone | Who sees the account |
| Quick create | Money out, Money in, Move | `PERSONAL_FINANCE_RECORD` or `PERSONAL_FINANCE_OWN` |
| Palette and universal search | Accounts, categories, planned money and goals by name, asked of Money's own services under the rule of §4.2 as Media asks its catalog: HOME's search index has people, tasks, events and pages alone. Entries are searched inside Money only (§4.4) | Who sees the record |
| Notification topics | `MoneyDue` (planned money due), `MoneyCancelBy` (a subscription's last day to cancel), `MoneyAccess` (an account was shared with you, or no longer is), `MoneyBudget` (a category went over; off by default; a person's own budget tells only its owner). A notice names no payee, amount or account: "Something is due tomorrow" | The people of the record |

Nobody is notified, or told by a count in Today, that a child recorded, spent or saved anything.

## 2. Screens and foundation

### 2.1 Screen table

`first` is slices 1–3 of §12, `next` slices 4–8. Roles V, R, O and M are the capabilities VIEW, RECORD, OWN and
MANAGE. Every `xml` screen works in `tui` as it is; the two `qvue` screens have a `.tui.json` with the same fields in
the same order.

| Screen | Path | Archetype | Impl | Purpose | Main record | Reused | Roles | Scope | Context |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Home | Money/Home | landing | xml | What there is, what is due, what to sort | `PersonalAccount` | own | V, R | first | none |
| Setup | Money/Setup | wizard | xml | Give a household its books in one step | `PartyAcctgPreference` | own | M | first | none |
| QuickEntry | Money/QuickEntry | task | qvue | Record money out, in or moved, in a few taps | `PersonalEntry` | own | R, O | first | none |
| Entries | Money/Entries | list | xml | Find and change entries over all visible accounts | `PersonalEntry` | own | V, R, O | first | list find parameters |
| EntryDetail | Money/Entries/EntryDetail | detail | xml | One entry with split, receipt, links and history | `PersonalEntry` | own | V, R, O | first | `PersonalEntry personalEntryId` |
| Accounts | Money/Accounts | list | xml | Accounts by kind with balances and audience | `PersonalAccount` | own | V, R | first | none |
| AccountSetup | Money/Accounts/AccountSetup | wizard | xml | Add an account and choose who sees it | `PersonalAccount` | own | R, O | first | none |
| AccountDetail | Money/Accounts/AccountDetail | detail | xml | An account's entries, running balance, sharing | `PersonalAccount` | own | V, R, O | first | `PersonalAccount personalAccountId` |
| ImportStatement | Money/Accounts/ImportStatement | wizard | xml | Read a bank file, review each row, keep the good ones | `StatementImport` | own | R | first | `PersonalAccount personalAccountId` |
| ToSort | Money/ToSort | list | xml | Bank lines without an entry, entries without a category | `PaymentMethodTrans` | own | R | first | list selection |
| CheckStatement | Money/Accounts/CheckStatement | split | xml | Check an account against a statement and lock it | `BankReconciliation` | own | R | first | `PersonalAccount personalAccountId` |
| RecordSpending | Money/RecordSpending | dialog | qvue | Record spending from another app, linked to its record | `PersonalEntry` | own | R, O | next | the caller's record |
| Budget | Money/Budget | list | xml | A month's categories: planned or assigned, spent, left | `PersonalBudget` | own | V, R, O | next | `PersonalBudget`, month |
| BudgetSettings | Money/Budget/BudgetSettings | settings | xml | Method, accounts counted, who sees it | `PersonalBudget` | own | R, M | next | `PersonalBudget` |
| Planned | Money/Planned | list | xml | Bills, pay, subscriptions and planned moves | `PersonalPlan` | own | V, R | next | list find parameters |
| PlannedDetail | Money/Planned/PlannedDetail | detail | xml | One planned item, its dates and what was recorded | `PersonalPlan` | own | V, R | next | `PersonalPlan` |
| Forecast | Money/Planned/Forecast | report | xml | Expected balances for the next 30 to 180 days | service | own | V, R | next | none |
| Goals | Money/Goals | list | xml | Goals and pocket money kept inside accounts | `PersonalGoal` | own | V, R, O | next | none |
| GoalDetail | Money/Goals/GoalDetail | detail | xml | Progress, money set aside and taken out | `PersonalGoal` | own | V, R, O | next | `PersonalGoal` |
| PocketMoney | Money/PocketMoney | landing | xml | A child's own money, budget and goals | `PersonalAccount` | own | O | next | none |
| Reports | Money/Reports | landing | xml | The five reports with their questions | service | own | V, R | first | none |
| Spending | Money/Reports/Spending | report | xml | What was bought, by category, payee or person | service | own | V, R | first | parameters |
| IncomeAndSpending | Money/Reports/IncomeAndSpending | report | xml | Money earned and spent by month | service | own | V, R | first | parameters |
| CashFlow | Money/Reports/CashFlow | report | xml | What entered and left cash and bank accounts | service | own | V, R | next | parameters |
| NetWorth | Money/Reports/NetWorth | report | xml | What is owned less what is owed, over time | service | own | V, R | next | parameters |
| BudgetReport | Money/Reports/BudgetReport | report | xml | Planned against spent over months | service | own | V, R | next | parameters |
| Settings | Money/Settings | settings | xml | Default account, method, currency, books check | `PartyAcctgPreference` | own | R, M | first | none |
| Categories | Money/Settings/Categories | tree list | xml | Categories, own and household | `PersonalCategory` | own | R, M | first | none |
| Rules | Money/Settings/Rules | list | xml | What to do with a payee's text on a statement | `PersonalEntryRule` | own | R, M | first | none |

### 2.2 What is reused, and what stays out of sight

Money mounts none of BOSS's Accounting screens. They speak of organizations, GL accounts, journals and approvals, and
each of them calls `ironstone.accounting.AccessServices`, which must know nothing of a household. What is shared is
Mantle's ledger and bank services, and two BOSS shared screens.

| BOSS or Mantle piece | In Money |
| --- | --- |
| `Shared/RecordFiles`, `Shared/Chatter` | Mounted on EntryDetail, AccountDetail and GoalDetail (§3.3) |
| `Accounting/Banking/StatementImport`, `ReconciliationDetail` | The services beneath them (`review#StatementImport`, `create#Reconciliation`, `store#Reconciliation`, `finish#Reconciliation` of [ReconciliationServices.xml](../../mr-mantle/service/mantle/account/ReconciliationServices.xml)); new screens in plain words |
| `Accounting/Banking/BankRules` | Not used: `BankMatchRule` has a text to find on the line, but what it suggests is a party's payments; it fills in no payee's name or category. `PersonalEntryRule` replaces it here |
| `Accounting/Budgets/*` | Not used (§6.4) |
| `Accounting/Reports/*` | Not used: they read stored period totals of whole books, which Money does not keep for a household (§4.4) |
| `Accounting/GeneralLedger/*`, `PeriodClose/*`, `Settings/Setup` | Never shown. A household has no close, no journals, no activation and no approval steps |

### 2.3 Verified foundation

| Source | Finding and consequence |
| --- | --- |
| [LedgerServices.xml](../../mr-mantle/service/mantle/ledger/LedgerServices.xml) `init#PartyAccountingConfiguration` | Copies a source organization's preference, account assignments and mappings, creates the error journal and the fiscal periods. A person's own call needs finance administration; a Mantle service's call does not. Money's setup service can call it with a small household template. It answers at once when the organization has a preference already, so it cannot add years later. A template with the role `OrgAccountingTemplate` is offered to businesses in their set-up, so the household's has another mark |
| [SetupServices.xml](../../mr-mantle/service/mantle/ledger/SetupServices.xml), [AccountingSetup.js](../../mr-mantle/service/mantle/ledger/AccountingSetup.js) | `store#SetupRun`, `check#Readiness` and `activate#Accounting` are a business's cutover: opening trial balance, open invoices, control accounts. Not used |
| `get#OrganizationFiscalTimePeriods`, `check#NextFiscalTimePeriods` in the same file | Set-up makes the fiscal periods of this year and the next. Later ones are made when somebody asks for the current period, and never for a date more than one period before the earliest. With the guard on, `post#AcctgTrans` refuses a date without a period (`PERIOD_MISSING`) before any could be made. So Money makes the year of an entry's day itself before it posts, and each year between it and the first one there, in order (HF-03) |
| [PostingGuard.js](../../mr-mantle/service/mantle/ledger/PostingGuard.js) | Checks balance, period, currency, account and organization, but only when the organization's `postingGuardEnabled` is Y; locks are always checked. With the guard off, a posting that does not balance is saved unposted in the error journal and the caller goes on. So a household has the guard on, and Money's service still checks `isPosted`. A transaction without a source field, and every reversal, counts as manual and needs `ACCOUNTING_GL_POST` unless Mantle's own service passes `reviewed`. The organization check uses the caller's accounting scope, which in a household's request is that household alone, so it passes there and nowhere else (HF-04). Each posting writes a `PostingOperation` row (§8.2), and locks the organization and the ledger accounts it posts to |
| [AccountEntities.xml](../../mr-mantle/entity/ledger/AccountEntities.xml) | `GlAccount` belongs to the whole instance: no organization, one unique `accountCode`, a readable name. An account per household account or category would publish their names (§3.6) |
| `post#ReverseAcctgTrans` | Posts the opposite transaction, a copy of the header and lines with the original date, and links both (`reverseOfAcctgTransId`, `reversedByAcctgTransId`). It adds a message that names both transactions, which Money takes out. Posted transactions are otherwise not edited |
| [BankReconciliation.js](../../mr-mantle/service/mantle/account/BankReconciliation.js) | Statement files are staged row by row, repeats found, each new line committed in its own transaction. A bank line can match a posted ledger line that has no payment, by the bank account's GL account, side, exact amount and a window of 30 days before to 5 days after. OFX is read for the first bank statement of a file only (§5.2); there is no QIF or CAMT reader. Its commit makes bank lines and no entries, so Money commits its rows itself (§5.3). Every service of statements and checks asks for a business's accounting rights first (HF-08) |
| [PayrollOrigin.js](../../mr-mantle/service/mantle/account/PayrollOrigin.js) | The precedent for hiding part of one ledger: a mark on the row and a condition in every read. Payroll keeps one masked total so statements still add up; Money must not (§9.1) |
| [OrganizationFilters.xml](../../mr-mantle/data/15-seed-initial/OrganizationFilters.xml) | `AcctgTrans`, `PaymentMethodTrans`, `StatementImport`, `BankReconciliation` and the budgets are filtered by organization alone. Without a new rule every member of the household would find every account |
| [PartyServices.xml](../../mr-mantle/service/mantle/party/PartyServices.xml) `get#PartyInternalOrgIds` | A `PrtMember` of an organization with the role `OrgInternal` works in it. So a household member who also holds BOSS's `ACCOUNTING_VIEW` would find the household in BOSS Accounting. The core apps closed that: a business's request has no household, for an accounting administrator either (`AccountingPolicy.js`, `Currencies.js`, `PaymentTerms.js`, `ProductionCostClose.js`, `get#OrganizationRowFilter`). HF-06 has what is left |
| [BudgetAndTaxEntities.xml](../../mr-mantle/entity/other/BudgetAndTaxEntities.xml) | `Budget` is an approved business budget by GL account and fiscal period (§6.4) |

## 3. Entries

### 3.1 What an entry becomes

An entry is one `PersonalEntry` with its category lines, and exactly one posted `AcctgTrans` that stands for it in the
household's books. The entry holds what people know (who, which shop, what for, the receipt). The transaction holds
what the ledger needs. One service writes both in one transaction, so there is never one without the other.

The alternatives were read in the source and lose for these reasons:

| Approach | Why not |
| --- | --- |
| A `Payment` per entry | Its posting takes one account for the other side (`overrideTypeGlAccountId`), so no split. It needs a party for every shop. Its status change runs a dozen business rules (`PaymentGlPost`, `PaymentCreateFinAccountTx`, second-person approval, application to invoices). Left unapplied it counts as an open credit in Aging ([Aging.js](../../mr-mantle/service/mantle/ledger/Aging.js)), and it shows in every payment list |
| `FinancialAccount` and its transactions | That record is value the organization owes its owner, such as store credit. A deposit posts a liability chosen by the account's type, not by the account. No split, no category, and bank lines do not attach to it |
| `Invoice`, `Payment` and an application | The business workflow the [initial design](initial-design.md#37-money-simple-entries-over-reliable-financial-records) rules out for daily use |
| A journal entry alone (`mantle.ledger.JournalServices`) | Needs `ACCOUNTING_GL_POST`. It has no place for who, payee, category or receipt, and a correction gives it a new identity, so receipts and links would point at a reversed record |
| **An entry record over one transaction** (chosen) | The entry keeps its identity through corrections. Splits are ordinary lines. The bank matching already accepts a posted ledger line without a payment. No business record is made, so no business rule runs |

**Nothing posts twice.** An entry creates no `Payment`, `Invoice`, `FinancialAccountTrans`, asset or shipment, so none
of the automatic posting rules in [AccountingLedger.secas.xml](../../mr-mantle/service/AccountingLedger.secas.xml) has
anything to act on. The one entity ECA on `AcctgTrans` (`AcctgTransPayrollOrigin`) finds no payroll source and is kept
as it is. The entry's save carries an operation key from the form, so a second tap or a repeated request answers the
entry already made. Importing the far side of a move matches the existing entry (§5.3). A nightly check compares each
entry with its transaction (`check#PersonalBooks`, §8.3).

### 3.2 The postings

The household's books use a small chart that every household on the server shares, with plain names that say nothing
about anyone: Cash, Bank accounts, Cards, Loans, Things owned, Income, Spending, Interest and fees, Opening balances,
Corrections, Exchange differences. Each ledger line also names the personal account it belongs to
(`personalAccountId`), which is what separates one bank account from another and decides who may read the line (§4.2).

| What happened | Entry | Debit | Credit | Counts as |
| --- | --- | --- | --- | --- |
| Bought groceries with cash | Money out, 24.00 | Spending 24.00 | Cash 24.00 | Spending |
| Pay arrived in the bank | Money in, 3,000.00 | Bank accounts 3,000.00 | Income 3,000.00 | Income |
| Moved money to savings | Move, 200.00 | Bank accounts 200.00 (savings) | Bank accounts 200.00 (checking) | Neither |
| Bought fuel with a card | Money out, 60.00 | Spending 60.00 | Cards 60.00 | Spending, on the day of the purchase |
| Paid the card's bill | Move, 700.00 | Cards 700.00 | Bank accounts 700.00 | Neither: the purchases already counted |
| Returned a jacket | Money back, 45.00 | Cards 45.00 | Spending 45.00 | Less spending in the same category |
| Took out cash | Move, 100.00 | Cash 100.00 | Bank accounts 100.00 | Neither |
| Took out cash with a fee | Move, 100.00, and a line of 3.00 | Cash 100.00; Interest and fees 3.00 | Bank accounts 103.00 | Spending 3.00 |
| Bought food and a toy together | Money out, 80.00 in two lines | Spending 62.00; Spending 18.00 | Bank accounts 80.00 | Spending in two categories |
| Started to use an account with money in it | Opening balance, 1,240.00 | Bank accounts 1,240.00 | Opening balances 1,240.00 | Neither; shown by itself |
| Started to use a card with debt on it | Opening balance, 300.00 owed | Opening balances 300.00 | Cards 300.00 | Neither; shown by itself |
| The wallet holds 5.00 less than Money says | Correction, 5.00 | Corrections 5.00 | Cash 5.00 | Neither; shown by itself |
| Paid the car loan | Move, 900.00 of which 250.00 interest | Loans 650.00; Interest and fees 250.00 | Bank accounts 900.00 | Spending 250.00 |
| Bought abroad with a card in the household's currency | Money out, 54.20, note "50.00 EUR" | Spending 54.20 | Cards 54.20 | Spending of what the card charged |

Rules behind the table:

- **Date.** The transaction's date is the day the money moved, in the household's time zone. Mantle works out the book
  day in the organization's zone (`organizationZone` in
  [TimeZones.js](../../mr-mantle/service/mantle/party/TimeZones.js), the setting `OrganizationTimeZone`), so
  the household's zone is written there with its settings already. Mantle works the day out again at each read unless the
  transaction says it, so Money stores the entry's day in `accountingDate`: a household that moves to another zone keeps
  its days (HF-03). A date after today does not post: the form offers to plan it (§7.1).
- **Kinds.** Money out, Money in, Money back, Move, Opening balance and Correction are stored on the entry
  (`entryTypeEnumId`), so a report never guesses from accounts what an entry was.
- **A move** has a from account and a to account. Its lines, if any, are fees and interest on the from side: from
  amount = to amount + lines. Two entries are needed when one purchase was paid from two accounts. Money given to
  another household of the same person is Money out here and Money in there: no entry spans two sets of books.
- **Whose line.** Each line of a purchase or of income carries the account that paid or received. Each side of a move
  carries its own account, and a move's fee lines carry the from account. The lines on Opening balances and Corrections
  carry the account they are for.
- **Balance.** An account's balance is the sum of its lines on its own ledger account (`PersonalAccount.glAccountId`). All
  the lines that carry an account would add up to nothing for a purchase, whose spending line carries it too.
- **Foreign money.** An entry on an account in the household's currency posts what the bank charged; the original
  amount and currency are kept on the entry for reading. An account held in another currency is later work:
  `post#AcctgTrans` converts a whole transaction from one currency with one rate, so a move between two currencies
  cannot keep both accounts' own amounts on its lines today (HF-21).
- **Amounts** are positive on the form. The kind says the direction. A receipt with a purchase and a return on it is two
  entries.

### 3.3 Entry screens

### QuickEntry

**Layout:** task. The amount comes first, large, with the phone's number keyboard open. Three taps for a known
purchase: amount, a suggested category, Save.

**Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| Entry | new | Record one entry | see the field list | number keyboard, choice chips, camera or file for the receipt | `mantle.account.PersonalFinanceServices.record#PersonalEntry` | ezBookkeeping's mobile edit page |

Field list, in order:

| Field | Type | Rule |
| --- | --- | --- |
| Kind | toggle: Out, In, Move | Out by default. "Money back" is a switch under Out |
| Amount | decimal, accepts a sum such as `12.50+3` | Required, above zero, in the account's currency |
| Account | choice, last used first | Only accounts the person may record in; private ones carry a lock and "Only you" |
| To account | choice, for Move | A different account. Choosing one with another audience shows §4.3's sentence |
| Payee | text with suggestions | Suggestions come from entries the person can see. Choosing one fills category and account from its last entry |
| Category | chips of the six most used, then a searchable list | May be left empty; the entry then waits in To sort. Not shown for Move |
| Split | adds lines of category, amount and note | The lines must add up to the amount; the last empty one takes the rest |
| Date | date, today | Not after today |
| Who | member, the person recording | "Who spent or received it" |
| Note, tags, receipt | text, choice, files | Folded under More. Several files; a photo is stored once the entry is saved |
| Household, operation key | hidden | Validated on save (`HC-CARRY`); the key makes a retry safe |

**Actions:** Save; Save and add another, which keeps account, date and who. After Save the page says what it recorded
and the account's new balance, with Undo for ten minutes (§3.4).

**Navigation:** Quick create, the Home button, AccountDetail and a shopping trip open it. Back returns there.

**Views:** the phone shows one column; a wide screen shows the same form as a dialog 480 px wide.

**States:** no account yet: the page offers "Add your cash" with one field. No network: the form stays filled and says
that it was not saved; keeping it on the phone until there is a network is HF-17, later. **Devices:** phone first;
targets of 48 px; the receipt opens the camera. **Source:** ezBookkeeping
`src/views/mobile/transactions/EditPage.vue`; Actual `packages/desktop-client/src/components/mobile/transactions`.
**Needs:** HF-02, HF-03, HF-05, HF-07.

### Entries

**Layout:** list.

**Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| EntryFind | find | Narrow the list | text (payee, note), period, account, category, who, tag, amount range | saved finds | `find#PersonalEntries` | ReceivablesFind pattern of BOSS Accounting |
| EntryList | list | Read and change entries | date, payee, category, account, who, amount, receipt mark, lock mark | category edited in place; row selection | `find#PersonalEntries`, `store#PersonalEntryLabels` | Firefly III transaction list |
| ChangeSeveral | dialog | One change for the selected rows | category, payee, who, tags | says how many rows are locked and stay as they are | `store#PersonalEntryLabels` | Actual bulk editing |

**Actions:** Add; change category in place; select several and Change; export the list as CSV (§11). A list's sum line
counts the rows found, by kind, so a move never adds to spending.

**Navigation:** Home, every report's figure and AccountDetail link here with filters set.

**Views:** a phone shows two lines per entry: payee and amount, then category, account and day. **Needs:** HF-02,
HF-05, HF-15.

### EntryDetail

**Layout:** detail.

**Sections and tabs:** Entry; Receipt and files (`Shared/RecordFiles`); Linked to (§3.5); Comments (`Shared/Chatter`);
History.

**Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| EntryEdit | single | Correct the entry | QuickEntry's fields | a lock beside the fields a checked statement holds | `correct#PersonalEntry` | QuickEntry |
| MakeRepeating | dialog | Plan the same entry again | how often, from, until | — | `store#PersonalPlan` | GnuCash schedule from a transaction |
| MakeRule | dialog | Do the same for this payee next time | text, category, payee name | shows the last five statement lines it would have caught | `store#PersonalEntryRule` | Actual rules |

**Actions:** Save, Delete, Duplicate, Make repeating, Make a rule, Expect money back (§3.5). "Show the bookkeeping"
opens the transaction's lines in words and amounts for whoever sees every account of the entry; it is the one place
the ledger is visible, and it is read-only.

**Context passed** to the two shared screens: `recordEntity` = `mantle.account.personal.PersonalEntry`, `recordId`,
`appRoot` = the Money root. Both ask the record type's own check (HF-23), so a file or comment is read exactly as the
entry is.

**States:** an entry the person may not see answers as one that does not exist. A deleted entry opens from History
only. **Needs:** HF-02, HF-03, HF-05, HF-23.

### 3.4 Correcting, deleting and locked entries

| Change | What happens |
| --- | --- |
| Payee, note, who, tags, receipt, or a category that posts to the same ledger account | The entry changes in place and its history (`PersonalChange`, §8.1) keeps the old value, the person and the time. The transaction is untouched |
| Amount, date, account, kind, split amounts, or a category that posts elsewhere (spending to interest) | `post#ReverseAcctgTrans` reverses the old transaction, dated as the original, and a new one is posted. The entry keeps its id, receipt and links, and points at the new transaction |
| Delete, or Undo | The transaction is reversed the same way; the entry is marked Deleted and leaves lists, totals and budgets. History can restore it, which posts it again |
| Any of the last two on an entry that is in a finished statement of any of its accounts | Refused for the whole entry, since a reversal takes both sides of a move: "This entry is part of the statement of Household checking for November." What helps is an entry of its own for the difference, such as a fee on the side that is still open, or the owner reopening the latest statement (§5.4) |
| Any change by somebody who sees each account of the entry, but may not record in all of them | Not offered: "You can see this entry, but not change it." A direct request says the same |
| Any change of a move by somebody who does not see both its accounts | Not offered. In the account's list the line of such a move says the same whether or not anything was checked: "Part of this move is in an account that you do not see. Only somebody who sees both can change it." A direct request answers as for an entry that does not exist (§9.5) |
| An entry that shares its bank line with others, when it is deleted or its amount, account or direction changes | The bank line is taken off all of them and returns to To sort (§5.3) |
| A matched bank line whose amount or day no longer agrees | The change asks first, takes the match off, and the line returns to To sort. A match that still agrees moves to the new transaction's line in the same save, since a bank line names the ledger line it matches: the match is taken off, the old transaction is reversed, the new one posted, and the match made again with the new line named |

The old transaction and its reversal stay in the books and out of the lists people see: an entry's current transaction
is the one it names. Undo is the same reversal, not a deletion. A reversal gives no reason in words: the ledger keeps
the reason on the header, which whoever sees the other side of a move could find. Nothing in Money calls
`unpost#AcctgTrans` or `delete#AcctgTrans`. New lines and a new match are needed also when only the split changes, so a
split of an entry in a checked statement stays as it is, but for the categories of its lines.

### 3.5 Spending recorded from other apps, and money owed back

### RecordSpending

**Layout:** dialog, QuickEntry's component with the caller's values filled in.

**Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| Entry | new | Record what the other app knows about | payee, date, amount from the caller; account, category and split chosen here | QuickEntry's | `record#PersonalEntry` with `sourceEntityName`, `sourceRecordId` | QuickEntry |

**The hand-off.** Kitchen (a shopping trip), Home & Auto (a repair or service visit), Projects and School (a purchase)
open `Money/RecordSpending` with:

| Parameter | Meaning |
| --- | --- |
| `householdPartyId` | The household the caller's record belongs to; refused if it is not the person's |
| `recordEntity`, `recordId` | The caller's record, of a type registered in `mantle.record.RecordLinkType` that the person can see. A repair and a thing to do are their `WorkEffort`, a belonging or vehicle its `Asset`, a fuel entry its `AssetEnergyEntry`, a trip its `ShoppingTrip` |
| `payeeName`, `entryDate`, `amount`, `amountUomId` | Suggested values; the person can change each |
| `entryType` | Money out unless given; Money in for the sale of a belonging |
| `categoryHint` | `Groceries`, `HomeRepair`, `Vehicle`, `School` or `Project`; the household maps each to a category once |
| `lines` | Optional amounts per hint, for a trip with food and household supplies |

Money answers with "recorded" or "cancelled" and never with the account. The other app keeps no amount of its own as a
money record. To show what was spent it calls `get#SpendingForRecord`, for one record or a list, which answers the
entries the viewer can see with their amounts, always with the line "Counts only the accounts you can see" (§9.1). It
gives no sign that there are others, so a private purchase stays private, and a second person may record the same trip
again; the person who paid can tell them. A link never keeps, blocks or marks the other app's record: when Kitchen
removes an old trip, Money is not asked, the entry keeps its words and loses the link. When the account chosen is not
one that everybody who sees the record can see, the dialog says before saving that they will not see this entry. Without
Money's grant the button is not shown, the service answers nothing and the other app works as before. A caller's record
of a type that is not registered is refused, so each app registers its own (a fuel entry of Home & Auto included).
Opening the dialog twice for one record shows the entry that is there and asks "Add another?".

**Money owed back.** On an entry, "Expect money back" makes a planned Money back (§7.1) from a person or an
organization. When it arrives it is recorded against the same category, so the category ends at what the purchase
really cost.

**A purchase for the business.** Paying a business cost from a household account stays the household's entry, with its
receipt. The business makes its own record: an expense claim (`mantle.humanres.expense.ExpenseClaim`, through BOSS) or
a bill, entered by someone with authority there. When the business pays, the household records Money back. The two
records may be linked by someone who can open both (HF-22); each side then shows the link only to people who can open
the other. Nothing is copied by itself, no household receipt changes owner, and neither suite's reports include the
other's.

**Needs:** HF-03, HF-16; HF-22 later.

### 3.6 Categories, tags and payees

- **Categories** are `PersonalCategory` rows, in groups one level deep, of a kind: spending, income, or interest and
  fees. The kind is chosen when the category is made and stays: a refusal to change it because of an entry would tell of
  entries one cannot see. It picks the ledger account; the category itself is not a GL account. `GlAccount` is shared by
  the whole server, so a category named there would show its name to anyone who may read a chart. Totals by category
  come from the entry lines, whose sums equal the ledger's by construction and by the nightly check.
- **Household and own categories.** A member can add categories of their own, seen by nobody else. One is offered only
  on an account nobody else sees. When such an account is shared later, others read "Own category" on those entries,
  and the dialog says how many there are.
- **Renaming** changes the label everywhere, past reports included, because it is the same category. The history keeps
  the earlier names.
- **Merging** ends one category and points it at the other (`mergedIntoCategoryId`). Its entries keep the category
  they were given. Reports show them under the surviving one, with a switch "As recorded" that shows the old names.
  Nothing in a checked statement is rewritten. A merge is undone by clearing the pointer.
- **Retiring** a category offers it for nothing new and keeps it in the past.
- **Payees** are the text on the entry, with an optional link to a contact. They are not parties: a party is found by
  everyone who may search contacts, and a private entry's payee must not appear there. "Rename payee" changes the
  entries the person may change and offers a rule for future statements.
- **Tags** use `mantle.record.RecordTagDefinition` and `RecordTag`. Their names are the household's vocabulary, so the
  tag dialog says that everyone in the household can read a tag's name, though not what it is on. Today only a holder of
  BOSS's support policy may make one, five tags of customer support are offered to every organization, and a tag's row
  names its record to everybody of the organization. The other apps change this for households before Money comes:
  Projects the rule for such rows, to which Money adds its records, and Kitchen a household's own tags (HF-23).

### Categories

**Layout:** tree list. **Forms:** CategoryTree (list; group, name, kind, whose, used in how many of your entries;
`find#PersonalCategories`); CategoryEdit (dialog; name, icon, group, kind, household or only me;
`store#PersonalCategory`); Merge (dialog; from, into; states the number of the person's own entries affected;
`merge#PersonalCategory`). **Actions:** add, rename, reorder, merge, retire. Household categories need
`PERSONAL_FINANCE_MANAGE`. The kind is fixed when the category is made. **States:** setup creates about twenty
categories in six groups, all of which can be renamed. **Needs:** HF-01, HF-02.

## 4. Accounts and who sees them

### 4.1 Kinds of account

| Kind | Ledger account | Bank record beneath | Notes |
| --- | --- | --- | --- |
| Cash (wallet, jar) | Cash | none | Checked by counting (§5.4) |
| Bank (checking, savings) | Bank accounts | `PaymentMethod` of type `PmtBankAccount` and `BankAccount` | Imports and statements |
| Card | Cards | `PaymentMethod` of type `PmtOther` | Never a `CreditCard` record: `create#CreditCard` needs the card's number, which Money does not ask for or keep |
| Loan | Loans | `PaymentMethod` of type `PmtOther`, when it has statements | `later`: rate, term and a split suggested for each payment |
| Something owned | Things owned | none | `later`: a value entered by hand from time to time |

Money keeps no bank account number. It keeps the last four digits, if given, in `PersonalAccount.numberEnding`, only to
check that a statement file belongs to the account. `BankAccount` has the bank's name alone: its number fields are
audited, so a number once stored there would stay in the framework's log after it is erased (§4.5).

### 4.2 The audience of an account

Each account has one owner, a member, and one audience. The words on the screen are:

| Audience | Who sees the account, its entries, receipts and statements | Who records in it |
| --- | --- | --- |
| Only me (the default) | The owner | The owner |
| People I choose | The owner and the named members, a child included; never a guest (§9.4) | The owner, and each named person marked "can record" |
| Household money | The owner and every member who holds `PERSONAL_FINANCE_VIEW` in this household | The owner, and those who hold `PERSONAL_FINANCE_RECORD` when "members can record" is on |

The ids are those of the shared audiences ([`HC-AUDIENCE`](design-core-apps.md)). One thing differs on purpose:
elsewhere "household" means every member, children included. For money it means the adults who hold
`PERSONAL_FINANCE_VIEW`, so the form says "Everyone who sees household money (2 people)", with their names. A child
sees an account only when it names them.

One rule decides every read: **a ledger line, an entry, a bank line, a statement and a file are seen as the personal
account they belong to is seen.** It lives in one Mantle script, `service/mantle/account/PersonalFinanceScope.js`
(proposed), which answers the accounts the user may see, of the household in use alone. The people chosen are rows of the
shared `mantle.party.RecordAudienceParty`, whose permission says whether they can record (`AupEdit`), written by
[Audience.js](../../mr-mantle/service/mantle/party/Audience.js), which also ends them when someone leaves. Money's reads
do not go by `Audience.js`: it counts a child as a member, takes guests, asks no capability and lets an owner who left
read on. So the script has the rule for accounts, budgets, goals and plans itself. The owner alone changes the audience,
reopens a checked statement, closes the account and hands it over; importing, sorting and checking are for everyone who
can record in it. `PERSONAL_FINANCE_MANAGE` does none of that for an account someone else owns.

### 4.3 A move between a private and a shared account

Alex moves 500.00 from a private savings account to Household checking. It is one entry and one transaction with two
lines, each carrying its own account.

| | Alex, who sees both accounts | Another adult, who sees Household checking |
| --- | --- | --- |
| List of Household checking | Moved in from My savings, 500.00 | Moved in from a private account, 500.00, recorded by Alex |
| List of My savings | Moved out to Household checking, 500.00 | Not there |
| The entry itself | Opens, with note and files | Does not open; the line shows day, amount and who recorded it |
| Household budget | 500.00 came in from outside the budget | The same. A move the other way needs a category there, which whoever may change the budget sets there without opening the entry (§6.3) |
| Net worth | Unchanged | Rises by 500.00: the money came from an account that is not counted for this person |

Before saving, the form says what the others will see: "People who see Household checking will see 500.00 moved in
from a private account, recorded by you. They will not see its name, your note or your files." The entry can be found
only by someone who sees every account in it. The other side is served from the ledger line, which holds an amount and
a day and no words: the description of a household transaction is always "Household entry". Only somebody who sees both
accounts can change the move (§3.4).

### 4.4 Every path that could show a private account

The rule is enforced twice: in the Mantle services that answer Money, by an explicit list of accounts, and in the entity
filters, so that a path nobody thought of finds nothing. An entity filter alone is not enough, since services with
authorization disabled pass it. Money's own entities say `generic-access="none"`, as Media's do: entity REST, the data
tools, exports, imports and Assist's reading of records refuse them for everybody.

| Path | What it shows today | What changes |
| --- | --- | --- |
| Entity finds and entity REST | `AcctgTrans`, `AcctgTransEntry`, `PaymentMethodTrans`, `StatementImport`, `BankReconciliation` of the member's organizations | The new filter rules of §8.2, in both `MANTLE_USER_ORG` and `MANTLE_ACTIVE_ORG`. In `MANTLE_PRIVATE_CONTACT`, which holds an administrator (`HC-ADMINVIEW`), no finance record has a row yet: each gets one before the first household row is stored |
| `PaymentMethod` lists (party screens, BOSS pickers) | Every method the household owns, with bank name and balances | A second rule hides the methods of accounts the user may not see |
| Views that add up ledger lines (`PostedAmountSummary` and the other summaries of the ledger) | Sums over the lines the filters leave | Each view of a filtered record has an alias of the field the filter compares. Without it `MANTLE_PRIVATE_CONTACT` finds nothing, for a business either, and `MANTLE_ACTIVE_ORG`, which allows a missing alias, leaves the view unfiltered. `AcctgTransDebitCreditSummary` adds up both sides of a transaction where no filter reaches, so it leaves out a household's altogether (§8.2) |
| Entity Watch: news of changes, who has a record open, typing together | News says only that something changed and by whom, and is read again as each viewer. The two others show a name and what is being typed to everyone who has the record open | Money's screens say `viewers="false"`, which turns both off |
| BOSS Accounting opened by the same person | The household, if they hold a global accounting permission (§2.3) | Closed by the core apps: `access` in [AccountingPolicy.js](../../mr-mantle/service/mantle/ledger/AccountingPolicy.js) answers businesses alone, and refuses a household by name. In a household's request it asks scoped grants, of which a household has none for Accounting |
| Ledger reports (`LedgerReportServices`), general ledger screens, `JournalServices` | Whole books | The same: the organization is refused. Money has its own report services over listed accounts |
| Stored totals `GlAccountOrganization.postedBalance`, `GlAccountOrgTimePeriod` | Sums over every account, written with each posting when the organization's `realTimeGlSummary` is Y, and each hour by the job `recalculate_GlAccountOrgSummaries` | The household template has `realTimeGlSummary` N and the job leaves out household organizations, so no such total is ever stored. Money sums lines when asked (§8.4) |
| Universal search (`MantleAcctgTrans`) | Transactions of the user's organizations by description | HOME's search knows people, tasks, events and pages alone (`HomeSearch.js`). For a business's the description is neutral, and `financeHidden` in [SearchScope.js](../../mr-mantle/service/mantle/search/SearchScope.js), which asks about payroll alone today, hides a household transaction from everyone. Entries have no search document; Money's list searches the database under the rule |
| Datasets, Insights and data documents | No ledger dataset exists; a person who may build data documents could name the entities | The entity filters hold there too, and `generic-access="none"` keeps Money's own entities out. `get#OrganizationRowFilter` leaves households out of a business dataset already, also for a system administrator |
| Budgets | — | A budget counts only accounts that all its readers may see (§6.1) |
| Statement checking | Candidate lines of the same GL account, reversed ones and reversals included | Money looks for its own candidates among an account's entries (§5.3) and does not call Mantle's. `reconcile#PaymentMethodTrans` compares the ledger account alone, so for a household it also asks that the line's `personalAccountId` is the bank account's (HF-08) |
| Mantle's bank services, asked with the household's id alone | A list of all its bank accounts with names and balances (`find#BankAccounts`), open lines, rules, and matching over the one ledger account that all its bank accounts share | In a household they answer one payment method that a `PersonalAccount` names, never the organization; those Money does not use refuse a household's method (HF-08) |
| The payment method as a record of its own | `AcctgTrans` and `PaymentMethod` are registered record types, decided by code: who may read the bank could put comments, files, tags and followers on them | `get#RecordLinkInfo` answers no for both when they are a household's, and the rule for rows that name a private record counts a household's as records of Money; a business's stay as they are (HF-23) |
| Who was chosen for an account (`RecordAudienceParty`) | Rows by organization: every member could find that an account of somebody exists, and whom they chose | Of a record of Money, they are found as the record is |
| Files, comments, tags | Rows by organization: a find of `RecordContent` or `RecordTag` gives every member the id of a private entry with its file's name, or its tag | The record type's own check answers as the entry does, and the rows of a record of Money are found only as their record is (HF-23) |
| Which message or mail is on which record, and who follows it (`CommunicationEventRecord`, `EmailMessageRecord`, `RecordFollower`) | The first two have no rule: a find gives the id of an entry somebody commented on. The third has none for an administrator without an organization | Those of a record of Money are found by who finds the record, in all three sets (§8.2) |
| History (`moqui.entity.EntityAuditLog`) | Framework rows with the old and the new words, which no entity filter touches and an administrator reads in System | Money's words are not written there: its history is `PersonalChange` (§8.1), read after the entry's own check. The ledger's own rows there name days and amounts |
| Exports, printouts, scheduled reports | — | Made by the same services, as the person who asked. Money offers no scheduled report; one offered later must run as its recipient |
| Assist and MCP tools | What the user's screens and services answer | Nothing more: they run as the user, and a tool that reads or watches records by entity refuses `generic-access="none"`. Money registers no tool of its own that reads tables, and marks the last digits of an account's number `ai-opt-out` |
| Notifications and Today | A notice's text is stored, and phones and mail keep copies | Sent to people who see the account at that time. A notice names no payee, amount or account, and the stored ones are removed for somebody who loses access; a copy on a phone or in mail stays and says nothing |
| Error messages and the server's log | A refused posting names the transaction | Money's services log ids only, never a payee, note or amount. What a check of the books finds is told to the account's owner alone |
| A contact named as payee | `PartyRemoval.js` counts what refers to a contact somebody deletes, and a merge moves it | A link from an entry blocks nothing and is named to nobody: the entry keeps the text and loses the link |

### 4.5 Changing who sees an account

**To more people.** The dialog shows what they will gain: "Two people will see this account, its 214 entries since
January 4, 2025, and their notes and receipts." There is no "from today" setting: a balance explained by entries one
cannot see would only raise questions. The alternative offered is to start a new account and move the balance.

**To fewer people.** The dialog lists what the change undoes for them: the budgets that count the account, goals
inside it, planned items. The account leaves every shared budget, for all its months (§6.1), and its goals must be
closed or moved. The change applies at once to the whole history. People keep what they already read or exported, and
the dialog says so.

**When an owner leaves the household.** Household asks each app first
([core §4.6](design-core-apps.md#46-leaving-a-household)). Money answers with the two services of its row in `Apps.js`
(`leaving`: `find#LeavingMoney`, `settle#LeavingMoney`, HF-19):

1. Each shared account the person owns: handed to another adult who accepts it, or closed.
2. Their private accounts, which they can export (§11) until the day they leave. On that day they are closed with whatever
   balance they show, their planned items stop, and their own goals and budgets end. Nobody else gains sight of them, and
   no total ever included them for anyone else.
3. What stays of the private accounts: the entries as they are, or without what they say. Erasing clears payee, note,
   tags, files, comments and category lines, and the same words where they also are: the earlier values in the history;
   the text, check number and reference of the bank's lines; file name, warnings and staged rows of imported files; the
   names of the account, its bank, its payment method, its plans and goals; the last digits of its number; their own
   categories, budgets and rules; the titles among recently opened records; and stored notices. The amounts and days
   stay in the ledger, since a move into a shared account must keep its two sides, and nobody can open them.
4. `PERSONAL_FINANCE_MANAGE`, when they are its only holder: they name someone, or an organizer does afterwards (§1.1).

**What stays in the framework's audit log** after erasing are days, amounts and who did it, and no words: when a
statement was started, changed and finished, the balances it had before a change, the book day and the reversal of a
transaction. An audited field keeps its old value there when it is changed or cleared, and nothing can be erased from
that log. So Money writes no words and no account numbers into one: no name for a statement (`statementReference`), no
account or routing number, no reason for a reversal, and for a statement that is reopened or a bank line that is ignored
a reason from a fixed list (`noReconcileReason`). A tag's name stays too: it is the household's (§3.6).

When an organizer ends the membership without waiting for the person, accounts of household money pass to a holder of
`PERSONAL_FINANCE_MANAGE`, else to another adult who sees household money; all others are closed, and nothing is
erased. The organizer's page says this in the same words for everyone who had Money, so it does not tell whether there
were private accounts. If a person dies or cannot act, nobody inherits access through Money; see §15 for a named
stand-in.

**When the household is closed.** Household has no way to close one yet, only the day of it on the profile, and its export
is later work too ([core §15](design-core-apps.md#15-documents-imports-and-exports)). From slice 1 Money writes nothing
for a household that has that day; the rest of this paragraph comes with closing. Its books can then be read and exported
by each person as before, and take no new entry; plans stop. The household's export has the accounts of household money.
Accounts with a narrower audience are not in it: the organizer's page says that each person exports their own, and the
waiting time before deletion is for that. Deletion removes the books whole, private accounts included, with a Mantle
service of its own, since `delete#AcctgTrans` refuses a posted transaction (HF-24).

### 4.6 Account screens

### Accounts

**Layout:** list, grouped by kind. **Forms:** AccountList (list; name, audience in words, balance, set aside, last
checked day; `find#PersonalAccounts`). The foot has two sums, what is there and what is owed, under the words of §9.1.
**Actions:** Add an account; move accounts up or down (each person's own order); show closed ones. **Views:** a phone
shows name and balance, with a lock or people icon. **Needs:** HF-02, HF-05.

### AccountSetup

**Layout:** wizard of two steps, one screen each on a phone.

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| WhatIsIt | new | Name and start | kind; name; currency (household's); balance on the bank's site and its day; for a card, "what you owe" | — | `store#PersonalAccount` | Actual account creation |
| WhoSeesIt | new | Audience | Only me, People I choose, Household money; for each person, can record | the sentence of who will see what | the same call | [`HC-` audience](design-core-apps.md) |

The day of the opening balance is the account's first day: an entry before it is refused with an offer to move the
opening day back, which reverses the opening balance and posts it again. The dialog asks for the balance on the new day.
Left empty, Money works it out so that the account has the same balance as the old day begins, and again after each
entry or import before that day, until the person confirms it. An example: 1,240.00 on January 4 moves to November 1. An
older file brings in 300.00 net. The opening balance is then 940.00, and January 4 still begins with 1,240.00. When the
person gives another balance, the page says what January 4 begins with now, beside what it was. While a check of the
account is finished or under way its first day is fixed: those checks are reopened first (§5.4), and no check begins
before the opening balance is confirmed. The last digits of a bank account are asked on ImportStatement, where they are
of use, not here. **Needs:** HF-01, HF-02, HF-05.

### AccountDetail

**Layout:** detail.

**Sections and tabs:** Entries; Statements (imports and checks, with their results); Goals inside this account;
Sharing; Details.

**Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| Register | list | Entries with a running balance | date, what, category, amount, balance after, checked mark; planned items due soon above, greyed | category in place | `get#AccountRegister` | GnuCash register |
| Sharing | list and dialog | Who sees it now, since when; change it | person, can record | §4.5's sentences | `store#PersonalAccountAudience` | Sure `account_sharings` |
| CountCash | dialog | Make the wallet agree | counted amount, day, the difference | — | `record#PersonalEntry` (Correction) | Firefly III reconcile |
| Close | dialog | Stop using it | day; a remaining balance must be moved first | — | `close#PersonalAccount` | — |

**Actions:** Add an entry, Import, Check a statement, Count cash (cash only), Hand over. A named person may take
themself off an account.

**Views:** the running balance is shown for one account in date order only; a filtered list has a sum instead.

**States:** a person who can see but not record has no edit controls. The header always says who sees the account.
**Needs:** HF-02, HF-03, HF-05, HF-08.

## 5. Statements: import, sort and check

### 5.1 Three separate things

1. **Import** puts the bank's lines beside the household's entries. A line is evidence; it changes no balance.
2. **Sort** gives each line its entry: one already recorded, a new one, or a reason to ignore it.
3. **Check** compares an account with a statement's closing balance and locks what was checked.

The first two can happen together in one sitting. The third is optional, and Money works without it.

### 5.2 Files

| Format | Today in Mantle | Needed |
| --- | --- | --- |
| OFX and QFX, bank statements | Read (`SifOfx`), the first account of a file alone | HF-09, below |
| OFX and QFX, card statements | Not read: the reader looks only for bank statement messages | HF-09: a card's account has a number and no bank id |
| CSV | Read (`SifCsv`) with a column mapping | The mapping is remembered per account; a column for payee |
| CAMT.053 | Not read | HF-09 |
| QIF | Not read | HF-09. The date order is asked, since the file does not say it. Its category names are shown as a hint and create nothing |

What the readers must get right (HF-09), each found in Mantle's reader or in the references':

- **An account without a number.** Mantle's OFX reader refuses a file when the bank id or the number is not stored. A
  household stores neither, so for a household alone they are not compared; the last digits are, when they are there,
  and a file with others is refused. For a business the number stays required.
- **Several accounts in one file.** The person is shown the last digits and picks one; the others are never skipped
  silently. A business gets the account with its number, and today gets the first.
- **An OFX 1 file with an empty element** (`<MEMO>` with nothing after it) loses the rows after it today.
- **The day.** A time without a zone is read as UTC today, so midnight becomes the day before in America. Without a zone
  the day is the one the bank wrote. Offsets with half hours are read.
- **Words** in Windows-1252 or ISO-8859-1, which the file's header names, not UTF-8 alone. It is decided where the file
  becomes text, before a reader has it.
- **Ids** longer than 60 characters, now refused, are kept as a hash.
- **CAMT.053.** Only booked entries count (`BOOK`); one still pending is left out and counted. The direction of a reversal
  is the one the entry says, not turned again. A batch is one row, its total, with its parts as proposed split lines when
  each has an amount in the account's currency and they add up. The bank's reference may repeat, so the key has day and
  amount too.
- **QIF.** Years after an apostrophe and days padded with a space; several accounts in one file; split lines, as a
  proposed split; `[Account]` as a category is a move; an opening balance record is offered as the account's and is no
  entry. Investment sections are not read.

BOSS uses the same readers, so a business gets the written day, the rows after an empty element and the right account of a
file too. A line it has already is still known by the bank's id, whatever its day.

The existing limits stay: 10 MB and 5,000 rows a file. The staged rows are kept in `StatementImport` with the file's
name and what became of each. The file itself is kept only if the person ticks "Keep the file".

### 5.3 What is proposed for a row

Each row of the preview has one proposal, which the person can change. They are tried in this order:

| Proposal | When | On commit |
| --- | --- | --- |
| Already imported | The same bank line is on the account: its bank id, or the hash of its values when the file has no ids | Nothing |
| Looks the same | An imported or hand-ticked line of the account has the same day and amount and came from another kind of file | Skipped unless the person says it is another one |
| Matches your entry | An entry of this account has the same amount and direction, no bank line on this account yet (below), and a day from 30 days before to 5 days after the row. The nearest day wins; two equally near are both offered and none is chosen | The line is matched to the entry. The entry keeps its payee, category and note; its day changes to the bank's day only if the person ticks that, which is not offered on a move whose other side they do not see |
| Other side of a move | A move into or out of this account waits for its line, also one whose other side the person cannot see (§4.3); or another account the person can see has an unmatched line with the opposite amount within 5 days | Matched to that move, or one move is made for both lines |
| Planned | A planned item of this account is due within 5 days and the amount is in its range | The entry is recorded from the plan and matched |
| New entry | None of the above. A rule (§5.5) fills payee and category; the payee's last category is offered otherwise | One entry is made and matched. Without a category it waits in To sort |
| Cannot be read | No day, no amount, another currency | Kept with its reason in the results, and downloadable |

A match with a line of an account the person cannot see is never offered, and nothing says that one might exist.

**One line over several entries.** The person can pick two or more entries of the account, in the line's direction, that
add up to it exactly: for a line of 503.00 a move of 500.00 and its fee of 3.00. Mantle's bank line names one ledger
line, and its `noReconcile` is meant for a line that stands for several. So Money keeps which entries they are in
`PersonalBankLineEntry` and sets that mark with the reason "Several entries". The line counts once, with the bank's
amount. To ignore the bank's line and tick the entries by hand instead would not do: a check needs each bank line of its
days and adds up all of them, so 503.00 would count twice.

An entry's bank line on an account is the line that names its ledger line, or the one that has it in
`PersonalBankLineEntry`. One function answers this for the lock of §3.4, the proposals, the ticks and the check, and an
entry has at most one for each account. When an entry of such a set is deleted, or its amount, account or direction
changes, the whole set is taken off with `unreconcile#PaymentMethodTrans` and the line returns to To sort. Another change
keeps it. Choosing several entries takes away the lines that were made for them by hand, with their ticks. An entry whose
hand-made line is in a finished statement has its line, and is not offered.

**One row, one transaction.** Each row commits by itself: the bank line, its entry and the posting stand or fall
together. `commit#StatementImport` does not do that, since it makes bank lines alone, so `commit#StatementEntries` takes
its place and marks the import as it does; an import whose commit broke off can be taken up again. A row that fails is
reported with its reason and the others stay. Importing the same file again adds
nothing. An entry that is deleted leaves its bank line unmatched, so a later import does not bring it back.

### ImportStatement

**Layout:** wizard.

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| ChooseFile | new | Account and file | account; file; keep the file | format found from the content | `review#StatementImport` | BOSS StatementImport StatementFile |
| Columns | new, CSV and QIF only | Say what each column is | date and its order, amount or two columns, payee, note, reference, "amounts are reversed" | first five rows shown as they will be read | `preview#CsvStatement` | Actual CSV import |
| Preview | list, editable rows | Agree or change each proposal | day, text, amount, proposal, payee, category | group by proposal; accept all of a group | `propose#StatementEntries` | GnuCash main matcher |
| Results | display | What happened | recorded, matched, skipped, failed with reasons | download of failed rows | `commit#StatementEntries` | BOSS ImportResults |

**Actions:** Accept and import; Leave for later, which keeps the staged import. **States:** a file whose account number
does not end in the account's digits is refused; an account without digits offers to keep the file's last four. A bank
or card file that ends with a balance offers CheckStatement next. **Devices:** works on a phone, one row at a time;
meant for a wide screen. **Needs:** HF-08, HF-09, HF-10, HF-13.

### ToSort

**Layout:** list; on a phone one item at a time with large category chips and Skip.

**Forms:** Waiting (list; day, text, amount, account, what is missing; `find#EntriesToSort`), with the actions Give a
category, Match (with one entry or several), Make an entry, It is a move, and Ignore with a reason from a list: not an
entry of ours, already recorded another way, taken back by the bank (`noReconcile#PaymentMethodTrans` beneath).
**Needs:** HF-08, HF-10.

### 5.4 Checking an account

### CheckStatement

**Layout:** split on a wide screen, two steps on a phone.

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| StatementHead | new | Say what the paper says | last day; closing balance; for a card, "what you owed" | the opening balance comes from the last check; the first time it is the account's opening balance, which is then not a line to tick | `create#Reconciliation` | GnuCash reconcile window |
| Tick | list | Tick what is on the statement | day, payee, amount, tick | imported lines are ticked already; "Still to explain: 12.40" stays in view | `tick#StatementEntry` | Actual reconciliation |
| Finish | dialog | Lock it | the difference must be 0.00, and every bank line of the period has its entry or a reason to ignore it; Money's own balance beside the closing balance | names the lines still open, and what the two balances differ by | `finish#Reconciliation` | BOSS FinishStatement |

Mantle's statements follow one another without a gap, and each begins on the day after the last one. So the first begins
on the account's first day, and a statement that was skipped is covered by the next.

**Does Money agree too?** Mantle's check adds up the bank's lines alone, so a line that was ignored lets it finish while
Money's balance is another. The page therefore shows, beside the closing balance, the account's balance at the end of
the last day. The opening balance always counts. Left out are the other entries up to the last day that are on no
statement, or only on a later one. Added are entries of later days that are on this one. A difference is shown with what
it can come from, and the person may still finish. An entry added later on a day of a finished statement asks first:
"You checked these days. Is this entry missing on the statement?"

An entry ticked by hand gets a bank line made by hand (`create#PaymentMethodTrans`), so Mantle's one checking engine
serves accounts with and without imports. Its day is the entry's, or the statement's first day for an older entry that the
bank booked later, since a statement clears lines of its own days only. When an import later brings the same line, "Looks
the same" finds it and the bank's line takes the place of the hand-made one, unless its statement is finished.

**Actions:** Add a missing entry without leaving the page; "I cannot find it", which records a Correction for the
difference after showing the amount and asking for a note; Leave and go on later. **After finishing**, the day, amount
and account of each ticked entry are locked (§3.4). The owner can reopen the latest finished statement of an account,
with a reason; earlier ones only in turn. For a household the reason comes from a fixed list, since words kept with a
statement could stay in the audit log (§4.5): an entry was wrong, a line was ticked by mistake, the statement was typed
wrong, something else. Mantle has no service for that today (HF-11).

**Cash** has no statement. Count cash records the difference as a Correction and locks nothing.

**Needs:** HF-08, HF-11.

### 5.5 What a rule does

### Rules

**Layout:** list. **Forms:** RuleList (list; "When the text contains", account or all of mine, money out or in, amount
range, then payee, category, tags; how often it was used; `find#PersonalEntryRules`); RuleEdit (dialog; the same;
`store#PersonalEntryRule`); Try (dialog; the statement lines of the last 90 days it would catch).

A rule belongs to a person and works on accounts they may record in, or to the household and works on household
accounts. The first that fits, in their order, is used. A rule fills in a proposal and changes no entry that is there.
**Needs:** HF-10.

## 6. Budgets

### 6.1 What a budget counts

A budget has a name, readers, a method, a first month and a list of accounts. The household has one shared budget to
start with, and a member can keep budgets of their own over their own accounts.

**Every reader of a budget may see every account it counts.** The service refuses anything else. So a budget's figures
are the same for all its readers, are never partial, and say nothing about a private account. The alternative, a
shared budget that adds up what each viewer may see, gives two people two different figures for "left", and one
person's recalculation can store them for both. Sure had to work around that. The household's budget is read by everyone
with `PERSONAL_FINANCE_VIEW`, so it counts only accounts of household money, never one shared with chosen people:
somebody given Money next year must see all of it too.

- An account is in a budget for all its months from the first. When its audience narrows it leaves the budget for all
  months, and the budget's page says "An account left this budget on December 3; all months were counted again." Moves
  between it and the other accounts then come in or go out, and one that went out has no category yet.
- Cash, bank and card accounts that the readers share are in by default. A card and the accounts that pay it belong in
  the same budget; the settings page says so when only one of them is.
- A move between two accounts of the budget is not in it. A move to an account outside it is money leaving, and one
  from outside is money coming in (§4.3).
- Spending from a private account in a household category such as Groceries is not in the shared budget. The page's
  foot says "Counts the accounts listed in the settings", with a link.

### 6.2 Monthly amounts (the default)

Each category has an amount for the month, and the page shows planned, spent and left.

```
spent(c, m) = money out + fees and interest of moves - money back, category c, budget accounts, days of month m
left(c, m)  = brought(c, m) + planned(c, m) - spent(c, m)
brought(c, m) = left(c, m-1) when the category carries over, else 0
```

Carry-over is a switch per category: off, only what is left, or also what was overspent. A new month starts with last
month's amounts. Income has an expected amount beside what arrived. Entries without a category have a row of their
own. Money moved out of the budget's accounts is a line under the table and not spending, by the category it was given
(§6.3) when it has one. Nothing requires the planned amounts to match the income; the page shows the difference and leaves
it there.

**These figures agree with the ledger too.** For each month:

`income + moves in + opening balances + corrections − spent − moves out = the change of the budget's accounts' balances`

where spent has "No category yet". The nightly check tests it for each month of a budget with this method (§8.3).

### 6.3 Envelopes

Every bit of money in the budget's accounts has a job, or waits in **To be assigned**.

```
in(m)       = income + moves in from outside + corrections + opening balances, all of month m
spent(c, m) = as in §6.2, + moves out of the budget given category c
left(c, m)  = brought(c, m) + assigned(c, m) - spent(c, m)
brought(c, m) = left(c, m-1) when it is not below zero, or when the category keeps its debt; else 0
to assign(m) = to assign(m-1) + in(m) - assigned in m - overspending of m-1 that was not kept
to assign(before the first month) = the accounts' balances as the first month begins, cards below zero, less what goals hold then
```

`assigned` is what people assigned, and what was taken from goals for purchases of that month and category (§7.2). A
goal's own `assigned` is the sum of its moves of the month, so taking 100.00 from a goal for a purchase leaves To be
assigned as it was.

Corrections count with their sign, and an opening balance of a card or loan is below zero. "As the first month begins" is
before anything of its first day: an opening balance dated on that day is in `in(m)`, and so is no part of the start. What
goals hold in these accounts then is their `left` at the start. A category merged into another is counted as that one in
every month, so the overspending of the two is worked out together. Actual counts in the same way, and besides lets a
person hold money for next month, which here is to leave it in To be assigned.

**The figures must agree with the ledger.** At the end of every month:

`balances of the budget's accounts = to assign + the sum of left over all categories`, "No category yet" and goals
included.

The nightly check (§8.3) tests it, and the budget page shows both sides under "Does this add up?".

| Case | What happens |
| --- | --- |
| Overspending | Left goes below zero, in red. The person can move money from another category. What is still below zero at the end of the month is taken from next month's To be assigned, unless the category keeps its debt |
| Assigning more than there is | To be assigned goes below zero, in red, and says how much to take back. It is not refused: pay may be recorded tomorrow |
| Card purchase | Spent on the day of purchase, from its category, like cash. The card's balance goes down by the same amount, so the check holds. The repayment is a move inside the budget and changes no category |
| A card that already had debt | The debt lowers To be assigned at the start. The setup offers to put it in a category "Old balance" that keeps its debt, so it can be paid off over months |
| A move to an account outside | Needs a category, for example "Personal money" or "Loan payment". It is given on the budget's page, since a move has none and the budget's other readers may not open the entry: `PersonalBudgetMove` keeps it for this budget, and it goes along when the move is corrected. Until then it is in "No category yet". A loan payment of 900.00 with 250.00 interest spends 650.00 from that category and 250.00 from the category of its interest line |
| Entries without a category | Counted in "No category yet", so To be assigned is not wrong while things wait to be sorted |
| A refund for an earlier month | Counts in the month it arrives |
| Money back expected | Not counted until it arrives |

A worked month, which is also an acceptance scenario. Household checking starts December with 2,000.00, the card with
300.00 owed, the wallet with 50.00: 1,750.00 to assign. Pay of 3,000.00 arrives and 500.00 comes from a private
account.

| Category | Assigned | Spent | Left | Entries |
| --- | --- | --- | --- | --- |
| Rent | 1,200.00 | 1,200.00 | 0.00 | from checking |
| Groceries | 500.00 | 430.00 | 70.00 | 420.00 on the card, 30.00 cash, 20.00 back on the card |
| Fuel | 150.00 | 160.00 | −10.00 | on the card |
| Personal money | 100.00 | 100.00 | 0.00 | moved to a private account |
| Holidays | 400.00 | 0.00 | 400.00 | — |
| Total | 2,350.00 | 1,890.00 | 460.00 | |

The card's bill of 700.00 is paid from checking. To be assigned: 1,750 + 3,000 + 500 − 2,350 = 2,900.00. Balances:
checking 3,500.00, card −160.00, wallet 20.00, together 3,360.00 = 2,900.00 + 460.00. In January the 10.00 for fuel is
taken from To be assigned, which starts at 2,890.00. With monthly amounts the same entries show spending of 1,790.00
(rent, groceries and fuel) and income of 3,000.00; the moves of 500.00 and 100.00 are in neither.

### 6.4 Why not Mantle's Budget

`mantle.other.budget.Budget` belongs to an organization and one of its fiscal periods, with amounts by GL account and
sub period. Someone with `BUDGET_APPROVE` approves it, and each later change is a revision with a reason, a stored PDF
and, for a raise, another approval. It holds no category, account list, audience, carry-over or assigned money. Using it
would mean a GL account for each category (§3.6) and an approval to move 20.00 to Groceries. So Money has budget records
of its own (§8.1), which hold only what a person decides: amounts, switches and accounts. The rest is computed.

### 6.5 Changing the method

The household chooses the method for its shared budget; each own budget has its own. A change takes effect from a
month, this one or the next, and is kept with its date and who made it.

- **To envelopes.** To be assigned starts from the accounts' balances on the first day of that month, less what goals
  hold. The month's planned amounts are offered as the first assignments. What was carried over by category is offered
  as an assignment too, and ends as a carry-over, so it is not counted twice.
- **To monthly amounts.** The assigned amounts become the planned ones. What is left in a category is carried over if
  its switch is on. To be assigned is no longer shown; the money is where it was, in the accounts.
- Earlier months keep the method they had. No entry changes in either direction.

### Budget

**Layout:** list, one row per category under its group; the month with arrows at the top.

**Forms:**

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| Month | list, editable rows | Plan or assign, and see what is left | category, planned or assigned, spent, left, bar | amount edited in place; To be assigned stays in view | `get#BudgetMonth`, `store#BudgetAmount` | Actual budget table |
| MoveMoney | dialog, envelopes | Cover overspending | from, to, amount | — | `move#BudgetAmount` | Actual cover overspending |
| FillMonth | dialog | Start a month | last month's amounts, the average of three months, planned bills | shows the result first | `fill#BudgetMonth` | Firefly III auto budgets |

**Actions:** open a category's entries of the month; carry over; the readers and accounts under Settings. **Views:** a
phone shows category, bar and left; a tap opens the amounts. **States:** no budget yet: "Start with what you spent
last month". **Needs:** HF-05, HF-12.

### BudgetSettings

**Layout:** settings. **Forms:** What it counts (accounts, limited to those all readers see); Who sees it; Method,
with §6.5's preview; First month. The shared budget needs `PERSONAL_FINANCE_MANAGE`, an own budget its owner.
**Needs:** HF-12.

## 7. Planned money, goals and pocket money

### 7.1 Planned money

A `PersonalPlan` is something expected: a bill, pay, a subscription, a planned move, money owed back. It is once or
repeating, and has an account, payee, category lines, and an amount: exact, about, or a range. It posts nothing and
counts in no report of what happened. A date of the plan ends in one of three ways: Recorded (an entry exists),
Skipped, or still open.

- **Dates** follow an iCalendar repeat rule, as `WorkEffortRecurrence.rrule` does, expanded by the framework. Only
  dates that were recorded, skipped or changed are stored (`PersonalPlanDate`), so changing the rule moves the open
  ones and leaves the past alone. A date on a weekend can move to the workday before or after.
- **Recording** opens QuickEntry filled in, or an import matches it (§5.3). "Record by itself on the day" is a switch
  for things that surely happen, such as a standing order; the entry says it was recorded that way. Recording never
  pays anybody. The page says "Money does not make payments".
- **Late** is a planned date with no entry after its day. It stays in Today until recorded or skipped.
- **A changed price.** When a recorded amount differs from the plan's exact amount, the plan asks whether the new
  amount holds from now on, and shows the earlier one.
- **Subscriptions** are plans with that mark, a cost per year, a renewal, and a last day to cancel with its own
  reminder.
- **Suggestions.** After an import, a payee seen three times at a steady interval is offered once as a plan. "No" is
  remembered.
- **Forecast.** For each account: today's balance, then the open dates in order, a bill at the top of its range and
  income at the bottom. It shows the lowest day and names the plans that lead to it. It is always headed "Expected,
  not what happened".

### Planned

**Layout:** list, with a calendar view. **Forms:** Upcoming (list; due day, payee, amount, account, who sees to it,
state; row actions Record, Skip; `find#PlannedDates`); PlanFind (find; kind, account, person); Subscriptions (a saved
view with cost per month and year). **States:** late items first. **Devices:** Record is one tap when the amount is
exact. **Needs:** HF-13.

### PlannedDetail

**Layout:** detail. **Forms:** PlanEdit (single; QuickEntry's fields, amount as exact, about or range, repeat, first
and last day, remind how many days before, who sees to it, record by itself, subscription, cancel by;
`store#PersonalPlan`); Dates (list; past and next, each with its entry). **Actions:** stop, skip the next one, copy.
**Needs:** HF-13.

### Forecast

**Layout:** report. **Forms:** Horizon (find; 30, 90 or 180 days; accounts); a line chart per account and the list of
dates. "What if" changes are not kept. **Needs:** HF-13, HF-15.

### 7.2 Goals

A goal is a name, an amount, maybe a day, and one or more accounts that hold the money. Setting money aside makes a
dated `PersonalGoalMove` inside an account. It posts nothing, since no money moved: the account shows "1,500.00, of
which 620.00 set aside, 880.00 free".

- What is set aside in an account may not exceed its balance when it is set aside. If the balance falls below it
  later, the goal shows "short by 40.00" and nothing is changed by itself.
- A goal's readers include everyone who sees the account it uses, because the account's "free" figure would give it
  away otherwise. A private goal needs a private account. A goal can have more readers than its account; those see the
  goal and not the account.
- In an envelope budget that counts the account, each goal is a row in the group Goals: setting aside is its assigned
  amount and taking out returns the money to To be assigned. There is one record of it, whichever page it is done on.
- Spending a goal: the purchase is an ordinary entry, and QuickEntry offers "Take it from: Bicycles". In an envelope
  budget the purchase's category does not go below zero by it: what was taken from the goal counts as assigned to the
  purchase's categories, in the purchase's month. It is not stored as an assignment. It is counted from the goal's move
  that names the entry, while the entry is recorded, in each envelope budget that counts both the goal's account and the
  purchase's. With a split it fills the lines in their order, each up to its amount. The page shows it apart: "100.00 from
  Bicycles".
- The goal's move names the entry (`personalEntryId`). When the entry is deleted, corrected or restored, the opposite move
  or a new one is made in the same save, on the entry's day. Nothing else has to be undone, and a changed category takes
  what was counted along. A goal that was closed since
  takes nothing back: the money is free. The list of a goal's moves shows the entry only to who sees it.

### Goals and GoalDetail

**Layout:** list and detail. **Forms:** GoalCards (list; name, bar, amount, per month to reach it by the day);
GoalEdit (dialog; name, picture, amount, day, accounts, readers; `store#PersonalGoal`); MoveIn and TakeOut (dialog;
account, amount; `move#PersonalGoal`); Moves (list). **Actions:** reached, close (returns what is set aside).
**Needs:** HF-14.

### 7.3 Pocket money and a child's own account

| Way | What it is | Suits |
| --- | --- | --- |
| Their own account | A Cash or Bank account owned by the child, or by an adult who shares it with the child, who can record in it | A child with a money box or a bank account |
| Kept by a parent | A goal of the kind "Pocket money" inside an adult's account, with the child as reader and no target needed | Money that stays in the parent's account |

**Pocket money or an allowance is a decision of an adult, each time or by a plan.** An adult gives it on GoalDetail or
AccountDetail, or makes a plan "Give 5.00 to Ada every Saturday". The first way is a move from the adult's account to
the child's; the second sets money aside. A plan of the second kind may record itself; the first waits for a tap,
because real coins change hands. Finishing or missing a chore changes nothing in Money, and Chores shows no amounts.
An adult who wants to pay for a job records it as such.

**When the child spends** from their own account, the child records it. When a parent pays from the parent's account
for something out of kept pocket money, the parent's entry offers "Take it from: Ada's pocket money".

### PocketMoney

**Layout:** landing for the child: how much there is, what it is for, the last things recorded. **Forms:** MyMoney
(display; accounts and pocket money, each with "Who can see this: you, Mum, Dad"); Spend (QuickEntry with amount, what
for, category); MyGoals (cards; make a goal, move money to it); MyBudget (list; own categories and amounts, §6.2).
**States:** friendly empty steps; no streaks, scores or comparisons with others. **Devices:** phone and tablet, large
targets, category pictures with words. **Needs:** HF-05, HF-07, HF-14.

### 7.4 Home and reports

### Home

**Layout:** landing. Accounts one may see with balances; due and late planned money; To sort; this month's budget in
one bar; goals; the last five entries; Add as the main button. A section with nothing in it is left out. **Needs:**
HF-03, HF-13.

### The reports

**Layout:** report, each with period, accounts, person and compare-with parameters, a chart, a table whose figures
open Entries with the same filter, and one sentence that says what it counts. That sentence is fixed text of the
report.

| Report | Counts | Leaves out |
| --- | --- | --- |
| Spending | Money out less money back, fees and interest, on the day of purchase, cards included | Moves, card repayments, opening balances, corrections, planned money |
| Income and spending | The same, beside Money in, by month | The same. Corrections are a line of their own below |
| Cash flow | Every change of cash and bank accounts: income, purchases from them, card and loan repayments, moves to and from other accounts, corrections | Card purchases. It says "Your card purchases of 560.00 are in Spending; here you see the 700.00 you paid to the card" |
| Net worth | Balances of the accounts at each month's end: owned less owed | Money set aside is part of its account and is not counted again. Business books, always |
| Budget report | Planned or assigned, spent and left by month and category, for one budget | Everything outside that budget's accounts |

Every report ends with "Counts only the accounts you can see" (§9.1). Reports of earlier months are computed again
when opened: an entry recorded late changes them, and each report shows the day it was made. Fiscal periods play no
part.

**Needs:** HF-15.

### Settings and Setup

**Setup** is one page for whoever holds `PERSONAL_FINANCE_MANAGE`: the household's currency, and whether to start with
the suggested categories. It calls `setup#HouseholdBooks` (§8.3). The currency is fixed once an entry exists. If
nobody has set it up, others see who can. **Settings** has one's own defaults (account, category order), the
household's shared budget and categories, and "Check the books", which runs the nightly check for one's own accounts and
answers in one sentence. There is no period to close and no year-end step: a year simply goes on. **Needs:** HF-01, HF-03.

## 8. Records and rules

### 8.1 Records

Used as they are: `mantle.ledger.config.PartyAcctgPreference`, `mantle.ledger.account.GlAccountOrganization`,
`mantle.account.method.PaymentMethod`, `BankAccount`, `PaymentMethodTrans`, `StatementImport`, `BankReconciliation`
and `BankReconciliationLine`, `mantle.record.RecordContent`, `RecordTag` and `RecordTagDefinition`.

Extended (proposed): `mantle.ledger.transaction.AcctgTrans` gains `personalEntryId`, and
`mantle.ledger.transaction.AcctgTransEntry` gains `personalAccountId`, both create-only, plus a transaction type
"Household entry".

New in `mantle.account.personal`. Each has `organizationPartyId` (the household), create-only.

| Entity | Key and fields that matter | History |
| --- | --- | --- |
| `PersonalAccount` | `personalAccountId`; `ownerPartyId`, `accountName`, `kindEnumId`, `glAccountId`, `currencyUomId`, `paymentMethodId`, `numberEnding`, `openedDate`, `keptDay` and `keptBalance` (while the opening balance is worked out, §4.6), `closedDate`, `audienceEnumId`, `membersCanRecord` | Owner, audience and name in `PersonalChange` |
| `PersonalEntry` | `personalEntryId`; `entryTypeEnumId`, `statusId`, `entryDate`, `accountId`, `toAccountId`, `amount`, `toAmount`, `originalAmount`, `originalCurrencyUomId`, `payeeName`, `payeePartyId`, `whoPartyId`, `note`, `acctgTransId`, `personalPlanId` and its date, `operationKey` (unique with the household), `recordedByUserId` | Every changed field in `PersonalChange`; earlier transactions stay linked by `AcctgTrans.personalEntryId` |
| `PersonalEntryLine` | `personalEntryId`, `lineSeqId`; `personalCategoryId`, `amount`, `note` | Category in `PersonalChange` |
| `PersonalEntryRecord` | `personalEntryId`, `recordEntityName`, `recordId`; who linked it | Dated |
| `PersonalCategory` | `personalCategoryId`; `ownerPartyId` (empty for the household's), `parentCategoryId`, `kindEnumId`, `categoryName`, `icon`, `sequenceNum`, `mergedIntoCategoryId`, `retiredDate` | Name and merge in `PersonalChange` |
| `PersonalBankLineEntry` | `paymentMethodId`, `fitId`, `personalEntryId`; `personalAccountId`, who; a unique index on `personalAccountId` and `personalEntryId` | One bank line over several entries (§5.3) |
| `PersonalEntryRule` | `personalEntryRuleId`; owner, account, text, direction, amount range, payee, category, tags, `sequenceNum` | — |
| `PersonalPlan`, `PersonalPlanDate` | Plan: kind, account, payee, lines, amount kind and range, `rrule`, first and last day, `recordItself`, `isSubscription`, `cancelByDate`, `whoPartyId`. Date: plan and its original day; moved day, amount, state, `personalEntryId` | Amount changes kept with their day |
| `PersonalGoal`, `PersonalGoalMove` | Goal: name, kind (goal, pocket money), amount, day, owner, audience. Move: goal, account, day, signed amount, who, and the `personalEntryId` of a purchase taken from it | Moves are never changed; a wrong one gets an opposite one |
| `PersonalBudget`, `PersonalBudgetAccount` | Name, owner (empty for the household's), first month, audience; the accounts | Audience and accounts in `PersonalChange` |
| `PersonalBudgetMethod` | `personalBudgetId`, `fromMonth`; method, who | One row per change |
| `PersonalBudgetAmount` | `personalBudgetId`, `month`, `personalCategoryId`; `amount`, carry-over choice of that month | Amount in `PersonalChange` |
| `PersonalBudgetMove` | `personalBudgetId`, `acctgTransId`, `acctgTransEntrySeqId`; `personalCategoryId`, who, when | Category in `PersonalChange` |
| `PersonalChange` | The record's entity and id, field, old and new value, who, when | Read after the record's own check. Not the framework's audit log, which an administrator reads raw and from which nothing can be erased (§4.5) |

The people chosen for an account, a goal or a budget are rows of the shared `mantle.party.RecordAudienceParty`, dated and
never deleted; on an account its permission is "can record". All of these entities say `generic-access="none"`. States of
an entry: Recorded and Deleted, each way allowed. "Checked" is not a state but a fact of its bank line, per account. An
entry that is only expected is a plan, never an entry in a draft state.

### 8.2 Organization filter rules

Mantle requires a rule for each entity, and holds writes as it holds finds. `visible` is the list of
`PersonalFinanceScope.js` (§4.2), empty for whoever has no capability. In a household's request a finance record is found
only by an account in `visible`, so one that names no account is found by nobody there. In a business's request the rules
are today's, and with no household on the server there is no condition at all. The rows are in a file of `data/10-seed`.

| Entity | Rule for finds |
| --- | --- |
| `PersonalAccount` | The household is one of the user's, and the account is in `visible` |
| `PersonalEntry` | The account is in `visible`, and so is the second one or there is none |
| `PersonalEntryLine`, `PersonalEntryRecord`, `PersonalPlanDate`, `PersonalGoalMove`, `PersonalBudgetMethod`, `PersonalBudgetAccount`, `PersonalBudgetAmount`, `PersonalBudgetMove` | `filter-through="all"` to their parent |
| `PersonalBankLineEntry` | The account is in `visible` |
| `PersonalPlan` | As `PersonalEntry` |
| `PersonalGoal`, `PersonalBudget` | The owner, a named person, or the household's readers |
| `PersonalCategory`, `PersonalEntryRule` | The household's, and the user's own |
| `PersonalChange` | Nobody by a find; Money's services read it |
| `AcctgTrans` | Today's rule, and in a household's request a line whose account is in `visible` (an `_exists` map) |
| `AcctgTransEntry` | Its mark through `AcctgTrans` as today, and beside it a `someRecordsOnly` rule: in a household's request a `personalAccountId` in `visible` |
| `PaymentMethod`, `PaymentMethodTrans`, `StatementImport`, `BankReconciliation` | Today's rule, and in a household's request the payment method of an account in `visible` |
| `RecordContent`, `RecordTag`, `CommunicationEventRecord`, `EmailMessageRecord`, `RecordFollower`, and the comments and notes on a record | Today's rule, or none, and those of a record of Money are found by who finds the record: the rule that Projects builds (`PrivateRecords.js`, [its contract](impl-projects.md#rows-that-name-a-private-record)), with Money's records added |
| `RecordAudienceParty` | The same rule, which Kitchen widens to the rows of chosen people |
| `AcctgTransDebitCreditSummary`, a view | A row that names the view leaves out a household's transactions, in all three sets. It adds up both sides of a transaction in two summaries that no filter reaches |
| `GlAccountOrgTimePeriod` | Unchanged; household organizations have no rows (§4.4) |
| `PostingOperation`, `JournalPreview` | Today's rule, without household organizations: a posting operation keeps its result, and nobody needs it here |

In the rule for rows that name a record, a household's `AcctgTrans` and `PaymentMethod` count as records of Money. For
these two it holds a household's alone: rows that name a business's stay as today (HF-23).

In `MANTLE_PRIVATE_CONTACT` each of these, and `GlJournal`, `GlAccountOrganization`, `TimePeriod` and
`PartyAcctgPreference`, has the row that keeps a household's out of a business's request, an administrator's too (that
of `TimePeriod` comes with School's years). Each view of such a record gets the alias that its row compares, with
`default-select="false"`: an alias that is selected by itself would split a business's sums by transaction.

There is no `writeMap`. A transaction's header is written before its lines, so no rule by its lines could let it in.
Money's services check first and then write with authorization off for the whole of the work
(`ec.artifactExecution.disableAuthz()`, as `HouseholdTasks.js` does), since turning it off for one call does not hold for
the services beneath it.

### 8.3 Services

All are in `mantle.account.PersonalFinanceServices`, need a signed-in user, are not remote, and take the household.
Screens reach them through `ironstone.home.MoneyServices`, which adds only what a page needs.

| Service | Does |
| --- | --- |
| `setup#HouseholdBooks` | For an `OrgHousehold` organization with no preference: calls `init#PartyAccountingConfiguration` with the household template, the currency and the posting guard on, and makes the categories. Safe to call twice. Money's page calls it, not the shell's call at first turning on ([core §3.5](design-core-apps.md)), since the currency is asked |
| `store#PersonalAccount`, `store#PersonalAccountAudience`, `handOver#PersonalAccount`, `close#PersonalAccount` | §4; the first makes the bank record beneath and posts the opening balance |
| `record#PersonalEntry`, `correct#PersonalEntry`, `store#PersonalEntryLabels`, `delete#PersonalEntry`, `restore#PersonalEntry` | §3. Locks the entry, checks the account and its bank line, makes the fiscal years from the day's to the first there is if they are missing (with the household's party locked before it looks, or two entries make a year twice), stores the day in `accountingDate`, posts through `create#AcctgTrans`, `create#AcctgTransEntry` and `post#AcctgTrans` with `reviewed`, or reverses, and fails as a whole when the transaction is not posted |
| `find#PersonalEntries`, `find#PersonalAccounts`, `get#AccountRegister`, `get#SpendingForRecord` | Reads over `visible` accounts |
| `propose#StatementEntries`, `commit#StatementEntries`, `find#EntriesToSort`, `tick#StatementEntry` | §5, over `ReconciliationServices` |
| `get#BudgetMonth`, `store#BudgetAmount`, `store#BudgetMove`, `move#BudgetAmount`, `fill#BudgetMonth`, `change#BudgetMethod` | §6 |
| `store#PersonalPlan`, `find#PlannedDates`, `record#PlannedDate`, `skip#PlannedDate`, `run#PlannedDates` | §7.1; the last is the nightly job for reminders and plans that record themselves. A job is nobody of a household, so it records each in the sign-in of the plan's owner; when they cannot sign in or may not record there any more, the date stays open |
| `store#PersonalGoal`, `move#PersonalGoal` | §7.2 |
| `run#Spending`, `run#IncomeAndSpending`, `run#CashFlow`, `run#NetWorth`, `run#BudgetReport` | §7.4 |
| `find#LeavingMoney`, `settle#LeavingMoney`, `erase#EntryWords`; later `delete#HouseholdBooks` | §4.5 |
| `check#PersonalBooks` | Nightly and on demand. Each recorded entry has one posted, unreversed transaction; its lines agree by account and by ledger account; every budget passes the equation of its method (§6.2, §6.3). It tells the server's operator the ids that fail, and the owner of the account or budget alone that something needs repair (for the household's budget, who looks after the money): told to everybody it would say that there is an account they do not see |

An account's balance is the sum of the posted lines with its `personalAccountId` on its own ledger account (§3.2). It
and all totals are summed when asked, with an index on both fields: a household makes a few thousand entries a year. A
stored total, if ever needed, is kept per account, never per household.

### 8.4 Existing rules on the path

| Rule | Decision |
| --- | --- |
| `PostingGuard` checks in `post#AcctgTrans` | Keep; its organization check answers for the household (HF-04) |
| `AcctgTransPayrollOrigin` (entity ECA) | Keep; it finds nothing |
| `BankLineOwner` (entity ECA on `PaymentMethodTrans`) | Keep; the owner is the household |
| `PaymentRunBankAddVoid`, `PaymentRunBankChangeVoid` and their like, on `create#` and `update#BankAccount` | Keep; a household has no payment run for them to void |
| `PaymentGlPost`, `PaymentCreateFinAccountTx`, `FinancialAccountTransGlPost` and the other payment rules | Never run; Money writes no such record |
| `recalculate_GlAccountOrgSummaries` (job), `update#GlAccountOrgSummariesForTx` (at posting) | The job goes by the open fiscal periods of every party and would take a household's too: it skips organizations with the role `OrgHousehold` (HF-06). The second runs only when `realTimeGlSummary` is Y, and it is N |
| Closing and lock services (`close#Period`, `close#Year`, `store#Lock`) | Refused for a household by scope. A lock set by the server's operator still holds, and the entry form then says which dates are locked |

The household must not be tied to the business by `PrtOrgRollup`: `find#PartyAcctgPreference` reads a parent's
settings through it, and the member lookup reaches child organizations by it.

## 9. Children, privacy and access

### 9.1 Totals say what they count

- No screen, report, file or message holds a figure that includes an account the reader cannot see: no household
  total, no "other accounts" row, and not Payroll's one masked amount, which would give the private amount away here.
- Every total has the words "Counts only the accounts you can see", for everyone and always, also when nothing is left
  out. A sentence that appeared only when something is hidden would tell that something is.
- What others can still know is stated when it is chosen: that a move came from a private account and who recorded it
  (§4.3), and a tag's name (§3.6). What the list says of a change that is not possible adds nothing: it is the same
  whether or not the other account was checked (§3.4).

### 9.2 A child

A child with `PERSONAL_FINANCE_OWN` records, corrects and deletes entries in accounts they may record in, sets goals
and keeps a budget, all without approval. They see no household account unless one names them, no list of accounts and
no household budget. The page always says who can see their account. An adult who sees a child's account reads it by
opening it; nothing reports on it. When a child keeps their own account, only its owner changes who sees it, so for a
young child the adult is the owner and shares it with the child; giving it over later is Hand over.

### 9.3 What others can and cannot see

| Who | Private accounts of another adult |
| --- | --- |
| Organizer, access administrator | Nothing. Household shows that the person has Money, not whether they have private accounts |
| Holder of `PERSONAL_FINANCE_MANAGE` | Nothing. Categories, the shared budget and the books' setup only |
| A person's own BOSS rights | Nothing (§4.4) |
| A user of the framework's `ADMIN` group, signed in | Nothing through Money, whose services have no exception for `ADMIN`, nor through BOSS and Mantle's REST API (`HC-ADMINVIEW`), nor the data tools for Money's own records (`generic-access="none"`). System and Tools still show the ledger's days and amounts, the bank's lines, file names and, by SQL, everything, and such a user can sign in as another person. The audit log there keeps days, amounts and who did it, of statements and transactions, also after somebody erased their words (§4.5) |
| Whoever runs the server or holds a backup | Everything stored: days, amounts, payees, notes, receipts, and the last four digits of an account's number, never the whole |

The last two rows are written, in short, behind "Who can see this?" on every account. The operator should keep a
separate sign-in for administration, so nobody browses with it by accident.

### 9.4 A guest

A guest never has Money through a household and cannot be named on an account. A grandparent who keeps a child's
savings becomes a member with Money alone, or an adult of the household keeps the account.

### 9.5 Direct requests

Each service checks the household, the capability and the account on every call, compares the household carried by the
page (`HC-CARRY`) with the record's, and answers "not found" for a record the person may not see. Receipts are served
through the record's check, never by a path alone.

## 10. What the references show

Paths are under `3p_other/`. Ideas only; no code, text or data is taken. Homechart's checkout holds its documents and
no source.

| Reference | Does well | We take | We leave | Read |
| --- | --- | --- | --- | --- |
| Actual | Envelope arithmetic in one small file; cards as ordinary accounts below zero; import matching; locked entries | §6.3's rules for overspending and To be assigned; no special card category; a category on a move that leaves the budget | One file per budget with everyone seeing all of it; a formula language for budgets | `actual/packages/loot-core/src/server/budget/envelope.ts`, `budget/tracking.ts`, `accounts/sync.ts`, `transactions/transfer.ts`; `actual/packages/docs/docs/budgeting/credit-cards/index.md`, `budgeting/joint-accounts.md`, `accounts/reconciliation.md` |
| Firefly III | Double entry behind simple forms; opening balance and reconciliation as their own kinds; amounts locked once reconciled | The entry kinds (§3.2); which fields lock and which stay open (§3.4); a money box as an amount inside an account | An account for each shop; rules that can rewrite anything, amounts included | `firefly-iii/app/Enums/TransactionTypeEnum.php`, `app/Enums/AccountTypeEnum.php`, `app/Validation/GroupValidation.php`, `app/Models/PiggyBank.php`, `app/Models/AutoBudget.php`, `app/TransactionRules/Actions/` |
| GnuCash | The register with a running balance; match scoring in imports; reconcile against a closing balance; loans split into interest and principal | The register, the reconcile steps, planning from an existing entry | Accounts and debits in view; categories as ledger accounts; scoring that a person cannot follow | `gnucash/gnucash/import-export/import-main-matcher.cpp`, `import-backend.cpp`, `gnucash/gnucash/gnome/window-reconcile.cpp`, `assistant-loan.cpp`, `dialog-sx-from-trans.cpp` |
| ezBookkeeping | Entry on a phone: number pad that adds, account and category sheets, templates; readers for many file formats | The order of QuickEntry; sums in the amount; one reader per format behind one preview | A user is alone in it; place recorded with each entry | `ezbookkeeping/src/views/mobile/transactions/EditPage.vue`, `src/components/mobile/NumberPadSheet.vue`, `pkg/models/transaction_template.go`, `pkg/converters/camt/`, `pkg/converters/qif/` |
| Sure | Accounts with an owner and shares inside one family, admins not exempt; goals as slices of accounts | An owner per account; administrators get no exception; a goal's money may not be counted twice | A family budget computed from what each viewer sees (§6.1); budget sharing apart from account sharing | `sure/app/models/account.rb`, `account_share.rb`, `budget.rb`, `budget_share.rb`, `goal_account.rb`, `docs/hosting/recurring-bills.md` |
| Wallos | Subscriptions with cycle, renewal, last day to cancel, who pays, cost per month and year | §7.1's subscription fields and totals | A separate app beside the entries; logos fetched from the web | `wallos/subscriptions.php`, `wallos/calendar.php`, `wallos/includes/upcoming_cancellations.php`, `wallos/migrations/000024.php`, `000060.php` |
| Homechart | Budget in one household app, tied to shopping lists, projects and calendar; no bank links by a third party | The hand-off to other apps; recurring money on the calendar | Rolling up old entries into monthly sums; household data readable by members unless restricted | `homechart/docs/guides/budget.md`, `docs/guides/reward.md`, `docs/guides/permissions.md` |

## 11. Documents, imports and exports

| Output | Kind | From screen | Derived from |
| --- | --- | --- | --- |
| Statement import | import: OFX, QFX, CSV; CAMT.053 and QIF | ImportStatement | `StatementImport` (§5.2) |
| Entries | CSV and spreadsheet export of the list as filtered | Entries, AccountDetail | the list's export buttons |
| My accounts | A zip with one CSV per account the person owns, the split lines, categories, plans, goals and receipts | Settings, and leaving the household | new (HF-20) |
| Each report | Print or PDF, and CSV of its table, with the period, the accounts counted and §9.1's sentence on it | Reports | new |
| Account statement | Print of a register for a period | AccountDetail | new |
| Checked statement | Print of what was ticked, by whom and when | AccountDetail, Statements | BOSS ReconciliationDetail |

An export holds what the person can see on that day. It is made on request and is not kept on the server.

## 12. Delivery and acceptance

### 12.1 Slices

| Slice | Usable result | Depends on |
| --- | --- | --- |
| 1. Books, accounts, entries (`first`) | An adult sets up Money, adds cash and bank accounts, private or shared, and records out, in and move with splits, receipts, corrections; Spending and Income reports; the export of one's accounts; an answer for a member who leaves | `HC-SCOPE`, `HC-HOUSEHOLD`, `HC-ADMINVIEW`, `HC-CONTEXT`, `HC-CARRY`, `HC-AUDIENCE`; HF-01 to HF-07, HF-15 for two reports, HF-19, HF-20 (who leaves is offered it), HF-23 |
| 2. Import and sort (`first`) | A bank file becomes matched or new entries | 1; HF-08, HF-09, HF-10 |
| 3. Check a statement (`first`) | An account agrees with the bank and is locked | 2; HF-11 |
| 4. Cards, RecordSpending (`next`) | Card accounts and their statement files, card-aware cash flow; Kitchen, Home & Auto, Projects and School hand over a purchase; what a vehicle costs per distance | 1–3; HF-16 |
| 5. Monthly budget, all reports (`next`) | Shared and own budgets by month | 1, 4; HF-12, HF-15 |
| 6. Planned money (`next`) | Bills, pay, subscriptions, reminders, forecast | 1, 2; HF-13, HF-18; `HK-CALENDAR` for the calendar layer |
| 7. Goals and pocket money (`next`) | Money set aside, a child's page, allowance by plan | 1, 6; HF-14 |
| 8. Envelopes (`next`) | The second budget method and changing between them | 5, 7 |
| Later | Entry without a network, loans and valued things, accounts in other currencies, live bank links, business reimbursement links, closing a household's books | HF-17 with `HK-APPOFFLINE`; HF-21, HF-22; HF-24 with closing a household |

The audience is in slice 1, not added afterwards: accounts start private, and no version of Money ships without §4.4.
Tax preparation, investment trading, payroll and customers' or suppliers' accounts are not planned
([initial design §3.7](initial-design.md#37-money-simple-entries-over-reliable-financial-records)): a business has BOSS.

### 12.2 Acceptance scenarios

| Name | Shows |
| --- | --- |
| Groceries once | A trip recorded by hand with a photo, then the bank file: one entry, matched, with its receipt; importing the file again adds nothing |
| Card and bill | Two card purchases and the repayment: Spending has the purchases once, Cash flow the repayment once, Income and spending ignores the repayment |
| Private stays private | Two adults, one private account each and one shared. For each path of §4.4 (lists, reports, search, exports, entity REST, files, history, BOSS Accounting with a global accounting permission, Assist), the other's private account, payees and amounts do not appear and no total differs from the sum of what is shown |
| A move across | §4.3 as each side sees it, before and after the shared account's statement is checked; then the bank took 503.00 for the move of 500.00: the move stays, a fee of 3.00 is recorded, and one bank line has both |
| Narrowed | A shared account made private leaves the shared budget; the other adult's direct link to an old entry and its receipt answers "not found" |
| Not the business | The same person opens BOSS Accounting: the household is not in it. The household's Money has nothing of the consulting business |
| December | §6.3's worked month in both methods gives the figures in the table, and the ledger agrees, also with a cash fee, a loan payment and a goal set aside before it |
| An old day | The opening balance is moved back two years and an older file imported: every entry posts, no year is missing or there twice, and the account has the same balance on the old day as before |
| Change of method | From monthly amounts to envelopes on January 1 and back on March 1; earlier months read as before |
| Corrected | An amount corrected twice and deleted: the entry has one id, the ledger nets to zero, the history shows who and when |
| Locked | An entry of a checked statement: the category can change, the amount cannot; after reopening it can |
| One bad row | A file with one unreadable row and one that fails to post: all others are in, both are reported |
| Pocket money | A child records spending from their own account, moves money to a goal, and has no way to a household balance, by screen or by direct request |
| No automatic pay | A chore is done and missed: nothing changes in Money |
| Leaving | An adult leaves: shared accounts are handed over, private ones close, nobody gains sight of them, shared balances do not change; after erasing, none of their words is in any record, the audit log included |
| Closing | The household is closed: each person exports what they see, the household's export has no private account, and no new entry can be made |

## 13. Framework and data needs

| ID | Need | Kind | Where | Used by | Specification |
| --- | --- | --- | --- | --- | --- |
| HF-01 | Household chart and set-up | data, service | Mantle | Setup, Categories | A template party that is no `OrgAccountingTemplate`, since that role offers it to businesses; eleven accounts with neutral names (§3.2) in the asset, liability, equity, income and expense classes, and codes that begin with `HOME-`, which no business's chart has, since the chart of the whole server is one list and Marble's page of it shows them; assigned with no start day, or an older entry would find its account inactive; no type mappings that a payment or invoice would use; `setup#HouseholdBooks` |
| HF-02 | Personal finance records | entity | Mantle | all | §8.1, package `mantle.account.personal`, with the two extension fields and the transaction type |
| HF-03 | Entry services | service | Mantle | all entry screens | §3.1–§3.4, §8.3; idempotent by operation key; the fiscal years from an earlier or later day's to those there are made first, in order; the day is stored in `accountingDate`; authorization is off for the whole of the write; the ledger's own messages are taken out; a bank match follows a new posting; `check#PersonalBooks` |
| HF-04 | Posting guard for an entry | service | Mantle | HF-03 | `reviewed`, which Mantle's own services pass today, is enough for entries and reversals. In household mode `scope` answers the household (built with `HC-HOUSEHOLD`), so the organization check passes. A job has no household and no user, and is refused: what a job records runs in the plan owner's sign-in |
| HF-05 | The audience rule | service, data | Mantle | everything | `PersonalFinanceScope.js`; the filter rules of §8.2 in the three sets, and the aliases that the views need. The files that ask `PayrollOrigin.js` today are the list of finance reads to go through |
| HF-06 | Households out of general accounting | service, data | Mantle, BOSS | §4.4 | Most is built with `HC-HOUSEHOLD`: `AccountingPolicy.js`, `Currencies.js`, `PaymentTerms.js`, `ProductionCostClose.js` and `get#OrganizationRowFilter` leave households out. Left: `recalculate_GlAccountOrgSummaries`, `financeHidden`, and a spec that asks each path |
| HF-07 | Capabilities | data | Mantle | all | The four permissions of §1.1, asked with `hasIn(permission, household)` of `HC-SCOPE`; starting bundles in HOME's setup data, where the rows of VIEW, RECORD and OWN name the app Money (§1.1). `PERSONAL_FINANCE_MANAGE` is there. The ledger's own permission checks are a person's call and pass beneath a Mantle service, so they stay as they are |
| HF-08 | Bank services for a household | service | Mantle | ImportStatement, ToSort, CheckStatement | `check#BankAccess` (`bank` in `BankReconciliation.js`), which reviews, checks and finishes all ask, answers in a household only for a `paymentMethodId` that a `PersonalAccount` names: `read` when the account is in `visible`, `reconcile` when it is in `recordable`. A call with the organization alone is refused, as is a method of no `PersonalAccount`. A household's method is refused by `find#` and `get#BankAccount`, bank lines by organization, storing and applying bank rules, `match#PaymentMethodTransUnmatched`, `record#BankLinePayment`, `create#TransPayment`, `commit#StatementImport`, the file services (Nacha, positive pay, BAI, OFX), and, in a person's own call, `create#`, `update#`, `reconcile#`, `unreconcile#` and `noReconcile#PaymentMethodTrans` and all of `PaymentMethodAccess.js`: Money's services reach what they need as Mantle's own call. `reconcile#PaymentMethodTrans` compares the line's `personalAccountId` for the method of a `PersonalAccount`, and the side, as the amount, only when no payment is named, so a business's payment matches stay as they are. The ledger line is always named, since a move has two on one ledger account. Hand-made lines with a key of the entry; one line over several entries (§5.3) |
| HF-09 | More statement formats | service | Mantle | ImportStatement, BOSS StatementImport | OFX card statements, CAMT.053, QIF, each a reader that gives the existing staged rows, and what §5.2 lists for OFX; new `StatementImportFormat` values, which Marble's `BankLines.xml` lists by itself |
| HF-10 | From lines to entries | service | Mantle | ImportStatement, ToSort, Rules | §5.3's proposals and row-by-row commit; `PersonalEntryRule` |
| HF-11 | Reopen the latest checked statement | service | Mantle | CheckStatement, BOSS ReconciliationDetail | By account, with a reason, for a household one from a fixed list; the finished figures kept; only the latest |
| HF-12 | Budgets | entity, service | Mantle | Budget, BudgetSettings | §6; computed, with only amounts and choices stored, the category of a move out of the budget among them |
| HF-13 | Planned money | entity, service, job | Mantle | Planned, Forecast, Today | §7.1 with the framework's iCalendar expansion |
| HF-14 | Goals and pocket money | entity, service | Mantle | Goals, PocketMoney | §7.2, §7.3 |
| HF-15 | Money reports | service | Mantle | Reports, Home, Entries | §7.4, summed from lines of visible accounts, with the index |
| HF-16 | RecordSpending | screen, service | HOME, Mantle | Kitchen, Home & Auto, Projects, School | §3.5's parameters and answers |
| HF-17 | Entry without a network | client | framework | QuickEntry | Money's use of `HK-APPOFFLINE` ([Kitchen §13](design-kitchen.md)), later: the operation `record#PersonalEntry` with its operation key and its receipt files. The names of the last used accounts and categories are kept on the device, not balances |
| HF-18 | Contributions to the shell | data, service | HOME | §1.3 | Today source, calendar layer (`HK-CALENDAR`), quick create, palette and topics, registered as [design-core-apps.md](design-core-apps.md) says |
| HF-19 | Leaving the household | service | Mantle, HOME | Household | `find#LeavingMoney` and `settle#LeavingMoney`, named in Money's row of `Apps.js`: what the person has, the choices and the defaults; §4.5 |
| HF-20 | My accounts export | service | HOME | Settings | §11; readable without HOME |
| HF-21 | Accounts in another currency | entity, service | Mantle | later | The account's own amount on each ledger line, so a move between currencies keeps both; exchange differences shown in net worth, not posted monthly |
| HF-22 | Link to a business record | entity, service | Mantle, HOME | later | A `PersonalEntryRecord` across organizations, made and read only by someone who can open both records |
| HF-23 | Record types | data, service | HOME, Mantle | EntryDetail, AccountDetail, GoalDetail | `RecordLinkType` rows with a `visibleService` and an `editService` that ask the audience rule, of an administrator too; Money's records added to the rule for rows that name a private record (files, tags, comments, mail, followers), which Projects builds and Kitchen widens to chosen people; a household's own tags, which Kitchen builds; `get#RecordLinkInfo` answers no for a household's `AcctgTrans` or `PaymentMethod`, and that rule counts both as records of Money, a business's not; history (`PersonalChange`) read after the same check |
| HF-24 | Closing and deleting a household's books | service | Mantle | Household | §4.5, with closing a household in Household, which is later work: the household's export without accounts of a narrower audience; `delete#HouseholdBooks`, for a closed household after its waiting time only |

## 14. Decided

| Decision | Notes |
| --- | --- |
| One household ledger, an owner and an audience on each account, one transfer between private and shared, partial totals say so | The user's, December 27, 2026 |
| Two budget methods, chosen per household; monthly amounts with optional carry-over by default; both agree with the ledger | The user's, December 27, 2026 |
| An organizer turns Money on for an adult without a recent sign-in, as any other app, with words on the switch that say it opens the whole history of household money (§1.1). Naming who looks after the money asks for one | The user's, December 31, 2026 |
| Allowance is an adult's explicit act in Money, never a result of a chore | Initial design §3.5, kept |
| An entry record over one posted transaction | This draft (§3.1) |
| The household's budget counts only accounts of household money | This draft (§6.1), so that a new reader sees every account it counts |
| Categories and accounts are not GL accounts; a small shared chart with neutral names, and the personal account on each ledger line | This draft (§3.2, §3.6) |
| A change of label is an audited change; a change of money is a reversal and a new posting | This draft (§3.4). Reports of earlier months follow a corrected category |
| A budget counts only accounts that all its readers may see | This draft (§6.1). Private spending on groceries is therefore not in the shared budget |
| "Counts only the accounts you can see" is always shown, and nothing says how many are hidden | This draft (§9.1), how the user's "says so where a total is partial" is met without telling who has private accounts |
| No exception for `ADMIN` in Money's services, and plain words about what the server's operator can read | This draft (§9.3) |
| Goals and kept pocket money are amounts inside an account, not postings | This draft (§7.2) |
| Money's own budget records, and none of BOSS's Accounting screens | This draft (§2.2, §6.4) |
| No period close for a household; a checked statement is the only lock | This draft (§3.4, §8.4) |
| Payees are text, not parties | This draft (§3.6) |
| No bank account number, only its last four digits | This draft (§4.1), since the audit log would keep the number after it is erased |

## 15. Open

| Question | Recommended answer | What changes if different |
| --- | --- | --- |
| Which comes first after entries and statements: budgets, cards, or pocket money? | Cards with RecordSpending, then the monthly budget, then planned money, then pocket money (§12.1) | The order of slices 4 to 8. Pocket money alone needs only slice 1 and goals, so it can move to second place |
| Does an adult see, by default, the accounts of a young child? | The adult owns the account and shares it with the child until it is handed over, so yes, and the child is told | If a child owns it from the start, an adult sees it only when the child shares it, and setup must say so |
| May an adult name a stand-in for their private accounts, for illness or death? | Later, and as the owner's own choice: one named person, a waiting time, and a notice to the owner when it is used | Without it, only the server's operator can get at the records, by hand |
| When someone leaves, may they erase the words of their private entries? | Yes; amounts and days stay (§4.5) | If nothing may be erased, their payees and notes stay in the household's database for good |
| Should a private account be able to help fill the shared budget without being shown? | No. The person records the household's part from a shared account, or moves money in | A contribution line, with an amount the person chooses to show, would be needed in §6.1 |
| Should notes and payees of private accounts be encrypted against the server's operator? | No. It would end search, rules and reports on them, and the operator can still change the software | Needs a key per person on their devices, as the Vault has, and a separate way to compute reports |
| May Assist read Money? | As any app for adults, under their own rights; off in every child profile at first | An organizer's switch per household, or a new curated activity for children |
| May a later correction of a category change an old month's report? | Yes; the entry's history shows it, and the report shows the day it was made | A "close the month" switch that keeps the figures as they were would be needed in §7.4 |
| Is there a need for amounts owed between members? | Later. "Money owed back" (§3.5) covers one purchase; running balances between people are another feature | An amount per person on each split line |
