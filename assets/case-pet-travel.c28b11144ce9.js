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
(() => {
  // Screen coordinates refer to the two original 1500 × 3248 mockups.
  function layer(image, x, y, width, height, scale = 1) {
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    canvas.style.left = (100 * x / image.naturalWidth) + '%';
    canvas.style.top = (100 * y / image.naturalHeight) + '%';
    canvas.style.width = (100 * width / image.naturalWidth) + '%';
    canvas.style.height = (100 * height / image.naturalHeight) + '%';
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    image.parentElement.append(canvas);
    return ctx;
  }

  function makeEars(image) {
    const ctx = layer(image, 555, 1490, 420, 270);
    const fur = () => ctx.drawImage(image, 555, 1490, 420, 270, 0, 0, 420, 270);

    // Trace the fur just inside each silhouette. The forehead stays in front.
    const left = new Path2D('M118 245 C111 226 93 210 89 185 C80 147 81 91 96 79 Q99 76 104 76 Q110 72 119 76 C145 84 182 112 199 139 L190 240 Z');
    const right = new Path2D('M242 126 C253 95 267 68 281 56 Q310 31 326 54 C349 82 364 146 346 192 L265 196 Z');
    const forehead = new Path2D('M0 0 H420 V188 L347 191 Q307 128 242 126 Q235 140 199 139 C131 182 139 217 118 246 L0 268 Z');

    // Continue the mountain colours behind the two resting silhouettes.
    const mountain = ctx.createLinearGradient(134, 72, 115, 240);
    mountain.addColorStop(0, '#6cc1ee');
    mountain.addColorStop(.36, '#76c5e8');
    mountain.addColorStop(.58, '#66b4d7');
    mountain.addColorStop(.68, '#abd6bf');
    mountain.addColorStop(1, '#d3e392');
    const snow = ctx.createLinearGradient(262, 71, 317, 110);
    snow.addColorStop(0, '#80caf2');
    snow.addColorStop(.44, '#88d1fb');
    snow.addColorStop(.55, '#c1e4f6');
    snow.addColorStop(1, '#c8e3f7');

    // Project each ear about its own sloping root, so the tips move most.
    function flick(shape, sky, x, y, nx, ny, angle) {
      ctx.fillStyle = ctx.strokeStyle = sky;
      ctx.lineWidth = 9;
      ctx.fill(shape);
      ctx.stroke(shape);
      const s = Math.sin(angle), c = Math.cos(angle) - 1;
      const dx = nx * c - ny * s, dy = ny * c + nx * s;
      ctx.save();
      ctx.translate(x, y);
      ctx.transform(1 + dx * nx, dy * nx, dx * ny, 1 + dy * ny, 0, 0);
      ctx.translate(-x, -y);
      ctx.clip(shape);
      fur();
      ctx.restore();
    }

    // A short flick, an overshoot and a smaller settling movement.
    function twitch(t) {
      if (t <= 0 || t >= 850) return 0;
      const phase = t / 850;
      return Math.sin(phase * Math.PI * 4) * Math.exp(-4 * phase) * 1.56;
    }

    let resting = true;
    return time => {
      const a = -0.44 * twitch(time - 260) - 0.30 * twitch(time - 2940);
      const b =  0.36 * twitch(time - 345) + 0.42 * twitch(time - 2840);
      if (!a && !b && resting) return;
      resting = !a && !b;
      ctx.clearRect(0, 0, 420, 270);
      ctx.save();
      ctx.clip(forehead);
      if (a) flick(left, mountain, 149, 193, -.80, -.60, a);
      if (b) flick(right, snow, 299, 158, .53, -.848, b);
      ctx.restore();
      ctx.canvas.style.opacity = Math.min(1, 18 * Math.max(Math.abs(a), Math.abs(b)));
    };
  }

  function makeRoute(image) {
    // The trace uses the map's local coordinates, starting 735px from the top.
    const ctx = layer(image, 0, 735, 1500, 2170, .5);
    const stops = [[200,329], [692,496], [1220,400], [1188,961], [730,1002],
      [180,1023], [396,1475], [674,1489,20], [952,1514], [214,2000],
      [812,2100], [1280,1891]];
    const curve = [
      'M200 329 C355 442 500 506 692 496 S1060 450 1220 400',
      'C1420 338 1463 490 1426 742 C1404 883 1360 934 1188 972',
      'C1090 991 894 990 730 1002 C567 1008 342 959 180 1023',
      'C11 1092 124 1415 396 1482 C457 1498 590 1494 674 1492',
      'C818 1487 931 1462 952 1514',
      'C920 1546 624 1576 600 1683 C569 1837 517 1921 462 1942',
      'C334 1992 278 1979 214 1983 L214 2000',
      'C273 2062 653 2101 812 2099 Q1146 2070 1280 1891'
    ].join(' ');
    const path = new Path2D(curve);
    const guide = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    guide.setAttribute('d', curve);
    const length = guide.getTotalLength();

    // Keep the original stop rings, check mark and avatar in front of the ink.
    const paper = new Path2D();
    paper.rect(0, 0, 1500, 2170);
    for (const [x, y, radius = 24] of stops) {
      paper.moveTo(x + radius, y);
      paper.arc(x, y, radius, 0, Math.PI * 2);
    }
    const clamp = n => Math.min(1, Math.max(0, n));
    function stroke(color, width, dash) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.stroke(path);
    }
    let previous;
    return time => {
      const t = clamp((time - 350) / 4210);
      const ink = clamp((5480 - time) / 580);
      if (previous === t * ink) return;
      previous = t * ink;
      const distance = (t - Math.sin(2 * Math.PI * t) * .07) * length;
      ctx.clearRect(0, 0, 1500, 2170);
      ctx.save();
      ctx.clip(paper, 'evenodd');
      ctx.lineCap = 'round';
      ctx.lineDashOffset = 0;
      stroke('#efd4b7', 24, []);
      ctx.globalAlpha = ink;
      stroke('#de7013', 11, [13, 21]);
      ctx.globalAlpha = 1;
      if (t < 1) {
        ctx.lineCap = 'butt';
        ctx.lineDashOffset = -distance;
        stroke('#efd4b7', 18, [length, length]);
      }
      ctx.restore();
      if (t > 0 && t < 1) {
        const { x, y } = guide.getPointAtLength(distance);
        ctx.save();
        ctx.globalAlpha = clamp(Math.min(t, 1 - t) * 34);
        ctx.beginPath();
        ctx.arc(x, y, 21, 0, Math.PI * 2);
        ctx.fillStyle = '#ff8300';
        ctx.fill();
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#fff9e7';
        ctx.stroke();
        ctx.restore();
      }
    };
  }

  const cover = document.querySelector('.pet-travel-home-cover');
  if (!cover || !window.Path2D || !window.IntersectionObserver) return;

  const home = cover.querySelector('.pet-travel-cover-phone-main img');
  const map = cover.querySelector('.pet-travel-cover-phone-secondary img');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let start = 0;
  let frame;
  let drawEars, drawRoute;

  function play(now) {
    if (!start) start = now;
    const time = (now - start) % 5900;
    drawEars(time);
    drawRoute(time);
    frame = requestAnimationFrame(play);
  }

  function sync() {
    cancelAnimationFrame(frame);
    const run = visible && !document.hidden && !reduced.matches &&
      home.naturalWidth && map.naturalWidth;
    if (!run) {
      start = 0;
      cover.classList.remove('is-travelling');
      return;
    }
    if (!drawEars) {
      drawEars = makeEars(home);
      drawRoute = makeRoute(map);
    }
    cover.classList.add('is-travelling');
    frame = requestAnimationFrame(play);
  }

  const observer = new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].intersectionRatio >= .25;
    sync();
  }, { threshold: .25 });
  observer.observe(cover);
  home.addEventListener('load', sync);
  map.addEventListener('load', sync);
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
})();


