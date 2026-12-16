# Brand: icon and banners

Approved by Stefan on 2026-12-17 (decisions 104 and 107). The real app still uses `public/icon.svg` until the icon slice is built.

## The icon

A stone pointed arch with an oxblood back. Inside, an action figure stands on a plinth on top of stacked books, with a CD leaning on them: books, figures and music in one sign. Matte, woodcut-like, readable at 16 by 16 pixels.

| File | Use |
|---|---|
| `icon-transparent.png` | The symbol alone, with a see-through background: browser tab, README, anywhere on light or dark |
| `icon-filled-1024.png` | Full square on near-black: iPhone Home Screen (iOS rounds the corners itself), Windows, the web app |
| `icon-maskable-1024.png` | The same with a smaller symbol, all of it inside the middle 80% circle, for phones that crop icons round |

The sizes the app needs (16, 32, 180, 192, 512) are made from these when the icon goes into the app, never redrawn.

How it was made: ChatGPT, from a prompt that explained the app (no names or personal details), in two rounds. Round two asked for darker, matte, less gold, and filled plus transparent versions; then the raven in concept 3 became an action figure and a CD was added. The four darker concepts are kept for the record: `concepts-dark-filled.webp`, `concepts-dark-transparent.webp`, and the chosen pair `concept-chosen-pair.webp`.

## The banners

`banner-nevermore.png` and `banner-reliquary.png`, 1600 by 400, for the top of the GitHub README once the owner picks the name. Each has the icon, the name in Cinzel over an oxblood line, a tagline in Alegreya Sans and "Manga · Books · CDs · Figures".

To change the name or tagline, edit the last lines of `make-banner.py` and run it (Python with Pillow; the two fonts are free from Google Fonts):

```bash
python3 make-banner.py FONTS_FOLDER icon-transparent.png .
```

`FONTS_FOLDER` holds `Cinzel.ttf`, `AlegreyaSans-MediumItalic.ttf` and `AlegreyaSans-Medium.ttf`.

## Colours

Near-black `#0f0d10`, stone grey `#4a4650`, faded bone `#cfc5b4`, dried oxblood `#5a1418`, and one dim candle-orange `#d98a3a`.
