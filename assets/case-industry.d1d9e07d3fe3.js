(() => {
  const chapterLinks = [...document.querySelectorAll('.case-chapters a[href^="#"]')];
  const followRail = document.querySelector('.case-chapters-inner[data-follow-current]');
  const chapterSections = chapterLinks.map(link => ({
    link,
    section: document.getElementById(link.hash.slice(1))
  })).filter(item => item.section);

  const updateProgress = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const progress = max > 0 ? `${Math.min(100, Math.max(0, window.scrollY / max * 100))}%` : '0%';
    document.documentElement.style.setProperty('--scroll-progress', progress);

    if (chapterSections.length) {
      const rail = followRail?.getBoundingClientRect();
      const threshold = rail ? rail.bottom + 2 : Math.min(220, window.innerHeight * .34);
      // A short final chapter may never reach the sticky bar on tall screens.
      const atEnd = max > 0 && window.scrollY >= max - 1;
      const active = atEnd ? chapterSections.at(-1) :
        chapterSections.filter(item => item.section.getBoundingClientRect().top <= threshold).at(-1)
          ?? (rail ? chapterSections[0] : null);
      // Reveal a newly active chapter without moving the page or interrupting a manual swipe.
      if (rail && !active.link.hasAttribute('aria-current') && followRail.scrollWidth > followRail.clientWidth) {
        const link = active.link.getBoundingClientRect();
        if (link.left < rail.left) followRail.scrollLeft += link.left - rail.left - 18;
        else if (link.right > rail.right) followRail.scrollLeft += link.right - rail.right + 18;
      }
      chapterSections.forEach(item => {
        if (item === active) item.link.setAttribute('aria-current', 'location');
        else item.link.removeAttribute('aria-current');
      });
    }
  };
  updateProgress();
  requestAnimationFrame(updateProgress);
  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress);
  window.addEventListener('hashchange', updateProgress);
  window.addEventListener('pageshow', updateProgress);

  const stage = document.querySelector('.gaze-stage');
  const avatar = stage?.querySelector('.gaze-avatar');
  const pupils = avatar ? [...avatar.querySelectorAll('.gaze-pupil')] : [];
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (stage && !stage.querySelector('.hero-dots') && avatar && pupils.length && finePointer && !reducedMotion) {
    let pointer = null;
    let frame = 0;
    const renderGaze = () => {
      frame = 0;
      const rect = avatar.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const dx = pointer ? Math.max(-5.5, Math.min(5.5, (pointer.x - centerX) / 60)) : 0;
      const dy = pointer ? Math.max(-3.2, Math.min(3.2, (pointer.y - centerY) / 85)) : 0;
      pupils.forEach(pupil => {
        pupil.setAttribute('cx', (Number(pupil.dataset.baseX) + dx).toFixed(2));
        pupil.setAttribute('cy', (Number(pupil.dataset.baseY) + dy).toFixed(2));
      });
      if (pointer) {
        const fieldRect = stage.querySelector('.hero-dot-field').getBoundingClientRect();
        stage.style.setProperty('--cursor-x', `${pointer.x - fieldRect.left}px`);
        stage.style.setProperty('--cursor-y', `${pointer.y - fieldRect.top}px`);
      }
    };
    const requestGaze = () => { if (!frame) frame = requestAnimationFrame(renderGaze); };
    stage.addEventListener('pointermove', event => {
      pointer = { x: event.clientX, y: event.clientY };
      requestGaze();
    }, { passive: true });
    stage.addEventListener('pointerleave', () => {
      pointer = null;
      stage.style.removeProperty('--cursor-x');
      stage.style.removeProperty('--cursor-y');
      requestGaze();
    });
  }
})();

;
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

;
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

