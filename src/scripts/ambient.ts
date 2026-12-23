import { fit, liquid, loop, noise } from './cells';

/** Slow liquid cells behind About and Work, so the glass has something to bend. */
export function startAmbient() {
  document.querySelectorAll<HTMLCanvasElement>('.ambient > canvas').forEach((canvas) => {
    let { ctx, width, height } = fit(canvas);
    let mouse = { x: -99, y: -99 };
    let drawn = '';
    const draw = (time: number) => {
      if (!width) return;
      const cols = Math.round(width / (width < 600 ? 30 : 46));
      const cell = width / cols;
      const rows = Math.ceil(height / cell);
      const on = new Uint8Array(cols * rows);
      for (let i = 0; i < on.length; i++) {
        const [x, y] = [i % cols, Math.floor(i / cols)];
        const near = Math.hypot(x + 0.5 - mouse.x / cell, y + 0.5 - mouse.y / cell) < 2.4 ? 0.22 : 0;
        on[i] = noise(x * 0.2, y * 0.2 + scrollY * 0.0016, time * 0.14) + near > 0.56 ? 1 : 0;
      }
      const now = on.join('');
      if (now === drawn) return;
      drawn = now;
      ctx.clearRect(0, 0, width, height);
      liquid(ctx, on, cols, cell, getComputedStyle(canvas).color);
    };
    const run = loop(canvas, 12, draw);
    new ResizeObserver(() => {
      ({ ctx, width, height } = fit(canvas));
      drawn = ''; // resizing clears the canvas
      run.redraw();
    }).observe(canvas);
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'touch') mouse = { x: e.clientX, y: e.clientY };
    });
  });
}
