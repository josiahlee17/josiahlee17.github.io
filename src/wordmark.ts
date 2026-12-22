import { readFileSync } from 'node:fs';
import * as fontkit from 'fontkit';

const FILE = 'node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2';
const TRACKING = -0.045;
const LEADING = 0.8;

/**
 * Outlines a name in Archivo, one word per line, flush left on the ink.
 * Chrome roughens live text between about 160 and 320px, so the hero name is drawn as shapes.
 */
export function wordmark(name: string) {
  const base = fontkit.create(readFileSync(FILE)) as fontkit.Font;
  const font = base.getVariation({ wght: 800, wdth: 125 });
  const em = font.unitsPerEm;
  let width = 0;
  let top = 0;
  const words = name.split(' ').map((word, line) => {
    const run = font.layout(word);
    let x = 0;
    let left = 0;
    let right = 0;
    const glyphs = run.glyphs.map((g, i) => {
      if (i === 0) left = g.bbox.minX;
      right = x + g.bbox.maxX;
      if (line === 0) top = Math.max(top, g.bbox.maxY);
      const out = { d: g.path.toSVG(), x };
      x += run.positions[i].xAdvance + TRACKING * em;
      return out;
    });
    width = Math.max(width, right - left);
    return { x: -left, y: line * LEADING * em, glyphs };
  });
  const height = top + (words.length - 1) * LEADING * em + 0.014 * em;
  return { words, em, width, height, top, cap: font.capHeight };
}