;
(() => {
  const nav = document.querySelector('.project-jump');
  if (!nav) return;
  const button = nav.querySelector('.project-jump-toggle');
  const list = nav.querySelector('#project-jump-list');
  const header = document.querySelector('.site-header');

  if (nav.closest('.site-header')) {
    // Case menus contain real page links, including for offline use.
    list.addEventListener('click', event => {
      if (event.target.closest('a')) show(false);
    });
  } else {
    setupHome();
  }
  nav.hidden = false;

  let hoverTimer;
  let preview = false;
  function show(open, hovering = false) {
    clearTimeout(hoverTimer);
    preview = hovering;
    button.setAttribute('aria-expanded', String(open));
    list.hidden = !open;
    if (open) {
      // Only scroll the list, never the page behind the menu.
      const current = list.querySelector('a[aria-current]');
      list.scrollTop = current ? current.offsetTop - (list.clientHeight - current.offsetHeight) / 2 : 0;
    }
  }

  button.addEventListener('click', () => show(preview || list.hidden));
  nav.addEventListener('pointerenter', event => {
    clearTimeout(hoverTimer);
    if (event.pointerType === 'mouse' && list.hidden) {
      hoverTimer = setTimeout(() => show(true, true), 160);
    }
  });
  nav.addEventListener('pointerleave', () => {
    clearTimeout(hoverTimer);
    if (preview && !list.contains(document.activeElement)) hoverTimer = setTimeout(() => show(false), 120);
  });
  document.addEventListener('pointerdown', event => {
    if (!list.hidden && !nav.contains(event.target)) show(false);
  });
  nav.addEventListener('focusout', event => {
    if (event.relatedTarget && !nav.contains(event.relatedTarget)) show(false);
  });
  document.addEventListener('keydown', event => {
    if (list.hidden) return;
    if (event.key === 'Escape') {
      show(false);
      button.focus({ preventScroll: true });
    }
  });

  function setupHome() {
    const projects = [...document.querySelectorAll('#selected-projects > .project-card[id]')].map(card => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = '#' + card.id;
      // Join cover lines without splitting Chinese phrases or merging APP and 7.0.
      link.textContent = card.querySelector('h3').innerText.trim()
        .replace(/\n(?=[A-Za-z0-9])/g, ' ').replace(/\n/g, '');
      item.append(link);
      list.append(item);
      return { link, card };
    });
    if (!projects.length) return;

    const explore = document.querySelector('.hero-bottom-actions');
    const intro = document.querySelector('.hero-bottom > div:first-child');
    const cards = document.getElementById('selected-projects');
    // Line up with the hero action on entry. On short phones keep the bio clear.
    function alignTrigger() {
      const action = explore.getBoundingClientRect();
      const gap = Math.round(innerHeight - action.bottom - scrollY);
      const text = intro.getBoundingClientRect();
      const inset = innerWidth <= 600 && gap < 0 && text.bottom + scrollY > innerHeight - 68
        ? Math.round(innerHeight - text.top - scrollY + 12) : gap;
      nav.style.setProperty('--start-inset', inset > 0 && inset <= 128 ? inset + 'px' : '');
    }

    let active;
    let frame;
    function update() {
      frame = 0;
      const top = header.getBoundingClientRect().bottom;
      const middle = (top + innerHeight) / 2;
      const bounds = cards.getBoundingClientRect();
      // Keep one selection in the gaps between adjacent works.
      const next = bounds.top <= middle && bounds.bottom >= middle
        ? projects.find(({ card }) => card.getBoundingClientRect().bottom >= middle)
        : null;
      nav.toggleAttribute('data-start', scrollY < 64);
      if (next === active) return;
      active?.link.removeAttribute('aria-current');
      active = next;
      active?.link.setAttribute('aria-current', 'location');
    }
    const queueUpdate = () => { if (!frame) frame = requestAnimationFrame(update); };
    addEventListener('scroll', queueUpdate, { passive: true });
    addEventListener('resize', queueUpdate);
    addEventListener('pageshow', queueUpdate);
    // The animated hero adjusts its top margin to fit the viewport.
    new ResizeObserver(() => { alignTrigger(); queueUpdate(); }).observe(document.querySelector('main'));
    alignTrigger();
    update();

    list.addEventListener('click', event => {
      const clicked = event.target.closest('a');
      const target = projects.find(({ link }) => link === clicked);
      if (!target || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(false);
      const { card, link } = target;
      const rect = card.getBoundingClientRect();
      const top = header.getBoundingClientRect().bottom;
      const offset = top + Math.max(0, (innerHeight - top - rect.height) / 2);
      const distance = rect.top - offset;
      if (location.hash !== link.hash) history.pushState(null, '', link.hash);
      // Skip long flights through intervening covers. Short jumps respect reduced motion.
      window.scrollBy({ top: distance, behavior: Math.abs(distance) > innerHeight ? 'instant' : 'auto' });
      card.querySelector('.project-art').focus({ preventScroll: true });
    });
  }
})();

