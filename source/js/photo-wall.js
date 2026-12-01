/* ==========================================================================
   EndlessLoop · 照片墙交互（分批懒加载 + 单例灯箱 + 容错）
   --------------------------------------------------------------------------
   升级要点（P1）：
     - 读取内联 JSON (#el-photo-data)，打开分类后每批仅渲染 24 张，
       滚动触底由 IntersectionObserver 自动续载，避免 269 张图片同时并发中断；
     - 图片加载失败时优雅隐藏该卡片（不留裂图图标）；
     - 灯箱改为全局单例，根除 PJAX 反复进入照片墙时 DOM 与 keydown 泄漏，
       并增加当前张数/总数提示。
   ========================================================================== */

(function () {
  'use strict';

  var BATCH_SIZE = 24;

  var ICON = {
    close:
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M18.3 5.71 12 12l6.3 6.29-1.41 1.42L10.59 13.4 4.3 19.7 2.88 18.3 9.17 12 2.88 5.7 4.3 4.3l6.29 6.29 6.3-6.3z"/></svg>',
    prev:
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>',
    next:
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M8.59 16.59 10 18l6-6-6-6-1.41 1.41L13.17 12z"/></svg>'
  };

  /* ---- 全局单例灯箱（跨 PJAX 复用，不重复绑定） ---- */
  var lightbox = null;
  var lbImg = null;
  var lbCaption = null;
  var lbCount = null;
  var lbList = [];
  var lbIdx = 0;

  function ensureLightbox() {
    if (lightbox && document.body.contains(lightbox)) return;

    lightbox = document.createElement('div');
    lightbox.className = 'photo-wall-lightbox';
    lightbox.setAttribute('role', 'dialog');
    lightbox.setAttribute('aria-label', '照片查看');
    lightbox.innerHTML =
      '<button class="photo-wall-lightbox__btn photo-wall-lightbox__close" type="button" aria-label="关闭">' +
      ICON.close +
      '</button>' +
      '<button class="photo-wall-lightbox__btn photo-wall-lightbox__prev" type="button" aria-label="上一张">' +
      ICON.prev +
      '</button>' +
      '<div class="photo-wall-lightbox__stage">' +
      '<img class="photo-wall-lightbox__img" alt="">' +
      '<p class="photo-wall-lightbox__caption"></p>' +
      '<span class="photo-wall-lightbox__count"></span>' +
      '</div>' +
      '<button class="photo-wall-lightbox__btn photo-wall-lightbox__next" type="button" aria-label="下一张">' +
      ICON.next +
      '</button>';
    document.body.appendChild(lightbox);

    lbImg = lightbox.querySelector('.photo-wall-lightbox__img');
    lbCaption = lightbox.querySelector('.photo-wall-lightbox__caption');
    lbCount = lightbox.querySelector('.photo-wall-lightbox__count');

    lightbox.querySelector('.photo-wall-lightbox__close').addEventListener('click', closeLightbox);
    lightbox.querySelector('.photo-wall-lightbox__prev').addEventListener('click', function () {
      showLightboxAt(lbIdx - 1);
    });
    lightbox.querySelector('.photo-wall-lightbox__next').addEventListener('click', function () {
      showLightboxAt(lbIdx + 1);
    });
    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox) closeLightbox();
    });
  }

  function showLightboxAt(i) {
    if (!lbList.length) return;
    ensureLightbox();
    lbIdx = ((i % lbList.length) + lbList.length) % lbList.length;
    var item = lbList[lbIdx];
    lbImg.src = item.src;
    lbImg.alt = item.caption || '';
    lbCaption.textContent = item.caption || '';
    lbCount.textContent = lbIdx + 1 + ' / ' + lbList.length;
    lightbox.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  document.addEventListener('keydown', function (e) {
    if (!lightbox || !lightbox.classList.contains('is-open')) return;
    if (e.key === 'Escape') closeLightbox();
    else if (e.key === 'ArrowLeft') showLightboxAt(lbIdx - 1);
    else if (e.key === 'ArrowRight') showLightboxAt(lbIdx + 1);
  });

  function boot() {
    var wall = document.getElementById('photo-wall');
    if (!wall || wall.dataset.wallReady === '1') return;
    wall.dataset.wallReady = '1';

    var dataEl = document.getElementById('el-photo-data');
    var photoMap = {};
    if (dataEl) {
      try {
        photoMap = JSON.parse(dataEl.textContent || '{}') || {};
      } catch (e) {
        photoMap = {};
      }
    }

    var index = wall.querySelector('.photo-wall__index');
    var gallery = wall.querySelector('.photo-wall__gallery');
    var backBtn = wall.querySelector('.photo-wall__gallery-back');
    var titleEl = wall.querySelector('.photo-wall__gallery-title');
    var statEl = wall.querySelector('.photo-wall__gallery-stat');
    var grid = wall.querySelector('[data-pw-grid]');
    var moreWrap = wall.querySelector('.photo-wall__more-wrap');
    var moreBtn = wall.querySelector('.photo-wall__more-btn');
    var sentinel = wall.querySelector('.photo-wall__sentinel');
    var cards = wall.querySelectorAll('.photo-wall__card');

    var currentList = [];
    var rendered = 0;
    var observer = null;

    function updateMoreUI() {
      var remaining = currentList.length - rendered;
      if (statEl) {
        statEl.textContent = rendered + ' / ' + currentList.length + ' 张';
      }
      if (remaining > 0) {
        moreWrap.hidden = false;
        moreBtn.textContent = '加载更多（剩余 ' + remaining + ' 张）';
      } else {
        moreWrap.hidden = true;
      }
    }

    function appendBatch() {
      if (rendered >= currentList.length) return;
      var end = Math.min(rendered + BATCH_SIZE, currentList.length);
      var frag = document.createDocumentFragment();

      for (var i = rendered; i < end; i++) {
        var p = currentList[i];
        var fig = document.createElement('figure');
        fig.className = 'photo-wall__item';
        fig.setAttribute('data-pw-idx', String(i));
        fig.setAttribute('data-caption', p.caption || '');

        var img = document.createElement('img');
        img.src = p.src;
        img.alt = p.caption || '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.addEventListener(
          'error',
          (function (el) {
            return function () {
              el.classList.add('is-broken');
            };
          })(fig),
          { once: true }
        );

        fig.appendChild(img);
        frag.appendChild(fig);
      }

      grid.appendChild(frag);
      rendered = end;
      updateMoreUI();
    }

    function teardownObserver() {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
    }

    function setupObserver() {
      teardownObserver();
      if (!sentinel || !('IntersectionObserver' in window)) return;
      observer = new IntersectionObserver(
        function (entries) {
          if (entries[0] && entries[0].isIntersecting && !gallery.hidden) {
            appendBatch();
          }
        },
        { rootMargin: '320px 0px' }
      );
      observer.observe(sentinel);
    }

    function openCategory(zh) {
      currentList = Array.isArray(photoMap[zh]) ? photoMap[zh] : [];
      rendered = 0;
      grid.innerHTML = '';
      titleEl.textContent = zh;
      index.hidden = true;
      gallery.hidden = false;
      appendBatch();
      setupObserver();
      window.scrollTo(0, 0);
    }

    function closeCategory() {
      teardownObserver();
      index.hidden = false;
      gallery.hidden = true;
      window.scrollTo(0, 0);
    }

    Array.prototype.forEach.call(cards, function (card) {
      card.addEventListener('click', function () {
        openCategory(card.getAttribute('data-pw-open'));
      });
    });

    backBtn.addEventListener('click', closeCategory);
    moreBtn.addEventListener('click', appendBatch);

    grid.addEventListener('click', function (e) {
      var it = e.target.closest ? e.target.closest('.photo-wall__item') : null;
      if (!it || it.classList.contains('is-broken')) return;
      var i = parseInt(it.getAttribute('data-pw-idx'), 10);
      lbList = currentList;
      showLightboxAt(isNaN(i) ? 0 : i);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  document.addEventListener('pjax:complete', boot);
})();
