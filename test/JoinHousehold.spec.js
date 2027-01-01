// An invitation to a household with HOME's bundles (screen/JoinHousehold.xml, /h/<token>; plan/design-core-apps.md §4.3): what its page
// says to who has the link, and the apps' groups once it is accepted. Bob organizes the Jones household. The services' own rules are Mantle's
// HouseholdInvitation.spec.js; test/client/JoinHousehold.spec.js accepts an invitation that this one leaves, at its address.
// Run: ./moq test mr-home --spec JoinHousehold
const S = "mantle.party.HouseholdInvitationServices."
const {id, change, rows, open, system, organization, person, joins, as, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HHJ", call, login, signedInAgo})

function invited(firstName, kind, bundle) {
    const {householdInvitationId, error} = as("BOB", S + "invite#Person", {
        organizationPartyId: id("JONES"),
        firstName,
        lastName: "Jones",
        memberKindEnumId: "Hmk" + kind,
        householdBundleId: "HOME_" + bundle
    })
    if (error) throw new Error(error)
    const {invitationUrl} = as("BOB", S + "reveal#Link", {householdInvitationId, baseUrl: "https://home.example.com"})
    return {householdInvitationId, token: invitationUrl.split("/h/")[1]}
}
// The page as the token route renders it, for a user or for nobody signed in
function page(token, renderMode, name = null, path = "", parameters = {}, method = null) {
    if (name) login(id(name), PASSWORD)
    else logout()
    try {
        const result = ec.screen
            .makeTest()
            .rootScreen("component://mr-home/screen/JoinHousehold.xml")
            .renderMode(renderMode)
            .render(path, {token, tokenRoute: {name: "h", token, basePath: "/h/" + token}, ...parameters}, method)
        return {output: String(result.output || ""), errors: Array.from(result.errorMessages || []).join()}
    } finally {
        ec.message.clearErrors()
        login("john.doe")
    }
}
const groupsOf = userId =>
    open(rows("moqui.security.UserGroupMember", {userId}))
        .map(row => row.userGroupId)
        .filter(group => /^(HOME|MAPS)_/.test(group))
        .map(group => group.replace("HOME_", ""))
        .sort()
        .join()

spec({
    stepwise: true,
    setupSpec() {
        system(() => {
            organization("JONES", true)
            for (const name of ["BOB", "CAROL"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
        })
    }
})

feature("a child reads who invites them and what they can use, makes an account and has a child's apps", {
    when() {
        const {token} = invited("Sam", "Child", "CHILD")
        const shown = page(token, "tui")
        const made = page(token, "tui", null, "createAccount", {
            username: "HHJ_SAM",
            newPassword: PASSWORD,
            newPasswordVerify: PASSWORD
        }, "post")
        const account = rows("moqui.security.UserAccount", {username: "HHJ_SAM"})[0]
        return {shown, made, groups: groupsOf(account?.userId), after: page(token, "tui").output, token}
    },
    then({shown, made, groups, after, token}) {
        shown.errors == "" && made.errors == ""
        shown.output.includes("BOB Jones invites Sam Jones to JONES HHJ, as a child.")
        shown.output.includes("You can use: Today, Commons, Comms, Maps, Media, Chores, Home Lab, Household")
        shown.output.includes("Only you know this password")
        shown.output.includes("createAccount") && shown.output.includes("Assist and everything else with AI is off")
        groups == "CHILDREN,CHORES,COMMONS,COMMS,HOUSEHOLD,LAB,MAPS_USERS,MEDIA,USERS"
        after.includes("This invitation is no longer valid") && !after.includes("JONES HHJ") && !after.includes("createAccount")
    }
})

feature("somebody signed in reads what an organizer may do, and joins with their account", {
    when() {
        const {token} = invited("Carol", "Member", "ORGANIZER")
        const shown = page(token, "html", "CAROL")
        const joined = page(token, "html", "CAROL", "join", {}, "post")
        const after = page(token, "html", "CAROL").output
        // the one the client spec accepts, by a token it knows
        const {householdInvitationId} = invited("Dan", "Guest", "GUEST")
        system(() =>
            change("mantle.party.HouseholdInvitation", {
                householdInvitationId,
                tokenHash: ec.user.singleUseCodeHash("hhj-client-invitation")
            })
        )
        return {shown, joined, after, groups: groupsOf(id("CAROL"))}
    },
    then({shown, joined, after, groups}) {
        shown.errors == "" && joined.errors == ""
        shown.output.includes("BOB Jones invites Carol Jones to be an organizer of JONES HHJ.")
        shown.output.includes("decide what each person uses and may do")
        shown.output.includes("You are signed in as CAROL Jones.") && shown.output.includes("Join with this account")
        !shown.output.includes("createAccount")
        // Today of the household just joined
        after.includes("/qapps/Today?householdPartyId=" + id("JONES"))
        groups == "AND_AUTO,CHORES,COMMONS,COMMS,HOUSEHOLD,LAB,MAPS_USERS,MEDIA,USERS"
    }
})
