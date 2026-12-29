// What is allowed to a child's account from outside, and around it (plan/design-core-apps.md §4.7, §11.2; ChildAccountServices.xml). It is one policy of the
// account, whatever households the child is in, and the framework's (org.moqui.agent.AccountPolicyServices), which knows no household: who sets it is asked here,
// an organizer of the household that keeps the child's sign-in. The other households' organizers and the child read it. The child is told of each change, by
// whom and what it means. While no household keeps the sign-in, an organizer of any the child is in may turn one off and nobody turns one on. Links are the
// policy's and the household's permission together, by one switch. CC0 plus patent grant.
const lib = ec.resource.script("component://mr-mantle/service/mantle/ledger/EntityLib.js")
const access = ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const household = ec.resource.script("component://mr-mantle/service/mantle/party/Household.js")
const {policyOf} = ec.resource.script("component://framework/service/org/moqui/agent/AccountPolicy.js")
const {text, yes} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
const {find, denied, call, uncheckedCall} = lib
const [ACCESS, LINK] = ["HOUSEHOLD_ACCESS_MANAGE", "HOUSEHOLD_LINK_SHARE"]
const [CHILD, LINKS, AGENTS] = ["HmkChild", "links", "agents"]
const HOUSEHOLDS = "mantle.party.HouseholdServices."
const POLICIES = "org.moqui.agent.AccountPolicyServices."
const L = words => ec.l10n.localize(words)
const says = (words, values) => ec.resource.expand(words, "", values)

// field: of the framework's policy. onTitle and offTitle are what the child is told, with what the change means for them
const SWITCHES = [
    {
        key: LINKS,
        field: "allowLinks",
        title: "Links that work without an account",
        note: "To a file, calendar, call, chat room or live location.",
        onTitle: "${changedByName} lets you make links that work without an account. Anyone who has such a link can open it.",
        offTitle:
            "${changedByName} turned off making links that work without an account. Links you made before go on working until you end them."
    },
    {
        key: "sites",
        field: "allowOutsideSites",
        title: "Links to other sites",
        note: "On HOME's own pages, not in the browser.",
        onTitle: "${changedByName} lets you open links to other sites from HOME's pages. You are shown first where each leads.",
        offTitle: "${changedByName} turned off links to other sites on HOME's pages. You see their addresses as text."
    },
    {
        key: "mail",
        field: "allowOutsideMail",
        title: "Mail accounts of other servers",
        note: "To read and send their mail here.",
        onTitle: "${changedByName} lets you add mail accounts of other servers.",
        offTitle: "${changedByName} turned off adding mail accounts of other servers. One you have already stays."
    },
    {
        key: "calls",
        field: "allowOutsideCalls",
        title: "Calls and texts to outside numbers",
        note: "On a line that who runs the server set up.",
        onTitle: "${changedByName} lets you call and text outside numbers.",
        offTitle: "${changedByName} turned off calls and texts to outside numbers. An emergency number still works."
    },
    {
        key: AGENTS,
        field: "allowAgentsAround",
        title: "AI agents and captions of others",
        note: "In the chat rooms and calls of this account.",
        onTitle:
            "${changedByName} allows AI agents and captions where you are. What you write in a chat room or say in a call may go to an AI model, and cannot be called back.",
        offTitle: "${changedByName} turned off AI agents and captions where you are. What was sent before cannot be called back."
    }
]

// ===== reading =====
// What counts now for each account of a person that is a guarded one: [{userId, allowLinks, ...}]
function policiesOf(partyId) {
    const userIdList = household.accountsOf(partyId).map(row => row.userId)
    if (!userIdList.length) return []
    const {policyMap} = uncheckedCall(POLICIES + "get#AccountPolicies", {userIdList})
    return Object.entries(policyMap || {}).map(([userId, policy]) => ({...policy, userId}))
}
// On while any account of theirs has it, so that it can be turned off
const isOn = (policies, {field}) => policies.some(policy => policy[field] === true)
const linksOn = partyId => isOn(policiesOf(partyId), SWITCHES[0])

