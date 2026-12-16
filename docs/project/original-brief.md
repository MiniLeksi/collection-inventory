# Collection Inventory App: Spec (AI-DLC light)

You are building this app with me, **spec first**. Read the whole file, then start with step 1 of the workflow (section 7).

---

## 1. Idea

I collect physical media such as manga, CDs and figurines. I want an app where I can keep an inventory of the things I already have, so I don't buy the same thing twice.

---

## 2. What each item stores

**Common to all items**

| Field | Required | Notes |
|---|---|---|
| Photos | Optional | One or more images |
| Name | Mandatory | One item can have several names (different spellings), so it is easy to find |
| Author | Mandatory | |

**Per item type**

| Type | Fields |
|---|---|
| Manga | Cover photo, series name, author, genre, publisher, year |
| CD | Album cover photo, artist, name, genre, year |
| Figure | Photo, character name, series, publisher |
| Funko Pop | Photo, name, series, number |
| Book | Photo, name, author, publisher, genre |

**How items relate**

- Manga, figures and Funko Pops can belong to the same series or anime, so they need an association (maybe a dedicated field).
- CDs and books don't relate to other items.

---

## 3. Features

Give each feature one check: *Given {{start}}, when {{action}}, then {{result}}.*

### Inventory

- **F1. Create, edit, delete:** I can add new records, edit existing ones and delete them.
- **F2. Photos:** I can upload one or more images when creating an item, and remove a single image if I made a mistake.
- **F3. Lists:** one page lists everything, and subpages show one item type each (manga, CDs and so on).

### Finding things

- **F4. Filters:** on a list, I can filter by a specific attribute.
- **F5. Forgiving search:** search matches at about 80% similarity once the text gets longer, so it finds the right item even when I misspell it.
- **F6. Instant results:** search runs while I type. I don't have to click a button.
- **F7. Superselection:** one click on a series, for example "Jujutsu Kaisen", shows all its manga, figures and Funko Pops together. For now it covers only these three types.

### Settings

- **F8. Zoom:** zoom in and out (+ and -).
- **F9. Themes:** switch the design between templates. Build me some themed ones, including gothic and others.
- **F10. Background:** set my own background image.
- **F11. Font:** change the font of the text.
- **F12. Effects:** effects such as growing or glowing buttons, with an option to turn these easter eggs off. See my other GitHub app for inspiration.

### Size

There will be fewer than 1000 records, so don't over-optimize.

---

## 4. Design

- Always include empty, loading and error states, readable contrast and keyboard access.
- Set colors, fonts and spacing once as design tokens and reuse them everywhere.
- Once the idea and the plans are right, build me prototypes with different ideas (colors, styles, button shapes and so on) so I can pick what I like.

---

## 5. Tech requirements

- **Main platform:** a Windows desktop app.
- **Nice to have, not mandatory:** it also works on my iPhone.
- **Research the approaches first:**
  - hosted from my laptop as a server that I open in the browser,
  - two separate apps that sync their databases when both are running,
  - or something different.
- You may install software on my machine if necessary.

---

## 6. Your role

- You own each feature end to end: the implementation, the full tests and the style.
- If I need to test something, tell me instead of blindly accepting the design.
- I don't have a tech background. Don't ask me tech questions such as which stack or framework to pick. Research them and decide on your own.
- Use my skills for professional development.

---

## 7. Workflow

### Step 1: Brainstorm

Before the spec, give me:

- Three different directions: the simplest one, the most useful one and a surprising one.
- For each: the core feature, what makes it good, and what could go wrong.
- Your pick, with the reason. I choose one or mix them.

Then ask up to 5 questions, each with a recommended answer. **Wait for me.**

### Step 2: Spec and prototypes

- Write `docs/spec.md` (intents, features, checks, tech, restrictions) and `docs/design.md` (screens, flow, tokens), one or two pages each. **Wait for my OK.**
- Then build the prototypes from section 4 so I can pick one.

### Step 3: Build

One feature at a time, starting with the thinnest version that works from start to end. Test and run it before the next one.

### Step 4: Finish

Test the whole app, write a short README with how to run it, and list what is missing.

---

## 8. Development rules

- If something is unclear, ask. If it is minor, choose, and mark it ASSUMPTION.
- If the plan changes, update the spec first, then the code.
- If you find a bug, write regression tests: red, green, red, green.
- Say done only after you ran it, and show me the result.

---

## 9. Documentation and records

- Write documentation automatically, not on demand.
- Keep records of everything important for future sessions: explanations, how-tos, tutorials, references and the standards we accepted.
- Record tradeoffs in ADR format, one decision per file.
- Log each important choice and its reason as one line in `docs/decisions.md`.
- When I ask a question or want something for the app, log it so it doesn't get lost.
- bUILD THE documentation like readme claude.md independetly and progresively. claude.ms is router not blob - it points to files with instructions and standarts

---

## 10. Git and commits

- First, create a public GitHub repo for me.
- Commit and push on your own.
- **Every commit must credit Stefan Marinkov as co-author.** End every commit message with this exact line, with an empty line above it:

```text
Co-authored-by: Stefan Marinkov <85111694+StefanMarinkov05@users.noreply.github.com>
```

Use this command so the line is never forgotten:

```bash
git commit -m "Your message" --trailer "Co-authored-by: Stefan Marinkov <85111694+StefanMarinkov05@users.noreply.github.com>"
```

- This applies to every commit, including the first one, fixes, documentation, merge and squash commits, and commits made by subagents.
- Before each push, check that no new commit is missing the line.
- Copy this rule into the project's `CLAUDE.md` when you create the repo, so future sessions follow it too.

---

**Start with step 1 of the workflow now. Write no code yet.**
