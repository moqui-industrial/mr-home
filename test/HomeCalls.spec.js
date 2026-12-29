// HOME's calls, whiteboards and Inbox, and the way from a chat room to the invitation of a guest (screen/HomeComms.xml; plan/design-core-apps.md §7): Bob Jones
// works at Bob Jones Consulting with Fay and lives with Carol and their child Sam; Gail is a guest there. Carol is in another household too, with Dot.
// Run: ./moq test mr-home --spec HomeCalls
const {id, make, change, rows, system, organization, person, joins} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HCB", call, login, signedInAgo})
const Access = () => ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const WIKI = "org.moqui.resource.WikiServices."
const KEYS = ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"]
const PAGE = "moqui.resource.wiki.WikiPage"

// body() as a request of the person's own, who signed in this many minutes ago. No password is hashed
function request(name, body, minutes = 0) {
    if (!ec.user.internalLoginUser(id(name))) throw new Error(name + " is not signed in")
    signedInAgo(minutes)
    try {
        return body()
    } finally {
        ec.message.clearErrors()
        for (const key of KEYS) ec.user.context.remove(key)
        ec.user.internalLoginUser("john.doe")
    }
}
const show = (name, path, {mode = "qvt", parameters = {}, minutes = 0, method = null} = {}) =>
    request(
        name,
        () => {
            const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml").renderMode(mode)
            const {output, errorMessages} = test.render(path, parameters, method)
            return errorMessages.length ? "error: " + errorMessages.join(" | ") : String(output || "")
        },
        minutes
    )
// the page itself, as the browser asks for it within the app
const page = (name, path, parameters) => show(name, path, {parameters: {...parameters, lastStandalone: "true"}})
const atHome = (householdName = "JONES") => ({householdPartyId: id(householdName)})
const json = (name, path, parameters, method) => JSON.parse(show(name, path, {mode: "text", parameters, method}))
// a service as one of them, in a request of HOME in their household or of BOSS
const run = (name, home, service, parameters) =>
    request(name, () => {
        if (home && !Access().enterHousehold(id(home))) throw new Error(name + " is not in the household")
        ec.artifactExecution.push(
            "component://" + (home ? "mr-home/screen/HomeComms" : "mr-boss/screen/Comms") + ".xml",
            "AT_XML_SCREEN",
            "AUTHZA_ALL",
            true
        )
        try {
            const out = ec.service.sync().name(service).parameters(parameters).call() || {}
            if (ec.message.hasError()) throw new Error(ec.message.getErrorsString())
            return out
        } finally {
            ec.artifactExecution.pop()
        }
    })
const board = (name, home, pageName, {wikiSpaceId, chatRoomId}) =>
    chatRoomId
        ? run(name, home, "org.moqui.chat.RoomBoardServices.create#RoomBoard", {chatRoomId: id(chatRoomId), pageName})
        : run(name, home, WIKI + "create#WikiBoard", {wikiSpaceId, pageName})
const changed = (name, home) =>
    Array.from(run(name, home, "org.moqui.comms.BoardServices.find#ChangedBoards", {}).boardList, row => row.title)
        .sort()
        .join()
const room = (name, members, fields = {}) => {
    const chatRoomId = id(name)
    make("moqui.chat.ChatRoom", {
        chatRoomId,
        roomName: name,
        roomTypeEnumId: "CrtPrivate",
        visibilityEnumId: "CrvMembers",
        createdDate: ec.user.nowTimestamp,
        ...fields
    })
    members.map(id).forEach((userId, index) =>
        make("moqui.chat.ChatRoomMember", {
            chatRoomId,
            chatActorId: userId,
            userId,
            roleEnumId: index ? "CmrMember" : "CmrOwner",
            joinedDate: ec.user.nowTimestamp
        })
    )
}
const now = Date.now()
const talk = (name, chatRoomId, caller, other) => {
    const callSessionId = id(name)
    const startedDate = new Date(now - 3600000)
    make("moqui.call.CallSession", {
        callSessionId,
        chatRoomId: id(chatRoomId),
        kindEnumId: "CskGroup",
        statusId: "CssEnded",
        startedByUserId: id(caller),
        startedDate,
        endedDate: new Date(now - 3500000)
    })
    for (const who of [caller, other]) {
        make("moqui.call.CallParticipant", {
            callParticipantId: callSessionId + who,
            callSessionId,
            userId: id(who),
            roleEnumId: who === caller ? "CprHost" : "CprMember",
            admissionStatusId: "CasAdmitted"
        })
        make("moqui.call.CallUserLog", {
            callSessionId,
            userId: id(who),
            outcomeEnumId: who === caller ? "CuoPlaced" : "CuoAnswered",
            logDate: startedDate,
            durationSeconds: 60
        })
    }
}
const spaceOf = name => rows("mantle.party.HouseholdProfile", {organizationPartyId: id(name)})[0].wikiSpaceId