;
(() => {
  'use strict';
  // Keep native lazy loading as the no-script fallback. Only speculative work is queued;
  // visible media still uses the browser's own high-priority loading and playback.
  if (!('IntersectionObserver' in window)) return;
  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const constrained = () => Boolean(connection && (connection.saveData || /(^|-)2g$/.test(connection.effectiveType || '')));
  const localPreview = location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const images = new Set(document.querySelectorAll('img[loading="lazy"]'));
  const imageQueue = new Set();
  const imageActive = new Map();
  const videos = new Set(document.querySelectorAll('video'));
  const videoQueue = new Set();
  const videoActive = new Map();
  const warmedVideos = new WeakSet();
  const requestedImages = new WeakSet();
  const attempts = new WeakMap();
  let scheduled = false;
  let idleTicket = 0;
  let idleBudget = 2;
  const viewport = () => Math.max(innerHeight, 400);
  const bounds = element => element.getBoundingClientRect();
  const displayed = element => element.isConnected && element.getClientRects().length > 0 && !element.closest('[hidden]');
  const inView = rect => rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
  const distance = element => {
    const rect = bounds(element);
    return requestedImages.has(element) ? -2 : inView(rect) ? -1 : rect.top >= innerHeight ? rect.top - innerHeight : Math.abs(rect.bottom) + viewport();
  };
  function queuePass() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      pumpImages();
      pumpVideos();
    });
  }
  function completeImage(image) {
    return image.complete && image.naturalWidth > 0;
  }
  function promoteImage(image, urgent = false) {
    if (!displayed(image) || completeImage(image)) return;
    image.decoding = 'async';
    image.fetchPriority = urgent ? 'high' : 'low';
    image.loading = 'eager';
  }
  function warmImage(image) {
    imageQueue.delete(image);
    if (completeImage(image)) return;
    let timer;
    const finish = () => {
      clearTimeout(timer);
      image.removeEventListener('load', finish);
      image.removeEventListener('error', finish);
      imageActive.delete(image);
      if (completeImage(image)) {
        images.delete(image);
        imageObserver.unobserve(image);
        // Decode ahead of presentation without blocking scrolling.
        if (image.decode) image.decode().catch(() => {});
      }
      queuePass();
    };
    imageActive.set(image, finish);
    image.addEventListener('load', finish);
    image.addEventListener('error', finish);
    // A failed or very slow connection must not stall the speculative queue forever.
    timer = setTimeout(finish, 12000);
    promoteImage(image, requestedImages.has(image) || inView(bounds(image)));
    if (completeImage(image)) finish();
  }
  function pumpImages() {
    if (document.hidden) return;
    for (const image of images) {
      if (!displayed(image)) continue;
      if (completeImage(image)) {
        images.delete(image);
        imageQueue.delete(image);
        imageObserver.unobserve(image);
      } else if (inView(bounds(image))) {
        // Do not let a slow offscreen image delay an anchor jump or a quick scroll.
        promoteImage(image, true);
        imageQueue.add(image);
      }
    }
    if (constrained()) return;
    const next = [...imageQueue].filter(image => displayed(image) && !imageActive.has(image) && !completeImage(image))
      .sort((a, b) => distance(a) - distance(b));
    while (imageActive.size < 2 && next.length) warmImage(next.shift());
  }
  const imageObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) imageQueue.add(entry.target);
      else imageQueue.delete(entry.target);
    }
    queuePass();
  }, { rootMargin: `${Math.round(viewport() * 2.5)}px 100px` });
  for (const image of images) {
    imageObserver.observe(image);
    image.addEventListener('load', queuePass, { once: true });
  }

  function videoEligible(video) {
    if (!displayed(video) || warmedVideos.has(video) || videoActive.has(video)) return false;
    if ((attempts.get(video) || 0) >= 2) return false;
    // Existing local preview helpers buffer these clips for servers without Range support.
    if (localPreview && !video.matches('.project-art video[data-src], .industry-visual > video[data-src]')) return false;
    return Boolean(video.getAttribute('src') || video.dataset.src || video.querySelector('source[src]'));
  }
  function bufferedAhead(video) {
    for (let index = 0; index < video.buffered.length; index++) {
      if (video.buffered.start(index) <= video.currentTime + .25 && video.buffered.end(index) > video.currentTime) {
        return video.buffered.end(index) - video.currentTime;
      }
    }
    return 0;
  }
  function warmVideo(video) {
    videoQueue.delete(video);
    attempts.set(video, (attempts.get(video) || 0) + 1);
    let timer;
    const finish = success => {
      if (!videoActive.has(video)) return;
      clearTimeout(timer);
      for (const event of ['progress', 'loadeddata', 'canplay', 'canplaythrough']) video.removeEventListener(event, check);
      video.removeEventListener('error', failed);
      videoActive.delete(video);
      if (success) warmedVideos.add(video);
      // Keep the buffered prefix and native URL. Do not reset playback or re-download a Blob.
      if (document.hidden || (video.paused && !inView(bounds(video)))) video.preload = 'metadata';
      queuePass();
    };
    const check = () => {
      const desired = Number.isFinite(video.duration) ? Math.min(3, Math.max(.1, video.duration - video.currentTime - .1)) : 3;
      if (bufferedAhead(video) >= desired || video.readyState === 4) finish(true);
    };
    const failed = () => finish(false);
    videoActive.set(video, finish);
    for (const event of ['progress', 'loadeddata', 'canplay', 'canplaythrough']) video.addEventListener(event, check);
    video.addEventListener('error', failed);
    timer = setTimeout(() => finish(bufferedAhead(video) >= 1), 10000);
    video.preload = 'auto';
    if (!video.hasAttribute('src') && video.dataset.src) {
      video.src = video.dataset.src;
    } else if (video.networkState === 0 || video.networkState === 3) {
      video.load();
    }
    check();
  }
  function pumpVideos() {
    if (document.hidden || constrained() || reduced.matches) return;
    // Let the current screen's images finish before speculative video buffering.
    if ([...images].some(image => displayed(image) && inView(bounds(image)) && !completeImage(image))) return;
    const next = [...videoQueue].filter(videoEligible).sort((a, b) => distance(a) - distance(b));
    while (videoActive.size < 2 && next.length) warmVideo(next.shift());
  }
  const videoObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) videoQueue.add(entry.target);
      else {
        videoQueue.delete(entry.target);
        // Changing a preload hint preserves the existing playback and pause controls.
        if (videoActive.has(entry.target)) videoActive.get(entry.target)(false);
      }
    }
    queuePass();
  }, { rootMargin: `${Math.round(viewport() * 1.5)}px 100px` });
  for (const video of videos) videoObserver.observe(video);

  function idleWarm() {
    idleTicket = 0;
    if (document.hidden || constrained() || imageActive.size || !idleBudget) return;
    const next = [...images].filter(image => displayed(image) && !completeImage(image) && distance(image) >= 0 && distance(image) < viewport() * 5)
      .sort((a, b) => distance(a) - distance(b)).slice(0, idleBudget);
    idleBudget -= next.length;
    next.forEach(image => imageQueue.add(image));
    queuePass();
  }
  function scheduleIdle() {
    if (idleTicket || constrained()) return;
    idleTicket = 'requestIdleCallback' in window ? requestIdleCallback(idleWarm, { timeout: 2000 }) : setTimeout(idleWarm, 1200);
  }
  function prioritizeTarget(target) {
    if (!target) return;
    const nearby = target.matches('img,video') ? [target] : target.querySelectorAll('img,video');
    // An explicit navigation requests this content now, so it bypasses speculative limits.
    [...nearby].slice(0, 6).forEach(media => {
      if (media.tagName === 'IMG' && images.has(media)) {
        requestedImages.add(media);
        promoteImage(media, true);
        imageQueue.add(media);
      } else if (media.tagName === 'VIDEO') videoQueue.add(media);
    });
    queuePass();
  }
  function targetForHash(hash) {
    try { return document.getElementById(decodeURIComponent(hash.slice(1))); }
    catch { return null; }
  }
  function prioritizeHash() { prioritizeTarget(targetForHash(location.hash)); }
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.target.closest && event.target.closest('a[href]');
    if (!anchor || anchor.hasAttribute('download') || (anchor.target && anchor.target !== '_self')) return;
    const destination = new URL(anchor.href, location.href);
    if (destination.origin === location.origin && destination.pathname === location.pathname && destination.search === location.search && destination.hash) {
      prioritizeTarget(targetForHash(destination.hash));
    }
  }, { capture: true });
  let scrollTimer;
  let lastScrollPass = 0;
  window.addEventListener('scroll', () => {
    if (performance.now() - lastScrollPass > 100) { lastScrollPass = performance.now(); queuePass(); }
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => { idleBudget = 2; scheduleIdle(); }, 180);
  }, { passive: true });
  window.addEventListener('resize', queuePass, { passive: true });
  window.addEventListener('hashchange', prioritizeHash);
  window.addEventListener('load', () => { queuePass(); scheduleIdle(); }, { once: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { queuePass(); scheduleIdle(); }
    else for (const finish of [...videoActive.values()]) finish(false);
  });
  window.addEventListener('pageshow', () => { queuePass(); prioritizeHash(); });
  if (connection && connection.addEventListener) connection.addEventListener('change', queuePass);
  reduced.addEventListener('change', queuePass);
  prioritizeHash();
  queuePass();
  scheduleIdle();
})();
