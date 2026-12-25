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
