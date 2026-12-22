import { cover } from './cells';

interface Post {
  permalink: string;
  timestamp: string;
  altText?: string;
  sizes: { medium: { mediaUrl: string; width: number; height: number } };
}

/** Loads the six latest posts when the grid is close to view. On any failure only the button stays. */
export function startPhotos() {
  const box = document.querySelector<HTMLElement>('.photos')!;
  const grid = box.querySelector<HTMLElement>('.photo-grid')!;
  const slots = [...grid.children] as HTMLElement[];
  const near = new IntersectionObserver(
    async ([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      try {
        const response = await fetch(box.dataset.feed!);
        if (!response.ok) throw new Error(String(response.status));
        const posts: Post[] = (await response.json()).posts.slice(0, 6);
        if (!posts.length) throw new Error('empty feed');
        slots.forEach((slot, i) => {
          const post = posts[i];
          if (!post) return slot.remove();
          const date = new Date(post.timestamp).toLocaleDateString('en-SG', { day: 'numeric', month: 'long', year: 'numeric' });
          const link = document.createElement('a');
          link.href = post.permalink;
          const img = new Image(post.sizes.medium.width, post.sizes.medium.height);
          img.alt = post.altText || box.dataset.alt!.replace('{date}', date);
          const canvas = document.createElement('canvas');
          canvas.className = 'cover waiting';
          canvas.setAttribute('aria-hidden', 'true');
          img.onload = () => {
            canvas.classList.remove('waiting');
            cover(canvas, 1, 600 + i * 160);
          };
          img.onerror = () => slot.remove();
          img.src = post.sizes.medium.mediaUrl;
          link.append(img, canvas);
          link.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && cover(canvas, 0.3, 380));
          slot.append(link);
        });
      } catch {
        grid.hidden = true;
      }
    },
    { rootMargin: '300px' },
  );
  near.observe(grid);
}
