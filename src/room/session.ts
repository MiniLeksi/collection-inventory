// The room on screen as a state layer, without React (package P6, spec M1 to M7). It holds only what is stored, the
// "press again to go past" memory, and what it has itself deleted from the collection or brought back since the screen
// last read the items (package P9). Actions, undo, redo and reading again run one after the other in a queue, so
// two quick presses never race; each is worked out by the store on what is stored at that moment (room/editing.ts).
import type { Item } from '../domain/item';
import { planAction, planRedo, planUndo, type Act, type Arrange, type Plan, type Said, type Saved } from './editing';
import type { RoomPart } from './parts';

/** Items the rooms have deleted (null) or brought back since the screen last read the collection. */
export type OwnItems = ReadonlyMap<string, Item | null>;

/** The home as saved and as shown, from the stored parts and the screen's items with the rooms' own changes to them. */
type Arranging = (parts: readonly RoomPart[], own?: OwnItems) => ReturnType<Arrange>;

/** Where the rooms are kept: the database on this device (data/roomRepo.ts), or a fake in tests. */
export interface RoomStore {
  /** The parts and undo steps stored now. */
  read(): Promise<Saved>;
  /**
   * Gives `plan` what is stored now and writes what it returns, in one go: nothing else is written in between, and a
   * failure writes nothing. Resolves to what is stored afterwards, the plan's result, and what became of the items it
   * wrote. `wanted` are items the plan needs to read.
   */
  change<T>(plan: (saved: Saved) => Plan<T>, wanted?: readonly string[]): Promise<{ saved: Saved; result: T; written?: OwnItems }>;
}

/** What the screen shows: opening, could not be opened, or the stored parts with what undo and redo can do. */
export type RoomView =
  | { kind: 'opening' }
  | { kind: 'broken' }
  | { kind: 'open'; parts: readonly RoomPart[]; canUndo: boolean; canRedo: boolean; say: string; failed: boolean; own?: OwnItems };

/** A mark of this device's own for the names of new parts: 8 letters and digits at random (decision 146). */
export function randomMark(): string {
  return [...crypto.getRandomValues(new Uint8Array(8))].map((b) => (b % 36).toString(36)).join('');
}

export const SAVE_FAILED = 'That change could not be saved, so it was not made. Nothing was lost. Please try again.';

export class RoomSession {
  private queue: Promise<unknown> = Promise.resolve();
  private view: RoomView = { kind: 'opening' };
  private push = '';
  private own: OwnItems | undefined;
  private readonly listeners = new Set<() => void>();
  /** The names of new parts handed out since this session began. */
  private readonly given = new Set<string>();

  constructor(
    private readonly store: RoomStore,
    private arrange: Arranging,
    /** This session's mark in the names of new parts; random unless a test gives one. */
    private readonly mark: string = randomMark(),
  ) {}

  /** The view now; a new value after every change, so React can tell. */
  get current(): RoomView {
    return this.view;
  }

  /** Calls `listener` after every change of the view; returns the way to stop. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /**
   * Reads what is stored (again): on opening, after a sync, and with new collection items (`arrange`). After the rooms
   * deleted an item or brought one back the items are read for that, so what was said of it stays.
   */
  open(arrange: Arranging = this.arrange): Promise<void> {
    return this.run(async () => {
      const told = this.own && this.view.kind === 'open' ? this.view : { say: '', failed: false };
      this.arrange = arrange;
      this.own = undefined; // the items are read again, with whatever the rooms did to them
      try {
        this.show(await this.store.read(), { say: told.say, failed: told.failed });
      } catch {
        this.set({ kind: 'broken' });
      }
    });
  }

  /** The home as the screen shows it now. */
  private readonly arranged: Arrange = (parts) => this.arrange(parts, this.own);

  /**
   * An action on the home as shown. Resolves to what the owner is told; refused or failed, nothing is written.
   * `items` are the items it may delete.
   */
  act(act: Act, { items }: { items?: readonly string[] } = {}): Promise<Said> {
    return this.change((saved) => planAction(saved, { arrange: this.arranged, act, push: this.push, mark: this.mark, given: this.given }), items);
  }

  /** Takes back the last change, unless another device changed it since (then it says so). */
  undo(): Promise<Said> {
    return this.change((saved) => planUndo(saved, this.arranged));
  }

  /** Makes the change undone last again. */
  redo(): Promise<Said> {
    return this.change((saved) => planRedo(saved, this.arranged));
  }

  private change(plan: (saved: Saved) => Plan<Said>, wanted?: readonly string[]): Promise<Said> {
    return this.run(async () => {
      try {
        const { saved, result, written } = await this.store.change(plan, wanted);
        this.push = result.push;
        if (written?.size) this.own = new Map([...(this.own ?? []), ...written]);
        this.show(saved, { say: result.say, failed: false });
        return result;
      } catch {
        await this.showStored();
        return { say: SAVE_FAILED, changed: false, push: this.push };
      }
    });
  }

  /** After a failure: what is stored is shown again, with the failure said. If it cannot be read either, what was shown stays. */
  private async showStored(): Promise<void> {
    const shown = this.view;
    try {
      this.show(await this.store.read(), { say: SAVE_FAILED, failed: true });
    } catch {
      if (shown.kind === 'open') this.set({ ...shown, say: SAVE_FAILED, failed: true });
    }
  }

  private show(saved: Saved, { say, failed }: { say: string; failed: boolean }): void {
    const own = this.own ? { own: this.own } : {};
    this.set({ kind: 'open', parts: saved.parts, canUndo: saved.steps.past.length > 0, canRedo: saved.steps.future.length > 0, say, failed, ...own });
  }

  private set(view: RoomView): void {
    this.view = view;
    for (const listener of this.listeners) listener();
  }

  /** One job after another; a job that fails does not stop the ones after it. */
  private run<T>(job: () => Promise<T>): Promise<T> {
    const next = this.queue.then(job, job);
    this.queue = next.catch(() => undefined);
    return next;
  }
}
