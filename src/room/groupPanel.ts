// What the look panel offers for all the chosen books at once (spec K13 to K16, decision 202): how they stand, one
// thickness, one height, two colours, and back to how they came. What is about one book (its words, number, tilt, photo)
// is in bookPanel.ts. A plain description like woodPanel.ts, drawn by the same panel. No React.
import { hasBookLook, POSES } from './bookPanel';
import { thingOfItem } from './itemThings';
import type { Library, LibraryThing } from './library';
import { flipAll, paintAll, plainAll, poseAll, resizeAll } from './looksTogether';
import { SIZE_LIMITS } from './things';
import type { Control, Group, Panel } from './woodPanel';

/**
 * Those chosen whose look can be changed together, in the order they were chosen, and how many others are chosen with
 * them: the books, or with no book among them the figures and Pops (spec FP7).
 */
export interface ChosenBooks {
  shelved: readonly LibraryThing[];
  boxed: readonly LibraryThing[];
  /** The one chosen last: the sliders and colours show its own. */
  last: LibraryThing;
  others: number;
}

export function chosenBooks(library: Library | null, ids: ReadonlySet<string>): ChosenBooks | null {
  if (!library || !ids.size) return null;
  const order = new Map([...ids].map((id, i) => [id, i]));
  const books = [...library.things, ...library.box].some((t) => order.has(t.id) && hasBookLook(t));
  const chosen = (things: readonly LibraryThing[]) => things.filter((t) => order.has(t.id) && hasBookLook(t) === books).toSorted((p, q) => order.get(p.id)! - order.get(q.id)!);
  const [shelved, boxed] = [chosen(library.things), chosen(library.box)];
  const all = [...shelved, ...boxed];
  if (!all.length) return null;
  return { shelved, boxed, last: all.reduce((p, q) => (order.get(q.id)! > order.get(p.id)! ? q : p)), others: ids.size - all.length };
}

const every = ({ shelved, boxed }: ChosenBooks) => [...shelved, ...boxed];

function standing({ shelved }: ChosenBooks): Group[] {
  if (!shelved.length) return [];
  const ids = shelved.map((t) => t.id);
  const over = shelved.every((t) => t.spot.flipped);
  return [
    {
      key: 'stand',
      controls: [
        { kind: 'pressed', key: 'pose', label: 'How they stand', three: true, options: POSES.map(([pose, label]) => ({ label, pressed: shelved.every((t) => t.spot.pose === pose), act: () => poseAll({ ids, pose }) })) },
        { kind: 'button', key: 'flip', label: over ? 'Turn them the right way up' : 'Turn them upside down', act: () => flipAll({ ids }) },
      ],
    },
  ];
}

function sizes(chosen: ChosenBooks): Group {
  const all = every(chosen);
  const ids = all.map((t) => t.id);
  const base = thingOfItem(chosen.last.item);
  const range = (key: 'w' | 'h', label: string): Control => {
    const [min, max] = SIZE_LIMITS[key];
    const value = Math.round(chosen.last.size[key]);
    const mixed = all.some((t) => Math.round(t.size[key]) !== value);
    const words = (v: number) => (mixed && v === value ? 'Not all the same' : `${Math.round((100 * v) / base[key])}%`);
    return { kind: 'range', key, label, value, min, max, words, act: (want) => resizeAll({ ids, key, want }) };
  };
  const covers = !chosen.boxed.length && chosen.shelved.every((t) => t.spot.pose === 'face');
  if (!covers) return { key: 'size', controls: [range('w', 'Thickness'), range('h', 'Height')] };
  return { key: 'size', controls: [range('h', 'Height'), { kind: 'note', key: 'cover', text: 'They stand cover out now. Turn them upright to change their thickness.' }] };
}

function rest(all: readonly LibraryThing[]): Control[] {
  const ids = all.map((t) => t.id);
  const own = all.some((t) => t.look && Object.keys(t.look).length);
  const bases = new Map(all.map((t) => [t.id, thingOfItem(t.item)]));
  return [
    ...(own ? [{ kind: 'button', key: 'plain', label: 'Back to how they came', act: () => plainAll({ ids, bases }) } as const] : []),
    { kind: 'note', key: 'one', text: 'Words, number, tilt and spine photo are changed one book at a time.' },
  ];
}

/** The panel of all that are chosen. */
export function groupPanel(chosen: ChosenBooks): Pick<Panel, 'title' | 'lines' | 'groups'> {
  const { others, last } = chosen;
  const all = every(chosen);
  const ids = all.map((t) => t.id);
  const kept = others === 1 ? 'The figure or Pop you chose keeps its own look.' : `The ${others} figures and Pops you chose keep their own look.`;
  const colours: Control = { kind: 'colours', key: 'colours', colour: last.spine.colour, ink: last.spine.ink, act: (change) => paintAll({ ids, change }) };
  return {
    title: `${all.length + others} chosen`,
    lines: ['What you change here changes all of them.', ...(others ? [kept] : [])],
    groups: [...standing(chosen), sizes(chosen), { key: 'colours', controls: [colours] }, { key: 'more', controls: rest(all) }],
  };
}
