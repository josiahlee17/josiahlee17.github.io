import { still } from './cells';

/**
 * The section bar on About and Work. It opens on hover or keyboard focus (in the CSS), or with a
 * first tap on tablets. On phones it is a menu button that appears once the page is scrolled. It scrolls without changing the address, because the hash picks the view.
 */
const phone = matchMedia('(max-width: 799px)');

export function startSide() {
  document.querySelectorAll<HTMLElement>('.side').forEach((bar) => {
    const view = document.getElementById(bar.dataset.for!)!;
    const items = [...bar.querySelectorAll<HTMLButtonElement>('ul button')].map((button) => ({ button, part: view.querySelector<HTMLElement>(`[data-part=${button.dataset.to}]`)! }));
    const toggle = bar.querySelector<HTMLButtonElement>('.side-toggle')!;
    const setOpen = (open: boolean) => {
      bar.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
    };
    const close = () => setOpen(false);
    toggle.addEventListener('click', () => setOpen(!bar.classList.contains('open')));
    const [active, hover] = bar.querySelectorAll<HTMLElement>('.side-drop');
    const put = (drop: HTMLElement, button?: HTMLElement | null) => button && drop.style.setProperty('--y', `${button.offsetTop}px`);

    // The blue drop follows the cursor or the keyboard. It appears in place, then slides.
    const point = (button?: HTMLElement) => {
      items.forEach((i) => i.button.classList.toggle('on', i.button === button));
      if (button && !bar.classList.contains('hovering')) {
        hover.style.transition = 'opacity .2s';
        put(hover, button);
        void hover.offsetWidth;
        hover.style.transition = '';
      } else put(hover, button);
      bar.classList.toggle('hovering', !!button);
    };
    items.forEach(({ button }) => {
      button.addEventListener('pointerenter', (e) => e.pointerType !== 'touch' && point(button));
      button.addEventListener('focus', () => button.matches(':focus-visible') && point(button));
      button.addEventListener('blur', () => !bar.matches(':hover') && point());
    });
    bar.addEventListener('pointerleave', () => point());
    // The margin inside the bar changes as it opens, so the drops are placed again.
    new ResizeObserver(() => {
      put(active, bar.querySelector<HTMLElement>('[aria-current]'));
      put(hover, bar.querySelector<HTMLElement>('.on'));
    }).observe(bar);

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
      put(active, current!.button);
      toggle.querySelector('span')!.textContent = current!.button.textContent;
      bar.classList.toggle('past', scrollY > 160); // on phones, it waits until the page title has gone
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
      if (shown || still() || phone.matches) return;
      shown = true;
      peek = window.setTimeout(() => {
        setOpen(true);
        peek = window.setTimeout(close, 1900);
      }, 1300);
    });

    let touch = false;
    bar.addEventListener('pointerdown', (e) => (touch = e.pointerType === 'touch'));
    bar.addEventListener('keydown', (e) => {
      touch = false;
      if (e.key !== 'Escape') return;
      close();
      if (phone.matches) toggle.focus();
      else (document.activeElement as HTMLElement).blur();
    });
    items.forEach((item) => item.button.addEventListener('click', () => {
      const { part } = item;
      if (touch && !bar.classList.contains('open')) return setOpen(true);
      close();
      chosen = item;
      queue();
      part.dispatchEvent(new Event('partopen'));
      const room = (part.matches('.block, .writing, .photos') ? 0 : 32) + (phone.matches ? 48 : 0); // phones have the menu button up there
      const top = item === items[0] ? 0 : part.getBoundingClientRect().top + scrollY - room;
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
