# IronStone HOME — Media implementation

December 30, 2026 — all phases (MP1 to MP26, MP14b) are built, reviewed and merged, with their focused specs and the acceptance walks of the design. The full
run over them is done (FM103), and what only a real phone, headset, disk or screen reader shows is listed in mr-moqui's `plans/Testing-Needed.md`.

How [design-media.md](design-media.md) gets built, in phases that each end tested. This file names each phase's scope by the
design's sections and needs (`HM-`), and the design stays the place for detail. During the build it is the log: status and
what each phase built, decisions, findings against the code, and what is deferred.

**Inputs:** [initial design §3.2](initial-design.md#32-media-photos-music-videos-ebooks-and-audiobooks) ·
[core apps](design-core-apps.md) and [their implementation](impl-core-apps.md) (the pattern) ·
[Media helper](../../../../../docs/interfaces/Media-Helper.md) ·
[Practices-App-Dev](../../../../../docs/dev/Practices-App-Dev.md) · [Build-Test](../../../../../docs/Build-Test.md)

Paths: `MM` is `runtime/components/addon/mr-mantle` of mr-moqui, `MB` mr-boss, `MH` this repository, `FW`
`runtime/components/base/framework`, `CORE` `crates/moqui-core/src`, `JS` `runtime/components/base/webroot/screen/webroot/js`,
`GPL` `helpers/mr-gpl-helper`.

Sections: [1 rules](#1-ground-rules) · [2 phases](#2-phases) · [3 order](#3-order) · [4 decisions](#4-decisions) ·
[5 findings](#5-findings) · [6 later](#6-later) · [7 verification](#7-verification)

## 1. Ground rules

- At most three agents at once, a reviewer included (the user's decision, December 29, 2026). Agents start no helpers of their
  own, and run focused tests only, no full suites.
- Each worker has a worktree and the files of its phase. A file that several phases change (`FileServices.xml`, `qapps.xml`,
  `MoquiConf.xml`, `Apps.js`) belongs to one worker in a batch, and the others' lines are merged after.
- When a batch is complete, a fresh agent that wrote none of it reviews it whole (the user's decision, December 29, 2026):
  against the design, the rules of mr-moqui's `AGENTS.md` and the decisions here, access first. It gets the changes, not the
  workers' conclusions. Its findings go under [Findings](#5-findings), are fixed, and are rechecked with focused tests before
  the next batch starts.
- No stop for the user's review between stages (the user's decision, December 29, 2026). What still waits for the user: a
  locked file, a whole acceptance suite, and a decision that changes the design.
- One build at a time through `./moq one-build`. A reviewed batch is merged to master in each repository, not pushed.
- Two full runs, by one agent: after batch F, since the access rule touches every file route, and after MP26.
- `GPL` builds on its own against a pushed revision of mr-moqui. In a checkout `moq` patches that pin to the checkout; the pin
  itself moves only after the user pushed mr-moqui. Since MP4 the two build only together.
- New crates and vendored files pass the license checks (`crates/moqui-release`, `crates/moqui-core/tests/browser_libs.rs`).
- Seed data that existing databases need goes in `10-seed`; tests of access show the correct behavior, never a fault; people
  in examples are those of [the core apps](impl-core-apps.md#1-ground-rules).
- `test/budget` of mr-home, mr-mantle and the framework rises by the measured share at the end of a stage, dated and noted in
  the file (the user's agreement, December 29, 2026).

## 2. Phases

The ids are `MP`, since `M1` to `M10` are the phases of the framework's [Media plan](../../../../../plans/archive/Media.md).

### Stage 1: storage and access (ME1)

| Phase | Scope | Status |
| --- | --- | --- |
| MP0 | The design corrected, this file | done |
| MP1 | `HM-DISK-DRIVE`: `disk://<name>/<path>` (`CORE/resource/disk`), its roots `resource-facade/disk-root` in the conf (read only unless it says otherwise), `getStorageStatus`, `getDiskRoots`, a content tag of size and time, `create#Drive` with storage `disk`, the drive's own trash ([Revision management](../../../../../docs/data/Revision-Management.md)) | done |
| MP2 | `HM-WALK`: `ec.resource.walkChanges` (`CORE/resource/walk.rs`, `crates/moqui-git/src/walk.rs`), a page at a time, and on git since a commit | done |
| MP3 | `HM-EXIF`: `MediaServices.read#ImageInfo`; `HM-STRIP` for photos: `copy#ImageWithoutMetadata` (`CORE/service/photo`); pictures made of another in its colors, as sRGB (`images_color.rs`) | done |
| MP4 | `HM-SOURCE`: the helper reads its source in windows of 1 MiB (protocol 3, `crates/moqui-host/src/media/window.rs`); the tags of an audio stream too | done |
| MP5 | `HM-CATALOG`: `mantle.media` (`MM/entity/media`), `MediaScope.js`, `MM/data/10-seed/MediaFilters.xml` for both organization sets and an administrator's; `MEDIA_LIBRARY_ADD`, `MEDIA_SOURCE_USE`, `MEDIA_SHARE_OUTSIDE` | done |
| MP6 | `HM-ACCESS` and `HM-DRIVE-ACCESS`: the rule once in `MediaAccess.js`, `MediaAccessServices`, `HouseholdFiles.js` `settleAccess`, `create#LibraryDrive`; `/apps/mediaFile` over `MediaItemServices.open#MediaFile` (`MediaBytes.js`) | done |
| MP7 | `HM-SCAN`: `MediaLibraryServices`, `MediaItemServices`, `MediaWorkServices` and the four jobs (`MM/service/mantle/media`, `MM/data/10-seed/MediaJobs.xml`), `Media.secas.xml`, `Media.gitecas.xml`; how it works is in `MM/docs/Media.md` | done |
| MP8 | `Media` as a root: Home, Libraries (AddLibrary, LibraryDetail, AddFolder, Problems, Removed), Settings; Home Lab's MediaStorage and MediaOffer, libraries in its Storage; `ironstone.home.MediaServices`, `Media.js`. `MediaBackendsWalk`, `MediaScanWalk` | done |
| MP9 | `MediaPeople.js` and `MediaPeopleServices` (invitations to an album or a library, what ends with a place, leaving with folders and albums), named shares in Your households. `MediaPrivateWalk` | done |

### Stage 2: photos (ME2)

| Phase | Scope | Status |
| --- | --- | --- |
| MP10 | `HM-DERIVED`: `MediaServices.get#DerivedPicture`, `make#DerivedPictures`, `remove#DerivedPictures` (`CORE/service/derived`), setting `media/derived-pictures` | done |
| MP11 | `HM-UPLOAD`: `org.moqui.resource.UploadServices` ([Uploads](../../../../../docs/data/Uploads.md)), `moqui.uploads` and `m-upload-tracker` (`JS/WebrootUploads.js`), used by BOSS's Files too | done |
| MP12 | `HM-GRID`: `m-media-grid` and `m-media-viewer` (`JS/WebrootMediaViews.js`, [Qvt-Client](../../../../../docs/ui/Qvt-Client.md)), shown at `/qapps/gallery/Media`. Chat keeps its own viewer | done |
| MP13 | `mantle.media.MediaItemServices` (`get#MediaTimeline` and the reads and changes beside it), Photos, PhotoViewer, details, dates, favorites, uploading; Media's Home. Measured with 100,000 photos | done |
| MP14 | `mantle.media.MediaCollectionServices`, `MediaSearchServices`, `MediaMapServices`, `get#MediaShareChoices`; albums, the sharing page, Shared with you (`Shared/MediaOpen`), notices, `HM-SEARCH` by the catalog, `HM-PHOTO-MAP`; the rules for children and guests. `MediaSharingWalk`, `MediaChildWalk` | done |
| MP14b | Trusted households (design §8): `PrtTrustedHousehold`, the choice in Household's Settings, Media's rule for a child without Media, and T1 of [design-core-apps §4.8](design-core-apps.md#48-trusted-households-and-where-they-could-count). T2, T3 and T6 to T9 are P28 of [impl-core-apps](impl-core-apps.md). By trust a child shares only what is their own (their library, their albums), asked at each read | done |

### Stage 3: music and videos (ME3, ME4)

| Phase | Scope | Status |
| --- | --- | --- |
| MP15 | `HM-APP-RANGE`: `moqui_client::ranges`, parts of at most 4 MiB; `HM-SOUND`: `moqui.sound.claim`, `data-sound`; `HM-ANDROID-MEDIA`: `artworkUrl` of the account's own server, and nothing named on a lock screen that hides private content | done |
| MP16 | `HM-PLAYER`: `moqui.media`, `m-media-bar` and `m-media-queue` (`JS/WebrootMediaPlayer.js`, [Qvt-Client](../../../../../docs/ui/Qvt-Client.md)), shown at `/qapps/gallery/Player` | done |
| MP17 | `HM-TAGS` (`read#SoundInfo`); Music, AlbumDetail, playlists with M3U8, NowPlaying; albums matched for a whole scan (`MediaAlbums.js`), corrections with Undo | done |
| MP18 | `HM-PROGRESS`: places, conflicts, bookmarks, clearing history, and the browser's queue (`moqui.mediaProgress`); `MediaProgressKept`, a year for what was removed | done |
| MP19 | `HM-SUBTITLES` (SRT and VTT in process, those inside a film by the helper, protocol 5); Videos, VideoDetail, Watch, versions, series, the converted copy | done |

### Stage 4: books and audiobooks (ME5, ME6)

| Phase | Scope | Status |
| --- | --- | --- |
| MP20 | `HM-EPUB`: `MediaServices.read#BookPackage`, `get#BookMember`, `search#Book` (`CORE/service/book`, [Books](../../../../../docs/interfaces/Books.md)), setting `media/books` | done |
| MP21 | `HM-READER` for EPUB: two frames, pages, positions, search, highlights; lists of what a page may ask a browser to lay out, alike on the server and in the page, and a net for what still stops one | done |
| MP22 | `HM-READER` for PDF, drawn in the reader's two frames with a worker that parses and one that draws; pdf.js's text layer, character maps and fonts | done |
| MP23 | Books, BookDetail, Reader, bookshelves, bookmarks, a person's own export. `MediaReaderWalk`, `MediaProgressWalk` | done |
| MP24 | Audiobooks: parts, chapters, speed, the sleep timer. `MediaPlayerWalk` | done |

### Stage 5: large files and the end (ME7)

| Phase | Scope | Status |
| --- | --- | --- |
| MP25 | `HM-LFS`: LFS content on disk for a disk repository, with garbage collection, a check, and backup | done |
| MP26 | The terminal twins checked, words in mr-l10n, the attack surface documents, release notes, and the last full run with its fixes | done |

A screen's terminal twin comes with the screen.

## 3. Order

The phases of a batch touch different files and need nothing of each other. A batch starts when the one before it is reviewed
and its findings are fixed.

| Batch | Worker 1 | Worker 2 | Worker 3 | State |
| --- | --- | --- | --- | --- |
| A | MP1, then MP2 | MP3 | MP4 | reviewed, merged |
| B | MP5, then MP6 | MP10 | MP11 | reviewed, merged |
| C | MP7 | MP12 | MP20 | reviewed, merged |
| D | MP8 | MP9 | `HM-STRIP` for videos and sound (`copy#MediaWithoutMetadata`, helper protocol 4), then MP15 | reviewed, merged |
| E | MP13 | MP16 | MP21 | reviewed, merged |
| F | MP14 | MP17 | MP22 | MP14 and MP14b reviewed, merged; all reviewed, merged; then the first full run |
| G | MP18 | MP25 | | reviewed (MP25 twice), merged |
| H | MP19 | MP23 | | both reviewed, merged |
| I | MP24 | | | reviewed in two parts, merged |
| J | MP26 | | | reviewed, merged, and the full run |

To be tried first in their phase, as they could change its shape: the helper reading in windows (MP4), the cost of one access
check for each picture of a grid (MP6), the reader's frame inside the apps (MP21).

**Between the batches:** the framework is getting a change of forms (submitted in the background) and of the watch on entities. The screens
that are on GitHub when it is merged are checked by its own work. Those made after that push are checked here: Media's, and Household's for
trusted households, for how they save, what they show meanwhile, and what they draw again as records change.

## 4. Decisions

The user took the nine recommended answers of the design's open points on December 29, 2026; they are in its
[§13](design-media.md#13-decided). The plan's own:

- **A drive that Media makes for a household library has no owner and no members.** The library's shares alone open it. So a
  library can be private to chosen people, and nobody's leaving takes it along. Commons' Files does not list it. A drive
  that was there and is connected keeps its members, whom "Who can see this" names. A personal library stays in `Media/` of
  My files.
- **A disk folder has a scheme of its own, `disk://<name>/<path>`.** The operator names each root in the conf, with its path and
  whether HOME may write there. The database holds the name alone, so each server may have it mounted elsewhere, and no page
  shows a disk path. `file://` stays as it is.
- **Media's access is no new mechanism of the framework.** Mantle's rule on `get#DriveAccess` limits first and then asks Media, in one
  function.
- **On the routes that hand out an original (Files, WebDAV, SFTP) Media opens a file only by a share that allows the download and shows
  the place, and never above view.** Adding files goes through Media's own service.
- **One address for bytes, `/apps/mediaFile`, that names no household.** It asks what the person may see in any of theirs.
- The household's rules are Mantle's (`service/mantle/media`), the formats and components the framework's, the screens HOME's.
- A photo's day is text (`takenDay`), since a script's date is an instant and could show another day elsewhere. There is an instant
  (`takenDate`) only when the photo says its zone (MP3).
- A copy without metadata of a HEIC or TIFF is a new JPEG: taking the metadata out of a HEIC would leave its previews and its film. The
  copy is read back before it is written, and an answer without `outputLocation` means that there is none, never the original (MP3).
- A walk of a git repository since a commit compares the two trees, not the path index, so it covers merges (MP2).
- A folder that cannot be copied whole to another drive (a hidden file, a link, a name no location can say) is not moved there (batch A's review).
- A place is a record of its own, `MediaItemPlace`, which no find of a person reads; `get#MediaPlaces` answers it (batch B's review).
- A source counts only while who connected it has the drive with the right to edit, or while the operator's offer is in effect. Else its files
  are not there for anybody, and its items are listed for who manages the library (batch B's review).
- An item is shared to view, and a share of it or of a collection counts only while its maker may contribute to its library. A photo's
  original takes the right to download; sound, films and books play without it (MP6).
- `MEDIA_SHARE_OUTSIDE` lets nobody in who has no place in the household: they are invited as a guest first (MP6).
- By the user's decisions of December 29, 2026: what is shared within their household a child opens also without Media, and what comes from another
  household only while Media is on for them in a household of their own, or when their household trusts that one (MP14b). A child's photos in somebody else's album are hidden
  from its guests unless that child has `MEDIA_SHARE_OUTSIDE`; what an adult puts in from the household's library is the adult's to show (MP14).
- Search asks the catalog, not a search document as the design's `HM-SEARCH` has it: an index would need the access rule a second time. With 100,000
  photos a word took 40 to 200 ms (MP14's review).
- Of the smaller pictures only those of 320 pixels are made ahead, and the larger ones as a photo is first opened (MP10).
- Lossy WebP (a C library) and the crate `jpeg-encoder` (its license) would save 40 and 20 percent of the pictures' room. Neither is taken unless the user
  decides so (MP10).
- A scan reads the whole folder before it says which file is which: new content at a known path is a row of its own until the walk ended, so renumbered
  and swapped files keep their items (batch C's review).
- Where several known files may be the one that moved, nothing is guessed. The new file waits under Problems (MP7).
- A photo or video that others are shown by a share or an album, and that is replaced between two scans, is an edit only when the camera's time is the same to the
  second. Else it waits under Problems, closed to them, until who manages the library says whether it is the same. Music, films and books keep the simple
  rule, as their tags are edited in place (batch C's review).
- A folder of a disk that is there and empty has nothing marked missing until who manages the library confirms it. It may be a mount point (MP7).
- Contributors remove, trash, move and join only what they added (MP7).
- Chat keeps its own viewer: the shared one would load originals ahead, and in encrypted rooms open files that nobody asked for (MP12).
- A range of the grid is exactly what the person was shown between its two ends, or nothing (batch C's review).
- A copy of a video or sound without its metadata has only what is named as kept: rotation, color, chapters' times, and of music title, artist, album and track.
  What the helper does not know gets no copy. It may still say an encoder's name, a time of day without a date and captions, and a trimmed film has up to a
  group of pictures from before its start, which players hide. PDF and EPUB go as they are, which MP14's share dialog says (batch D's review).
- An offer of a folder of the server goes through a drive of its own with no owner, and does not count while somebody has a drive in that folder or around it (MP8).
- A press on Problems or Removed acts on what the page showed, by its content tag or trash id, or on nothing (batch D's review).
- Who leaves: shares by name to one person stay until they end them, shares to the household end, a folder of theirs is disconnected with 30 days in which copies take
  the items back, and an album can be left as a copy. A household library without a member who manages it gets an organizer (MP9).
- Media is off for people who are in a household already, until an organizer turns it on (MP8).
- All entities of Media are `generic-access="none"`. File names in `DbResource` stay readable in the data tools by an administrator, by the user's
  decision of December 29, 2026 (MP9).
- foliate-js is vendored at commit `78914aef4466eb960965702401634c2cb348e9b1` (MIT): its positions, highlights and search.
- **Large files of a repository on disk (MP25), decided by the user on December 30, 2026:** those that are in the database move to the disk every
  night by default. The database's copy goes 14 days later at the earliest, after the file was checked. Who runs the server backs up the
  repositories' folders with the database.

## 5. Findings

Of the review of the design against the code, December 29, 2026. The design is corrected in each.

| # | The design said | The code | Now |
| --- | --- | --- | --- |
| FM1 | Access comes from services registered in `ServiceRegister` | `MM/service/FileHousehold.secas.xml` changes the answer of `get#DriveAccess` already (`HouseholdFiles.js` `limitAccess`), and hides each git drive and each drive the household does not know in a request of HOME | The same rule asks Media, after it has limited |
| FM2 | A Media share opens the file by any route, and may also hide the place or refuse a download | Files, WebDAV and SFTP hand out the original, position and all | Only a share that allows both opens it there |
| FM3 | A pinned answer never mixes two versions | A file on disk has no content address, so its size alone is compared (`CORE/web/mod.rs` `send_pinned_response`), and each window opens the path again (`FileSource`) | A tag of size and modification time, compared at each window (MP1) |
| FM4 | A disk drive is a `file://` location checked at each open | `file://` reaches any path, and every route would need the check | The provider of `disk://` |
| FM5 | Only streaming must not copy a large source | Every job of the helper copies the whole source first, a probe too (`crates/moqui-host/src/media/jobdir.rs` `spool_as`), so a scan would copy each film | `HM-SOURCE` |
| FM6 | The app cannot pass on more than 2 GiB | The apps read every answer whole into memory (`crates/moqui-client/src/proxy.rs` `body`, `crates/moqui-client-tauri/src/scheme.rs`), and an open range is answered to the end of the file | `HM-APP-RANGE`, before music and video |
| FM7 | Uploads that continue come last | An app's request holds at most 25 MB (`crates/moqui-mobile/src/scheme.rs` `BODY_MAX`), so a phone's videos would fail; Files sends all files as one request; a `ContentBlobUpload` cannot be continued (`crates/moqui-entity/src/resource/blob.rs`) | MP11 comes before Photos |
| FM8 | The route for bytes is `Media/file` | A picture's address carries no page parameter, so who is in two households could be asked in the wrong one; and a guest has no Media root | `/apps/mediaFile`, as `/apps/userPhoto` |
| FM9 | `arrival.rs` walks the metadata of tiff and HEIC | Jpeg, png and webp, of which it reads the orientation alone | A bounded reader of our own in the parser process; HEIC's metadata by `heifer`'s `read_metadata` |
| FM10 | The separate process reads an EPUB by range | It takes a whole file (`CORE/apart`) | The server reads the zip's directory through `ByteSource` and gives the process one member |
| FM11 | Refused markup is emptied and left in place | The sanitizer here removes elements (`crates/moqui-lib/src/safe_html.rs`), which would move the saved places | A cleaner of our own on html5ever, and one for CSS with the rules of `check_css` |
| FM12 | The reader's frame is as Assist's canvas | Assist has two, one in the other, and their policy names the server's host, which probably fails in the apps (`crates/moqui-llm/src/ui/vue_sfc.rs`) | Both are copied; the apps are tried first |
| FM13 | A PDF is shown over the vendored pdf.js | Only the server uses it, for pictures of pages; no text layer, character maps or fonts are vendored | A phase of its own, MP22 |
| FM14 | One sound at a time | Nothing in the page coordinates sound | `HM-SOUND`: `moqui.sound.claim()`, for calls, voice messages and Files too |
| FM15 | A scan compares two lists in path order, and shows progress through `BackgroundRun` | A database's order of text is not the storage's; `BackgroundRun` has states and no counts | Folder by folder, the names compared as sets; the counts are the source's own |
| FM16 | Nothing | Guests' invitations, Shared outside, the end of a guest's place, leaving, Storage, search and the groups of a child's sign-in code each have a list of kinds | MP8, MP9 and MP14 |
| FM17 | A raw photo shows its embedded preview | Nothing here reads raw files | [Later](#6-later). A raw file beside its JPEG shows by the JPEG |
| FM18 | Progress waits in the apps' outbox | `HK-APPOFFLINE` is not built, and the list there is now would put HOME's path into the framework | [Later](#6-later). Until then the browser keeps it, for the account |
| FM19 | Nothing | A derived picture loses its color profile (`CORE/service/images.rs` `decode`) | MP3 keeps it |
| FM20 | Nothing | The helper reads tags of the container alone, and those of Ogg and Opus are usually the stream's | MP4 |
| FM21 | A disk folder is served by SFTP as any drive | SFTP reads at most 64 MiB of a file (`resource-facade@sftp-max-read`) | MP8 says so on the storage page |

### Batch A

| # | Finding | Now |
| --- | --- | --- |
| FM22 | The helper gave back no packet that it had read (`ffmpeg-next`'s `Packet::read`), so after some long files every job failed for want of memory. The helpers of before have it | Each is given back |
| FM23 | The remover of metadata of an upload kept the thumbnail in a JPEG's JFIF header | Removed |
| FM24 | A disk that was taken away during a walk ended it as a whole one, and its files looked deleted | A folder that is gone is a problem of the page, and a cursor knows the disk and the folder it is of: another is "not available" |
| FM25 | A folder moved from a disk to another drive was trashed whole, though what no location can name had not been copied | It stays where it is, and the answer names what is in the way |
| FM26 | A rollback after a file went to a disk's trash left it there without its row, seen by nobody | On a disk the row is committed first, in a transaction of its own |
| FM27 | A saved file on a disk could be read by more accounts of the server than before; a write cut short left its draft for good | The old file's mode; old drafts go with the next write there |
| FM28 | Windows' short names (`TRASH~1`) reached hidden folders; git's names that are not UTF-8 were given as others; a probe by an older helper was kept for good; the trash of a disk that is not there was emptied of its rows | Each corrected. The first is type-checked only, as no Windows machine is here |

For MP7, what a finished walk promises: a file that stayed at its path throughout was given or is under a path of `problemList`. It does not
say that a file it did not give is gone. So the scan marks a file missing only when the walk ended (`after` null), no problem covers its path,
`getLastChange` answers null for it, and on a disk a file that the walk did give is still there. A cursor of a disk may be refused after a
remount, and the scan begins again. An empty mount point looks like an empty disk.

Open: SFTP over a real connection, previews and zips on a disk drive, and anything on Windows or macOS were not tried. Agents of Assist read no disk drive
(`DocumentSources.js`), which stays so.

### Batch B

The access rule (MP5, MP6) had a review of its own first, then the batch as a whole.

| # | Finding | Now |
| --- | --- | --- |
| FM29 | A library went on opening files of a drive that its owner had lost, for those it was shared with too | A source counts only while its connector has the drive (decisions) |
| FM30 | `share#Media` held nobody to the household when it was called with authorization off | It asks itself, whatever the authorization |
| FM31 | A copy without metadata, or a smaller picture, could be of content that replaced the file since the last scan | The storage's tag is compared before and after |
| FM32 | A hidden place was in the row of the item, where a find or a condition had it | `MediaItemPlace` |
| FM33 | "Who can see this" said "Only you" of a track whose album is shared; viewers found the names of files that were taken out of a library | Shares of the album and the collections count; files are found by who contributes, creators and tags with an item that is seen |
| FM34 | A filter's `writeMap` only widens what may be written, so it cannot keep a viewer from writing into a library | Each service of Media that writes asks for contribute itself. Every review looks for it |
| FM35 | 40,000 photos in three sizes take 36 GB, not 5: 1.2 GB in 320 pixels, 8 GB with 960 | 5 GB stays, the least used go first; the design's number is corrected |
| FM36 | A tag of a file on a disk is its size and time, which two files can share | The store keys those by the place too |
| FM37 | A picture that waited its turn looked like one that is not there, and held a connection | 503, to be asked for again, and no transaction |
| FM38 | An upload that had stopped replaced, days later, a file that somebody else had written meanwhile | It keeps what was there at its start, and replaces nothing else; whole ones wait for the person after a reload |
| FM39 | Uploads that ended or began at the same moment passed a drive's quota and the limits of a user; one begun again with other content of the same size went on with the old parts | Locks, and other content is another upload |
| FM40 | On a git drive each file of a group was a commit of its own, which the framework's design says is one | One commit for a group |

Noted for the phases after it: MP7 fills `connectedByUserId`, `mediaSourceId`, `pathHash`, `folderHash`, `contentTag`, `fileSize` and `versionName`, asks whether who connects a
folder manages it, and works in Media's own drives with `ec.artifactExecution.runAsSystem`; "Delete for good" calls `remove#DerivedPictures`. MP8 gives who makes a
household library its `MshManage` share. MP9 ends the shares of personal libraries when somebody leaves, and settles the folders they connected from their own
drives. MP13's grid asks again after 503, and `add#CollectionItems` (MP14) asks for `MEDIA_SHARE_OUTSIDE` where a guest has the album. A scanner for malware refuses
files over its `max-bytes` (100 MB as shipped), which MP8's pages say.

Open: WebDAV and SFTP with a real client, more than one server, a real phone, Windows.

### Batch C

MP12 and MP20 were reviewed together, and MP7 by itself, twice.

| # | Finding | Now |
| --- | --- | --- |
| FM41 | A made-up book could keep a search running past its limit, or make an answer of hundreds of megabytes | One deadline for a whole call, and answers of 2 MB with `after` to go on |
| FM42 | An old contents list (ncx) lost its links where the new one is in another folder | Each list is read from its own file's folder |
| FM43 | The message of storage that is away named the place in it, for books and for smaller pictures | Plain words; the log has the detail |
| FM44 | A range in the grid could take a photo that was not meant, and a selection outlived the list it was made in | Ends are kept by id and groups compared by `version`; another source clears it |
| FM45 | Moving a photo in deleted the item of one that had just been renamed on disk | Only the copy's own row goes |
| FM46 | Renumbered or swapped files gave items each other's photos, and so their shares | Decisions |
| FM47 | A folder connected again by the one above it hid its items from all but managers | Items follow the source of their file, and each scan repairs |
| FM48 | A film or raw file that came beside a shared photo of its name was opened to the same people | It joins only a photo that came with it, or by its length one that nobody else is shown |
| FM49 | An ended offer, or a drive that its connector lost, blocked its folder for everybody | Sources that do not count block nothing |
| FM50 | An audiobook of several files lost its shares when its title was corrected | The old item is kept |
| FM51 | PostgreSQL without statistics reads the whole table for a list of 500 values, most of a first scan's time | A drive with nothing in the catalog skips those finds. A second large folder on one drive can be slow until the table is analyzed |

Measured on a disk folder of 50,000 small files, release build, before the rule for replaced photos: 20.5 s for the first scan, 2.4 s with nothing changed, 4.9 s with
2,000 moved. Reading details and drawing pictures comes after that, in the background.

Noted for the phases after it: users of HOME need a grant of `scan#MediaSource` and `move#MediaItems` for background runs, and uploading a photo that was removed calls
`restore#MediaItem` (MP8). `get#MediaTimeline` gives a group a `version` that changes with every change of its items or their order, orders a day by
`takenLocal`, and Problems have one answer for many (`settle#MediaFile` with `mediaFileIdList`) (MP13). EPUB details hook into `READERS.book` of
`MediaDetails.js`; a cover goes to the picture store by a file of its bytes (MP23). Chapters are ordered by the file's `trackOrder`, then `partNum`, then `startMs` (MP24).
`probe#Media` answers tag names in lower case, as its document says.

Open: several servers, a disk really unplugged, moves onto a disk or a git drive, touch on a phone (in mr-moqui's `plans/Testing-Needed.md`), old Illustrator drawings in
books, sidecar files (attached, not read). `walkChanges` could give the device of each folder, which tells a missing mount from an emptied folder with no question.

### Batch D

Each part was reviewed by itself, and again after its fixes, the last time joined.

| # | Finding | Now |
| --- | --- | --- |
| FM52 | A copy without the place had it still: in the packets of sound, in an MP3 that went as it was, in subtitles of a drone, and after a trim's end | Packets are held to their codec's frames, MP3 is copied, text goes only from libraries of films, music and books |
| FM53 | The tag of a disk file in an address or an ETag tells its size and time | `ec.resource.getPublicTag`, by a key of the server; `revisionOf` of `MediaBytes.js` for every address of a file |
| FM54 | In the apps large PDFs lost their preview, and parts of map archives were cut on slow lines | What a window shows is left to it, and only open ranges are shortened |
| FM55 | Leaving with a folder of two or more files never ended its copy | Copies are made before leaving, in no transaction, and a retry goes on |
| FM56 | The last organizer's files were copied before the leaving was refused; a child could be left as a library's only manager | Asked first; members alone count |
| FM57 | "Put its file in the trash" had no way back and could take the last copy | The Removed page, and the server checks the copy that stays |
| FM58 | The operator could offer the folder of somebody's own drive | Refused, compared by where it is on the disk |
| FM59 | An older media helper was taken for one that makes copies without the place | `get#MediaStatus` says `strips` |
| FM60 | Kept pictures were named under the pass of the encrypted fields, and three files were not in the crypto inventory | A key of their own; `cargo test -p moqui-release` is in every batch's checks |
| FM61 | mr-home's specs took 47.9 s on a release build before Media, of a budget of 27.6 | Raised by Media's own 3.0 s alone; the rest is for the user to decide |

Noted for the phases after it: every address of a file takes `revisionOf(file)`. MP13 shows `NO_COPY_WITHOUT_PLACE`, and MP16's player asks `moqui.whyNoMedia` after an error.
MP14's page is where guests find what they were invited to, and its share dialog says what PDF and EPUB carry.
An export or a deletion of an account, which HOME does not have yet, includes `MediaProgress`, `MediaProgressDevice`, `MediaBookmark`, `MediaItemUser`, own libraries,
collections and shares.

Since then: `LeaveHouseholdWalk` passes with the changed page (7 of 7, run at the user's word), and a page of the shell with typed text is not loaded again as the
window crosses 600 px (`moqui.qvt.hasUnsaved`), a fault older than Media.

Open: two people who leave one household at once wait for each other, with a technical text after 15 minutes. Films over
2 GiB in the real apps, the lock screen of a phone and sound across tabs are in mr-moqui's `plans/Testing-Needed.md`.

### Batch E

Each part was reviewed by itself, and again after its fixes.

| # | Finding | Now |
| --- | --- | --- |
| FM62 | Days without a camera's zone were UTC's, so a photo of the evening was on tomorrow | The zone of who added it (`MediaFile.clockZone`), else the library's, else the server's |
| FM63 | Undo of a change took back what somebody else had corrected since, and what was in the trash before | Undo compares each field with what the change set; what differs stays and is said |
| FM64 | Who added a photo was told to a person who has only that photo | Names and that filter come from libraries the person sees |
| FM65 | Back from an open photo left Photos | `moqui.layerAddress` of the shell: one entry of the history, and Back closes the top layer, asking first when something was typed |
| FM66 | A queue kept over a reload asked as the wrong household; the entry that plays, chosen again, began at 0 | Page parameters are kept with an entry; an entry goes on where it was |
| FM67 | Two posts of a place from one browser looked like two devices | Posts carry `tab` and an `at` that rises; the server's rule is in Qvt-Client.md, for MP18 |
| FM68 | Two parts that each passed gave the shell's script one name twice, and it did not load | One record of typed fields; every join is parsed and tested before it is merged |
| FM69 | The shell's script needed a document as it loads, and the desktop's bundled screens were not made anew after batch D | Corrected; `cargo test -p moqui-core --lib -- precompile` is in every batch's checks |

**Batch F** (MP14, MP14b and MP17)

| # | Found | Done |
| --- | --- | --- |
| FM70 | An album shared with a guest showed them photos of a child, and of who may not share outside | `hiddenBy` in `MediaAccess.js`, asked as it is read; the share page says before what stays hidden |
| FM71 | With a trusted household a child could give away the household's library, and what they had given stayed open when the trust ended | Trust counts for the child's own library and albums alone (`isOwnOf`), at each read (`childGives`) |
| FM72 | Two albums that swapped titles gave a guest songs that nobody shared | Songs whose tags changed wait until the library's files are read, then albums are matched together; a song that would come into an album that others have waits under Problems |
| FM73 | Who may not share outside could still bring a song to a guest, by an answer under Problems or a corrected album | One rule (`whyNotSend`, `keptAlbums`) for adding, answering and correcting; Undo goes by the server's own record |
| FM74 | Sentences on albums had no words for music, looked up by the whole sentence | Both wordings stand beside each other where the sentence is made |
| FM75 | An entity without an organization rule and five notices that nobody declared reached master | The specs that check all of a kind (OrganizationRules, FilteredGrantWrites, SecurityDocuments, BOSS's Notifications) are in every batch's checks |

**The book reader** (MP21, batch E)

| # | Found | Done |
| --- | --- | --- |
| FM76 | A book of a few KB could stop Firefox's whole application for a minute, by nested layouts, selectors or one long line of a drawing. Limits on each case never ended | A narrow list of layouts, selectors, sizes and points is let through, in Rust and in the page alike, compared by a test. 24 real books look the same |
| FM77 | What still slips by would catch a person at each opening | A chapter's note stands until it was really drawn; one that did not get there is shown again only when asked for ("Show it anyway") |
| FM78 | A client spec passed or failed by the machine's load: `isAt("0%")` is also true at "100%" | The match is exact. The picture that a failed spec leaves is taken by resizing the page, so it is no proof of the state before |
| FM79 | Two agents tried things in one worktree, and one's test book came into the other's server | A harness names its own server's runtime folder by its process id |

**Places and files** (MP18, batch G)

| # | Found | Done |
| --- | --- | --- |
| FM80 | A place that waited in one device won over a later one of another, and came back after everything was forgotten | A post carries the revision that it was made on; revisions never begin again; the time of the last forgetting refuses what was made before it |
| FM81 | Two files of one size and one time that swapped names were not told apart, so a share showed the other one. The spec for it failed one time in many, by the clock of the disk | The tag of a disk's file has the time of its rename (ctime; on Windows the file's index). Where a disk keeps none (FAT, FUSE, SMB) files with one tag are told by content at each scan. Copies are named by content |
| FM82 | Folders of the server were not scanned as it starts, and files whose tag changes are closed to shares until then | They are due at each start |

**PDF, and our screens beside the forms that are saved in place** (MP22 and the check of December 30)

| # | Found | Done |
| --- | --- | --- |
| FM83 | From scrolled to paged at the top of a page went one page back and saved that | A place is held until the person moves it |
| FM84 | A PDF of 16 KB took 9 GB of memory before it was broken off | Memory is summed for a page and for all pages, by the device's |
| FM85 | A menu or a dialog acted on what stood at its row by then, not on the record it was opened for (playlists, the player's queue, albums, songs) | They hold the record's id and version as they open; what somebody else changed meanwhile is told |
| FM86 | A form that asks who one is reads its values after the question. Drawn in place meanwhile, another household was trusted than the one confirmed | Corrected in the framework on December 30: what is confirmed is what is sent, or nothing. Household's Settings is drawn in place again |
| FM87 | A renamed or corrected episode took the next file of its old name as a version of itself (MP19) | In correction: a new file joins only a film whose present name gives the same |
| FM88 | A framework spec asks each screen with `recent-auth` for the terminal's question, which Household's Settings lacked | Corrected; RecentAuthOperations is in the checks of such screens |
| FM89 | A server that started without the disk of its repositories took them for empty, and would have collected the large files in the database (MP25, before its merge) | A repository that is not there is refused, never made anew, and nothing of it is collected (`there.rs`) |
| FM90 | A disk that went while the server ran read as an empty repository: a mirror deleted branches elsewhere, a push went into the mount point. Older than Media | Each use compares the directory with the one that was opened |
| FM91 | The database's copy of a moved file went after 14 days without a look at the file | It goes only after the file was read and is what its oid says; a bad one is restored |
| FM92 | A scan of a git source that was resumed without its disk would mark every file missing | The root is read anew in each run, and "unavailable" is never "empty" |
| FM93 | A film replaces the music queue, which does not come back; the design says nothing of it | MP24: the queue is set aside, and is there again, paused, at its place |
| FM94 | A note changed without a connection replaced, when it was sent days later, a newer one from another device (MP23, before its merge) | What the note was goes with the change; where it is neither, both are kept and the person is told |
| FM95 | The Undo of a join gave the book back as that of who added the other one, with the rights over it | Who added it, and when, are given back |
| FM96 | An agent that acts for a person could ask for their favorites in music, films and photos | It is told none, as of places and stars |
| FM97 | In the last minute of the sleep timer the first pause of a headset did not pause | A pause always pauses; the five minutes are added as well |
| FM98 | "The backup leaves this out" had one entry more since MP25, and HomeLab's spec was not among that batch's checks | The spec names the entry. A change of the backup's page runs HomeLab and AdminBackups |
| FM99 | The page to listen had its own copy of the reader's sending of notes, and lost a text when an answer was lost | One script for both, `moqui.mediaMarks` |
| FM100 | "It is music" took other people's notes after a day without a word, and the promised Undo did not hold after a join | It asks first, with the number of people; the Undo holds after joins |
| FM101 | A search with words of many tags took 25 s in a database without statistics yet | Written so that the plan does not depend on them |
| FM102 | `WebrootVue.qvt.fields` failed once in twelve runs, before Media's last changes too: a menu that closes takes the focus back from the field that was refused | The spec waits for the menu. A person who presses Save that fast may still see the focus go back: for the framework |
| FM103 | The one full run over all of Media, trusted households, large files and the security changes of December 30 (mr-moqui e48b9de0de, mr-home ef6d3ae, mr-mantle d7b4e8c1e, mr-boss c02371b0a, mr-l10n afa5190), instead of one after batch F, since another full run had covered Media up to MP17 the night before. Failed: a function of the book reader that is not used where images are left out, the count of the Chinese files, a loose comparison of BOSS's Account page, a test database that could not start beside another test ("Text file busy", not seen again) | Corrected, and rechecked with the failed checks. None of Media's specs is over 15 s on a release build. HOME's budget was over before Media, by the core apps' specs |

MP23 writes `structureTag` as `pages:<count>` for a PDF, and saves `pageNumber` and `y`. Its byte route answers ranges with `cache: "no-store"`, or Chrome
asks for them one by one.

MP19 needs `Media/place` for guests under `MediaOpen`, and each of MP19, MP23 and MP24 adds its page to `OPENS` in `Progress.js` for Continue. Probes that are kept
go by path, size and time still.

Noted for the phases after it: an audiobook's parts are entries with a `group`, and need their true lengths (MP24). A place is of the file, not of the book. `watch` and a
`progress` path serve MP18. A page adds a film's tracks again after `showVideo` (MP19). In the desktop and phone apps a queue is not kept over a reload.
An account from outside, as a guest's is, has no drive of its own.

## 6. Later

HLS (`HM-HLS`), progress in the apps' outbox (`HM-PROGRESS-OUTBOX`, once [Kitchen](impl-kitchen.md) has built the operations of `HK-APPOFFLINE`), previews of raw files, comics, offline
books, uploads from a phone's camera by themselves, casting, one queue across devices, writing metadata back into files, and
links for people without an account.

## 7. Verification

- A phase: its focused specs (`./moq test <component> --nobuild --spec <Name>`, `./moq test-client <component> --serve --spec <Name>`),
  `./moq one-build cargo test -p <crate> <filter>`, and `moqui lint --screens`.
- The scenarios of design [§11](design-media.md#11-delivery-and-acceptance) are acceptance walks, each run alone when it is written,
  in the phases that name them above.
- The pages are looked at in a running server as Bob, Carol, Sam and a guest, at 1280 and 390 px.
- What needs a real phone (sound in the background, artwork, large uploads) goes into mr-moqui's `plans/Testing-Needed.md`.
