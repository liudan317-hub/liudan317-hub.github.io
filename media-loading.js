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
