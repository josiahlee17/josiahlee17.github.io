import { color, cover, fit, random, loop, still } from './cells';

/** Nothing loads from YouTube or TikTok until a play button is pressed. One video plays at a time. */
let stop: (() => void) | undefined;

function startPlayers() {
  document.querySelectorAll<HTMLElement>('.player').forEach((box) => {
    const button = box.querySelector('button');
    if (!button) return; // a link out to TikTok
    button.addEventListener('click', () => {
      stop?.();
      const frame = document.createElement('iframe');
      frame.src = box.dataset.player!;
      frame.title = box.dataset.title!;
      frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      button.style.visibility = 'hidden'; // keeps the space, so nothing jumps
      box.append(frame);
      frame.focus();
      stop = () => {
        frame.remove();
        button.style.visibility = '';
        stop = undefined;
      };
    });
  });
}

/** Stills arrive as blue cells that clear, and ripple once when pointed at. */
function startCovers() {
  const work = document.querySelector('#work')!;
  const seen = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        seen.unobserve(e.target);
        const canvas = e.target.querySelector('canvas')!;
        canvas.classList.remove('waiting');
        cover(canvas, 1, 750);
      }
    },
    { threshold: 0.2 },
  );
  document.querySelectorAll<HTMLElement>('.still').forEach((s) => {
    const canvas = s.querySelector('canvas')!;
    work.addEventListener('viewopen', () => {
      canvas.classList.toggle('waiting', !still());
      if (!still()) seen.observe(s);
    });
    s.closest<HTMLElement>('.poster')!.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse' && !still()) cover(canvas, 0.3, 380);
    });
  });
}

/** "See the 5 videos" in the skills section narrows this list. */
function startFilter() {
  const cards = [...document.querySelectorAll<HTMLElement>('.video')];
  const bar = document.querySelector<HTMLElement>('.showing')!;
  const status = bar.querySelector('p')!;
  const show = (match?: string[], label = '') => {
    stop?.();
    let count = 0;
    for (const card of cards) {
      card.hidden = !!match && !match.some((m) => card.dataset.role!.includes(m));
      if (!card.hidden) count++;
    }
    bar.hidden = !match;
    status.textContent = match
      ? bar.dataset.text!.replace('{skill}', label).replace('{count}', String(count)).replace('{total}', String(cards.length))
      : '';
  };
  // Opening Work from a skill shows that skill's videos. Opening it any other way shows all.
  let wanted: HTMLAnchorElement | undefined;
  document.querySelectorAll<HTMLAnchorElement>('[data-match]').forEach((a) => a.addEventListener('click', (e) => (wanted = e.ctrlKey || e.metaKey || e.shiftKey ? undefined : a)));
  document.querySelector('#work')!.addEventListener('viewopen', () => {
    if (wanted) {
      show(wanted.dataset.match!.split('|'), wanted.dataset.skill);
      bar.scrollIntoView({ block: 'start', behavior: 'instant' });
    } else show();
    wanted = undefined;
  });
  document.querySelectorAll('[data-view]').forEach((v) => v.addEventListener('viewopen', () => stop?.()));
  bar.querySelector('button')!.addEventListener('click', () => {
    show();
    document.querySelector<HTMLElement>('.video .poster')!.focus();
  });
}

/** Scrolls to a video's card, first showing all cards if a skill has filtered it out. */
function goToVideo(id: string) {
  const card = document.getElementById('video-' + id)!;
  if (card.hidden) document.querySelector<HTMLButtonElement>('.showing button')!.click();
  card.scrollIntoView({ block: 'center', behavior: still() ? 'instant' : 'smooth' });
  card.querySelector<HTMLElement>('.poster')!.focus({ preventScroll: true });
}

/**
 * The wall: each still on a clear screen, with the same picture as living pixels behind it.
 * The cursor flips the pixels it passes over. Pictures change with a sideways motion blur.
 */
