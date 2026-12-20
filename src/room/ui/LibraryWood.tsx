// The Library's carpentry on screen (package P7a, spec W1 to W12), joined to the room: choosing the wood by pressing
// it or by Tab, its keys, and the Carpentry panel beside the room. Every change goes through the same session as the
// books' (room/session.ts), so it is saved, undone and kept safe the same way.
import { useMemo, type FocusEvent, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import type { Item } from '../../domain/item';
import { panelFor } from '../bookcasePanel';
import type { Library } from '../library';
import type { RoomSession } from '../session';
import type { WoodRef } from '../woodPanel';
import type { Question } from './RoomQuestion';
import { middleOfView } from './RoomStage';
import { useShowMade, useWoodKeys, useWoodWork } from './useWoodWork';
import { woodAt } from './WoodButtons';
import { WoodPanel } from './WoodPanel';
import type { RoomName } from '../wall';

interface Kit {
  session: RoomSession;
  items: readonly Item[];
  room: RoomName;
  ask: (q: Question) => Promise<boolean>;
  dragging: () => boolean;
}

/** The bookcase a choice of wood is in, if any: its plate is shown as chosen. */
export const bookcaseChosen = (ref: WoodRef | null): string | undefined =>
  ref?.kind === 'bookcase' ? ref.id : ref?.kind === 'row' || ref?.kind === 'divider' ? ref.bookcase : undefined;

/** The carpentry's state, keys and choosing, for the Library. */
export function useCarpentry(root: RefObject<HTMLDivElement | null>, { session, items, room, ask, dragging }: Kit) {
  const work = useWoodWork({ session, items, room, ask });
  useShowMade(root, work.toShowRef);
  const onKey = useWoodKeys(work.run, dragging);
  const { wood, setWood } = work;
  /** Pressing a plate or a wall shelf, or Tab reaching it, chooses it (and opens the panel for it). */
  const chooseFrom = (e: FocusEvent | PointerEvent) => {
    const at = woodAt(e.target);
    if (at && !(wood?.kind === at.kind && 'id' in wood && wood.id === at.id)) setWood(at);
  };
  const toggle = () => setWood(wood ? null : { kind: 'wall' });
  /** Esc closes the panel, wherever the focus is in the Library (the focus stays where it is). */
  const onAnyKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'Escape' || !wood) return onKey(e);
    setWood(null);
    return true;
  };
  return { ...work, onKey: onAnyKey, chooseFrom, toggle };
}

interface PanelProps {
  root: RefObject<HTMLDivElement | null>;
  library: Library;
  carpentry: ReturnType<typeof useCarpentry>;
}

/** The Carpentry panel for the chosen wood, beside the room; nothing while none is chosen. */
export function Carpentry({ root, library, carpentry }: PanelProps) {
  const { wood, wish, run, setWood } = carpentry;
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of library.things) m.set(t.boardId, (m.get(t.boardId) ?? 0) + 1);
    return m;
  }, [library.things]);
  if (!wood) return null;
  const kit = { thingsOn: (board: string) => counts.get(board) ?? 0, middle: () => middleOfView(root.current?.querySelector<HTMLElement>('.room')), wish };
  const close = () => {
    setWood(null);
    root.current?.querySelector<HTMLElement>('[data-carpentry]')?.focus();
  };
  return <WoodPanel panel={panelFor(library.wall, wood, kit)} shown={Object.values(wood).join(':')} run={run} choose={setWood} onClose={close} />;
}
