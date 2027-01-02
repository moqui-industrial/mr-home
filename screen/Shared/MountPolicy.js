// What HOME leaves out of the screens it mounts from IronStone BOSS and from the framework's Comms, and its words for what they show
// (plan/design-core-apps.md §1.6): the mountPolicy of each root, which HouseholdRoot.js puts in the root's context and the
// framework's ScreenMount.js reads for the screens (docs/ui/Qvt-Client.md of mr-moqui). It hides and renames, and decides nothing:
// whoever asks a hidden part's service by hand has the service's own answer. CC0 plus patent grant.
//
// A part or word is asked for by the screen that has it, by the name it has here: grep the name to find it. HomeMounts.spec.js
// fails for one that no screen asks for.

// Everywhere: the panels of a record are under every root, and a task has the same words in every app, Mantle's for a home, which its
// messages and notices have too. Needs help is no status, but a request beside the task (design-projects.md §7.1).
const {HOME_WORDS} = ec.resource.script("component://mr-mantle/service/mantle/work/StatusWords.js")
const EVERYWHERE = {
    hide: [
        "recordMail", // Chatter: mail to somebody outside, from a record
        "fileRecords" // Files and RecordFiles: the drive of the records' files
    ],
    words: {...HOME_WORDS, organization: "Household"}
}
// Sync, the addresses and passwords of phones and computers, under Home Lab and, for who has none, Commons' settings. A password is one of an
// account, which knows no household: it opens what the person has at work too
const SYNC_WORDS = {
    syncTitle: "Phones and computers",
    syncOpens:
        "This password opens all that you can sync here: what is yours and what your households share, and if you also work on this server, your calendars, contacts and files of work too.",
    syncListed: "A device gets all of these, and in a folder all your drives, from home and from work alike.",
    syncContacts: "Contacts alone" // offered beside all of it only where there is this word
}
// By the route of the root (service/ironstone/home/Apps.js)
const APPS = {
    Today: {
        hide: [
            // Account: who one is has a page of HOME's own (Today/Settings/You), and git is no part of a home
            "accountPerson",
            "accountGit",
            "calendarHours", // Preferences: the days and hours somebody works
            "topicsOfNoApp", // Notifications: the topics that no app of HOME registers
            "searchSyntax" // Search: how to search one field of a record by its name
        ],
        without: {HomeComms: ["mailPreferences"]}, // Preferences: mail's, for who has no Comms
        words: {
            accountTitle: "Sign-in and devices",
            approvalsWaiting: "Waiting for you",
            // Search: the kinds of things it finds, by the type of their document
            MantleParty: "People and contacts",
            MantleTask: "Tasks",
            MantleEvent: "Events",
            MantleWikiPage: "Pages and notes",
            notificationsPage: "All notifications",
            notificationsHelp:
                "What waits for you, mentions and reminders come to Notifications, which the header counts; news comes to Updates. A daily digest sends what you have not read in one email, at the hour you choose, in your time zone.",
            timeZonePlace:
                "Your time zone is on About you; the calendar shows every time in it, and an event that is local to another zone its time there too.",
            organizationZone: "My household's time zone",
            organizationZoneHelp:
                "A second hour column in the day and week views; your household's zone shows only when it is not yours"
        }
    },
    Chores: {
        hide: ["filePicker"] // a chore's files: a copy from a drive, whose files are Commons', and not everybody of Chores has that
    },
    HomeAndAuto: {
        hide: [
            "filePicker", // a place's files, likewise
            // Chatter of a repair, a thing or a place: its id; the changes of its fields, as its page has its history in the words of a home; links to other
            // records, which are of apps that not everybody of this one has; a chat room of its own beside what is written there; and messages to somebody, calls and meetings,
            // which are of other apps
            "taskKeys",
            "recordChanges",
            "recordLinks",
            "recordChat",
            "recordMessages"
        ],
        // Chatter: what people at home write beside a repair, a thing or a place
        words: {
            chatterTitle: "Messages##Home",
            chatterNotes: "Messages##Home",
            chatterNote: "Message##Home",
            chatterHint: "Write something… @ to name somebody",
            chatterSend: "Send##Home",
            chatterSeenBy: "Everybody who sees this page reads it",
            chatterSaid: "It is written there now",
            chatterSearch: "Search what is written here",
            RqCntImage: "Photo##Home" // Files of a repair: the type of a picture, which one that is added there gets too
        }
    },
    HomeCommons: {
        hide: [
            // Contacts: the directory and what joins it, the roles of customers and suppliers, an employee's card, the tabs of
            // requests and of consent, and the search for duplicates
            "contactDirectory",
            "contactRoles",
            "contactEmployee",
            "contactRequests",
            "contactConsent",
            "contactDuplicates",
            // Tasks and a task's page: ids, the purposes of a task, requests, projects and time
            "taskKeys",
            "taskTypes",
            "taskRequests",
            "taskProjects",
            "taskTime",
            // Files: mirrors, and the choice of a drive's storage, which is a folder; who may add a directory of the server still does
            "fileMirrors",
            "fileStorages",
            // Pages: the choice of a space, and drafts, reviews and publishing
            "pageSpaces",
            "pageReview",
            // Calendar and an event's page: rooms and equipment, working hours, ids, and an event that everybody on this server sees
            "calendarRooms",
            "calendarHours",
            "eventKeys",
            "calendarEveryone",
            // Settings: the choice of an organization, as the household in use is the only one
            "organizationChoice",
            // a drive's addresses for SFTP and git
            "syncShell",
            // Vault: the recovery key of an organization, whose holders are of the business
            "vaultRecovery"
        ],
        without: {HomeComms: ["pageBoards"]}, // a new whiteboard, whose editor is Comms'
        words: {
            ...SYNC_WORDS,
            ownNotes: "My notes (only you, and who runs this server)",
            taskUndo: "Undo", // takes a change of status back; a screen with no word for it does not offer it
            eventMap: "View map##Place", // where an event is, on the map; as taskUndo
            inviteOutside: "Invite somebody from outside", // a guest, to an event or a file; as taskUndo, and only for who may invite one
            // Vault: whose it is, for a child and who organizes alike, and what is said of a password that nobody can find again
            vaultNote:
                "A vault opens only for you and the people you share it with. Who organizes the household cannot open anybody's vault, not a child's either, and cannot help when its passphrase and recovery code are lost.",
            vaultWarning:
                "Only this password opens this vault. It is never sent to the server nor kept anywhere. Nobody can open the vault without it: not who runs this server, organizes your household or makes this software. If you lose it, all in the vault is lost for good."
        }
    },
    HomeComms: {
        hide: [
            "messageWork", // Create a case and Report a problem, beside a message
            "publicRooms", // rooms that everybody on this server may read, a business's people too
            "mailInside", // an automatic reply of its own for the people of an organization
            // Mail: a request made from a message, BOSS's mailboxes that several people read, an account of several people, and mail
            // put on the records of customers and suppliers
            "mailRequests",
            "mailboxes",
            "mailShared",
            "mailFiling",
            // Calls: queues, which an administrator puts people into at work; what is of phone numbers and voicemail, for who has none; and
            // the board of a call link by its id
            "callQueues",
            "phoneForms",
            "callBoardId"
        ],
        words: {
            inviteOutside: "Invite somebody from outside", // a guest, to a room; as in Commons
            boardsChanged: "Other whiteboards you changed lately", // of the household and of rooms; without the word only a file to add asks for them
            callsOff: "Calls are not turned on here. Who runs this server can turn them on.",
            phoneOff:
                "There is no phone service here, so no phone numbers and no voicemail. A call to somebody who has an account on this server needs neither.",
            phoneNoNumber:
                "You have no phone number here. Who runs this server can give you one. A call to somebody who has an account here needs none.",
            callLinksOff: "An organizer of the household says who may give out a link",
            callLinkConfirm: "To make a link, confirm first that it is you.", // a link asks for a recent sign-in, which a terminal has to be told
            chatStart: "Message somebody, or make a room for some of you.",
            chatPanelStart: "Message somebody: one person, or several for a group."
        }
    },
    HomeLab: {
        hide: ["syncShell"], // Sync: SFTP; the steps for a phone come first
        words: SYNC_WORDS
    }
}

