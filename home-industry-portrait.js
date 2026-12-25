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
