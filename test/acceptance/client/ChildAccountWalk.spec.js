// A child's account from first to last, in the browser (plan/design-core-apps.md §16.3 ChildAccountWalk): Bob, who organizes the Jones
// household, adds Tim in steps on his phone and hands over a link; Tim makes an account by it with no email address and
// chooses the password, forgets it, and is back in by a code that Bob makes; Tim is told who helped. Bob never has Tim's password,
// and does not open Tim's note, nor Tim's room with Carol, nor the location that Tim shares there.
// Run: ./moq accept mr-home --spec ChildAccountWalk
const PASSWORD = "Lantern-quartz-41!"
const NEXT = "Harbor-violet-72!"
const HOME = "?householdPartyId=HHW_JONES"
const phone = {width: 390, height: 844}
let bob, tim, carol, link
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
        tim?.close()
        carol?.close()
    }
})

feature("an organizer adds a child in steps, reads what that gives, and has a link to hand over", {
    when() {
        bob.goto("/qapps/Household/People/List" + HOME)
        bob.getByRole("link", {name: "Add a person"}).first().click()
        bob.waitFor(() => !!document.querySelector("[name=firstName]"))
        bob.fill("[name=firstName]", "Tim")
        bob.fill("[name=lastName]", "Jones")
        bob.getByText("Child", {exact: true}).first().click()
        button(bob, "Next").click()
        shows(bob, "How will Tim sign in?")
        button(bob, "Next").click()
        shows(bob, "Adds a child, Tim Jones, to Jones Household with Today, Commons, Comms, Maps, Media, Chores, Home Lab, Household.")
        const said = bob.text()
        button(bob, "Add them").click()
        shows(bob, "The link for Tim Jones")
        link = bob.evaluate(() => Array.from(document.querySelectorAll("input")).map(each => each.value).find(value => value.includes("/h/")))
        return {said}
    },
    then({said}) {
        said.includes("Tim Jones chooses the password.") == true
        /\/h\/[\w-]{20,}$/.test(link) == true
    }
})

feature("the child makes an account by the link, with no email address and a password of their own, and is in the household", {
    when() {
        const guest = browser.newPage({viewport: phone, timeout: 30})
        guest.goto(link.replace(/^https?:\/\/[^/]+/, ""))
        shows(guest, "invites Tim Jones to Jones Household, as a child.")
        const told = guest.text()
        guest.fill("[name=username]", "HHW_TIM")
        guest.fill("[name=newPassword]", PASSWORD)
        guest.fill("[name=newPasswordVerify]", PASSWORD)
        button(guest, "Make my account and join").click()
        shows(guest, "You are in Jones Household")
        guest.close()
        tim = signIn("HHW_TIM", PASSWORD)
        tim.waitFor(() => !location.pathname.startsWith("/Login"))
        tim.goto("/qapps/Household/People/MemberDetail" + HOME)
        shows(tim, "What others can see of me")
        return {told, own: tim.text()}
    },
    then({told, own}) {
        told.includes("Only you know this password.") == true
        own.includes("Tim Jones") == true
        // a child's place is an organizer's to end
        own.includes("Leave this household") == false
    }
})

feature("the password forgotten, an organizer makes a code, and the child chooses a new password with it", {
    when() {
        bob.goto("/qapps/Household/People/List" + HOME)
        bob.getByRole("link", {name: "Tim Jones"}).first().click()
        shows(bob, "Sign-in help")
        button(bob, "Make a sign-in code").click()
        shows(bob, "Sign-in code for Tim Jones")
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
        bob.getByRole("link", {name: "Tim Jones"}).first().click()
        shows(bob, "Sign-in help")
        return {username, again: bob.text().includes("Sign-in code for")}
    },
    then({username, again}) {
        username == "HHW_TIM"
        again == false
    }
})

feature("the old password works no more, the new one does, and the child is told who helped", {
    when() {
        const old = session().post("/rest/login", {json: {username: "HHW_TIM", password: PASSWORD}}).status
        tim.close()
        tim = signIn("HHW_TIM", NEXT)
        tim.waitFor(() => !location.pathname.startsWith("/Login"))
        tim.goto("/qapps/Household/People/List" + HOME)
        shows(tim, "Jones Household")
        // told on Today's page of notices, and by whom in the notice itself, which the page does not say
        tim.goto("/qapps/Today/Notifications" + HOME)
        shows(tim, "The password of your account was set with a sign-in code")
        tim.goto("/qapps/Household/HomeTest" + HOME)
        shows(tim, "Notices:")
        return {old, notices: tim.text()}
    },
    then({old, notices}) {
        old == 401
        /"label":"Code made by","value":"Bob Jones"/.test(notices) == true
    }
})