// apps: those that are on for the person in the household of the page; what is of another is left out too (without)
const policyOf = (appKey, apps = []) => ({
    hide: [
        ...EVERYWHERE.hide,
        ...(APPS[appKey]?.hide || []),
        ...Object.entries(APPS[appKey]?.without || {}).flatMap(([app, parts]) => (apps.includes(app) ? [] : parts))
    ],
    words: {...EVERYWHERE.words, ...APPS[appKey]?.words}
})
// The policy for who may do these things in the household in use, and has these apps on there (get#HouseholdContext)
function policyFor(appKey, {capabilities, apps}) {
    const policy = policyOf(appKey, Array.from(apps || []))
    const mayInvite = ["HOUSEHOLD_MEMBER_MANAGE", "HOUSEHOLD_GUEST_INVITE"].some(id =>
        Array.from(capabilities || []).includes(id)
    )
    if (!mayInvite) delete policy.words.inviteOutside
    // Calls and Chat: a link that works without an account, or takes people into a room
    const shares = () => ec.resource.script("component://mr-mantle/service/mantle/party/HouseholdShares.js")
    if (appKey === "HomeComms" && !shares().mayLink()) policy.hide.push("outsideLinks")
    return policy
}

;({apps: Object.keys(APPS), policyOf, policyFor})
