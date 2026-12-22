/**
 * Liquid glass with a pixel grain. In Chromium the rim bends whatever is behind it, in small
 * square steps. Other browsers keep the frosted version from the stylesheet.
 */
const NS = 'http://www.w3.org/2000/svg';
const CELL = 4;
const chromium = !!(navigator as { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands.some((b) => b.brand === 'Chromium');

function map(width: number, height: number, radius: number, rim: number) {
  // One pixel per cell, scaled up without smoothing, keeps this quick for large panels.
  const [cols, rows] = [Math.ceil(width / CELL), Math.ceil(height / CELL)];
  const small = document.createElement('canvas');
  small.width = cols;
  small.height = rows;
  const pixels = new ImageData(cols, rows);
  new Uint32Array(pixels.data.buffer).fill(0xff808080);
  for (let y = 0; y < height; y += CELL)
    for (let x = 0; x < width; x += CELL) {
      // Distance to the edge of a rounded box, and the direction towards it.
      const px = x + CELL / 2 - width / 2;
      const py = y + CELL / 2 - height / 2;
      const qx = Math.abs(px) - width / 2 + radius;
      const qy = Math.abs(py) - height / 2 + radius;
      const outer = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
      const inside = -(outer + Math.min(Math.max(qx, qy), 0) - radius);
      if (inside > rim) continue;
      const bend = (1 - Math.max(0, inside) / rim) ** 2;
      let [nx, ny] = outer > 0 ? [Math.max(qx, 0) / outer, Math.max(qy, 0) / outer] : qx > qy ? [1, 0] : [0, 1];
      nx *= Math.sign(px);
      ny *= Math.sign(py);
      const i = ((y / CELL) * cols + x / CELL) * 4;
      pixels.data[i] = 128 - nx * bend * 127;
      pixels.data[i + 1] = 128 - ny * bend * 127;
    }
  small.getContext('2d', { willReadFrequently: true })!.putImageData(pixels, 0, 0);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, cols * CELL, rows * CELL);
  return canvas.toDataURL();
}

export function startGlass() {
  if (!chromium) return;
  const defs = document.querySelector('#filters')!;
  document.querySelectorAll<HTMLElement>('[data-glass]').forEach((el, i) => {
    const filter = document.createElementNS(NS, 'filter');
    filter.id = `glass-${i}`;
    filter.setAttribute('color-interpolation-filters', 'sRGB');
    const image = document.createElementNS(NS, 'feImage');
    const bend = document.createElementNS(NS, 'feDisplacementMap');
    image.setAttribute('result', 'map');
    for (const [k, v] of Object.entries({ in: 'SourceGraphic', in2: 'map', scale: '70', xChannelSelector: 'R', yChannelSelector: 'G' })) bend.setAttribute(k, v);
    filter.append(image, bend);
    defs.append(filter);
    let size = '';
    const shape = () => {
      const [w, h] = [el.offsetWidth, el.offsetHeight];
      if (!w || size === `${w} ${h}`) return;
      size = `${w} ${h}`;
      for (const node of [filter, image]) {
        node.setAttribute('x', '0');
        node.setAttribute('y', '0');
        node.setAttribute('width', String(w));
        node.setAttribute('height', String(h));
      }
      filter.setAttribute('filterUnits', 'userSpaceOnUse');
      filter.setAttribute('primitiveUnits', 'userSpaceOnUse');
      image.setAttribute('preserveAspectRatio', 'none');
      image.setAttribute('href', map(w, h, Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, h / 2), Math.min(26, h / 2.4)));
      el.style.backdropFilter = `url(#${filter.id}) blur(3px)${el.classList.contains('light') ? '' : ' saturate(1.5)'}`;
    };
    // The frosted style shows first. The bending is added once the page is quiet.
    new ResizeObserver(() => requestIdleCallback(shape, { timeout: 1500 })).observe(el);
  });
}