spec({
    setupSpec() {
        system(() => {
            for (const name of ["JONES", "SMITH"]) organization(name, true)
            organization("WORK", false)
            for (const name of ["BOB", "CAROL", "SAM", "GAIL", "FAY", "DOT"]) {
                person(name)
                change("moqui.security.UserAccount", {userId: id(name), userFullName: name + " Hcb"})
                make("moqui.chat.ChatActor", {chatActorId: id(name), userId: id(name), kindEnumId: "CakLocal"})
            }
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("GAIL", "JONES", "Guest", "GUEST")
            joins("DOT", "SMITH", "Member", "ORGANIZER")
            joins("CAROL", "SMITH", "Member", "MEMBER")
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
            room("PICNIC", ["BOB", "SAM"])
            room("BUYERS", ["BOB", "FAY"])
            talk("FAMILY", "PICNIC", "SAM", "BOB")
            talk("OFFICE", "BUYERS", "BOB", "FAY")
            make("moqui.call.VoicemailBox", {
                voicemailBoxId: id("BOX"),
                userId: id("CAROL"),
                attachAudio: "N",
                attachTranscript: "N"
            })
            make("moqui.call.Voicemail", {
                voicemailId: id("VM"),
                voicemailBoxId: id("BOX"),
                fromNumber: "+18015550141",
                receivedDate: new Date(now),
                durationMs: 3000,
                folder: "inbox",
                statusId: "VmsStored"
            })
        })
        for (const [who, where] of [
            ["BOB", "JONES"],
            ["DOT", "SMITH"]
        ])
            run(who, where, "mantle.party.HouseholdServices.make#SharedThings", {organizationPartyId: id(where)})
    }
})

feature(
    "the whiteboards somebody changed lately are of the household in use or of its people's rooms at home, and of no household at work",
    {
        when() {
            board("BOB", "JONES", "Kitchen", {wikiSpaceId: spaceOf("JONES")})
            board("CAROL", "JONES", "Garden", {wikiSpaceId: spaceOf("JONES")})
            board("CAROL", "SMITH", "Garage", {wikiSpaceId: spaceOf("SMITH")})
            board("BOB", "JONES", "Picnic table", {chatRoomId: "PICNIC"})
            board("BOB", null, "Order plan", {chatRoomId: "BUYERS"})
            // Bob changes many pages at work after them, which take no place of the household's
            const {wikiSpaceId} = rows("moqui.chat.ChatRoom", {chatRoomId: id("BUYERS")})[0]
            system(() => {
                for (let i = 0; i < 41; i++) {
                    const {wikiPageId} = make(PAGE, {wikiPageId: id("P" + i), wikiSpaceId, pagePath: "Page " + i})
                    make("moqui.resource.wiki.WikiPageHistory", {
                        wikiPageId,
                        historySeqId: "01",
                        userId: id("BOB"),
                        changeDateTime: new Date(now + 60000 + i)
                    })
                }
            })
            const home = changed("BOB", "JONES")
            system(() => {
                for (const {wikiPageId, historySeqId} of rows("moqui.resource.wiki.WikiPageHistory", {userId: id("BOB")}).filter(
                    row => row.wikiPageId.startsWith(id("P"))
                ))
                    change("moqui.resource.wiki.WikiPageHistory", {
                        wikiPageId,
                        historySeqId,
                        changeDateTime: new Date(now - 86400000)
                    })
            })
            const work = changed("BOB", null)
            const carol = [changed("CAROL", "JONES"), changed("CAROL", "SMITH")]
            const list = json("BOB", "apps/HomeComms/Boards/Board/notesBoards", atHome())
            const own = json("BOB", "apps/Comms/Boards/Board/notesBoards", {})
            return {
                home,
                work,
                carol,
                listed: Array.from(list.changed, row => row.title)
                    .sort()
                    .join(),
                title: list.changedTitle,
                own
            }
        },
        then({home, work, carol, listed, title, own}) {
            home == "Kitchen,Picnic table"
            work == "Order plan"
            carol == ["Garden", "Garage"]
            // HOME's page lists them at once, BOSS's as a file is added
            listed == "Kitchen,Picnic table"
            title == "Other whiteboards you changed lately"
            own.changed == []
        }
    }
)

