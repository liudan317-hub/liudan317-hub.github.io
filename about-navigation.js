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
