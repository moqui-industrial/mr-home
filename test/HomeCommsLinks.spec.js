// Links to the right Comms app (docs/tools/Comms.md of mr-moqui, "Links to Comms"; plan/design-core-apps.md §7): Bob Jones has the business's apps and
// HOME's, his wife Carol HOME's, Fay the business's, and Gus neither. Each is led into the one of the page
// or of the room where they have both, and into the one they may open where not.
// Run: ./moq test mr-home --spec HomeCommsLinks
const {id, make, system, organization, person, joins, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HCL", call, login, signedInAgo})
const CHAT = "org.moqui.chat.ChatServices."
const capture = ec.factory.getTool("NotificationCapture")
const Links = () => ec.resource.script("component://framework/service/org/moqui/ui/CommsLinks.js")
const [HOME, WORK] = ["/qapps/HomeComms", "/qapps/Comms"]
const PEOPLE = ["BOB", "CAROL", "FAY", "GUS"]
const roomPath = room => "/Chat?chatRoomId=" + id(room)
// of a household's room HOME's link names the household too, for who is in several
const homePath = room => HOME + roomPath(room) + "&householdPartyId=" + id("JONES")

// the person's request to a path of the site, in a suite as its pages say
function request(name, path, parameters, suite, method = "get") {
    login(id(name), PASSWORD)
    try {
        const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml")
        return test.header("X-Moqui-Suite", suite || "").render(path, parameters || {}, method)
    } finally {
        ec.message.clearErrors()
        for (const key of ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"]) ec.user.context.remove(key)
        login("john.doe")
    }
}
const room = (roomName, members) => {
    make("moqui.chat.ChatRoom", {chatRoomId: id(roomName), roomName, roomTypeEnumId: "CrtPrivate", createdDate: ec.user.nowTimestamp})
    for (const userId of members.map(id)) make("moqui.chat.ChatRoomMember", {chatRoomId: id(roomName), chatActorId: userId, userId})
}
// who got which link of the notifications of a topic: {"/qapps/Comms/Chat?...": "BOB,FAY"}
function told(topic, action) {
    capture.clear()
    capture.enable()
    try {
        system(action)
        ec.factory.waitWorkerPoolEmpty(50)
        const out = {}
        for (const {link, userIds} of capture.getMessages(topic))
            out[link] = [out[link], ...Array.from(userIds, userId => userId.replace("HCL_", ""))].filter(Boolean).sort().join()
        return out
    } finally {
        capture.disable()
        capture.clear()
    }
}

spec({
    setupSpec() {
        system(() => {
            organization("JONES", true)
            organization("WORK", false)
            for (const name of PEOPLE) {
                person(name, true)
                make("moqui.chat.ChatActor", {chatActorId: id(name), userId: id(name), kindEnumId: "CakLocal"})
            }
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            for (const name of ["BOB", "FAY"]) make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id(name), fromDate: 0})
            room("MIXED", PEOPLE)
            room("HOUSE", ["BOB", "CAROL"])
            call("update#mantle.party.HouseholdProfile", {organizationPartyId: id("JONES"), chatRoomId: id("HOUSE")})
        })
    }
})

feature("a page's own links go to the Comms app of its suite, else to the one the person may open", {
    when() {
        const config = (name, suite) => {
            const {calls} = withProperty("webapp_notification_endpoint", "/notws", () => JSON.parse(request(name, "qapps/clientConfig", {}, suite).output))
            return [calls.appRoot, ...calls.appRoots.map(root => root.path)].join()
        }
        return {
            atHome: config("BOB", "home"),
            atWork: config("BOB", "business"),
            carol: config("CAROL", "home"),
            fay: config("FAY", "business"),
            gus: config("GUS")
        }
    },
    then({atHome, atWork, carol, fay, gus}) {
        atHome == [HOME, HOME, WORK].join()
        atWork == [WORK, WORK, HOME].join()
        carol == [HOME, HOME].join()
        fay == [WORK, WORK].join()
        // who may open none has the one of the setting, and none to open
        gus == WORK
    }
})

feature("a mention leads each into the Comms app they may open, and who has both into the one of the room", {
    when() {
        const mention = (name, users) =>
            told("ChatMention", () =>
                call(CHAT + "notify#Mention", {
                    userIdList: users.map(id),
                    chatRoomId: id(name),
                    eventSeq: 1,
                    roomName: name,
                    authorUserId: "EX_JOHN_DOE",
                    authorName: "John",
                    bodyText: "Hello"
                })
            )
        return {mixed: mention("MIXED", PEOPLE), house: mention("HOUSE", ["BOB", "CAROL"])}
    },
    then({mixed, house}) {
        mixed[WORK + roomPath("MIXED")] == "BOB,FAY,GUS"
        mixed[HOME + roomPath("MIXED")] == "CAROL"
        Object.keys(mixed).length == 2
        house[homePath("HOUSE")] == "BOB,CAROL"
        Object.keys(house).length == 1
    }
})

