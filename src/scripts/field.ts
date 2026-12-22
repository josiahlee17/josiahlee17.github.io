import { color, fit, glow, liquid, loop, noise, random, still } from './cells';

/**
 * Blue and navy territories that drift, keep clear of the words, part around the cursor and
 * carry a wave from each click. Used behind Home and Contact. Each time the view opens, the
 * grid starts solid navy and the blue breaks through.
 */
export function startField(hero: HTMLElement) {
  const canvas = hero.querySelector<HTMLCanvasElement>('.field')!;
  const letters = [...hero.querySelectorAll<SVGPathElement>('.letter')];
  const text = [...hero.querySelectorAll('.word, [data-clear]')];

  let ctx: CanvasRenderingContext2D;
  let width = 0;
  let height = 0;
  let cell = 32;
  let cols = 0;
  let rows = 0;
  let clear: Uint8Array; // cells behind text, always solid blue until the flood
  let heat: Float32Array; // where the cursor has been
  let waves: { x: number; y: number; start: number }[] = [];
  let now = 0;
  let opened = -9999;
  let centres: { x: number; y: number }[] = [];

  function measure() {
    ({ ctx, width, height } = fit(canvas));
    if (!width) return;
    cols = Math.round(width / (width < 600 ? 24 : 34));
    cell = width / cols;
    rows = Math.ceil(height / cell);
    clear = new Uint8Array(cols * rows);
    heat = new Float32Array(cols * rows);
    const box = canvas.getBoundingClientRect();
    for (const el of text) {
      const r = el.getBoundingClientRect();
      const pad = cell * 0.35;
      for (let y = Math.max(0, Math.floor((r.top - box.top - pad) / cell)); y <= Math.min(rows - 1, Math.floor((r.bottom - box.top + pad) / cell)); y++)
        for (let x = Math.max(0, Math.floor((r.left - box.left - pad) / cell)); x <= Math.min(cols - 1, Math.floor((r.right - box.left + pad) / cell)); x++)
          clear[y * cols + x] = 1;
    }
    centres = letters.map((l) => {
      const r = l.getBoundingClientRect();
      return { x: (r.left + r.width / 2 - box.left) / cell, y: (r.top + r.height / 2 - box.top) / cell };
    });
  }

  function draw(time: number) {
    now = time;
    if (!width) return;
    const flood = still() ? 0 : Math.max(0, 1 - (performance.now() - opened - 250) / 1100);
    waves = waves.filter((w) => time - w.start < 2.6);
    ctx.fillStyle = color.blue;
    ctx.fillRect(0, 0, width, height);
    const sign = cell * 0.13;
    const navy = new Uint8Array(cols * rows);
    const yellow = new Uint8Array(cols * rows);
    const rings: number[] = [];

    for (let y = 0; y < rows; y++) {
      const base = Math.max(0, (y - rows + 5) / 5); // always navy along the bottom edge
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        heat[i] *= 0.86;
        const n = noise(x * 0.17, y * 0.21, time * 0.22) * 0.72 + noise(x * 0.5, y * 0.5, time * 0.3 + 9) * 0.28;
        let level = n + base * 0.75 + flood * 1.1;
        if (clear[i]) level -= 0.6;
        else if (heat[i] > 0.12) level = 1.05 - level;
        let ring = false;
        for (const w of waves) {
          const d = Math.hypot(x - w.x, y - w.y) - (time - w.start) * 26;
          if (Math.abs(d) < 0.6) ring = true;
          else if (d < 0 && d > -5 && !clear[i]) level = 1.05 - level;
        }
        const on = level > 0.51;
        if (ring) rings.push(i);
        else if (on) {
          navy[i] = 1;
          // Small yellow pools inside the navy. They drift with it and never sit behind words.
          if (!clear[i] && flood < 0.1 && noise(x * 0.3 + 40, y * 0.34, time * 0.16) > 0.74) yellow[i] = 1;
        }
      }
    }
    liquid(ctx, navy, cols, cell, color.navy);
    glow(ctx, cell * 0.6, () => liquid(ctx, yellow, cols, cell, color.yellow));
    // One shape for the whole wave, so its light costs a single pass.
    if (rings.length)
      glow(ctx, cell * 0.7, () => {
        ctx.fillStyle = color.yellow;
        ctx.beginPath();
        for (const i of rings) if (!clear[i]) ctx.roundRect((i % cols) * cell + 1, Math.floor(i / cols) * cell + 1, cell - 2, cell - 2, cell * 0.36);
        ctx.fill();
      });
    // The wave: loose yellow beads with a glass one trailing each.
    for (const i of rings) {
      const [px, py] = [(i % cols) * cell, Math.floor(i / cols) * cell];
      const strength = clear[i] ? 0.3 : 1; // faint behind words, so they stay readable
      ctx.globalAlpha = strength;
      ctx.fillStyle = color.yellow;
      ctx.beginPath();
      ctx.roundRect(px + 1, py + 1, cell - 2, cell - 2, cell * 0.36);
      ctx.fill();
      ctx.fillStyle = color.white;
      ctx.globalAlpha = 0.5 * strength;
      ctx.fillRect(px + cell * 0.24, py + cell * 0.18, cell * 0.36, cell * 0.1);
      ctx.globalAlpha = 1;
    }
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        const on = navy[i];
        const [px, py] = [x * cell, y * cell];
        if (clear[i]) continue;
        // Navy cells carry a play sign, blue cells a stop sign.
        const [cx, cy] = [px + cell / 2, py + cell / 2];
        ctx.fillStyle = yellow[i] ? color.navy : !on ? color.navy : random(x, y) > 0.86 ? color.yellow : color.blue;
        if (on) {
          ctx.beginPath();
          ctx.moveTo(cx - sign, cy - sign * 1.2);
          ctx.lineTo(cx + sign * 1.2, cy);
          ctx.lineTo(cx - sign, cy + sign * 1.2);
          ctx.fill();
        } else ctx.fillRect(cx - sign * 0.6, cy - sign * 0.6, sign * 1.2, sign * 1.2);
      }
    }
    // A passing wave knocks each letter out of line for a moment.
    letters.forEach((l, i) => {
      const hit = waves.some((w) => {
        const d = (time - w.start) * 26 - Math.hypot(centres[i].x - w.x, centres[i].y - w.y);
        return d > 0 && d < 4.5;
      });
      l.classList.toggle('hit', hit);
    });
  }

  const field = loop(hero, 14, draw);
  new ResizeObserver(() => {
    const box = canvas.getBoundingClientRect();
    if (box.width === width && box.height === height) return; // already drawn when the view opened
    measure();
    field.redraw();
  }).observe(hero);

  const at = (e: PointerEvent | MouseEvent) => {
    const box = canvas.getBoundingClientRect();
    return { x: (e.clientX - box.left) / cell, y: (e.clientY - box.top) / cell };
  };
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || still()) return;
    const p = at(e);
    for (let y = Math.floor(p.y) - 2; y <= p.y + 2; y++)
      for (let x = Math.floor(p.x) - 2; x <= p.x + 2; x++)
        if (x >= 0 && y >= 0 && x < cols && y < rows && Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) < 2.2) heat[y * cols + x] = 1;
  });
  hero.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a, button, .contact-card') || still()) return;
    waves.push({ ...at(e), start: now });
  });
  hero.addEventListener('viewopen', () => {
    opened = performance.now();
    waves = [];
    measure();
    field.redraw();
    // Once the letters have settled. Measuring clears the canvas, so draw it again.
    setTimeout(() => {
      measure();
      field.redraw();
    }, 1200);
  });
}
