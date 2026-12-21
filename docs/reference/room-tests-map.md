# Where the prototype's room tests went

The approved prototype has three test files of its own for the rooms: `prototypes/round-4/unit.mjs`, `unit-cases.mjs` and `unit-rooms.mjs`. The plan (P4b) says every case in them becomes a test. This page shows where each one is.

## How the rules are proven here

Most of the prototype's cases are random runs that check what must always be true: nothing floats, nothing overlaps, nothing is lost. P4b does something stronger for the rules. Each `*.reference.test.ts` in `src/room/` loads the prototype itself, makes the same change on both sides, and checks that the room and the sentence come out exactly the same, step by step.

The always-true checks over all actions together are package P4c ("the promises", spec R1 to R10): `promises.test.ts`, `edges.test.ts` and the checker in `reference/promises.ts`. Cases about screens, search or other rooms belong to the package that builds those.

## unit.mjs

| Case in the prototype | Where it is now |
|---|---|
| Random moves and poses, books straightened, things carried on top | `placing.reference.test.ts`, `actions.reference.test.ts` (P4b stage 2) |
| Search answers, the phone's look-only screen | Not room rules: search and the phone screen packages |
| The chest pile dragged, its top book dragged off | `placing.reference.test.ts` (drops) |
| Where a carried thing would land while dragging (`begin`, `spots`, `track` in `drag.js`) | `aim.reference.test.ts` (P6 stage 2): the prototype's own code against `src/room/aim.ts` on thousands of points |
| A potion on a pile, every book under it taken away seven ways | `support.reference.test.ts`, `actions.reference.test.ts` |
| The outline shows where it lands; no place: drawn faint and sent back | P6 (moving things on screen) |
| Sizes at random, the limit, refused | `size.reference.test.ts` (stage 3) |
| Roman numerals on spines | P5a (drawing spines) |
| Books lying across books, and changes around them | `support.reference.test.ts`, `size.reference.test.ts` |
| Small steps, past a neighbour on the second press | `actions.reference.test.ts` (nudge) |
| The wall at random: posters | P13a: `decorating.reference.test.ts` (posters, webs, spiders and stickers hung up, dragged, stepped, sized, turned, tilted and put away, with carpentry and things moved in between; dragged all over both walls; a full wall; a sticker at the edges of every jar, Pop box and board; the edges and where each sticker lies agree after every step). Nothing floating: `promises.test.ts` (`reference/wallPromises.ts`). The carpentry tests (`rows`, `along`, `look`, `home`) now keep the prototype's webs and stickers, so webs going along and stickers coming loose are compared too |
| Nine rows at four screen sizes | P5 (the room view) |
| Calm mode and dust | P13 (atmosphere) |
| Dividers through one row or all; books slide only after asking | `rows.reference.test.ts` (stage 4a) |
| A wall shelf at random | `along.reference.test.ts` (stage 4b) |
| Wood at random | `rows.reference.test.ts` |

## unit-cases.mjs

| Case in the prototype | Where it is now |
|---|---|
| Rows: a new one anywhere, any one out | `rows.reference.test.ts` |
| A bookcase along the wall, past others, trading places; a gap stays until Compact | `along.reference.test.ts` |
| The order in the box, deleting with a question | P9: `unpacking.test.ts`, `session.box.test.ts`, `ui/BoxPanel.test.tsx`, `e2e/p9-box.spec.ts` |
| "I don't have it" keeps the place | Kept places: `actions.reference.test.ts` (they never go in the box); the owned or wanted status is the item's own data |
| Request 70: things stand in front of the wall and do not stop a poster | P13a: `hangings.ts` keeps things out of what stops a poster; checked by `decorating.reference.test.ts` (posters sized and dragged behind figures) |
| The Choir and its box | P11a: `wheelTurn.test.ts` (the two in front, all 50 reachable, turning to one the short way), `choir.test.ts` (the order, one place on or back, off the wheel and back on, with undo), `ui/ChoirRoom.test.tsx`, `e2e/p11a-choir.spec.ts`. P11b: `choirOrder.test.ts` (to a place, one undo for a run, own photos, I don't have it and what another device changed). Searching in the Choir: P12 |
| The third room, Summoning (`unit-save.mjs`) | P12: `summoning.test.ts` (exactly what was found, books by volume, figures on their own shelf, what you have, where it stands), `ui/SummoningRoom.test.tsx` (empty every visit, the kept search and Clear), e2e `p12-summoning.spec.ts` (nothing covers anything, fits the screen). The prototype's own matcher and bookcase sizing were replaced (decisions 177 and 178), so its placement checks have no like-for-like test |
| At random | `rows.reference.test.ts`, `along.reference.test.ts`, `look.reference.test.ts` |

## unit-rooms.mjs

| Case in the prototype | Where it is now |
|---|---|
| The rooms start with no mistake | `reference/promises.test.ts` (the checker finds nothing wrong in either approved room, and finds each of 28 mistakes planted on purpose) |
| A kept place lights up when found, can be kept again, is never packed | `actions.reference.test.ts`; "found it" is the item's status |
| Poses: another picture, the same spot, or a clear no | `actions.reference.test.ts` (pose) |
| Through the door, carrying things over | `home.reference.test.ts` (stage 4c) |
| Search hops to the other room; undo across rooms | Search package; undo: `history.test.ts` and the random lists in `promises.test.ts` (walking and carrying are among the actions undone); the buttons are P6 |
| Every look of every bookcase; a new plinth takes the big figure | `look.reference.test.ts`, `along.reference.test.ts` |
| Own photos lose their background | The picture packages (P1) |
| What each kind of thing is found by | Search package |
| Room for 150 figures | `edges.test.ts` (2,000 books in one room and the box, checked and saved quickly); drawing speed is P5b |
| Everything at random in both rooms | `promises.test.ts` (every action, undo, redo and saving, in both rooms) |
