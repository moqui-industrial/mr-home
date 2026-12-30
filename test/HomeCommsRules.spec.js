// More rules of HOME's Comms (screen/HomeComms.xml, service/ironstone/home/Comms.js, HouseholdComms.js of Mantle; plan/design-core-apps.md §7), with the
// people of HomeCommsSpecLib.js: whom one reaches, which mail is filed, and that what a mounted page hides its service refuses.
// Run: ./moq test mr-home --spec HomeCommsRules
const {id, make, change, rows, system, person, joins, names, request, page, HOME, json, run, room, contact, setUp} = ec.resource
    .script("component://mr-home/test/HomeCommsSpecLib.js")
    .lib({prefix: "HCR", call, login, signedInAgo})
const Access = () => ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const CHAT = "org.moqui.chat.ChatServices."
const MAIL = "org.moqui.mail.EmailClientServices."
const WORK = "mantle.work.effort.WorkEffort"
const ALL = ["BOB", "CAROL", "SAM", "GAIL", "FAY", "DOT", "KIM", "NED", "ANN", "LEE"]

spec({
    setupSpec() {
        setUp(ALL)
    }
})

const reaches = (name, who, home = "JONES") =>
    !Array.from(run(name, home, CHAT + "get#RefusedUsers", {userIdList: [id(who)]}).refusedUserIdList).includes(id(who))
// a service with no page, as a phone or the socket asks
const past = (name, parameters) => ec.service.sync().name(name).parameters(parameters).disableAuthz().call()
const mailOffers = (name, term) =>
    Array.from(
        run(name, "JONES", "org.moqui.comms.ComposeServices.search#Recipients", {term}).optionList || [],
        row => row.label
    ).join()
const contactId = (name, address) =>
    rows("mantle.party.contact.PartyContactMechInfo", {infoString: address}).find(
        row => rows("mantle.party.Party", {partyId: row.partyId})[0]?.privateOwnerUserId === id(name)
    )

