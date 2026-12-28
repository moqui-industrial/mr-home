// A child's account from first to last, in the browser (plan/design-core-apps.md §16.3 ChildAccountWalk): Bob, who organizes the Jones
// household, adds Sam in steps on his phone and hands over a link; Sam makes an account by it with no email address and
// chooses the password, forgets it, and is back in by a code that Bob makes; Sam is told who helped. Bob never has Sam's password.
// To come with their apps: that Bob still cannot open Sam's note, room or location (plan/impl-core-apps.md P19 to P22).
// Run: ./moq accept mr-home --spec ChildAccountWalk
const PASSWORD = "Lantern-quartz-41!"
const NEXT = "Harbor-violet-72!"
const HOME = "?householdPartyId=HHW_JONES"
const phone = {width: 390, height: 844}
let bob, sam, link
const shows = (page, text) => page.waitFor(text => document.body.innerText.includes(text), {arg: text})
const button = (page, name) => page.getByRole("button", {name}).first()
const signIn = (username, password) => {
    const page = browser.newPage({viewport: phone, timeout: 30})
    page.allowProblems(/userPhoto|activeCalls/)
    page.goto("/Login")
    page.fill("#login_form_username", username)
    page.fill("#login_form [name=password]", password)
    button(page, "Sign in").click()
    return page
}

spec({
    stepwise: true,
    setupSpec() {
        needsFixtures("the Jones household")
        bob = browser.newPage({user: "HHW_BOB", password: PASSWORD, viewport: phone, timeout: 30})
        // the shell asks for the photo and the calls of apps he has none of
        bob.allowProblems(/userPhoto|activeCalls/)
    },
    cleanupSpec() {
        bob?.close()
        sam?.close()
    }
})

feature("an organizer adds a child in steps, reads what that gives, and has a link to hand over", {
    when() {
        bob.goto("/qapps/Household/People/List" + HOME)
        bob.getByRole("link", {name: "Add a person"}).first().click()
        bob.waitFor(() => !!document.querySelector("[name=firstName]"))
        bob.fill("[name=firstName]", "Sam")
        bob.fill("[name=lastName]", "Jones")
        bob.getByText("Child", {exact: true}).first().click()
        button(bob, "Next").click()
        shows(bob, "How will Sam sign in?")
        button(bob, "Next").click()
        shows(bob, "Adds a child, Sam Jones, to Jones Household with Today, Commons, Comms, Maps, Home Lab, Household.")
        const said = bob.text()
        button(bob, "Add them").click()
        shows(bob, "The link for Sam Jones")
        link = bob.evaluate(() => Array.from(document.querySelectorAll("input")).map(each => each.value).find(value => value.includes("/h/")))
        return {said}
    },
    then({said}) {
        said.includes("Sam Jones chooses the password.") == true
        /\/h\/[\w-]{20,}$/.test(link) == true
    }
})

feature("the child makes an account by the link, with no email address and a password of their own, and is in the household", {
    when() {
        const guest = browser.newPage({viewport: phone, timeout: 30})
        guest.goto(link.replace(/^https?:\/\/[^/]+/, ""))
        shows(guest, "invites Sam Jones to Jones Household, as a child.")
        const told = guest.text()
        guest.fill("[name=username]", "HHW_SAM")
        guest.fill("[name=newPassword]", PASSWORD)
        guest.fill("[name=newPasswordVerify]", PASSWORD)
        button(guest, "Make my account and join").click()
        shows(guest, "You are in Jones Household")
        guest.close()
        sam = signIn("HHW_SAM", PASSWORD)
        sam.waitFor(() => !location.pathname.startsWith("/Login"))
        sam.goto("/qapps/Household/People/MemberDetail" + HOME)
        shows(sam, "What others can see of me")
        return {told, own: sam.text()}
    },
    then({told, own}) {
        told.includes("Only you know this password.") == true
        own.includes("Sam Jones") == true
        // a child's place is an organizer's to end
        own.includes("Leave this household") == false
    }
})

feature("the password forgotten, an organizer makes a code, and the child chooses a new password with it", {
    when() {
        bob.goto("/qapps/Household/People/List" + HOME)
        bob.getByRole("link", {name: "Sam Jones"}).first().click()
        shows(bob, "Sign-in help")
        button(bob, "Make a sign-in code").click()
        shows(bob, "Sign-in code for Sam Jones")
        const text = bob.text()
        const code = /\b(\d{4} \d{4} \d{4} \d{4})\b/.exec(text)?.[1]
        const username = /Username: (\S+)/.exec(text)?.[1]
        const page = browser.newPage({viewport: phone, timeout: 30})
        page.goto("/Login#change")
        page.fill("#change_form_username", username)
        // as it is shown
        page.fill("#change_form [name=oldPassword]", code)
        page.fill("#change_form [name=newPassword]", NEXT)
        page.fill("#change_form [name=newPasswordVerify]", NEXT)
        page.locator("#change_form button[type=submit]").click()
        page.waitFor(() => !location.pathname.startsWith("/Login"))
        page.close()
        // shown that once
        bob.goto("/qapps/Household/People/List" + HOME)
        bob.getByRole("link", {name: "Sam Jones"}).first().click()
        shows(bob, "Sign-in help")
        return {username, again: bob.text().includes("Sign-in code for")}
    },
    then({username, again}) {
        username == "HHW_SAM"
        again == false
    }
})

feature("the old password works no more, the new one does, and the child is told who helped", {
    when() {
        const old = session().post("/rest/login", {json: {username: "HHW_SAM", password: PASSWORD}}).status
        sam.close()
        sam = signIn("HHW_SAM", NEXT)
        sam.waitFor(() => !location.pathname.startsWith("/Login"))
        sam.goto("/qapps/Household/People/List" + HOME)
        shows(sam, "Jones Household")
        // told on Today's page of notices, and by whom in the notice itself, which the page does not say
        sam.goto("/qapps/Today/Notifications" + HOME)
        shows(sam, "The password of your account was set with a sign-in code")
        sam.goto("/qapps/Household/HomeTest" + HOME)
        shows(sam, "Notices:")
        return {old, notices: sam.text()}
    },
    then({old, notices}) {
        old == 401
        /"label":"Code made by","value":"Bob Jones"/.test(notices) == true
    }
})
