/** Resume links open the reader. Without JavaScript, or with a new-tab click, they open the PDF itself. */
export function startReader() {
  const reader = document.querySelector<HTMLDialogElement>('#reader')!;
  document.addEventListener('click', (e) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>(`a[href="${reader.dataset.href}"]`);
    if (!link || link.closest('#reader') || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    reader.showModal();
    reader.querySelector('.reader-page')!.scrollTop = 0;
  });
  reader.querySelector('button')!.addEventListener('click', () => reader.close());
  // A click outside the panel lands on the dialog itself.
  reader.addEventListener('click', (e) => e.target === reader && reader.close());
}
