// What is known of each photo that was drawn since the app was opened, by its hash: its shape (width by height), which a
// figure takes when its size is changed (spec FP3), and where the figure in it sits (spec FP9). By the time either is
// asked for, the picture was on the screen. The seat takes looking through the picture, so it is only looked for when a
// figure is made to sit.
import { seatIn } from '../sitting';

const shapes = new Map<string, number>();
const seats = new Map<string, number | undefined>();
/** The pictures themselves, let go of when the page no longer shows them. */
const pictures = new Map<string, WeakRef<HTMLImageElement>>();

export function learnPicture(hash: string, img: HTMLImageElement): void {
  shapes.set(hash, img.naturalWidth / img.naturalHeight);
  pictures.set(hash, new WeakRef(img));
}

export const shapeOf = (hash: string | undefined): number | undefined => (hash ? shapes.get(hash) : undefined);

/** The picture is looked at this small: enough to tell a lap from a leg. */
const [WIDE, HIGH] = [64, 100];
/** Fainter than this it is background or a soft edge. */
const SOLID = 64;

/** How much of each row of the picture is solid, top to bottom. */
function rowsOf(img: HTMLImageElement): number[] {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDE, HIGH];
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen) return [];
  pen.drawImage(img, 0, 0, WIDE, HIGH);
  const { data } = pen.getImageData(0, 0, WIDE, HIGH);
  const solid = (row: number) => (_: unknown, x: number) => (data[(row * WIDE + x) * 4 + 3]! >= SOLID ? 1 : 0);
  return Array.from({ length: HIGH }, (_, row) => Array.from({ length: WIDE }, solid(row)).reduce<number>((n, one) => n + one, 0));
}

/** The share of the picture that hangs below where the figure sits; undefined when that cannot be told. */
export function seatOf(hash: string | undefined): number | undefined {
  const img = hash ? pictures.get(hash)?.deref() : undefined;
  if (hash && img && !seats.has(hash)) seats.set(hash, seatIn(rowsOf(img)));
  return hash ? seats.get(hash) : undefined;
}
