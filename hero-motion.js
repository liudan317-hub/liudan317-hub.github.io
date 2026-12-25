(() => {
  const stage = document.querySelector('.gaze-stage');
  const canvas = stage?.querySelector('.hero-dots');
  const ctx = canvas?.getContext('2d');
  if (!stage || !ctx) return;

  const cards = [...stage.querySelectorAll('.float-tile')];
  const orbit = window.EmmaHeroOrbit;
  const gallery = stage.querySelector('.float-gallery');
  const title = stage.querySelector('#hero-title');
  const footer = stage.querySelector('.hero-bottom');
  const cardState = cards.map(() => ({ inspection: 0, opacity: 1 }));
  const avatar = stage.querySelector('.gaze-avatar');
  const portrait = avatar?.querySelector('.gaze-photo');
  const eyes = portrait?.querySelector('.gaze-eyes');
  const irises = portrait?.querySelector('.gaze-irises');
  let gazeX = 0, gazeY = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(pointer: fine)');
  const cursor = document.createElement('div');
  cursor.className = 'hero-pointer';
  cursor.setAttribute('aria-hidden', 'true');
  document.body.append(cursor);

  let width = 0, height = 0, dots = [], frame = 0, lastTime = 0;
  let inView = true, pageVisible = !document.hidden;
  let angle = -.25, velocity = 0, orbitSpeed = 1, dragging = null, suppressBackgroundClick = false;
  let geometry = null, titleBox = null, avatarBox = null, footerTop = 0, headerBottom = 0;
  let pausedByUser = false, heroFocused = false;
  const enteredAt = performance.now();
  let hoverCard = null, focusCard = null, pressedCard = null;
  let cursorX = 0, cursorY = 0, cursorReady = false;
  let pointer = { x: 0, y: 0, sx: 0, sy: 0, clientX: 0, clientY: 0, active: false };
  let trail = [], waves = [];
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const smooth = (current, target, amount, dt) => current + (target - current) * (1 - Math.pow(1 - amount, dt * 60));
  const isAnimated = () => !reduce.matches && fine.matches && width > 600;

  function revealKeyboardCard(card) {
    if (!card?.matches(':focus-visible')) return;
    // Bring every keyboard destination to the visible, front half of the orbit.
    angle = Math.PI / 2 - cards.indexOf(card) / cards.length * Math.PI * 2;
    velocity = 0;
    orbitSpeed = 0;
  }

  // Orbit positions are CSS layout pixels. DOM bounds and pointer events are viewport pixels.
  let pageScale = 1;
  function layoutRect(node) {
    const box = node.getBoundingClientRect();
    if (pageScale === 1) return box;
    return new DOMRect(box.x / pageScale, box.y / pageScale, box.width / pageScale, box.height / pageScale);
  }

  function resize() {
    pageScale = Number(getComputedStyle(document.documentElement).getPropertyValue('--page-scale')) || 1;
    const rect = layoutRect(stage);
    width = rect.width;
    height = rect.height;
    const titleBounds = [...title.querySelectorAll('.hero-title-line')].map(line => {
      const range = document.createRange();
      range.selectNodeContents(line);
      return layoutRect(range);
    });
    titleBox = {
      left: Math.min(...titleBounds.map(b => b.left)) - rect.left,
      right: Math.max(...titleBounds.map(b => b.right)) - rect.left,
      top: Math.min(...titleBounds.map(b => b.top)) - rect.top,
      bottom: Math.max(...titleBounds.map(b => b.bottom)) - rect.top
    };
    headerBottom = (document.querySelector('.site-header')?.getBoundingClientRect().height / pageScale) || 80;
    footerTop = layoutRect(footer).top - rect.top;
    if (portrait) {
      const photo = layoutRect(portrait);
      const view = portrait.viewBox.baseVal;
      // Midpoint between the two irises, in the same coordinates as the pointer.
      avatarBox = {
        x: photo.left - rect.left + (571.5 - view.x) * photo.width / view.width,
        y: photo.top - rect.top + (476 - view.y) * photo.height / view.height
      };
    }
    geometry = orbit?.layout({ width, height, title: titleBox, footTop: footerTop, headerBottom });
    if (geometry) {
      const { trim } = geometry;
      stage.style.marginTop = trim ? `-${trim}px` : '';
      headerBottom += trim;
    }
    gallery.removeAttribute('aria-hidden');
    revealKeyboardCard(focusCard);
    trail = [];
    if (reduce.matches) {
      waves = [];
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
    }
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dots = [];
    const spacing = width <= 600 ? 25 : 30;
    for (let y = width <= 600 ? 95 : 115; y < height - 20; y += spacing) {
      for (let x = spacing / 2; x < width; x += spacing) dots.push({ x, y });
    }
    cards.forEach(card => {
      card.style.left = geometry ? '0px' : '';
      card.style.top = geometry ? '0px' : '';
      card.style.width = geometry ? `${geometry.cardWidth}px` : '';
      card.style.height = geometry ? `${geometry.cardHeight}px` : '';
      card.style.transform = '';
      card.style.opacity = '';
      card.style.zIndex = '';
      card.tabIndex = 0;
    });
    document.body.classList.toggle('has-hero-pointer', isAnimated() && inView);
    if (!isAnimated()) cursor.classList.remove('is-visible');
    render(performance.now());
    start();
  }

  // Keep coalesced input at the bends, and space out long moves for a smooth taper.
  const strokeColor = getComputedStyle(stage).getPropertyValue('--lime').trim() || '#CAF44B';
  const strokeLife = 620;
  const strokeLength = 680;

  function tracePointer(event, rect) {
    const samples = event.getCoalescedEvents?.();
    for (const sample of samples?.length ? samples : [event]) {
      const x = (sample.clientX - rect.left) / pageScale;
      const y = (sample.clientY - rect.top) / pageScale;
      const time = sample.timeStamp;
      const last = trail.at(-1);
      if (!last || time - last.time > 160) {
        trail = [{ x, y, time, distance: 0 }];
        continue;
      }
      const dx = x - last.x, dy = y - last.y;
      const length = Math.hypot(dx, dy);
      if (length < 2) continue;
      const steps = Math.ceil(length / 6);
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        trail.push({
          x: last.x + dx * t, y: last.y + dy * t,
          time: last.time + (time - last.time) * t,
          distance: last.distance + length * t
        });
      }
    }
  }

  function drawBrush(now) {
    if (!trail.length) return;
    const tip = trail.at(-1);
    trail = trail.filter(p => now - p.time < strokeLife && tip.distance - p.distance < strokeLength);
    if (trail.length < 2) return;
    const start = trail[0].distance;
    const length = tip.distance - start;
    const pressure = Math.min(1, length / 55) * clamp(1 - (now - tip.time) / 460, 0, 1);
    if (!pressure) return;
    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.shadowColor = strokeColor;
    ctx.shadowBlur = 8 * ctx.getTransform().a;
    ctx.lineCap = ctx.lineJoin = 'round';
    // Consecutive quadratic curves share their midpoint and tangent.
    let x = trail[0].x, y = trail[0].y;
    for (let i = 0; i < trail.length; i++) {
      const p = trail[i], next = trail[i + 1] || p;
      const progress = (p.distance - start) / length;
      const taper = Math.pow(Math.sin(Math.PI * progress), .68);
      const tail = clamp((strokeLife - (now - p.time)) / 180, 0, 1);
      ctx.lineWidth = (.2 + 1.6 * taper) * pressure * tail;
      ctx.beginPath();
      ctx.moveTo(x, y);
      x = (p.x + next.x) / 2;
      y = (p.y + next.y) / 2;
      ctx.quadraticCurveTo(p.x, p.y, x, y);
      ctx.stroke();
    }
    ctx.shadowColor = 'transparent';
    // Fade the complete stroke once so adjoining round caps don't leave bright dots.
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  function drawField(now) {
    ctx.clearRect(0, 0, width, height);
    drawBrush(now);
    ctx.globalCompositeOperation = 'destination-over';
    waves = waves.filter(w => now - w.time < 1100);
    for (const dot of dots) {
      const dx = dot.x - pointer.sx, dy = dot.y - pointer.sy;
      const distance = Math.hypot(dx, dy);
      const f = pointer.active && !reduce.matches ? Math.max(0, 1 - distance / 170) : 0;
      const push = f * f * 10;
      let x = dot.x + dx / (distance || 1) * push;
      let y = dot.y + dy / (distance || 1) * push;
      let energy = 0;
      for (const wave of waves) {
        const age = now - wave.time;
        const wx = dot.x - wave.x, wy = dot.y - wave.y;
        const wd = Math.hypot(wx, wy);
        const band = Math.max(0, 1 - Math.abs(wd - age * .48) / 48) * (1 - age / 1100);
        x += wx / (wd || 1) * band * 12;
        y += wy / (wd || 1) * band * 12;
        energy = Math.max(energy, band);
      }
      const edge = Math.min(1, Math.max(0, (dot.y - 85) / 100), Math.max(0, (height - dot.y) / 90));
      const alpha = (.18 + f * .6 + energy * .55) * edge;
      ctx.fillStyle = energy > .15 ? `rgba(202,244,75,${alpha})` : `rgba(222,229,224,${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, .85 + f * 1.35 + energy * 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawOrbit(dt) {
    if (!orbit || !geometry) return;
    const paused = pausedByUser || hoverCard || focusCard || pressedCard || heroFocused || dragging;
    orbitSpeed = smooth(orbitSpeed, paused ? 0 : 1, .09, dt);
    if (!reduce.matches && !dragging) {
      angle += (Math.PI * 2 / (geometry.mobile ? 90 : 120) * orbitSpeed + (paused ? 0 : velocity)) * dt;
      angle %= Math.PI * 2;
      velocity *= Math.pow(.06, dt);
    }
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      const phase = reduce.matches && !focusCard?.matches(':focus-visible') ? Math.PI * .4 : angle;
      const p = orbit.sample(geometry, phase, i, cards.length);
      const active = card === hoverCard || card === focusCard || card === pressedCard;
      const state = cardState[i];
      state.inspection = reduce.matches ? (active ? 1 : 0) : smooth(state.inspection, active ? 1 : 0, .13, dt);
      const scale = p.scale * (1 + .035 * state.inspection);
      const halfW = geometry.cardWidth * scale / 2;
      const halfH = geometry.cardHeight * scale / 2;
      const overlapX = Math.min(p.x + halfW, titleBox.right + 16) - Math.max(p.x - halfW, titleBox.left - 16);
      const overlapY = Math.min(p.y + halfH, titleBox.bottom + 16) - Math.max(p.y - halfH, titleBox.top - 16);
      const protectTitle = geometry.mobile || width <= 1000 || p.depth < .55;
      let visibility = protectTitle && overlapX > 0 && overlapY > 0 ? 1 - .85 * clamp(Math.min(overlapX, overlapY) / 36, 0, 1) : 1;
      if (p.y - halfH < headerBottom + 10 || p.y + halfH > footerTop - 12 || p.offscreen) visibility = 0;
      if (active && !p.offscreen) visibility = 1;
      state.opacity = reduce.matches ? visibility : smooth(state.opacity, visibility, .13, dt);
      const t = reduce.matches || active ? 1 : clamp((performance.now() - enteredAt - 500 - i * 65) / 900, 0, 1);
      const entrance = 1 - Math.pow(1 - t, 3);
      const opacity = state.opacity * entrance;
      card.style.zIndex = active ? '40' : String(10 + Math.round(p.depth * 10));
      card.style.opacity = opacity.toFixed(3);
      card.style.pointerEvents = p.offscreen || opacity < .02 ? 'none' : 'auto';
      card.classList.toggle('is-active', active);
      card.style.setProperty('--cover-opacity', p.baseOpacity.toFixed(3));
      const rx = p.tiltX + Number(card.dataset.rx || 0) * state.inspection;
      const ry = p.tiltY + Number(card.dataset.ry || 0) * state.inspection;
      card.style.transform = `translate3d(${(p.x - geometry.cardWidth / 2).toFixed(2)}px,${(p.y - geometry.cardHeight / 2).toFixed(2)}px,0) scale(${scale.toFixed(4)}) rotate(${p.rotation.toFixed(2)}deg) perspective(1100px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    }
  }

  function drawGaze(dt) {
    if (!irises || !avatarBox) return;
    const follow = pointer.active && !pointer.touch && !reduce.matches;
    const dx = follow ? pointer.x - avatarBox.x : 0;
    const dy = follow ? pointer.y - avatarBox.y : 0;
    // Bounded travel in portrait pixels. Keep the iris inside the eyelids at the corners.
    const distance = Math.hypot(dx, dy, 105);
    const targetX = 10 * dx / distance;
    const targetY = (dy < 0 ? 4.5 : 6) * dy / distance;
    const nextX = reduce.matches || Math.abs(targetX - gazeX) < .02 ? targetX : smooth(gazeX, targetX, .26, dt);
    const nextY = reduce.matches || Math.abs(targetY - gazeY) < .02 ? targetY : smooth(gazeY, targetY, .26, dt);
    if (nextX === gazeX && nextY === gazeY) return;
    gazeX = nextX;
    gazeY = nextY;
    irises.setAttribute('transform', 'translate(' + gazeX.toFixed(2) + ' ' + gazeY.toFixed(2) + ')');
    eyes.setAttribute('opacity', Math.min(1, Math.hypot(gazeX, gazeY) / 2).toFixed(2));
  }

  function render(now) {
    const dt = lastTime ? Math.max(0, (now - lastTime) / 1000) : 0;
    lastTime = now;
    pointer.sx = smooth(pointer.sx, pointer.x, .16, dt);
    pointer.sy = smooth(pointer.sy, pointer.y, .16, dt);
    if (cursorReady && isAnimated()) {
      cursorX = smooth(cursorX, pointer.clientX, hoverCard ? .1 : .18, dt);
      cursorY = smooth(cursorY, pointer.clientY, hoverCard ? .1 : .18, dt);
      cursor.style.left = `${cursorX}px`;
      cursor.style.top = `${cursorY}px`;
    }
    drawField(now);
    drawOrbit(dt);
    drawGaze(dt);
  }

  function tick(now) {
    frame = 0;
    if (!inView || !pageVisible) return;
    render(now);
    if (!reduce.matches) frame = requestAnimationFrame(tick);
  }
  function start() {
    if (reduce.matches) {
      if (inView && pageVisible) render(performance.now());
      return;
    }
    if (!frame && inView && pageVisible && !reduce.matches) frame = requestAnimationFrame(tick);
  }

  window.addEventListener('pointermove', event => {
    const rect = stage.getBoundingClientRect();
    const inside = event.clientY >= rect.top && event.clientY <= rect.bottom;
    const overHeader = !!event.target.closest('.site-header');
    pointer.clientX = event.clientX;
    pointer.clientY = event.clientY;
    pointer.x = (event.clientX - rect.left) / pageScale;
    pointer.y = (event.clientY - rect.top) / pageScale;
    pointer.active = inside;
    pointer.touch = event.pointerType === 'touch';
    if (!cursorReady) { cursorX = event.clientX; cursorY = event.clientY; cursorReady = true; }
    cursor.classList.toggle('is-visible', isAnimated() && inView && (inside || overHeader));
    cursor.classList.toggle('is-link', !!event.target.closest('a,button'));
    cursor.classList.toggle('is-card', !!hoverCard && !dragging);
    cursor.textContent = '';
    if (inside && !overHeader && !pointer.touch && isAnimated()) tracePointer(event, rect);
    else trail = [];
    if (dragging && event.pointerId === dragging.id) {
      const travel = event.clientX - dragging.startX;
      const vertical = event.clientY - dragging.startY;
      if (!dragging.moved && Math.abs(vertical) > 8 && Math.abs(vertical) >= Math.abs(travel)) {
        dragging = null; // Let a vertical touch gesture scroll the page normally.
        return;
      }
      if (Math.abs(travel) > 8 && Math.abs(travel) > Math.abs(vertical) * 1.2) dragging.moved = true;
      if (dragging.moved) {
        const now = performance.now();
        const delta = (event.clientX - dragging.lastX) / pageScale;
        const dragAngle = -delta / Math.max(geometry?.rx * 1.1 || width * .35, 180);
        angle += dragAngle;
        velocity = clamp(dragAngle / Math.max(.008, (now - dragging.lastTime) / 1000), -4.5, 4.5);
        dragging.lastX = event.clientX;
        dragging.lastTime = now;
        event.preventDefault();
      }
    }
    if (!reduce.matches) start();
  }, { passive: false });

  stage.addEventListener('pointerdown', event => {
    suppressBackgroundClick = false;
    if (reduce.matches || event.button !== 0) return;
    // A link press belongs to the browser, even when the finger or mouse jitters.
    if (event.target.closest('a,button')) return;
    cursor.classList.add('is-down');
    dragging = { id: event.pointerId, startX: event.clientX, startY: event.clientY, lastX: event.clientX, lastTime: performance.now(), moved: false };
  });
  window.addEventListener('pointerup', event => {
    cursor.classList.remove('is-down');
    pressedCard = null;
    if (dragging?.id === event.pointerId) {
      if (dragging.moved) suppressBackgroundClick = true;
      else velocity = 0;
      dragging = null;
    }
    start();
  });
  window.addEventListener('pointercancel', () => { dragging = null; pressedCard = null; suppressBackgroundClick = false; cursor.classList.remove('is-down'); start(); });
  stage.addEventListener('dragstart', event => event.preventDefault());
  stage.addEventListener('click', event => {
    const isLink = !!event.target.closest('a,button');
    if (!isLink && event.detail > 0 && suppressBackgroundClick) {
      suppressBackgroundClick = false;
      event.preventDefault(); event.stopPropagation(); return;
    }
    if (isLink) return; // Preserve native click, Enter, modifier-click and open-in-new-tab.
    if (reduce.matches) return;
    const rect = stage.getBoundingClientRect();
    if (!event.target.closest('a,button')) {
      pausedByUser = !pausedByUser;
      stage.classList.toggle('is-orbit-paused', pausedByUser);
      velocity = 0;
    }
    waves.push({ x: (event.clientX - rect.left) / pageScale, y: (event.clientY - rect.top) / pageScale, time: performance.now() });
    if (waves.length > 5) waves.shift();
    start();
  }, true);
  function releasePointer() {
    pointer.active = false;
    trail = [];
    cursor.classList.remove('is-visible');
    dragging = null;
    pressedCard = null;
  }
  document.documentElement.addEventListener('pointerleave', releasePointer);
  window.addEventListener('blur', releasePointer);

  cards.forEach(card => {
    card.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') { hoverCard = card; velocity = 0; start(); } });
    card.addEventListener('pointerdown', event => { if (event.button === 0) { pressedCard = card; velocity = 0; start(); } });
    card.addEventListener('pointerleave', () => {
      if (hoverCard === card) hoverCard = null;
      card.dataset.rx = '0'; card.dataset.ry = '0';
      card.style.removeProperty('--cover-transform');
      start();
    });
    card.addEventListener('pointermove', event => {
      if (!isAnimated()) return;
      const rect = card.getBoundingClientRect();
      const x = clamp((event.clientX - rect.left) / rect.width, 0, 1);
      const y = clamp((event.clientY - rect.top) / rect.height, 0, 1);
      card.dataset.rx = String((.5 - y) * 9);
      card.dataset.ry = String((x - .5) * 11);
      card.style.setProperty('--shine-x', `${x * 100}%`);
      card.style.setProperty('--shine-y', `${y * 100}%`);
      card.style.setProperty('--cover-transform', `scale(1.07) translate(${-(x - .5) * 5}%,${-(y - .5) * 4}%)`);
    });
    card.addEventListener('focus', () => { focusCard = card; velocity = 0; revealKeyboardCard(card); start(); });
    card.addEventListener('blur', () => { if (focusCard === card) focusCard = null; start(); });
  });
  stage.addEventListener('focusin', () => { heroFocused = true; velocity = 0; start(); });
  stage.addEventListener('focusout', event => { if (!stage.contains(event.relatedTarget)) { heroFocused = false; start(); } });

  document.querySelectorAll('.home-page .main-nav a, .home-page .resume-download').forEach(link => {
    link.addEventListener('pointerdown', () => {
      link.classList.add('is-pressed');
      setTimeout(() => link.classList.remove('is-pressed'), 500);
    });
  });

  document.querySelectorAll('.hero-explore').forEach(link => {
    link.addEventListener('pointermove', event => {
      if (!isAnimated()) return;
      const rect = link.getBoundingClientRect();
      link.style.setProperty('--magnet-x', `${clamp((event.clientX - rect.left - rect.width / 2) * .08, -5, 5)}px`);
      link.style.setProperty('--magnet-y', `${clamp((event.clientY - rect.top - rect.height / 2) * .12, -4, 4)}px`);
    });
    link.addEventListener('pointerleave', () => { link.style.removeProperty('--magnet-x'); link.style.removeProperty('--magnet-y'); });
  });

  new ResizeObserver(resize).observe(stage);
  new ResizeObserver(resize).observe(title);
  document.fonts?.ready.then(resize);
  new IntersectionObserver(entries => {
    inView = entries[0].isIntersecting;
    document.body.classList.toggle('has-hero-pointer', isAnimated() && inView);
    if (inView) { lastTime = 0; start(); }
    else { lastTime = 0; releasePointer(); }
  }).observe(stage);
  document.addEventListener('visibilitychange', () => {
    pageVisible = !document.hidden;
    if (pageVisible) { lastTime = 0; start(); }
  });
  reduce.addEventListener('change', resize);
  fine.addEventListener('change', resize);
  resize();
})();
