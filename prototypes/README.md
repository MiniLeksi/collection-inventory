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
