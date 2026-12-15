// What sync needs from online storage: list, read and write files by path: text for changes, bytes for photos.
// The real one is the owner's Dropbox App Folder (dropboxRemote.ts, ADR 0005); tests use MemoryRemote.
// Keeping it this small means swapping the storage never touches the merge logic.

export interface RemoteStore {
  /** Every file path that starts with `prefix`, for example "changes/". */
  list(prefix: string): Promise<string[]>;
  read(path: string): Promise<string>;
  /** Creates the file. Sync never writes the same path twice, and each device writes only its own folder. */
  write(path: string, content: string): Promise<void>;
  readBytes(path: string): Promise<ArrayBuffer>;
  /** Writes a photo. The same path always holds the same bytes (the name is their hash), so writing twice is harmless. */
  writeBytes(path: string, data: ArrayBuffer): Promise<void>;
}
