/** Shared parts of the cell grid used by the hero, the skill pictures and the video stills. */
const css = getComputedStyle(document.documentElement);
const token = (name: string) => css.getPropertyValue(name).trim();
export const color = {
  blue: token('--blue'),
  navy: token('--navy'),
  white: token('--white'),
  yellow: token('--yellow'),
};

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let paused = false;
let covered = false; // true while a page transition hides the view
export const setCovered = (value: boolean) => (covered = value);
export const still = () => paused || reduced.matches;
export const setPaused = (value: boolean) => (paused = value);

const hash = (x: number, y: number, z: number) => {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
export const random = (x: number, y: number) => hash(x, y, 7);

/** Smooth noise from 0 to 1. The third value is time. */
export function noise(x: number, y: number, z: number) {
  // Written flat, without helper closures: it runs thousands of times a frame.
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  w *= w * (3 - 2 * w);
  let near = 0;
  let far = 0;
  for (let k = 0; k < 2; k++) {
    const a = hash(xi, yi, zi + k), b = hash(xi + 1, yi, zi + k);
    const c = hash(xi, yi + 1, zi + k), d = hash(xi + 1, yi + 1, zi + k);
    const top = a + (b - a) * u;
    const plane = top + (c + (d - c) * u - top) * v;
    if (k) far = plane;
    else near = plane;
  }
  return near + (far - near) * w;
}

/** Matches a canvas to its box at the screen's pixel density. */
export function fit(canvas: HTMLCanvasElement) {
  const { width, height } = canvas.getBoundingClientRect();
  const scale = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  return { ctx, width, height };
}

/** Fills the marked cells so neighbours melt together: round outer corners, filled inner ones. */
export function liquid(ctx: CanvasRenderingContext2D, on: ArrayLike<number>, cols: number, cell: number, fill: string) {
  const rows = Math.ceil(on.length / cols);
  // A border one cell wide copies the nearest cell, so shapes run off the canvas.
  const w = cols + 2;
  const grid = new Uint8Array(w * (rows + 2));
  for (let y = 0; y < rows + 2; y++)
    for (let x = 0; x < w; x++) grid[y * w + x] = on[Math.min(rows - 1, Math.max(0, y - 1)) * cols + Math.min(cols - 1, Math.max(0, x - 1))] ? 1 : 0;
  const r = cell * 0.46;
  const fillet = (cx: number, cy: number, dx: number, dy: number) => {
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - dx * r, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy - dy * r);
    ctx.closePath();
  };
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const i = (y + 1) * w + x + 1;
      const px = x * cell;
      const py = y * cell;
      const left = grid[i - 1], right = grid[i + 1], up = grid[i - w], down = grid[i + w];
      if (grid[i]) {
        const [wide, tall] = [cell + (right ? 0.6 : 0), cell + (down ? 0.6 : 0)]; // hides seams
        if ((left && right) || (up && down)) ctx.rect(px, py, wide, tall);
        else ctx.roundRect(px, py, wide, tall, [left || up ? 0 : r, right || up ? 0 : r, right || down ? 0 : r, left || down ? 0 : r]);
        continue;
      }
      if (left && up) fillet(px, py, -1, -1);
      if (right && up) fillet(px + cell, py, 1, -1);
      if (right && down) fillet(px + cell, py + cell, 1, 1);
      if (left && down) fillet(px, py + cell, -1, 1);
    }
  ctx.fill();
}

/** Runs a drawing step with a soft yellow light around whatever it fills. */
export function glow(ctx: CanvasRenderingContext2D, size: number, paint: () => void) {
  ctx.save();
  ctx.shadowColor = color.yellow + '99';
  ctx.shadowBlur = size * ctx.getTransform().a; // canvas shadows ignore the drawing scale
  paint();
  ctx.restore();
}

/** Covers a canvas in cells that clear one by one. share is how much of it starts covered. */
export function cover(canvas: HTMLCanvasElement, share: number, length: number) {
  const { ctx, width, height } = fit(canvas);
  if (!width) return;
  const cell = width / 16;
  const begin = performance.now();
  const frame = (now: number) => {
    const p = share - ((now - begin) / length) * share;
    ctx.clearRect(0, 0, width, height);
    if (p <= 0 || still()) return;
    for (let y = 0; y * cell < height; y++)
      for (let x = 0; x < 16; x++) {
        const r = random(x, y) * 0.6 + (x / 16) * 0.4;
        if (r > p) continue;
        ctx.fillStyle = p - r < 0.05 ? color.yellow : r > 0.5 ? color.navy : color.blue;
        ctx.fillRect(x * cell, y * cell, cell + 0.6, cell + 0.6);
      }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** Runs draw about `fps` times a second while the element is on screen and motion is allowed. */
export function loop(element: Element, fps: number, draw: (seconds: number) => void) {
  let visible = false;
  let last = 0;
  let time = 0;
  let frame = 0;
  const tick = (now: number) => {
    frame = 0;
    if (!visible || still()) return;
    if (!covered && now - last >= 1000 / fps) {
      time += Math.min(now - last, 200) / 1000;
      last = now;
      draw(time);
    }
    frame = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (!frame && visible && !still()) frame = requestAnimationFrame(tick);
  };
  new IntersectionObserver((entries) => {
    visible = entries.at(-1)!.isIntersecting; // a busy phone can deliver several at once, oldest first
    wake();
  }).observe(element);
  reduced.addEventListener('change', wake);
  document.addEventListener('motionchange', wake);
  return { redraw: () => draw(time) };
}
