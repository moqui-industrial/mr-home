// The page of an invitation at its address (/h/<token>, the token route h; screen/JoinHousehold.xml): a guest makes an account by it, and
// what comes next is told to their session alone. The invitation is the one test/JoinHousehold.spec.js leaves.
// Run: ./moq test-client mr-home --serve --spec JoinHousehold
const path = "/h/hhj-client-invitation"
feature("an account is made at the invitation's address, and only that session is told so", {
    when() {
        const page = http => http.get(path + ".qvt").text
        const guest = session()
        const shell = guest.get(path)
        const before = page(guest)
        const form = {username: "HHJ_DAN", newPassword: "Lantern-quartz-41!", newPasswordVerify: "Lantern-quartz-41!"}
        // the way to the sign-in page and back names no token
        const signIn = session()
        signIn.get(path)
        const toSignIn = signIn.post(path + "/signIn", {form: {}})
        const made = guest.post(path + "/createAccount", {form})
        return {shell: shell.status, before, toSignIn, made: made.status, own: page(guest), other: page(session())}
    },
    then({shell, before, toSignIn, made, own, other}) {
        shell == 200
        before.includes("invites Dan Jones to JONES HHJ, as a guest.") && before.includes(path + "/createAccount")
        toSignIn.status == 302 && String(toSignIn.header("Location")).endsWith("/Login")
        made == 302
        own.includes("You are in JONES HHJ")
        other.includes("This invitation is no longer valid") && !other.includes("JONES HHJ")
    }
})
