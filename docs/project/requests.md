# Owner requests and questions

Every question or wish the owner raises is logged here so nothing gets lost. Status: `open`, `in spec`, `built`, `declined`, or `later`.

| # | Date | Request or question | Status | Where it went |
|---|---|---|---|---|
| 1 | 2026-12-15 | Full original brief (features F1 to F12, tech, workflow, docs and git rules) | built, owner tests pending | [original-brief.md](original-brief.md) |
| 2 | 2026-12-15 | Add a Volume field for manga; one entry per volume; see every volume and its cover separately | in spec | Decision 4, ADR 0002 |
| 3 | 2026-12-15 | Add a wishlist | in spec | Decision 5 |
| 4 | 2026-12-15 | Effects inspiration: github.com/MiniLeksi/spotify-theme-studio | in spec | Decision 6 |
| 5 | 2026-12-15 | Author mandatory only for manga and books; Artist for CDs; figures and Funko Pops use Series and Publisher/Manufacturer | in spec | Decision 3 |
| 6 | 2026-12-15 | Grill the plan before the spec (`/grilling`) | done | Step 1.5 |
| 7 | 2026-12-15 | The phone can edit, not only look up | in spec | Decision 10 |
| 8 | 2026-12-15 | Sync through a private online account as well as on the devices | in spec | Decision 11, ADR 0003 |
| 9 | 2026-12-15 | Edition field and a duplicate warning when adding | in spec | Decision 12 |
| 10 | 2026-12-15 | Optional price (paid, or max for the wishlist) | in spec | Decision 15 |
| 11 | 2026-12-15 | Write the spec and design | done | [spec.md](../reference/spec.md), [design.md](../reference/design.md), approved 2026-12-15 |
| 14 | 2026-12-15 | Build the prototypes so I can pick a look | done | Owner picked A "Clean Shelf" (decision 25) |
| 15 | 2026-12-15 | Start slice 2 (install on Windows and iPhone, offline) | built, owner test pending | [how-to/install.md](../how-to/install.md) |
| 16 | 2026-12-15 | "Will test later, can't do now": keep working on something that doesn't need me | done | Slice 3a, sync core (decision 31) |
| 17 | 2026-12-15 | Start slice 4 | done | All types, edit, Undo, wishlist and price, search, duplicate warning, photos (decisions 32 to 39) |
| 18 | 2026-12-15 | Start slice 5 | done | Filters, series page, missing volumes (ADR 0007, decisions 40–43) |
| 19 | 2026-12-15 | "Export and backup" (chosen as the next slice) | done | Slice 6a: export, import, weekly backup (decisions 44–49) |
| 20 | 2026-12-15 | Start slice 7 | done | Looks: themes, fonts, zoom, background, effects (decisions 50–56) |
| 21 | 2026-12-15 | "Do I need to download the Dropbox desktop app, or can I use it only through the browser?" | answered | Browser only; Shelf talks to Dropbox directly, and not installing Dropbox's apps keeps the free plan's device slots free |
| 22 | 2026-12-15 | Made a Dropbox account, registered the Shelf app, sent the App key | done | Slices 3b and 6b (decisions 57–62) |
| 23 | 2026-12-15 | "Can we also use Google Drive as backup?" | done | Owner chose the no-code way (decision 63): weekly backup folder inside Google Drive for desktop (laptop), Export → Drive (iPhone). Steps in install.md |
| 24 | 2026-12-15 | "Do it now, while I'm away": the final whole-app check and the list of what is missing | done | [whats-missing.md](whats-missing.md); bugs B-003, B-004 |
| 25 | 2026-12-15 | "Euro only, skip it" (no currency setting) | done | Decision 64; spec section 2 |
| 26 | 2026-12-15 | "Download the app on my PC and open it"; "why use Edge? can't you use my default browser, Brave?" | done, install click by the owner | Opened in Brave; Brave steps in install.md (decision 65). The Install button is Brave's own, so the owner presses it |
| 27 | 2026-12-15 | "Clicking Connect on the iPhone, nothing opens; on the PC it doesn't seem to work properly" | fixed | Bugs B-006 (iPhone Connect) and B-005 (PC stuck on an old version) |
| 28 | 2026-12-15 | "Use my browser with Playwright CLI; type fields char by char" | done | Brave driven by Playwright; typing one character at a time. The owner still types passwords and pastes the Dropbox code |
| 29 | 2026-12-15 | "I connected it in Safari, but in the app on the Home Screen it's not connected" | answered and fixed | Safari and Home Screen app have separate storage (decision 58), so each connects on its own; found and fixed B-007 (code box lost if iOS restarts the app) on the way |
| 30 | 2026-12-15 | "Some mangas have volume zero (0) but the app does not allow volumes to be 0, so change it" | done | Decision 66; spec section 2 |
| 31 | 2026-12-15 | "I edited something and it works" (PC to iPhone sync) | done | Sync confirmed both ways on the owner's devices |
| 32 | 2026-12-15 | "Make me a new theme: black and purple" | done | Nightshade (decision 67) |
| 33 | 2026-12-15 | "Build me prototypes for different designs: interfaces, UI, UX, interactions" | waiting for the owner | Round 2 canvas: Bookcase, Shop Check, Binder (decision 68) |
| 34 | 2026-12-15 | "Take inspiration from popular designs: minimalism, modernism, pop, high-end tech, gothic, romanticism, cubism, surrealism, Serbian, Japanese art, abstraction" | not liked | Twelve art-style screens on the same canvas (decision 68); the owner preferred the bookshelf idea |
| 35 | 2026-12-15 | "Make more prototypes, I don't like these. I liked the bookshelf where you can place them where you want" | waiting for the owner | Round 3: three shelves you arrange by dragging (decision 69) |
| 36 | 2026-12-16 | From Stefan: a better-looking shelf, dark and gothic, English only, arranged freely like your own room, with real covers, your own sizes and colours, and no lag | waiting for the owner | Round 4: a gothic room (decision 70) |
| 37 | 2026-12-16 | From Stefan: lay a pile across several standing books, move things smoothly and in small steps, and keep the iPhone to a list and a search for use in a shop | waiting for the owner | Round 4, second version (decision 71) |
| 38 | 2026-12-16 | From Stefan: resize bookcases, add rows, split one or several rows with wood, and change the thickness and length of the wood | waiting for the owner | Round 4, third version (decision 72) |
| 39 | 2026-12-16 | From Stefan: Bookcases must stop at the ceiling; a name with no room above moves beside the bookcase | done | Round 4, fourth version |
| 40 | 2026-12-16 | From Stefan: More gothic decorations: cobwebs, jars with eyes, a head and a brain, posters (HIM, own pictures) | done | Round 4, fourth version |
| 41 | 2026-12-16 | From Stefan: Bats, smoke, dust, someone knocking at the window, spooky sounds, each with an off switch | done | Round 4, fourth version |
| 42 | 2026-12-16 | From Stefan: Cobwebs must hold on to something: a real corner, never bare wall or air | done | Round 4, fourth version |
| 43 | 2026-12-16 | From Stefan: Keyboard shortcuts: Delete removes the selected thing; a book asks first and goes in the box. Arrows move, Ctrl+Z undoes, Esc closes | done | Round 4, fourth version |
| 44 | 2026-12-16 | From Stefan: Own stickers: upload, resize, put on anything, physically and dimensionally realistic | done | Round 4, fourth version |
| 45 | 2026-12-16 | From Stefan: The unpacking box needs a Close button | done | Round 4, fourth version |
| 46 | 2026-12-16 | From Stefan: Everything can be dragged into the box, also posters, cobwebs, stickers and decorations | done | Round 4, fourth version |
| 47 | 2026-12-16 | From Stefan: A real HIM poster, picture to be provided by Stefan in Downloads | done: made from a free photo (credit in prototypes/README.md); Stefan allowed poster.png on the public canvas too | Round 4, fourth version |
| 48 | 2026-12-16 | From Stefan: Coworkers need the cover pictures without them being public | done: in the public repo after all, on Stefan's decision (request 51) | Round 4, fourth version |
| 49 | 2026-12-16 | From Stefan: people can upload their own pictures (posters, stickers), and in the real app both the built-in and the uploaded pictures stay saved | done in the prototype (kept until the page closes); decision 73 and the spec hold the rule for the real app | Round 4, fourth version |
| 50 | 2026-12-16 | From Stefan: a second room, next to the Library, for action figures and Funko Pops. They have pictures too | done: built, tested and on the canvas with the pictures | Round 4, second room; decision 74 |
| 51 | 2026-12-16 | From Stefan: no private repo for now; keep the prototype's pictures in the public repo, in the prototypes folder | done: `prototypes/round-4/pictures/`, as normal image files. `poster.png` is there too, with Stefan's yes | Decision 75 |
| 52 | 2026-12-16 | From Stefan: on the buttons that add something, show a picture of it, big enough that the words are not needed. Keep the words too | done: built, tested and on the canvas | Round 4; decision 77 |
| 53 | 2026-12-16 | From Stefan: a third room to search everything at once. It is empty; type "jujutsu kaisen" and its manga and its figures appear, maybe on a bookshelf, books in order of volume. The decoration can be the same as in the figure room. It is empty again every time you open it: only there to see what you have of one kind | done: built, tested and on the canvas | Round 4, third room "Summoning"; decision 77 |
| 54 | 2026-12-16 | From Stefan: in the other two rooms every change (place, look and so on) is saved by itself and stays until the next change. The last edits are kept, to undo and redo them with Ctrl+Z and Ctrl+Y | done: built, tested and on the canvas | Round 4; decision 76 |
| 55 | 2026-12-16 | From Stefan: a page with the keyboard shortcuts under `docs/reference/`, and in the README | done | [reference/keyboard-shortcuts.md](../reference/keyboard-shortcuts.md) |
| 56 | 2026-12-16 | From Stefan (question): can Claude record a video of the app being used? | answered: yes, in Brave, as an .mp4. Not recorded, Stefan only asked whether it is possible | |
| 57 | 2026-12-16 | From Stefan (question): is this a desktop app or a web app, and do WebP pictures work in it? | answered: one web app that you install on Windows and the iPhone; WebP works in both | ADR 0004 |
| 58 | 2026-12-16 | From Stefan (question): is it better to draw shapes and backgrounds with code or to have ready pictures? | answered: code for shapes, picture files for photos | |
| 59 | 2026-12-16 | From Stefan: the figure room needs space for 150 figures | done in the prototype: two tall cabinets, "The gallery" and "The vault" | Decision 78 |
| 60 | 2026-12-16 | From Stefan: when you search in Summoning and then go to a room, keep the search. A Clear button next to the search field brings the normal view back | done in the prototype | Decision 79 |
| 61 | 2026-12-16 | From Stefan: a room for about 50 CDs. The discs stand in a circle like the spokes of a cart wheel. You look from the front, not from above, and see about two of them. They grow a little under the mouse, and scrolling turns the wheel. Also a view that takes things apart and puts them together. Every disc has its own photo, like the covers. Sample pictures: HIM, Poisonblack and Toni Storaro | Stefan likes the sketch, with two changes: show the case with the disc in it and a photo, and make it part of the prototype | done in the prototype: the room is called the Choir | Decision 81 |
| 62 | 2026-12-16 | From Stefan: search CDs by artist and album, figures and Funko Pops by character or by the anime or manga, books by title and author, manga by name only | done in the prototype; the real app still also searches edition, type and the author of a manga | Decision 80 |
| 63 | 2026-12-16 | From Stefan: put the things in the unpacking box in your own order too | done in the prototype: drag along the box, or select and use the arrow keys | Decision 83 |
| 64 | 2026-12-16 | From Stefan: take a row out of a bookcase, not only add one, and pick where a new row goes: at the top, at the bottom or between two rows | done in the prototype | Decision 82 |
| 65 | 2026-12-16 | From Stefan: move bookcases left and right. When one in the middle is taken away, the gap stays until you press a Compact button; nothing moves closer by itself | done in the prototype | Decision 82 |
| 66 | 2026-12-16 | From Stefan: undo for "Found it" after a wrong click, or a way to hide a thing so it only keeps its place and you do not really have it | done in the prototype: both. Undo, and a button "I don’t have it, only keep its place" | Decision 84 |
| 67 | 2026-12-16 | From Stefan: a sticker of your own takes the shape of the picture. See-through parts stay see-through, and there is no coloured border | done in the prototype | Decision 85 |
| 68 | 2026-12-16 | From Stefan: the unpacking box collects no decorations like skulls and candles | done in the prototype: decorations are put away, Decorate brings new ones | Decision 83 |
| 69 | 2026-12-16 | From Stefan: delete something from the unpacking box: select it and press a Delete button, or the Delete key | done in the prototype | Decision 83 |
| 70 | 2026-12-16 | From Stefan (bug): making a painting or a sticker larger is stopped by figures in front of it. It hangs on the wall, so only what is on or close to the wall (windows, shelves and so on) may stop it | fixed in the prototype, with a test that fails on the old rule | Decision 86 |
| 12 | 2026-12-15 | Later idea: barcode scanning | later | Decision 7 |
| 13 | 2026-12-15 | Later idea: Windows installer (.exe) wrapping the web app | later | ADR 0004 |
| 71 | 2026-12-16 | From Stefan: CDs put in the unpacking box cannot be seen there | done in the prototype: the box opens in the Choir too, and a CD in it shows its cover | Decision 87 |
| 72 | 2026-12-16 | From Stefan: clicking something in the unpacking box shows a preview of it | done in the prototype: a card above the box with the picture, name, maker and place in the box | Decision 88 |
| 73 | 2026-12-16 | From Stefan: reorder the things in the unpacking box (asked again: it was not easy to find) | done in the prototype: "One place earlier" and "One place later" on that card, besides dragging along the box | Decision 88 |
| 74 | 2026-12-16 | From Stefan: the CD panel has two buttons that do the same thing (In the box, and Take it to the Library) | done in the prototype: "Take it to the Library" is gone; "In the unpacking box" stays | Decision 89 |
| 75 | 2026-12-16 | From Stefan: change the photos of a CD, both the disc and the case, to your own | done in the prototype: "Your own photo of the case" and "Your own photo of the disc", each with a way back | Decision 90 |
| 76 | 2026-12-16 | From Stefan: reorder the CDs in a list with drag and drop as well, because turning the wheel for it is too slow | done in the prototype: "Order as a list" beside the box button | Decision 91 |
| 77 | 2026-12-16 | From Stefan: why the name of a bookcase written beside it in the Crypt (The gallery) has a dark background | done in the prototype: the dark box is gone; it was there so the name stayed readable over posters, and a shadow does that too | Decision 92 |
| 78 | 2026-12-16 | From Stefan: design the iPhone version. Simple: only for looking at the list while shopping. Pages for books and manga, for CDs, for figures and Funko Pops, and one search across everything. Items with picture and details. Basic buttons to group and sort, and a choice of look. Your own photos are added on the laptop only (for now); the phone sees them through sync | done in the prototype (`Phone.dc.html`, `phone.js`, `unit-phone.mjs`); the real app still has phone editing, to change only on a yes | Decisions 93 to 97 |
| 79 | 2026-12-16 | From Stefan: a separate search on each phone page, for example one only for CDs or only for books | done in the prototype: each list page has its own search box that looks only through that page | Decision 98 |
| 80 | 2026-12-16 | From Stefan: on the phone's cross search, choose which kinds it looks through. At first: manga, figures and Funko Pops | done in the prototype | Decision 99 |
| 81 | 2026-12-16 | From Stefan: when 79 is done, both prototypes (laptop and iPhone) are approved; list them as approved. Asked whether later corrections are better made in the prototype or directly in the app | done: both marked approved; answer recorded | Decisions 100 and 101 |
| 82 | 2026-12-16 | From Stefan: filtering on the phone, for example CDs of one artist or one album, by typing and by tapping a button. The same for manga, but only by series name ("see all Jujutsu") | done in the prototype | Decision 102 |
| 83 | 2026-12-17 | From Stefan: more colour schemes on the phone, and a way to personalise it with my own template: colour, font, text size, background image and so on | done in the prototype | Decision 103 |
| 84 | 2026-12-17 | From Stefan: after 83, design an icon for the web, desktop and iPhone app that looks good. Allowed: use Playwright CLI to prompt ChatGPT in his Brave, typing the prompt character by character, after explaining the idea to it | done: icon approved (concept 3, action figure with books and a CD) | Decision 104 |
| 85 | 2026-12-17 | From Stefan: the dark concepts should be more gothic, less gold and shiny, and every icon should come with a filled and a transparent background; then in concept 3 put an action figure instead of the raven, and add a CD | done | Decision 104 |
| 86 | 2026-12-17 | From Stefan: think of a better name for the app and build a banner for the GitHub README; build banners for both Nevermore and Reliquary | banners done; **the name is waiting for the owner** | Decision 107 |
| 87 | 2026-12-17 | From Stefan: should the desktop settings panel also change the phone (background, themes and so on)? Answer: yes, templates made on the desktop show on the phone; each device keeps its own active look | done: P3a and P3b | Decision 105 |
| 88 | 2026-12-17 | From Stefan: approved pictures are saved in the project folder, not in a cache, and go to GitHub and into the later build; document them where needed | done | Decision 107 |
| 89 | 2026-12-17 | From Stefan: organise the docs folder in the Diátaxis way (how-to, reference, explanation), finding each file its place | done | Decision 106 |
| 90 | 2026-12-17 | From Stefan: when moving from prototype to the app, can the same pictures (CDs, figures and so on) be downloaded from the net? How much code and testing will it take, with so many edge cases? Make a plan, leave it in docs for MiniLeksi to pull, and start implementing | plan written; slice B0 (name and icon) done | Decision 109, [plan](plan-round-4-into-app.md) |
| 91 | 2026-12-17 | From Stefan: don't add an "I bought it" button to the phone; if one is there, let it be | none was there; nothing changed | Decision 110 |
| 92 | 2026-12-17 | From Stefan: the name is Nevermore. Prompt ChatGPT for the logo and set it after approval | done: ChatGPT made a logo set, then request 93 | Decision 108 |
| 93 | 2026-12-17 | From Stefan: I prefer your banner to ChatGPT's | done: the Nevermore banner made in the repo is the logo; the ChatGPT logo set is not used | Decision 108 |
| 94 | 2026-12-17 | From Stefan: the code must follow good engineering practice (SOLID, no cognitive overload), be easy to maintain, well commented and well documented, in every module | done: engineering principles | Decision 111 |
| 95 | 2026-12-17 | From Stefan: MiniLeksi's agent must not assume correctness but prove it, and put effort on edge cases | done: principles section 1, in CLAUDE.md's working rules | Decision 111 |
| 96 | 2026-12-17 | From Stefan: build a detailed context handoff, brief, plan, everything MiniLeksi's Claude agents need to know | done: handoff page, read first | Decision 112 |
| 97 | 2026-12-17 | From Stefan: the repo is public, so be careful with secrets | done: no keys, key-free services only, a scan before each push | Decision 111 |
| 98 | 2026-12-17 | From Stefan: a detailed implementation plan for the agent: the full cycle of code, testing, publishing, web and tool setup, with steps, approaches, techniques, ideas and the order of work; and split the work by model: Opus for the hard reasoning (the complicated script, edge cases, linking the apps), Sonnet for simpler logic | done | Decision 113, [implementation plan](implementation-plan.md) |
| 99 | 2026-12-17 | From the owner's start page for the agents: explain everything in plain words and never ask about code, tools or frameworks; every so often write her sentence "Leksi nqma bira i procesora mi napravo spira" in the chat, or send it as a Windows notification (quoted as she wrote it, not translated); the iPhone Home Screen app is never to be deleted unless Dropbox sync is on | done: the plain-words rule is the project's standing rule; the message is sent from time to time; the Home Screen warning is already in the handoff | Handoff, section 6 |
| 100 | 2026-12-17 | From the owner: do P0 on Sonnet, then "P1: Find a picture"; switch to Opus for its first part, as the plan names Opus for it | done: P0, then P1a on Opus; P1b (the screen) is next on Sonnet | Decisions 114 and 115 |
| 101 | 2026-12-17 | From the owner: do P1b (the picture screen), then P3 (templates); "you can switch yourself if needed" (the model the plan names for each package) | done: P1b on Sonnet; P3a on Opus. P3b waits for the phone pages (P2) | Decisions 116 and 117 |
| 102 | 2026-12-17 | From the owner: "Yes, look-only phone" (the iPhone stops adding and editing; it only looks, buying is marked on the laptop) | done: P2a built on Sonnet (decision 118); P2b (page search, Filter) is next | Decisions 93, 110 and 118 |
| 103 | 2026-12-18 | From the owner: "continue work" (after being asked: P2b or P3b first) | done: P2b, next in the plan's order, built on Sonnet with an Opus review | Decision 119 |
| 104 | 2026-12-18 | From the owner: "Start P3b", and "Yes, download them" for the five fonts of the approved design (asked, as it downloads files) | done: P3b built on Sonnet with an Opus review | Decision 120 |
| 105 | 2026-12-18 | From the owner: "Start P4a", and mid-way "explain whats left to do" (answered in the chat: what remains of P4a, then M1, P4b, P4c, P5 to P14) | done: P4a built on Opus | Decision 121 |

| 106 | 2026-12-18 | From the owner: "Start P4b", then "continue" in a new session | done: P4b built on Opus in four stages, each checked step by step against the prototype | Decisions 122 to 126 |
| 107 | 2026-12-19 | From the owner: "Start P4c" and "decide whats best and do it"; then, asked in plain words whether StrykerJS (a free testing tool with no key that breaks the room rules on purpose to score the tests) may be downloaded: "download it" | done: P4c built on Opus; StrykerJS installed (only `@stryker-mutator/core` and `@stryker-mutator/vitest-runner`, as tools for this computer, not part of the app) | Decisions 127 to 130 |