feature("a contact brings no child, no guest and nobody by an address or a contact that ended", {
    when() {
        contact("SAM", "JONES", "Ned", "ned@hcr.example.com")
        contact("GAIL", "JONES", "Ned", "ned@hcr.example.com")
        contact("BOB", "JONES", "Ned", "ned@hcr.example.com")
        contact("BOB", "JONES", "Dot", "dot@hcr.example.com")
        const before = ["NED", "DOT"].map(who => reaches("BOB", who))
        const [ned, dot] = ["ned@hcr.example.com", "dot@hcr.example.com"].map(address => contactId("BOB", address))
        system(() => {
            const [mech] = rows("mantle.party.contact.PartyContactMech", {partyId: ned.partyId, contactMechId: ned.contactMechId})
            change("mantle.party.contact.PartyContactMech", {partyContactMechId: mech.partyContactMechId, thruDate: Date.now()})
            change("mantle.party.Party", {partyId: dot.partyId, disabled: "Y"})
        })
        return {
            before,
            after: ["NED", "DOT"].map(who => reaches("BOB", who)),
            child: reaches("SAM", "NED"),
            guest: reaches("GAIL", "NED"),
            mail: mailOffers("BOB", "dot@hcr")
        }
    },
    then(it) {
        it.before == [true, true]
        it.after == [false, false]
        it.child == false
        it.guest == false
        it.mail == ""
    }
})
feature("an adult who may use an agent finds it, and nobody who may use none does: a child and a guest never may", {
    when() {
        const all = ["CAROL", "DOT", "SAM", "GAIL"]
        system(() => {
            make("moqui.security.UserAccount", {userId: id("HELP"), username: id("HELP"), userFullName: "Helper"})
            make("moqui.agent.AgentDefinition", {agentId: id("HELP"), agentName: "Helper", chatUserId: id("HELP")})
            make("moqui.security.UserGroup", {userGroupId: id("AI")})
            make("moqui.security.UserGroupPermission", {userGroupId: id("AI"), userPermissionId: "AgentUse", fromDate: 0})
            for (const name of ["CAROL", "SAM", "GAIL"])
                make("moqui.security.UserGroupMember", {userGroupId: id("AI"), userId: id(name), fromDate: 0})
        })
        const found = all.map(name => reaches(name, "HELP", name === "DOT" ? "SMITH" : "JONES"))
        system(() => change("moqui.agent.AgentDefinition", {agentId: id("HELP"), disabled: "Y"}))
        return {found, off: reaches("CAROL", "HELP")}
    },
    then({found, off}) {
        found == [true, false, false, false]
        off == false
    }
})
feature("an agent with a right of its own is found by who holds that right, by name too, and by no child or guest", {
    when() {
        const group = (name, userPermissionId) => {
            make("moqui.security.UserGroup", {userGroupId: id(name)})
            make("moqui.security.UserGroupPermission", {userGroupId: id(name), userPermissionId, fromDate: 0})
            for (const who of ["CAROL", "SAM", "GAIL"])
                make("moqui.security.UserGroupMember", {userGroupId: id(name), userId: id(who), fromDate: 0})
        }
        system(() => {
            make("moqui.security.UserPermission", {userPermissionId: id("RIGHT")})
            for (const [name, usePermissionId] of [
                ["CLERK", null],
                ["TUTOR", id("RIGHT")]
            ]) {
                make("moqui.security.UserAccount", {userId: id(name), username: id(name), userFullName: name + " Zagent"})
                make("moqui.agent.AgentDefinition", {agentId: id(name), agentName: name, chatUserId: id(name), usePermissionId})
            }
            group("AI_ALL", "AgentUse")
        })
        const found = name =>
            names(
                Array.from(
                    run(name, "JONES", "org.moqui.comms.CommsServices.search#Users", {term: "Zagent"}).userList,
                    user => user.label.split(" ")[0]
                )
            )
        const before = found("CAROL")
        system(() => group("AI_TUTOR", id("RIGHT")))
        const {chatRoomId} = rows("mantle.party.HouseholdProfile", {organizationPartyId: id("JONES")})[0]
        const adds = (name, home) =>
            !!run(name, home, CHAT + "add#Member", {chatRoomId, userId: id("CLERK"), roleEnumId: "agent"}).error
        // a child is in the household's room, and Dot is of another household
        return {before, after: ["CAROL", "SAM", "GAIL"].map(found), refused: [adds("BOB", "JONES"), adds("DOT", "SMITH")]}
    },
    then({before, after, refused}) {
        before == "CLERK"
        after == ["CLERK,TUTOR", "", ""]
        refused == [true, true]
    }
})
feature("To offers no address of an account that a person does not show at home", {
    when() {
        return {sam: mailOffers("BOB", "SAM"), typed: mailOffers("BOB", "sam@hcr.example.com")}
    },
    then({sam, typed}) {
        sam == ""
        typed == "sam@hcr.example.com"
    }
})
feature(
    "the suite of a room is by who is in it and lives there now, and no public room or room of a business's record is a home's",
    {
        when() {
            const suite = name => system(() => call("ironstone.home.CommsServices.get#RoomSuite", {chatRoomId: id(name)})).suite
            system(() => {
                joins("LEE", "JONES", "Member", "MEMBER")
                room("PAIR", ["CAROL", "LEE"])
                room("PAST", ["BOB", "CAROL", "FAY"])
                change("moqui.chat.ChatRoomMember", {chatRoomId: id("PAST"), chatActorId: id("FAY"), leftDate: Date.now()})
                room("OPEN", ["BOB", "CAROL"], {roomTypeEnumId: "CrtPublic", visibilityEnumId: "CrvUsers"})
                make(WORK, {
                    workEffortId: id("JOB"),
                    workEffortTypeEnumId: "WetTask",
                    workEffortName: "Job",
                    ownerPartyId: id("WORK")
                })
                room("JOBROOM", ["BOB", "CAROL"], {recordEntityName: WORK, recordId: id("JOB")})
            })
            const here = suite("PAIR")
            const [place] = rows("mantle.party.HouseholdMember", {partyId: id("LEE")})
            const {error} = run("BOB", "JONES", "mantle.party.HouseholdServices.end#Member", {
                organizationPartyId: id("JONES"),
                householdMemberId: place.householdMemberId,
                endReason: "Moved out"
            })
            return {error, here, gone: suite("PAIR"), past: suite("PAST"), open: suite("OPEN"), job: suite("JOBROOM")}
        },
        then(it) {
            it.error == null
            it.here == "home"
            it.gone == null
            it.past == "home"
            it.open == null
            it.job == null
        }
    }
)
feature("who runs the server has its public rooms though they live here, and a request of no page asks the person", {
    when() {
        system(() => {
            joins("ANN", "JONES", "Member", "MEMBER")
            make("moqui.security.UserGroupMember", {userGroupId: "ADMIN", userId: id("ANN"), fromDate: 0})
        })
        const rooms = name => request(name, () => past(CHAT + "check#PublicRooms", {}).available)
        return {rooms: ["ANN", "CAROL", "BOB"].map(rooms).join()}
    },
    then(it) {
        it.rooms == "true,false,true"
    }
})
feature(
    "an account made at work stays as it is when its owner renames it at home, and one's own files no more than what is linked",
    {
        when() {
            const made = (kind, recordFilingEnumId) =>
                run("BOB", null, MAIL + "create#EmailAccount", {
                    accountKindEnumId: kind,
                    emailAddress: "bob" + kind + "@hcr.example.com",
                    storeHost: "imap.example.com",
                    smtpHost: "smtp.example.com",
                    recordFilingEnumId
                }).emailAccountId
            const filing = emailAccountId => rows("moqui.basic.email.EmailAccount", {emailAccountId})[0].recordFilingEnumId
            const update = (emailAccountId, more) =>
                run("BOB", "JONES", MAIL + "update#EmailAccount", {emailAccountId, ...more}).error
            const [own, shared] = [made("EakExternal", "ErfAllMatches"), made("EakShared")]
            const errors = [
                update(own, {accountName: "Work"}),
                update(shared, {accountName: "Desk", accountKindEnumId: "EakShared", recordFilingEnumId: "ErfAllMatches"})
            ]
            const kept = [filing(own), filing(shared)]
            update(own, {recordFilingEnumId: "ErfAllMatches"})
            return {errors: errors.filter(Boolean).length, kept, chosen: filing(own)}
        },
        then(it) {
            it.errors == 0
            it.kept == ["ErfAllMatches", "ErfAllMatches"]
            it.chosen == "ErfLinkedOnly"
        }
    }
)
feature("who has not chosen between two households reaches the people of both, and has no contacts of either to choose from", {
    when() {
        system(() => joins("CAROL", "SMITH", "Member", "MEMBER"))
        const asked = (hook, parameters) =>
            request("CAROL", () => past("org.moqui.ui.ShellServices.call#Providers", {hook, parameters}))
        const {refusedUserIdList} = asked("chat-target", {userIdList: ALL.map(id)})
        const {unavailable} = asked("recipient-source", {text: "Ned", kinds: "email", limit: 5})
        return {refused: names(refusedUserIdList), unavailable}
    },
    then(it) {
        it.refused == "FAY"
        it.unavailable == true
    }
})
feature("a guest is given a room by who has HOME alone, by the link of an invitation", {
    when() {
        const INVITES = "mantle.party.HouseholdInvitationServices."
        system(() => {
            person("GUS")
            joins("LEE", "SMITH", "Member", "ORGANIZER")
        })
        const {chatRoomId} = run("LEE", "SMITH", CHAT + "create#Room", {
            roomTypeEnumId: "CrtPrivate",
            roomName: "Trip",
            memberUserIdList: [id("KIM")]
        })
        const link = request("LEE", () => {
            signedInAgo(0)
            Access().enterHousehold(id("SMITH"))
            ec.artifactExecution.push("component://mr-home/screen/Household.xml", "AT_XML_SCREEN", "AUTHZA_ALL", true)
            try {
                const {householdInvitationId} = call(INVITES + "invite#Person", {
                    organizationPartyId: id("SMITH"),
                    firstName: "Gus",
                    lastName: "Hcr",
                    memberKindEnumId: "HmkGuest",
                    householdBundleId: "HOME_GUEST",
                    thingList: [{thingKey: "room:" + chatRoomId}]
                })
                return call(INVITES + "reveal#Link", {householdInvitationId, baseUrl: "https://home.example.com"}).invitationUrl
            } finally {
                ec.artifactExecution.pop()
            }
        })
        const token = link.split("/h/")[1]
        ec.user.internalLoginUser(id("GUS"))
        const {step} = past(INVITES + "accept#Invitation", {token})
        ec.message.clearErrors()
        login("john.doe")
        const isIn = rows("moqui.chat.ChatRoomMember", {chatRoomId, userId: id("GUS"), leftDate: null}).length
        return {step, isIn}
    },
    then(it) {
        it.step == "done"
        it.isIn == 1
    }
})

