# Attack surface: household applications (mr-home)

IronStone HOME and the household services of Mantle it calls. The controls every request passes are in mr-moqui's
[Attack-Surface-Web.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Web.md), and the row filters in
[Attack-Surface-Data.md](https://github.com/moqui/mr-moqui/blob/master/docs/security/Attack-Surface-Data.md#entity-authorization-and-row-filters). HOME adds no
REST root, no token route and no service that answers without a signed-in user, and none of its services is remote.

## What opens an app

| Root | Group | Grant |
| --- | --- | --- |
| `/qapps/Household` | `HOME_HOUSEHOLD` | `AUTHZT_ALLOW`, `AUTHZA_ALL`, inherited, with `MANTLE_USER_ORG` and `MANTLE_PRIVATE_CONTACT` |

`data/HomeSetupData01Access.xml` also has the grants of Today (`HOME_USERS`), `HomeCommons`, `HomeComms` and `HomeLab`, whose screens are
not built and not mounted. A grant opens navigation: no root group holds a permission, `ADMIN` has no grant here, no group of BOSS
opens a root of HOME, and none of HOME's opens one of BOSS. Who runs the server opens HOME as somebody of a household.

What a person may do in a household is a permission of theirs in that household (`mantle.party.OrganizationPermission`), which each
service asks for (`Access.js` of mr-mantle). A record of a household the person is not in is answered like one that is not there.

## Which household

`householdPartyId` of a request only chooses among the households the person is in now, read from their records
(`HouseholdContext.js`). One that is not theirs gives none, and the page asks. The rest of the request is in that household's mode, or in none,
so the row filters find that household's records alone. A write names the household its page was opened for, or is refused
(`required-on-write` of the root's parameter). A transition of an app that is off for the person there is refused, though another
household may have given them the app's group; the data of a screen (`actions`) is held by its services alone. What the service answers of permissions and apps is for showing and hiding.

## The user groups

| Group | Who is in it | Holds |
| --- | --- | --- |
| the root groups, and the framework's `MAPS_USERS` | who has the app on in a household; `HOME_USERS` whoever is or was in one | nothing |
| `HOME_GUESTS` | a guest who is no member or child of a household and works for no business of the server | `EXTERNAL_USER` |
| `HOME_CHILDREN` | a child of any household, or whose last place, a guest's aside, was a child's | `GUARDED_ACCOUNT` |
| `HOME_LAB_OPERATORS` | whom the server's administrator puts there | `ADMIN_OVERVIEW_VIEW`, `ADMIN_BACKUP_VIEW`, `ADMIN_BACKUP_RUN` |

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
to make an organizer or name who looks after the money
([Recent sign-in](https://github.com/moqui/mr-moqui/blob/master/docs/security/Recent-Auth.md#a-household)). Changes are in the audit log and told
to the person.

HOME turns on [sign-in codes](https://github.com/moqui/mr-moqui/blob/master/docs/security/Sign-In-Pathways.md#a-sign-in-code-from-somebody-who-helps)
(`user-facade/password@sign-in-codes`) and names its groups in `mantle@household-account-groups`: an account in any other group gets none.
