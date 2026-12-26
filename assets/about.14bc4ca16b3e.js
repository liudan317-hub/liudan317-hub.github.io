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
  const navigation = document.querySelector('[data-about-chapters]');
  if (!navigation) return;

  const root = document.documentElement;
  const header = document.querySelector('.site-header');
  const scroller = navigation.querySelector('[data-about-chapters-scroll]');
  const chapters = [...navigation.querySelectorAll('a[href^="#"]')]
    .map(link => ({ link, section: document.getElementById(link.hash.slice(1)) }))
    .filter(chapter => chapter.section);
  if (!chapters.length || !scroller) return;

  let frame = 0;
  let offset = 0;
  let current = null;
  let visible = false;

  // Fixed positioning keeps the reveal from moving the document's contents.
  navigation.dataset.visible = 'false';
  navigation.hidden = false;
  root.classList.add('about-has-chapters');

  const revealCurrentLink = link => {
    const bounds = scroller.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    if (item.left < bounds.left + 8) {
      scroller.scrollLeft += item.left - bounds.left - 8;
    } else if (item.right > bounds.right - 8) {
      scroller.scrollLeft += item.right - bounds.right + 8;
    }
  };

  const update = () => {
    frame = 0;
    const nextVisible = window.scrollY > window.innerHeight;
    const visibilityChanged = nextVisible !== visible;
    visible = nextVisible;
    navigation.dataset.visible = String(visible);
    navigation.inert = !visible;
    if (visible) navigation.removeAttribute('aria-hidden');
    else navigation.setAttribute('aria-hidden', 'true');

    const atBottom = window.scrollY + window.innerHeight >= root.scrollHeight - 2;
    const active = atBottom ? chapters.at(-1) :
      chapters.filter(chapter => chapter.section.getBoundingClientRect().top <= offset + 1).at(-1) || chapters[0];

    if (active !== current) {
      chapters.forEach(chapter => {
        if (chapter === active) chapter.link.setAttribute('aria-current', 'location');
        else chapter.link.removeAttribute('aria-current');
      });
      current = active;
      if (visible) revealCurrentLink(active.link);
    } else if (visible && visibilityChanged) {
      revealCurrentLink(active.link);
    }
  };

  const requestUpdate = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  const measure = () => {
    const headerHeight = Math.ceil(header?.getBoundingClientRect().height || 0);
    root.style.setProperty('--about-header-height', `${headerHeight}px`);
    offset = headerHeight + Math.ceil(navigation.getBoundingClientRect().height) + 20;
    root.style.setProperty('--about-anchor-offset', `${offset}px`);
    requestUpdate();
    if (visible && current) revealCurrentLink(current.link);
  };

  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', measure);
  window.addEventListener('hashchange', requestUpdate);
  window.addEventListener('pageshow', measure);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(measure);
    if (header) observer.observe(header);
    observer.observe(navigation);
  }

  measure();
  update();
})();

