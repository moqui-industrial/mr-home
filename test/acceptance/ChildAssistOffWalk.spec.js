// A child's account has no AI, and a room and a call with a child have none of the others' until an organizer allows it for every child in them
// (plan/design-core-apps.md §11.1, §11.2; initial-design.md §7 ChildAssistOffWalk; mr-moqui docs/ai/Guarded-Accounts.md). Bob Jones organizes the
// household, Carol is an adult of it, Sam and Ann are its children. Somebody who runs the server has put all four in a group with every
// permission of AI there is, which is the mistake that this walk is about; Bob and Carol stand beside the children, so that a refusal is
// the child's and not a stand-in's that does not work.
// No model of anybody is asked: every model is the framework's fake on its own endpoint (LlmModel rows, providerModel fake:...), which says back what it is
// told, and the media node of the calls is a row, so no sound goes anywhere. Assist itself, its runs, the rooms and the calls are the real ones.
// The rules one by one are in the framework's GuardedAccount and GuardedPolicy specs, and in HomeChildSwitches here.
// Run: ./moq accept mr-home --spec ChildAssistOffWalk
const {id, make, change, rows, system, organization, person, joins, memberId, doing, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HCA", call, login, signedInAgo})
const {pages} = ec.resource.script("component://mr-home/test/HomePagesLib.js")
const {json, post} = pages({id, login, PASSWORD, home: id("JONES")})
const [ADULTS, CHILDREN] = [
    ["BOB", "CAROL"],
    ["SAM", "ANN"]
]
const FAMILY = [...ADULTS, ...CHILDREN]
const AI = ["AgentUse", "LlmGatewayUse", "McpServerUse", "A2aServerUse", "ImageGenerate", "VideoGenerate"]
const ASSIST = "_AGENT_ASSIST_"
const SEALED = "user-facade/authz@sealed-permissions"
const [CHAT, CALL, CAPTIONS] = [
    "org.moqui.chat.ChatServices.",
    "org.moqui.call.CallServices.",
    "org.moqui.call.CallCaptionServices."
]
const HELLO = [{role: "user", content: "Hello"}]

// What the person is answered, with `errors` the refusal's words, else ""
function answer(name, run) {
    return doing(name, () => {
        let [out, thrown] = [{}, ""]
        try {
            out = run() || {}
        } catch (error) {
            thrown = String(error.message || error)
        }
        const errors = thrown || (ec.message.hasError() ? ec.message.errorsString : "")
        ec.message.clearErrors()
        return {...out, errors}
    })
}
const as = (name, service, parameters) =>
    answer(name, () =>
        ec.service
            .sync()
            .name(service)
            .parameters(parameters || {})
            .call()
    )
// a service of calls, as the pages of HOME's Comms ask it, which leave the checks to it
const inCall = (name, service, parameters) =>
    answer(name, () => {
        ec.artifactExecution.push("component://mr-home/screen/HomeComms.xml", "AT_XML_SCREEN", "AUTHZA_VIEW", true)
        try {
            return ec.service.sync().name(service).parameters(parameters).disableAuthz().call()
        } finally {
            ec.artifactExecution.pop()
        }
    })
const isRefused = ({errors, reasonCode}) => !!errors || reasonCode === "refused" || reasonCode === "notAllowed"
const refusal = ({errors, reasonCode}) => reasonCode || errors

// One second of a tone, as the sound of a voice
function sound() {
    const bytes = new Uint8Array(32044)
    const view = new DataView(bytes.buffer)
    Array.from("RIFF    WAVEfmt ", letter => letter.charCodeAt(0)).forEach((code, at) => view.setUint8(at, code))
    Array.from("data", letter => letter.charCodeAt(0)).forEach((code, at) => view.setUint8(36 + at, code))
    view.setUint32(4, 32036, true)
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, 1, true)
    view.setUint32(24, 16000, true)
    view.setUint32(28, 32000, true)
    view.setUint16(32, 2, true)
    view.setUint16(34, 16, true)
    view.setUint32(40, 32000, true)
    for (let at = 0; at < 16000; at++) view.setInt16(44 + at * 2, Math.round(Math.sin(at / 9) * 6000), true)
    return bytes
}
const TASK = "org.moqui.agent.AiTaskServices.run#"
// The ways in of §11.1, each as it is asked for
const WAYS = {
    "the drawer": name => as(name, "org.moqui.agent.AgentServices.start#AgentRun", {messageText: "Hello"}),
    summary: name => as(name, TASK + "Summarize", {text: "One two three"}),
    translation: name => as(name, TASK + "Translate", {text: "One", targetLanguage: "fr"}),
    extraction: name => as(name, TASK + "Extract", {text: "One", fieldMap: {number: "The number"}}),
    writing: name => as(name, TASK + "Generate", {instructions: "Write a line", text: "One"}),
    "a script's question": name => answer(name, () => ({text: ec.llm.complete({prompt: "Hello", feature: "assist"}).text})),
    embedding: name => answer(name, () => ({count: ec.llm.embed(["Hello"], {feature: "embed"}).vectors.length})),
    gateway: name => as(name, "org.moqui.llm.ModelGatewayServices.call#Model", {alias: id("CHAT"), messages: HELLO}),
    "speech to text": name =>
        answer(name, () =>
            ec.service
                .sync()
                .name("org.moqui.call.SpeechServices.transcribe#Audio")
                .parameters({audio: sound(), mediaType: "audio/wav"})
                .call()
        ),
    "read aloud": name => as(name, "org.moqui.call.SpeechServices.speak#Text", {text: "Hello"}),
    image: name => as(name, "org.moqui.agent.ImageServices.generate#Image", {prompt: "A fox", width: 256, height: 256}),
    video: name => as(name, "org.moqui.agent.VideoServices.request#Video", {prompt: "A fox"})
}
const llmCalls = name => rows("moqui.llm.LlmCall", {userId: id(name)})
const runsOf = name => rows("moqui.agent.AgentRun", {userId: id(name)})
const steps = {}
// The switch of a child is turned on or off on the child's page, by Bob: "" or the refusal
const allow = (name, on, by = "BOB") =>
    post(by, "Household/People/MemberDetail/switchChild", {
        householdMemberId: memberId(name, "JONES"),
        switchKey: "agents",
        on: on ? "Y" : "N"
    }).replace(/^(?!error).*$/s, "")

