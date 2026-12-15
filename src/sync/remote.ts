// What sync needs from online storage: list, read and write small text files by path.
// The real one will be the owner's Dropbox App Folder (slice 3b, ADR 0005); tests use MemoryRemote.
// Keeping it this small means swapping the storage never touches the merge logic.

export interface RemoteStore {
  /** Every file path that starts with `prefix`, for example "changes/". */
  list(prefix: string): Promise<string[]>;
  read(path: string): Promise<string>;
  /** Creates the file. Sync never writes the same path twice, and each device writes only its own folder. */
  write(path: string, content: string): Promise<void>;
}
