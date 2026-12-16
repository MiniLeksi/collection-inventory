# Prototypes (step 2)

These are three clickable look-and-feel directions, each shown on a laptop and a phone. The owner picks one, or mixes parts of them, and the result becomes the default theme and the component shapes (design.md section 8).

**View them:** the owner's private design canvas "Collection Inventory prototypes" on claude.ai (link in the session log). The files here are the canvas sources, kept for the record. They need the canvas runtime (`support.js`) to render, so they will not open directly in a browser.

| Direction | Laptop | Phone | Character |
|---|---|---|---|
| A · Clean Shelf | `Main.dc.html` | `A-Phone.dc.html` | Calm, cool off-white, deep teal, rounded cards, pill buttons. Fonts: Bricolage Grotesque and Atkinson Hyperlegible |
| B · Gothic Cabinet | `B-Laptop.dc.html` | `B-Phone.dc.html` | Near-black, old gold, crimson, sharp corners, double-ruled frames, glow. Fonts: UnifrakturMaguntia (headings only), Cinzel (labels), EB Garamond (body) |
| C · Pop Arcade | `C-Laptop.dc.html` | `C-Phone.dc.html` | Cream, black outlines, hard offset shadows, bright colours, confetti on "Mark as bought". Fonts: Bungee and Rubik |

What every prototype shows (the same sample data, so only the look differs):
- Forgiving search while typing (spec F5 and F6): "jujutsu kaizen" finds Jujutsu Kaisen.
- Type tabs with counts (F3).
- The item detail with type-specific fields, and the missing-volume hint (F15).
- Wishlist badge with max price and **Mark as bought** (F13).
- The empty "not in your collection" state.
- An Effects on/off switch (F12) that also respects the system's reduce-motion setting.

The search logic was run in Node against sample queries before handing over. For example, "jujutsu kaizen", "Jujutsu Kaisn", "pochta" and "chainsw man" all find the right items, and "xyzzy" finds nothing.

## Round 2: ways to use it, and art styles

