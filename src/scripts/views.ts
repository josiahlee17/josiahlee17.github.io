import { color, noise, random, setCovered, still } from './cells';

/**
 * Each tab opens its section as a fresh screen. Cells spread from the pressed tab until they fill
 * the window, the section is swapped behind them, and they clear again.
 * Sections hear `viewopen` each time they are shown. Without JavaScript the page is one long scroll.
 */
const root = document.documentElement;
const views = [...document.querySelectorAll<HTMLElement>('[data-view]')];
const nav = document.querySelector<HTMLElement>('.island')!;
const tabs = [...nav.querySelectorAll<HTMLAnchorElement>('a[data-tab]')];
const grounds: Record<string, [string, string]> = {
  home: [color.blue, color.white],
  about: [color.navy, color.white],
  work: [color.white, color.blue],
  contact: [color.yellow, color.navy],
};
let origin = { x: innerWidth / 2, y: innerHeight - 40 };
let run = 0;
// Safari on iOS 26 shows the page behind its bars but cuts fixed layers off there. On touch screens the
// cover is therefore part of the page (see #wipe in the CSS) and runs this far past both ends of the screen.
const touch = matchMedia('(pointer: coarse)');
const BLEED = 160;

function mark(id: string) {
  tabs.forEach((t) => (t.dataset.tab === id ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current')));
}

function swap(id: string, focus: boolean) {
  root.dataset.show = '';
  void root.offsetWidth; // lets every entrance animation start again
  root.dataset.show = id;
  scrollTo({ top: 0, behavior: 'instant' });
  const view = document.getElementById(id)!;
  if (focus) {
    const heading = view.querySelector<HTMLElement>('h1')!;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = id === 'home' || id === 'contact' ? color.blue : color.navy;
  view.dispatchEvent(new Event('viewopen'));
}

function wipe(id: string) {
  const token = ++run;
  const canvas = document.querySelector<HTMLCanvasElement>('#wipe')!;
  const word = document.querySelector<HTMLElement>('#wipe-word')!;
  const [ground, ink] = grounds[id];
  const cols = Math.max(10, Math.round(innerWidth / 58));
  const cell = innerWidth / cols;
  const bleed = touch.matches ? BLEED : 0;
  const tall = innerHeight + bleed * 2;
  const rows = Math.ceil(tall / cell);
  canvas.width = innerWidth;
  canvas.height = tall;
  canvas.style.height = `${tall}px`;
  const follow = () => (canvas.style.transform = bleed ? `translateY(${scrollY - bleed}px)` : '');
  follow();
  const ctx = canvas.getContext('2d')!;
  const reach = Math.hypot(innerWidth, tall) / cell;
  const from = { x: origin.x / cell, y: (origin.y + bleed) / cell };
  const seed = Math.random() * 90;
  // When each cell turns, 0 to 1. Noise makes the front ragged, like land spreading.
  const turn = (x: number, y: number) =>
    (Math.hypot(x - from.x, y - from.y) / reach) * 0.62 + noise(x * 0.3, y * 0.3, seed) * 0.28 + random(x, y) * 0.1;
  word.textContent = tabs.find((t) => t.dataset.tab === id)!.textContent;
  word.style.color = ink;
  word.className = '';
  canvas.hidden = word.hidden = false;
  const begin = performance.now();
  const [cover, hold, clear] = [430, 230, 480];
  let swapped = false;
  setCovered(true);
  root.classList.add('covering');
  const frame = (now: number) => {
    if (token !== run) return;
    const t = now - begin;
    const filling = t < cover + hold;
    const p = filling ? Math.min(1.08, (t / cover) * 1.08) : ((t - cover - hold) / clear) * 1.08;
    if (t > cover * 0.62 && !word.className) word.className = 'show';
    if (t >= cover && !swapped) {
      swapped = true;
      setCovered(false);
      root.classList.remove('covering');
      swap(id, true);
    }
    follow(); // the swap scrolls to the top
    if (!filling && word.className !== 'show leave') word.className = 'show leave';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const d = p - turn(x, y);
        // The front is a few cells deep: clear glass, tinted glass, then solid.
        const lead = filling ? d : -d;
        if (lead < -0.16) continue;
        const [px, py] = [x * cell, y * cell];
        if (lead > 0.05) {
          ctx.fillStyle = ground;
          ctx.fillRect(Math.floor(px), Math.floor(py), Math.ceil(cell) + 1, Math.ceil(cell) + 1);
          continue;
        }
        const depth = (lead + 0.16) / 0.21;
        const size = cell * (0.35 + depth * 0.65);
        const inset = (cell - size) / 2;
        ctx.globalAlpha = depth * 0.95;
        ctx.fillStyle = random(x, y) > 0.8 ? (ground === color.yellow ? color.blue : color.yellow) : ground;
        ctx.beginPath();
        ctx.roundRect(px + inset, py + inset, size, size, size * 0.34);
        ctx.fill();
        ctx.globalAlpha = depth * 0.55;
        ctx.fillStyle = color.white;
        ctx.fillRect(px + inset + size * 0.22, py + inset + size * 0.14, size * 0.4, Math.max(2, size * 0.07));
        ctx.globalAlpha = 1;
      }
    if (t < cover + hold + clear) requestAnimationFrame(frame);
    else canvas.hidden = word.hidden = true;
  };
  requestAnimationFrame(frame);
}

const known = (hash: string) => views.find((v) => '#' + v.id === hash)?.id;

function go(id: string) {
  mark(id);
  if (still()) swap(id, true);
  else wipe(id);
}

export function startViews() {
  if (!views.length) return;
  history.scrollRestoration = 'manual';
  const first = known(location.hash) ?? 'home';
  // The skip link must not change the hash, because the hash picks the view.
  document.querySelector('.skip')!.addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelector<HTMLElement>('#main')!.focus();
  });
  document.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return; // opens a new tab or window
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[href*="#"]');
    if (!link || link.pathname !== location.pathname || !known(link.hash)) return;
    const r = link.getBoundingClientRect();
    origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    if (link.hash === location.hash) {
      e.preventDefault();
      go(known(link.hash)!); // pressing the open tab replays it
    }
  });
  addEventListener('hashchange', () => {
    const id = known(location.hash) ?? (location.hash === '' ? 'home' : undefined);
    if (id) go(id);
  });
  mark(first);
  swap(first, false);
}