function startWall() {
  const canvas = document.querySelector<HTMLCanvasElement>('.wall canvas')!;
  const caption = document.querySelector<HTMLButtonElement>('.wall-now')!;
  const title = caption.querySelector('strong')!;
  const screen = caption.querySelector<HTMLElement>('.wall-screen')!;
  const frames: { src: string; title: string; id: string }[] = JSON.parse(canvas.dataset.frames!);
  const sample = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const image = new Image();
  let ctx: CanvasRenderingContext2D;
  let [width, height, cell, cols, rows, at] = [0, 0, 1, 0, 0, 0];
  let tones = new Uint8Array(); // 0 navy, 1 blue, 2 white
  let last = new Uint8Array();
  let changed = -9;
  let settled = false; // the picture is complete and nothing is moving over it
  let held = -9; // when someone was last pointing at the screen
  let shown = 0;
  const mouse = matchMedia('(hover: hover)');
  let now = 0;
  let pointer: { x: number; y: number } | undefined;

  const crop = () => {
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const [w, h] = [image.naturalWidth * scale, image.naturalHeight * scale];
    return [(width - w) / 2, (height - h) / 2, w, h] as const;
  };
  function read() {
    if (!width || !image.naturalWidth) return;
    sample.canvas.width = cols;
    sample.canvas.height = rows;
    const [x, y, w, h] = crop();
    sample.drawImage(image, x / cell, y / cell, w / cell, h / cell);
    const { data } = sample.getImageData(0, 0, cols, rows);
    const light = Float32Array.from({ length: cols * rows }, (_, i) => (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11) / 255);
    const sorted = light.slice().sort();
    const [lo, hi] = [sorted[Math.floor(sorted.length * 0.04)], sorted[Math.floor(sorted.length * 0.96)]];
    last = tones.length === cols * rows ? tones : new Uint8Array(cols * rows);
    tones = Uint8Array.from(light, (v, i) => {
      const level = Math.min(1, Math.max(0, (v - lo) / (hi - lo || 1))) * 2;
      const step = (bayer[(Math.floor(i / cols) % 4) * 4 + (i % cols) % 4] + 0.5) / 16;
      return Math.min(2, Math.floor(level) + (level % 1 > step ? 1 : 0));
    });
    changed = now;
    settled = false;
  }
  function load(i: number) {
    at = (i + frames.length) % frames.length;
    image.src = frames[at].src;
  }
  image.onload = () => {
    shown = at;
    title.textContent = frames[at].title;
    const old = screen.querySelector('img');
    const next = new Image(640, 360);
    next.alt = '';
    next.src = image.src;
    screen.append(next);
    if (old && !still()) {
      next.className = 'arrive';
      old.className = 'depart';
      setTimeout(() => old.remove(), 520);
    } else old?.remove();
    read();
    wall.redraw();
  };
  function measure() {
    ({ ctx, width, height } = fit(canvas));
    settled = false;
    if (!width) return;
    cols = width < 600 ? 64 : 132;
    cell = width / cols;
    rows = Math.ceil(height / cell);
    read();
  }
  function draw(time: number) {
    now = time;
    if (!width || !tones.length) return;
    const p = still() ? 2 : (time - changed) / 0.9;
    // The picture waits while someone points at it, so a click never lands on the next video.
    if (caption.matches(':focus-visible') || (mouse.matches && caption.matches(':hover'))) held = time;
    if (time - Math.max(changed, held) > 5.5) {
      changed = time;
      load(at + 1);
    }
    const rest = p > 1.05 && !pointer;
    if (rest && settled) return;
    settled = rest;
    const paint = [color.navy, color.blue, color.white];
    ctx.fillStyle = color.navy;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < tones.length; i++) {
      const x = i % cols;
      const y = Math.floor(i / cols);
      // New frames arrive in coarse blocks, sweeping across.
      const turn = (x / cols) * 0.6 + random(x >> 2, y >> 2) * 0.4;
      const edge = p < 1 && Math.abs(p - turn) < 0.05;
      let tone = p >= turn ? tones[i] : last[i];
      if (pointer && Math.hypot(x - pointer.x / cell, y - pointer.y / cell) < 7 - random(x >> 1, y >> 1) * 3) tone = 2 - tone;
      if (!tone && !edge) continue;
      ctx.fillStyle = edge ? color.yellow : paint[tone];
      ctx.fillRect(x * cell, y * cell, cell + 0.5, cell + 0.5);
    }
  }
  measure();
  const wall = loop(canvas, 20, draw);
  new ResizeObserver(() => {
    measure();
    wall.redraw();
  }).observe(canvas);
  const box = canvas.parentElement!;
  const point = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (still()) wall.redraw();
  };
  box.addEventListener('pointermove', point);
  box.addEventListener('pointerleave', () => (pointer = undefined));
  caption.addEventListener('click', () => goToVideo(frames[shown].id));
  document.querySelector('#work')!.addEventListener('viewopen', () => {
    measure();
    load(0);
  });
}

export function startWorks() {
  startWall();
  document.querySelectorAll<HTMLButtonElement>('.proof button').forEach((b) => b.addEventListener('click', () => goToVideo(b.dataset.video!)));
  startPlayers();
  startCovers();
  startFilter();
}