// ----- what a page of HOME hides of the screens it mounts, its service refuses too -----
// a page of HOME's Comms, in a household
const at = (name, path, parameters = {}, method = null, home = "JONES") =>
    page(name, "apps/HomeComms/" + path, {householdPartyId: id(home), ...parameters}, method)
feature("no mailbox of a business is told, joined or made at home", {
    when() {
        system(() => {
            const list = {
                contactListId: id("PAY"),
                contactListTypeEnumId: "MAILBOX",
                contactListName: "Payroll questions",
                isPublic: "Y"
            }
            make("mantle.marketing.contact.ContactList", {
                ...list,
                postingEnumId: "ClpMembers",
                defaultDeliveryEnumId: "CldInbox"
            })
            make("mantle.marketing.contact.ContactListParty", {
                contactListId: id("PAY"),
                partyId: id("FAY"),
                fromDate: 0,
                statusId: "CLPT_ACCEPTED",
                roleTypeId: "ListOwner"
            })
        })
        const told = ["CAROL", "SAM", "GAIL", "BOB"]
            .filter(name => at(name, "Inbox/Mail/mailboxes").includes("Payroll questions"))
            .join()
        at("CAROL", "Inbox/Mail/mailboxJoin", {contactListId: id("PAY")}, "post")
        at("CAROL", "Inbox/Mail/mailboxCreate", {contactListName: "Hcr of home", isPublic: "Y"}, "post")
        const joined = rows("mantle.marketing.contact.ContactListParty", {contactListId: id("PAY"), partyId: id("CAROL")}).length
        const made = rows("mantle.marketing.contact.ContactList", {contactListName: "Hcr of home"}).length
        // in a request of no page too, but for a mailbox that a forum of the business opens
        const access = name =>
            request(
                name,
                () => past("mantle.marketing.ContactListServices.get#ContactListAccess", {contactListId: id("PAY")}).exists
            )
        const past1 = [access("CAROL"), access("FAY")]
        const left = run("CAROL", "JONES", "mantle.marketing.ContactListServices.leave#ContactList", {
            contactListId: id("PAY")
        }).error
        return {
            told,
            joined,
            made,
            past1,
            left,
            work: page("FAY", "apps/Comms/Inbox/Mail/mailboxes").includes("Payroll questions")
        }
    },
    then(it) {
        it.told == ""
        it.joined == 0
        it.made == 0
        it.past1 == [false, true]
        it.left.includes("not found")
        it.work == true
    }
})
feature("no room is told to the whole server from home, nor one of a business told or asked for there", {
    when() {
        const talks = system(() => room("TALKS", ["FAY"], {directoryListed: "Y", roomName: "Merger talks"}))
        const told = ["CAROL", "SAM", "GAIL"].filter(name => at(name, "Chat/listedRooms").includes("Merger talks")).join()
        const asked = at("CAROL", "Chat/requestJoin", {chatRoomId: talks, note: "Hello"}, "post").startsWith("error")
        const links = chatRoomId => json("CAROL", "apps/HomeComms/Chat/inviteLinks", {...HOME, chatRoomId}).canList
        const {chatRoomId} = JSON.parse(
            at(
                "CAROL",
                "Chat/createRoom",
                {roomTypeEnumId: "private", roomName: "Our surprise", memberUserIds: id("BOB")},
                "post"
            )
        )
        at("CAROL", "Chat/setRoomListed", {chatRoomId, listed: true}, "post")
        // at work it is as it was, also for who has a home here
        const works = page("BOB", "apps/Comms/Chat/listedRooms").includes("Merger talks")
        return {
            told,
            asked,
            works,
            atHome: at("BOB", "Chat/listedRooms").includes("Merger talks"),
            offered: links(chatRoomId),
            work: page("FAY", "apps/Comms/Chat/listedRooms").includes("Our surprise"),
            other: at("DOT", "Chat/listedRooms", {}, null, "SMITH").includes("Our surprise")
        }
    },
    then(it) {
        it.told == ""
        it.asked == true
        it.works == true
        it.atHome == false
        it.offered == false
        it.work == false
        it.other == false
    }
})
feature("a text block is shared with the household and no other group at home, and one shared so before is nobody else's there", {
    when() {
        const offered = at("CAROL", "Settings/TextBlocks")
        const [{audienceUserGroupId: ours}] = rows("mantle.party.HouseholdProfile", {organizationPartyId: id("JONES")})
        const store = (title, userGroupId, more = {}) =>
            at(
                "CAROL",
                "Settings/TextBlocks/storeTextBlock",
                {title, bodyHtml: "<p>" + title + "</p>", userGroupId, ...more},
                "post"
            )
        const blocks = (name, home) => at(name, "Inbox/Compose/textBlocks", {}, null, home)
        const block = title => rows("moqui.basic.email.EmailTextBlock", {title: "Hcr " + title})[0]
        store("Hcr Soccer", "HOME_COMMS")
        store("Hcr Pizza", ours)
        store("Hcr Mine", "")
        store("Hcr Mine", "HOME_COMMS", {emailTextBlockId: block("Mine").emailTextBlockId})
        // as it could be made before
        system(() =>
            make("moqui.basic.email.EmailTextBlock", {
                ownerUserId: id("CAROL"),
                title: "Hcr Before",
                bodyHtml: "x",
                userGroupId: "HOME_COMMS"
            })
        )
        const has = (name, home, title) => blocks(name, home).includes(title)
        return {
            offered: ["HOME_COMMS", ours].map(group => offered.includes(group)),
            soccer: !!block("Soccer"),
            mine: block("Mine").userGroupId,
            pizza: [has("SAM", "JONES", "Hcr Pizza"), has("DOT", "SMITH", "Hcr Pizza")],
            before: [has("CAROL", "JONES", "Hcr Before"), has("SAM", "JONES", "Hcr Before"), has("DOT", "SMITH", "Hcr Before")]
        }
    },
    then(it) {
        it.offered == [false, true]
        it.soccer == false
        it.mine == null
        it.pizza == [true, false]
        it.before == [true, false, false]
    }
})
feature("the household's own are found however many others of the server have the text in their names", {
    when() {
        system(() => {
            for (let n = 0; n < 45; n++)
                make("moqui.security.UserAccount", {userId: id("AA" + n), username: id("AA" + n), userFullName: "Aa Sales " + n})
        })
        return {
            found: JSON.parse(at("CAROL", "Chat/searchUsers", {term: "sa"}, "post"))
                .map(row => row.value)
                .join()
        }
    },
    then(it) {
        it.found.includes(id("SAM")) == true
    }
})
feature("who has BOSS and no employment here keeps its public rooms when they live in a household", {
    when() {
        system(() => {
            person("STAN")
            make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id("STAN"), fromDate: 0})
        })
        const open = () => request("STAN", () => past(CHAT + "check#PublicRooms", {}).available)
        const before = open()
        system(() => joins("STAN", "JONES", "Member", "MEMBER"))
        return {before, after: open()}
    },
    then(it) {
        it.before == true
        it.after == true
    }
})
feature("mail of an account that several people share is filed as it says, also where its owner is here only at home", {
    expect() {
        const {filingOf} = ec.resource.script("component://mr-mantle/service/mantle/party/HouseholdComms.js")
        const account = accountKindEnumId => ({accountKindEnumId, ownerUserId: id("CAROL"), recordFilingEnumId: "ErfAllMatches"})
        filingOf(account("EakShared")) == "ErfAllMatches"
        filingOf(account("EakHosted")) == "ErfLinkedOnly"
    }
})
feature("mail goes on no record by itself of who is here only at home, also by an account of before, and as ever of who is not", {
    when() {
        const {emailAccountId} = system(() => {
            person("NEW")
            const {contactMechId} = make("mantle.party.contact.ContactMech", {
                contactMechTypeEnumId: "CmtEmailAddress",
                infoString: "shop@hcr.example.com"
            })
            make("mantle.party.contact.PartyContactMech", {
                partyId: id("FAY"),
                contactMechId,
                contactMechPurposeId: "EmailPrimary",
                fromDate: 0
            })
            return call(MAIL + "create#EmailAccount", {
                accountKindEnumId: "EakHosted",
                emailAddress: "new@hcr.example.com",
                ownerUserId: id("NEW")
            })
        })
        const files = (service, statusId, addresses) =>
            system(() => {
                const {emailMessageId} = make("moqui.basic.email.EmailMessage", {
                    emailAccountId,
                    statusId,
                    subject: "Hcr",
                    ...addresses
                })
                return !!call("mantle.party.CommunicationServices." + service, {emailMessageId}).communicationEventId
            })
        const received = () =>
            files("file#ReceivedEmail", "ES_VIEWED", {fromAddress: "shop@hcr.example.com", toAddresses: "new@hcr.example.com"})
        const sent = () =>
            files("file#SentEmail", "ES_SENT", {fromAddress: "new@hcr.example.com", toAddresses: "shop@hcr.example.com"})
        const before = [received(), sent()]
        system(() => joins("NEW", "JONES", "Member", "MEMBER"))
        return {before, after: [received(), sent()]}
    },
    then(it) {
        it.before == [true, true]
        it.after == [false, false]
    }
})
feature(
    "calls at home name no ring group, schedule or queue of a business but one's own, and are sent to nobody one may not call",
    {
        when() {
            const HANDLING = "org.moqui.call.CallHandlingServices."
            system(() => {
                make("moqui.call.RingGroup", {ringGroupId: id("RG"), name: "Legal hotline"})
                make("moqui.call.RingGroup", {ringGroupId: id("RG2"), name: "Front door"})
                make("moqui.call.RingGroupMember", {ringGroupId: id("RG2"), userId: id("CAROL")})
                make("moqui.call.CommsSchedule", {commsScheduleId: id("CS"), name: "Night shift"})
                make("moqui.call.CallQueue", {callQueueId: id("CQ"), name: "Complaints"})
                make("moqui.call.CallQueue", {callQueueId: id("CQ2"), name: "Help desk"})
                make("moqui.call.CallQueueAgent", {callQueueId: id("CQ2"), userId: id("CAROL")})
            })
            const told = name => at(name, "Settings/CallHandling/handling") + at(name, "Calls/transferTargets")
            const rule = (targetTypeEnumId, targetId, more = {}) =>
                run("CAROL", "JONES", HANDLING + "store#CallHandlingRule", {
                    kindEnumId: "ChrAlways",
                    targetTypeEnumId,
                    targetId,
                    ...more
                })
            // the call itself is not there, which is said of a queue of one's own
            const moved = targetId =>
                run("CAROL", "JONES", "org.moqui.call.CallTransferServices.transfer#Call", {
                    callSessionId: id("NO_CALL"),
                    mode: "blind",
                    targetType: "queue",
                    targetId
                }).error
            const stored = ({error, callHandlingRuleId}) => !error && !!callHandlingRuleId
            return {
                told: ["CAROL", "SAM", "GAIL", "BOB"]
                    .filter(name => /Legal hotline|Night shift|Complaints/.test(told(name)))
                    .join(),
                own: told("CAROL").includes("Front door"),
                queues: ["CQ", "CQ2"].map(name => moved(id(name)).includes("Queue not found")),
                atWork: /Legal hotline/.test(JSON.stringify(run("BOB", null, HANDLING + "get#CallHandling", {}).groupList)),
                rules: [
                    rule("ChtUser", id("FAY")),
                    rule("ChtGroup", id("RG")),
                    rule("ChtUser", id("BOB"), {commsScheduleId: id("CS")}),
                    rule("ChtUser", id("BOB")),
                    rule("ChtGroup", id("RG2"))
                ].map(stored)
            }
        },
        then(it) {
            it.told == ""
            it.own == true
            it.atWork == true
            it.rules == [false, false, false, true, true]
            it.queues == [true, false]
        }
    }
)
feature("a rule for one's mail at home makes no record of a business", {
    when() {
        const rule = action =>
            run("CAROL", "JONES", MAIL + "create#EmailRule", {
                ruleName: "Hcr " + action,
                conditionList: [{field: "subject", operator: "contains", value: "Hcr"}],
                actionList: [{action}]
            })
        return {asked: rule("createRequest"), flag: rule("flag")}
    },
    then({asked, flag}) {
        asked.error.includes("That action is not available here")
        !flag.error && !!flag.emailRuleId
    }
})
feature("on a page of the business's apps, for who has none that says whom they may reach, HOME refuses nobody", {
    when() {
        // Lou has Commons at work and no Comms there, and lives in a household
        system(() => {
            person("LOU")
            make("moqui.security.UserGroup", {userGroupId: id("DESK"), description: "Commons alone"})
            make("moqui.security.UserGroupMember", {userGroupId: id("DESK"), userId: id("LOU"), fromDate: 0})
            const artifactGroupId = id("DESK_APPS")
            make("moqui.security.ArtifactGroup", {artifactGroupId})
            make("moqui.security.ArtifactGroupMember", {
                artifactGroupId,
                artifactName: "component://mr-boss/screen/Commons.xml",
                artifactTypeEnumId: "AT_XML_SCREEN",
                inheritAuthz: "Y"
            })
            make("moqui.security.ArtifactAuthz", {
                userGroupId: id("DESK"),
                artifactGroupId,
                authzTypeEnumId: "AUTHZT_ALLOW",
                authzActionEnumId: "AUTHZA_ALL"
            })
            joins("LOU", "JONES", "Member", "MEMBER")
        })
        const found = path =>
            names(
                json("LOU", "apps/" + path, {term: "hcr", ...HOME}, path.startsWith("Home") ? "post" : null).map(row => row.value)
            )
        return {work: found("Commons/Settings/Calendars/searchUsers"), home: found("HomeComms/Chat/searchUsers")}
    },
    then({work, home}) {
        work.includes("FAY") == true
        home.includes("FAY") == false && home.includes("CAROL")
    }
})
// Mantle's HouseholdReach.spec.js has the rules; here they are asked by the pages of Comms
feature(
    "where two households trust each other their children find, write to and call each other, and where one trusts alone nobody does",
    {
        when() {
            const found = () =>
                Array.from(
                    run("SAM", "JONES", "org.moqui.comms.CommsServices.search#Users", {term: "Kim"}).userList || [],
                    row => row.id
                )
            const calls = () =>
                !Array.from(
                    run("SAM", "JONES", CHAT + "get#RefusedUsers", {userIdList: [id("KIM")], hook: "call-target"})
                        .refusedUserIdList
                ).length
            const asked = () => [reaches("SAM", "KIM"), reaches("KIM", "SAM", "SMITH"), found().includes(id("KIM")), calls()]
            const trusts = (home, other) =>
                system(() =>
                    make("mantle.party.PartyRelationship", {
                        relationshipTypeEnumId: "PrtTrustedHousehold",
                        fromPartyId: id(home),
                        toPartyId: id(other),
                        fromDate: 0
                    })
                )
            trusts("JONES", "SMITH")
            const alone = asked()
            trusts("SMITH", "JONES")
            const both = asked()
            const {error, chatRoomId} = run("SAM", "JONES", CHAT + "create#Room", {
                roomTypeEnumId: "CrtDirect",
                memberUserIdList: [id("KIM")]
            })
            return {alone, both, error, writes: !!chatRoomId}
        },
        then({alone, both, error, writes}) {
            alone == [false, false, false, false]
            both == [true, true, true, true]
            error == undefined && writes
        }
    }
)
feature(
    "a room whose only people are two whom a trust joined stays to be read as it ends, and goes on once a third person is in it",
    {
        when() {
            const [lake, pier, own] = system(() => {
                joins("SAM", "SMITH", "Guest", "GUEST")
                make("moqui.chat.ChatActor", {chatActorId: id("HELP"), userId: id("HELP"), kindEnumId: "CakLocal"})
                const pier = room("PIER", ["DOT", "SAM", "CAROL", "HELP"])
                const own = room("OWN", ["DOT", "SAM"])
                change("mantle.party.HouseholdProfile", {organizationPartyId: id("SMITH"), chatRoomId: own})
                return [room("LAKE", ["DOT", "SAM", "CAROL"]), pier, own]
            })
            const members = {roomTypeEnumId: "CrtDirect", memberUserIdList: [id("SAM")]}
            const {chatRoomId: direct} = run("DOT", "SMITH", CHAT + "create#Room", members)
            // Carol, of Sam's household, leaves the pier's room to the two and an agent
            const carol = leftDate =>
                system(() => change("moqui.chat.ChatRoomMember", {chatRoomId: pier, chatActorId: id("CAROL"), leftDate}))
            carol(Date.now())
            const says = (name, home, chatRoomId) =>
                !run(name, home, CHAT + "send#Message", {chatRoomId, body: "The lake at six"}).error
            const both = chatRoomId => says("DOT", "SMITH", chatRoomId) && says("SAM", "JONES", chatRoomId)
            const all = () => ({
                two: [direct, pier].map(both),
                others: [lake, own].map(both),
                reached: reaches("DOT", "SAM", "SMITH") || reaches("SAM", "DOT"),
                reads: [direct, pier].every(chatRoomId => run("SAM", "JONES", CHAT + "get#RoomAccess", {chatRoomId}).canRead)
            })
            const trusted = all()
            system(() => {
                const pair = {fromPartyId: id("JONES"), toPartyId: id("SMITH"), relationshipTypeEnumId: "PrtTrustedHousehold"}
                for (const {partyRelationshipId} of rows("mantle.party.PartyRelationship", pair))
                    change("mantle.party.PartyRelationship", {partyRelationshipId, thruDate: Date.now() - 1000})
            })
            const after = all()
            carol(null)
            return {trusted, after, back: both(pier)}
        },
        then({trusted, after, back}) {
            trusted == {two: [true, true], others: [true, true], reached: true, reads: true}
            after == {two: [false, false], others: [true, true], reached: false, reads: true}
            back == true
        }
    }
)
