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
