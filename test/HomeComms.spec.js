// HOME's Comms (screen/HomeComms.xml, service/ironstone/home/Comms.js; plan/design-core-apps.md §7): Bob Jones works at Bob Jones Consulting with Fay and
// lives with Carol and their child Sam; Gail is a guest there. Dot and her child Kim are another household. Carol keeps the addresses of
// Ned and of Kim among her own contacts. Each is asked as the page of HOME or of BOSS asks.
// Run: ./moq test mr-home --spec HomeComms
const {id, make, change, rows, system, organization, person, joins} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HCM", call, login, signedInAgo})
const Access = () => ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const CHAT = "org.moqui.chat.ChatServices."
const MAIL = "org.moqui.mail.EmailClientServices."
const WORK = "mantle.work.effort.WorkEffort"
const ALL = ["BOB", "CAROL", "SAM", "GAIL", "FAY", "DOT", "KIM", "NED"]
const KEYS = ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"]
const names = userIds =>
    Array.from(userIds || [], userId => String(userId).replace("HCM_", ""))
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
        const root = home || name !== "BOB" ? "component://mr-home/screen/HomeComms.xml" : "component://mr-boss/screen/Comms.xml"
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
        lastName: "Hcm",
        emailAddress,
        ...(contactNumber ? {countryCode: "1", areaCode: "801", contactNumber} : {})
    })
let houseRoomId