feature("a page of the household can be a whiteboard, which opens in HOME's Comms in that household", {
    when() {
        const pages = "apps/HomeCommons/Knowledge/"
        const {wikiPageId, boardUrl} = json(
            "CAROL",
            pages + "createBoard",
            {...atHome(), wikiSpaceId: spaceOf("JONES"), pageName: "Plan"},
            "post"
        )
        const {page: read} = json("BOB", pages + "page", {...atHome(), wikiPageId})
        const image = show("BOB", "apps/HomeComms/Boards/Board/image", {
            mode: "text",
            parameters: {...atHome(), wikiPageId, filename: "_board.svg"}
        })
        const refused = show("DOT", "apps/HomeComms/Boards/Board/board", {
            mode: "text",
            parameters: {...atHome("SMITH"), wikiPageId}
        })
        return {
            wikiPageId,
            urls: [boardUrl, read.boardUrl],
            pictureUrl: read.boardPreviewUrl,
            isPicture: image.includes("<svg"),
            refused
        }
    },
    then({wikiPageId, urls, pictureUrl, isPicture, refused}) {
        urls.every(url => url === "/qapps/HomeComms/Boards/Board?wikiPageId=" + wikiPageId + "&householdPartyId=HCB_JONES")
        pictureUrl ==
            "/qapps/HomeComms/Boards/Board/image?wikiPageId=" + wikiPageId + "&householdPartyId=HCB_JONES&filename=_board.svg"
        isPicture
        !refused.includes("elements")
    }
})

feature("Calls at home: a person's own history with their work's, words for what is not there, and links for who may make them", {
    when() {
        const path = "apps/HomeComms/Calls/History"
        const [bob, carol, sam] = ["BOB", "CAROL", "SAM"].map(name => page(name, path, atHome()))
        const work = page("BOB", "apps/Comms/Calls/History", {})
        const dialer = json("BOB", "apps/HomeComms/Calls/Dialer/dialerData", atHome())
        const has = (out, ...texts) => texts.map(text => out.includes(text))
        const tui = minutes =>
            has(show("CAROL", path, {mode: "tui", parameters: atHome(), minutes}), "confirm first that it is you", "Make a link")
        return {
            bob: has(
                bob,
                "SAM Hcb",
                "FAY Hcb",
                "There is no phone service here",
                "Phone calls are not available",
                'name="phoneNumber"',
                "Recurring board ID",
                "Make a link",
                "Voicemail"
            ),
            carol: has(carol, "FAY Hcb", "Voicemail", "Make a link"),
            sam: has(sam, "BOB Hcb", "FAY Hcb", "An organizer of the household says who may give out a link", "Make a link"),
            work: has(
                work,
                "SAM Hcb",
                "FAY Hcb",
                "Phone calls are not available",
                'name="phoneNumber"',
                "Recurring board ID",
                "Voicemail"
            ),
            mount: [dialer.mount.hide.phoneForms, dialer.mount.words.phoneOff.startsWith("There is no phone service here")],
            fresh: tui(0),
            old: tui(120)
        }
    },
    then({bob, carol, sam, work, mount, fresh, old}) {
        bob == [true, true, true, false, false, false, true, false]
        // a voicemail kept from before is still there to hear
        carol == [false, true, true]
        sam == [true, false, true, false]
        work == [true, true, true, true, true, true]
        mount == [true, true]
        // a terminal says before the form what a browser asks as it is sent
        fresh == [false, true]
        old == [true, true]
    }
})

feature("the Inbox has internal messages where an app answers it with some: BOSS's Comms, and not HOME's", {
    when() {
        const told = (app, parameters) => {
            const {recordsAvailable} = json("BOB", "apps/" + app + "/Inbox/Mail/inboxData", parameters)
            return [
                recordsAvailable,
                show("BOB", "apps/" + app + "/Inbox/MailTui", {mode: "tui", parameters}).includes("Internal messages")
            ]
        }
        return {home: told("HomeComms", atHome()), work: told("Comms", {})}
    },
    then({home, work}) {
        home == [false, false]
        work == [true, true]
    }
})

feature("beside a room's people is the invitation of a guest, for who may invite one, and it leads to HOME's own step", {
    when() {
        const view = (name, app, parameters) =>
            json(name, "apps/" + app + "/Chat/roomView", {chatRoomId: id("PICNIC"), ...parameters})
        const [bob, sam, work] = [view("BOB", "HomeComms", atHome()), view("SAM", "HomeComms", atHome()), view("BOB", "Comms")]
        const to = show("BOB", "apps/HomeComms/inviteOutside", {
            mode: "text",
            parameters: {...atHome(), thing: "room:" + id("PICNIC")}
        })
        return {
            offered: [bob, sam, work].map(({inviteOutside}) => inviteOutside?.text || null),
            url: bob.inviteOutside.url,
            links: [bob, sam].map(({hide}) => !!hide.outsideLinks),
            to
        }
    },
    then({offered, url, links, to}) {
        offered == ["Invite somebody from outside", null, null]
        url.includes("/HomeComms/inviteOutside")
        links == [false, true]
        !to.startsWith("error:")
    }
})
