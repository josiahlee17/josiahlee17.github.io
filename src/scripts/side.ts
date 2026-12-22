import { still } from './cells';

/**
 * The section bar on About and Work. It opens on hover or keyboard focus (in the CSS), or with a
 * first tap on touch screens. It scrolls without changing the address, because the hash picks the view.
 */
export function startSide() {
  document.querySelectorAll<HTMLElement>('.side').forEach((bar) => {
    const view = document.getElementById(bar.dataset.for!)!;
    const items = [...bar.querySelectorAll('button')].map((button) => ({ button, part: view.querySelector<HTMLElement>(`[data-part=${button.dataset.to}]`)! }));
    const close = () => bar.classList.remove('open');

    // A chosen section stays marked until the reader scrolls: the last ones cannot all reach the top.
    let chosen: (typeof items)[number] | undefined;
    for (const type of ['wheel', 'touchmove', 'pointerdown', 'keydown']) addEventListener(type, () => (chosen = undefined), { passive: true });

    let queued = false;
    const mark = () => {
      queued = false;
      if (!bar.offsetWidth) return; // its view is closed
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
      const passed = items.filter((i) => i.part.getBoundingClientRect().top < innerHeight * 0.25);
      const current = chosen ?? (atEnd ? items.at(-1) : (passed.at(-1) ?? items[0]));
      items.forEach((i) => (i === current ? i.button.setAttribute('aria-current', 'true') : i.button.removeAttribute('aria-current')));
    };
    const queue = () => {
      if (!queued) requestAnimationFrame(mark);
      queued = true;
    };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    // The first time its view opens, the bar shows its labels for a moment.
    let shown = false;
    let peek = 0;
    view.addEventListener('viewopen', () => {
      chosen = undefined;
      close();
      queue();
      clearTimeout(peek);
      if (shown || still()) return;
      shown = true;
      peek = window.setTimeout(() => {
        bar.classList.add('open');
        peek = window.setTimeout(close, 1900);
      }, 1300);
    });

    let touch = false;
    bar.addEventListener('pointerdown', (e) => (touch = e.pointerType === 'touch'));
    bar.addEventListener('keydown', (e) => {
      touch = false;
      if (e.key === 'Escape') (document.activeElement as HTMLElement).blur();
    });
    items.forEach((item) => item.button.addEventListener('click', () => {
      const { part } = item;
      if (touch && !bar.classList.contains('open')) return bar.classList.add('open');
      close();
      chosen = item;
      queue();
      part.dispatchEvent(new Event('partopen'));
      const top = part.dataset.part === items[0].part.dataset.part ? 0 : part.getBoundingClientRect().top + scrollY - (part.matches('.block, .writing, .photos') ? 0 : 32);
      scrollTo({ top, behavior: still() ? 'instant' : 'smooth' });
      // Keyboard and screen reader users carry on from the section they chose.
      part.tabIndex = -1;
      part.focus({ preventScroll: true });
    }));
    // Any press takes over from the peek.
    document.addEventListener('pointerdown', (e) => {
      clearTimeout(peek);
      if (!bar.contains(e.target as Node)) close();
    });
  });
}