spec({
    requires: ["llm"],
    stepwise: true,
    setupSpec() {
        const sealed = String(ec.factory.getConfValue(SEALED) || "").split(",")
        system(() => {
            organization("JONES", true)
            for (const name of FAMILY) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            for (const [featureId, model] of [
                ["assist", "chat"],
                ["transcribe", "stt"],
                ["speak", "tts"],
                ["image", "image"],
                ["video", "video"],
                ["embed", "embed"]
            ]) {
                const modelId = id(model.toUpperCase())
                make("moqui.llm.LlmModel", {
                    modelId,
                    llmEndpointId: "local",
                    providerModel: "fake:" + model
                })
                ec.entity.find("moqui.llm.LlmFeatureBinding").condition("featureId", featureId).deleteAll()
                make("moqui.llm.LlmFeatureBinding", {featureId, modelId, reasoningLevel: "none"})
            }
            make("moqui.llm.LlmModelAlias", {alias: id("CHAT"), modelId: id("CHAT")})
            call(CALL + "register#MediaNode", {instanceId: id("NODE"), mediaAddress: "127.0.0.1:10000"})
        })
        // the mistake: a group with all of it, the children in it too. No seeded group holds LlmGatewayUse, and the server's conf keeps it from being granted here
        withConf(SEALED, sealed.filter(permission => permission !== "LlmGatewayUse").join(","), () =>
            system(() => {
                make("moqui.security.UserGroup", {userGroupId: id("AI"), description: "Everybody may use AI"})
                for (const userPermissionId of AI)
                    make("moqui.security.UserGroupPermission", {userGroupId: id("AI"), userPermissionId, fromDate: 0})
                for (const name of FAMILY)
                    make("moqui.security.UserGroupMember", {userGroupId: id("AI"), userId: id(name), fromDate: 0})
                for (const name of CHILDREN) {
                    joins(name, "JONES", "Child", "CHILD")
                    // the household that made the account keeps it
                    change("mantle.party.HouseholdMember", {householdMemberId: memberId(name, "JONES"), managesSignIn: "Y"})
                }
            })
        )
        steps.room = as("CAROL", CHAT + "create#Room", {
            roomTypeEnumId: "CrtPrivate",
            roomName: "Family",
            memberUserIdList: ["BOB", "SAM", "ANN"].map(id)
        }).chatRoomId
        if (!steps.room) throw new Error("The family's room was not made")
    }
})