;
(() => {
  const gallery = document.querySelector('[data-thoughts-gallery]');
  if (!gallery) return;

  const rail = gallery.querySelector('[data-thoughts-rail]');
  const slides = [...gallery.querySelectorAll('.thoughts-slide')];
  const controls = gallery.querySelector('[data-thoughts-controls]');
  const page = gallery.querySelector('[data-thoughts-page]');
  const steps = [...gallery.querySelectorAll('[data-thoughts-step]')];
  if (!rail || !slides.length || !controls || !page) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const firstImage = slides[0].querySelector('img');
  const skills = rail.querySelector('#core-skills');
  const levels = rail.querySelector('#five-levels');
  const interval = 3000;
  let current = 0;
  let frame = 0;
  let timer = 0;
  let scrollEndTimer = 0;
  let inView = false;
  let hovering = false;
  let pointerActive = false;
  let automaticScroll = false;
  let readingSlide = null;
  let printing = false;
  // The first slide uses live text instead of the desktop image on narrow screens.
  let imageReady = !firstImage || firstImage.complete || !firstImage.getClientRects().length;

  const slideLeft = index => slides[index].offsetLeft - slides[0].offsetLeft;
  const stopAutoplay = () => {
    clearTimeout(timer);
    timer = 0;
  };
  const canAutoplay = () => imageReady && inView && !document.hidden && !printing &&
    !hovering && !pointerActive && !readingSlide && slides.length > 1 &&
    !gallery.contains(document.activeElement);

  const scheduleAutoplay = () => {
    stopAutoplay();
    const running = canAutoplay();
    page.setAttribute('aria-live', running ? 'off' : 'polite');
    if (!running) return;
    timer = setTimeout(() => {
      timer = 0;
      if (!canAutoplay()) return;
      goTo((current + 1) % slides.length, true, true);
      scheduleAutoplay();
    }, interval);
  };

  const update = () => {
    frame = 0;
    current = slides.reduce((nearest, slide, index) =>
      Math.abs(slideLeft(index) - rail.scrollLeft) < Math.abs(slideLeft(nearest) - rail.scrollLeft) ? index : nearest, 0);
    const onSkills = slides[current] === skills;
    if (slides[current] !== readingSlide) readingSlide = null;
    if (skills && skills.getAttribute('aria-current') !== String(onSkills)) {
      if (!onSkills && skills.contains(document.activeElement)) rail.focus({ preventScroll: true });
      skills.inert = !onSkills;
      skills.setAttribute('aria-current', String(onSkills));
    }
    const onLevels = slides[current] === levels;
    if (levels && levels.getAttribute('aria-current') !== String(onLevels)) {
      const leavingLevels = levels.getAttribute('aria-current') === 'true';
      levels.setAttribute('aria-current', String(onLevels));
      if (window.matchMedia('screen and (max-width: 750px)').matches) {
        if (onLevels) {
          // Keep the taller mobile layout still while the visitor reads.
          readingSlide = levels;
          scheduleAutoplay();
        } else if (leavingLevels) {
          // After reading to the bottom, the shorter slide could be above the viewport.
          const offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
          if (rail.getBoundingClientRect().top < offset - 1) {
            rail.scrollIntoView({ block: 'start', behavior: 'instant' });
          }
        }
      }
    }
    const count = `${current + 1} / ${slides.length}`;
    if (page.textContent !== count) page.textContent = count;
    steps.forEach(button => {
      button.disabled = Number(button.dataset.thoughtsStep) < 0 ? current === 0 : current === slides.length - 1;
    });
  };

  const requestUpdate = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  const goTo = (index, animate = true, automatic = false) => {
    automaticScroll = automatic;
    const target = Math.max(0, Math.min(slides.length - 1, index));
    rail.scrollTo({
      left: slideLeft(target),
      behavior: animate && !reducedMotion.matches ? 'smooth' : 'auto'
    });
    requestUpdate();
  };

  const navigate = index => {
    stopAutoplay();
    readingSlide = slides[index] === skills ? skills : null;
    goTo(index);
    scheduleAutoplay();
  };
  steps.forEach(button => button.addEventListener('click', () => navigate(current + Number(button.dataset.thoughtsStep))));

  rail.addEventListener('scroll', () => {
    requestUpdate();
    clearTimeout(scrollEndTimer);
    if (!automaticScroll) stopAutoplay();
    scrollEndTimer = setTimeout(() => {
      const wasAutomatic = automaticScroll;
      automaticScroll = false;
      requestUpdate();
      if (!wasAutomatic && slides[current] === skills) readingSlide = skills;
      if (!wasAutomatic) scheduleAutoplay();
    }, 160);
  }, { passive: true });

  rail.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const targets = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: slides.length - 1 };
    if (!(event.key in targets)) return;
    event.preventDefault();
    const target = Math.max(0, Math.min(slides.length - 1, targets[event.key]));
    navigate(target);
  });

  // Reading an image and operating its controls must not be interrupted by rotation.
  rail.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch') return;
    hovering = true;
    scheduleAutoplay();
  });
  rail.addEventListener('pointerleave', () => {
    hovering = false;
    scheduleAutoplay();
  });
  rail.addEventListener('pointerdown', () => {
    pointerActive = true;
    if (slides[current] === skills) readingSlide = skills;
    automaticScroll = false;
    stopAutoplay();
  }, { passive: true });
  const finishPointer = () => {
    if (!pointerActive) return;
    pointerActive = false;
    scheduleAutoplay();
  };
  window.addEventListener('pointerup', finishPointer, { passive: true });
  window.addEventListener('pointercancel', finishPointer, { passive: true });
  rail.addEventListener('wheel', () => {
    automaticScroll = false;
    scheduleAutoplay();
  }, { passive: true });
  gallery.addEventListener('focusin', scheduleAutoplay);
  gallery.addEventListener('focusout', () => setTimeout(scheduleAutoplay, 0));

  const setInView = visible => {
    if (inView === visible) return;
    inView = visible;
    scheduleAutoplay();
  };
  const checkVisibility = () => {
    const bounds = rail.getBoundingClientRect();
    const visibleHeight = Math.min(bounds.bottom, window.innerHeight) - Math.max(bounds.top, 0);
    setInView(visibleHeight >= bounds.height * .15 && bounds.width > 0);
  };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      const entry = entries[0];
      setInView(entry.isIntersecting && entry.intersectionRatio >= .15);
    }, { threshold: [0, .15] }).observe(rail);
  } else {
    window.addEventListener('scroll', checkVisibility, { passive: true });
  }

  // Only a change in width moves the horizontal snap points.
  let railWidth = rail.clientWidth;
  const alignAfterResize = () => {
    if (rail.clientWidth === railWidth) return;
    railWidth = rail.clientWidth;
    goTo(current, false);
    checkVisibility();
    scheduleAutoplay();
  };
  window.addEventListener('resize', alignAfterResize);
  window.addEventListener('pageshow', () => {
    requestUpdate();
    checkVisibility();
    scheduleAutoplay();
  });
  window.addEventListener('pagehide', () => {
    stopAutoplay();
    clearTimeout(scrollEndTimer);
    inView = false;
  });
  document.addEventListener('visibilitychange', scheduleAutoplay);
  window.addEventListener('beforeprint', () => {
    printing = true;
    stopAutoplay();
  });
  window.addEventListener('afterprint', () => {
    printing = false;
    scheduleAutoplay();
  });
  if ('ResizeObserver' in window) new ResizeObserver(alignAfterResize).observe(rail);
  if (!imageReady) {
    const imageSettled = () => {
      imageReady = true;
      scheduleAutoplay();
    };
    firstImage.addEventListener('load', imageSettled, { once: true });
    firstImage.addEventListener('error', imageSettled, { once: true });
  }

  // Keep a directly linked slide in view until the reader changes slides.
  const openLinkedSlide = () => {
    const index = slides.findIndex(slide => slide.id && location.hash === '#' + slide.id);
    if (index < 0) return;
    stopAutoplay();
    goTo(index, false);
    update();
    readingSlide = slides[index];
  };
  window.addEventListener('hashchange', openLinkedSlide);
  controls.hidden = false;
  openLinkedSlide();
  update();
  checkVisibility();
  scheduleAutoplay();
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
