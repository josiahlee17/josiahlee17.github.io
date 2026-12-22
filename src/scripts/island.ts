import { color, fit, still } from './cells';

/**
 * The floating bar. Two drops live inside it: a yellow one on the open section and a clear one
 * that chases the cursor. Both stretch and blur with speed. The bar leans towards the cursor,
 * labels swell as it passes, and pixels light up around it.
 */
class Drop {
  x = 0;
  w = 0;
  vx = 0;
  vw = 0;
  tx = 0;
  tw = 0;
  constructor(
    private el: HTMLElement,
    private blur: Element,
  ) {}
  aim(target: HTMLElement, jump = false) {
    this.tx = target.offsetLeft;
    this.tw = target.offsetWidth;
    if (jump || still() || !this.w) [this.x, this.w, this.vx, this.vw] = [this.tx, this.tw, 0, 0];
  }
  step() {
    this.vx = (this.vx + (this.tx - this.x) * 0.15) * 0.7;
    this.vw = (this.vw + (this.tw - this.w) * 0.15) * 0.7;
    this.x += this.vx;
    this.w += this.vw;
    const speed = Math.min(1, Math.abs(this.vx) / 26);
    this.el.style.width = `${this.w}px`;
    this.el.style.transform = `translateX(${this.x}px) scale(${1 + speed * 0.38}, ${1 - speed * 0.26})`;
    this.blur.setAttribute('stdDeviation', `${(speed * 4.8).toFixed(2)} 0`);
    return Math.abs(this.vx) + Math.abs(this.vw) + Math.abs(this.tx - this.x) > 0.1;
  }
}

export function startIsland() {
  const bar = document.querySelector<HTMLElement>('.island')!;
  const links = [...bar.querySelectorAll('a')];
  const canvas = bar.querySelector('canvas')!;
  const active = new Drop(bar.querySelector('.drop-active')!, document.querySelector('#blur-active feGaussianBlur')!);
  const chaser = new Drop(bar.querySelector('.drop-hover')!, document.querySelector('#blur-hover feGaussianBlur')!);
  let { ctx, width, height } = fit(canvas);
  const cell = 7;
  let heat = new Float32Array(0);
  let cols = 0;
  let mouse: { x: number; y: number } | undefined;
  let running = false;

  const resize = () => {
    ({ ctx, width, height } = fit(canvas));
    cols = Math.ceil(width / cell);
    heat = new Float32Array(cols * Math.ceil(height / cell));
    const current = links.find((l) => l.hasAttribute('aria-current'));
    if (current) active.aim(current, true);
    wake();
  };

  function frame() {
    let busy = active.step();
    busy = chaser.step() || busy;
    ctx.clearRect(0, 0, width, height);
    for (let i = 0; i < heat.length; i++) {
      const cx = (i % cols) * cell;
      const cy = Math.floor(i / cols) * cell;
      if (mouse && !still()) {
        const d = Math.hypot(cx + 3 - mouse.x, cy + 3 - mouse.y);
        if (d < 46 && Math.random() < 0.1 * (1 - d / 46)) heat[i] = 1;
      }
      if (heat[i] < 0.04) continue;
      heat[i] *= 0.9;
      busy = true;
      ctx.globalAlpha = heat[i] * 0.75;
      ctx.fillStyle = i % 5 ? color.white : color.yellow;
      ctx.fillRect(cx, cy, cell - 1.5, cell - 1.5);
    }
    ctx.globalAlpha = 1;
    // Keep the yellow drop clean: pixels stop at its edge, so its label stays readable.
    if (bar.classList.contains('has-active')) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.roundRect(active.x - 3, 3, Math.max(0, active.w + 6), height - 6, height / 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    if (busy || (mouse && !still())) requestAnimationFrame(frame);
    else running = false;
  }
  function wake() {
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  }

  const swell = () =>
    links.forEach((l) => {
      const label = l.firstElementChild as HTMLElement;
      const d = mouse ? Math.abs(l.offsetLeft + l.offsetWidth / 2 - mouse.x) : 999;
      const near = Math.max(0, 1 - d / 120);
      label.style.transform = near && !still() ? `translateY(${-near * 3}px) scale(${1 + near * 0.17})` : '';
    });

  bar.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const r = bar.getBoundingClientRect();
    mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
    bar.style.setProperty('--mx', `${mouse.x}px`);
    bar.style.setProperty('--my', `${mouse.y}px`);
    if (!still()) {
      const lean = mouse.x / r.width - 0.5;
      bar.style.setProperty('--lean', `${lean * 12}px`);
      bar.style.setProperty('--tilt', `${lean * 1.6}deg`);
    }
    swell();
    wake();
  });
  bar.addEventListener('pointerleave', () => {
    mouse = undefined;
    bar.style.setProperty('--lean', '0px');
    bar.style.setProperty('--tilt', '0deg');
    bar.classList.remove('hovering');
    swell();
    wake();
  });
  links.forEach((l) => {
    const enter = () => {
      chaser.aim(l, !bar.classList.contains('hovering'));
      bar.classList.add('hovering');
      wake();
    };
    l.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && enter());
    l.addEventListener('focus', () => l.matches(':focus-visible') && enter());
    l.addEventListener('blur', () => !mouse && bar.classList.remove('hovering'));
  });
  new MutationObserver(() => {
    const current = links.find((l) => l.hasAttribute('aria-current'));
    if (current) active.aim(current);
    bar.classList.toggle('has-active', !!current);
    wake();
  }).observe(bar, { subtree: true, attributeFilter: ['aria-current'] });
  new ResizeObserver(resize).observe(bar);
  resize();
}