feature("the child's note, room and location are open to whom the child chose, and not to the organizer who helped", {
    when() {
        tim = signIn("HHW_TIM", NEXT)
        tim.waitFor(() => !location.pathname.startsWith("/Login"))
        tim.goto("/qapps/Today" + HOME)
        tim.click("#m-quick-create-menu")
        tim.locator(".q-menu").getByText("Note", {exact: true}).first().click()
        tim.locator(".q-dialog [name=noteText]").waitFor()
        tim.fill(".q-dialog [name=noteText]", "A surprise for Dad")
        tim.locator(".q-dialog button[type=submit]").first().click()
        tim.waitFor(() => !document.querySelector(".q-dialog"))

        const asks = (user, password) => {
            const from = session({user, password})
            const base = {householdPartyId: "HHW_JONES"}
            return {
                get: (path, params) => from.get("/apps/" + path, {params: {...base, ...params}, accept: "json"}).text,
                post: (path, form) => from.post("/apps/" + path, {form: {...base, ...form}, accept: "json"}).json()
            }
        }
        const child = asks("HHW_TIM", NEXT)
        const [{wikiPageId}] = JSON.parse(child.get("HomeCommons/Notes/notes")).noteList
        const {chatRoomId} = child.post("HomeComms/Chat/createDirect", {userIds: "HHW_CAROL"})
        child.post("HomeComms/Chat/send", {chatRoomId, body: "The cake is at your place"})
        const {shareId, eventSeq} = child.post("HomeComms/Chat/sendLiveLocation", {chatRoomId, thruDate: String(Date.now() + 3600000)})
        const position = {latitude: "61.5", longitude: "7.5", accuracy: "10", observedDate: String(Date.now())}
        child.post("HomeComms/Chat/reportLiveLocation", {shareId, ...position})
        const sees = (who, note = wikiPageId, room = chatRoomId) => ({
            note: who.get("HomeCommons/Notes/note", {wikiPageId: note}),
            room: who.get("HomeComms/Chat/roomView", {chatRoomId: room}),
            location: who.get("HomeComms/Chat/liveLocation", {chatRoomId: room, eventSeq: String(eventSeq)}),
            shares: who.get("maps/Browse/locationShares", {profileId: "HOME"})
        })
        const organizer = asks("HHW_BOB", PASSWORD)
        carol = browser.newPage({user: "HHW_CAROL", password: PASSWORD, viewport: phone, timeout: 30})
        carol.allowProblems(/userPhoto|activeCalls/)
        carol.goto("/qapps/HomeComms/Chat" + HOME + "&chatRoomId=" + chatRoomId)
        shows(carol, "The cake is at your place")
        return {
            own: child.get("HomeCommons/Notes/note", {wikiPageId}),
            member: sees(asks("HHW_CAROL", PASSWORD)),
            organizer: sees(organizer),
            nothing: sees(organizer, "NONE", "NONE"),
            ids: [wikiPageId, chatRoomId],
            rooms: organizer.get("HomeComms/Chat/chatData")
        }
    },
    then({own, member, organizer, nothing, ids, rooms}) {
        own.includes("A surprise for Dad") == true
        member.note.includes("surprise") == false
        member.room.includes("The cake is at your place") == true
        JSON.parse(member.location).latest.latitude == 61.5
        JSON.parse(member.shares).locationShares.length == 1
        // the organizer has the answers for what is not there
        const [note, room] = ids
        organizer.note.replaceAll(note, "NONE") == nothing.note
        organizer.room.replaceAll(room, "NONE") == nothing.room
        organizer.location == nothing.location
        JSON.parse(organizer.location).reasonCode == "notFound"
        JSON.parse(organizer.shares).locationShares.length == 0
        rooms.includes("The cake") == false
        rooms.includes("roomList") == true
    }
})
