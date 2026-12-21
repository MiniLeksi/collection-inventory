// The decorations that stand on the shelves (package P13b part 3, spec DD1 to DD6): candles, skulls, jars and the rest,
// as the approved design has them. Not things of the collection: they never go into the unpacking box; Delete puts them
// away. A decoration is saved as its own part (room/parts.ts) and its place; the rules treat it as any thing.
import type { RoomPart } from './parts';
import type { Thing } from './things';

/** Each one's width and height (room units) and its name. */
export const DECORATIONS = {
  candle: { w: 46, h: 104, name: 'Candle' },
  trio: { w: 96, h: 124, name: 'Candelabra' },
  lantern: { w: 56, h: 98, name: 'Lantern' },
  skull: { w: 64, h: 58, name: 'Skull' },
  raven: { w: 86, h: 88, name: 'Raven' },
  hourglass: { w: 46, h: 78, name: 'Hourglass' },
  ivy: { w: 84, h: 100, name: 'Ivy' },
  bottle: { w: 40, h: 72, name: 'Potion' },
  roses: { w: 74, h: 116, name: 'Dead roses' },
  orb: { w: 62, h: 76, name: 'Crystal ball' },
  eyejar: { w: 54, h: 80, name: 'Jar of eyes' },
  headjar: { w: 78, h: 104, name: 'Head in a jar' },
  brainjar: { w: 72, h: 84, name: 'Brain in a jar' },
  hand: { w: 56, h: 96, name: 'Skeleton hand' },
  cauldron: { w: 88, h: 72, name: 'Cauldron' },
} as const;

export type DecorationKind = keyof typeof DECORATIONS;

export const DECORATION_KINDS = Object.keys(DECORATIONS) as DecorationKind[];
/** Those with a flame that can be lit and blown out. */
export const FLAMES: ReadonlySet<DecorationKind> = new Set(['candle', 'trio', 'lantern']);

export const isDecorationKind = (k: unknown): k is DecorationKind => typeof k === 'string' && Object.prototype.hasOwnProperty.call(DECORATIONS, k);

export const decorationThing = (id: string, kind: DecorationKind): Thing => {
  const { w, h, name } = DECORATIONS[kind];
  return { id, name, shape: 'decoration', art: kind, w, h };
};

export interface SavedDecoration {
  kind: DecorationKind;
  /** False once its flame is blown out. */
  lit: boolean;
}

/** The sound decoration parts, by id. One with a shape this version does not know is left alone and not shown. */
export function decorationsFrom(parts: readonly RoomPart[]): ReadonlyMap<string, SavedDecoration> {
  return new Map(parts.flatMap((p) => (p.kind === 'decoration' && isDecorationKind(p.shape) ? [[p.id, { kind: p.shape, lit: p.lit !== false }] as const] : [])));
}