spec({
    setupSpec() {
        system(() => {
            organization("JONES", true)
            organization("SMITH", true)
            organization("WORK", false)
            for (const name of ALL) {
                person(name)
                change("moqui.security.UserAccount", {
                    userId: id(name),
                    userFullName: name + " Hcm",
                    emailAddress: name.toLowerCase() + "@hcm.example.com"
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
        houseRoomId = rows("mantle.party.HouseholdProfile", {organizationPartyId: id("JONES")})[0].chatRoomId
        contact("CAROL", "JONES", "Ned", "Ned@hcm.example.com", "555-0141")
        contact("CAROL", "JONES", "Kim", "kim@hcm.example.com")
    }
})

feature("each finds the people of their household and rooms, and an adult those of their contacts", {
    when() {
        const others = ALL.map(id)
        const reach = (name, home) =>
            names(
                others.filter(
                    userId =>
                        !Array.from(run(name, home, CHAT + "get#RefusedUsers", {userIdList: others}).refusedUserIdList).includes(
                            userId
                        )
                )
            )
        const found = (name, path = "HomeComms/Chat/searchUsers") =>
            names(
                json(name, "apps/" + path, {term: "hcm", ...(path.startsWith("Home") ? HOME : {})}, "post").map(row => row.value)
            )
        return {
            carol: reach("CAROL", "JONES"),
            sam: reach("SAM", "JONES"),
            gail: reach("GAIL", "JONES"),
            find: ["CAROL", "SAM", "GAIL"].map(name => found(name)),
            work: found("BOB", "Comms/Chat/searchUsers"),
            refused: run("DOT", "SMITH", CHAT + "create#Room", {roomTypeEnumId: "CrtDirect", memberUserIdList: [id("SAM")]})
                .error,
            direct: run("SAM", "JONES", CHAT + "create#Room", {roomTypeEnumId: "CrtDirect", memberUserIdList: [id("GAIL")]})
                .chatRoomId
        }
    },
    then(it) {
        it.carol == "BOB,CAROL,GAIL,NED,SAM"
        it.sam == "BOB,CAROL,GAIL,SAM"
        it.gail == "CAROL,GAIL"
        it.find == ["BOB,GAIL,NED,SAM", "BOB,CAROL,GAIL", "CAROL"]
        it.work.includes("FAY") && !/SAM|GAIL|CAROL/.test(it.work)
        it.refused.includes("not found")
        !!it.direct
    }
})

feature(
    "a place on the map is shared with the same people, also by who has no Comms, and with a child by the group of the household",
    {
        when() {
            // Comms is off for Dot
            const {householdMemberId} = rows("mantle.party.HouseholdMember", {partyId: id("DOT")})[0]
            const off = run("DOT", "SMITH", "ironstone.home.AccessServices.store#MemberApp", {
                householdPartyId: id("SMITH"),
                householdMemberId,
                appKey: "HomeComms",
                on: false
            })
            const offered = name => names(json(name, "apps/maps/Browse/shareUsers", {term: "hcm"}).map(row => row.value))
            const share = (name, entry) =>
                json(
                    name,
                    "apps/maps/Browse/createShare",
                    {audience: JSON.stringify([entry]), thruDate: Date.now() + 3600000},
                    "post"
                )
            const withUser = userId => share("CAROL", {audienceTypeEnumId: "LsaUser", userId})
            const {audienceUserGroupId: userGroupId} = rows("mantle.party.HouseholdProfile", {
                organizationPartyId: id("SMITH")
            })[0]
            // Dot and her child are in no chat room together
            const {shareId} = share("DOT", {audienceTypeEnumId: "LsaUserGroup", userGroupId})
            const {suites} = json("DOT", "shellData", {})
            const seen = run("KIM", "SMITH", "org.moqui.maps.LocationServices.find#SharedWithMe", {}).shareList
            return {
                off: off.error,
                offered: [offered("CAROL"), offered("DOT")],
                // of the business, of another household, and of hers
                shares: ["EX_JOHN_DOE", id("FAY"), id("DOT"), id("SAM")].map(userId => !!withUser(userId).shareId),
                child: Array.from(seen || [], row => row.shareId).includes(shareId),
                shell: suites.home.shell,
                chat: page("DOT", "apps/HomeComms/Chat/chatData", {householdPartyId: id("SMITH")})
            }
        },
        then({off, offered, shares, child, shell, chat}) {
            off == null
            offered == ["BOB,GAIL,NED,SAM", "KIM"]
            shares == [false, false, false, true]
            child == true
            // no button that opens nothing
            ;[shell.trayChat, shell.trayDialer, shell.mailScreen, shell.messagesScreen, shell.callsScreen].filter(Boolean)
                .length == 0
            chat.startsWith("{") == false
        }
    }
)

feature("no room at home is every user's, and one of the business is not offered there", {
    when() {
        const make = (name, home) =>
            run(name, home, CHAT + "create#Room", {roomTypeEnumId: "CrtPublic", roomName: "Open " + name})
        const joinable = (name, home) =>
            names(
                Array.from(run(name, home, CHAT + "find#Rooms", {includeJoinable: true}).roomList || [], row => row.chatRoomId)
            ).includes("LOBBY")
        system(() => room("LOBBY", ["FAY"], {roomTypeEnumId: "CrtPublic", visibilityEnumId: "CrvUsers"}))
        const level = (name, home) => run(name, home, CHAT + "get#RoomAccess", {chatRoomId: id("LOBBY")}).level
        return {
            made: make("CAROL", "JONES").error,
            atWork: make("BOB", null).chatRoomId,
            changed: run("BOB", null, CHAT + "update#Room", {chatRoomId: houseRoomId, visibilityEnumId: "CrvUsers"}).error,
            offered: [joinable("BOB", "JONES"), joinable("CAROL", "JONES"), joinable("BOB", null)],
            levels: [level("BOB", "JONES"), level("CAROL", null), level("BOB", null)]
        }
    },
    then({made, atWork, changed, offered, levels}) {
        made.includes("A room here is for its members")
        !!atWork
        !!changed
        offered.join() == "false,false,true"
        levels.join() == "0,0,1"
    }
})

feature("a mail account at home is one person's, and its mail goes on nobody's record by itself", {
    when() {
        const account = (name, home, accountKindEnumId, more = {}) =>
            run(name, home, MAIL + "create#EmailAccount", {
                accountKindEnumId,
                emailAddress: name.toLowerCase() + accountKindEnumId + "@hcm.example.com",
                storeHost: "imap.example.com",
                smtpHost: "smtp.example.com",
                ...more
            })
        const filing = ({emailAccountId}) =>
            emailAccountId && rows("moqui.basic.email.EmailAccount", {emailAccountId})[0].recordFilingEnumId
        const own = account("CAROL", "JONES", "EakExternal", {recordFilingEnumId: "ErfAllMatches"})
        const changed = run("CAROL", "JONES", "org.moqui.comms.MailSettingsServices.save#AccountOptions", {
            emailAccountId: own.emailAccountId,
            accountKindEnumId: "EakShared",
            memberUserIds: id("BOB")
        })
        return {
            own: filing(own),
            shared: account("CAROL", "JONES", "EakShared").error,
            changed: changed.error,
            member: run("CAROL", "JONES", MAIL + "add#EmailAccountUser", {emailAccountId: own.emailAccountId, userId: id("BOB")})
                .error,
            hosted: filing(
                system(() =>
                    call(MAIL + "create#EmailAccount", {
                        accountKindEnumId: "EakHosted",
                        emailAddress: "carol.here@hcm.example.com",
                        ownerUserId: id("CAROL")
                    })
                )
            ),
            atWork: filing(account("BOB", null, "EakShared"))
        }
    },
    then(it) {
        it.own == "ErfLinkedOnly"
        ;[it.shared, it.changed, it.member].every(error => error.includes("A mail account at home is one person's own"))
        it.hosted == "ErfLinkedOnly"
        it.atWork == "ErfAllMatches"
    }
})

feature("a message becomes a task or an event of one's own, and is put on a contact but not on a person of the household", {
    when() {
        const {event} = json(
            "SAM",
            "apps/HomeComms/Chat/send",
            {...HOME, chatRoomId: houseRoomId, body: "Feed the cat on Friday"},
            "post"
        )
        const eventSeq = event?.eventSeq
        // a page that names no household writes nothing
        const nowhere = page("SAM", "apps/HomeComms/Chat/send", {chatRoomId: houseRoomId, body: "Lost"}, "post")
        const from = (name, kind) =>
            json(name, "apps/HomeComms/Chat/createFrom", {...HOME, chatRoomId: houseRoomId, eventSeq, kind}, "post")
        const [task, day, request] = ["task", "event", "request"].map(kind => from("CAROL", kind))
        const work = made => (made.recordId ? rows(WORK, {workEffortId: made.recordId})[0] : null)
        const ned = rows("mantle.party.Party", {privateOwnerUserId: id("CAROL")}).find(
            party => rows("mantle.party.Person", {partyId: party.partyId, firstName: "Ned"}).length
        )
        const file = recordId =>
            json(
                "CAROL",
                "apps/HomeComms/Chat/fileOnRecord",
                {
                    ...HOME,
                    chatRoomId: houseRoomId,
                    eventSeq,
                    record: "mantle.party.Party|" + recordId,
                    recordEntityName: "mantle.party.Party",
                    recordId
                },
                "post"
            )
        return {
            eventSeq,
            nowhere,
            task,
            owner: work(task)?.ownerPartyId,
            day,
            kind: work(day)?.workEffortTypeEnumId,
            request,
            onNed: file(ned.partyId),
            onBob: file(id("BOB"))
        }
    },
    then(it) {
        it.eventSeq > 0
        it.nowhere.startsWith("error:") == true
        it.owner == id("CAROL")
        it.task.url.startsWith("/qapps/HomeCommons/Tasks/TaskDetail?") == true
        it.task.messageInfos[0].message == "The task is made"
        it.kind == "WetEvent"
        it.day.url.startsWith("/qapps/HomeCommons/Calendar/EventDetail?") == true
        !!it.request.error && !it.request.recordId
        !it.onNed.error
        !!it.onBob.error
    }
})

feature("a mail and a call know the household's people and contacts, as they show themselves", {
    when() {
        const {find, one} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js")
        system(() => {
            for (const [name, infoString] of [
                ["BOB", "bob.home@hcm.example.com"],
                ["SAM", "sam.home@hcm.example.com"]
            ]) {
                const {contactMechId} = make("mantle.party.contact.ContactMech", {
                    contactMechTypeEnumId: "CmtEmailAddress",
                    infoString
                })
                make("mantle.party.contact.PartyContactMech", {
                    partyId: id(name),
                    contactMechId,
                    contactMechPurposeId: "EmailPrimary",
                    fromDate: 0
                })
            }
            const [place] = rows("mantle.party.HouseholdMember", {partyId: id("BOB"), organizationPartyId: id("JONES")})
            change("mantle.party.HouseholdMember", {householdMemberId: place.householdMemberId, showsContact: "Y"})
        })
        const offers = (name, term) =>
            Array.from(
                run(name, "JONES", "org.moqui.comms.ComposeServices.search#Recipients", {term}).optionList || [],
                row => row.label
            )
                .sort()
                .join()
        const dial = (name, text) =>
            Array.from(
                run(name, "JONES", "org.moqui.call.CallHandlingServices.search#Dialable", {text}).resultList || [],
                row => row.name
            ).join()
        return {
            mail: offers("CAROL", "home@hcm"),
            ned: offers("CAROL", "Ned"),
            others: offers("BOB", "Ned"),
            dial: [dial("CAROL", "Ned"), dial("BOB", "Ned")].join("/"),
            rings: Array.from(
                run("CAROL", "JONES", "ironstone.home.CommsServices.get#CallContext", {number: "+18015550141"}).contactList || [],
                row => row.name
            ).join()
        }
    },
    then(it) {
        it.mail == "BOB Jones <bob.home@hcm.example.com>"
        it.ned == "Ned Hcm <Ned@hcm.example.com>"
        it.others == ""
        it.dial == "Ned Hcm/"
        it.rings == "Ned Hcm"
    }
})

feature("the household's room is each member's and child's, and nobody sees a room they are not in", {
    when() {
        const roomsOf = name => json(name, "apps/HomeComms/Chat/chatData", HOME).roomList?.map(row => row.chatRoomId) || []
        system(() => room("SECRET", ["CAROL", "SAM"]))
        const read = (name, chatRoomId) => run(name, "JONES", CHAT + "get#RoomAccess", {chatRoomId}).level || 0
        return {
            in: ["BOB", "CAROL", "SAM", "GAIL"].filter(name => roomsOf(name).includes(houseRoomId)).join(),
            secret: ["BOB", "CAROL", "SAM", "GAIL"].filter(name => roomsOf(name).includes(id("SECRET"))).join(),
            organizer: read("BOB", id("SECRET")),
            guest: read("GAIL", houseRoomId)
        }
    },
    then(it) {
        it.in == "BOB,CAROL,SAM"
        it.secret == "CAROL,SAM"
        it.organizer == 0
        it.guest == 0
    }
})
