// Hands a finished file to the owner (decision 48): on the phone the share sheet (Save to Files, iCloud Drive,
// AirDrop), on the laptop a normal download.
export type SaveResult = 'shared' | 'downloaded' | 'cancelled';
export type SaveFile = (blob: Blob, name: string) => Promise<SaveResult>;

export const saveFile: SaveFile = async (blob, name) => {
  const file = new File([blob], name, { type: blob.type });
  const touch = window.matchMedia?.('(pointer: coarse)')?.matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return 'shared';
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'cancelled';
      // Sharing failed for another reason: fall back to a download below.
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'downloaded';
};