feature(
    "a room among the people of one household is of HOME, but for two who work together too, and so is that of a household's record",
    {
        when() {
            const suite = name => {
                const {suite, pageParameters} = system(() =>
                    call("ironstone.home.CommsServices.get#RoomSuite", {chatRoomId: id(name)})
                )
                return [suite, pageParameters?.householdPartyId?.replace("HCL_", "")].join(":")
            }
            system(() => {
                organization("ELDER", true)
                for (const name of ["HAL", "GAIL"]) {
                    person(name, true)
                    make("moqui.chat.ChatActor", {chatActorId: id(name), userId: id(name), kindEnumId: "CakLocal"})
                }
                joins("HAL", "JONES", "Member", "MEMBER")
                joins("GAIL", "JONES", "Guest", "GUEST")
                for (const name of ["BOB", "CAROL"]) joins(name, "ELDER", "Member", "MEMBER")
                for (const name of ["BOB", "HAL", "FAY"])
                    make("mantle.party.PartyRelationship", {
                        relationshipTypeEnumId: "PrtEmployee",
                        fromPartyId: id(name),
                        toPartyId: id("WORK"),
                        toRoleTypeId: "OrgInternal",
                        fromDate: 0
                    })
                room("GUESTS", ["BOB", "GAIL"])
                room("BOTH", ["BOB", "CAROL"])
                room("DESK", ["BOB", "HAL"])
                room("TEAM", ["BOB", "FAY"])
                room("ALL", ["BOB", "HAL", "CAROL"])
                for (const [name, owner] of [
                    ["LUNCH", "JONES"],
                    ["MEETING", "WORK"]
                ]) {
                    make("mantle.work.effort.WorkEffort", {
                        workEffortId: id(name),
                        workEffortTypeEnumId: "WetEvent",
                        workEffortName: name,
                        ownerPartyId: id(owner)
                    })
                    room(name, ["BOB", "FAY"])
                    call("update#moqui.chat.ChatRoom", {
                        chatRoomId: id(name),
                        recordEntityName: "mantle.work.effort.WorkEffort",
                        recordId: id(name)
                    })
                }
            })
            const mention = told("ChatMention", () =>
                call(CHAT + "notify#Mention", {
                    userIdList: ["BOB", "GAIL"].map(id),
                    chatRoomId: id("GUESTS"),
                    eventSeq: 1,
                    roomName: "G",
                    authorUserId: "EX_JOHN_DOE",
                    authorName: "John",
                    bodyText: "Hello"
                })
            )
            return {
                suites: ["GUESTS", "BOTH", "DESK", "TEAM", "ALL", "LUNCH", "MEETING", "MIXED"].map(
                    name => name + " " + suite(name)
                ),
                mention
            }
        },
        then({suites, mention}) {
            suites ==
                [
                    "GUESTS home:JONES",
                    "BOTH home:",
                    "DESK :",
                    "TEAM :",
                    "ALL home:JONES",
                    "LUNCH home:JONES",
                    "MEETING :",
                    "MIXED :"
                ]
            mention[homePath("GUESTS")] == "BOB,GAIL"
        }
    }
)

feature("a link that is one user's is of their own app, and one that all read is of an app that all of them open", {
    when() {
        const root = name => system(() => Links().appRoot(id(name)))
        const forAll = (name, users) => system(() => Links().linkForAll(roomPath(name), id(name), users.map(id)))
        return {roots: PEOPLE.map(root), family: forAll("HOUSE", ["BOB", "CAROL"]), team: forAll("MIXED", ["BOB", "FAY"]), all: forAll("MIXED", PEOPLE)}
    },
    then({roots, family, team, all}) {
        roots.join() == [WORK, HOME, WORK, WORK].join()
        family == homePath("HOUSE")
        team == WORK + roomPath("MIXED")
        // no app is all of theirs
        all == null
    }
})

feature("the text of a live location has a link only where all of the room may open one app", {
    when() {
        const sent = room => {
            const parameters = {householdPartyId: id("JONES"), chatRoomId: id(room), thruDate: String(Date.now() + 3600000)}
            return JSON.parse(request("BOB", "apps/HomeComms/Chat/sendLiveLocation", parameters, "home", "post").output).event
        }
        const [house, mixed] = [sent("HOUSE"), sent("MIXED")]
        const asks = name => {
            const parameters = {chatRoomId: id("HOUSE"), eventSeq: house.eventSeq}
            const {state, reasonCode} = JSON.parse(request(name, "apps/Comms/Chat/liveLocation", parameters, "business").output)
            return state + " " + reasonCode
        }
        // Fay is not in the room of the household
        return {house: house.body, mixed: mixed.body, inRoom: asks("BOB"), outside: asks("FAY")}
    },
    then({house, mixed, inRoom, outside}) {
        house.includes(HOME + roomPath("HOUSE"))
        // Fay reads it too, whom HOME does not give the location
        mixed.includes("Live updates are in the app") && !mixed.includes("/qapps/")
        inRoom == "live undefined"
        outside == "null notFound"
    }
})

feature("a push to a mixed list goes to the devices of each", {
    requires: ["web-push"],
    when() {
        // .invalid never resolves (RFC 2606): each push fails, and is counted
        for (const name of PEOPLE)
            system(() =>
                make("moqui.security.user.WebPushSubscription", {
                    webPushSubscriptionId: id(name),
                    userId: id(name),
                    pushProviderEnumId: "PushWeb",
                    endpoint: `https://push.hcl-spec.invalid/${name}`,
                    endpointHash: id(name),
                    p256dhKey: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
                    authSecret: "BTBZMqHH6r4Tts7J_aSIgg"
                })
            )
        return system(() =>
            call("org.moqui.ui.NotificationServices.send#WebPush", {
                userIdList: PEOPLE.map(id),
                title: "Call",
                topic: "IncomingCall",
                linkList: Links().roomLinks(id("MIXED"))
            })
        )
    },
    then({sentCount, failedCount}) {
        sentCount == 0
        failedCount == 4
    }
})
