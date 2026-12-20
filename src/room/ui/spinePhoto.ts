// The owner's photo of a real spine, cut to the spine's shape before it is kept (package P8, spec K7; the prototype's
// `cutSpine`): four times the spine's size, filled from the middle, and a picture wider than tall turned upright first.
import { PhotoError, shrinkImage } from '../../data/photos';

/** How many pixels of the kept picture one unit of the spine gets. */
const SHARP = 4;
const QUALITY = 0.85;

interface Cut {
  width: number;
  height: number;
  /** A quarter turn: the picture is of a spine lying down. */
  turned: boolean;
  scale: number;
}

const unreadable = () => new PhotoError('That picture could not be read.');

/** How a picture of this size fills a spine of this size. Throws when the picture has no size. */
export function spineCut(image: { width: number; height: number }, spine: { w: number; h: number }): Cut {
  if (!image.width || !image.height) throw unreadable();
  const turned = image.width > image.height;
  const [width, height] = [Math.round(spine.w * SHARP), Math.round(spine.h * SHARP)];
  const [across, down] = turned ? [image.height, image.width] : [image.width, image.height];
  return { width, height, turned, scale: Math.max(width / across, height / down) };
}

function drawn(bitmap: ImageBitmap, cut: Cut): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement('canvas'), { width: cut.width, height: cut.height });
  const pen = canvas.getContext('2d')!; // a 2d pen is always there in a browser
  pen.translate(cut.width / 2, cut.height / 2);
  if (cut.turned) pen.rotate(Math.PI / 2);
  pen.scale(cut.scale, cut.scale);
  pen.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
  return canvas;
}

/** The picture as a JPEG in the spine's shape. Throws a PhotoError when the file is not a picture. */
export async function cutSpine(file: Blob, spine: { w: number; h: number }): Promise<{ type: string; data: ArrayBuffer }> {
  if (!file.type.startsWith('image/')) throw unreadable();
  // Where the browser cannot draw pictures (the test environment), the picture is kept as photos are.
  if (typeof createImageBitmap !== 'function') return shrinkImage(file);
  const bitmap = await createImageBitmap(file).catch(() => Promise.reject(unreadable()));
  try {
    const canvas = drawn(bitmap, spineCut(bitmap, spine));
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
    if (!blob) throw unreadable();
    return { type: 'image/jpeg', data: await blob.arrayBuffer() };
  } finally {
    bitmap.close();
  }
}
