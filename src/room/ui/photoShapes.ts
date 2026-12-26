// The shape (width by height) of each photo that was drawn since the app was opened, by its hash (spec FP3): a figure
// takes the room of its picture when its size is changed, and by then its picture was on the screen.
const shapes = new Map<string, number>();

export const learnShape = (hash: string, ratio: number): void => void shapes.set(hash, ratio);

export const shapeOf = (hash: string | undefined): number | undefined => (hash ? shapes.get(hash) : undefined);