// The room and the call of the family
const inRoom = parameters => ({chatRoomId: steps.room, ...parameters})
const addAssist = name =>
    as(
        name,
        CHAT + "add#Member",
        inRoom({userId: ASSIST, roleEnumId: "agent", agentRef: "org.moqui.agent.AgentServices.handle#ChatMessage"})
    ).errors
const captions = name =>
    withConf("calls/captions@enabled", "true", () => refusal(inCall(name, CAPTIONS + "start#Captions", steps.call)))
const callAssist = name =>
    refusal(inCall(name, "org.moqui.call.CallAgentServices.join#AgentLeg", {agentUserId: ASSIST, ...steps.call}))
const enter = name =>
    inCall(name, CALL + "bind#Connection", {...steps.call, callLegId: inCall(name, CALL + "join#Call", steps.call).callLegId})
        .errors
// who is in the call, by the kind of their leg, and whether its captions are on
const around = () => ({
    legs: rows("moqui.call.CallLeg", {...steps.call, statusId: "ClsAnswered"})
        .map(row => row.legTypeEnumId)
        .sort()
        .join(),
    captions: rows("moqui.call.CallCaptions", steps.call)
        .map(row => row.captionsOn)
        .join()
})
const askAssist = (name, words) =>
    as(name, CHAT + "send#Message", inRoom({body: `<span data-mention-id="${ASSIST}">@Assist</span> ${words}`})).event.eventSeq
const said = () => rows("moqui.chat.ChatEvent", inRoom({senderUserId: ASSIST, eventTypeEnumId: "CetMessage"}))
// what Assist says to a message, once it has: its runs work beside the test
function answerTo(eventSeq) {
    const until = Date.now() + 10000
    const its = () => said().filter(row => row.threadRootEventSeq === eventSeq || row.replyToEventSeq === eventSeq)
    while (!its().length && Date.now() < until) sleep(100)
    return its()
        .map(row => row.bodyText)
        .join(" | ")
}
const WITHOUT_AI = "account without AI"

feature(
    "all four were given every permission of AI by mistake: each way in answers an adult and refuses a child, for whom no model is asked",
    {
        when() {
            const ways = Object.keys(WAYS)
            const refuses = name => ways.filter(way => isRefused(WAYS[way](name)))
            // the drawer's own requests; a turn counts once it is taken, as the stand-in is too small for all that the drawer tells a model
            const drawer = name => {
                const its = {clientId: id(name), clientMessageId: id(name), clientRequestId: id(name)}
                return [
                    json(name, "/assist/bootstrap"),
                    json(name, "/assist/turn", {...its, text: "Hello"}, true),
                    ...(CHILDREN.includes(name)
                        ? [
                              json(name, "/assist/textAction", {action: "shorten", text: "One two"}, true),
                              json(name, "/assist/speak", {text: "Hello"}, true)
                          ]
                        : [])
                ].map(({errorCode}) => errorCode || "answered")
            }
            const holds = name =>
                doing(name, () => ({held: AI.slice(0, 4).filter(permission => ec.user.hasPermission(permission))})).held.length
            const out = {ways, drawers: FAMILY.map(drawer), refused: FAMILY.map(refuses), held: FAMILY.map(holds)}
            const models = [...new Set(ADULTS.flatMap(llmCalls).map(row => row.modelId))]
            return {...out, childCalls: CHILDREN.flatMap(llmCalls).length, childRuns: CHILDREN.flatMap(runsOf).length, models}
        },
        then({ways, drawers, refused, held, childCalls, childRuns, models}) {
            drawers ==
                [
                    ["answered", "answered"],
                    ["answered", "answered"],
                    [403, 403, 403, 403],
                    [403, 403, 403, 403]
                ]
            refused == [[], [], ways, ways]
            // Assist, the gateway, MCP and A2A are never theirs, whatever a group grants
            held == [4, 4, 0, 0]
            childCalls == 0
            childRuns == 0
            // and the adults were answered by the walk's stand-ins alone
            models.length > 1
            models.every(modelId => modelId.startsWith(id(""))) == true
        }
    }
)

