// What a household is told of its server's backups (plan/design-core-apps.md §10, §16.3 BackupHonestyWalk), from a new server on: nobody has turned
// the daily backup on, one is asked for that writes nothing, one goes well, the next fails, and last the database is on another server. In
// each, Carol Jones, who lives there, and Bob Jones, who organizes the household and looks after the server, read a true sentence on the
// pages of Home Lab, and "It works" only while there is a good backup and another planned.
// Run and real: the pages, and Back up now, which Bob presses: it starts a run of the server's backup job. Only a started server backs its
// database up, so in the process of the specs that run writes nothing and says so. Made up: the runs that wrote an archive or failed, as the rows that a
// run leaves; the row of the job that an administrator turns on; and the conf that names another database server, to which nothing connects.
// Run: ./moq accept mr-home --spec BackupHonestyWalk
const {id, make, rows, system, organization, person, joins, PASSWORD} = ec.resource
    .script("component://mr-home/test/HomeSpecLib.js")
    .lib({prefix: "HBW", call, login, signedInAgo})
const JOB = {jobName: "backup_EmbeddedDatabase_daily"}
const JOBS = "moqui.service.job.ServiceJob"
const RUN = JOBS + "Run"
const LEDGER = "moqui.server.BackupRequestLedger"
const {pages, words} = ec.resource.script("component://mr-home/test/HomePagesLib.js")
const {page, post, json, reads} = pages({id, login, PASSWORD, home: id("JONES")})

// What Is it working? says of the backups: the row's cells, and below it the reasons for who has them
function status(name) {
    const html = page(name, "HomeLab/Status")
    const row = (html.match(/<tr>[\s\S]*?<\/tr>/g) || []).find(text => words(text).startsWith("Backups")) || ""
    const [, now = "", meanwhile = ""] = (row.match(/<td>[\s\S]*?<\/td>/g) || []).map(words)
    return {now: now.replace(/ Checked .*/, ""), meanwhile, all: words(html)}
}
// What each of the two reads now; the answer of the services' states is kept for a minute, which is over
function read() {
    ec.cache.getCache("moqui.admin.service.status").clear()
    return {
        carol: status("CAROL"),
        bob: status("BOB"),
        server: reads("BOB", "HomeLab/Server"),
        // whether each one's day has the backup among what waits
        today: ["BOB", "CAROL"]
            .map(name => json(name, "Today/Home/day").waiting.some(({title}) => title === "The last backup did not go well"))
            .join()
    }
}
let seq = 0
function backupRan(hoursAgo, fields) {
    const startTime = Date.now() - hoursAgo * 3600000
    system(() => make(RUN, {jobRunId: id("R" + ++seq), ...JOB, startTime, endTime: startTime + 2000, hasError: "N", ...fields}))
}
const ARCHIVE = "/var/moqui/backup/moqui-20261110T020000Z-d.dump"
const REASON = "moqui: pg_dump exited with status 1"
const jobRow = () => rows(JOBS, JOB)[0]
const setJob = fields => system(() => jobRow().cloneValue().setAll(fields).update())
let seeded = null
const clear = () =>
    system(() => {
        for (const entity of [JOBS + "RunLock", RUN, LEDGER]) ec.entity.find(entity).condition(JOB).disableAuthz().deleteAll()
    })

spec({
    stepwise: true,
    setupSpec() {
        clear()
        const {paused, cronExpression} = jobRow()
        seeded = {paused, cronExpression}
        system(() => {
            organization("JONES", true)
            for (const name of ["BOB", "CAROL"]) person(name, true)
            joins("BOB", "JONES", "Member", "ORGANIZER")
            joins("CAROL", "JONES", "Member", "MEMBER")
            make("moqui.security.UserGroupMember", {userGroupId: "HOME_LAB_OPERATORS", userId: id("BOB"), fromDate: 0})
        })
    },
    cleanupSpec() {
        setJob(seeded)
        clear()
        ec.cache.getCache("moqui.admin.service.status").clear()
    }
})

feature("on a new server nobody has turned the backup on: Carol reads that nothing is copied, Bob what to do about it", {
    when: () => read(),
    then({carol, bob, server, today}) {
        carol.now == "Not set up"
        carol.meanwhile == "What is here is copied nowhere. Keep what you cannot lose in another place too."
        carol.all.includes("tell who looks after the server") == true
        bob.now == "Not set up"
        bob.all.includes("Why, for you who look after the server") == true
        server.includes("the daily backup is paused until somebody turns it on") == true
        server.includes("An administrator of the server turns it on") == true
        server.includes("Last good one There is none") == true
        server.includes("Not in the backup") == true
        server.includes("The field-encryption key") == true
        today == "false,false"
    }
})

