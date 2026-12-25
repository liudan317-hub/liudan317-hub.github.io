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

