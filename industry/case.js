(() => {
  'use strict';
  // Display the same six live results as the standalone workbench at the width of the case study.
  const stage = document.querySelector('.workbench-stage');
  new ResizeObserver(([entry]) => {
    stage.style.setProperty('--studio-scale', entry.contentRect.width / stage.querySelector('iframe').offsetWidth);
  }).observe(stage);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Each film owns its own playback state, including explicit viewer pauses.
  function watchFilm(movie, minimum = 0) {
    let visible = false, userPaused = false;

    // The local preview server has no byte ranges. A Blob preserves native seeking.
    function syncFilm() {
      if (!visible || document.hidden) movie.pause();
      else if (movie.src && !userPaused && !reduced.matches) movie.play().catch(() => {});
    }
    movie.addEventListener('pause', () => {
      if (visible && !document.hidden) userPaused = true;
    });
    movie.addEventListener('play', () => { userPaused = false; });
    if (location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
      const file = movie.src;
      movie.removeAttribute('src');
      new IntersectionObserver(async ([entry], observer) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        try {
          const result = await fetch(file);
          if (!result.ok) throw new Error('Missing reel');
          movie.src = URL.createObjectURL(await result.blob());
        } catch {
          movie.src = file;
        }
        syncFilm();
      }, { rootMargin: '850px' }).observe(movie);
    }
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= minimum;
      syncFilm();
    }, { threshold: [0, minimum] }).observe(movie);
    document.addEventListener('visibilitychange', syncFilm);
  }

  watchFilm(document.getElementById('ix-reel'));
  const looks = document.getElementById('ix-looks');
  const rows = document.querySelectorAll('.look-board tbody tr');
  // A 2.4-second opening in the first look precedes four 2.4-second rotations.
  function markLook() {
    const t = looks.currentTime;
    const active = t < 4.8 ? 0 : t < 7.2 ? 1 : t < 9.6 ? 2 : 3;
    rows.forEach((row, i) => row.classList.toggle('on-film', i === active));
  }
  looks.addEventListener('timeupdate', markLook);
  looks.addEventListener('seeked', markLook);
  markLook();
  watchFilm(looks, .25);

  const canvas = document.getElementById('ix-product');
  const ctx = canvas.getContext('2d');
  const still = canvas.parentElement.querySelector('.ix-still');
  const frames = [], stops = [0, 24, 54];
  // The final component labels stay visible for 1.6s before the next pass.
  const cycleMs = 2080 + 1000 + 1600;
  let shown = -1, nearby = false, inView = false, loading = false, ready = false;
  let elapsed = 0, previous = null, animation = 0;

  async function loadFrame(i) {
    if (frames[i]) return;
    const prefix = i < 25 ? 'zoom-' : 'explode-';
    const number = String(i < 25 ? i + 1 : i - 24).padStart(2, '0');
    const img = new Image();
    img.src = 'industry/home/' + prefix + number + '.png';
    await img.decode();
    frames[i] = img;
  }
  function paint(i) {
    if (shown === i) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Align the two source sequences at the handover frame.
    if (i < 25) ctx.drawImage(frames[i], 80, -84);
    else ctx.drawImage(frames[i], 86, -37, 574.56, 1021.44);
    still.hidden = true;
    canvas.parentElement.dataset.ready = String(stops.indexOf(i));
    shown = i;
  }
  function tick(time) {
    if (previous !== null) elapsed = (elapsed + time - previous) % cycleMs;
    previous = time;
    // Hold the full view, zoom for 0.8s, hold the motor, then separate for 1s.
    if (elapsed < 1320) paint(Math.max(0, Math.floor((elapsed - 520) * .03)));
    else if (elapsed < 2080) paint(24);
    else paint(Math.min(54, 25 + Math.floor((elapsed - 2080) * .03)));
    animation = requestAnimationFrame(tick);
  }

  async function prepare() {
    if (reduced.matches) return loadFrame(54);
    await Promise.all(stops.map(loadFrame));
    let cursor = 1;
    async function worker() {
      while (cursor < 54) await loadFrame(cursor++);
    }
    await Promise.all(Array.from({ length: 4 }, worker));
    ready = true;
  }

  async function syncDemo() {
    cancelAnimationFrame(animation);
    previous = null;
    if (!nearby || document.hidden || loading) return;
    if (reduced.matches ? !frames[54] : !ready) {
      loading = true;
      try {
        await prepare();
      } catch {
        // Keep the static product visible and retry when the section re-enters view.
        return;
      } finally {
        loading = false;
      }
      return syncDemo();
    }
    if (reduced.matches) paint(54);
    else if (inView) animation = requestAnimationFrame(tick);
  }

  new IntersectionObserver(([entry]) => {
    nearby = entry.isIntersecting;
    syncDemo();
  }, { rootMargin: '600px' }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= .35;
    syncDemo();
  }, { threshold: [0, .35] }).observe(canvas);
  reduced.addEventListener('change', syncDemo);
  document.addEventListener('visibilitychange', syncDemo);
})();
