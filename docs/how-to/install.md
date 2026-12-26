# How to install Nevermore on Windows and iPhone

The app was called Shelf until 17 December 2026. An app installed before then keeps working; see "The new name" below.

The app lives at **https://minileksi.github.io/collection-inventory/**. You install it once per device; after that it opens like a normal app, works with no internet, and updates itself when it is online.

> Until sync arrives (build slice 3), each device keeps **its own** collection. Something you add on the iPhone will not show on the laptop yet.

## Windows (Brave, Edge or Chrome)

Any of these works for installing, offline use and Dropbox sync. The only difference: **Brave** blocks websites from saving into a folder, so the automatic weekly backup needs Edge or Chrome (in Brave, use Export instead, see Keep a backup). Decision 65.

**Brave (your default browser):**

1. Open **https://minileksi.github.io/collection-inventory/** in Brave.
2. At the right end of the address bar, click the **Install** icon (a small screen with a down arrow). If you don't see it: open Brave's menu (**≡**, top right), then **Save and share** (or **Cast, save and share**), then **Install page as app**.
3. Click **Install**.

**Edge:**

1. Open **https://minileksi.github.io/collection-inventory/** in Edge.
2. In the address bar, click the **App available** icon (a small square with a plus). If you don't see it: click the **⋯** menu, then **Apps**, then **Install this site as an app**.
3. Click **Install**.

Either way: Nevermore opens in its own window, with an icon in the Start menu.
4. Optional: right-click its icon in the taskbar and choose **Pin to taskbar**.

## iPhone (Safari)

Use **Safari**. Other browsers on the iPhone may not offer "Add to Home Screen" the same way.

1. Open **https://minileksi.github.io/collection-inventory/** in Safari.
2. Tap the **Share** button (the square with an arrow pointing up).
3. Scroll down and tap **Add to Home Screen**. Keep the name "Nevermore", then tap **Add**.
4. Open **Nevermore** from the Home Screen once **while online**, and leave it open for about 10 seconds so it can save its offline copy.

## Getting a new version

Nevermore updates itself: when a new version is published, an open Nevermore switches to it within seconds (and checks again every hour, and whenever you come back to it).

**Once only, on a device that installed the app (then Shelf) before 15 December 2026:** the old version could not switch by itself (bug B-005). To get onto the new one:

1. Open Nevermore while online and wait about 10 seconds.
2. Close it completely: on the PC close every Nevermore window and any Brave or Edge tab showing Nevermore; on the iPhone swipe Nevermore away in the app switcher.
3. Open it again. You should see tabs (All, Manga, CDs, ...) and **Settings**. If you still see only "Add a manga", repeat once.

## Check that it works offline (please report back)

Do this on each device:

1. Open Nevermore and add a test manga, for example "Test" by "Me", volume 1.
2. Turn on **Airplane mode** (iPhone) or turn **Wi-Fi off** (Windows).
3. Close Nevermore completely (on iPhone, swipe it away in the app switcher), then open it again from its icon.
4. Check: does it open, and is "Test, vol. 1" still there?
5. Add another manga while offline, close the app, and open it again. Is it still there?
6. Turn the internet back on.

Tell me, for each device: **did it install, did it open offline, and were both test items kept?** A screenshot of anything odd helps. You can delete the test items afterwards (on iPhone, the Delete button asks "are you sure?" first).

## Connect Dropbox (sync)

**iPhone: Safari and the Home Screen app are two separate copies.** Apple keeps their storage apart, so connecting in Safari does not connect the Home Screen app. Use the Home Screen app for Nevermore; a Safari copy that is connected does no harm (it just syncs too), and can be disconnected in its Settings.

Do this once on each device. You don't need Dropbox's own app; Nevermore talks to Dropbox directly.

**Before the first sync:** if you typed the same items on both devices, they will show twice afterwards (each device made its own). Delete the extra copies once; after that, everything is entered once and appears everywhere.

- **Laptop (Brave or Edge):** open Nevermore → **Settings** → **Connect Dropbox**. Dropbox's page opens: sign in, press **Allow**, and you come straight back to Nevermore, which says "Dropbox is connected".
- **iPhone (the Nevermore icon on your Home Screen):** **Settings** → **Connect Dropbox**. Dropbox's page opens on top: sign in and press **Allow**. Dropbox shows a code: copy it, press **Done** (top left) to go back to Nevermore, paste the code into **Code from Dropbox**, and press **Connect**.

After that, the line under "Nevermore" (laptop) and the top of Settings show how sync is going. The phone's first page says how many things are on it; press **Books**, **CDs** or **Figures** at the bottom to look through them. If it says nothing is there yet, it also says why. Add something on the laptop, open Nevermore on the phone: it appears within a minute. Your data is in your Dropbox under **Apps › Nevermore** (or the name you gave the app).