feature("Bob asks for one now, its run writes nothing, and nobody is told that there is a backup", {
    when() {
        const carols = post("CAROL", "HomeLab/Server/runBackup", {reason: "Before the holidays", operationKey: "HBW-0"})
        const pressed = post("BOB", "HomeLab/Server/runBackup", {reason: "Before the holidays", operationKey: "HBW-1"})
        const until = Date.now() + 60000
        let run = null
        do {
            sleep(100)
            run = rows(RUN, JOB)[0]
        } while (run?.endTime == null && Date.now() < until)
        return {carols, pressed, run, runs: rows(RUN, JOB).length, results: JSON.parse(run.results), ...read()}
    },
    then({carols, pressed, run, runs, results, carol, bob, server}) {
        carols.includes("not authorized") == true
        pressed.startsWith("error") == false
        runs == 1
        run.userId == id("BOB")
        run.hasError == "N"
        results.archivePath == ""
        carol.now == "Not working"
        carol.meanwhile == "What is here may not be copied anywhere now. Keep what you cannot lose in another place too."
        bob.now == "Not working"
        server.includes("Last good one There is none") == true
        server.includes("the daily backup is paused until somebody turns it on") == true
        // and another one is not to be had at once
        server.includes("A backup cannot be asked for now") == true
    }
})

feature("a good one with the daily backup still paused is not a backup that works; turned on, it is, and only then", {
    when() {
        clear()
        backupRan(5, {results: JSON.stringify({archivePath: ARCHIVE, bytesWritten: 4096, skipped: "N"})})
        const paused = read()
        // on a schedule that is not reached while the walk runs
        setJob({paused: "N", cronExpression: "0 0 3 1 1 ? 2099"})
        return {paused, on: read()}
    },
    then({paused, on}) {
        paused.carol.now == "Not working"
        paused.bob.now == "Not working"
        // Bob is told when the last one was, on both pages, and Carol is not
        !!paused.bob.meanwhile.match(/Last backup: (today|yesterday) at /) == true
        paused.carol.all.includes("Last backup") == false
        !!paused.server.match(/Last good one (today|yesterday) at /) == true
        paused.server.includes("is paused until somebody turns it on") == true
        on.carol.now == "It works"
        on.bob.now == "It works"
        on.server.includes("The last backup went well, and the next one is planned.") == true
        // what is not in it is said of a good one too
        on.server.includes("Not in the backup") == true
        on.server.includes("Nobody has tried here whether a backup can be brought back") == true
    }
})

feature("the next one fails: both read that it does not work, and Bob's day says so, with nothing of the server's insides", {
    when() {
        backupRan(2, {hasError: "Y", errors: REASON})
        return read()
    },
    then({carol, bob, server, today}) {
        carol.now == "Not working"
        carol.meanwhile == "What is here may not be copied anywhere now. Keep what you cannot lose in another place too."
        bob.now == "Not working"
        server.includes("The last backup did not go well.") == true
        // the good one before it is still there to go back to
        !!server.match(/Last good one (today|yesterday) at /) == true
        today == "true,false"
        !!(carol.all + bob.all + server).match(/pg_dump|\/var\/moqui/) == false
    }
})

feature("with the database on another server nobody here knows, whatever the runs of this one say, and none is asked for", {
    when: () =>
        withConf("entity-facade/datasource[transactional]@database-conf-name", "postgres", () =>
            withConf("entity-facade/datasource[content]@database-conf-name", "postgres", () => {
                clear()
                backupRan(1, {results: JSON.stringify({archivePath: ARCHIVE, bytesWritten: 4096, skipped: "N"})})
                post("BOB", "HomeLab/Server/runBackup", {reason: "Before the holidays", operationKey: "HBW-2"})
                return {...read(), runs: rows(RUN, JOB).length}
            })
        ),
    then({carol, bob, server, today, runs}) {
        carol.now == "Not known"
        carol.meanwhile == "Whether it is copied is not known here. Ask who looks after the server."
        bob.now == "Not known"
        server.includes("The database is on another server, whose backups are made there or not. Nothing here knows.") == true
        server.includes("A backup cannot be asked for now: This instance's database is not run by this server") == true
        runs == 1
        today == "false,false"
    }
})
