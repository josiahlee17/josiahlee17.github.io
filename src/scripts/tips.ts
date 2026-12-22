import { still } from './cells';

/**
 * Closes a tip for good. It shrinks into its button and, with `wave`, sends one through the grid.
 * Base.astro reads the saved keys before the page is drawn, so a closed tip never flashes up.
 */
export function closeTip(tip: HTMLElement, key: 'guide' | 'hint', wave: boolean) {
  const root = document.documentElement;
  if (root.dataset[key] === 'off' || tip.classList.contains('leaving')) return;
  try {
    localStorage.setItem(key, 'off');
  } catch {
    // Storage is blocked: it stays closed until the page reloads.
  }
  const hide = () => {
    root.style.setProperty('--tip-delay', '.4s'); // the next tip need not wait for the page to open
    root.dataset[key] = 'off';
  };
  if (still()) return hide();
  tip.classList.add('leaving');
  setTimeout(hide, 340);
  if (!wave) return;
  const r = tip.querySelector('button')!.getBoundingClientRect();
  const spot = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
  setTimeout(() => document.getElementById(root.dataset.show!)?.dispatchEvent(new MouseEvent('click', spot)), 220);
}
