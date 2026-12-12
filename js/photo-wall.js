/* ==========================================================================
   EndlessLiu · 光影档案馆交互脚本（方案 A · Cinematic Editorial Archive）
   --------------------------------------------------------------------------
   核心能力：
     1. PJAX 生命周期管理：仅在照片墙页挂载 body.el-page-photos，离页自动清理
        定时器、IntersectionObserver 与灯箱状态，绝不泄漏监听器。
     2. 首屏精选轮播：平滑交叉淡入淡出 + 自动播放（悬停/切标签页暂停）+
        手动箭头 / 缩略图 / 键盘 / 移动端触摸滑动切换。
     3. 真实数据筛选：6 大分类 × 年份 × 月份实时联动，所有计数基于真实相册。
     4. 三种真实布局视图：
        - 杂志混排（Editorial Masonry）：按真实图片宽高比动态分配跨列/行节奏
        - 胶片印样（35mm Contact Sheet）：4 列齿孔胶片印样网格 + 常驻铭牌
        - 时间轴（Timeline）：按真实 年份 → 月份 分组纵轴浏览
     5. 升级版暗房灯箱（全局单例）：全屏 API、上一张/下一张、键盘快捷键、
        移动端左右滑切图 / 下滑关闭 / 双击与双指缩放、幻灯片放映与底部胶片轨。
   ========================================================================== */

