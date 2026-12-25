(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Set();
  const pausedByViewer = new Set();

  function sync(video) {
    if (!visible.has(video) || document.hidden) {
      video.pause();
    } else if (video.src && !motion.matches && !pausedByViewer.has(video) && video.paused) {
      // Native controls remain available if the browser blocks playback.
      video.play().catch(() => {});
    }
  }

  const observer = new IntersectionObserver(entries => {
    for (const { target, intersectionRatio } of entries) {
      if (intersectionRatio >= 0.16) visible.add(target);
      else visible.delete(target);
      sync(target);
    }
  }, { threshold: 0.16 });

  // The local preview server ignores Range requests. Buffer each nearby
  // clip once so that the native timeline can seek across the whole film.
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
  const prepare = new IntersectionObserver(entries => {
    for (const { target: video, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      prepare.unobserve(video);
      const source = video.dataset.src;
      fetch(source)
        .then(response => {
          if (!response.ok) throw new Error('Video unavailable');
          return response.blob();
        })
        .then(blob => { video.src = URL.createObjectURL(blob); })
        .catch(() => { video.src = source; })
        .finally(() => sync(video));
    }
  }, { rootMargin: '600px 0px' });

  document.querySelectorAll('.rules-film video').forEach(video => {
    video.addEventListener('pause', () => {
      if (visible.has(video) && !document.hidden) pausedByViewer.add(video);
    });
    video.addEventListener('play', () => pausedByViewer.delete(video));
    if (local) {
      video.dataset.src = video.src;
      video.removeAttribute('src');
      prepare.observe(video);
    }
    observer.observe(video);
  });
  document.addEventListener('visibilitychange', () => visible.forEach(sync));
})();
