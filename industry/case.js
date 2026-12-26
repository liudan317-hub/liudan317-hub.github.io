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
    const original = 'industry/home/' + prefix + number + '.png';
    img.src = {"industry/home/explode-01.png":"assets/media/industry/home/explode-01.fed05dba2261.webp","industry/home/explode-02.png":"assets/media/industry/home/explode-02.2c16be1a7a64.webp","industry/home/explode-03.png":"assets/media/industry/home/explode-03.873827fedd6a.webp","industry/home/explode-04.png":"assets/media/industry/home/explode-04.93f97795369f.webp","industry/home/explode-05.png":"assets/media/industry/home/explode-05.4940e3d4a84d.webp","industry/home/explode-06.png":"assets/media/industry/home/explode-06.051c2608f452.webp","industry/home/explode-07.png":"assets/media/industry/home/explode-07.0effeff891ff.webp","industry/home/explode-08.png":"assets/media/industry/home/explode-08.7fa0b3390690.webp","industry/home/explode-09.png":"assets/media/industry/home/explode-09.e63df204f75d.webp","industry/home/explode-10.png":"assets/media/industry/home/explode-10.186c5383df86.webp","industry/home/explode-11.png":"assets/media/industry/home/explode-11.ea77078acb88.webp","industry/home/explode-12.png":"assets/media/industry/home/explode-12.45ac55a52746.webp","industry/home/explode-13.png":"assets/media/industry/home/explode-13.ccf08bd17506.webp","industry/home/explode-14.png":"assets/media/industry/home/explode-14.35a8e9d2a237.webp","industry/home/explode-15.png":"assets/media/industry/home/explode-15.759049a39c3b.webp","industry/home/explode-16.png":"assets/media/industry/home/explode-16.5f618d2235c5.webp","industry/home/explode-17.png":"assets/media/industry/home/explode-17.0b6831cc6aa9.webp","industry/home/explode-18.png":"assets/media/industry/home/explode-18.0516dc2cb017.webp","industry/home/explode-19.png":"assets/media/industry/home/explode-19.33ef4f9c7f37.webp","industry/home/explode-20.png":"assets/media/industry/home/explode-20.785df64a1520.webp","industry/home/explode-21.png":"assets/media/industry/home/explode-21.7e9283634b3b.webp","industry/home/explode-22.png":"assets/media/industry/home/explode-22.2c4a90c6ee99.webp","industry/home/explode-23.png":"assets/media/industry/home/explode-23.c233f293b231.webp","industry/home/explode-24.png":"assets/media/industry/home/explode-24.df865fe2b3ee.webp","industry/home/explode-25.png":"assets/media/industry/home/explode-25.4307e2bb8282.webp","industry/home/explode-26.png":"assets/media/industry/home/explode-26.034f53087796.webp","industry/home/explode-27.png":"assets/media/industry/home/explode-27.249f384c38b6.webp","industry/home/explode-28.png":"assets/media/industry/home/explode-28.f565a35ad0a8.webp","industry/home/explode-29.png":"assets/media/industry/home/explode-29.bd8124d7b917.webp","industry/home/explode-30.png":"assets/media/industry/home/explode-30.59d0d2fff8fd.webp","industry/home/zoom-01.png":"assets/media/industry/home/zoom-01.751e61f549cf.webp","industry/home/zoom-02.png":"assets/media/industry/home/zoom-02.29110361dd24.webp","industry/home/zoom-03.png":"assets/media/industry/home/zoom-03.e89a2f6daf4e.webp","industry/home/zoom-04.png":"assets/media/industry/home/zoom-04.8abd3b2ce9d9.webp","industry/home/zoom-05.png":"assets/media/industry/home/zoom-05.371062774f53.webp","industry/home/zoom-06.png":"assets/media/industry/home/zoom-06.37c151938d7b.webp","industry/home/zoom-07.png":"assets/media/industry/home/zoom-07.4d10550e4302.webp","industry/home/zoom-08.png":"assets/media/industry/home/zoom-08.44c1e71957a4.webp","industry/home/zoom-09.png":"assets/media/industry/home/zoom-09.c7c11a92d728.webp","industry/home/zoom-10.png":"assets/media/industry/home/zoom-10.f746ba1acc5f.webp","industry/home/zoom-11.png":"assets/media/industry/home/zoom-11.ec8dfa8b4fcb.webp","industry/home/zoom-12.png":"assets/media/industry/home/zoom-12.dee8e6710652.webp","industry/home/zoom-13.png":"assets/media/industry/home/zoom-13.f311eb4c3139.webp","industry/home/zoom-14.png":"assets/media/industry/home/zoom-14.86981e80a4f8.webp","industry/home/zoom-15.png":"assets/media/industry/home/zoom-15.ef46d6c0dbac.webp","industry/home/zoom-16.png":"assets/media/industry/home/zoom-16.1a0c8cb581c3.webp","industry/home/zoom-17.png":"assets/media/industry/home/zoom-17.1327fb5bec56.webp","industry/home/zoom-18.png":"assets/media/industry/home/zoom-18.b7e901cebd22.webp","industry/home/zoom-19.png":"assets/media/industry/home/zoom-19.637273fcbcbb.webp","industry/home/zoom-20.png":"assets/media/industry/home/zoom-20.fc102477c0b6.webp","industry/home/zoom-21.png":"assets/media/industry/home/zoom-21.f8bb621dfa0a.webp","industry/home/zoom-22.png":"assets/media/industry/home/zoom-22.503a83508d10.webp","industry/home/zoom-23.png":"assets/media/industry/home/zoom-23.0c3a68335245.webp","industry/home/zoom-24.png":"assets/media/industry/home/zoom-24.c56d94c16d52.webp","industry/home/zoom-25.png":"assets/media/industry/home/zoom-25.1699bdb164a2.webp"}[original] || original;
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
