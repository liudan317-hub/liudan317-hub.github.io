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
