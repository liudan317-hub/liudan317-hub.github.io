(() => {
  const visible = new Set();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const play = video => {
    // A browser may require a gesture even for muted inline video.
    video.play().catch(error => {
      if (error.name !== 'AbortError') video.controls = true;
    });
  };
  function syncMotion() {
    for (const video of visible) {
      if (reduced.matches || document.hidden) video.pause();
      else play(video);
    }
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else {
        visible.delete(entry.target);
        entry.target.pause();
      }
    }
    syncMotion();
  });
  document.querySelectorAll('[data-loop]').forEach(video => observer.observe(video));
  reduced.addEventListener('change', syncMotion);
  document.addEventListener('visibilitychange', syncMotion);
  syncMotion();

  const studio = document.getElementById('studio');
  const steps = [...document.querySelectorAll('.steps button')];
  function updateStep() {
    const active = steps.filter(step => studio.currentTime >= Number(step.dataset.time)).at(-1);
    steps.forEach(step => {
      if (step === active) step.setAttribute('aria-current','step');
      else step.removeAttribute('aria-current');
    });
  }
  // Local previews without HTTP range support need the whole clip for seeking.
  let previewClip;
  let selectedStep;
  steps.forEach(button => button.addEventListener('click', async () => {
    selectedStep = button;
    const time = Number(button.dataset.time);
    const canSeek = studio.seekable.length && studio.seekable.end(0) >= time;
    if (time && !canSeek && ['127.0.0.1', 'localhost'].includes(location.hostname)) {
      try {
        previewClip ??= fetch(studio.src).then(async response => {
          if (!response.ok) throw new Error(response.statusText);
          return URL.createObjectURL(await response.blob());
        });
        const url = await previewClip;
        if (selectedStep === button && studio.src !== url) studio.src = url;
      } catch {
        previewClip = null;
      }
    }
    if (selectedStep !== button) return;
    studio.currentTime = time;
    play(studio);
    updateStep();
  }));
  studio.addEventListener('timeupdate', updateStep);
  studio.addEventListener('seeked', updateStep);
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) studio.pause();
  }).observe(studio);
})();