// Where the words go, of the models that are set up now
function placeText() {
    const {isHere, outsideList} = ec.resource.script("component://mr-home/service/ironstone/home/ModelPlaces.js").places()
    const list = outsideList.join(", ")
    if (list)
        return says(
            isHere
                ? "What is written and said there goes to models on this server, and outside it to ${list}."
                : "What is written and said there goes outside this server, to ${list}.",
            {list}
        )
    return L(
        isHere
            ? "What is written and said there goes to models on this server, and to no company."
            : "No AI model is set up on this server now, so nothing is sent yet. Who runs the server may set one up, here or at a company."
    )
}
// What is said before agents and captions are turned on around a child, and to the child while they are
const agentLines = (name, isSelf) => [
    placeText(),
    ...(isSelf
        ? [
              L("What an agent writes there you read as everybody does. No safety check has seen it."),
              L("Words that were sent cannot be called back."),
              L("It gives you no AI of your own: no agent answers you.")
          ]
        : [
              says("${name} also reads what an agent writes there. No safety check has seen it.", {name}),
              L("Words that were sent cannot be called back, also when this is turned off again."),
              says("It gives ${name} no AI of their own: no agent answers them, and they start no captions.", {name}),
              L("With more children in a room or a call, it holds only while it is on for each of them.")
          ])
]
// get#ChildSwitches: for an organizer of a household the child is in, and for the child. Nothing for anybody else, nor of who is no child there
function switches({householdPartyId, householdMemberId}) {
    const {member} = call(HOUSEHOLDS + "get#Member", {
        organizationPartyId: householdPartyId,
        householdMemberId: text(householdMemberId) || null
    })
    const {isSelf, partyId, name} = member
    const organizes = !isSelf && access.hasIn(ACCESS, householdPartyId)
    if (member.memberKindEnumId !== CHILD || !(isSelf || organizes)) return {switchList: [], agentLines: []}
    const policies = policiesOf(partyId)
    // an organizer whose own account is a guarded one, as a child's of another household, says it for nobody
    const maySet = organizes && !policyOf(ec.user.userId)
    const canSwitch = maySet && member.managesSignIn === "Y" && policies.length > 0
    // the household that keeps the sign-in decides, which nobody is told the name of
    const isKept = !!household.keeperOf(partyId)
    const switchList = policies.length
        ? SWITCHES.map(item => {
              const on = isOn(policies, item)
              const {key, title, note} = item
              const stateText = L(on ? "On##Switch" : "Off")
              const can = canSwitch || (maySet && !isKept && on)
              return {
                  switchKey: key,
                  title: L(title),
                  note: L(note),
                  on,
                  stateText,
                  canSwitch: can,
                  saysFirst: key === AGENTS && !on
              }
          })
        : []
    const agents = switchList.find(row => row.switchKey === AGENTS)
    return {
        switchList,
        canSwitch,
        isKept,
        agentLines: agents && (isSelf ? agents.on : canSwitch) ? agentLines(name, isSelf) : []
    }
}

// ===== a change =====
// store#ChildSwitch: the place is held, so that of two changes at once, or a change as another household takes over the sign-in, the second sees the first
function store({householdPartyId, householdMemberId, switchKey, on}) {
    const {organizationPartyId} = household.open(householdPartyId)
    household.requireIn(ACCESS, organizationPartyId)
    const member = household.memberRow(organizationPartyId, householdMemberId)
    const item = SWITCHES.find(each => each.key === text(switchKey))
    if (!item || member.memberKindEnumId !== CHILD) denied("SWITCH_UNAVAILABLE", "That is decided for a child of the household")
    if (member.partyId === ec.user.userAccount?.partyId || policyOf(ec.user.userId))
        denied("PERMISSION_DENIED", "What this account may do is not yours to say")
    const {managesSignIn} = find("mantle.party.HouseholdMember", {householdMemberId: member.householdMemberId})
        .forUpdate(true)
        .one()
    const allow = yes(on)
    if (managesSignIn !== "Y" && household.keeperOf(member.partyId))
        denied("ANOTHER_DECIDES", "The household that keeps their sign-in decides that")
    if (managesSignIn !== "Y" && allow)
        denied("NOBODY_DECIDES", "No household keeps their sign-in, so this can only be turned off")
    const policies = policiesOf(member.partyId)
    if (!policies.length) denied("NO_ACCOUNT", "Give them a sign-in first")
    const changes = policies.filter(policy => (policy[item.field] === true) !== allow)
    // who they are, before the child reaches further than now
    if (allow && changes.length) household.confirmUser()
    if (item.key === LINKS)
        call(HOUSEHOLDS + "store#MemberPermissions", {
            organizationPartyId,
            householdMemberId: member.householdMemberId,
            permissionList: [{userPermissionId: LINK, on: allow}],
            callerTells: true
        })
    if (!changes.length) return
    for (const {userId} of changes) uncheckedCall(POLICIES + "store#AccountPolicy", {userId, [item.field]: allow})
    household.tell(member, null, allow ? item.onTitle : item.offTitle)
}

;({switches, store, linksOn, CHILD, LINK, LINKS})
