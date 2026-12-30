// What Albums.js says of an album or a library of photos, as it is said of a shelf, a library or one of books: by the sentence of photos, which is looked up as it is made there (wordsOf). An empty one is
// not said, as a book has no place where it was taken. One that is not here is right for both. test/HomeBooks.spec.js holds every sentence here against Albums.js. CC0 plus patent grant.
const OF_BOOKS = {
    "Look, and add photos of their own": "Look, and add books of their own",
    "Look, add, and change the album and who can see it": "Look, add, and change the shelf and who can see it",
    "One photo that you added stays hidden from ${guest}.": "One book that you added stays hidden from ${guest}.",
    "${count} photos that you added stay hidden from ${guest}.": "${count} books that you added stay hidden from ${guest}.",
    "One photo of ${name} stays hidden from ${guest}.": "One book of ${name} stays hidden from ${guest}.",
    "${count} photos of ${name} stay hidden from ${guest}.": "${count} books of ${name} stay hidden from ${guest}.",
    "Photos of somebody whom you do not know stay hidden from ${guest}.": "Books of somebody whom you do not know stay hidden from ${guest}.",
    "In it are photos that ${names} added. They go to ${guest} too.": "In it are books that ${names} added. They go to ${guest} too.",
    "By ${what} they can see where photos were taken.": "",
    "By a share of their own ${names} can see where photos were taken.": "",
    "They see what is in the album, and what is added to it later, of those who may share it with them.":
        "They see what is on the shelf, and what is added to it later, of those who may share it with them.",
    "While ${name} has the album, only who may share with them adds photos of their own to it.":
        "While ${name} has the shelf, only who may share with them adds books of their own to it.",
    "They see every photo and video that is in the album, and each that is added later, as long as who added it may share it.":
        "They see every book that is on the shelf, and each that is added later, as long as who added it may share it.",
    "What they add, everybody sees who has the album, as long as they may share it. A guest sees it only if they may share with that guest too.":
        "What they add, everybody sees who has the shelf, as long as they may share it. A guest sees it only if they may share with that guest too.",
    "They can save the files, and see where photos were taken.": "They can save the files as they are, with all that is written in them.",
    "By this share they look at it here, and are offered no file to save. A picture on a screen can always be copied.":
        "By this share they read and listen here, and are offered no file to save. What is shown or played can always be copied.",
    "They can save the files as they are, with all that the camera wrote in them.":
        "They can save the files as they are, with all that is written in them.",
    "They can save copies. Of photos and videos these do not say where they were taken, nor with which camera.":
        "They can save the files as they are, with all that is written in them.",
    "They see where photos were taken, on a map too.": "",
    "By this share they are not shown where photos were taken, here or on a map.": "",
    "This gives files and places only of what is in libraries that you may add to. The rest they look at.":
        "This gives files only of what is in libraries that you may add to. The rest they read and listen to here.",
    "This gives files only of what is in libraries that you may add to. The rest they look at.":
        "This gives files only of what is in libraries that you may add to. The rest they read and listen to here.",
    "This shows places only of what is in libraries that you may add to.": "",
    "In the album now these are ${count} of ${total}.": "On the shelf now these are ${count} of ${total}."
}
// Where the person is, what they marked and their stars are said to nobody (design §3, §8)
const PRIVATE = "Nobody is told what they read or listen to, nor are they told what you do."
;({OF_BOOKS, PRIVATE})