(function () {
  'use strict';

  var BATCH_SIZE = (typeof window !== 'undefined' && window.innerWidth <= 768) ? 12 : 20;
  var TL_MONTH_BATCH = 12;
  var CAROUSEL_MS = 5500;
  var SLIDESHOW_MS = 3800;

  var MONTH_EN = [
    '',
    'JANUARY',
    'FEBRUARY',
    'MARCH',
    'APRIL',
    'MAY',
    'JUNE',
    'JULY',
    'AUGUST',
    'SEPTEMBER',
    'OCTOBER',
    'NOVEMBER',
    'DECEMBER'
  ];

  var ICON = {
    close:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M18.3 5.71 12 12l6.3 6.29-1.41 1.42L10.59 13.4 4.3 19.7 2.88 18.3 9.17 12 2.88 5.7 4.3 4.3l6.29 6.29 6.3-6.3z"/></svg>',
    prev:
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>',
    next:
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M8.59 16.59 10 18l6-6-6-6-1.41 1.41L13.17 12z"/></svg>',
    play:
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    pause:
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
    fullscreen:
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>',
    zoom:
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3M11 8v6M8 11h6"/></svg>',
    eye:
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>'
  };

  function escAttr(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function prefersReducedMotion() {
    return (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  /* ========================================================================
     1. 全局单例沉浸式暗房灯箱（跨 PJAX 复用，不重复绑定全局监听）
     ======================================================================== */
  var lb = {
    el: null,
    ambient: null,
    stage: null,
    figure: null,
    img: null,
    metaCode: null,
    metaCat: null,
    metaDate: null,
    metaDim: null,
    caption: null,
    strip: null,
    playBtn: null,
    fsBtn: null,
    zoomBtn: null,
    pureBtn: null,
    list: [],
    idx: 0,
    scale: 1,
    slideshowTimer: null,
    stripRangeStart: -1,
    stripRangeEnd: -1,
    onStateChange: null
  };

  function ensureLightbox() {
    if (lb.el && document.body.contains(lb.el)) return;

    var el = document.createElement('div');
    el.className = 'pw-lightbox';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', '照片全屏查看器');
    el.innerHTML =
      '<div class="pw-lightbox__ambient" aria-hidden="true"></div>' +
      '<div class="pw-lightbox__top">' +
      '<div class="pw-lightbox__meta">' +
      '<span class="pw-lightbox__pill" data-lb-code></span>' +
      '<span class="pw-lightbox__pill" data-lb-cat></span>' +
      '<span class="pw-lightbox__pill" data-lb-date></span>' +
      '<span class="pw-lightbox__pill" data-lb-dim></span>' +
      '</div>' +
      '<div class="pw-lightbox__actions">' +
      '<button class="pw-lb-btn" type="button" data-lb-play aria-label="自动放映（空格）" title="自动放映 (Space)">' + ICON.play + '</button>' +
      '<button class="pw-lb-btn" type="button" data-lb-zoom aria-label="缩放图片（+/-）" title="缩放 (+/-)">' + ICON.zoom + '</button>' +
      '<button class="pw-lb-btn" type="button" data-lb-pure aria-label="纯净模式（I）" title="纯净模式 (I)">' + ICON.eye + '</button>' +
      '<button class="pw-lb-btn" type="button" data-lb-fs aria-label="全屏切换（F）" title="全屏 (F)">' + ICON.fullscreen + '</button>' +
      '<button class="pw-lb-btn" type="button" data-lb-close aria-label="关闭（Esc）" title="关闭 (Esc)">' + ICON.close + '</button>' +
      '</div>' +
      '</div>' +
      '<div class="pw-lightbox__stage">' +
      '<button class="pw-lb-btn pw-lightbox__nav pw-lightbox__prev" type="button" data-lb-prev aria-label="上一张（←）">' + ICON.prev + '</button>' +
      '<figure class="pw-lightbox__figure">' +
      '<img class="pw-lightbox__img" alt="">' +
      '</figure>' +
      '<button class="pw-lb-btn pw-lightbox__nav pw-lightbox__next" type="button" data-lb-next aria-label="下一张（→）">' + ICON.next + '</button>' +
      '</div>' +
      '<div class="pw-lightbox__foot">' +
      '<p class="pw-lightbox__caption"></p>' +
      '<div class="pw-lightbox__strip" role="listbox" aria-label="胶片缩略图快速跳转"></div>' +
      '</div>';

    document.body.appendChild(el);

    lb.el = el;
    lb.ambient = el.querySelector('.pw-lightbox__ambient');
    lb.stage = el.querySelector('.pw-lightbox__stage');
    lb.figure = el.querySelector('.pw-lightbox__figure');
    lb.img = el.querySelector('.pw-lightbox__img');
    lb.metaCode = el.querySelector('[data-lb-code]');
    lb.metaCat = el.querySelector('[data-lb-cat]');
    lb.metaDate = el.querySelector('[data-lb-date]');
    lb.metaDim = el.querySelector('[data-lb-dim]');
    lb.caption = el.querySelector('.pw-lightbox__caption');
    lb.strip = el.querySelector('.pw-lightbox__strip');
    lb.playBtn = el.querySelector('[data-lb-play]');
    lb.fsBtn = el.querySelector('[data-lb-fs]');
    lb.zoomBtn = el.querySelector('[data-lb-zoom]');
    lb.pureBtn = el.querySelector('[data-lb-pure]');

    el.querySelector('[data-lb-close]').addEventListener('click', closeLightbox);
    el.querySelector('[data-lb-prev]').addEventListener('click', function () {
      showLightboxAt(lb.idx - 1);
    });
    el.querySelector('[data-lb-next]').addEventListener('click', function () {
      showLightboxAt(lb.idx + 1);
    });
    lb.playBtn.addEventListener('click', toggleSlideshow);
    lb.zoomBtn.addEventListener('click', function () {
      setLightboxScale(lb.scale > 1.05 ? 1 : 2);
    });
    lb.pureBtn.addEventListener('click', function () {
      var on = lb.el.classList.toggle('is-pure');
      lb.pureBtn.classList.toggle('is-active', on);
    });
    lb.fsBtn.addEventListener('click', toggleFullscreen);

    // 点击背景空白处关闭灯箱
    lb.stage.addEventListener('click', function (e) {
      if (e.target === lb.stage || e.target === lb.figure) {
        closeLightbox();
      }
    });

    // 桌面双击或单击放大图片
    lb.img.addEventListener('dblclick', function (e) {
      e.stopPropagation();
      setLightboxScale(lb.scale > 1.05 ? 1 : 2);
    });

    // 滚轮缩放（按下 Ctrl 或已处于缩放态时响应，避免误触）
    lb.stage.addEventListener(
      'wheel',
      function (e) {
        if (!lb.el.classList.contains('is-open')) return;
        if (e.ctrlKey || lb.scale > 1) {
          e.preventDefault();
          var next = lb.scale + (e.deltaY < 0 ? 0.25 : -0.25);
          setLightboxScale(next);
        }
      },
      { passive: false }
    );

    // 胶片缩略图点击跳转
    lb.strip.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-lb-jump]') : null;
      if (!btn) return;
      var targetIdx = parseInt(btn.getAttribute('data-lb-jump'), 10);
      if (!isNaN(targetIdx)) showLightboxAt(targetIdx);
    });

    bindLightboxTouch();
  }

  /* 移动端触摸手势：左右滑动切图 / 下滑关闭 / 双击放大 / 双指捏合缩放 */
  function bindLightboxTouch() {
    var startX = 0;
    var startY = 0;
    var dx = 0;
    var dy = 0;
    var mode = ''; // 'swipe-x' | 'swipe-y' | 'pinch'
    var pinchStartDist = 0;
    var pinchStartScale = 1;
    var lastTapTime = 0;

    function getTouchDist(touches) {
      var a = touches[0];
      var b = touches[1];
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    }

    lb.stage.addEventListener(
      'touchstart',
      function (e) {
        if (!lb.el.classList.contains('is-open')) return;
        if (e.touches.length === 2) {
          mode = 'pinch';
          pinchStartDist = getTouchDist(e.touches);
          pinchStartScale = lb.scale;
          lb.figure.classList.add('is-dragging');
          return;
        }
        if (e.touches.length === 1) {
          var now = Date.now();
          if (now - lastTapTime < 280 && e.target === lb.img) {
            setLightboxScale(lb.scale > 1.05 ? 1 : 2);
            lastTapTime = 0;
            return;
          }
          lastTapTime = now;
          startX = e.touches[0].clientX;
          startY = e.touches[0].clientY;
          dx = 0;
          dy = 0;
          mode = '';
        }
      },
      { passive: true }
    );

    lb.stage.addEventListener(
      'touchmove',
      function (e) {
        if (!lb.el.classList.contains('is-open')) return;
        if (mode === 'pinch' && e.touches.length === 2 && pinchStartDist > 0) {
          e.preventDefault();
          var ratio = getTouchDist(e.touches) / pinchStartDist;
          setLightboxScale(pinchStartScale * ratio);
          return;
        }
        if (e.touches.length !== 1 || lb.scale > 1.05) return;

        dx = e.touches[0].clientX - startX;
        dy = e.touches[0].clientY - startY;

        if (!mode && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
          mode = Math.abs(dx) >= Math.abs(dy) ? 'swipe-x' : 'swipe-y';
          lb.figure.classList.add('is-dragging');
        }

        if (mode === 'swipe-x') {
          e.preventDefault();
          lb.figure.style.transform = 'translate3d(' + dx * 0.85 + 'px, 0, 0)';
        } else if (mode === 'swipe-y' && dy > 0) {
          e.preventDefault();
          var fade = Math.max(0.45, 1 - dy / 340);
          lb.figure.style.transform = 'translate3d(0, ' + dy * 0.85 + 'px, 0) scale(' + (0.88 + fade * 0.12) + ')';
        }
      },
      { passive: false }
    );

    lb.stage.addEventListener(
      'touchend',
      function () {
        lb.figure.classList.remove('is-dragging');
        if (mode === 'swipe-x') {
          lb.figure.style.transform = '';
          if (dx < -48) showLightboxAt(lb.idx + 1);
          else if (dx > 48) showLightboxAt(lb.idx - 1);
        } else if (mode === 'swipe-y') {
          lb.figure.style.transform = '';
          if (dy > 76) closeLightbox();
        }
        mode = '';
        dx = 0;
        dy = 0;
      },
      { passive: true }
    );
  }

  function setLightboxScale(next) {
    var clamped = Math.max(1, Math.min(3, Math.round(next * 100) / 100));
    lb.scale = clamped;
    if (!lb.img) return;
    lb.img.style.transform = clamped > 1.01 ? 'scale(' + clamped + ')' : '';
    lb.el.classList.toggle('is-zoomed', clamped > 1.01);
    if (lb.zoomBtn) lb.zoomBtn.classList.toggle('is-active', clamped > 1.01);
  }

  function stopSlideshow() {
    if (lb.slideshowTimer) {
      clearInterval(lb.slideshowTimer);
      lb.slideshowTimer = null;
    }
    if (lb.playBtn) {
      lb.playBtn.classList.remove('is-active');
      lb.playBtn.innerHTML = ICON.play;
    }
  }

  function startSlideshow() {
    stopSlideshow();
    if (!lb.list.length) return;
    if (lb.playBtn) {
      lb.playBtn.classList.add('is-active');
      lb.playBtn.innerHTML = ICON.pause;
    }
    lb.slideshowTimer = setInterval(function () {
      if (!lb.el || !lb.el.classList.contains('is-open')) {
        stopSlideshow();
        return;
      }
      showLightboxAt(lb.idx + 1, true);
    }, SLIDESHOW_MS);
  }

  function toggleSlideshow() {
    if (lb.slideshowTimer) stopSlideshow();
    else startSlideshow();
  }

  function toggleFullscreen() {
    if (!lb.el) return;
    if (document.fullscreenElement) {
      if (document.exitFullscreen) document.exitFullscreen().catch(function () {});
    } else if (lb.el.requestFullscreen) {
      lb.el.requestFullscreen().catch(function () {});
    }
  }

  function preloadNeighbors(idx) {
    if (lb.list.length < 2) return;
    var offsets = [-1, 1, 2];
    offsets.forEach(function (off) {
      var target = lb.list[((idx + off) % lb.list.length + lb.list.length) % lb.list.length];
      if (target && target.src) {
        var pre = new Image();
        pre.src = target.src;
      }
    });
  }

  /* 渲染灯箱底部胶片导轨（大相册时动态窗口化最多 36 张，保证轻快流畅） */
  function renderLightboxStrip(activeIdx) {
    if (!lb.strip) return;
    var total = lb.list.length;
    if (total <= 1) {
      lb.strip.hidden = true;
      return;
    }
    lb.strip.hidden = false;

    var windowRadius = 18;
    var start = Math.max(0, activeIdx - windowRadius);
    var end = Math.min(total - 1, activeIdx + windowRadius);

    var needRebuild =
      lb.strip.dataset.listLen !== String(total) ||
      activeIdx < lb.stripRangeStart + 3 ||
      activeIdx > lb.stripRangeEnd - 3 ||
      lb.stripRangeStart < 0;

    if (needRebuild) {
      lb.strip.innerHTML = '';
      var frag = document.createDocumentFragment();
      for (var i = start; i <= end; i++) {
        var item = lb.list[i];
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pw-lb-thumb' + (i === activeIdx ? ' is-active' : '');
        btn.setAttribute('data-lb-jump', String(i));
        btn.setAttribute('aria-label', '查看第 ' + (i + 1) + ' 张');
        var im = document.createElement('img');
        im.src = item.thumb || item.src;
        im.onerror = function () {
          if (!this.dataset.fb) { this.dataset.fb = '1'; this.src = item.src; }
        };
        im.alt = '';
        im.loading = 'lazy';
        im.decoding = 'async';
        btn.appendChild(im);
        frag.appendChild(btn);
      }
      lb.strip.appendChild(frag);
      lb.strip.dataset.listLen = String(total);
      lb.stripRangeStart = start;
      lb.stripRangeEnd = end;
    } else {
      var prevActive = lb.strip.querySelector('.pw-lb-thumb.is-active');
      if (prevActive) prevActive.classList.remove('is-active');
      var curBtn = lb.strip.querySelector('[data-lb-jump="' + activeIdx + '"]');
      if (curBtn) curBtn.classList.add('is-active');
    }

    var activeThumb = lb.strip.querySelector('.pw-lb-thumb.is-active');
    if (activeThumb && activeThumb.scrollIntoView) {
      activeThumb.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }

  function showLightboxAt(i, fromSlideshow) {
    if (!lb.list.length) return;
    ensureLightbox();
    if (!fromSlideshow && lb.slideshowTimer) {
      // 手动切换时重置放映计时，体验更顺滑
      startSlideshow();
    }
    lb.idx = ((i % lb.list.length) + lb.list.length) % lb.list.length;
    var item = lb.list[lb.idx];

    setLightboxScale(1);
    lb.figure.style.transform = '';
    lb.img.src = item.src;
    lb.img.alt = item.title || item.caption || item.category + ' ' + item.code;
    lb.ambient.style.backgroundImage = 'url("' + (item.thumb || item.src).replace(/"/g, '\\"') + '")';

    lb.metaCode.textContent = (item.code || '#' + (lb.idx + 1)) + ' · ' + (lb.idx + 1) + ' / ' + lb.list.length;
    lb.metaCat.textContent = item.catPathLabel || item.category || '';
    lb.metaDate.textContent =
      item.dateSource === 'archive' ? item.ym.replace('-', '.') : (item.date || item.ym || '');
    lb.metaDim.textContent = item.w && item.h ? item.w + '×' + item.h : '';
    lb.metaDim.hidden = !(item.w && item.h);

    var capParts = [];
    if (item.title) capParts.push(item.title);
    if (item.caption) capParts.push(item.caption);
    if (item.location) capParts.push('📍 ' + item.location);
    lb.caption.textContent = capParts.join(' · ');
    lb.caption.hidden = !capParts.length;

    renderLightboxStrip(lb.idx);
    preloadNeighbors(lb.idx);

    var wasOpen = lb.el.classList.contains('is-open');
    lb.el.classList.add('is-open');
    document.body.classList.add('el-pw-lightbox-open');
    document.body.style.overflow = 'hidden';

    if (!wasOpen && typeof lb.onStateChange === 'function') {
      lb.onStateChange(true);
    }
  }

  function openLightbox(list, index, autoPlay) {
    if (!list || !list.length) return;
    lb.list = list;
    lb.stripRangeStart = -1;
    lb.stripRangeEnd = -1;
    showLightboxAt(index || 0);
    if (autoPlay) startSlideshow();
  }

  function closeLightbox() {
    if (!lb.el || !lb.el.classList.contains('is-open')) return;
    stopSlideshow();
    setLightboxScale(1);
    lb.el.classList.remove('is-open', 'is-pure');
    if (lb.pureBtn) lb.pureBtn.classList.remove('is-active');
    document.body.classList.remove('el-pw-lightbox-open');
    document.body.style.overflow = '';
    if (document.fullscreenElement === lb.el && document.exitFullscreen) {
      document.exitFullscreen().catch(function () {});
    }
    if (typeof lb.onStateChange === 'function') {
      lb.onStateChange(false);
    }
  }

  // 全局键盘事件（仅绑定一次）
  document.addEventListener('keydown', function (e) {
    if (!lb.el || !lb.el.classList.contains('is-open')) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeLightbox();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      showLightboxAt(lb.idx - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      showLightboxAt(lb.idx + 1);
    } else if (e.key === ' ') {
      e.preventDefault();
      toggleSlideshow();
    } else if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      toggleFullscreen();
    } else if (e.key === 'i' || e.key === 'I') {
      e.preventDefault();
      var on = lb.el.classList.toggle('is-pure');
      if (lb.pureBtn) lb.pureBtn.classList.toggle('is-active', on);
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      setLightboxScale(lb.scale + 0.35);
    } else if (e.key === '-') {
      e.preventDefault();
      setLightboxScale(lb.scale - 0.35);
    } else if (e.key === '0') {
      e.preventDefault();
      setLightboxScale(1);
    }
  });

  document.addEventListener('fullscreenchange', function () {
    if (lb.fsBtn && lb.el) {
      lb.fsBtn.classList.toggle('is-active', document.fullscreenElement === lb.el);
    }
  });

  /* ========================================================================
     2. 页面实例初始化与 PJAX 清理
     ======================================================================== */
  var activeCleanup = null;

  function teardownPage() {
    if (typeof activeCleanup === 'function') {
      activeCleanup();
      activeCleanup = null;
    }
    closeLightbox();
  }

  /* 计算真实宽高比（适度限幅，防止超长截图单张撑爆一列） */
  function getClampedAspect(photo) {
    var w = Number(photo.w) || 4;
    var h = Number(photo.h) || 3;
    var ratio = w / h;
    if (!isFinite(ratio) || ratio <= 0) ratio = 4 / 3;
    return Math.max(0.58, Math.min(1.85, ratio));
  }

  function getMasonryColCount() {
    var vw = window.innerWidth || 1280;
    if (vw <= 768) return 2;
    if (vw <= 1080) return 3;
    return 4;
  }

  function createSprocketsHTML() {
    return '<div class="pw-card__sprockets" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>';
  }

  function createGalleryCard(photo, idxInFiltered) {
    var fig = document.createElement('figure');
    fig.className = 'pw-card';
    fig.setAttribute('tabindex', '0');
    fig.setAttribute('role', 'button');
    fig.setAttribute('data-pw-idx', String(idxInFiltered));
    fig.setAttribute(
      'aria-label',
      '查看大图：' + (photo.title || photo.caption || photo.catPathLabel || photo.category + ' ' + photo.code)
    );

    var dateShort = photo.ym ? photo.ym.replace('-', '.') : '';
    var badgeText = photo.code + ' · ' + photo.catEn + (dateShort ? ' · ' + dateShort : '');
    var ratio = getClampedAspect(photo);

    var cardImgSrc = photo.thumb || photo.src;
    fig.innerHTML =
      createSprocketsHTML() +
      '<div class="pw-card__media" style="aspect-ratio:' + ratio.toFixed(4) + '">' +
      '<img class="pw-card__img" src="' + escAttr(cardImgSrc) + '" data-full="' + escAttr(photo.src) + '" alt="' +
      escAttr(photo.title || photo.caption || photo.catPathLabel || photo.category) +
      '" loading="lazy" decoding="async">' +
      '<div class="pw-card__overlay" aria-hidden="true">' +
      '<span class="pw-card__hud-tl"></span><span class="pw-card__hud-tr"></span>' +
      '<span class="pw-card__hud-bl"></span><span class="pw-card__hud-br"></span>' +
      '<div class="pw-card__hud-bar">' +
      '<span class="pw-card__badge">' + badgeText + '</span>' +
      '<span class="pw-card__zoom">↗</span>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<figcaption class="pw-card__sheet-meta">' +
      '<span class="pw-card__sheet-code">' + photo.code + '</span>' +
      '<span class="pw-card__sheet-right">' +
      '<span>' + dateShort + '</span>' +
      '<span class="pw-card__sheet-cat">' + photo.catEn + '</span>' +
      '</span>' +
      '</figcaption>';

    var img = fig.querySelector('.pw-card__img');
    if (img.complete && img.naturalWidth > 0) {
      fig.classList.add('is-loaded');
    } else {
      img.addEventListener(
        'load',
        function () {
          fig.classList.add('is-loaded');
        },
        { once: true }
      );
      img.addEventListener('error', function () {
        if (!img.dataset.fb && img.dataset.full && img.src !== img.dataset.full) {
          img.dataset.fb = '1';
          img.src = img.dataset.full;
          return;
        }
        fig.classList.add('is-broken');
      });
    }

    return fig;
  }

  function boot() {
    var wall = document.getElementById('photo-wall');
    if (!wall) {
      document.body.classList.remove('el-page-photos');
      teardownPage();
      return;
    }

    document.body.classList.add('el-page-photos');
    if (wall.dataset.wallReady === '1') return;
    wall.dataset.wallReady = '1';

    var dataEl = document.getElementById('el-photo-data');
    var payload = null;
    if (dataEl) {
      try {
        payload = JSON.parse(dataEl.textContent || '{}');
      } catch (e) {
        payload = null;
      }
    }
    if (!payload || !Array.isArray(payload.photos) || !payload.photos.length) return;

    var allPhotos = payload.photos;
    var featuredList = Array.isArray(payload.featured) ? payload.featured : [];

    // 视图与筛选状态
    var state = {
      cat: 'all',
      sub1: 'all',
      sub2: 'all',
      year: 'all',
      month: 'all',
      view: 'editorial', // 'editorial' | 'sheet' | 'timeline'
      filtered: allPhotos.slice(),
      rendered: 0
    };

    var grid = wall.querySelector('[data-pw-grid]');
    var timelineEl = wall.querySelector('[data-pw-timeline]');
    var emptyEl = wall.querySelector('[data-pw-empty]');
    var moreWrap = wall.querySelector('[data-pw-more-wrap]');
    var moreBtn = wall.querySelector('[data-pw-more]');
    var sentinel = wall.querySelector('[data-pw-sentinel]');
    var statEl = wall.querySelector('[data-pw-stat]');
    var subbarEl = wall.querySelector('[data-pw-subbar]');
    var sub1Box = wall.querySelector('[data-pw-sub1]');
    var subDivEl = wall.querySelector('[data-pw-sub-div]');
    var sub2Box = wall.querySelector('[data-pw-sub2]');
    var yearsBox = wall.querySelector('[data-pw-years]');
    var monthsBox = wall.querySelector('[data-pw-months]');
    var tabBtns = wall.querySelectorAll('[data-pw-cat]');
    var viewBtns = wall.querySelectorAll('[data-pw-view]');

    /* ---- A. 首屏精选轮播 ---- */
    var stage = wall.querySelector('[data-pw-stage]');
    var slides = stage ? stage.querySelectorAll('[data-pw-slide]') : [];
    var thumbs = stage ? stage.querySelectorAll('[data-pw-thumb]') : [];
    var stageIndexEl = stage ? stage.querySelector('[data-pw-stage-index]') : null;
    var stageCodeEl = stage ? stage.querySelector('[data-pw-stage-code]') : null;
    var stageEnEl = stage ? stage.querySelector('[data-pw-stage-en]') : null;
    var stageZhEl = stage ? stage.querySelector('[data-pw-stage-zh]') : null;
    var stageToggleBtn = stage ? stage.querySelector('[data-pw-stage-toggle]') : null;

    var curSlide = 0;
    var carouselTimer = null;
    var userPaused = prefersReducedMotion();
    var hoverPaused = false;
    var lightboxPaused = false;

    function syncCarouselPauseVisual() {
      if (!stage) return;
      var paused = userPaused || hoverPaused || lightboxPaused || document.hidden;
      stage.classList.toggle('is-paused', paused);
      if (stageToggleBtn) {
        stageToggleBtn.setAttribute('aria-pressed', userPaused ? 'true' : 'false');
      }
    }

    function stopCarousel() {
      if (carouselTimer) {
        clearInterval(carouselTimer);
        carouselTimer = null;
      }
    }

    function startCarousel() {
      stopCarousel();
      syncCarouselPauseVisual();
      if (slides.length <= 1 || userPaused || hoverPaused || lightboxPaused || document.hidden) {
        return;
      }
      carouselTimer = setInterval(function () {
        goToSlide(curSlide + 1);
      }, CAROUSEL_MS);
    }

    function goToSlide(nextIdx) {
      if (!slides.length) return;
      var total = slides.length;
      curSlide = ((nextIdx % total) + total) % total;

      for (var i = 0; i < total; i++) {
        var active = i === curSlide;
        slides[i].classList.toggle('is-active', active);
        slides[i].setAttribute('aria-hidden', active ? 'false' : 'true');
        if (thumbs[i]) {
          thumbs[i].classList.remove('is-active');
          thumbs[i].setAttribute('aria-pressed', active ? 'true' : 'false');
        }
      }
      // 强制重启动画进度条
      if (thumbs[curSlide]) {
        void thumbs[curSlide].offsetWidth;
        thumbs[curSlide].classList.add('is-active');
      }

      var fp = featuredList[curSlide];
      if (fp) {
        if (stageIndexEl) {
          stageIndexEl.textContent =
            'FEATURED · ' +
            String(curSlide + 1).padStart(2, '0') +
            ' / ' +
            String(total).padStart(2, '0');
        }
        if (stageCodeEl) {
          stageCodeEl.textContent = fp.code + ' · ' + (fp.ym ? fp.ym.replace('-', '.') : '');
        }
        if (stageEnEl) {
          stageEnEl.textContent = 'CHAPTER ' + fp.catCode + ' · ' + fp.catEn;
        }
        if (stageZhEl) {
          stageZhEl.textContent = fp.title || fp.caption || fp.catPathLabel || fp.category;
        }
      }
    }

    function openCurrentFeaturedInLightbox() {
      var fp = featuredList[curSlide];
      if (!fp) return;
      var idxInAll = allPhotos.findIndex(function (p) {
        return p.id === fp.id;
      });
      openLightbox(allPhotos, idxInAll >= 0 ? idxInAll : 0, false);
    }

    if (stage) {
      var prevBtn = stage.querySelector('[data-pw-stage-prev]');
      var nextBtn = stage.querySelector('[data-pw-stage-next]');
      var openBtn = stage.querySelector('[data-pw-stage-open]');

      if (prevBtn) {
        prevBtn.addEventListener('click', function () {
          goToSlide(curSlide - 1);
          startCarousel();
        });
      }
      if (nextBtn) {
        nextBtn.addEventListener('click', function () {
          goToSlide(curSlide + 1);
          startCarousel();
        });
      }
      if (stageToggleBtn) {
        stageToggleBtn.addEventListener('click', function () {
          userPaused = !userPaused;
          startCarousel();
        });
      }
      if (openBtn) {
        openBtn.addEventListener('click', openCurrentFeaturedInLightbox);
      }

      Array.prototype.forEach.call(slides, function (s) {
        s.addEventListener('click', openCurrentFeaturedInLightbox);
      });

      Array.prototype.forEach.call(thumbs, function (th) {
        th.addEventListener('click', function () {
          var tIdx = parseInt(th.getAttribute('data-pw-thumb'), 10);
          if (!isNaN(tIdx)) {
            goToSlide(tIdx);
            startCarousel();
          }
        });
      });

      stage.addEventListener('mouseenter', function () {
        hoverPaused = true;
        startCarousel();
      });
      stage.addEventListener('mouseleave', function () {
        hoverPaused = false;
        startCarousel();
      });
      stage.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          goToSlide(curSlide - 1);
          startCarousel();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          goToSlide(curSlide + 1);
          startCarousel();
        }
      });

      // 移动端轮播滑动切换
      var stX = 0;
      var stY = 0;
      stage.addEventListener(
        'touchstart',
        function (e) {
          if (e.touches.length === 1) {
            stX = e.touches[0].clientX;
            stY = e.touches[0].clientY;
          }
        },
        { passive: true }
      );
      stage.addEventListener(
        'touchend',
        function (e) {
          if (!e.changedTouches.length) return;
          var dX = e.changedTouches[0].clientX - stX;
          var dY = e.changedTouches[0].clientY - stY;
          if (Math.abs(dX) > 42 && Math.abs(dX) > Math.abs(dY)) {
            goToSlide(dX < 0 ? curSlide + 1 : curSlide - 1);
            startCarousel();
          }
        },
        { passive: true }
      );
    }

    var onVisChange = function () {
      startCarousel();
    };
    document.addEventListener('visibilitychange', onVisChange);

    lb.onStateChange = function (isOpen) {
      lightboxPaused = isOpen;
      startCarousel();
    };

    // Hero 行动按钮
    var slideshowBtn = wall.querySelector('[data-pw-action="slideshow"]');
    var randomBtn = wall.querySelector('[data-pw-action="random"]');
    if (slideshowBtn) {
      slideshowBtn.addEventListener('click', function () {
        var list = state.filtered.length ? state.filtered : allPhotos;
        openLightbox(list, 0, true);
      });
    }
    if (randomBtn) {
      randomBtn.addEventListener('click', function () {
        var list = state.filtered.length ? state.filtered : allPhotos;
        var rnd = Math.floor(Math.random() * list.length);
        openLightbox(list, rnd, false);
      });
    }

    /* ---- B. 子分类 & 年份 / 月份时间轴筛选条 ---- */
    function getTopCategoryPhotos() {
      if (state.cat === 'all') return allPhotos;
      return allPhotos.filter(function (p) {
        return p.category === state.cat;
      });
    }

    function renderSubFilters() {
      if (!subbarEl || !sub1Box || !sub2Box) return;
      if (state.cat === 'all') {
        state.sub1 = 'all';
        state.sub2 = 'all';
        subbarEl.style.display = 'none';
        return;
      }

      var topPool = getTopCategoryPhotos();
      var sub1Order = [];
      var sub1Map = {};
      topPool.forEach(function (p) {
        if (p.sub1) {
          if (!sub1Map[p.sub1]) sub1Order.push(p.sub1);
          sub1Map[p.sub1] = (sub1Map[p.sub1] || 0) + 1;
        }
      });

      if (!sub1Order.length) {
        state.sub1 = 'all';
        state.sub2 = 'all';
        subbarEl.style.display = 'none';
        return;
      }

      if (state.sub1 !== 'all' && !sub1Map[state.sub1]) {
        state.sub1 = 'all';
        state.sub2 = 'all';
      }

      var s1Html =
        '<button class="pw-chip' + (state.sub1 === 'all' ? ' is-active' : '') +
        '" type="button" data-pw-sub1="all">全部 <span class="pw-chip__cnt">' + topPool.length + '</span></button>';
      sub1Order.forEach(function (name) {
        s1Html +=
          '<button class="pw-chip' + (state.sub1 === name ? ' is-active' : '') +
          '" type="button" data-pw-sub1="' + escAttr(name) + '">' + escAttr(name) +
          ' <span class="pw-chip__cnt">' + sub1Map[name] + '</span></button>';
      });
      sub1Box.innerHTML = s1Html;

      var sub2Order = [];
      var sub2Map = {};
      if (state.sub1 !== 'all') {
        topPool.forEach(function (p) {
          if (p.sub1 === state.sub1 && p.sub2) {
            if (!sub2Map[p.sub2]) sub2Order.push(p.sub2);
            sub2Map[p.sub2] = (sub2Map[p.sub2] || 0) + 1;
          }
        });
      }

      if (state.sub2 !== 'all' && !sub2Map[state.sub2]) {
        state.sub2 = 'all';
      }

      if (sub2Order.length) {
        var sub1Total = sub1Map[state.sub1] || 0;
        var s2Html =
          '<button class="pw-chip' + (state.sub2 === 'all' ? ' is-active' : '') +
          '" type="button" data-pw-sub2="all">全部 <span class="pw-chip__cnt">' + sub1Total + '</span></button>';
        sub2Order.forEach(function (name) {
          s2Html +=
            '<button class="pw-chip' + (state.sub2 === name ? ' is-active' : '') +
            '" type="button" data-pw-sub2="' + escAttr(name) + '">' + escAttr(name) +
            ' <span class="pw-chip__cnt">' + sub2Map[name] + '</span></button>';
        });
        sub2Box.innerHTML = s2Html;
        sub2Box.style.display = '';
        if (subDivEl) subDivEl.style.display = '';
      } else {
        sub2Box.innerHTML = '';
        sub2Box.style.display = 'none';
        if (subDivEl) subDivEl.style.display = 'none';
      }

      subbarEl.style.display = '';
    }

    function getCategoryPhotos() {
      var list = getTopCategoryPhotos();
      if (state.sub1 !== 'all') {
        list = list.filter(function (p) {
          return p.sub1 === state.sub1;
        });
      }
      if (state.sub2 !== 'all') {
        list = list.filter(function (p) {
          return p.sub2 === state.sub2;
        });
      }
      return list;
    }

    function renderTimeFilters() {
      var catPool = getCategoryPhotos();
      var yearMap = {};
      catPool.forEach(function (p) {
        yearMap[p.year] = (yearMap[p.year] || 0) + 1;
      });
      var years = Object.keys(yearMap).sort().reverse();

      // 若当前选中年份在新分类下无照片，自动回退 all
      if (state.year !== 'all' && !yearMap[state.year]) {
        state.year = 'all';
        state.month = 'all';
      }

      var yHtml =
        '<button class="pw-chip' + (state.year === 'all' ? ' is-active' : '') +
        '" type="button" data-pw-year="all">全部年份 <span class="pw-chip__cnt">' + catPool.length + '</span></button>';
      years.forEach(function (y) {
        yHtml +=
          '<button class="pw-chip' + (state.year === y ? ' is-active' : '') +
          '" type="button" data-pw-year="' + y + '">' + y + '年 <span class="pw-chip__cnt">' + yearMap[y] + '</span></button>';
      });
      yearsBox.innerHTML = yHtml;

      var yearPool =
        state.year === 'all'
          ? catPool
          : catPool.filter(function (p) {
              return p.year === state.year;
            });

      var monthMap = {};
      yearPool.forEach(function (p) {
        monthMap[p.ym] = (monthMap[p.ym] || 0) + 1;
      });
      var months = Object.keys(monthMap).sort().reverse();

      if (state.month !== 'all' && !monthMap[state.month]) {
        state.month = 'all';
      }

      var mHtml =
        '<button class="pw-chip' + (state.month === 'all' ? ' is-active' : '') +
        '" type="button" data-pw-month="all">全部月份</button>';
      months.forEach(function (ym) {
        var parts = ym.split('-');
        var label = state.year === 'all' && years.length > 1 ? parts[0] + '.' + parts[1] : parseInt(parts[1], 10) + '月';
        mHtml +=
          '<button class="pw-chip' + (state.month === ym ? ' is-active' : '') +
          '" type="button" data-pw-month="' + ym + '">' + label + ' <span class="pw-chip__cnt">' + monthMap[ym] + '</span></button>';
      });
      monthsBox.innerHTML = mHtml;
    }

    function computeFiltered() {
      var list = getCategoryPhotos();
      if (state.year !== 'all') {
        list = list.filter(function (p) {
          return p.year === state.year;
        });
      }
      if (state.month !== 'all') {
        list = list.filter(function (p) {
          return p.ym === state.month;
        });
      }
      state.filtered = list;
    }

    /* ---- C. 杂志混排 & 胶片印样 增量懒加载 ---- */
    var observer = null;

    function teardownObserver() {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
    }

    function setupObserver() {
      teardownObserver();
      if (!sentinel || !('IntersectionObserver' in window) || state.view === 'timeline') return;
      observer = new IntersectionObserver(
        function (entries) {
          if (entries[0] && entries[0].isIntersecting && state.view !== 'timeline') {
            appendGridBatch();
          }
        },
        { rootMargin: '180px 0px' }
      );
      observer.observe(sentinel);
    }

    function updateStatusUI() {
      var total = state.filtered.length;
      if (state.view === 'timeline') {
        if (statEl) statEl.textContent = '时间轴 · 共 ' + total + ' 张';
        moreWrap.hidden = true;
        return;
      }
      var remaining = total - state.rendered;
      if (statEl) {
        statEl.textContent = '已显示 ' + state.rendered + ' / ' + total + ' 张';
      }
      if (remaining > 0) {
        moreWrap.hidden = false;
        moreBtn.textContent = '加载更多照片（剩余 ' + remaining + ' 张）';
      } else {
        moreWrap.hidden = true;
      }
    }

    var masonryCols = [];
    var masonryHeights = [];
    var activeColCount = getMasonryColCount();

    function initMasonryColumns() {
      activeColCount = getMasonryColCount();
      masonryCols = [];
      masonryHeights = [];
      var frag = document.createDocumentFragment();
      for (var c = 0; c < activeColCount; c++) {
        var col = document.createElement('div');
        col.className = 'pw-masonry-col';
        masonryCols.push(col);
        masonryHeights.push(0);
        frag.appendChild(col);
      }
      grid.appendChild(frag);
    }

    function appendGridBatch() {
      if (state.rendered >= state.filtered.length) return;
      var end = Math.min(state.rendered + BATCH_SIZE, state.filtered.length);

      if (state.view === 'editorial') {
        if (!masonryCols.length) initMasonryColumns();
        for (var i = state.rendered; i < end; i++) {
          var photo = state.filtered[i];
          var card = createGalleryCard(photo, i);
          // 最短列贪心算法：每次投进当前最矮列，保证四列严丝合缝对齐零空洞
          var minIdx = 0;
          for (var c = 1; c < masonryHeights.length; c++) {
            if (masonryHeights[c] < masonryHeights[minIdx]) minIdx = c;
          }
          masonryCols[minIdx].appendChild(card);
          masonryHeights[minIdx] += (1 / getClampedAspect(photo)) + 0.06;
        }
      } else {
        var frag = document.createDocumentFragment();
        for (var j = state.rendered; j < end; j++) {
          frag.appendChild(createGalleryCard(state.filtered[j], j));
        }
        grid.appendChild(frag);
      }

      state.rendered = end;
      updateStatusUI();
    }

    /* ---- D. 时间轴分组视图（Year → Month 真实时间线） ---- */
    function buildTimelineCard(photo, idxInFiltered) {
      var fig = document.createElement('figure');
      fig.className = 'pw-tl-card';
      fig.setAttribute('tabindex', '0');
      fig.setAttribute('role', 'button');
      fig.setAttribute('data-pw-idx', String(idxInFiltered));

      var dayText =
        photo.dateSource === 'archive' ? photo.ym.replace('-', '.') : photo.date.replace(/-/g, '.');

      var tlImgSrc = photo.thumb || photo.src;
      fig.innerHTML =
        '<div class="pw-tl-card__media">' +
        '<img class="pw-tl-card__img" src="' + escAttr(tlImgSrc) + '" data-full="' + escAttr(photo.src) + '" alt="' +
        escAttr(photo.title || photo.caption || photo.catPathLabel || photo.category) +
        '" loading="lazy" decoding="async">' +
        '</div>' +
        '<figcaption class="pw-tl-card__foot">' +
        '<span class="pw-tl-card__date">' + dayText + '</span>' +
        '<span>' + photo.code + ' · ' + photo.catEn + '</span>' +
        '</figcaption>';

      var img = fig.querySelector('.pw-tl-card__img');
      img.addEventListener('error', function () {
        if (!img.dataset.fb && img.dataset.full && img.src !== img.dataset.full) {
          img.dataset.fb = '1';
          img.src = img.dataset.full;
          return;
        }
        fig.classList.add('is-broken');
      });
      return fig;
    }

    function renderTimelineView() {
      timelineEl.innerHTML = '';
      if (!state.filtered.length) return;

      // 建立 filtered 索引映射，确保点开灯箱仍按当前筛选集合连贯翻阅
      var sortedItems = state.filtered.map(function (p, idx) {
        return { photo: p, idx: idx };
      });
      sortedItems.sort(function (a, b) {
        if (a.photo.date !== b.photo.date) return a.photo.date < b.photo.date ? 1 : -1;
        return a.photo.id - b.photo.id;
      });

      var yearGroups = {};
      sortedItems.forEach(function (entry) {
        var y = entry.photo.year;
        var ym = entry.photo.ym;
        if (!yearGroups[y]) yearGroups[y] = { total: 0, months: {} };
        yearGroups[y].total++;
        if (!yearGroups[y].months[ym]) yearGroups[y].months[ym] = [];
        yearGroups[y].months[ym].push(entry);
      });

      var years = Object.keys(yearGroups).sort().reverse();
      var frag = document.createDocumentFragment();

      years.forEach(function (y) {
        var yGroup = yearGroups[y];
        var ySec = document.createElement('section');
        ySec.className = 'pw-tl-year';
        ySec.innerHTML =
          '<header class="pw-tl-year__head">' +
          '<h2 class="pw-tl-year__num">' + y + '</h2>' +
          '<span class="pw-tl-year__count">' + yGroup.total + ' FRAMES</span>' +
          '</header>';

        var months = Object.keys(yGroup.months).sort().reverse();
        months.forEach(function (ym) {
          var entries = yGroup.months[ym];
          var mNum = parseInt(ym.slice(5, 7), 10) || 1;
          var mSec = document.createElement('div');
          mSec.className = 'pw-tl-month';

          mSec.innerHTML =
            '<div class="pw-tl-month__head">' +
            '<div class="pw-tl-month__title">' +
            '<span class="pw-tl-month__zh">' + y + ' 年 ' + String(mNum).padStart(2, '0') + ' 月</span>' +
            '<span class="pw-tl-month__en">' + (MONTH_EN[mNum] || '') + '</span>' +
            '</div>' +
            '<span class="pw-tl-month__meta">' + entries.length + ' 张</span>' +
            '</div>';

          var mGrid = document.createElement('div');
          mGrid.className = 'pw-tl-grid';

          var shown = Math.min(TL_MONTH_BATCH, entries.length);
          for (var i = 0; i < shown; i++) {
            mGrid.appendChild(buildTimelineCard(entries[i].photo, entries[i].idx));
          }
          mSec.appendChild(mGrid);

          if (entries.length > shown) {
            var mMoreWrap = document.createElement('div');
            mMoreWrap.className = 'pw-tl-more';
            var mMoreBtn = document.createElement('button');
            mMoreBtn.type = 'button';
            mMoreBtn.className = 'pw-btn pw-btn--glass';
            mMoreBtn.textContent = '展开本月更多（剩余 ' + (entries.length - shown) + ' 张）';

            (function (listRef, gridRef, btnRef, wrapRef, startCount) {
              var cur = startCount;
              btnRef.addEventListener('click', function () {
                var nextEnd = Math.min(cur + TL_MONTH_BATCH * 2, listRef.length);
                var subFrag = document.createDocumentFragment();
                for (var k = cur; k < nextEnd; k++) {
                  subFrag.appendChild(buildTimelineCard(listRef[k].photo, listRef[k].idx));
                }
                gridRef.appendChild(subFrag);
                cur = nextEnd;
                if (cur >= listRef.length) {
                  wrapRef.remove();
                } else {
                  btnRef.textContent = '展开本月更多（剩余 ' + (listRef.length - cur) + ' 张）';
                }
              });
            })(entries, mGrid, mMoreBtn, mMoreWrap, shown);

            mMoreWrap.appendChild(mMoreBtn);
            mSec.appendChild(mMoreWrap);
          }

          ySec.appendChild(mSec);
        });

        frag.appendChild(ySec);
      });

      timelineEl.appendChild(frag);
    }

    /* ---- E. 统一渲染刷新 ---- */
    function renderAll(animateSwitch) {
      renderSubFilters();
      renderTimeFilters();
      computeFiltered();

      var hasItems = state.filtered.length > 0;
      emptyEl.hidden = hasItems;

      if (state.view === 'timeline') {
        teardownObserver();
        grid.hidden = true;
        timelineEl.hidden = !hasItems;
        renderTimelineView();
        updateStatusUI();
        return;
      }

      timelineEl.hidden = true;
      grid.hidden = !hasItems;
      wall.setAttribute('data-view', state.view);

      if (animateSwitch) {
        grid.classList.add('is-switching');
      }

      grid.innerHTML = '';
      masonryCols = [];
      masonryHeights = [];
      state.rendered = 0;
      if (hasItems) {
        if (state.view === 'editorial') initMasonryColumns();
        appendGridBatch();
        setupObserver();
      } else {
        teardownObserver();
        updateStatusUI();
      }

      if (animateSwitch) {
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            grid.classList.remove('is-switching');
          });
        });
      }
    }

    /* ---- F. 交互事件绑定 ---- */
    Array.prototype.forEach.call(tabBtns, function (btn) {
      btn.addEventListener('click', function () {
        var nextCat = btn.getAttribute('data-pw-cat') || 'all';
        if (nextCat === state.cat) return;
        state.cat = nextCat;
        state.sub1 = 'all';
        state.sub2 = 'all';
        Array.prototype.forEach.call(tabBtns, function (b) {
          var on = b === btn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        renderAll(true);
      });
    });

    if (sub1Box) {
      sub1Box.addEventListener('click', function (e) {
        var chip = e.target.closest ? e.target.closest('[data-pw-sub1]') : null;
        if (!chip) return;
        var nextSub1 = chip.getAttribute('data-pw-sub1') || 'all';
        if (nextSub1 === state.sub1) return;
        state.sub1 = nextSub1;
        state.sub2 = 'all';
        renderAll(true);
      });
    }

    if (sub2Box) {
      sub2Box.addEventListener('click', function (e) {
        var chip = e.target.closest ? e.target.closest('[data-pw-sub2]') : null;
        if (!chip) return;
        var nextSub2 = chip.getAttribute('data-pw-sub2') || 'all';
        if (nextSub2 === state.sub2) return;
        state.sub2 = nextSub2;
        renderAll(true);
      });
    }

    Array.prototype.forEach.call(viewBtns, function (btn) {
      btn.addEventListener('click', function () {
        var nextView = btn.getAttribute('data-pw-view') || 'editorial';
        if (nextView === state.view) return;
        state.view = nextView;
        wall.setAttribute('data-view', nextView);
        Array.prototype.forEach.call(viewBtns, function (b) {
          var on = b === btn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        // 切换视图时按当前模式重建最优 DOM（editorial 多列瀑布流 ↔ sheet 4列印样）
        renderAll(true);
      });
    });

    // 窗口跨断点缩放时自动重排瀑布流列数（4 ↔ 3 ↔ 2）
    var resizeTimer = null;
    function onWallResize() {
      if (state.view !== 'editorial') return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (getMasonryColCount() !== activeColCount) {
          renderAll(false);
        }
      }, 180);
    }
    window.addEventListener('resize', onWallResize);

    yearsBox.addEventListener('click', function (e) {
      var chip = e.target.closest ? e.target.closest('[data-pw-year]') : null;
      if (!chip) return;
      var y = chip.getAttribute('data-pw-year') || 'all';
      if (y === state.year) return;
      state.year = y;
      state.month = 'all';
      renderAll(true);
    });

    monthsBox.addEventListener('click', function (e) {
      var chip = e.target.closest ? e.target.closest('[data-pw-month]') : null;
      if (!chip) return;
      var m = chip.getAttribute('data-pw-month') || 'all';
      if (m === state.month) return;
      state.month = m;
      renderAll(true);
    });

    var resetBtn = wall.querySelector('[data-pw-reset]');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        state.cat = 'all';
        state.sub1 = 'all';
        state.sub2 = 'all';
        state.year = 'all';
        state.month = 'all';
        Array.prototype.forEach.call(tabBtns, function (b) {
          var on = b.getAttribute('data-pw-cat') === 'all';
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        renderAll(true);
      });
    }

    moreBtn.addEventListener('click', appendGridBatch);

    function handleCardOpen(target) {
      var card = target.closest ? target.closest('[data-pw-idx]') : null;
      if (!card || card.classList.contains('is-broken')) return;
      var i = parseInt(card.getAttribute('data-pw-idx'), 10);
      openLightbox(state.filtered, isNaN(i) ? 0 : i, false);
    }

    grid.addEventListener('click', function (e) {
      handleCardOpen(e.target);
    });
    grid.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        var card = e.target.closest ? e.target.closest('[data-pw-idx]') : null;
        if (card) {
          e.preventDefault();
          handleCardOpen(card);
        }
      }
    });

    timelineEl.addEventListener('click', function (e) {
      handleCardOpen(e.target);
    });
    timelineEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        var card = e.target.closest ? e.target.closest('[data-pw-idx]') : null;
        if (card) {
          e.preventDefault();
          handleCardOpen(card);
        }
      }
    });

    /* ---- G. 吸顶筛选栏：下滑自动收起、上滑再次出现，避免遮挡照片 ---- */
    var dockWrap = wall.querySelector('.pw-dock-wrap');
    var heroEl = wall.querySelector('.pw-hero');
    var lastScrollY = window.scrollY || 0;
    var dockTicking = false;

    function updateDockVisibility() {
      dockTicking = false;
      if (!dockWrap) return;
      var y = window.scrollY || 0;
      var delta = y - lastScrollY;
      // 仅在桌面吸顶模式（position: sticky）且已滚过首屏舞台后生效
      var isSticky = window.getComputedStyle(dockWrap).position === 'sticky';
      var pastHero = heroEl ? heroEl.getBoundingClientRect().bottom < 0 : y > 400;
      if (!isSticky || !pastHero) {
        dockWrap.classList.remove('is-tucked');
      } else if (delta > 6) {
        // 鼠标悬停或键盘焦点在筛选栏内时不收起
        var hovering = dockWrap.matches(':hover');
        var focused = false;
        try {
          focused = !!dockWrap.querySelector(':focus-visible');
        } catch (err) {
          focused = false;
        }
        if (!hovering && !focused) dockWrap.classList.add('is-tucked');
      } else if (delta < -6) {
        dockWrap.classList.remove('is-tucked');
      }
      if (Math.abs(delta) > 6) lastScrollY = y;
    }

    function onDockScroll() {
      if (dockTicking) return;
      dockTicking = true;
      requestAnimationFrame(updateDockVisibility);
    }

    function onDockFocusIn() {
      if (dockWrap) dockWrap.classList.remove('is-tucked');
    }

    window.addEventListener('scroll', onDockScroll, { passive: true });
    if (dockWrap) dockWrap.addEventListener('focusin', onDockFocusIn);

    // 初次渲染并启动轮播
    renderAll(false);
    startCarousel();

    activeCleanup = function () {
      stopCarousel();
      teardownObserver();
      window.removeEventListener('resize', onWallResize);
      window.removeEventListener('scroll', onDockScroll);
      if (dockWrap) dockWrap.removeEventListener('focusin', onDockFocusIn);
      clearTimeout(resizeTimer);
      document.removeEventListener('visibilitychange', onVisChange);
      lb.onStateChange = null;
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  document.addEventListener('pjax:send', teardownPage);
  document.addEventListener('pjax:complete', boot);
})();
