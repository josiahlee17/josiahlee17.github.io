import { color, fit, glow, liquid, loop, noise, random, still } from './cells';

/** 16 by 16 pictures. # is white, o is yellow. */
const pictures: Record<string, string> = {
  community:
    '................/.##########...../.##########...../.##.##.##.#...../.##########...../.##########...../...##.........../...#..########../......########../......##.##.##../......########../......########../..........##..../...........#..../................/................',
  filming:
    '................/..####..####..../..#..#..#..#..../..#..#..#..#..../..####..####..../................/.##########...#./.##########.###./.#oo#######.###./.#oo#######.###./.##########.###./.##########...#./................/....##..##....../...##....##...../................',
  editing:
    '................/......ooo......./.......o......../.#####.o.######./.#####.o.######./.......o......../...####o##....../...####o##....../.......o......../.##.###o#####.../.##.###o#####.../.......o......../.####..o.#####../.####..o.#####../.......o......../................',
  writing:
    '................/.############.../.############.../................/.##########...../................/.############.../................/.#######......../................/.##########...../................/.#####.oo......./.......oo......./.......oo......./................',
  camera:
    '................/.####......####./.#............#./.#....####..o.#./.#...######...#./.....######...../.....######...../......####....../................/....########..../...##########.../.#.##########.#./.#.##########.#./.#............#./.####......####./................',
  analytics:
    '................/.............oo./.............##./.............##./.........##..##./.........##..##./.........##..##./.........##..##./.....##..##..##./.....##..##..##./.....##..##..##./.##..##..##..##./.##..##..##..##./.##..##..##..##./.##############./................',
};
const SIZE = 16;

export function startSkills() {
  const root = document.querySelector<HTMLElement>('.skills')!;
  const canvas = root.querySelector('canvas')!;
  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role=tab]')];
  const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')!)!);

  let { ctx, width, height } = fit(canvas);
  let shown = pictures[tabs[0].dataset.skill!].replaceAll('/', '');
  let next = shown;
  let progress = 1;

  function draw(time: number) {
    if (!width) return;
    if (progress < 1) progress = still() ? 1 : Math.min(1, progress + 0.09);
    const cell = width / SIZE;
    const rows = Math.ceil(height / cell);
    const top = Math.floor((rows - SIZE) / 2); // the panel can be taller than the picture
    const [white, yellow, navy] = [0, 1, 2].map(() => new Uint8Array(SIZE * rows));
    for (let i = 0; i < SIZE * rows; i++) {
      const [x, y] = [i % SIZE, Math.floor(i / SIZE)];
      const inside = y >= top && y < top + SIZE;
      // Cells change over one by one, in a loose sweep from the left.
      const turn = (x / SIZE) * 0.55 + random(x, y) * 0.45;
      const changing = progress < 1 && Math.abs(progress - turn) < 0.09;
      const mark = inside ? (progress >= turn ? next : shown)[i - top * SIZE] : '.';
      if (changing || mark === 'o') yellow[i] = 1;
      else if (mark === '#') white[i] = 1;
      else if (noise(x * 0.24, y * 0.24, time * 0.35) > 0.6) navy[i] = 1;
    }
    ctx.fillStyle = color.blue;
    ctx.fillRect(0, 0, width, height);
    liquid(ctx, navy, SIZE, cell, color.navy);
    liquid(ctx, white, SIZE, cell, color.white);
    glow(ctx, cell * 0.6, () => liquid(ctx, yellow, SIZE, cell, color.yellow));
    if (progress === 1) shown = next;
  }
  const picture = loop(canvas, 18, draw);
  picture.redraw();
  new ResizeObserver(() => {
    ({ ctx, width, height } = fit(canvas));
    picture.redraw();
  }).observe(canvas);

  function select(i: number, focus = false) {
    if (tabs[i].getAttribute('aria-selected') === 'true') return;
    tabs.forEach((t, k) => {
      t.setAttribute('aria-selected', String(k === i));
      t.tabIndex = k === i ? 0 : -1;
      panels[k].hidden = k !== i;
    });
    if (focus) tabs[i].focus();
    shown = progress < 0.5 ? shown : next;
    next = pictures[tabs[i].dataset.skill!].replaceAll('/', '');
    progress = still() ? 1 : 0;
    picture.redraw();
  }

  root.closest('[data-view]')!.addEventListener('viewopen', () => {
    ({ ctx, width, height } = fit(canvas));
    select(0);
    shown = '.'.repeat(SIZE * SIZE); // the picture builds itself again
    progress = still() ? 1 : 0;
    picture.redraw();
  });

  // Close folds the panel down to its title. The section bar opens it again.
  const toggle = root.querySelector<HTMLButtonElement>('.skills-toggle')!;
  const fold = (closed: boolean) => {
    if (closed === root.classList.contains('closed')) return;
    const from = root.offsetHeight;
    root.classList.toggle('closed', closed);
    toggle.firstElementChild!.textContent = closed ? toggle.dataset.open! : toggle.dataset.close!;
    if (!still()) root.animate([{ height: `${from}px` }, { height: `${root.offsetHeight}px` }], { duration: 380, easing: 'cubic-bezier(.2, .9, .25, 1)' });
  };
  toggle.addEventListener('click', () => fold(!root.classList.contains('closed')));
  root.addEventListener('partopen', () => fold(false));

  root.classList.add('ready');
  panels.forEach((p, i) => (p.hidden = i > 0));
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', (e) => {
      const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      select((to + tabs.length) % tabs.length, true);
    });
  });
}

/** Lights the introduction word by word as it is read down the screen. */
export function startIntro() {
  const text = document.querySelector<HTMLElement>('.intro')!;
  const words = [...text.querySelectorAll('span')];
  const update = () => {
    const r = text.getBoundingClientRect();
    const read = still() ? 1 : (innerHeight * 0.82 - r.top) / (r.height + innerHeight * 0.22);
    words.forEach((w, i) => w.classList.toggle('lit', i / words.length < read));
  };
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  document.addEventListener('motionchange', update);
  text.closest('[data-view]')!.addEventListener('viewopen', update);
  update();
  text.classList.add('ready');
}

/** Rows arrive as blue bars that pull away. Replays each time the view opens. */
export function startRows() {
  const rows = document.querySelectorAll('.record li, .record .line');
  const seen = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add('in')),
    { rootMargin: '0px 0px -12%' },
  );
  rows.forEach((r) => {
    r.classList.add('row');
    seen.observe(r);
  });
  document.querySelector('#about')!.addEventListener('viewopen', () => rows.forEach((r) => {
    r.classList.remove('in');
    seen.unobserve(r);
    seen.observe(r);
  }));
}
