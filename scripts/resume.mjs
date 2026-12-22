/**
 * Turns public/resume.pdf into what the resume reader shows: a sharp picture of each page, its links,
 * and its text for phones and screen readers. Runs before every build, so replacing the PDF is enough.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import sharp from 'sharp';

const OUT = 'src/generated/resume';
const SCALE = 3;
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const pdf = await getDocument({ data: new Uint8Array(readFileSync('public/resume.pdf')), verbosity: 0 }).promise;
const pages = [];
const blocks = [];
let source = '';
for (let n = 1; n <= pdf.numPages; n++) {
  const page = await pdf.getPage(n);
  const view = page.getViewport({ scale: SCALE });
  const canvas = createCanvas(Math.ceil(view.width), Math.ceil(view.height));
  await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport: view, background: '#ffffff' }).promise;
  await sharp(canvas.toBuffer('image/png')).png({ palette: true }).toFile(`${OUT}/page-${n}.png`);

  // Links, as percentages of the page
  const { width, height } = page.getViewport({ scale: 1 });
  const links = (await page.getAnnotations())
    .filter((a) => a.subtype === 'Link' && a.url)
    .map(({ url, rect: [x1, y1, x2, y2] }) => ({
      href: url,
      label: url.replace(/^(mailto:|https?:\/\/)|\/$/g, ''),
      style: `left:${((x1 / width) * 100).toFixed(2)}%;top:${((1 - y2 / height) * 100).toFixed(2)}%;width:${(((x2 - x1) / width) * 100).toFixed(2)}%;height:${(((y2 - y1) / height) * 100).toFixed(2)}%`,
    }));
  pages.push({ file: `page-${n}.png`, links });

  // Text, grouped into lines from top to bottom
  const lines = [];
  for (const i of (await page.getTextContent()).items) {
    if (!i.str?.trim()) continue;
    const [x, y] = [i.transform[4], i.transform[5]];
    const line = lines.find((l) => Math.abs(l.y - y) < 2);
    const part = { x, size: i.height, text: i.str.trim() };
    if (line) line.parts.push(part);
    else lines.push({ y, parts: [part] });
  }
  lines.sort((a, b) => b.y - a.y).forEach((l) => l.parts.sort((a, b) => a.x - b.x));
  // The body size is whichever size most of the text uses.
  const sizes = {};
  for (const l of lines) for (const p of l.parts) sizes[p.size.toFixed(1)] = (sizes[p.size.toFixed(1)] ?? 0) + p.text.length;
  const body = Number(Object.entries(sizes).sort((a, b) => b[1] - a[1])[0][0]);

  let previous;
  let section = n > 1; // everything above the first heading is the name and contact details
  for (const { y, parts } of lines) {
    const texts = parts.map((p) => p.text);
    source += texts.join('');
    const [first] = parts;
    let block;
    if (first.size > body * 1.8) block = { type: 'name', text: texts.join(' ') };
    else if (section ? first.size > body * 1.08 : first.size > body * 1.08 && parts.length === 1) {
      block = { type: 'heading', text: texts.join(' ') };
      section = true;
    } else if (!section) block = { type: 'text', text: texts.join(' ') };
    else if (/^[^\p{L}\p{N}“"(]$/u.test(first.text)) block = { type: 'item', text: texts.slice(1).join(' ') };
    else if (parts.length > 1) {
      const date = parts.at(-1).size < body * 0.95 ? texts.pop() : undefined;
      block = { type: 'row', text: texts[0], detail: texts.slice(1).join(' ') || undefined, date };
    } else if (previous && ['text', 'item'].includes(previous.type) && previous.y - y < body * 1.22) {
      previous.text += ` ${first.text}`; // a wrapped line
      previous.y = y;
      continue;
    } else block = { type: 'text', text: first.text };
    previous = Object.assign(block, { y });
    blocks.push(block);
  }
}

// Stop the build if a new layout loses words or a link, because phones and screen readers only get this text.
const letters = (s) => s.replace(/[^\p{L}\p{N}]/gu, '');
if (letters(blocks.map((b) => b.text + (b.detail ?? '') + (b.date ?? '')).join('')) !== letters(source)) throw new Error('Resume: some words in the PDF are missing from the text version');
for (const { label } of pages.flatMap((p) => p.links))
  if (!blocks.some((b) => b.type === 'text' && b.text.includes(label))) throw new Error(`Resume: the link ${label} is not written out in the text`);

writeFileSync(`${OUT}/resume.json`, JSON.stringify({ pages, blocks: blocks.map(({ y, ...b }) => b) }, null, 2));
console.log(`Resume: ${pages.length} page(s), ${blocks.length} blocks of text`);