;
// Reuse the same poster and video decoder across both layouts.
(() => {
  const film = document.querySelector('#project-industry .ix-film');
  if (!film) return;
  const poster = film.querySelector('img');
  const video = film.querySelector('video');
  const mobile = matchMedia('(max-width: 600px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const grid = document.createElement('canvas');
  grid.setAttribute('aria-hidden', 'true');
  const ctx = grid.getContext('2d');
  if (!ctx) return;
  const cover = film.parentElement;
  // Downsample only the empty product margins to avoid stretching video grain into streaks.
  const strip = document.createElement('canvas');
  strip.width = 128;
  strip.height = 80;
  const edge = strip.getContext('2d');
  if (!edge) return;
  edge.imageSmoothingQuality = 'high';
  const portraitShiftPx = 14;
  const hook = cover.querySelector('.hook');
  let layout;

  // Move the subjects inside their panel, leaving all dividers and products anchored.
  function portraitLayout(left, top, width, height, boundary) {
    const fade = ctx.createLinearGradient(left, 0, left + width, 0);
    for (const [pos, opacity] of [[0,0],[.025,.14],[.08,.86],[.11,1],[.89,1],[.92,.86],[.975,.14],[1,0]]) {
      fade.addColorStop(pos, 'rgba(0,0,0,' + opacity + ')');
    }
    return { left, top, width, height, boundary, fade };
  }

  function resize() {
    const pageScale = Number(getComputedStyle(document.documentElement).getPropertyValue('--page-scale')) || 1;
    const bounds = cover.getBoundingClientRect();
    const width = bounds.width / pageScale;
    if (!width) return;
    grid.className = mobile.matches ? 'ix-portrait' : 'ix-wide';
    if (mobile.matches) {
      grid.width = 1000;
      grid.height = 928;
      // Translate from the compact grid's original anchor in CSS pixels.
      const left = -Math.round(grid.width * 40 / 1216) + Math.round(portraitShiftPx * grid.width / width);
      layout = { portrait: portraitLayout(left, 284, 427, 644, 427) };
    } else {
      grid.width = Math.min(3080, Math.round(width * Math.max(2, devicePixelRatio)));
      grid.height = Math.round(grid.width * bounds.height / bounds.width);
      const end = Math.max(...Array.from(hook.children, li => li.getBoundingClientRect().right));
      const textEnd = (end - bounds.left) / bounds.width;
      layout = wideLayout(grid.width / width, textEnd);
    }
    ctx.imageSmoothingQuality = 'high';
    update();
  }

  // A single source contains the portrait and three product shots. Fit each
  // product without cutting off its motion, then extend only the studio edges.
  function tile(source, x, y, w, h, maxWidth = w, maxHeight = h, alignX = .5, alignY = .5) {
    // Exclude a few edge pixels where the source dividers bleed into the video.
    const [sx, sy, sourceW, sourceH] = source;
    const sw = sourceW - 8, sh = sourceH - 8;
    const factor = Math.min(maxWidth / sw, maxHeight / sh);
    const dw = Math.round(sw * factor), dh = Math.round(sh * factor);
    const dx = x + Math.round((w - dw) * alignX);
    const dy = y + Math.round((h - dh) * alignY);
    return { source: [sx + 4, sy + 4, sw, sh], x, y, w, h, dx, dy, dw, dh };
  }

  function wideLayout(ratio, textEnd) {
    const { width, height } = grid;
    const line = Math.max(2, Math.round(width * .002));
    const divider = Math.round(width * .398 - 50 * ratio);
    const tall = height > width * .60;
    const badge = Math.round(width * (tall ? .787 : .752));
    // A long single row sometimes runs under the badge on small tablets.
    const fullRow = !tall && textEnd > .75;
    const row = Math.round(height * (tall ? .50 : fullRow ? .45 : .475));
    const lower = height - row - line;
    const faceH = Math.round(Math.max(width * .458, Math.min(height, width * .47)));
    const faceW = Math.round(faceH * 933 / 1410);
    // Keep the portrait at its original horizontal anchor as the grid grows.
    const center = Math.max(.14 * width, .244 * width - 90 * ratio) + portraitShiftPx * ratio;
    const left = Math.round(center - faceW / 2);
    const portrait = portraitLayout(left, 0, faceW, faceH, divider - line);
    if (faceH < height) {
      portrait.bottom = ctx.createLinearGradient(0, faceH * .82, 0, faceH);
      portrait.bottom.addColorStop(0, '#000');
      portrait.bottom.addColorStop(1, 'transparent');
    }
    // Leave space for the two-column description on narrow covers.
    const space = badge - width * (textEnd + .013);
    const deviceWidth = tall ? Math.max(width * .22, Math.min(space, width * .334)) : width * .315;
    const products = [
      tile([941, 0, 1567, 732], divider, 0, width - divider, row),
      tile([941, 741, 967, 669], divider, row + line, badge - line - divider, lower,
        deviceWidth, lower * (tall ? .95 : .77), tall ? .98 : .81, tall ? .58 : .08),
      tile([1917, 741, 591, 669], badge, row + line, width - badge, lower,
        width - badge, fullRow ? lower * .65 : lower, .5, fullRow ? .02 : .5)
    ];
    return { portrait, products, divider, row, badge, line };
  }

  // Sample once on resize. The surrounding backdrop and dividers do not move.
  function fillMargins(frame, { source, x, y, w, h, dx, dy, dw, dh }) {
    const sw = strip.width, sh = strip.height;
    edge.drawImage(frame, ...source, 0, 0, sw, sh);
    const u = [x, dx, dx + dw, x + w], v = [y, dy, dy + dh, y + h];
    const cols = [0, 1, sw - 1, sw], rows = [0, 1, sh - 1, sh];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        if ((i === 1 && j === 1) || u[i] === u[i+1] || v[j] === v[j+1]) continue;
        ctx.drawImage(strip, cols[i], rows[j], cols[i+1]-cols[i], rows[j+1]-rows[j],
          u[i], v[j], u[i+1]-u[i], v[j+1]-v[j]);
      }
    }
  }

  function drawPortrait(frame, panel) {
    const { left, top, width, height, boundary, fade } = panel;
    // Feather both edges onto the same studio background, without sampling the white divider.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, boundary, height);
    ctx.clip();
    ctx.clearRect(0, top, boundary, height);
    ctx.drawImage(frame, 0, 0, 933, 1410, left, top, width, height);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = fade;
    ctx.fillRect(0, top, boundary, height);
    if (panel.bottom) {
      ctx.fillStyle = panel.bottom;
      ctx.fillRect(0, top, boundary, height);
    }
    ctx.globalCompositeOperation = 'destination-over';
    if (panel.bottom) {
      ctx.fillStyle = '#afb8cb';
      ctx.fillRect(0, top, boundary, height);
    } else {
      ctx.drawImage(frame, 0, 0, 12, 12, 0, top, boundary, height);
    }
    ctx.restore();
  }

  function drawWide(frame) {
    const { portrait, products, divider, row, badge, line } = layout;
    if (!layout.painted) {
      ctx.fillStyle = '#afb8cb';
      ctx.fillRect(0, 0, grid.width, grid.height);
      ctx.fillStyle = '#f6f7fb';
      ctx.fillRect(divider - line, 0, line, grid.height);
      ctx.fillRect(divider, row, grid.width - divider, line);
      ctx.fillRect(badge - line, row + line, line, grid.height - row - line);
      for (const product of products) fillMargins(frame, product);
      layout.painted = true;
    }
    drawPortrait(frame, portrait);
    for (const { source, dx, dy, dw, dh } of products) {
      ctx.drawImage(frame, ...source, dx, dy, dw, dh);
    }
  }

  // The 2508 × 1410 source has a 6px vertical divider and a 7px horizontal divider.
  // Preserve the original tile proportions and leave the dividers out of each crop.
  function drawMobile(frame) {
    ctx.fillStyle = '#f4f5fa';
    ctx.fillRect(0, 0, 1000, 928);
    drawPortrait(frame, layout.portrait);
    ctx.drawImage(frame, 1917, 741,  591,  669, 431, 284, 569, 644);
    ctx.drawImage(frame,  941,   0, 1567,  732,   0,   0, 594, 280);
    ctx.drawImage(frame,  941, 741,  967,  669, 598,   0, 402, 280);
  }

  function draw(frame) {
    if (mobile.matches) drawMobile(frame);
    else drawWide(frame);
    if (!grid.isConnected) film.append(grid);
  }

  let pending;
  const byFrame = typeof video.requestVideoFrameCallback === 'function';
  function update() {
    if (pending !== undefined) {
      if (byFrame) video.cancelVideoFrameCallback(pending);
      else cancelAnimationFrame(pending);
      pending = undefined;
    }
    if (!layout) return;
    if (!reduce.matches && video.readyState >= 2 && video.hasAttribute('data-playing')) {
      draw(video);
      if (!video.paused) {
        pending = byFrame ? video.requestVideoFrameCallback(nextFrame) : requestAnimationFrame(nextFrame);
      }
    } else if (poster.naturalWidth) {
      draw(poster);
    }
  }
  function nextFrame() {
    pending = undefined;
    update();
  }
  poster.addEventListener('load', update);
  video.addEventListener('playing', update);
  video.addEventListener('pause', update);
  mobile.addEventListener('change', resize);
  reduce.addEventListener('change', update);
  const sizes = new ResizeObserver(resize);
  sizes.observe(cover);
  for (const item of hook.children) sizes.observe(item);
  resize();
})();

