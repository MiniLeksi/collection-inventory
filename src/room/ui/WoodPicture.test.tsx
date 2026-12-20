// The drawings on the Carpentry panel's buttons (package P7b, spec W13): a bookcase's picture is made by the room's
// own drawing, so the button shows what the room shows; every picture is silent for screen readers.
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { shapeOf, type Bookcase } from '../bookcase';
import { woodDrawing } from './woodDrawing';
import { WoodPicture } from './WoodPicture';

const rows = (n: number, height: number) => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, height, thickness: 18 }));
const bookcase = (more: Partial<Bookcase>): Bookcase => ({ id: 'c', x: 900, name: 'C', ...more });
const svgOf = (picture: Parameters<typeof WoodPicture>[0]['picture']) => render(<WoodPicture picture={picture} />).container.querySelector('svg')!;
const paths = (svg: SVGSVGElement) => [...svg.querySelectorAll('path')].map((p) => `${p.getAttribute('d')} ${p.getAttribute('fill')}`);

describe('W13 a bookcase’s picture', () => {
  it.each(['wood', 'glass', 'stone', 'coffin'] as const)('%s: exactly the room’s own drawing of it', (shape) => {
    const c = bookcase({ shape, dividers: [{ id: 'd', x: 300, thickness: 18, from: 's0', to: 's1' }], rows: rows(3, 150) });
    expect(paths(svgOf({ kind: 'bookcase', bookcase: c }))).toEqual(woodDrawing(shapeOf(c), shape).map((p) => `${p.d} ${p.fill ?? null}`));
  });

  it.each([
    ['the lowest', bookcase({ rows: rows(1, 60) })],
    ['the tallest', bookcase({ rows: rows(8, 140) })],
    ['the widest', bookcase({ width: 1400 })],
  ])('%s is framed from its crown to its plinth, wherever it stands on the wall', (_, c) => {
    const { W, up } = shapeOf(c);
    // The crown's tip is at 34 + up, the plinth ends at 826: both inside, and the frame does not depend on c.x.
    expect(svgOf({ kind: 'bookcase', bookcase: c }).getAttribute('viewBox')).toBe(`0 ${24 + up} ${W} ${816 - up}`);
  });
});

describe('W13 pictures are only decoration', () => {
  it('every picture is hidden from screen readers and cannot take the focus', () => {
    for (const picture of [{ kind: 'shelf' }, { kind: 'plinth' }, { kind: 'bookcase', bookcase: bookcase({}) }] as const) {
      const svg = svgOf(picture);
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      expect(svg).toHaveAttribute('focusable', 'false');
      expect(svg.querySelector('title')).toBeNull();
    }
  });

  it('a wall shelf and a plinth are drawn differently', () => {
    const shelf = paths(svgOf({ kind: 'shelf' }));
    expect(shelf.length).toBeGreaterThan(3);
    expect(paths(svgOf({ kind: 'plinth' }))).not.toEqual(shelf);
  });
});