Canvas: "Shelf prototypes, round 2" (owner's private claude.ai canvas). Sources in [round-2/](round-2/). The style screens come from `round-2/gen-styles.cjs` (run `node gen-styles.cjs <folder>`).

**Page 1, ways to use it** (each on laptop and phone, all clickable):

| Direction | Files | Idea |
|---|---|---|
| D. Bookcase | `Main.dc.html`, `Bookcase-Phone.dc.html` | Items stand as spines on shelves, one shelf per series. A missing volume is an empty dashed slot; tap it to add it to the wishlist. Tap a spine to pull it out and see details |
| E. Shop Check | `ShopCheck-Phone.dc.html`, `ShopCheck-Laptop.dc.html` | Phone: type what is in your hand (typos fine) and get one huge answer: red "You have it", black "Not yet", yellow "On your wishlist" with the max price, plus a volume strip. Laptop: a "Before you go" shopping list of price tags |
| F. Binder | `Binder-Laptop.dc.html`, `Binder-Phone.dc.html` | A card binder with divider tabs. Cards flip to show details; holo foil marks wishlist items; an empty dashed pocket is a missing volume |

**Page 2, art styles:** the same phone screen (Shop Check plus recently added) in twelve styles: Minimalism (after Dieter Rams), Bauhaus, Pop art comics, high-end tech (glass and a ring gauge), luxury (oxblood and gold), Gothic cathedral (arch and rose window), Romanticism (sea of fog), Cubism (broken planes), Surrealism (the floating apple), Serbian Pirot kilim (Cyrillic "Полица"), Japanese woodblock (waves and a hanko seal) and Rothko colour fields. The three example buttons switch the answer so each style's "have it / not yet / wishlist" can be compared.

Checked before handing over: every screen was rendered and looked at. That caught three faults, all fixed: Pop's speech-bubble text was cut off, the Serbian medallion ran off the screen, and text on a flipped Binder card overflowed.

## Round 3: shelves you arrange yourself

The owner did not like the round 2 art styles and liked the bookshelf where things can be placed by hand. Round 3 is a new first page, "Place it yourself", on the same canvas. Sources are in [round-3/](round-3/) and come from `gen-shelves.cjs` (logic in `engine.js`, `listzones.js`, `room.js`, `cubes.js`, `wall.js`).

| Direction | Files | What you can do |
|---|---|---|
| G. Bookcase you arrange | `Room-Laptop.dc.html`, `Room-Phone.dc.html` | Drag spines and boxes along a shelf, to another shelf, or back into the box. A glowing line shows where it lands; red means the shelf is full. Rename a shelf by typing on its edge; **Tidy** sorts it by series and volume. Each shelf edge says which volumes are missing. Tweaks: wall colour, and walnut, oak or white wood |
| H. Cube shelf | `Cubes-Laptop.dc.html`, `Cubes-Phone.dc.html` | A grid of cubes; drop things into any cube. A full cube says no |
| I. Free wall | `Wall-Laptop.dc.html`, `Wall-Phone.dc.html` | Floating shelves on a wall: drag the four-arrow handle to move a shelf, the two-arrow handle to make it longer or shorter, **Add a shelf** for a new one. Things stay exactly where you drop them (only nudged so they do not overlap) |

In all three, new things wait in a **To place** box until you drag them onto a shelf. Clicking or tapping an item shows it, says what is missing from its series, and has a **Move to** list, which also works with a keyboard.

How it was checked: `run.html` is a small test runner that runs a `.dc.html` file in a normal browser (serve the folder, open `run.html?f=Room-Laptop.dc.html`). These were tested in it:
- dragging an item from the box onto a shelf, and into the middle of a shelf;
- the floating item and the glowing line during a drag;
- a full cube refusing an item, which then went into an empty cube;
- moving from the list, and Tidy;
- moving and stretching a wall shelf, and dropping an item at an exact spot;
- the phone options sheet.

The phone layouts were also looked at, and two problems were fixed: the bottom shelf was hidden behind the box, and a wall shelf touched the box.

## Round 4: a gothic room of your own

Round 3's shelf, taken further after feedback from Stefan: a dark gothic room where the books stand the way you put them. All text is in English. It has its own canvas: <https://claude.ai/artifact/Agwv13fuA9SuKDUdrnNr3y>. Sources are in [round-4/](round-4/); the 195 books, 26 figures, 31 Funko Pops and 50 CDs are made-up sample data.

| Direction | Files | What you can do |
|---|---|---|
| J. Gothic room (**approved 2026-12-16**, decision 100) | `Main.dc.html` (laptop, starts in the Library), `Crypt.dc.html`, `Choir.dc.html` and `Summoning.dc.html` (the same page, starts in that room), `Phone.dc.html` (iPhone) | Put books, CDs, figures, candles, skulls, ravens and roses anywhere: upright, flat, leaning, upside down or cover out, on shelves, the floor, a chest or on top of each other. The iPhone is only a list and a search: "Do I have this?" |

There are four rooms: the **Library** for books, the **Crypt** for action figures and Funko Pops, the **Choir** for CDs, and **Summoning**, where you only search. A gate at the end of the wall leads from the Library to the Crypt and back; the names at the top lead everywhere.

The rules it follows:

- **Only you decide the order.** Moving one thing never moves or sorts anything else, except what is lying on top of it. If there is no gap wide enough, it goes back and says so.
- **Nothing floats and nothing covers anything.** Take a book from under a candle and the candle comes down. While you hold something it follows the mouse, and an outline shows exactly where it will land. With no outline there is no place for it, and it goes back.
- **Piles can lie across the tops of several standing books**, as long as they balance there. Take one of those books away and the pile stays if the others still hold it; if it would fall, the app says so and nothing moves. The tops must be within 4 pixels of each other. In a bookcase there is normally no room above full-size manga.
- **The Choir.** Fifty CD cases stand on a wheel of spokes round a pole, seen from the front, with two facing you. Scroll, drag or use the arrow keys to turn it; the one under the mouse grows. A click takes the case apart into back, disc, booklet and lid, and puts it together again. Each disc has a photo of the real disc where one was found, otherwise its cover. You choose the order on the wheel, and it is saved. "Order as a list" shows all CDs in a column to drag up or down, quicker than turning the wheel. In an open case, "Your own photo of the case" and "of the disc" put your own pictures in. "Unpack" opens the box here too: CDs show their covers, a click shows a card with "One place earlier / later" and "Put it on the wheel", and a CD dragged up from the box lands on the wheel.
- **Bookcases can be any size.** Click a bookcase to change its width and height, or to add a row (8 at most) at the top, at the bottom or between two rows. A row can be taken out too.
- **Bookcases move left and right**, with the buttons or by dragging the name plate from close up. At an obstacle it stops; a second press trades places with the neighbour. Taking a bookcase or a row away leaves its gap. Only the **Compact** button closes gaps, and the order stays. Click a shelf to change its thickness, its length and the space above it. A shelf may stop short, so something tall fits beside it. When a bookcase gets wider, everything to its right moves along.
- **Dividers split a row, or several rows at once.** A divider has its own thickness and length, stands on any shelf, and can be dragged. If books are in the way, the app names one and nothing moves. Only the button "Slide the books aside for it" moves them: along their own row, in the same order.
- **Move left and Move right go in small steps** of 4 pixels; hold the button to keep going. At a neighbour it stops, and a second press goes past it.
- **The phone only looks (decisions 93 to 97).** Four pages at the bottom: Books (books and manga), CDs, Figures (figures and Pops) and Search (everything at once, with the big "You have 10 of 12" answer). Each list row has a picture, the name, one line of details and Have or Missing, plus the top price for a wanted one. **Show** All / Have / Missing, **Group and sort** (series, author, artist, anime, kind; name, author, artist, anime, year), and tap a group's heading to fold it. Tap a row for the whole item, a CD with its case and disc. **Aa** picks one of eight templates (Crypt, Candle, Moonlight, Absinthe, Oxblood, Ash, Velvet, and the light Parchment for bright shops), or **Make your own**: name, five colours, text and heading font, a background picture with darkening; up to six (decision 103). Text size (80 to 160 percent) and big, small or no pictures apply to every template. All of this is kept on the phone only. Code: `phlook.js`. Nothing can be added or changed there: photos are added on the laptop, and the phone shows them (in the prototype it reads the laptop's save, which stands in for sync). Each list page also has its own search that looks only there (decision 98), and Search has switches for what it looks in: Manga, Books, CDs, Figures, Funko Pops, with manga, figures and Pops on at first (decision 99). **Filter** picks one artist or album (CDs), one manga series (Books) or one anime (Figures), by tapping or by typing to narrow the list; an item's page has "All by …" / "All of …" (decision 102). If a match is only in a switched-off kind, it says so instead of "Not in your list". Code: `phone.js`.
- **About 20 books per shelf, no pages.** You walk along the wall, or search (typing mistakes are fine).
- **Your own sizes and colours.** For a book: thickness, height, colour, text colour, the words and the number. For an object: size, always in proportion. A size that would cover something, not fit under the shelf above, or tip over stops at the nearest one that works.
- **Numbers are 1, 2, 3 by default.** A checkbox switches every volume of that series, and only that series, to I, II, III.
- **Bookcases stop at the ceiling.** When there is no room above one for its name, the name goes beside it.
- **The wall.** Posters hang where the wall is free. Only windows, bookcases, wall shelves and other posters stop a poster from growing; a figure may stand in front of it. Cobwebs and the spider need something to hold on to: the side of a bookcase, the underside of a shelf or the sill, or the ceiling. They follow it when it moves. Dropped on bare wall, they go back.
- **Stickers** go on a book, a jar, a poster, the chest, a shelf, a bookcase or the wall. They take the shape of their picture with no border: see-through stays see-through, and a plain one-colour background is cut away. They have a size in cm, shrink to fit, never hang over an edge, and lie down or turn with the thing they are on. On a book a sticker belongs to the spine or the cover, and you see it only when that side shows.
- **Your own pictures** can be a poster or a sticker. They are saved like everything else, as long as the browser has room (about 5 MB); if not, the app says so. The real app has far more room (decision 73).
- **Everything is saved by itself**, in your browser, a moment after each change. The last 100 edits are saved too: Undo and Redo (the two arrows at the top, or Ctrl+Z and Ctrl+Y) still work after you close the page. "Start over" under Decorate puts both rooms back as they were at the beginning, and can be undone. Another browser or computer has its own copy.
- **Summoning is empty every time you open it.** Type a name and everything of that name, from both rooms and the box, appears on one bookcase: books by volume, then figures and Pops. What you miss has a dim place. Click something to see where it really stands and to go there. Nothing in this room can be moved, and nothing is saved.
- **The search comes with you.** Go from Summoning to a room and what you searched for glows there. Clear, next to the search field, brings the normal view back.
- **What you can search for:** a manga by its name (with a number for one volume), a book by title or author, a CD by album or artist, a figure or Pop by character or series.
- **The Crypt has room for 150 figures.** The two tall cabinets at the end of the wall are nearly empty, so you can fill them yourself.
- **Buttons show what you get.** Everything you can add has its picture on the button, with the name below.
- **Two rooms, one collection.** The search, the unpacking box and undo work across both. While you search, the name of the other room shows how many matches are there; Enter takes you to them. Anything can be carried over.
- **Figures change pose** by changing to another real photo, and only if it fits in the spot. A Pop can be in its box or out of it. Boxed Pops can be stacked; nothing stands on a loose figure.
- **Places for what you still want.** A wanted figure can stand there as a dark silhouette. It is not counted as yours. "Found it" lights it up, and Undo takes that back. "I don't have it, only keep its place" turns anything grey without moving it.
- **Furniture** can be wood, glass (with a light inside), stone or a coffin. A coffin has shorter shelves at the top and the foot, so it is refused when something would stick out. A plinth holds one big piece.
- **A photo of your own figure** loses a plain background by itself. A busy background stays.
- **The box holds only the collection**: books, CDs, figures and Pops, plus posters and stickers with your own picture. Decorations, webs, posters and wall shelves are put away instead; Decorate brings new ones. Put things in the box in your own order (drag, or select and use the arrows). Select one and press Delete (the button or the key) to delete it from the collection, after a question; Undo brings it back. Close the box with its Close button, with Esc, or by clicking the box again.
- **Keys.** Delete puts the selected thing in the box (a book asks first), arrows move it (Shift for tiny steps), Ctrl+Z and Ctrl+Y undo and redo, Esc closes. They do nothing while you type. All of them: [keyboard shortcuts](../docs/reference/keyboard-shortcuts.md).
- **The haunting**: bats, smoke, dust, someone at the window, and sounds. Each has a switch under Decorate, and the bat button turns all of it off. Browsers allow sound only after the first click or key.
- **Covers and spines.** A book that shows its front shows its real cover. Spines are drawn from a template with the name and volume, because no public source of real spines was found; you can use your own photo of a spine instead.

