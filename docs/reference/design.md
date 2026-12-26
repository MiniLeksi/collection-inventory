# Design: Collection Inventory

Status: **draft, waiting for the owner's OK**. The look itself (colors, shapes) is chosen from the prototypes that come after this OK.

## 1. Screens

| Screen | What is on it |
|---|---|
| **Collection** (home) | A search bar always at the top. Tabs: All · Manga · CDs · Figures · Funko Pops · Books · Wishlist. A grid of cover cards (name, volume, edition, an Owned or Wishlist badge); a CD's picture is square, a figure's and a Pop's is shown whole, a book's fills its tall card (F18). A Filters button opens the filter panel (F4) |
| **Item** | Large cover, then a photo strip. All fields, the series link (opens Series), and the price. Buttons: Edit, Delete, and **Mark as bought** (wishlist items only) |
| **Add / Edit** | Pick a type first, then only that type's fields. Photos: drop zone, file picker, and camera on the phone. "+ alternative name". Series picker with "create new". For manga, an **Add next volume** button reuses the series, author and publisher with the volume +1. The duplicate warning appears inline while typing (F14) |
| **Series** | Name, then sections Manga (in volume order, with "Missing: …"), Figures and Funko Pops (F7, F15) |
| **Settings** | Look: theme, background image, font, zoom, effects on/off. Data: currency, Dropbox sign-in and sync status, Export / Import, backup folder (laptop) |

**Laptop vs phone:** the phone is a separate, simpler view for looking only (decision 93): four pages behind a bottom tab bar, Books · CDs · Figures · Search, each a list with picture, details and Have / Missing; Show, Group and Sort at the top; a tap opens the whole item, read-only. It opens on Search with the field ready. Look on the phone: theme, text size and picture size (decision 97). The laptop keeps the full screens.

## 2. Key flows

1. **Shop check (phone):** open the app (search already focused), type part of the name, and results appear while typing. The answer is the badge: **Owned** (with volume and edition), **On wishlist · max 12 €**, or "Not in your collection" with an **Add** button.
2. **Bought it:** in the shop check, a wishlist item shows **Mark as bought**. One tap makes it Owned, and an optional prompt saves the price paid.
3. **Add with duplicate guard:** Add, pick a type, type the name. If there's a likely match, an inline card says "You may already own this" with the match. You can open it or save anyway.
4. **Series binge:** tap a series chip to open the Series page with everything together and the missing volumes highlighted.
5. **Sync:** automatic in the background. A small status dot shows Synced, Syncing, Offline (changes are saved and will sync), or Error (tap for the reason and a Retry button).

## 3. States (every list and screen)

- **Empty:** a friendly illustration, a line of help and the main action ("Add your first item").
- **Loading:** skeleton cards. Never a blank screen.
- **No results:** "Nothing matches 'jujutsu kaisn'", plus "Add it" and a hint if a near match exists.
- **Error:** what went wrong in plain words, plus Retry. Data that was typed is never lost.
- **Offline / syncing:** the status dot plus an explanation when tapped.

## 4. Design tokens

They are set once as CSS custom properties, and every component uses tokens only. A **theme is just a set of token values**, so switching themes (F9) swaps the set.

| Group | Tokens |
|---|---|
| Color roles | `--c-bg`, `--c-surface`, `--c-surface-raised`, `--c-text`, `--c-text-muted`, `--c-primary`, `--c-on-primary`, `--c-accent`, `--c-border`, `--c-focus`, `--c-owned`, `--c-wishlist`, `--c-danger`, `--c-veil` (background-image overlay) |
| Type | `--font-body`, `--font-display`; sizes `--fs-1`…`--fs-6` on a 1.25 scale from 16 px; line height 1.5 for body |
| Spacing | `--sp-1`…`--sp-8` on a 4 px grid (4, 8, 12, 16, 24, 32, 48, 64) |
| Shape | `--radius-sm/md/lg/pill`, `--border-width` |
| Depth and glow | `--shadow-1/2`, `--glow` (used by effects) |
| Motion | `--dur-fast 120ms`, `--dur-med 220ms`, `--ease`; all set to 0 when effects are off or the system asks for reduced motion |
| Zoom | `--zoom` (0.5 to 2, steps of 0.1); the rooms have their own (0.5 to 3, spec Z1) |

