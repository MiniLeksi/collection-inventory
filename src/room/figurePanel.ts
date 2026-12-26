// What the look panel offers for a figure or a Pop, or for all that are chosen (spec FP1, FP2, FP4 and FP7 to FP10): a
// Pop in or out of its box, a figure standing or sitting, one size, another shelf, and back to how it came. A plain description like bookPanel.ts, drawn by the
// same panel (ui/WoodPanel.tsx). No React.
import { moveIt, type BookKit } from './bookPanel';
import { boxAll, percentOf, scaleAll } from './figureLooks';
import type { ChosenBooks } from './groupPanel';
import { hangBy, hangOf, sitAll } from './figureSits';
import { thingOfItem } from './itemThings';
import type { LibraryThing } from './library';
import { plainAll } from './looksTogether';
import { FIGURE_HANGS, FIGURE_SCALE } from './things';
import type { Control, Group, Panel } from './woodPanel';

export interface FigurePanelKit extends Pick<BookKit, 'name' | 'boards'> {
  /** The shape (width by height) of a photo that has been seen, by its hash. */
  ratioOf: (photo: string | undefined) => number | undefined;
  /** The share of that photo that hangs below where the figure sits, when that can be told. */
  seatOf: (photo: string | undefined) => number | undefined;
}

const everyone = ({ shelved, boxed }: ChosenBooks) => [...shelved, ...boxed];

const ONE_PHOTO = 'It shows its only photo. Give it a second photo, without the box, and out of its box it shows that one.';

/** In or out of the box, for the Pops that stand on a shelf. */
function boxes(shelved: readonly LibraryThing[]): Group[] {
  const pops = shelved.filter((t) => t.item.type === 'Funko Pop');
  if (!pops.length) return [];
  const ids = pops.map((t) => t.id);
  const its = pops.length === 1 ? 'its box' : 'their boxes';
  const option = (label: string, out: boolean) => ({ label, pressed: pops.every((t) => !!t.spot.view === out), act: () => boxAll({ ids, out }) });
  const controls: Control[] = [{ kind: 'pressed', key: 'box', label: `In or out of ${its}`, options: [option(`In ${its}`, false), option(`Out of ${its}`, true)] }];
  const [pop] = pops;
  if (pops.length === 1 && pop!.spot.view && pop!.item.photos?.length === 1) controls.push({ kind: 'note', key: 'photo', text: ONE_PHOTO });
  return [{ key: 'box', controls }];
}

const NO_EDGE = 'On the floor there is no edge to sit on, so it stands there.';

/** Standing or on the edge, for the figures; how far it hangs down, for one that sits. */
function seat(chosen: ChosenBooks, { ratioOf, seatOf }: FigurePanelKit): Group[] {
  const figures = everyone(chosen).filter((t) => t.item.type === 'Figure');
  const [one] = figures;
  if (!one) return [];
  const [alone, hangs, bases] = [figures.length === 1, hangOf(one.look), basesOf(figures)];
  const photos = new Map(figures.map((t) => [t.id, t.item.photos?.[0]]));
  const kit = { ids: [...photos.keys()], bases, ratioOf: (id: string) => ratioOf(photos.get(id)), seatOf: (id: string) => seatOf(photos.get(id)) };
  const option = (label: string, sits: boolean) => ({ label, pressed: figures.every((t) => !!t.look?.sit === sits), act: () => sitAll({ ...kit, sits }) });
  const controls: Control[] = [{ kind: 'pressed', key: 'sit', label: 'Standing or sitting', options: [option(alone ? 'Stands' : 'Stand', false), option(alone ? 'Sits on the edge' : 'Sit on the edge', true)] }];
  if (alone && hangs) controls.push({ kind: 'range', key: 'hangs', label: 'How far it hangs down', value: hangs, ...FIGURE_HANGS, words: (v) => `${v}%`, act: (percent) => hangBy({ id: one.id, percent, bases }) });
  if (alone && hangs && one.spot.on === 'floor') controls.push({ kind: 'note', key: 'floor', text: NO_EDGE });
  return [{ key: 'sit', controls }];
}

function size(chosen: ChosenBooks, { ratioOf }: FigurePanelKit): Control {
  const all = everyone(chosen);
  const photos = new Map(all.map((t) => [t.id, t.item.photos?.[0]]));
  const value = percentOf(chosen.last.look);
  const mixed = all.some((t) => percentOf(t.look) !== value);
  const words = (v: number) => (mixed && v === value ? 'Not all the same' : `${v}%`);
  const kit = { ids: [...photos.keys()], bases: basesOf(all), ratioOf: (id: string) => ratioOf(photos.get(id)) };
  return { kind: 'range', key: 'k', label: 'Size', value, ...FIGURE_SCALE, words, act: (percent) => scaleAll({ ...kit, percent }) };
}

const basesOf = (all: readonly LibraryThing[]) => new Map(all.map((t) => [t.id, thingOfItem(t.item)]));

/** The panel of one figure or Pop, or of all that are chosen. */
export function figurePanel(chosen: ChosenBooks, kit: FigurePanelKit): Pick<Panel, 'title' | 'lines' | 'groups'> {
  const all = everyone(chosen);
  const [one] = all.length === 1 ? chosen.shelved : [];
  const plain: Control = { kind: 'button', key: 'plain', label: one ? 'Back to how it came' : 'Back to how they came', act: () => plainAll({ ids: all.map((t) => t.id), bases: basesOf(all) }) };
  const changed = all.some((t) => t.look && Object.keys(t.look).length);
  const more = [...(one ? [moveIt(one, kit.boards)] : []), ...(changed ? [plain] : [])];
  const wish = one && !one.owned ? ['It is on your wishlist, so it stays pale until you own it.'] : [];
  return {
    title: one ? kit.name : `${all.length} chosen`,
    lines: one ? [`${one.board}.`, ...wish] : ['What you change here changes all of them.'],
    groups: [...boxes(chosen.shelved), ...seat(chosen, kit), { key: 'size', controls: [size(chosen, kit)] }, ...(more.length ? [{ key: 'more', controls: more }] : [])],
  };
}