All pictures are in [round-4/pictures/](round-4/pictures/), packed into sheets. The canvas uses uploaded copies of them (`cover-urls.json` holds the links). To use them on another canvas, upload the sheets there and put the new links in that file; without links, drawn covers and plain shapes show. The pictures are only for this prototype and belong to their owners; no licence comes with them.

The covers belong to their publishers. They came from MangaDex, Open Library, Penguin Random House and the Cover Art Archive (the CDs and the photos of the discs). `sheets.py` packs a folder of covers into the sheets.

The two wall pictures are `poster` and `him`. `poster` is Stefan's own picture, used here with permission. The HIM poster was made from "HIM Brasil 2014 5.jpg" by Will Mumu Silva, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/), recoloured and cropped ([source](https://commons.wikimedia.org/wiki/File:HIM_Brasil_2014_5.jpg)), with the public-domain logo "Heartagram HIM logo.svg" by Ville Valo. The app shows the credit next to the poster.

The pictures of figures and Pops (`f1`, `f2`, `p1`, `b1`) belong to their makers: Max Factory, Good Smile Company and Funko. `sprites.json` says where each one lies on its sheet. They came from Good Smile's product pages, hobbyDB, Cardboard Connection and pops.today.

**This is a sketch, not the start of the app.** The canvas needs a single script, so `gen-room.py` joins the `.js` files into one. Do not copy them into `src/`. The desktop app gets these rules as small TypeScript modules (physics, bookcases, dragging, drawing, panels), and the checks in `unit.mjs`, `unit-extras.mjs`, `unit-rooms.mjs`, `unit-save.mjs` and `unit-cases.mjs` become its tests.

