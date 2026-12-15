// A pretend Dropbox that lives in memory, for tests. It can also pretend the network failed.
import type { RemoteStore } from './remote';

export class MemoryRemote implements RemoteStore {
  private files = new Map<string, string>();
  /** Set to true to make the next write fail, like a dropped connection. */
  failNextWrite = false;

  async list(prefix: string): Promise<string[]> {
    return this.paths().filter((p) => p.startsWith(prefix));
  }

  async read(path: string): Promise<string> {
    const content = this.files.get(path);
    if (content === undefined) throw new Error(`Not found: ${path}`);
    return content;
  }

  async write(path: string, content: string): Promise<void> {
    if (this.failNextWrite) {
      this.failNextWrite = false;
      throw new Error('network down');
    }
    this.files.set(path, content);
  }

  /** All stored paths, sorted. */
  paths(): string[] {
    return [...this.files.keys()].sort();
  }
}
