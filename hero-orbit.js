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
