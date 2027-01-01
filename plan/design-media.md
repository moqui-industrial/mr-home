# IronStone HOME — Media design

December 29, 2026 — checked against the code and corrected. [Its implementation plan](impl-media.md) has the phases, what
is built, and what was found since (FM1 to FM98). Where the build decided otherwise this file says so.

Media is where a household keeps, finds and enjoys its photos, music, videos, ebooks and audiobooks.
[Initial design §3.2](initial-design.md#32-media-photos-music-videos-ebooks-and-audiobooks) sets the scope, the four
storage backends, the ResourceFacade contract and the privacy rules. This file decides the catalog, scanning, the
players, how a person's place in a book is kept, and how one access decision holds on every route to a file.

The main choices:

- **Every storage place is a drive.** A library's files are in a folder of a `moqui.resource.ResourceDrive`, also when
  the files are an ordinary directory on the server's disk. So Files, WebDAV, SFTP, git and Media already ask one
  service, `FileServices.get#DriveAccess`, and Media adds its shares to that answer instead of keeping a second one.
- **An item is what a person opens; an edition is one form of it; a file is where its bytes are.** Progress belongs to
  the edition, so renaming or moving files never loses a place in a book.
- **The player belongs to the shell**, so music and audiobooks go on while a person moves through HOME.
- **Direct play comes first.** The converted copy (`web-video`, `web-audio`) that the framework makes today is the
  fallback. Streaming with segments (HLS) follows the first release.

**Inputs.** [Media helper](../../../../../docs/interfaces/Media-Helper.md) and its
[archived plan](../../../../../plans/archive/Media.md),
[Future plans, Media](../../../../../plans/Future-Plans.md#media),
[Revision management](../../../../../docs/data/Revision-Management.md),
[Git LFS](../../../../../docs/interfaces/Git-Hosting.md#large-files-git-lfs),
[Maps, Archives](../../../../../docs/tools/Maps.md#archives) (the precedent for a pinned, checked range route),
[Mobile client](../../../../../docs/ui/Mobile-Client.md#web-requests-and-media-of-a-server-page), and the references in
[What the references show](#10-what-the-references-show).

**What comes from the [core apps design](design-core-apps.md):** the root and its group, capabilities for one household,
the audiences, Today and the shell. This file uses its needs (`HC-`) and adds its own (`HM-`).

**Sections:** [1 Shell and menu](#1-shell-and-menu) · [2 Screens](#2-screens) · [3 Records](#3-records) ·
[4 Identity and scanning](#4-identity-and-scanning) · [5 Framework media support](#5-framework-media-support) ·
[6 Viewer, reader and players](#6-viewer-reader-and-players) ·
[7 Progress between devices](#7-progress-between-devices) · [8 Privacy and access](#8-privacy-and-access) ·
[9 Services](#9-services) · [10 What the references show](#10-what-the-references-show) ·
[11 Delivery and acceptance](#11-delivery-and-acceptance) · [12 Needs](#12-needs) · [13 Decided](#13-decided)

## 1. Shell and menu

Root `screen/Media.xml`, route `Media`, group `HOME_MEDIA`, menu title "Media", icon `sym_o_photo_library`. The root
grant opens navigation only. What a person sees in it comes from their libraries and what others shared with them.

- **Home** (`Media/Home`)
- **Photos** (`Media/Photos`)
- **Music** (`Media/Music`)
- **Videos** (`Media/Videos`)
- **Books & audiobooks** (`Media/Books`)
- **Albums & playlists** (`Media/Collections`)
- **Libraries** (`Media/Libraries`)
- **Settings** (`Media/Settings`)

An area whose kind has nothing the person can see still shows, with one sentence on how to add some.

**Landing page.** "Keep going" (books, audiobooks and videos the person has started, most recent first), recently added
to their libraries, their pinned albums and playlists, and what was newly shared with them. A library manager also sees
one line for each storage problem. No list shows what another person read, played or viewed.

**Capabilities.** Membership of a library, not a capability, decides what someone sees. These decide who may create,
connect and share, in the terms of
[core §1.2](design-core-apps.md#12-capabilities-of-the-core-apps-by-starting-bundle), where O, M, C and G are the bundles
organizer, member, child and guest:

| Capability | Allows | O | M | C | G |
| --- | --- | --- | --- | --- | --- |
| `MEDIA_LIBRARY_ADD` | Make a household library | yes | yes | add | no |
| `MEDIA_SOURCE_USE` | Connect a library to storage the operator offered | yes | add | no | no |
| `MEDIA_SHARE_OUTSIDE` | Share with a person who is not a household member | yes | yes | add | no |

Everyone with the root has a personal library without a further capability. Registering server storage is the operator's
work and is in no household bundle (see [Storage sources](#storage-sources)).

**What Media contributes to the shell.**

| Kind | What |
| --- | --- |
| Today | Nothing by default. Pinning "Keep going" to one's own Today is not built |
| Quick create | Nothing yet: photos, albums and playlists are added on Media's own pages |
| Search and palette | Items, collections, creators and series by title, a few of each kind, asked of the catalog with the rule of who sees what in the find (`HM-SEARCH`) |
| Notification topics | `MediaShared` (to the person something was shared with), `MediaSourceProblem` (to the library's managers) |
| For other apps | `Shared/MediaOpen`, mounted hidden under each HOME root as `LocalMap` is: shows a linked photo, video or book with Media's own access check |
| Maps | The `homePhotos` adapter (`HM-PHOTO-MAP`) of [initial design §3.9](initial-design.md#39-maps-places-and-geographic-information) |

## 2. Screens

| Screen | Path | Archetype | Impl | Purpose | Main record | Reused | Roles | Scope | Context |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| MediaHome | `Media/Home` | landing | xml | Pick up where you left off and see what is new | `MediaItem` | own | app | first | none |
| Photos | `Media/Photos` | list | qvue | Browse photos and family videos by date | `MediaItem` | own | app | first | selection (`MediaItem` rows), filters |
| PhotoViewer | `Media/Photos/View` | detail | qvue | One photo or video at full size, with the ones beside it | `MediaItem` | own | app | first | `MediaItem mediaItemId` |
| Music | `Media/Music` | list | qvue | Albums, artists, songs and genres | `MediaItem` | own | app | first | filters |
| AlbumDetail | `Media/Music/AlbumDetail` | detail | xml | A music album and its tracks | `MediaItem` | own | app | first | `MediaItem mediaItemId` |
| Videos | `Media/Videos` | list | qvue | Browse videos and series | `MediaItem` | own | app | first | filters |
| VideoDetail | `Media/Videos/VideoDetail` | detail | xml | What a video is, its versions and subtitles | `MediaItem` | own | app | first | `MediaItem mediaItemId` |
| Watch | `Media/Videos/Watch` | detail | qvue | Play a video | `MediaEdition` | own | app | first | `MediaItem mediaItemId` |
| Books | `Media/Books` | list | qvue | Browse books and audiobooks | `MediaItem` | own | app | first | filters |
| BookDetail | `Media/Books/BookDetail` | detail | xml | A book, its editions, series and the reader's own place | `MediaItem` | own | app | first | `MediaItem mediaItemId` |
| Reader | `Media/Books/Read` | editor | qvue | Read an EPUB or a PDF | `MediaEdition` | own | app | first | `MediaItem mediaItemId` |
| NowPlaying | `Media/NowPlaying` | panel | qvue | The queue, chapters, speed and sleep timer | the shell's player | own | app | first | none |
| Collections | `Media/Collections` | list | xml | Albums, playlists and bookshelves | `MediaCollection` | own | app | first | filters |
| CollectionDetail | `Media/Collections/CollectionDetail` | detail | qvue | One collection: its items, order and audience | `MediaCollection` | own | app | first | `MediaCollection mediaCollectionId` |
| Libraries | `Media/Libraries` | list | xml | The person's libraries, their audience and state | `MediaLibrary` | own | app | first | none |
| AddLibrary | `Media/Libraries/AddLibrary` | wizard | xml | Make a library: kind, audience, storage | `MediaLibrary` | own | app | first | none |
| LibraryDetail | `Media/Libraries/LibraryDetail` | settings | xml | Storage, people, problems and rules of one library | `MediaLibrary` | own | library managers | first | `MediaLibrary mediaLibraryId` |
| MediaOpen | `<App>/MediaOpen` | dialog | qvue | Show a linked item inside another app | `MediaItem` | own | access to the item | first | `MediaItem mediaItemId` |
| MediaSettings | `Media/Settings` | settings | xml | Playback choices; clear my history | `MediaProgress` | own | app | first | none |

Every screen's files come from one address, `/apps/mediaFile` ([§8](#8-privacy-and-access)).

MediaStorage and LocalMap are in the table of [core §2](design-core-apps.md#2-screens). Uploads, item details, sharing
and "add to album" are dialogs on these screens, not rows.

`Photos`, `Music`, `Videos` and `Books` use one grid component, `m-media-grid` (`HM-GRID`), with their own card and
filters. The Music, Videos and Books grids have a list view (`form-list` columns) for keyboard and large libraries.

## 3. Records

Package `mantle.media` ([how it works](../../mr-mantle/docs/Media.md)). Existing records used unchanged:

| Existing record | Used for | Not used for |
| --- | --- | --- |
| `moqui.resource.ResourceDrive`, `ResourceDriveMember`, `GitRepository` | Where every file is, on all four backends | A library's audience |
| `moqui.resource.ResourceShare` | Shares made in Files. Media shows them beside its own | Albums: a share row per photo would have to be kept in step with the album |
| `DbResourceFile`, `ContentBlob`, `GitLfsObject` | Bytes, their hashes and versions, read only through ResourceFacade | Anything Media reads directly |
| `ResourceTrash` | Originals put in the trash | Items only removed from a library |
| `ResourceTag`, `ResourceFavorite` | Files' own tags and stars, by path | Media's tags and favorites: a book is several files and keeps its tags when they move |
| `mantle.record.RecordTag` | Not used | It is an organization's vocabulary and needs an organization; a private library has none |
| `mantle.record.RecordContent` | Photos and files attached to a repair, a recipe or a project stay attachments of that record | A catalog of them |
| `mantle.party.Party` | Owners, members and the household | Authors and artists: they are not contacts |
| `moqui.resource.wiki.WikiPage` | A person's longer reading notes, linked from a bookmark | Bookmarks and short notes |

### Media entities

| Entity | Key and fields that matter | Notes |
| --- | --- | --- |
| `MediaLibrary` | `mediaLibraryId`; `libraryName`, `description`, `mediaKindEnumId` (photos, music, videos, books, mixed), `ownerUserId`, `organizationPartyId`, `uploadSourceId`, `showLocation`, `closedDate` | A personal library has an owner and no organization. A household library has the household. `organizationPartyId` never changes after creation |
| `MediaShare` | `mediaShareId`; one of `mediaLibraryId`, `mediaCollectionId`, `mediaItemId`; one of `userId`, `userGroupId`; `permissionEnumId` (view, contribute, manage), `mayDownload`, `showLocation`, `fromDate`, `thruDate`, `createdByUserId` | One share record for libraries, collections and single items. Its last day is one of the household's, in its time zone, as a guest's is, whoever chooses or reads it (`MediaLastDay.js`); so is that of an offer. The household is its audience group (`HC-AUDIENCE`): the current members, never the guests |
| `MediaSourceOffer` | `mediaSourceOfferId`; `driveId`, `path`, `label`, `organizationPartyId`, `canWrite`, `offeredByUserId`, `fromDate`, `thruDate` | The operator's offer of storage. The household sees the label, never the disk path |
| `MediaSource` | `mediaSourceId`; `mediaLibraryId`, `driveId`, `path`, `connectedByUserId`, `mediaSourceOfferId`, `canWrite`, `statusId`, `scanEveryMinutes`, `excludePatterns`, `scannedVersionName`, `scanCursor` (a folder), `lastScanDate`, `lastSeenCount`, and the counts of a scan that runs | A folder of a drive. Two sources never overlap, so a file is in one library |
| `MediaItem` | `mediaItemId`; `mediaLibraryId`, `itemTypeEnumId` (photo, video, music album, track, book), `parentItemId` (a track's album), `title`, `sortTitle`, `description`, `takenDate`, `takenDay`, `takenZone`, `takenSourceEnumId`, `durationMs`, `width`, `height`, `mediaSourceId`, `discNum`, `trackNum`, `releaseYear`, `coverFileId`, `heldFields`, `addedDate`, `addedByUserId`, `removedDate` | `heldFields` names the fields a person corrected, which a later scan leaves alone |
| `MediaItemPlace` | `mediaItemId`; `latitude`, `longitude` | Apart from the item, and in no find of a person, since a viewer may not be told the place. `get#MediaPlaces` answers it to who may |
| `MediaEdition` | `mediaEditionId`; `mediaItemId`, `editionTypeEnumId` (original, edited, motion, alternate, EPUB, PDF, audiobook), `editionName`, `languageTag`, `publisher`, `publishedYear`, `identifier`, `abridged`, `layoutEnumId`, `durationMs`, `pageCount`, `structureTag`, `sequenceNum` | Every item has at least one. A photo's is made with it and never shown. An EPUB and a PDF of one book are two editions, since a place in one is no place in the other |
| `MediaFile` | `mediaFileId`; `mediaSourceId`, `driveId`, `path`, `pathHash`, `mediaEditionId`, `fileRoleEnumId` (content, cover, subtitle, sidecar), `partNum`, `contentType`, `fileSize`, `modifiedDate`, `versionName`, `contentTag`, `quickTag`, `contentHash`, `languageTag`, `statusId`, `missingDate`, `workStepEnumId`, `nextWorkDate`, `workFailCount`, `workMessage` | Unique on `driveId`, `pathHash`, as `ResourceFavorite` keys a path. The id stays when the path changes |
| `MediaChapter` | `mediaEditionId`, `chapterSeqId`; `title`, `depth`, `mediaFileId`, `startMs`, `endMs`, `href` | From the file's chapters, else one for each part; an EPUB's from its table of contents |
| `MediaCreator`, `MediaItemCreator` | `mediaCreatorId`: `mediaLibraryId`, `creatorName`, `sortName`. Item or edition, creator, `roleEnumId` (artist, album artist, composer, author, narrator, director), `sequenceNum` | Kept for each library, so a name in a private library shows to nobody else |
| `MediaSeries`, `MediaItemSeries` | `mediaSeriesId`: `mediaLibraryId`, `seriesName`. Item, series, `groupText` (a season), `sequenceText` ("2.5") | For book series and shows. The sequence is text with a sort number beside it |
| `MediaTag`, `MediaItemTag` | `mediaTagId`: `mediaLibraryId`, `tagTypeEnumId` (genre, keyword, person in the picture), `tagName` | Genres and keywords from files and by hand |
| `MediaCollection` | `mediaCollectionId`; `collectionTypeEnumId` (album, playlist, bookshelf), `collectionName`, `description`, `ownerUserId`, `organizationPartyId`, `coverItemId`, `sortEnumId` | Private until shared |
| `MediaCollectionItem` | `mediaCollectionId`, `itemSeqId`; `mediaItemId`, `sequenceNum`, `addedByUserId`, `addedDate` | A song can be in a playlist twice |
| `MediaProgress` | `userId`, `mediaEditionId`; `stateEnumId` (not started, in progress, finished), `locatorTypeEnumId`, `locator`, `mediaFileId`, `offsetMs`, `fraction`, `quoteText`, `structureTag`, `playbackRate`, `subtitleChoice`, `progressRevision`, `savedByDevice`, `savedMillis`, `savedDate`, `startedDate`, `finishedDate`, `finishedCount` | See [Progress](#7-progress-between-devices) |
| `MediaProgressDevice` | `userId`, `mediaEditionId`, `deviceKey`; `deviceName`, the locator fields, `savedDate` | The place of a device whose late update was not taken, to offer it |
| `MediaBookmark` | `mediaBookmarkId`; `userId`, `mediaEditionId`, the locator fields, `quoteText`, `noteText`, `color`, `clientRef`, `changedDate`, `removedDate` | Personal. `clientRef` is unique for a user, so a retried send adds one row |
| `MediaItemUser` | `userId`, `mediaItemId`; `isFavorite`, `rating`, `playCount`, `lastOpenedDate` | Personal. An average rating is not computed |

**Holding rules.** `MediaLibrary`, `MediaItem` and `MediaCollection` are held by one script, `MediaScope.js`, in both
organization sets, as `WorkScope.js` holds work: a person's own, and those shared with them or with a group they are in,
of which the household's audience group is one. Of a household's libraries it finds those of the household in use. A
person's own have no organization and are found in every mode. Editions, files, chapters, creators, series, tags and
sources are marked `filter-through` to their library or item. `MediaShare` shows to the person it names and to those who
may manage its target. `MediaProgress`, `MediaProgressDevice`, `MediaBookmark` and `MediaItemUser` are the user's own
rows only; no organization role widens that, and their entities carry `generic-access="none"`. `MediaSourceOffer` is
held by its organization.

The audiences are those of [core §3.6](design-core-apps.md#36-audiences-hc-audience). Media keeps `MediaShare` for them, as drives and calendars keep their own members,
because a share here also says whether the person may add or download, whether places show, and when it ends.

**History.** Changes to shares, library ownership, source state and `heldFields` go in the audit log. Progress, plays
and views do not: an audit row of what someone read would be the record that Media promises not to keep.

**Existing rules on the path.** `FileServices` already runs `move#DriveMetadata`, `index#DriveFiles` and the trash
services when a drive's files change through Files, DAV or SFTP. Media adds Mantle SECAs on them (`Media.secas.xml`): a
move updates `MediaFile.path` at once, a write or trash marks the file for a check. A push to a git drive reaches Media
through a Mantle gitECA (`Media.gitecas.xml`, beside [`Work.gitecas.xml`](../../mr-mantle/service/Work.gitecas.xml)). A
change made directly on disk is found by the next scan.

## 4. Identity and scanning

### Storage sources

1. **The operator registers storage** in Home Lab › Media storage. For a server folder the operator picks a directory
   under a root that the server's configuration names, and gives it a name people understand ("Video disk"). The
   configuration says whether HOME may write there. This makes a drive on `disk://<root>/<folder>` (`HM-DISK-DRIVE`). An existing git or folder drive can be offered as it
   is.
2. **The operator offers it** to one household, or a part of it, with a label and an end date if wanted
   (`MediaSourceOffer`). Offering gives nobody access to files; it lets that household's organizers connect it.
3. **An organizer connects it** to a library in the household, with `MEDIA_SOURCE_USE`. The library's audience then
   decides who sees the items.

A personal library needs none of this. It starts in `Media/` of the person's own My files drive, which has its quota.

A drive that Media makes for a household library has no owner and no members, so the library's shares alone open it and
nobody's leaving takes it along. Commons' Files does not list it. Its trash is emptied and restored in Media.

For a new household library the wizard asks "Where should the files be kept?" and lists what is available:

| Choice shown | Drive behind it | Said beside it |
| --- | --- | --- |
| In HOME | A new folder drive (`dbresource://`) | Kept in the database, and in its backup. Earlier versions are kept |
| In HOME, with full history | A new drive on a git repository in the database, with LFS patterns for media (`setup#GitLfs`) | Removed files stay in its history |
| On disk, with full history | The same on a git repository on disk | Needs its own backup, which has the large files too: they are files beside the repository (`HM-LFS`, [Git-Hosting](../../../../../docs/interfaces/Git-Hosting.md#where-large-files-are)) |
| A folder the operator offered, such as "Video disk" | A drive on that folder | Files stay where they are. Needs its own backup. Read only, if so |

**How a disk folder is held.** `disk://<root>/<path>` is a storage scheme of its own, whose provider opens nothing outside
the folder that the configuration of this server has for the root's name. So every route is held alike, and the database
and the pages have the name and never the disk's path. A symbolic link inside is not followed. Hidden files and folders
are skipped. A server without that folder mounted answers "This storage is not available here", and other servers of
the installation go on serving it. A file's tag is its size,
its modification time and the time its status changed, which a rename sets, so files of one size and time that swap names are
told apart. It is compared before a file is sent. FAT, and FUSE and SMB on Linux, keep no such time to rely on: there
a scan reads the ends of files that share a size and time.

### A scan

A scan compares a folder with the catalog. It never changes a file.

1. **Check the root.** If it cannot be listed, or it is empty while the catalog has files there, the source becomes
   Unavailable and the scan ends. Nothing is marked missing. A manager can say "It really is empty".
2. **Walk folder by folder.** The names in a folder of the storage are compared with the catalog's of that folder, as
   sets, since a database does not order text as a storage does. `scanCursor` keeps the folder, so a restart goes on from
   there. A page of files is one transaction.
   A folder of a disk that is there and empty, while the catalog has files in it, may be a disk that is not connected:
   its files wait under Problems, and a manager can say "It really is empty".
3. **Sort each path** into unchanged, changed, new or gone. Changed content is held as a new file until the walk ends.
4. **Match moves before adding.** New files are held until the walk ends, then matched with files gone from any source
   of the same library: by the storage's own hash, else by `quickTag`. A match moves the `MediaFile` row to the new
   path, and the item, its collections and everyone's place in it stay as they were. Two candidates for one file are not
   guessed; both go to Problems. Changed content that matches nothing is an edit, and the item keeps it. A photo or a
   video that others see by a share or an album is asked about, unless the camera's time in it is the same: until a
   manager says that it is the same photo, they do not see it.
5. **Group the rest into items** (below), and mark what is still gone as Missing with its date.
6. **Queue the work** on new and changed files: read details, then make pictures. Each file's work is its own
   transaction.

| Backend | What a change is | How moves are known | Hash |
| --- | --- | --- | --- |
| Git, database or disk | The paths of the commits after `scannedVersionName`, from the branch's path index; the whole tree when the branch was replaced | A commit that removes and adds the same blob | The blob id, or an LFS object's SHA-256 |
| DbResource | A file's version name or size differs (`getChildChanges`), and the SECAs above at once | The SECA on `move#DriveMetadata`, else the hash | SHA-256, stored with the file |
| Disk folder | Size, modification time or status change time differs; with the same `quickTag` and time it is the same content | `quickTag`: SHA-256 of the size, the first 64 KiB and the last 64 KiB | None until asked: `contentHash` is read in the background, only for files that may be duplicates |

A git or folder drive is scanned when it changes and once a day. A disk folder is scanned at an interval the library
chooses, 60 minutes to begin with, and by "Look for changes now". Watching the disk for events is later work; it does
not work on network mounts, and a scan is needed beside it anyway.

**Grouping.** The folder and file names give a first answer, and details read from the files correct it:

- A photo and its motion video, or a camera's raw file and its JPEG, are one item when they have the same folder, name
  and time.
- Tracks are one album when they agree on album artist and album title, whatever their folder. When their tags change they
  wait until all changed files of the library are read, and then the albums are matched together. A song that would come
  into an album that others are shown waits under Problems.
- A new file is a version of a film only when the film's own file has that title and year by its present name.
- An `.m4b` file, or a folder of audio files with one book title, is an audiobook. A folder whose only audio is one
  book's, beside an EPUB of the same title, is one book with two editions.
- `Name.en.srt` or `Name.vtt` beside a video is its subtitle. `cover.jpg` and `folder.jpg` are covers.
- A book is joined to another edition only inside one library. Joining and separating by hand is always possible, and
  what a person joined or separated is held against later scans.
- An album in a library of music or of everything may be a book, by its genre or by the length of its songs. It stays
  music until who manages the library says "It is a book"; "It is music" says the same of a book. What that changes for
  others (playlists, shelves, shares of single songs, bookmarks and notes) is said before it is done, as numbers without
  names. For a day it can be taken back, and all is as it was, with the notes; what somebody changed meanwhile stays.

**Which source of a detail wins:** what a person corrected (`heldFields`), then the file's own metadata, then a sidecar,
then names of folders and files. Originals are not rewritten. Writing corrections back into files is later work.

**Dates.** `takenDate` is the camera's date and zone. Without a zone, `takenDay` is still right, and the timeline groups
by it, so a holiday photo stays on the day it was taken wherever it is viewed. Without a camera date the name
(`IMG_20260704_…`) and then the file's date are used, and the photo says "Date from the file". Changing dates for a
selection, by a time or to a day, is a bulk action.

### Missing files, duplicates and failures

- **Missing.** The item stays, greyed, in its albums with "File not found since March 3". It comes back with the file.
  Problems lists it with Find it, Remove from the library, and Keep.
- **Duplicates.** Two files are duplicates when their full hashes are equal. They are looked for only inside libraries
  the viewer manages, so the check tells nobody that another person has the same photo. Problems shows them side by
  side; the person keeps one and the other is removed from the library or put in the trash. Nothing is merged by itself.
- **Failures.** A file that cannot be read keeps its row with a plain reason ("This video could not be read") and is
  tried again after a day, a week and a month, then only when it changes. Others go on.

**Taking away** has four separate actions, each named for what it does: Remove from album; Remove from library (the file
stays, and a scan does not add it again); Move the file to the trash (a source HOME may write to, for library managers
and for a person's own uploads); Delete for good, in the trash. On a source with history the last says that earlier
versions keep the content.

### Jobs

| Job | Does | Bound |
| --- | --- | --- |
| `scan_MediaSources_frequent` | Starts scans that are due, or that a drive's change asked for; one for each source | 500 paths a transaction; two scans at once on a server |
| `drain_MediaWork_frequent` | Reads details and makes pictures for files with a `nextWorkDate`, newest first | 20 files a claim; never more than the image module's and the helper's own places |
| `hash_MediaFiles_daily` | Full hashes of disk files with an equal size in the same library | A time limit each night |
| `clean_MediaCatalog_daily` | Ends expired shares and offers; removes derived pictures over the limit | |

"Look for changes now" runs as a `mantle.record.BackgroundRun`, as other long work in Mantle does. That record has states
alone, so the page shows the counts of the source.

## 5. Framework media support

What the framework has today, and what Media uses it for:

| Built | Where | Media uses it for |
| --- | --- | --- |
| `ByteSource`: length, strong tag, `read_at(offset, max)` | [`source.rs`](../../../../../crates/moqui-entity/src/resource/source.rs), `ResourceFacade::open` | Every read of a file |
| Ranged and conditional responses; a response pinned to a revision | `ec.web.sendPinnedResourceResponse` with `ec.resource.getContentAddress` | Photos, audio, video and PDF. Content that changed answers 409, so a seek never mixes two versions. A disk folder's files have no content address until `HM-DISK-DRIVE` gives them a tag |
| Probe, thumbnail, transcode, waveform; the `web-video` and `web-audio` variants, with failure marks | [Media helper](../../../../../docs/interfaces/Media-Helper.md#the-servers-side), `org.moqui.media.MediaServices` | Details and tags of audio and video, posters, the fallback copy |
| `get#Preview`, `get#PlaybackVariant` | `org.moqui.resource.FileServices` | The variant's states. Not the previews: they record a recent file and are kept only for days |
| Images: jpg, png, gif, tiff, webp, bmp and HEIC, turned upright, decoded in a process of their own | `crates/moqui-core/src/service/images.rs` | Grid and viewer pictures |
| EPUB text for search and for Assist | `crates/moqui-core/src/document/formats/office.rs` | Search inside books. It gives text, not pages to show |
| Removing EXIF, XMP and IPTC from jpeg, png and webp without decoding (no other format) | `crates/moqui-core/src/resource/arrival.rs` | A download without location (`HM-STRIP`) |
| Uploading by form up to 2 GiB; in chunks up to 25 MB for mail | `requests@max-upload`; `ClientSyncServices.upload#Chunk` | Uploads until `HM-UPLOAD`. An app's page sends at most 25 MB in a request |
| A media session with background audio on Android | `moquiDesktop.media`, [Mobile client](../../../../../docs/ui/Mobile-Client.md#web-requests-and-media-of-a-server-page) | Music and audiobooks with the screen off |

What must be added is in [Media needs](#12-needs). Four points shape the design:

- **The helper copies a source into its own directory before each job**, a probe's too (at most `media@max-input-mb`,
  4096). A scan would copy each film to read its length, so the helper gets its source in windows first (`HM-SOURCE`),
  which streaming (M10) needs as well.
- **The apps read an answer whole into memory** before the page has any of it, and an open range is answered to the end of
  the file. A film would fill a phone's memory, so the apps ask for media in parts first (`HM-APP-RANGE`).
- **Variants are kept 30 days** and thumbnails with them. A photo grid needs its pictures always, so Media keeps its
  derived pictures in a store of their own with a size limit (`HM-DERIVED`).
- **Without the helper** (Lite and Windows today) photos, books, and audio and video a browser can play still work.
  Durations come from the browser when a file is first played, and tags from names. Media says once that details are
  limited.

**What a browser is asked to play.** Media compares the probe's container and codecs with what this browser says it can
play (`canPlayType`, and Media Capabilities for video), not the file's extension, in this order: the original; an
edition that plays; the converted copy, made once on request ("Preparing a version for this device"); later, a stream.
If nothing works it names the reason and offers the download, where the person may have it.

**Settings.** Media's limits are attributes of a `media-library` element in Mantle's `MoquiConf.xml` (scan sizes, retry
days), and the framework's new ones belong to its `media` and `resource-facade` elements.

## 6. Viewer, reader and players

### Photos

- **Layout:** a grid of rows with equal height, grouped by day under month headings, newest first. A handle at the right
  edge moves through the months, with a year label where many photos are. Filters: library, people, album, favorites,
  kind, place.
- **Loading:** `get#MediaTimeline` first answers the months with their counts, so the page has its full height at once.
  A month's items load when it comes near, each with its size and a small color placeholder, so nothing jumps. Only
  visible rows are in the page.
- **Selecting:** a check on each photo, with shift for a range; long press on a phone. Actions: add to album, favorite,
  change date, tag, download, share, remove.
- **Keyboard:** arrows move by photo and row, Enter opens, X selects, F marks a favorite. Each photo's label is its
  title or "Photo, July 4, 2026".
- **Phone:** three photos in a row, two with large text. Pinch changes the size.

| Form | Kind | Purpose | Highlighted fields | Widgets of note | Services | Derived from |
| --- | --- | --- | --- | --- | --- | --- |
| `AddFiles` | dialog | Add photos or other files | library, album, files | file drop with a progress line for each file; continues after an interruption (`HM-UPLOAD`) | the framework's uploads in parts, with `MediaItemServices.target#MediaUpload` and `written#MediaUpload` | BOSS Files upload tracker |
| `ItemDetails` | dialog | Correct what the file says | title, caption, date, tags, place | a note beside each corrected field, with "Use the file's again" | `update#MediaItem` | Nextcloud `PhotoMetadataEditDialog` |
| `ShareMedia` | dialog | Say who may see it | audience, permission, may download, show where it was taken, until | the audience in words above Save | `mantle.media.MediaAccessServices.share#Media` | BOSS Files sharing pane |

**PhotoViewer.** The photo fills the page on a dark ground. Left and right move, and the next two are loaded ahead. Zoom
by wheel, pinch or keys, first on the large picture and then on the original when it is needed. Fullscreen, slideshow (3
to 30 seconds, stops at the end), a panel with details and albums, and a video or motion photo played in place. Esc
returns to the same spot in the grid. A photo whose format the browser lacks (HEIC, TIFF)
shows as the derived picture. A raw file shows by the JPEG beside it, and alone by its name and details. Over 64 megapixels the image module makes none, and the original is shown if the browser
can.

### Audio player

The player is one component of the shell, outside the page (`HM-PLAYER`): an audio element, the queue, and a bar at the
bottom with cover, title, play, next, position and close. A page opens it by `moqui.media.play({items, start, mode})`.
Since moving through HOME replaces only the page, the sound goes on.

- **Queue:** play now, play next, add to the end, reorder, remove, repeat (off, all, one), and shuffle that remembers
  the order before it. It is kept in the browser, sealed and for the account, and is there again paused after a reload; not in the
  desktop and phone apps. Keeping one queue between devices is `next`.
- **Set aside, one level:** a book or a film that is played over music does not empty the queue of music. That is set
  aside with its place, order and modes, and is there again, paused, when the book or film ends or is closed. A film
  does the same with a book. Music that is played on purpose meanwhile takes the place of both.
- **Two modes.** *Music* has previous and next track. *Book* has back 30 seconds and forward 30 seconds (a preference),
  chapters, speed from 0.5 to 3 kept for each book, bookmark, and the sleep timer. A book is never shuffled, and playing
  one saves progress.
- **Sleep timer:** 5, 15, 30 or 60 minutes, or the end of the chapter. The sound fades over 10 seconds, stops, and goes
  back 30 seconds, so the last thing heard is heard again. Moving the phone or pressing a button in the last minute adds
  five. A pause always pauses, whoever makes it (a button, a headset, another app, a call): in the last minute it adds the
  five minutes too, and they wait until the book goes on.
- **Parts:** a book in several files plays as one length. The next part is loaded 20 seconds ahead in a second audio
  element, so there is no gap; music uses the same.
- **System controls:** the browser's Media Session, and in the Android app `moquiDesktop.media`, so the lock screen, a
  headset and a car have play, skip and next. The app keeps the page's audio and timers running in the background, so
  the sleep timer works with the screen off. Its cover needs `HM-ANDROID-MEDIA`: today the app fetches artwork with no
  sign-in, and a private cover must not be public to be shown.
- **One sound at a time** (`HM-SOUND`): starting a video, a call or a voice message pauses the player. After a call it stays paused
  with "Go on" shown.
- **Phone:** the bar is above the system's own bar, one line, and opens `NowPlaying` as a full page.

Signing out, switching account or losing access to the item stops the player and empties the queue.

### Video player

`Watch` plays in the page with fullscreen, picture in picture, speed, volume, chapters where the file has them, and
audio track and subtitle choices where the browser gives them. Subtitles come from `.vtt` files directly and from `.srt`
as WebVTT that the server writes; size and background are preferences. The place is saved as for a book, and "Go on from
42:10 or start again" is asked when a video over ten minutes is opened again. Within the last 5 percent it counts as
finished. Next episode is offered, not started, unless the person turned that on.

Leaving the page pauses the video. Picture in picture is the way to go on watching while using HOME.

### Books and the reader

`BookDetail` shows the cover, authors, narrators, series with the next book in it, editions as "Read (EPUB)", "Read
(PDF)" and "Listen, 11 h 20 min", and the person's own place, bookmarks and rating under the words "Only you see this".

`Reader` has contents, search in the book, bookmarks and notes, and a line with chapter and percent. On a phone a tap in
the middle shows the controls and a tap at a side turns the page.

- **EPUB, reflowable:** pages or scrolling, font (the book's, the shell's own, or a dyslexia-friendly one the shell
  has), size, line height, margins, and light, sepia or dark. Fixed-layout books show whole pages.
- **PDF:** the vendored pdf.js in the browser, page by page from ranges of the file, with zoom, fit to width, contents
  and search. Scripts in a PDF are not run.
- **Keyboard:** arrows, Page Up and Down, Home and End, Ctrl+F for search in the book, B for a bookmark. The text is
  real text for a screen reader, with the page's language set.

**EPUB isolation.** A book's content is untrusted, like the body of an email. It is held in three ways, each enough
alone:

1. **The server gives clean parts.** The framework reads the package's directory by range and has each member read and
   cleaned in its separate parser process (`crate::apart`), with limits on size, count and compression. It answers one member at a time for a checked edition: the markup without
   scripts, event attributes, forms, frames, objects and `javascript:` links; CSS whose `url()` and `@import` name only
   members of the same package; images and fonts of known types. A member name with `..`, a scheme, or outside the
   manifest is refused. A refused element is emptied and left in place, so positions in the text still count the same
   steps.
2. **The page is a frame of its own origin.** The reader's frame has `sandbox="allow-scripts"` without
   `allow-same-origin`, inside a frame that keeps it from going elsewhere, as Assist's canvas has
   ([`WebrootAssistSandbox.js`](../../../base/webroot/screen/webroot/js/WebrootAssistSandbox.js),
   [`WebrootAssistSandboxHost.js`](../../../base/webroot/screen/webroot/js/WebrootAssistSandboxHost.js)). Only the reader's own
   script runs in it, and it reaches neither HOME's page nor its session.
3. **The frame can ask for nothing.** Its Content-Security-Policy is `default-src 'none'` with the reader's script,
   inline styles, and `blob:` and `data:` images and fonts. The page outside fetches each member with the person's
   session and hands the bytes in. A book that names a tracking picture therefore sends nothing.

A link out of the book asks first and shows the address. For a child it follows the household's rule for outside links.

### Terminal and plain views

| Screen | `tui` |
| --- | --- |
| Photos, Music, Videos, Books, Collections | The same filters over a `form-list`: title, date or creator, length; actions as text |
| BookDetail, AlbumDetail, VideoDetail | Plain XML |
| Reader | The chapter's text from `DocumentServices.read#Document`, with next and previous chapter, my place and bookmarks |
| PhotoViewer, Watch, NowPlaying | Details, my place, and a link to open or download it |

## 7. Progress between devices

**What is saved.**

| Edition | Locator | Beside it |
| --- | --- | --- |
| EPUB, reflowable | An EPUB CFI and the spine member's name | Up to 80 characters of text at that place, to find it again |
| EPUB with fixed layout, PDF | Page number and place on the page | |
| Audiobook | The part's `mediaFileId` and the offset in it | The chapter's number |
| Video | Offset | |

`fraction` is for display and sorting only. `structureTag` is a hash of what the locator depends on: the spine for an
EPUB, the page count for a PDF, the parts and their lengths for an audiobook.

**Saving.** `save#MediaProgress` is called when a page has been open five seconds, every 30 seconds while something
plays, and on pause, seek, close and leaving the page. It carries the edition, the locator, `baseRevision` (the revision
this device last read or wrote), a device key, a `clientRef` and whether the person moved on purpose. The server
compares under a lock:

| Case | Result |
| --- | --- |
| `baseRevision` is the current revision | Saved; the revision goes up by one |
| The current revision was written by the same device | Saved; it is that device's later step |
| Another device wrote since, and this update waited offline or is an ordinary step | Not taken. It is kept as that device's place, and the answer has the current one |
| Another device wrote since, and the person moved on purpose just now | The device asks "On your phone you were at chapter 7. Go there, or stay here?" and Stay saves with the new revision |

A revision never begins again: the first is the server's time, and the time a person last forgot their places is kept, so a
place that waited in a device from before brings nothing back.

Nothing is chosen by which place is further on: people reread, and go back. On opening, a place of another device that
was not taken is offered in one line and then forgotten.

**Offline.** The first release keeps no book offline, so what can wait is progress in something already open when the
connection was lost. In a browser an unsent save waits in the account's local storage, as chat's unsent messages do.
The desktop and Android apps' outbox takes a fixed list of operations today, none of them Media's; `HM-PROGRESS-OUTBOX`
adds one for progress, one row for each edition, replaced by a later one, and one for bookmarks with their `clientRef`.
Until then the apps save as a browser does.

**When the content changed.** If `structureTag` differs, the reader looks for the saved text near the old place, or for
the same part of the audiobook. If it finds it, it says so. If not, it opens the book at the contents with "This book
changed since you last read it. You were about 40% through." The old place is kept until the person moves.

**A bookmark or note** that is changed says what the device knew it as. When it was changed elsewhere meanwhile, both are
kept and the person is told.

**Finished** is set at the end, or by hand. Read again starts a new count and leaves the bookmarks. Forget my place
removes the row.

**Losing access.** The rows stay, and give no title, cover or text while the person has no access. If access returns, so
does the place. An item removed for good leaves its progress under the edition's identifiers for a year, so adding the
same file again finds it.

**School.** A learner can choose "Add to my school records" on a finished book. It opens School's own dialog with the
title, the dates and a note the learner writes. Media sends nothing by itself, and School cannot ask for progress.

## 8. Privacy and access

**One decision.** `mantle.media.MediaAccessServices.get#MediaAccess` answers for an item or file, for the current user:
level (none, view, contribute, manage), may download, may see the location. The level is the highest of:

1. Ownership of the library, or a current library share (to the person, or to a group of theirs such as the household's
   audience group).
2. A current share of the item.
3. A current share of a collection that holds it: view only, and only while the person who put it there may still share
   it, which takes contribute on its library. This is Files' own rule that a share works while its maker keeps the
   right. For a guest, the person who put it there must be one who may share outside the household too, so a child's
   photos in somebody else's album stay hidden from its guests unless that child has `MEDIA_SHARE_OUTSIDE`, or the guest
   lives in a household that the child's trusts (below).

**The same answer in Files, DAV, SFTP, git and by URL.** Each of these asks `FileServices.get#DriveAccess` today. Mantle
already has a rule on it (`FileHousehold.secas.xml`), which keeps a request of HOME to the drives its household knows.
After that the same rule asks Media (`HM-DRIVE-ACCESS`). For a path that is a catalogued file, the level is the higher of
the drive's own answer and Media's, which is view at most: files are added through Media's own service. So:

- A share in Media opens that file by any route and no file beside it. It lists no folder and does not add the drive to
  anyone's Files.
- These routes hand out the original. So a share that hides the place, or does not allow a download, opens nothing there,
  and its files are seen in Media alone.
- It never opens a clone. The git server asks about the drive with no path, and Media answers only for paths. Only the
  drive's own members can clone, and with that they get its history.
- **Media never claims more privacy than the drive gives.** Members of the drive can open its files whatever the library
  says. "Who can see this" therefore lists both, and names the drive's members: "Also open to people of the drive Family
  files". A library cannot be called private while its drive has other members; the wizard says who they are and offers
  a drive of its own.
- A share made in Files opens the file there. Media lists it in "Who can see this" and does not turn it into a library
  share.

**Each request is checked.** The one route for bytes, `/apps/mediaFile`, is outside every app's root, as `/apps/userPhoto`
is: a picture's address cannot say which household a page is of, and a guest has no Media root. It asks what the person
may see in any of their households. It takes a `mediaFileId`, a revision and what is asked
for (original, a picture size, a variant, a book member). It checks access, then answers through the pinned response.
Thumbnails, covers, subtitles, parts and variants have their item's access. An answer for something not there and
something not allowed is the same.

After a share ends, the next request is refused. What a browser already has can stay readable in it for up to
`resource-facade@pinned-max-age` (a day), as with map archives, and the share dialog says that a copy someone downloaded
cannot be called back.

**Location.** A share hides where photos were taken unless "Show where they were taken" is on. Hiding it covers the
details panel, the map layer, search by place and the bytes: such a viewer gets a picture without the metadata, both on
screen and as a download, since the original file has the position in it. Of a video or sound they get a copy without
its metadata, made by the media helper as it is first played (`HM-STRIP`). Without the helper, and of a format that it
does not copy, they get none, and the page says why.

**Search, counts and suggestions** run inside the same rule. A creator, a tag or a series shows only with an item the
viewer can see, and counts are of those items.

**Assist.** No media content goes to a model through a share. A person can attach one item to a conversation, with the
usual checks.

**What each person can do.**

| Person | Can | Cannot |
| --- | --- | --- |
| Library owner | Everything in it, including closing it | See who read, played or viewed something |
| Organizer | Make and manage household libraries, connect offered storage | Open a member's or a child's personal library, see its titles, or see any progress, bookmark, rating or history |
| Member | Keep personal libraries; use household ones as shared; share their own things | |
| Child | Keep a personal library, albums and playlists; read, listen and watch what is shared with them; keep their place private | Share outside the household, unless an organizer adds `MEDIA_SHARE_OUTSIDE` |
| Guest | Open what was shared with them, by its link and from Shared with me | See the library, its other items, its members or its storage |
| Server operator | Register and offer storage, see its size and errors | Get titles or progress from these screens. The operator of a server can technically read its disks and database, and Media does not say otherwise |

What is shared with a child within their household they can open, also while Media is not turned on for them, under Shared
with you. What comes from outside their household opens only while Media is on for them in a household of their own, or when
it comes from a household that theirs trusts. Who shares it is not told how that household has it. A child's access is by library. A household that wants some films kept from a child puts them in a library shared with
chosen people. There is no rating system that decides by age. A notice about a library problem names the file only to
that library's managers.

**Trusted households.** A household can name others it trusts: a grandparent's, or that of a parent who lives elsewhere. What
somebody of a trusted household shares with a child opens although Media is off for that child, whether it is shared in the
trusted household, where the child is a guest, or in the child's own, where the one who shares is.

- It is a `PartyRelationship` of the type `PrtTrustedHousehold`, from the household that trusts to the one it trusts, with
  dates. It holds in one direction, and only for the household that made it. Of a child who lives in two households, either
  one's trust is enough, as Media turned on in either one is.
- An organizer names and ends it in Household's Settings. The page offers only households that are known here already: those
  that a guest of this household lives in, and those where somebody of this household is a guest. A household whose name
  nobody here has seen is offered as "Gran's household". It is no list of the households of the server.
- It gives nobody anything by itself: no place in the household, no sight of its people or things, and nothing to share.
  A child's photos in somebody else's album, and what a child shares, do reach a guest who lives in a trusted household. The trusted
  household is not told, nor who shares.
- It is kept when the last guest between the two leaves, and has no effect until there is one again. It ends when it is ended,
  or with either household. It is general, and Media is the first to ask for it.

**Upload settings.** If the server removes image metadata on arrival (`resource-facade/uploads@remove-image-metadata`,
off as shipped), dates and places of uploaded photos are gone before Media reads them. Home Lab's readiness page says so
when both are in use.

## 9. Services

In `mantle.media`; each checks its caller and works with authorization as Mantle's services do. HOME adds services of its own
for its pages (`ironstone.home`). These are the first ones that were planned; music, videos, books, playlists, search, uploads and the
people who come and go have files of their own ([Media libraries](../../mr-mantle/docs/Media.md)).

| Service file | Services |
| --- | --- |
| `MediaAccessServices` | `get#MediaAccess`, `get#PathAccess` (what the rule on `get#DriveAccess` asks), `get#MediaAudience`, `share#Media`, `end#MediaShare`, `get#MediaShares` |
| `MediaLibraryServices` | `create#MediaLibrary`, `update#MediaLibrary`, `close#MediaLibrary`, `offer#MediaSource`, `end#MediaSourceOffer`, `add#MediaSource`, `update#MediaSource`, `remove#MediaSource`, `scan#MediaSource`, `confirm#EmptySource` |
| `MediaItemServices` | `get#MediaTimeline`, `get#MediaTimelineItems`, `get#MediaItem`, `open#MediaFile`, `update#MediaItem`, `join#MediaEditions`, `separate#MediaEdition`, `move#MediaItems`, `target#MediaUpload`, `written#MediaUpload`, `remove#MediaItem`, `trash#MediaOriginal` |
| `MediaCollectionServices` | `create#MediaCollection`, `update#MediaCollection`, `add#CollectionItems`, `remove#CollectionItem`, `move#CollectionItem`, `delete#MediaCollection` |
| `MediaProgressServices` | `get#MediaProgress`, `save#MediaProgress`, `restart#MediaProgress`, `forget#MediaProgress`, `save#MediaBookmark`, `remove#MediaBookmark`, `set#MediaItemUser`, `clear#MediaHistory` |

`move#MediaItems` serves both "Move to the household library" and a change of storage: it copies through the facade,
compares the hashes, points the `MediaFile` rows at the new place, and only then puts the old file in the trash, if
asked. The ids stay, so albums, links and progress do.

Other apps link to `MediaOpen` with the item's id. A service that answers a title and a picture to them (`get#MediaItemLink`) is not
built, as none asks yet.

| States | Values and moves |
| --- | --- |
| Source | Active, Paused, Unavailable (found again: Active), Disconnected. Disconnecting keeps items as Missing for 30 days, so a mistake is undone by connecting again |
| File | Present, Missing, Left out (removed from the library, so a scan skips it), In the trash |
| Work on a file | Read details, Make pictures, Done, Cannot be read |

## 10. What the references show

Read for ideas only. Paths are under `3p_other/`.

| Reference | Does well | Take | Leave |
| --- | --- | --- | --- |
| Immich (`immich/server/src/schema/tables/asset.table.ts`, `asset-exif.table.ts`, `shared-link.table.ts`; `server/src/services/library.service.ts`, `timeline.service.ts`; `web/src/lib/components/timeline/Scrubber.svelte`) | A timeline by month with a scrubber; external folders scanned by comparing two sorted streams; an import path checked before a scan; fields a person edited are locked against extraction; a link can hide the metadata | Months first, then items; the sorted comparison; held fields; hiding location in a share; the local day kept beside the date | An external file's checksum made from its path, so a moved file is a new one; face and content analysis; one user as the only owner |
| Nextcloud Photos (`nextcloud/photos/lib/Album/AlbumInfo.php`, `lib/Listener/OriginalDateTimeMetadataProvider.php`, `src/components/DateScrubber.vue`, `src/components/Settings/PhotosSourceLocationsSettings.vue`) | Albums over ordinary files; the date from the file's name when there is none in it; chosen source folders | Dates from names; albums that refer to files | Albums saved as a filter, for now |
| Nextcloud Viewer (`nextcloud/viewer/src/services/Viewer.js`, `src/utils/livePhotoUtils.ts`, `src/views/Viewer.vue`) | One viewer that every app opens, with neighbors and motion photos | `MediaOpen` for other apps; pairing a motion video | A frame for each file kind to register its own handler |
| Jellyfin (`jellyfin/src/Jellyfin.Database/Jellyfin.Database.Implementations/Entities/UserData.cs`, `MediaSegment.cs`; `Jellyfin.Server.Implementations/Item/ItemPersistenceService.cs`) | A person's data apart from the item, and kept when an item is deleted so that it returns with it | Keeping progress for a removed item for a time; the saved subtitle and audio choice | One table for every kind of thing; provider lookups on the internet; ratings by age |
| Jellyfin web (`jellyfin-web/src/components/playback/playqueuemanager.js`, `playbackmanager.js`, `src/components/nowPlayingBar/`, `src/plugins/htmlVideoPlayer/`) | A player apart from the pages, with a bar and a queue that shuffles and goes back to its order | The shell's player and bar; a unique id for each queue entry | Remote control of other people's sessions; a plugin for each player |
| Navidrome (`navidrome/scanner/phase_2_missing_tracks.go`, `consts/consts.go` (`DefaultTrackPID`), `model/participants.go`, `model/playqueue.go`) | Missing files are matched with new ones before anything is removed; roles for each person on a track | Moves matched after the walk; creators with roles; a saved queue, later | An identity made of tags: correcting a tag would change it. Play counts for others to see |
| Audiobookshelf (`audiobookshelf/server/models/MediaProgress.js`, `Book.js`, `Library.js`, `MediaItemShare.js`; `server/managers/PlaybackSessionManager.js`; `server/scanner/`) | A book of ordered files and chapters played as one; an order of trust among metadata sources; listening made offline sent later | Parts with an offset; the order of sources; sending late progress | The newest clock time wins; ebook and audio progress in one row; listening sessions kept as statistics |
| Calibre-Web (`calibre-web/cps/ub.py`, `cps/epub.py`, `cps/static/js/reading/epub.js`) | Shelves, formats of one book, and reading state for each person; a bookmark by book and format | A place for each format; shelves | A library that another program must own; reading minutes counted |
| foliate-js (`foliate-js/README.md`, `paginator.js`, `epubcfi.js`, `overlayer.js`, `search.js`; MIT) | A small set of browser modules for EPUB, with positions, highlights and search; it says plainly that a book must be shown under a policy that blocks its scripts | Positions as CFI; pages by CSS columns; its warning, taken as a requirement | Its frames, which need `allow-same-origin` with `allow-scripts` |

## 11. Delivery and acceptance

All five kinds and all four backends are H1b's scope. Slices, each useful alone:

| Slice | Contents | Depends on |
| --- | --- | --- |
| ME1 Storage and access | Disk drives, the access provider, the change walk, EXIF, the catalog's records and scan, Libraries, Home Lab › Media storage | H0; `HM-DISK-DRIVE`, `HM-DRIVE-ACCESS`, `HM-WALK`, `HM-EXIF`, `HM-SOURCE`, `HM-CATALOG`, `HM-ACCESS`, `HM-SCAN` |
| ME2 Photos | Timeline, viewer, albums, favorites, uploads that continue, sharing, the photo map layer | ME1; `HM-GRID`, `HM-DERIVED`, `HM-UPLOAD`; the map layer on H1c's mount |
| ME3 Music | Music screens, playlists, the player bar, the Android session | ME1; `HM-PLAYER`, `HM-TAGS`, `HM-APP-RANGE`, `HM-ANDROID-MEDIA`, `HM-SOUND` |
| ME4 Videos | Watch, subtitles, the converted copy, resume | ME1; `HM-APP-RANGE`, `HM-SUBTITLES`, `HM-PROGRESS` |
| ME5 Books | EPUB and PDF reader, bookmarks, shelves, progress and its conflicts | ME1; `HM-EPUB`, `HM-READER`, `HM-PROGRESS` |
| ME6 Audiobooks | Parts and chapters, book mode, sleep timer | ME3, ME5 |
| ME7 Large files | LFS content on disk | `HM-LFS`; at the latest before H1b is called done on filesystem git |
| Later | HLS, progress in the apps' outbox, previews of raw files, a shared queue, offline books, phone camera uploads, casting, smart albums, writing metadata back | `HM-HLS`, `HM-PROGRESS-OUTBOX`; each its own design |

Every slice is built, but for *Later*. ME1's byte access is that of maps ([Maps, stage R](../../../../../plans/archive/Maps.md#5-resourcefacade-and-tile-streaming)).

**Acceptance scenarios** (`test/acceptance/Media/`, run when asked):

- `MediaBackendsWalk`: one small photo, track, video, EPUB and audiobook on each of the four backends. Each lists,
  opens, seeks and resumes the same way; an LFS file is served as its content; the storage page names where the bytes
  really are.
- `MediaScanWalk`: files renamed, moved to another folder, changed, copied and deleted on disk keep or lose their items
  as described; one corrupt file does not stop the others; an unmounted folder marks nothing missing; a read-only folder
  is never written.
- `MediaSharingWalk`: a guest opens one shared album. Its neighbors, the library, the drive over WebDAV and SFTP, the
  folder and `git clone` are refused, and so are guessed ids. After the share ends, new requests for the original,
  thumbnail and range are refused. A share with hidden location gives no position in the page, the map or the downloaded
  file.
- `MediaPrivateWalk`: an organizer and the operator find no title, count, search result, notice or progress of a
  member's or a child's personal library.
- `MediaReaderWalk`: a test book with scripts, outside pictures, forms, a member named `../../x` and a compression bomb.
  Nothing runs, nothing leaves the browser, and ordinary books read, search and keep their place.
- `MediaProgressWalk`: two people read one shared book with separate places. One person reads on two devices; a late
  update from the first is offered, not applied; going back on purpose is kept; a new edition asks where to go on.
- `MediaPlayerWalk`: music goes on through five HOME screens, pauses for a call, and stops at sign-out. An audiobook of
  three parts crosses a part without a gap and the sleep timer stops it. Run in the Android app with the screen off as
  well.
- `MediaChildWalk`: a child makes an album and a playlist, reads a shared book and shares a photo with the household
  without an adult. Sharing outside is refused with its reason.

Regression specs stay small: `MediaScope.js` for each kind of share, the scan's comparison on made-up lists, the
progress table row by row, move matching, and the EPUB cleaner on short fragments in its Rust crate.

**Documents, imports and exports.** Download of an item or a selection as a zip; a playlist as M3U8 and in from it; a
person's own progress, bookmarks and notes as JSON and as a readable page. Nothing else leaves Media. The backup must
hold the database (catalog and progress, folder drives, database git with its LFS content) and each disk folder and
filesystem repository, with its LFS content, separately. LibraryDetail says which one a library needs.

## 12. Needs

| ID | Need | Kind | Where | Used by | Specification |
| --- | --- | --- | --- | --- | --- |
| `HM-DISK-DRIVE` | A drive on a server folder | tool | framework | MediaStorage, all | A `ResourceProvider` for `disk://<root>/<path>`, as `git://` has one. The roots are named elements of the conf, with a path and whether they are read only. The provider resolves beneath the root and follows no link, leaves out hidden names, gives a content tag of size, modification time and status change time, and says "not available on this server" when the folder is not there. A trash folder on the same disk for writable ones. DAV and SFTP then serve it as any drive |
| `HM-DRIVE-ACCESS` | Media's answer for a path of a drive | service type | Mantle | every byte route | `HouseholdFiles.js`, the rule on `get#DriveAccess`, asks `get#PathAccess` after it has limited, and takes the higher, view at most. Never asked for a whole drive, a records drive or a path in the trash. Asked once for a path in a request |
| `HM-WALK` | A bounded, ordered listing of changes | tool | framework | scanning | `ec.resource.walkChanges(location, {after, limit, sinceVersion})`: files under a location folder by folder, with size, date, version and tag, a page at a time. On git from the path index since a commit. No links or hidden files |
| `HM-EXIF` | Date, zone, position, camera and lens, orientation, rating and keywords of a photo | service type | framework | ME1 | `org.moqui.media.MediaServices.read#ImageInfo`, reading only the metadata segments in the separate parser process; jpeg, png, webp, tiff and HEIC. A bounded reader of our own; `heifer` gives the metadata of a HEIC. `arrival.rs` walks the segments of the first three only. A derived picture keeps its color profile. Listed in Future plans |
| `HM-SOURCE` | The helper reads a source in windows | protocol client | framework | scanning, ME3 to ME6 | A job names a source that the server answers by offset from its `ByteSource`, in place of a whole copy in the job's directory. `media@max-input-mb` then bounds what is copied, not what can be probed. The tags of a stream as well as the container's |
| `HM-TAGS` | Cover art and all chapters from audio | protocol client | framework | ME3, ME6 | The probe says only that there is a cover (`cover_art`) and leaves out chapters past 128 or 64 KiB. Add a job that writes the picture, and chapters as a file of the job. A fallback that reads the common tags in process, for servers without the helper |
| `HM-DERIVED` | A store of derived pictures | tool | framework | all grids | Pictures at 320, 960 and 2048 pixels and a tiny placeholder, by source tag and size, with a byte limit and the least used removed first. Apart from `media@variant-location`, whose files end after 30 days |
| `HM-EPUB` | An EPUB package reader | service type | framework | ME5 | `read#BookPackage` (details, spine, contents, members, cover, layout) and `get#BookMember` (one member, cleaned as above). Reads the zip's directory by range, and each member in the separate process; a cleaner of its own that empties a refused element in place; limits in the conf, larger than `document-reader@max-bytes` (16 MiB), which many illustrated books pass |
| `HM-READER` | The reader component | Vue component | framework | Reader, School, Files | `m-book-reader` for EPUB (its two frames and their policy, as `/assist/sandboxHost` and `/assist/sandbox`, tried in the apps) and PDF over the vendored `pdfjs`, whose text layer, character maps and fonts are to be vendored too; pages, scrolling, search, positions, highlights. Works with keys and a screen reader |
| `HM-GRID` | Photo and cover grids | Vue component | framework | Photos, Music, Videos, Books | `m-media-grid`: rows of equal height or covers, only visible rows in the page, month index, range selection, keys. `m-media-viewer` for one picture with its neighbors |
| `HM-PLAYER` | A player in the shell | shell item | framework | ME3, ME6 | `moqui.media` and `m-media-bar`, outside the page as `m-float-layer` is: queue, modes, sleep timer, Media Session, hooks for progress, pause for calls, stop at sign-out |
| `HM-ANDROID-MEDIA` | The Android session for private media | protocol client | framework | ME3, ME6 | Artwork from the account's own server with its key, or as bytes; today it is fetched from any https host without a sign-in. Open-ended ranges of large files answered in parts, by `HM-APP-RANGE` |
| `HM-APP-RANGE` | Media in parts in the apps | protocol client | framework | ME2 to ME6 | The Android and desktop apps ask the server for at most a few MiB of a media file at a time and answer the page so, in place of reading an answer whole into memory |
| `HM-SOUND` | One sound at a time | shell item | framework | ME3, ME4, ME6 | `moqui.sound.claim()`: who starts to sound pauses who did before. Calls, voice messages, Files and speech use it too |
| `HM-SUBTITLES` | SRT to WebVTT; subtitles inside a video | service type | framework | ME4 | The text conversion in process; taking out an embedded track is a new helper job |
| `HM-STRIP` | A copy without metadata | service type | framework | sharing | The remover of `arrival.rs` as a service for one file, with HEIC through a new jpeg. For video a helper job that copies the streams and leaves the metadata |
| `HM-UPLOAD` | Uploads that continue | service type | framework | ME2 | Start, send a part at an offset, ask how much arrived, finish. Parts go to the storage as they come (`ContentBlobUpload` has the shape, but cannot be continued today); a tracker with a line for each file; quota and scan before the file is in place; up to a limit of its own, past the 2 GiB of a form and the 25 MB of `upload#Chunk` |
| `HM-LFS` | LFS content on disk for a disk repository | tool | framework | ME7 | The row "LFS storage placement" of [Remaining work](../../../../../plans/Remaining-Work.md#git-and-git-hosting), with garbage collection and backup |
| `HM-HLS` | Streaming in segments | tool | framework | later | M10 of [Future plans](../../../../../plans/Future-Plans.md#media). Also needs reading a large source without copying it whole, a vendored player library for browsers without HLS of their own, and segments behind Media's access check |
| `HM-CATALOG` | The records of `mantle.media` | data model | Mantle | all | The entities of §3, with enumerations, states, `MediaScope.js` and the `filter-through` marks |
| `HM-ACCESS` | The access and sharing services | service type | Mantle | all | §8 and §9, with `HM-DRIVE-ACCESS` |
| `HM-SCAN` | Scanning, grouping and the jobs | service type | Mantle | ME1 | §4, and SECAs on the drive services and a gitECA (§3) |
| `HM-PROGRESS` | Progress, bookmarks and history | service type | Mantle | ME4 to ME6 | §7 |
| `HM-PROGRESS-OUTBOX` | Progress in the apps' outbox | protocol client | framework | later | Two declared operations of `HK-APPOFFLINE`, `media-progress` with one row for each edition and `media-bookmark`; without it, two more kinds in the framework's own list, as `map-place` is |
| `HM-SEARCH` | Search of the catalog | service type | Mantle | search, palette | Title, words, creators, series, tags, albums, days and libraries, by `search#Media` and the finds of the pages, with the rule of who sees what in each find. Planned as a search document; that would need a second copy of the rule, which could go out of step with it. The text inside books stays in the drive's own document |
| `HM-PHOTO-MAP` | The `homePhotos` adapter and its layer | seed data | HOME | Photos, Maps | As initial design §3.9 |

## 13. Decided

The user's, December 29, 2026:

| Point | Decided |
| --- | --- |
| Which book formats first | EPUB (reflowable and fixed) and PDF; audiobooks as M4B, M4A, MP3 and Opus. Comics (CBZ) next. No MOBI or books with copy protection |
| Use foliate-js | Vendor its position, highlight and search modules (MIT) at a pinned commit, and write our own paging inside our frame. It has no releases and says that its API changes |
| Does "household" as an audience include children | Yes: every current member. The share dialog names them. For less, choose people |
| Who may make household libraries | Organizers and members. An organizer can add it for a child |
| May a child without Media open what is shared with them | Yes, what is shared within their household. Not what comes from another, unless their household trusts it |
| Trusted households | A relationship from one household to another, made for each household by its organizers, chosen in its settings |
| Do guests of an album see a child's photos in it | No, unless that child may share outside the household, or the guest lives in a household that the child's trusts |
| Show photo locations in a household library | Off until a manager turns it on for the library |
| Where do new household libraries go by default | In HOME (a folder drive), with a disk folder suggested for videos when one is offered |
| Share by a link without an account | Not in the first release. Files has links; Media's would need the same limits and a page of its own |
| How much space for derived pictures | 5 GB, set by the operator. Measured, that is 160,000 photos at 320 pixels, which are made ahead, or 5,500 at all three sizes; the larger ones are made as a photo is opened, and the least used go first |
| Keep a converted video longer than 30 days | No. Offer "Keep this version" to a library manager, which saves it as another edition |

The design's own:

| Decision | Notes |
| --- | --- |
| Every source is a folder of a drive, disk folders included | One access service already guards drives on all routes |
| A disk folder has a scheme of its own | The provider holds every route to the folder, and no page or row has a disk path |
| A drive Media makes for a household library has no owner or members | The library alone says who sees it |
| Media's shares are asked for by Mantle's rule on `get#DriveAccess` | The other way, copying album members into `ResourceShare` rows, would go out of step |
| Items, editions and files are three records | A place in a book hangs on the edition, and survives moves and new storage |
| Identity is a stored id, matched again by content | Not the path and not the tags, which people change |
| Sources never overlap; a file is in one library | Sharing and albums give the second place |
| Creators are Media's own, for each library | Authors are not contacts, and a name can reveal a private library |
| Progress conflicts are offered, never settled by clock or by the furthest place | People go back on purpose |
| No log of plays, only a count and a last date for the person | Nothing for anyone to monitor |
| EPUB content is shown in a frame of its own origin, fed by the page | Holds even if the cleaner misses something |
| The player is a framework shell item | Files, Chatter and School can use it |
| Libraries are the limit for children | No ratings by age, no viewing report |
