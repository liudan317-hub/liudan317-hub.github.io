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
  const one = selector => document.querySelector(selector);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hero = one('.jd-opening video');
  const groupToggles = document.querySelectorAll('.jd-all');
  const inView = new Set();
  let heroPaused = reduced.matches;
  let groupPaused = reduced.matches;

  function update(video) {
    const paused = video === hero ? heroPaused : groupPaused;
    if (paused || !inView.has(video) || document.hidden) {
      video.pause();
    } else if (video.paused) {
      video.play().catch(error => {
        if (error.name !== 'NotAllowedError') return;
        if (video === hero) heroPaused = true;
        else groupPaused = true;
        updateAll();
      });
    }
  }
  function updateAll() {
    groupToggles.forEach(button => { button.textContent = groupPaused ? '播放动效' : '暂停动效'; });
    inView.forEach(update);
  }
  const observer = new IntersectionObserver(entries => {
    entries.forEach(({target, intersectionRatio}) => {
      if (intersectionRatio >= 0.16) inView.add(target);
      else inView.delete(target);
      update(target);
    });
  }, {threshold:[0,0.16]});
  document.querySelectorAll('[data-auto]').forEach(video => observer.observe(video));
  groupToggles.forEach(button => {
    button.onclick = () => { groupPaused = !groupPaused; updateAll(); };
  });
  document.addEventListener('visibilitychange', updateAll);
  reduced.addEventListener('change', () => { heroPaused = groupPaused = reduced.matches; updateAll(); });
  updateAll();

  document.querySelectorAll('.jd-group').forEach(group => {
    const track = group.querySelector('.jd-films');
    const [back,forward] = group.querySelectorAll('.jd-pager button');
    const refresh = () => {
      back.disabled = track.scrollLeft <= 2;
      forward.disabled = track.scrollWidth - track.clientWidth - track.scrollLeft <= 2;
    };
    function step(direction) {
      const width = (track.scrollWidth - track.clientWidth) / (track.childElementCount - 1);
      track.scrollBy({left:direction * width,behavior:reduced.matches ? 'instant' : 'smooth'});
    }
    back.onclick = () => step(-1);
    forward.onclick = () => step(1);
    track.addEventListener('scroll',refresh,{passive:true});
    new ResizeObserver(refresh).observe(track);
    refresh();
  });

  // Keep the 11 original slides inline. Load the media only on first request.
  const demo = one('#jd-demo'), track = one('.jd-slides');
  const triggers = document.querySelectorAll('[data-demo]');
  const [prev,next,collapse] = demo.querySelectorAll('button');
  const titles = ['京东 APP 7.0 改版','设计理念与分工','通用组件规范','生态动线的意义','加购、页码与评价','商详与搜索转场','消息提醒与品牌加载','动效全景','Lottie 接入规范','京东年货节与 618 启动图标','V7.0 应用市场推广设计'];
  let source, page = 0;
  function fillSlides() {
    titles.forEach((title,i) => {
      const src = 'jd/pages/'+String(i+1).padStart(2,'0');
      const movie = i>=4 && i<=7;
      const slide = document.createElement(movie ? 'video' : 'img');
      if (movie) {
        slide.setAttribute('aria-label',title);
        slide.preload = 'none';
        slide.poster = src+'.webp';
        slide.muted = slide.loop = slide.playsInline = slide.controls = true;
        slide.setAttribute('controlslist','nofullscreen nodownload noremoteplayback');
        slide.disablePictureInPicture = true;
        observer.observe(slide);
      } else {
        slide.alt = title;
      }
      slide.src = src+(movie ? '.mp4' : '.webp');
      track.append(slide);
    });
  }
  function label() {
    prev.disabled = page === 0;
    next.disabled = page === titles.length-1;
    one('.jd-demo-bar span').textContent = (page+1)+' / '+titles.length;
  }
  function go(i) {
    page = Math.max(0,Math.min(i,titles.length-1));
    track.scrollLeft = track.clientWidth*page;
    label();
  }
  triggers.forEach(button => {
    button.onclick = () => {
      source = button;
      if (!track.childElementCount) fillSlides();
      demo.hidden = false;
      triggers.forEach(b=>b.setAttribute('aria-expanded','true'));
      go(Number(button.dataset.demo)-1);
      demo.scrollIntoView({block:'center',behavior:'instant'});
      track.focus({preventScroll:true});
    };
  });
  prev.onclick = () => go(page-1);
  next.onclick = () => go(page+1);
  track.onscroll = () => {
    if (demo.hidden || !track.clientWidth) return;
    const current = Math.round(track.scrollLeft / track.clientWidth);
    if (current !== page) { page = current; label(); }
  };
  collapse.onclick = () => {
    demo.hidden = true;
    triggers.forEach(b=>b.setAttribute('aria-expanded','false'));
    source.focus();
  };
  demo.onkeydown = event => {
    if (event.key==='Escape') collapse.click();
    if (event.target instanceof HTMLVideoElement) return;
    if (event.key==='ArrowLeft' || event.key==='ArrowRight') {
      event.preventDefault();
      go(page + (event.key==='ArrowRight' ? 1 : -1));
    }
  };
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