### Default theme values: Clean Shelf (chosen 2026-12-15, prototype A)

| Token | Value | Token | Value |
|---|---|---|---|
| `--c-bg` | `#F3F4F1` | `--c-primary` | `#0E6B58` |
| `--c-surface` | `#FFFFFF` | `--c-on-primary` | `#FFFFFF` |
| `--c-text` | `#1B211E` | `--c-owned` / text | `#DCEFE8` / `#0B5A49` |
| `--c-text-muted` | `#56605A` | `--c-wishlist` / text | `#FBEBD0` / `#7A4700` |
| `--c-border` | `#D9DDD6` | `--c-danger` | `#A2321C` |
| `--c-focus` | `#0E6B58` | `--font-display` / `--font-body` | Bricolage Grotesque / Atkinson Hyperlegible |
| `--radius-md` / `--radius-lg` / `--radius-pill` | 14 / 20 / 999 px | Effects | Cards lift 4 px with a teal shadow; buttons grow 4 % with a soft ring |

**Contrast rule:** every theme passes an automatic test that checks each text and background pair at ≥ 4.5:1 (≥ 3:1 for large text and icons). This is the same idea as spotify-theme-studio's readability check.

## 5. Themes (F9): starting set

1. **Clean Shelf:** cool off-white, deep teal, rounded cards and pill buttons. **The default** (owner's pick, prototype A).
2. **Gothic:** near-black, deep crimson, old-gold accents, a blackletter display font for headings only (body text stays readable). Based on prototype B.
3. **Pop Arcade:** cream, black outlines, chunky offset shadows, candy colours. Based on prototype C (it replaces the planned "Neon Arcade").
4. **Sakura:** soft pink and cream, rounded, manga-flavored.
5. **Vinyl:** retro browns and mustard, record-sleeve feel.
6. **Midnight:** a calm, neutral dark mode.
7. **Nightshade:** true black and vivid purple, with a soft violet glow; magenta for the wishlist. Added at the owner's request ("black and purple", decision 67).

Built in slice 7 with these fonts: Gothic uses UnifrakturMaguntia for page headings only and EB Garamond for everything else; Pop Arcade uses Bungee for headings and Rubik; Sakura uses Nunito; Vinyl uses Fraunces with Atkinson Hyperlegible; Midnight keeps Clean Shelf's fonts; Nightshade uses Bricolage Grotesque for headings and Atkinson Hyperlegible for text, with sharper corners than Clean Shelf. The exact values are in `src/looks/themes.ts`.

## 6. Effects (F12)

The effects are inspired by spotify-theme-studio:
- Buttons and cards glow or grow slightly on hover and press.
- A small confetti burst on **Mark as bought**.
- Now and then (about 1 action in 8, never twice within 8 s) a silly synthesized sound under 1.5 s. Sound only starts after the first click.
- One **Effects** switch turns all motion and sound off.

## 7. Accessibility

- Every action works by keyboard, with a visible focus ring (`--c-focus`).
- Shortcuts: `/` focuses search, `N` adds an item (these two are not built yet), `Esc` closes panels, and `Ctrl +` / `Ctrl −` zoom. What works today: [reference/keyboard-shortcuts.md](keyboard-shortcuts.md).
- Labels on every input. Images have alt text (the item's name).
- Touch targets are ≥ 44 px, and nothing relies on color alone (badges have text too).

## 8. Prototypes (after the OK)

There will be three clickable prototypes of the **Collection** and **Item** screens on laptop and phone. Each one is a different direction:
- **A "Clean Shelf":** calm, rounded cards, pill buttons.
- **B "Gothic Cabinet":** dark, sharp corners, ornate frames, glow.
- **C "Pop Arcade":** bold colors, chunky shadowed buttons, playful.

The owner picks one or mixes parts of them, and the result becomes the default theme and the component shapes.

## 9. Brand: Nevermore (decisions 104, 107 and 108)

The icon and the banners are in [brand/](brand/README.md): the approved icon in three forms (transparent, full square, maskable), the README banners for the two name candidates, and the script that makes the banners. Colours: near-black `#0f0d10`, stone grey `#4a4650`, faded bone `#cfc5b4`, dried oxblood `#5a1418`, one dim candle-orange `#d98a3a`. Heading font: Cinzel; text font: Alegreya Sans.
