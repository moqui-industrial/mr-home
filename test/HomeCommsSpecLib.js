// The people of the specs of HOME's Comms, made by a prefix, and what they ask as a page of HOME or of BOSS asks it: Bob Jones works at Bob Jones Consulting
// with Fay and lives with Carol and their child Sam; Gail is a guest there. Dot and her child Kim are another household. Carol keeps the addresses of
// Ned and of Kim among her own contacts. CC0.
const Access = () => ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const KEYS = ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"]
function lib(kit) {
    const {prefix, call} = kit
    const home = ec.resource.script("component://mr-home/test/HomeSpecLib.js").lib(kit)
    const {id, make, change, rows, system, organization, person, joins} = home
    const [surname, domain] = [prefix[0] + prefix.slice(1).toLowerCase(), "@" + prefix.toLowerCase() + ".example.com"]
    const names = userIds =>
        Array.from(userIds || [], userId => String(userId).replace(prefix + "_", ""))
            .sort()
            .join()

    // body() as a request of the person's own. Nothing here asks how they signed in, so no password is hashed
    function request(name, body) {
        if (!ec.user.internalLoginUser(id(name))) throw new Error(name + " is not signed in")
        try {
            return body()
        } finally {
            ec.message.clearErrors()
            for (const key of KEYS) ec.user.context.remove(key)
            ec.user.internalLoginUser("john.doe")
        }
    }
    const page = (name, path, parameters = {}, method = null) =>
        request(name, () => {
            const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml")
            const {output, errorMessages} = test.render(path, parameters, method)
            return errorMessages.length ? "error: " + errorMessages.join(" | ") : String(output || "")
        })
    const HOME = {householdPartyId: id("JONES")}
    const json = (name, path, parameters, method) => {
        const out = page(name, path, parameters, method)
        return out.startsWith("error:") ? {error: out} : JSON.parse(out || "{}")
    }
    // a service as one of them, called by HOME's Comms in their household, or with none, for Bob by BOSS's: its answer, or {error}
    const run = (name, home, service, parameters) =>
        request(name, () => {
            if (home && !Access().enterHousehold(id(home))) throw new Error(name + " is not in the household")
            const root =
                home || name !== "BOB" ? "component://mr-home/screen/HomeComms.xml" : "component://mr-boss/screen/Comms.xml"
            ec.artifactExecution.push(root, "AT_XML_SCREEN", "AUTHZA_ALL", true)
            try {
                const out = ec.service.sync().name(service).parameters(parameters).call() || {}
                return ec.message.hasError() ? {error: ec.message.getErrorsString()} : out
            } catch (error) {
                return {error: String(error.message)}
            } finally {
                ec.artifactExecution.pop()
            }
        })
    const room = (roomName, members, fields = {}) => {
        const chatRoomId = id(roomName)
        make("moqui.chat.ChatRoom", {
            chatRoomId,
            roomName,
            roomTypeEnumId: "CrtPrivate",
            visibilityEnumId: "CrvMembers",
            createdDate: ec.user.nowTimestamp,
            ...fields
        })
        for (const userId of members.map(id)) make("moqui.chat.ChatRoomMember", {chatRoomId, chatActorId: userId, userId})
        return chatRoomId
    }
    const contact = (name, home, firstName, emailAddress, contactNumber) =>
        run(name, home, "mantle.party.ContactBookServices.create#PersonalContact", {
            firstName,
            lastName: surname,
            emailAddress,
            ...(contactNumber ? {countryCode: "1", areaCode: "801", contactNumber} : {})
        })
    // Everybody of people: the id of the household's own room
    function setUp(people) {
        system(() => {
            organization("JONES", true)
            organization("SMITH", true)
            organization("WORK", false)
            for (const name of people) {
                person(name)
                change("moqui.security.UserAccount", {
                    userId: id(name),
                    userFullName: name + " " + surname,
                    emailAddress: (name === "NED" ? "Ned" : name.toLowerCase()) + domain
                })
                make("moqui.chat.ChatActor", {chatActorId: id(name), userId: id(name), kindEnumId: "CakLocal"})
            }
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("GAIL", "JONES", "Guest", "GUEST")
            joins("DOT", "SMITH", "Member", "ORGANIZER")
            joins("KIM", "SMITH", "Child", "CHILD")
            for (const name of ["BOB", "FAY"]) {
                make("mantle.party.PartyRelationship", {
                    relationshipTypeEnumId: "PrtEmployee",
                    fromPartyId: id(name),
                    toPartyId: id("WORK"),
                    toRoleTypeId: "OrgInternal",
                    fromDate: 0
                })
                make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id(name), fromDate: 0})
            }
            room("PICNIC", ["CAROL", "GAIL"])
            // what they share here is no acquaintance: every user may be in it, or it is of the business's work
            room("NEWS", ["BOB", "CAROL", "DOT", "FAY"], {roomTypeEnumId: "CrtPublic", visibilityEnumId: "CrvUsers"})
        })
        run("BOB", "JONES", "mantle.party.HouseholdServices.make#SharedThings", {organizationPartyId: id("JONES")})
        contact("CAROL", "JONES", "Ned", "Ned" + domain, "555-0141")
        contact("CAROL", "JONES", "Kim", "kim" + domain)
        return rows("mantle.party.HouseholdProfile", {organizationPartyId: id("JONES")})[0].chatRoomId
    }
    return {...home, call, names, request, page, HOME, json, run, room, contact, setUp}
}
;({lib})
