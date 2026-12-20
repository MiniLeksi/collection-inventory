// The room on screen as a state layer, without React (package P6, spec M1 to M7). It holds only what is stored, and
// the "press again to go past" memory. Actions, undo, redo and reading again run one after the other in a queue, so
// two quick presses never race; each is worked out by the store on what is stored at that moment (room/editing.ts).
import { planAction, planRedo, planUndo, type Act, type Arrange, type Plan, type Said, type Saved } from './editing';
import type { RoomPart } from './parts';

/** Where the rooms are kept: the database on this device (data/roomRepo.ts), or a fake in tests. */
export interface RoomStore {
  /** The parts and undo steps stored now. */
  read(): Promise<Saved>;
  /**
   * Gives `plan` what is stored now and writes what it returns, in one go: nothing else is written in between, and a
   * failure writes nothing. Resolves to what is stored afterwards and the plan's result.
   */
  change<T>(plan: (saved: Saved) => Plan<T>): Promise<{ saved: Saved; result: T }>;
}

/** What the screen shows: opening, could not be opened, or the stored parts with what undo and redo can do. */
export type RoomView =
  | { kind: 'opening' }
  | { kind: 'broken' }
  | { kind: 'open'; parts: readonly RoomPart[]; canUndo: boolean; canRedo: boolean; say: string; failed: boolean };

/** A mark of this device's own for the names of new parts: 8 letters and digits at random (decision 146). */
export function randomMark(): string {
  return [...crypto.getRandomValues(new Uint8Array(8))].map((b) => (b % 36).toString(36)).join('');
}

export const SAVE_FAILED = 'That change could not be saved, so it was not made. Nothing was lost. Please try again.';

export class RoomSession {
  private queue: Promise<unknown> = Promise.resolve();
  private view: RoomView = { kind: 'opening' };
  private push = '';
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly store: RoomStore,
    private arrange: Arrange,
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

  /** Reads what is stored (again): on opening, after a sync, and with new collection items (`arrange`). */
  open(arrange: Arrange = this.arrange): Promise<void> {
    return this.run(async () => {
      this.arrange = arrange;
      try {
        this.show(await this.store.read(), { say: '', failed: false });
      } catch {
        this.set({ kind: 'broken' });
      }
    });
  }

  /** An action on the home as shown. Resolves to what the owner is told; refused or failed, nothing is written. */
  act(act: Act): Promise<Said> {
    return this.change((saved) => planAction(saved, { arrange: this.arrange, act, push: this.push, mark: this.mark }));
  }

  /** Takes back the last change, unless another device changed it since (then it says so). */
  undo(): Promise<Said> {
    return this.change((saved) => planUndo(saved, this.arrange));
  }

  /** Makes the change undone last again. */
  redo(): Promise<Said> {
    return this.change((saved) => planRedo(saved, this.arrange));
  }

  private change(plan: (saved: Saved) => Plan<Said>): Promise<Said> {
    return this.run(async () => {
      try {
        const { saved, result } = await this.store.change(plan);
        this.push = result.push;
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
    this.set({ kind: 'open', parts: saved.parts, canUndo: saved.steps.past.length > 0, canRedo: saved.steps.future.length > 0, say, failed });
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
