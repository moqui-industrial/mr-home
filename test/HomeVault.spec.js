// The vault in HOME (plan/design-core-apps.md §1.2, §6.5; mr-boss's VaultAccess.js): who has it, what its page is told, whom a vault is shared
// with and whose names it shows. Bob Jones is in both suites, organizes the Jones household and works for Bob Jones Consulting, as Pat does;
// Carol lives there, Sam is a child of it, Gus is a guest, and Lee is of another household. What the page does in the browser is mr-boss's
// VaultHome.spec.js. The keys here are rows alone: no vault is opened on the server.
// Run: ./moq test mr-home --spec HomeVault
const {id, make, change, system, organization, person, joins, memberId, doing, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HVA", call, login, signedInAgo})
const Access = () => ec.resource.script("component://mr-mantle/service/mantle/Access.js")
const HOME = id("JONES")
const USE = "HOUSEHOLD_VAULT_USE"
const PEOPLE = "ironstone.commons.VaultPeopleServices."
const VAULT = "moqui.security.vault."
const KEYS = ["userOrgIds", "filterOrgIds", "activeOrgId", "filterOwnPartyId", "scopeMode"]

// a request of the person's to a page of the server, in the household or, with none, at work
function page(name, path, parameters = {householdPartyId: HOME}, mode = null) {
    login(id(name), PASSWORD)
    try {
        const test = ec.screen.makeTest().rootScreen("component://webroot/screen/webroot.xml")
        if (mode) test.renderMode(mode)
        const {output, errorMessages} = test.render(path, {...(mode ? {lastStandalone: "true"} : {}), ...parameters})
        return errorMessages.length ? "error: " + errorMessages.join(" | ") : String(output || "")
    } finally {
        ec.message.clearAll()
        for (const key of KEYS) ec.user.context.remove(key)
        login("john.doe")
    }
}
const json = (name, path, parameters) => JSON.parse(page(name, path, parameters))
const setup = name => json(name, "apps/HomeCommons/Vault/setup")
// a service as one of them, called by a page of HomeCommons
const run = (name, service, parameters) =>
    doing(
        name,
        () => {
            if (!Access().enterHousehold(HOME)) throw new Error(name + " is not in the household")
            return ec.service.sync().name(service).parameters(parameters).call()
        },
        0,
        "HomeCommons"
    )
// Sam's vault, turned on or off by somebody: the refusal, or nothing
const turn = (by, on) =>
    doing(by, () =>
        ec.service
            .sync()
            .name("ironstone.home.AccessServices.store#MemberCapability")
            .parameters({householdPartyId: HOME, householdMemberId: memberId("SAM", "JONES"), userPermissionId: USE, on})
            .call()
    ).error || ""
const has = (text, ...parts) => parts.filter(part => text.includes(part)).join()
const names = list =>
    Array.from(list || [], row => row.label)
        .sort()
        .join()

spec({
    setupSpec() {
        system(() => {
            organization("JONES", true)
            organization("SMITH", true)
            organization("WORKS", false)
            for (const name of ["BOB", "CAROL", "SAM", "GUS", "LEE", "PAT"]) {
                person(name, true)
                make(VAULT + "VaultPersonalKey", {personalKeyId: id(name), userId: id(name), statusId: "VpkActive", fromDate: 0})
            }
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            joins("SAM", "JONES", "Child", "CHILD")
            joins("GUS", "JONES", "Guest", "GUEST")
            joins("LEE", "SMITH", "Member", "ORGANIZER")
            for (const name of ["BOB", "PAT"]) {
                make("moqui.security.UserGroupMember", {userGroupId: "BOSS_USERS", userId: id(name), fromDate: 0})
                make("mantle.party.PartyRelationship", {
                    relationshipTypeEnumId: "PrtEmployee",
                    fromPartyId: id(name),
                    fromRoleTypeId: "Employee",
                    toPartyId: id("WORKS"),
                    toRoleTypeId: "OrgInternal",
                    fromDate: 0
                })
            }
            // a party is its household's or its employer's, as the services that make them have it
            for (const name of ["CAROL", "SAM", "GUS"]) change("mantle.party.Party", {partyId: id(name), ownerPartyId: HOME})
            change("mantle.party.Party", {partyId: id("LEE"), ownerPartyId: id("SMITH")})
            change("mantle.party.Party", {partyId: id("PAT"), ownerPartyId: id("WORKS")})
            // Bob's vault, with somebody of home and somebody of work on it
            make(VAULT + "Vault", {
                vaultId: id("V"),
                vaultKindEnumId: "VkPersonal",
                lockEnumId: "VlSharedKey",
                ownerUserId: id("BOB"),
                keyVersion: 1,
                revision: 1
            })
            for (const name of ["BOB", "CAROL", "PAT"])
                make(VAULT + "VaultMember", {
                    vaultId: id("V"),
                    userId: id(name),
                    keyVersion: 1,
                    roleEnumId: "VrManage",
                    fromDate: 0
                })
        })
    }
})

feature("a member has the vault, a guest has none, and a child has it once an organizer turns it on", {
    when() {
        const shows = name =>
            has(page(name, "menuData/apps/HomeCommons"), '"HomeCommons/Vault"', "/HomeCommons/Vault") +
            (setup(name).off ? " off" : " on")
        const settings = name => has(page(name, "apps/HomeCommons/Settings", {householdPartyId: HOME}, "html"), "Vault key")
        const before = ["BOB", "CAROL", "SAM", "GUS"].map(shows)
        const refused = [
            run("SAM", PEOPLE + "search#VaultPeople", {}).error,
            run("SAM", PEOPLE + "get#VaultUserNames", {userIds: id("SAM")}).error,
            run("GUS", PEOPLE + "search#VaultPeople", {}).error
        ]
        const byCarol = turn("CAROL", true)
        const byBob = turn("BOB", true)
        const after = shows("SAM")
        const found = names(run("SAM", PEOPLE + "search#VaultPeople", {}).optionList)
        const pages = ["SAM", "GUS"].map(settings)
        const taken = turn("BOB", false) + shows("SAM")
        return {before, refused, byCarol, byBob, after, found, pages, taken}
    },
    then({before, refused, byCarol, byBob, after, found, pages, taken}) {
        before == ["/HomeCommons/Vault on", "/HomeCommons/Vault on", " off", " off"]
        refused.every(error => String(error).includes("The vault is not turned on for you")) == true
        byCarol.includes("PERMISSION_DENIED") == true
        byBob == ""
        after == "/HomeCommons/Vault on"
        // Gus has a vault key, and as a guest no page here to open a vault
        found == ["BOB", "CAROL"].map(id).join()
        pages == ["Vault key", ""]
        taken == " off"
    }
})

feature(
    "the page is told HOME's own pages, that no business's recovery key is offered, and whose a vault is; without a vault nothing else",
    {
        when() {
            const {links, hide, words, itemTypes} = setup("CAROL")
            const off = setup("GUS")
            return {
                links: Object.values(links),
                recovery: hide.vaultRecovery,
                note: words.vaultNote,
                types: itemTypes.length > 3,
                off: Object.keys(off).sort().join(),
                work: json("BOB", "apps/Commons/Vault/setup", {}).links,
                tui: ["CAROL", "GUS"].map(name => page(name, "apps/HomeCommons/Vault", {householdPartyId: HOME}, "tui"))
            }
        },
        then({links, recovery, note, types, off, work, tui}) {
            links ==
                ["/qapps/HomeCommons/Vault", "/qapps/HomeCommons/Settings/VaultKey", "/qapps/Today/Settings/Account"].map(
                    url => url + "?householdPartyId=" + HOME
                )
            recovery == true
            note.includes("cannot open anybody's vault, not a child's either")
            types == true
            off == "hide,links,off,words"
            work.vault == "/qapps/Commons/Vault"
            has(tui[0], "Your vault opens in the browser", "not a child's either") ==
                "Your vault opens in the browser,not a child's either"
            has(tui[1], "Your vault opens in the browser", "The vault is not turned on for you") ==
                "The vault is not turned on for you"
        }
    }
)

feature("both the organizer and the child read that nobody but the child opens their vault", {
    when() {
        turn("BOB", true)
        const householdMemberId = memberId("SAM", "JONES")
        const person = (name, parameters) =>
            page(name, "apps/Household/People/MemberDetail", {householdPartyId: HOME, ...parameters}, "tui")
        return {
            organizer: person("BOB", {householdMemberId}),
            child: person("SAM", {}),
            own: person("CAROL", {})
        }
    },
    then({organizer, child, own}) {
        has(organizer, "keep passwords and codes in a vault", "A vault of SAM Jones opens for them alone. You cannot open it") ==
            "keep passwords and codes in a vault,A vault of SAM Jones opens for them alone. You cannot open it"
        child.includes("Your vault opens for you alone. Who organizes the household cannot open it") == true
        has(own, "keep passwords and codes in a vault", "opens for") == "keep passwords and codes in a vault"
    }
})

feature("a vault is shared from HOME with its members and children, and who is on it has a name at home and at work", {
    when() {
        const userIds = ["CAROL", "PAT", "LEE"].map(id).join()
        const told = (path, parameters) =>
            Object.keys(json("BOB", path + "/Vault/userNames", {userIds, ...parameters}).names).sort()
        // of whom the people search of this page leaves out, those Bob knows by the other
        const elsewhere = doing(
            "BOB",
            () => {
                Access().enterHousehold(HOME)
                return {
                    found: ec.resource
                        .script("component://mr-boss/service/ironstone/commons/VaultAccess.js")
                        .knownElsewhere(["CAROL", "PAT", "LEE"].map(id))
                }
            },
            0,
            "HomeCommons"
        ).found
        return {
            home: names(json("BOB", "apps/HomeCommons/Vault/userChoices", {householdPartyId: HOME, term: ""})),
            work: names(json("BOB", "apps/Commons/Vault/userChoices", {term: "HVA"})),
            atHome: told("apps/HomeCommons", {householdPartyId: HOME}),
            atWork: told("apps/Commons", {}),
            elsewhere: Array.from(elsewhere).sort()
        }
    },
    then({home, work, atHome, atWork, elsewhere}) {
        home == ["CAROL", "SAM"].map(id).join()
        work == id("PAT")
        // Lee is on no vault of his
        atHome == [id("CAROL"), id("PAT")]
        atWork == [id("CAROL"), id("PAT")]
        elsewhere == [id("CAROL"), id("PAT")]
    }
})

feature("who made an organization's recovery key is named in a household only for a vault that lists the key", {
    when() {
        system(() => {
            // as long as keys are, so that the server reads the record
            const [encryptPublic, verifyPublic] = ["00".repeat(1216), "00".repeat(32)]
            change(VAULT + "VaultPersonalKey", {personalKeyId: id("SAM"), encryptPublic, verifyPublic})
            make(VAULT + "VaultRecoveryKey", {
                recoveryKeyId: id("RK"),
                publicKey: encryptPublic + verifyPublic,
                makerUserId: id("SAM"),
                makerKeyId: id("SAM"),
                signature: "00".repeat(64),
                sharesNeeded: 2,
                sharesTotal: 3,
                fromDate: 0
            })
        })
        const told = () => Object.keys(run("CAROL", PEOPLE + "get#VaultUserNames", {userIds: id("SAM")}).names || {})
        const apart = told()
        system(() =>
            make(VAULT + "VaultMember", {
                vaultId: id("V"),
                userId: "recovery:" + id("RK"),
                keyVersion: 1,
                roleEnumId: "VrManage",
                fromDate: 0
            })
        )
        return {apart, listed: told()}
    },
    then({apart, listed}) {
        apart == []
        listed == [id("SAM")]
    }
})

feature("a guest does not learn the household's names by a vault, and at work the maker of a recovery key is named as before", {
    when() {
        const knows = name =>
            doing(
                name,
                () => {
                    Access().enterHousehold(HOME)
                    return {
                        found: ec.resource
                            .script("component://mr-boss/service/ironstone/commons/VaultAccess.js")
                            .knownElsewhere([id("CAROL")])
                    }
                },
                0,
                "HomeCommons"
            ).found
        system(() => {
            person("NEL", true)
            change("mantle.party.Party", {partyId: id("NEL"), ownerPartyId: id("WORKS")})
            make("mantle.party.PartyRelationship", {
                relationshipTypeEnumId: "PrtEmployee",
                fromPartyId: id("NEL"),
                fromRoleTypeId: "Employee",
                toPartyId: id("WORKS"),
                toRoleTypeId: "OrgInternal",
                fromDate: 0
            })
            const [encryptPublic, verifyPublic] = ["00".repeat(1216), "00".repeat(32)]
            const key = {personalKeyId: id("NEL"), userId: id("NEL"), statusId: "VpkActive", fromDate: 0}
            make(VAULT + "VaultPersonalKey", {...key, encryptPublic, verifyPublic})
            make(VAULT + "VaultRecoveryKey", {
                recoveryKeyId: id("RK2"),
                publicKey: encryptPublic + verifyPublic,
                makerUserId: id("NEL"),
                makerKeyId: id("NEL"),
                signature: "00".repeat(64),
                sharesNeeded: 2,
                sharesTotal: 3,
                fromDate: 0
            })
        })
        const told = (path, parameters) =>
            Object.keys(json("BOB", path + "/Vault/userNames", {userIds: id("NEL"), ...parameters}).names)
        return {
            guest: Array.from(knows("GUS")),
            member: Array.from(knows("BOB")),
            work: told("apps/Commons", {}),
            home: told("apps/HomeCommons", {householdPartyId: HOME})
        }
    },
    then({guest, member, work, home}) {
        guest == []
        member == [id("CAROL")]
        work == [id("NEL")]
        home == []
    }
})

feature("the contacts in a vault are under Contacts for who has a vault", {
    when() {
        turn("BOB", false)
        const [member, child] = ["CAROL", "SAM"].map(name =>
            has(page(name, "apps/HomeCommons/Contacts/List", {householdPartyId: HOME}, "qvt"), "ContactsVaultContacts")
        )
        return {member, child}
    },
    then({member, child}) {
        member == "ContactsVaultContacts"
        child == ""
    }
})

feature("an organizer who has no vault yet, as in a household from before it, adds members and organizers all the same", {
    when() {
        system(() => {
            const held = {organizationPartyId: HOME, userId: id("BOB"), userPermissionId: USE}
            const [row] = Array.from(ec.entity.find("mantle.party.OrganizationPermission").condition(held).disableAuthz().list())
            change("mantle.party.OrganizationPermission", {
                organizationPermissionId: row.organizationPermissionId,
                thruDate: Date.now() - 1000
            })
        })
        const {optionList} = run("BOB", "ironstone.home.PeopleServices.get#StartOptions", {householdPartyId: HOME})
        return {vault: setup("BOB").off ? "off" : "on", offered: Array.from(optionList, row => row.householdBundleId).filter(bundle => bundle.startsWith("HOME_")).sort()}
    },
    then({vault, offered}) {
        vault == "off"
        offered == ["HOME_CHILD", "HOME_GUEST", "HOME_MEMBER", "HOME_ORGANIZER"]
    }
})
