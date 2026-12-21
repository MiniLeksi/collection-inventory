// A picture file made ready to hang (package P13b part 4, spec DP1, DP2 and DP6): made small on this device, and for
// a sticker cut along its shape. A file the browser cannot open throws a PhotoError, which the screen says in words.
import { PhotoError } from '../../data/photos';
import { cutOut } from '../cutout';
import type { PictureUse } from '../ownPictures';

export interface ReadPicture {
  type: string;
  data: ArrayBuffer;
  /** Width over height, after cutting. */
  ratio: number;
}

/** The longest side kept, by use. */
const LONGEST: Record<PictureUse, number> = { poster: 640, sticker: 480 };
const UNREADABLE = "This picture can't be read here. Try a JPG or PNG picture.";

async function opened(file: Blob): Promise<ImageBitmap> {
  if (typeof createImageBitmap !== 'function') throw new PhotoError(UNREADABLE);
  try {
    return await createImageBitmap(file);
  } catch {
    throw new PhotoError(UNREADABLE);
  }
}

function canvasOf(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new PhotoError(UNREADABLE);
  return [canvas, context];
}

/** The sticker's shape: the background taken away, the empty room around cut off. */
function cutAlong(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D): HTMLCanvasElement {
  const px = context.getImageData(0, 0, canvas.width, canvas.height);
  const kept = new Uint8ClampedArray(px.data);
  const r = cutOut(px);
  if (r.gone) px.data.set(kept);
  context.putImageData(px, 0, 0);
  const [cut, into] = canvasOf(r.w, r.h);
  into.drawImage(canvas, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
  return cut;
}

const blobOf = (canvas: HTMLCanvasElement, type: string, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

export async function readPicture(file: Blob, use: PictureUse): Promise<ReadPicture> {
  const bitmap = await opened(file);
  const scale = Math.min(1, LONGEST[use] / Math.max(bitmap.width, bitmap.height));
  const [canvas, context] = canvasOf(bitmap.width * scale, bitmap.height * scale);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const made = use === 'sticker' ? cutAlong(canvas, context) : canvas;
  const jpeg = use === 'poster' && /jpe?g$/.test(file.type);
  const blob = await blobOf(made, jpeg ? 'image/jpeg' : 'image/webp', jpeg ? 0.86 : 0.9);
  if (!blob) throw new PhotoError(UNREADABLE);
  return { type: blob.type || 'image/webp', data: await blob.arrayBuffer(), ratio: made.width / made.height };
}
