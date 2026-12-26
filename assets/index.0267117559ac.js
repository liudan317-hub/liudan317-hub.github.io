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

;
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
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.EmmaHeroOrbit = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const TAU = Math.PI * 2;
  const MARGIN = 16;
  const MAX_SCALE = 1.5;
  const COVER_SCALE = 1.2;
  const COVER_COUNT = 9;
  const rotations = [-5, 3, -3, 4, -4, 2, -2, 5, -3, 3, -4, 2];
  const finite = (n, fallback) => Number.isFinite(n) ? n : fallback;
  const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
  const positive = (n, fallback) => Number.isFinite(n) && n > 0 ? n : fallback;

  function layout(options) {
    const input = options || {};
    const width = positive(input.width, 1280);
    const height = positive(input.height, 800);
    const mobile = width <= 800;
    const tablet = !mobile && width <= 1000;
    const headerBottom = clamp(finite(input.headerBottom, mobile ? 66 : 96), 0, height);
    const footTop = clamp(finite(input.footTop, height - (mobile ? 96 : 80)), headerBottom, height);
    const suppliedTitle = input.title || {};
    let title = {
      left: clamp(finite(suppliedTitle.left, width * .2), 0, width),
      right: clamp(finite(suppliedTitle.right, width * .8), 0, width),
      top: clamp(finite(suppliedTitle.top, height * .36), headerBottom, height),
      bottom: clamp(finite(suppliedTitle.bottom, height * .57), headerBottom, height)
    };
    if (title.right <= title.left || title.bottom <= title.top) {
      title = { left: width * .2, right: width * .8, top: height * .36, bottom: height * .57 };
    }
    const topLimit = headerBottom + MARGIN;
    const bottomLimit = Math.max(topLimit, footTop - MARGIN);
    const upperBand = { top: topLimit, bottom: Math.min(bottomLimit, title.top - MARGIN) };
    const lowerBand = { top: Math.max(topLimit, title.bottom + MARGIN), bottom: bottomLimit };
    // Keep the title clear of both horizontal runs.
    const freeHeight = bottomLimit - topLimit - (title.bottom - title.top);
    const baseWidth = mobile ? Math.min(width * .33, 176)
      : tablet ? Math.min(width * .2, freeHeight * .39)
      : Math.min(width * .115, height * .19, freeHeight * .39, 216);
    // Reserve the projected height at the largest scale, including a small Z tilt.
    const heightFactor = MAX_SCALE * (9 / 16 + .17);
    const bandHeights = [upperBand.bottom - upperBand.top, lowerBand.bottom - lowerBand.top].filter(n => n > 8);
    const availableHeight = mobile && bandHeights.length ? Math.min(...bandHeights) : bottomLimit - topLimit;
    const fittedWidth = Math.max(1, Math.min(baseWidth, (availableHeight - 8) / heightFactor));
    const cardWidth = fittedWidth * COVER_SCALE;
    const cardHeight = cardWidth * 9 / 16;
    // Reserve the rotated cover height on both sides of the title.
    let centerY, ry, trim;
    if (mobile || tablet) {
      const top = (upperBand.top + upperBand.bottom) / 2;
      const bottom = (lowerBand.top + lowerBand.bottom) / 2;
      centerY = (top + bottom) / 2;
      ry = (bottom - top) / 2;
      trim = Math.max(0, Math.round(top - cardWidth * .4 - headerBottom - 38));
    } else {
      const top = Math.max(topLimit + cardWidth * .36, title.top - cardWidth * .66);
      const labelSpace = height >= 860 ? 24 : 0;
      const bottom = Math.min(bottomLimit - cardWidth * .4 - labelSpace, title.bottom + cardWidth * .74);
      trim = Math.max(0, Math.round(top - cardWidth * .36 - headerBottom - 20));
      centerY = (top + bottom) / 2;
      ry = Math.max(1, (bottom - top) / 2);
    }
    // A compact quarter-turn is a straight run and a quarter circle.
    // Allow for the compact scale, tilt and hover before the covers turn.
    const minRun = (cardWidth * 1.24 + 12) * COVER_COUNT / 4 - ry * Math.PI / 2;
    const rx = mobile || tablet ? Math.max(width / 2 + cardWidth * .1, minRun) + ry
      : Math.min(clamp(ry * 2.76, width * .4, width * .415), ry * 3.1);
    const track = makeTrack(rx, ry, mobile || tablet);
    return {
      width, height, mobile, tablet, cardWidth, cardHeight, trim, track,
      centerX: width / 2, centerY, rx, ry, title, headerBottom, footTop,
      topLimit, bottomLimit, upperBand, lowerBand
    };
  }

  // Build a single quadrant on resize. Distance, rather than the curve's
  // parameter, drives every cover. The other quadrants are mirror images.
  function makeTrack(rx, ry, compact) {
    // Open up the corners on wide, shallow screens to clear the headline.
    const wide = clamp((rx / ry - 2.78) / .32, 0, 1);
    const cornerX = .875 + .08 * wide;
    const cornerY = .22 + .11 * wide;
    const path = [];
    let length = 0;
    for (let i = 0; i <= 512; i++) {
      const t = i / 512, u = 1 - t;
      let x, y;
      if (compact) {
        // Turn outside the text area. The two visible runs stay horizontal.
        const a = Math.min(t * Math.PI, Math.PI / 2);
        x = (rx - ry) * Math.min(1, 2 * u) + ry * Math.cos(a);
        y = ry * Math.sin(a);
      } else {
        x = rx * (u * u * u + 3 * t * u * u + 3 * cornerX * t * t * u);
        y = ry * (3 * cornerY * u * u * t + 3 * u * t * t + t * t * t);
      }
      if (i) length += Math.hypot(x - path[i - 1].x, y - path[i - 1].y);
      path.push({ x, y, length });
    }
    return { path, length, wide };
  }

  function sample(geometry, angle, index, count) {
    const g = geometry?.track ? geometry : layout();
    index = Math.round(finite(index, 0));
    count = Math.max(1, Math.round(positive(count, COVER_COUNT)));
    const turns = finite(angle, 0) / TAU + index / count;
    const quadrant = (turns - Math.floor(turns)) * 4;
    const part = quadrant % 2;
    const fraction = part <= 1 ? part : 2 - part;
    const { path, length, wide } = g.track;
    const distance = fraction * length;
    let lo = 0, hi = path.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (path[mid].length < distance) lo = mid;
      else hi = mid;
    }
    const a = path[lo], b = path[hi];
    const t = (distance - a.length) / (b.length - a.length);
    const dx = (a.x + (b.x - a.x) * t) * (quadrant >= 1 && quadrant < 3 ? -1 : 1);
    const dy = (a.y + (b.y - a.y) * t) * (quadrant >= 2 ? -1 : 1);
    const x = g.centerX + dx, y = g.centerY + dy;
    const depth = (dy / g.ry + 1) / 2;
    // Ease the width down near the bends to keep the rectangle edges apart.
    const phase = fraction * Math.PI;
    const scale = g.mobile || g.tablet ? 1.16 :
      1 - (.11 + .05 * wide) * Math.cos(phase) + .04 * (1 - wide) * Math.cos(2 * phase)
        - .025 * (1 - wide) * Math.cos(3 * phase) - .015 * Math.cos(4 * phase);
    const rotation = rotations[(index % rotations.length + rotations.length) % rotations.length] * .55;
    const halfWidth = g.cardWidth * scale * .54 + 4;
    return {
      x, y, scale, depth, rotation,
      tiltX: (1 - 2 * depth) * 3, tiltY: dx / g.rx * 6,
      offscreen: x + halfWidth < 0 || x - halfWidth > g.width,
      baseOpacity: .85 + .15 * depth
    };
  }

  return Object.freeze({ layout, sample });
});

;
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
