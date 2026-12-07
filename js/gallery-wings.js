/* ==========================================================================
   EndlessLiu · 一馆七厅（Midnight Anime Gallery 全站漫游交互引擎）
   --------------------------------------------------------------------------
   职责（完全兼容 Butterfly PJAX，零破坏既有业务页面内容）：
     1. 自动识别当前 URL 所属展厅（01~07），实时更新顶栏展厅铭牌与 Ambient 氛围溢光
     2. 组装三段分离悬浮顶栏（左：品牌+七厅楼层导览 / 中：精简导航 / 右：⌘K+色相+昼夜）
     3. /blog/ 策展双幕橱窗（4 幅二次元藏画切换 + Ambient 联动变色）
     4. 文章详情页：无 404 文首铭牌 + 左侧目录一键折叠/展开宽屏专注阅读
     5. 02~07 功能专页：注入紧凑 EX.0x 门牌信息与微型藏画缩略预览
   ========================================================================== */

(function () {
  'use strict';

  var WINGS = [
    {
      id: '01',
      name: '阅读展厅',
      en: 'ARTICLES · /blog/',
      route: '/blog/',
      img: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/9.jpg',
      climate: '暖金书房浮尘',
      desc: 'CS 专业笔记、408 考研复盘、AI 智能体实践与深夜随笔。',
      statKey: 'posts',
      statFmt: function (s) { return (s.posts || 11) + ' 篇精选'; }
    },
    {
      id: '02',
      name: '影像展厅',
      en: 'GALLERY · /photos/',
      route: '/photos/',
      img: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/Camera_XHS_1790510745902notes_pre_post_1040g3k83.jpg',
      climate: '暗房暖光散景',
      desc: '横跨旅行、运动、小动物与学习日常的真实光影档案馆。',
      statKey: 'photos',
      statFmt: function (s) { return (s.photos || 264) + ' 张实拍'; }
    },
    {
      id: '03',
      name: '奔跑展厅',
      en: 'MARATHON · /running/',
      route: '/running/',
      img: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/5.jpg',
      climate: '星海蓝调夜跑',
      desc: 'COROS 高驰实测累计跑量、全马/半马 PB 与骑行数据中心。',
      statKey: 'fullPb',
      statFmt: function (s) { return 'PB ' + (s.fullPb || '3:05:49'); }
    },
    {
      id: '04',
      name: '工坊展厅',
      en: 'PROJECTS · /projects/',
      route: '/projects/',
      img: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/10.jpg',
      climate: '水镜星夜代码',
      desc: '把计算机课本原理写成代码，打磨成真正可交互的软件系统。',
      statKey: 'projects',
      statFmt: function (s) { return (s.projects || 6) + ' 个作品'; }
    },
    {
      id: '05',
      name: '邻里展厅',
      en: 'FRIENDS · /friends/',
      route: '/friends/',
      img: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/7.jpg',
      climate: '春日樱吹雪',
      desc: '独立博客同行者、开源同好互访传送门与来客留言簿。',
      statKey: 'friends',
      statFmt: function (s) { return (s.friends || 6) + ' 位同行'; }
    },
    {
      id: '06',
      name: '雪落展厅',
      en: 'SNOWFALL · /about/',
      route: '/about/',
      img: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/girl.webp',
      climate: '雪落山静微雪',
      desc: '镇江 CS 本科生 · 雪落山静の普通人 · 408 进度与番剧书架。',
      statKey: 'studyPct',
      statFmt: function (s) { return '408 · ' + (s.studyPct || 25) + '%'; }
    },
    {
      id: '07',
      name: '跃动展厅',
      en: 'MOMENTS · /moments/',
      route: '/moments/',
      img: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/4.jpg',
      climate: '晨曦流光星雾',
      desc: '266 天日常轨迹生成的实时 BFS 贪吃蛇动态画布与速发墙。',
      statKey: 'streak',
      statFmt: function (s) { return '连续 ' + (s.streak || 14) + ' 天'; }
    }
  ];

  var THEME_LABELS = {
    frieren: '葬送的芙莉莲 · 柔光藏画',
    bocchi: '孤独摇滚 · 青春夜色',
    violet: '紫罗兰永恒花园 · 光影典藏',
    furina: '原神·芙宁娜 · 水光剧场',
    yourname: '你的名字 · 黄昏彗星',
    starrail: '崩坏·星穹铁道 · 星梦画卷',
    wuwa: '鸣潮 · 清冷星海',
    nightsky: '星空夜色少女 · 深夜典藏'
  };

  var BLOG_EXHIBITS = [
    {
      title: '窗畔清影 · 阅读展厅主藏画',
      file: 'source/img/二次元/9.jpg',
      src: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/9.jpg',
      pos: 'center 24%'
    },
    {
      title: '星海流光 · 午夜藏画',
      file: 'source/img/二次元/5.jpg',
      src: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/5.jpg',
      pos: 'center 26%'
    },
    {
      title: '晨曦蒲公英 · 柔光藏画',
      file: 'source/img/二次元/4.jpg',
      src: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/4.jpg',
      pos: '60% 24%'
    },
    {
      title: '樱花晴空 · 春日藏画',
      file: 'source/img/二次元/7.jpg',
      src: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/7.jpg',
      pos: 'center 22%'
    }
  ];

  // 自动吸纳 window.EL_BG_POOL 中新增的精选二次元藏画（wh_<theme>_<id>.jpg）
  (function mergePoolExhibits() {
    var pool = Array.isArray(window.EL_BG_POOL) ? window.EL_BG_POOL : [];
    var seen = {};
    BLOG_EXHIBITS.forEach(function (item) { seen[item.src] = true; });
    pool.forEach(function (src) {
      if (!src || seen[src]) return;
      var decoded = src;
      try { decoded = decodeURIComponent(src); } catch (e) {}
      var fname = decoded.split('/').pop() || '';
      var m = /^wh_([a-z]+)_([a-z0-9]+)\./i.exec(fname);
      if (!m) return;
      seen[src] = true;
      BLOG_EXHIBITS.push({
        title: THEME_LABELS[m[1].toLowerCase()] || '二次元典藏 · 精选画作',
        file: 'source/img/二次元/' + fname,
        src: src,
        pos: 'center 24%'
      });
    });
    var totalStr = String(BLOG_EXHIBITS.length).padStart(2, '0');
    BLOG_EXHIBITS.forEach(function (item, idx) {
      item.no = 'EX.' + String(idx + 1).padStart(2, '0') + ' / ' + totalStr;
    });
  })();

  var STORE_EXHIBIT = 'el-gw-exhibit-idx';
  var STORE_TOC = 'el-gw-toc-collapsed';
  var floorMapEl = null;
  var exhibitIdx = 0;

  try {
    var savedEx = parseInt(localStorage.getItem(STORE_EXHIBIT), 10);
    if (!isNaN(savedEx) && savedEx >= 0 && savedEx < BLOG_EXHIBITS.length) exhibitIdx = savedEx;
  } catch (e) {}

  function detectWing() {
    var p = (window.location.pathname || '/').toLowerCase();
    if (p.indexOf('/photos') === 0) return WINGS[1];
    if (p.indexOf('/running') === 0 || p.indexOf('/life') === 0) return WINGS[2];
    if (p.indexOf('/projects') === 0) return WINGS[3];
    if (p.indexOf('/friends') === 0 || p.indexOf('/guestbook') === 0) return WINGS[4];
    if (p.indexOf('/about') === 0) return WINGS[5];
    if (p.indexOf('/moments') === 0) return WINGS[6];
    return WINGS[0];
  }

  function setAmbientImage(url) {
    var art = document.getElementById('gw-ambient-art');
    if (art && url) {
      art.style.backgroundImage = 'url("' + url + '")';
    }
  }

  /* ---------------------------------------------------------------------
     1. 组装三段悬浮顶栏 + 七厅楼层导览器
     --------------------------------------------------------------------- */
  function ensureFloorMap(activeWing) {
    var stats = window.EL_GALLERY_STATS || {};
    if (!floorMapEl) {
      floorMapEl = document.createElement('div');
      floorMapEl.id = 'gw-floor-map';
      floorMapEl.className = 'gw-floor-map';
      floorMapEl.setAttribute('role', 'dialog');
      floorMapEl.setAttribute('aria-label', '深夜次元画廊七大展厅导览');
      document.body.appendChild(floorMapEl);
    }

    var itemsHtml = WINGS.map(function (w) {
      var on = w.id === activeWing.id;
      return (
        '<a class="gw-floor-item' + (on ? ' is-active' : '') + '" href="' + w.route + '">' +
          '<img class="gw-floor-thumb" src="' + w.img + '" alt="' + w.name + '" loading="lazy">' +
          '<div class="gw-floor-meta">' +
            '<div class="gw-floor-title"><span>' + w.id + '</span><span>·</span><span>' + w.name + '</span></div>' +
            '<div class="gw-floor-sub">' + w.en + '</div>' +
          '</div>' +
          '<span class="gw-floor-stat">' + w.statFmt(stats) + '</span>' +
        '</a>'
      );
    }).join('');

    floorMapEl.innerHTML =
      '<div class="gw-floor-head">' +
        '<strong>✦ 深夜次元画廊 · 七厅导览</strong>' +
        '<span>PJAX 不断音</span>' +
      '</div>' +
      '<div class="gw-floor-list">' + itemsHtml + '</div>' +
      '<div class="gw-floor-foot">' +
        '<a href="/" data-pjax-state="false">🖼️ 返回主门户：深夜画廊 /</a>' +
        '<a href="/harbor/" data-pjax-state="false">🌊 3D 海湾</a>' +
      '</div>';
  }

  function setFloorOpen(open) {
    if (!floorMapEl) return;
    floorMapEl.classList.toggle('is-open', open);
    var btn = document.getElementById('gw-wing-btn');
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function syncThemeLabel() {
    var themeBtn = document.getElementById('el-nav-theme');
    if (!themeBtn) return;
    var label = themeBtn.querySelector('.gw-theme-label');
    if (!label) {
      label = document.createElement('span');
      label.className = 'gw-theme-label';
      themeBtn.appendChild(label);
    }
    var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    label.textContent = isDark ? '点亮晨光' : '切回深夜';
  }

  function enhanceNavbar(activeWing) {
    var nav = document.getElementById('nav');
    if (!nav) return;

    // 1) 左胶囊注入展厅楼层导览按钮
    var blogInfo = document.getElementById('blog-info');
    if (blogInfo) {
      var wingBtn = document.getElementById('gw-wing-btn');
      if (!wingBtn) {
        wingBtn = document.createElement('button');
        wingBtn.id = 'gw-wing-btn';
        wingBtn.type = 'button';
        wingBtn.className = 'gw-wing-btn';
        wingBtn.setAttribute('aria-expanded', 'false');
        wingBtn.setAttribute('aria-controls', 'gw-floor-map');
        wingBtn.title = '点击展开七大展厅楼层导览';
        blogInfo.appendChild(wingBtn);
      }
      wingBtn.innerHTML =
        '<span>' + activeWing.id + ' · ' + activeWing.name + '</span>' +
        '<span class="gw-wing-btn__chev" aria-hidden="true">▾</span>';
    }

    // 2) 右胶囊聚合：⌘K + Dream Palette + 晨光/深夜按钮
    var tools = nav.querySelector('.gw-nav-tools');
    if (!tools) {
      tools = document.createElement('div');
      tools.className = 'gw-nav-tools';
      nav.appendChild(tools);
    }

    if (!tools.querySelector('.gw-cmd-btn')) {
      var cmdBtn = document.createElement('button');
      cmdBtn.type = 'button';
      cmdBtn.className = 'gw-cmd-btn';
      cmdBtn.title = '全站快速检索 (Ctrl + K)';
      cmdBtn.innerHTML = '<i class="fas fa-search" aria-hidden="true"></i><span>⌘K</span>';
      cmdBtn.addEventListener('click', function () {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
      });
      tools.appendChild(cmdBtn);
    }

    // 把 appearance.js 注入的 #el-palette 和 #el-nav-theme 收进右胶囊正常文档流
    var palette = document.getElementById('el-palette');
    if (palette && palette.parentNode !== tools) tools.appendChild(palette);

    var themeBtn = document.getElementById('el-nav-theme');
    if (themeBtn && themeBtn.parentNode !== tools) tools.appendChild(themeBtn);
    syncThemeLabel();

    ensureFloorMap(activeWing);
  }

  /* ---------------------------------------------------------------------
     2. /blog/ 首页策展双幕橱窗 Hero
     --------------------------------------------------------------------- */
  function enhanceBlogHero() {
    var header = document.getElementById('page-header');
    if (!header || !header.classList.contains('full_page')) return;

    var info = header.querySelector('#site-info');
    if (!info) return;

    var stats = window.EL_GALLERY_STATS || {};

    if (!info.querySelector('.gw-hero-left')) {
      var titleEl = info.querySelector('#site-title');
      var subEl = info.querySelector('#site-subtitle');

      var left = document.createElement('div');
      left.className = 'gw-hero-left';

      var eye = document.createElement('div');
      eye.className = 'gw-hero-eyebrow';
      eye.innerHTML = 'EXHIBITION ROOM 01 / <b>ANIME READING GALLERY</b>';
      left.appendChild(eye);

      if (titleEl) left.appendChild(titleEl);
      if (subEl) left.appendChild(subEl);

      var desc = document.createElement('p');
      desc.className = 'gw-hero-desc';
      desc.textContent = '从 3D 深夜画廊推门而入的阅读展厅：安放 CS 专业笔记、408 考研复盘、AI 智能体折腾与 42.195 km 的奔跑记忆。';
      left.appendChild(desc);

      var chips = document.createElement('div');
      chips.className = 'gw-hero-chips';
      chips.innerHTML =
        '<a class="gw-hero-chip" href="/running/">🏃 全马 <b>' + (stats.fullPb || '3:05:49') + '</b> · ' + (stats.runCur || 2269) + ' km</a>' +
        '<a class="gw-hero-chip" href="/about/">📚 408 一轮 <b>' + (stats.studyPct || 25) + '%</b></a>' +
        '<button type="button" class="gw-hero-chip is-gold" id="gw-hero-floor-cta">🏛 切换其他 6 个展厅 ▾</button>';
      left.appendChild(chips);

      var right = document.createElement('div');
      right.className = 'gw-hero-right';
      right.innerHTML =
        '<div class="gw-exhibit-frame">' +
          '<img class="gw-exhibit-img" id="gw-exhibit-img" alt="二次元藏画" fetchpriority="high">' +
          '<div class="gw-exhibit-scrim"></div>' +
          '<span class="gw-exhibit-no" id="gw-exhibit-no"></span>' +
          '<div class="gw-exhibit-actions">' +
            '<button type="button" class="gw-exhibit-btn" id="gw-exhibit-prev" aria-label="上一幅藏画">‹</button>' +
            '<button type="button" class="gw-exhibit-btn" id="gw-exhibit-next">换幅藏画 ↻</button>' +
          '</div>' +
          '<div class="gw-exhibit-cap">' +
            '<div>' +
              '<div class="gw-exhibit-title" id="gw-exhibit-title"></div>' +
              '<div class="gw-exhibit-file" id="gw-exhibit-file"></div>' +
            '</div>' +
            '<div class="gw-exhibit-dots" id="gw-exhibit-dots"></div>' +
          '</div>' +
        '</div>';

      info.appendChild(left);
      info.appendChild(right);
    }

    renderExhibit();
  }

  function renderExhibit() {
    var ex = BLOG_EXHIBITS[exhibitIdx] || BLOG_EXHIBITS[0];
    var img = document.getElementById('gw-exhibit-img');
    var no = document.getElementById('gw-exhibit-no');
    var title = document.getElementById('gw-exhibit-title');
    var file = document.getElementById('gw-exhibit-file');
    var dots = document.getElementById('gw-exhibit-dots');
    if (img) {
      img.src = ex.src;
      img.style.objectPosition = ex.pos;
    }
    if (no) no.textContent = ex.no;
    if (title) title.textContent = ex.title;
    if (file) file.textContent = ex.file + ' · 背景溢光同步联动';
    if (dots) {
      var total = BLOG_EXHIBITS.length;
      var maxDots = Math.min(total, 7);
      var activeSlot = total <= 7 ? exhibitIdx : Math.round((exhibitIdx / Math.max(1, total - 1)) * (maxDots - 1));
      var html = '';
      for (var d = 0; d < maxDots; d++) {
        html += '<i' + (d === activeSlot ? ' class="is-on"' : '') + '></i>';
      }
      dots.innerHTML = html;
    }
    setAmbientImage(ex.src);
    try { localStorage.setItem(STORE_EXHIBIT, String(exhibitIdx)); } catch (e) {}
  }

  /* ---------------------------------------------------------------------
     3. 文章详情页：无 404 文首铭牌 + 左侧目录一键折叠/展开
     --------------------------------------------------------------------- */
  function applyTocCollapsed(collapsed, persist) {
    var hasToc = !!document.getElementById('card-toc');
    var active = hasToc && !!collapsed;
    document.body.classList.toggle('gw-toc-collapsed', active);
    if (persist) {
      try { localStorage.setItem(STORE_TOC, active ? '1' : '0'); } catch (e) {}
    }
    var pill = document.getElementById('gw-toc-toggle-pill');
    if (pill) {
      pill.textContent = active ? '⇥ 展开左侧目录' : '⇤ 收起目录 · 宽屏专注';
    }
  }

  function enhancePostHeader() {
    var header = document.getElementById('page-header');
    if (!header || !header.classList.contains('post-bg')) {
      document.body.classList.remove('gw-toc-collapsed');
      return;
    }

    var postInfo = document.getElementById('post-info');
    if (postInfo && !postInfo.querySelector('.gw-post-bar')) {
      var bar = document.createElement('div');
      bar.className = 'gw-post-bar';
      var hasToc = !!document.getElementById('card-toc');
      bar.innerHTML =
        '<div class="gw-post-bar-left">' +
          '<a class="gw-back-pill" href="/blog/">← 返回 01 · 阅读展厅</a>' +
          (hasToc ? '<button type="button" class="gw-toc-pill" id="gw-toc-toggle-pill">⇤ 收起目录 · 宽屏专注</button>' : '') +
        '</div>';
      postInfo.insertBefore(bar, postInfo.firstChild);
    }

    var tocHead = document.querySelector('#card-toc .item-headline');
    if (tocHead && !tocHead.querySelector('.gw-toc-mini-btn')) {
      var mini = document.createElement('button');
      mini.type = 'button';
      mini.className = 'gw-toc-mini-btn';
      mini.title = '收起目录进入宽屏专注';
      mini.textContent = '⇤';
      tocHead.appendChild(mini);
    }

    var saved = false;
    try { saved = localStorage.getItem(STORE_TOC) === '1'; } catch (e) {}
    applyTocCollapsed(saved, false);
  }

  /* ---------------------------------------------------------------------
     4. 02~07 功能专页紧凑展厅门牌头
     --------------------------------------------------------------------- */
  function enhanceSubpagePlaque(activeWing) {
    var header = document.getElementById('page-header');
    if (!header || !header.classList.contains('not-home-page')) return;

    var box = document.getElementById('page-site-info');
    if (!box || box.querySelector('.gw-plaque-meta')) return;

    var h1 = box.querySelector('h1.site-title');
    var meta = document.createElement('div');
    meta.className = 'gw-plaque-meta';

    var kicker = document.createElement('div');
    kicker.className = 'gw-plaque-kicker';
    kicker.innerHTML =
      '<span class="gw-plaque-badge">EX.' + activeWing.id + '</span>' +
      '<span>' + activeWing.en + '</span>' +
      '<span>· ' + activeWing.climate + '</span>';
    meta.appendChild(kicker);
    if (h1) meta.appendChild(h1);

    var desc = document.createElement('p');
    desc.className = 'gw-plaque-desc';
    desc.textContent = activeWing.desc;
    meta.appendChild(desc);

    var thumb = document.createElement('img');
    thumb.className = 'gw-plaque-thumb';
    thumb.src = activeWing.img;
    thumb.alt = activeWing.name;

    box.appendChild(meta);
    box.appendChild(thumb);
  }

  /* ---------------------------------------------------------------------
     5. 全局文档级事件委托（PJAX 安全）
     --------------------------------------------------------------------- */
  var eventsBound = false;
  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;

    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;

      if (t.closest('#gw-wing-btn') || t.closest('#gw-hero-floor-cta')) {
        e.stopPropagation();
        var isOpen = floorMapEl && floorMapEl.classList.contains('is-open');
        setFloorOpen(!isOpen);
        return;
      }

      if (t.closest('#gw-exhibit-next')) {
        exhibitIdx = (exhibitIdx + 1) % BLOG_EXHIBITS.length;
        renderExhibit();
        return;
      }

      if (t.closest('#gw-exhibit-prev')) {
        exhibitIdx = (exhibitIdx - 1 + BLOG_EXHIBITS.length) % BLOG_EXHIBITS.length;
        renderExhibit();
        return;
      }

      if (t.closest('#gw-toc-toggle-pill') || t.closest('.gw-toc-mini-btn')) {
        var nowCollapsed = document.body.classList.contains('gw-toc-collapsed');
        applyTocCollapsed(!nowCollapsed, true);
        return;
      }

      if (t.closest('#gw-floor-map a')) {
        setFloorOpen(false);
        return;
      }

      if (floorMapEl && floorMapEl.classList.contains('is-open') && !t.closest('#gw-floor-map')) {
        setFloorOpen(false);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setFloorOpen(false);
    });

    // 监听 data-theme 变化，实时刷新右胶囊「点亮晨光 / 切回深夜」文字
    if (window.MutationObserver) {
      new MutationObserver(syncThemeLabel).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme']
      });
    }
  }

  function boot() {
    bindEvents();
    var activeWing = detectWing();
    setAmbientImage(activeWing.img);
    enhanceNavbar(activeWing);
    enhanceBlogHero();
    enhancePostHeader();
    enhanceSubpagePlaque(activeWing);
    // appearance.js 可能在后一拍注入 #el-nav-theme / #el-palette，做一次轻延迟兜底收编
    window.setTimeout(function () {
      enhanceNavbar(detectWing());
    }, 60);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  document.addEventListener('pjax:complete', function () {
    setFloorOpen(false);
    boot();
  });
})();