**Please report back:** did the iPhone sign-in work, did an item and its photo arrive on the other device, and did Dropbox say anything about too many devices?

## Keep a backup

Keep a backup even with Dropbox sync connected: sync copies mistakes too (a delete disappears everywhere), while a dated backup file lets you go back to last week. Google Drive is a good home for them (decision 63).

- **Laptop in Brave, into Google Drive:** Brave blocks the weekly folder backup, so do it by hand now and then: **Settings** → **Export backup**, and save the file into the **Google Drive** folder (install **Google Drive for desktop** first, see below). To be asked where to save each download, turn on Brave **Settings → Downloads → Ask where to save each file before downloading**.
- **Laptop in Edge, into Google Drive (automatic):** first install **Google Drive for desktop** (free, from google.com/drive/download) and sign in; it adds a **Google Drive** folder that uploads itself. Then open Nevermore → **Settings**, under **Weekly backup** press **Choose a folder** and pick (or make) a folder inside it, for example **Google Drive › My Drive › Nevermore backups**. Edge asks whether Nevermore may save there: choose **Allow** (or **Allow on every visit**). Nevermore saves a file named like `shelf-backup-2026-12-15.zip` straight away, and a new one every week; it keeps the newest 4. If Edge asks again later, Nevermore shows **Your weekly backup is due** with a **Back up now** button.
- **iPhone, into Google Drive:** install the **Google Drive** app and sign in. Then in Nevermore open **Settings** and press **Export backup**. The share sheet opens: choose **Drive** (or **Save to Files** → **Google Drive**).
- **To bring a backup back** (for example on a new phone): **Settings** → **Choose a backup file** → **Import**. It adds what is missing and never deletes newer edits.

The backup is a normal ZIP file: open it on any computer and you will find `data.json` (your list, readable) and a `photos` folder.

## Make it yours

Open **Settings** → **Looks**. Pick a theme, a font, the zoom, a background picture, and whether you want effects. Changes show at once. Each device keeps its own looks, so the phone can stay simple while the laptop is Gothic.

On the laptop, **Ctrl +** and **Ctrl −** zoom the app, and **Ctrl 0** goes back to 100 %. In the Library and the other rooms they bring you closer to the wall instead; there, **Ctrl** with the mouse wheel comes closer to what is under the mouse, and you look up and down with **Shift** and the wheel or by dragging the bare wall.

In the Library, many books at once:

- **One colour for a whole series or row:** press a book, then **This book** above the shelves and **Change its look**. Pick its colours, then press **All of** (the series) or **This whole row** under **The same colours on**. The colour pickers alone still change only that one book.
- **The same look for several books:** press **Select several**, press the books (or hold `Shift` and press the last one of a row), then the button that says how many are chosen, and **Change their look**. Thickness, height, colours and how they stand then change on all of them, and one **Undo** takes a change back.
- **A whole series out of the box:** press **Unpack**, then **Whole series**, and drag the series onto a shelf. What does not fit stays in the box for the next shelf. **One by one** goes back to single books.
In the Crypt, figures and Pops as you want them:

- **Bigger or smaller:** press the figure, then **This figure** (or **This Pop**) above the room and **Change its look**, and slide **Size**. Several at once: **Select several** first.
- **A Pop out of its box:** the same panel has **Out of its box** and **In its box**. Give the Pop two photos, the box first and the Pop alone second, and each shows at its own time.
- **A figure that sits:** the same panel has **Sits on the edge**, and its legs hang down in front of the shelf. If it sits too high or too low, slide **How far it hangs down**. **Stands** puts it back on its feet.

Decorations: after you put one down with **Decorate**, drag it where you want it, like a book, or press it and use **Move it to**.

## Removing it

- **Windows:** open Nevermore, click **⋯** at the top of its window, then **Uninstall**.
- **iPhone:** press and hold the icon, then **Remove App**, then **Delete from Home Screen**. Removing it also deletes the collection stored on that iPhone.

## The new name

On 17 December 2026 Shelf became **Nevermore**, with a new icon. Nothing else changes: your items, photos, settings, backups and Dropbox folder (still called Apps › Shelf) stay as they are.

- **Windows:** the installed app takes the new name and icon with its next update. The browser may ask you to confirm the change first.
- **iPhone:** the label under the Home Screen icon keeps the name it had when you added it ("Shelf"). That is fine; leave it. Don't delete it and add it again unless Dropbox is connected, because deleting it can delete what it stored.