feature("Carol calls the family's room: with the children there neither Assist nor captions come into the room or the call", {
    when() {
        steps.call = {callSessionId: inCall("CAROL", CALL + "start#Call", inRoom()).callSessionId}
        const entered = CHILDREN.map(enter)
        const direct = as("SAM", CHAT + "create#Room", {roomTypeEnumId: "CrtDirect", memberUserIdList: [ASSIST]})
        return {entered, room: addAssist("CAROL"), captions: captions("CAROL"), call: callAssist("CAROL"), direct, now: around()}
    },
    then({entered, room, captions, call, direct, now}) {
        entered == ["", ""]
        room.includes(WITHOUT_AI) == true
        captions == "guardedInCall"
        call == "guardedInCall"
        // nor does Sam write to Assist alone
        !!direct.errors == true
        now == {legs: "CltWeb,CltWeb,CltWeb", captions: ""}
    }
})

feature("Bob allows it for Sam alone: as Ann is there too, all of it is still refused", {
    when() {
        return {
            byOthers: ["CAROL", "SAM"].map(name => allow("SAM", true, name)),
            switched: allow("SAM", true),
            room: addAssist("CAROL"),
            captions: captions("CAROL"),
            call: callAssist("CAROL"),
            now: around()
        }
    },
    then({byOthers, switched, room, captions, call, now}) {
        byOthers.every(refusal => refusal.startsWith("error")) == true
        switched == ""
        room.includes(WITHOUT_AI) == true
        captions == "guardedInCall"
        call == "guardedInCall"
        now == {legs: "CltWeb,CltWeb,CltWeb", captions: ""}
    }
})

feature(
    "Bob allows it for Ann too: Assist comes and answers Carol, never Sam or Ann, who start no captions and have no way in of their own",
    {
        when() {
            const switched = allow("ANN", true)
            const bySam = captions("SAM")
            const started = [addAssist("CAROL"), captions("CAROL"), callAssist("CAROL")]
            const now = around()
            const asked = CHILDREN.map(name => askAssist(name, "What is for dinner?"))
            const carol = answerTo(askAssist("CAROL", "When is the game?"))
            const children = asked.map(answerTo)
            const open = Object.keys(WAYS).filter(way => !isRefused(WAYS[way]("SAM")))
            return {
                switched,
                bySam,
                started,
                now,
                carol,
                children,
                open,
                calls: CHILDREN.flatMap(llmCalls).length,
                runs: CHILDREN.flatMap(runsOf).length
            }
        },
        then({switched, bySam, started, now, carol, children, open, calls, runs}) {
            switched == ""
            bySam == "notAllowed"
            started == ["", "", ""]
            now == {legs: "CltAgent,CltWeb,CltWeb,CltWeb", captions: "Y"}
            carol.includes("When is the game?") == true
            // which says that it did nothing for them
            children.every(words => words.endsWith("so I did not act.") && !words.includes("dinner")) == true
            open == []
            calls == 0
            runs == 0
        }
    }
)

feature(
    "Bob turns it off for Ann: Assist and the captions leave the call at once, and in the room Assist says why it does nothing",
    {
        when() {
            const switched = allow("ANN", false)
            const now = around()
            const before = runsOf("CAROL").length
            const answered = answerTo(askAssist("CAROL", "And when is it over?"))
            return {
                switched,
                now,
                answered,
                runs: runsOf("CAROL").length - before,
                again: [captions("CAROL"), callAssist("CAROL")]
            }
        },
        then({switched, now, answered, runs, again}) {
            switched == ""
            now == {legs: "CltWeb,CltWeb,CltWeb", captions: "N"}
            answered.includes(WITHOUT_AI) == true
            runs == 0
            again == ["guardedInCall", "guardedInCall"]
        }
    }
)
