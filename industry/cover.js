// Each visible cover loads and plays its silent loop only when in view.
document.querySelectorAll('.project-art video[data-src], .industry-visual > video[data-src]').forEach(video => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let inView = !('IntersectionObserver' in window);

  const still = () => video.removeAttribute('data-playing');
  const sync = () => {
    if (!inView || document.hidden || reduced.matches) {
      video.pause();
      if (reduced.matches) still();
      return;
    }
    if (!video.hasAttribute('src')) {
      video.muted = true;
      video.src = video.dataset.src;
    }
    video.play().catch(error => {
      if (error.name !== 'AbortError') still();
    });
  };

  video.addEventListener('playing', () => video.setAttribute('data-playing', ''));
  video.addEventListener('error', still);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      // A direct jump to the project can report both positions in one callback.
      inView = entries[entries.length - 1].isIntersecting;
      sync();
    });
    observer.observe(video.parentElement);
  }
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => video.pause());
  window.addEventListener('pageshow', sync);
  sync();
});