| File | What is in it |
|---|---|
| `logic.js` | The room: books, physics, bookcases, dragging |
| `walls.js`, `webs.js`, `stickers.js` | Posters, cobwebs and the spider, stickers |
| `box.js`, `keys.js`, `haunt.js` | The unpacking box, the keyboard, the haunting and its sounds |
| `rooms.js`, `crypt.js` | The two rooms and the door; how the Crypt is furnished at the start |
| `summon.js` | The third room: what appears, in which order, on which bookcase |
| `choir.js` | The Choir: the 50 CDs, the wheel, taking a case apart |
| `cases.js` | Moving bookcases, trading places, rows in and out, Compact |
| `save.js` | Undo, redo and saving |
| `buttons.js` | The pictures on the buttons |
| `figures.js`, `sprites.json` | Figures and Pops, their poses, your own photos |
| `furniture.js` | Wood, glass, stone, coffin, plinth |
| `pictures/` | The sheets: one per series (`sp` holds the spines' artwork), `f1` and `f2` figures, `p1` Pops, `b1` their boxes, `him` and `poster` the two wall posters, `cda` CD covers, `cdd` photos of the discs |
| `room.py`, `gothic.py`, `crypt.py` | Drawings (the organ of the Choir is in `crypt.py`) |
| `cds.py` | Packs CD covers and disc photos into `cda` and `cdd` |
| `gen-room.py` | Layout; builds the five boards |

To change it: edit one of these, then run `python3 gen-room.py . cover-urls.json` in `round-4/`.

How it was checked:

- `node unit-phone.mjs`: the four pages each show their own things once; Show, Group and Sort; volumes of a series stay in order; one item shows everything and has no button that changes anything; the look is kept in its own key and the room's save is never written; a CD photo added on the laptop shows on the phone. Also: each of the eight ready templates passes the readability check; own templates (colours, fonts, picture with darkening, six at most, delete asks twice) come back after a reload; broken or unknown saved settings fall back safely.
- `node unit-cases.mjs`: moving bookcases and trading places, rows in and out, Compact, the order in the box and deleting from it, the box in the Choir with its preview card, the CD order list, own photos of a CD, "I don't have it", a poster growing behind a figure (it fails on the old rule), and the Choir: all 50 CDs reachable, search by artist and album, the order saved and undone. Then 900 random steps. In Brave the wheel turned at 52 to 54 frames per second.
- `node unit-save.mjs`: 95 random edits undone and redone one by one, before and after opening the page again, each compared with how the rooms really were; broken, full, forbidden and outdated saved data; own pictures. For the third room: 46 searches at three window sizes from both rooms. Exactly what was found is shown, books by volume, nothing floats, covers or sticks out, and afterwards both rooms, the box and the history are the same as before. In Brave: a book dragged, the page reloaded, undone and redone.
- `node unit-rooms.mjs`: both rooms, poses, kept places, search, the door, furniture, own photos, then 5,000 random steps (1,500 by default). Nothing lost, doubled, floating, covered, tipped, or sticking out of the coffin, which is measured on the outline that is drawn. Four rules were broken on purpose: three were caught; the fourth, a wider overhang, changed nothing the test could see in 1,500 steps.
- `node unit-extras.mjs`: cobwebs, stickers, the box and the keyboard, then 8,000 random steps (2,000 by default). Nothing lost or doubled, no web without hold, no sticker over an edge. Two rules were broken on purpose, and the test failed both times. It also found a bug: a wall shelf was checked at its old place, so a raven on it could end up in front of a poster. Fixed. `check.mjs` holds the measuring that both tests share.
- `node unit.mjs`: 3,000 random moves and 1,500 mouse drops. Nothing covered, floated, or moved on its own. Sizes, numerals, colours, piles across several books and small steps are tested too. So is the carpentry: 3,000 random changes to bookcases, shelves and dividers, mixed with normal moves, and measured against the wood as it is drawn.
- `bench.js` measures frames per second, `stress.py` makes rooms of 500, 1,000 and 2,000 books. On one Linux computer, in Brave, in frames per second (60 is the most it can show):

| Books | Look around | Drag a book | Longest pause, jumping to the whole wall |
|---|---|---|---|
| 195 | 58 | 58 | under 0.1 s |
| 500 | 59 | 57 | 0.2 s |
| 1,000 | 59 | 55 | 0.3 s |
| 2,000 | 60 | 45 | 0.7 s |

  Before this work, looking around ran at 27 and dragging at 29 with 195 books. The pictures were not the cause: the whole wall was worked out again on every mouse move. Now only the moving part changes.
- `touch.js` on a phone-sized screen: the search answers, the series list and the missing list. No room is loaded there.

The rooms of 500 to 2,000 books were measured before piles across several books and the smooth dragging were added; only the 195-book room was measured again. After bookcases became resizable, frames per second were not measured again, also not with the second room. In the fourth version one step of dragging takes 0.7 ms of work (3 ms at worst) and letting go about 18 ms, with 195 books. One step of the width or height slider takes about 20 ms, also with 2,000 books.

Not checked: a real iPhone, how the sounds sound (only that they play), and picking an upload through the real file window (the upload itself was tested with pictures made in the page).
