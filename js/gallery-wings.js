/* ==========================================================================
   EndlessLiu · 一馆七厅（Midnight Anime Gallery 全站漫游交互引擎）
   --------------------------------------------------------------------------
   职责（完全兼容 Butterfly PJAX，零破坏既有业务页面内容）：
     1. 自动识别当前 URL 所属展厅（01~07），实时更新顶栏展厅铭牌与 Ambient 氛围溢光
     2. 组装三段分离悬浮顶栏（左：品牌+七厅楼层导览 L1 / 中：当前展厅语境子栏 L2 / 右：⌘K+色相+昼夜）
     3. /blog/ 策展双幕橱窗（4 幅二次元藏画切换 + Ambient 联动变色）
     4. 文章详情页：无 404 文首铭牌 + 顶栏阅读进度 + 左侧目录一键折叠/展开宽屏专注阅读
     5. 02~07 功能专页：注入紧凑 EX.0x 门牌信息与微型藏画缩略预览
   ========================================================================== */

(function () {
  'use strict';

  var WINGS = [
    {
      id: '01',
      key: 'blog',
      name: '阅读展厅',
      en: 'ARTICLES · /blog/',
      cnSub: '博客文章 · /blog/',
      route: '/blog/',
      img: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/9.jpg',
      climate: '暖金书房浮尘',
      desc: 'CS 专业笔记、408 考研复盘、AI 智能体实践与深夜随笔。',
      statKey: 'posts',
      statFmt: function (s) { return (s.posts || 11) + ' 篇精选'; }
    },
    {
      id: '02',
      key: 'moments',
      name: '跃动展厅',
      en: 'MOMENTS · /moments/',
      cnSub: '日常动态与贪吃蛇 · /moments/',
      route: '/moments/',
      img: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/4.jpg',
      climate: '晨曦流光星雾',
      desc: '266 天日常轨迹生成的实时 BFS 贪吃蛇动态画布与速发墙。',
      statKey: 'streak',
      statFmt: function (s) { return '连续 ' + (s.streak || 14) + ' 天'; }
    },
    {
      id: '03',
      key: 'photos',
      name: '影像展厅',
      en: 'GALLERY · /photos/',
      cnSub: '摄影照片墙 · /photos/',
      route: '/photos/',
      img: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/Camera_XHS_1790510745902notes_pre_post_1040g3k83.jpg',
      climate: '暗房暖光散景',
      desc: '横跨旅行、运动、小动物与学习日常的真实光影档案馆。',
      statKey: 'photos',
      statFmt: function (s) { return (s.photos || 264) + ' 张实拍'; }
    },
    {
      id: '04',
      key: 'running',
      name: '奔跑展厅',
      en: 'MARATHON · /running/',
      cnSub: '马拉松与跑量 · /running/',
      route: '/running/',
      img: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/5.jpg',
      climate: '星海蓝调夜跑',
      desc: 'COROS 高驰实测累计跑量、全马/半马 PB 与骑行数据中心。',
      statKey: 'fullPb',
      statFmt: function (s) { return 'PB ' + (s.fullPb || '3:05:49'); }
    },
    {
      id: '05',
      key: 'projects',
      name: '工坊展厅',
      en: 'PROJECTS · /projects/',
      cnSub: '开源项目集 · /projects/',
      route: '/projects/',
      img: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/10.jpg',
      climate: '水镜星夜代码',
      desc: '把计算机课本原理写成代码，打磨成真正可交互的软件系统。',
      statKey: 'projects',
      statFmt: function (s) { return (s.projects || 6) + ' 个作品'; }
    },
    {
      id: '06',
      key: 'friends',
      name: '邻里展厅',
      en: 'FRIENDS · /friends/',
      cnSub: '友链与留言 · /friends/',
      route: '/friends/',
      img: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/7.jpg',
      climate: '春日樱吹雪',
      desc: '独立博客同行者、开源同好互访传送门与来客留言簿。',
      statKey: 'friends',
      statFmt: function (s) {
        var n = typeof s.friends === 'number' ? s.friends : 0;
        return n > 0 ? n + ' 位同行' : '虚位以待';
      }
    },
    {
      id: '07',
      key: 'about',
      name: '雪落展厅',
      en: 'SNOWFALL · /about/',
      cnSub: '关于我与 408 · /about/',
      route: '/about/',
      img: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/girl.webp',
      climate: '雪落山静微雪',
      desc: '镇江 CS 本科生 · 雪落山静の普通人 · 408 进度与时光之约。',
      statKey: 'studyPct',
      statFmt: function (s) { return '408 · ' + (s.studyPct || 25) + '%'; }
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
      caption: '主展墙典藏 · 暖金微光',
      src: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/9.jpg',
      pos: 'center 24%'
    },
    {
      title: '星海流光 · 午夜藏画',
      caption: '午夜星海典藏 · 深蓝微光',
      src: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/5.jpg',
      pos: 'center 26%'
    },
    {
      title: '晨曦蒲公英 · 柔光藏画',
      caption: '晨光柔影典藏 · 暖白微光',
      src: '/img/%E4%BA%8C%E6%AC%A1%E5%85%83/4.jpg',
      pos: '60% 24%'
    },
    {
      title: '樱花晴空 · 春日藏画',
      caption: '春日樱吹雪典藏 · 淡粉微光',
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
        caption: '精选二次元典藏 · 氛围联动',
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
  var STORE_COACH = 'el-gw-wing-coach-seen';
  var floorMapEl = null;
  var coachEl = null;
  var floorPinned = false;
  var hoverOpenTimer = 0;
  var hoverCloseTimer = 0;
  var coachShowTimer = 0;
  var coachHideTimer = 0;
  var exhibitIdx = 0;

  try {
    var savedEx = parseInt(localStorage.getItem(STORE_EXHIBIT), 10);
    if (!isNaN(savedEx) && savedEx >= 0 && savedEx < BLOG_EXHIBITS.length) exhibitIdx = savedEx;
  } catch (e) {}

  function findWingByKey(key) {
    for (var i = 0; i < WINGS.length; i++) {
      if (WINGS[i].key === key) return WINGS[i];
    }
    return WINGS[0];
  }

  function getWingIndex(wing) {
    for (var i = 0; i < WINGS.length; i++) {
      if (WINGS[i].key === wing.key) return i;
    }
    return 0;
  }

  function detectWing() {
    var p = (window.location.pathname || '/').toLowerCase();
    if (p.indexOf('/moments') === 0) return findWingByKey('moments');
    if (p.indexOf('/photos') === 0) return findWingByKey('photos');
    if (p.indexOf('/running') === 0 || p.indexOf('/life') === 0) return findWingByKey('running');
    if (p.indexOf('/projects') === 0) return findWingByKey('projects');
    if (p.indexOf('/friends') === 0 || p.indexOf('/guestbook') === 0) return findWingByKey('friends');
    if (p.indexOf('/about') === 0) return findWingByKey('about');
    return findWingByKey('blog');
  }

  function canHoverDesktop() {
    return window.innerWidth > 960 &&
      window.matchMedia &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  }

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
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
      floorMapEl.addEventListener('mouseenter', function () {
        if (!canHoverDesktop()) return;
        window.clearTimeout(hoverCloseTimer);
      });
      floorMapEl.addEventListener('mouseleave', function () {
        if (!canHoverDesktop() || floorPinned) return;
        scheduleHoverClose();
      });
    }

    var itemsHtml = WINGS.map(function (w) {
      var on = w.key === activeWing.key;
      return (
        '<a class="gw-floor-item' + (on ? ' is-active' : '') + '" href="' + w.route + '">' +
          '<img class="gw-floor-thumb" src="' + w.img + '" alt="' + w.name + '" loading="lazy">' +
          '<div class="gw-floor-meta">' +
            '<div class="gw-floor-title"><span>' + w.id + '</span><span>·</span><span>' + w.name + '</span></div>' +
            '<div class="gw-floor-sub">' + (w.cnSub || w.en) + '</div>' +
          '</div>' +
          '<span class="gw-floor-stat">' + w.statFmt(stats) + '</span>' +
        '</a>'
      );
    }).join('');

    floorMapEl.innerHTML =
      '<div class="gw-floor-head">' +
        '<strong>✦ 深夜次元画廊 · 七厅导览</strong>' +
        '<span>悬停即出 · PJAX 不断音</span>' +
      '</div>' +
      '<div class="gw-floor-list">' + itemsHtml + '</div>' +
      '<div class="gw-floor-foot">' +
        '<a href="/" data-gw-full="1" data-pjax-state="false">🖼️ 返回主门户：深夜画廊 /</a>' +
        '<a href="/harbor/" data-gw-full="1" data-pjax-state="false">🌊 3D 海湾</a>' +
      '</div>';
  }

  function setFloorOpen(open, pinned) {
    if (!floorMapEl) return;
    window.clearTimeout(hoverOpenTimer);
    window.clearTimeout(hoverCloseTimer);
    floorMapEl.classList.toggle('is-open', !!open);
    floorPinned = !!open && !!pinned;
    if (open) dismissCoach(true);
    var btn = document.getElementById('gw-wing-btn');
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function scheduleHoverOpen() {
    window.clearTimeout(hoverCloseTimer);
    window.clearTimeout(hoverOpenTimer);
    hoverOpenTimer = window.setTimeout(function () {
      if (floorMapEl && !floorMapEl.classList.contains('is-open')) {
        setFloorOpen(true, false);
      }
    }, 180);
  }

  function scheduleHoverClose() {
    window.clearTimeout(hoverOpenTimer);
    window.clearTimeout(hoverCloseTimer);
    hoverCloseTimer = window.setTimeout(function () {
      if (!floorPinned) setFloorOpen(false, false);
    }, 240);
  }

  function dismissCoach(persist) {
    window.clearTimeout(coachShowTimer);
    window.clearTimeout(coachHideTimer);
    if (coachEl) coachEl.classList.remove('is-show');
    if (persist) {
      try { localStorage.setItem(STORE_COACH, '1'); } catch (e) {}
    }
  }

  function maybeShowFirstVisitCoach() {
    if (window.innerWidth <= 960) return;
    var seen = false;
    try { seen = localStorage.getItem(STORE_COACH) === '1'; } catch (e) {}
    if (seen) return;

    window.clearTimeout(coachShowTimer);
    coachShowTimer = window.setTimeout(function () {
      var btn = document.getElementById('gw-wing-btn');
      if (!btn || (floorMapEl && floorMapEl.classList.contains('is-open'))) return;

      if (!coachEl) {
        coachEl = document.createElement('div');
        coachEl.id = 'gw-coach-bubble';
        coachEl.className = 'gw-coach-bubble';
        coachEl.setAttribute('role', 'status');
        coachEl.innerHTML =
          '<span class="gw-coach-bubble__arrow" aria-hidden="true"></span>' +
          '<span class="gw-coach-bubble__star" aria-hidden="true">✦</span>' +
          '<span>共 7 座展厅，点此或用 <b>‹ ›</b> 切换漫游</span>' +
          '<button type="button" class="gw-coach-bubble__close" id="gw-coach-close" aria-label="关闭提示">×</button>';
        document.body.appendChild(coachEl);
      }

      var rect = btn.getBoundingClientRect();
      coachEl.style.left = Math.max(12, Math.round(rect.left)) + 'px';
      coachEl.style.top = Math.round(rect.bottom + 10) + 'px';
      coachEl.classList.add('is-show');

      window.clearTimeout(coachHideTimer);
      coachHideTimer = window.setTimeout(function () {
        dismissCoach(true);
      }, 6800);
    }, 1100);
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

    // 1) 左胶囊注入展厅楼层导览按钮（推荐组合：02/07 分母 + 悬停展开 + 右侧 ‹ › 逐间步进器）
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
        wingBtn.title = '悬停或点击切换全部 7 座展厅';
        wingBtn.addEventListener('mouseenter', function () {
          if (!canHoverDesktop()) return;
          scheduleHoverOpen();
        });
        wingBtn.addEventListener('mouseleave', function () {
          if (!canHoverDesktop() || floorPinned) return;
          scheduleHoverClose();
        });
        blogInfo.appendChild(wingBtn);
      }
      var totalStr = String(WINGS.length).padStart(2, '0');
      wingBtn.innerHTML =
        '<svg class="gw-wing-btn__grid" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">' +
          '<rect x="1.5" y="1.5" width="5" height="5" rx="1.2"></rect>' +
          '<rect x="9.5" y="1.5" width="5" height="5" rx="1.2"></rect>' +
          '<rect x="1.5" y="9.5" width="5" height="5" rx="1.2"></rect>' +
          '<rect x="9.5" y="9.5" width="5" height="5" rx="1.2"></rect>' +
        '</svg>' +
        '<span class="gw-wing-num">' + activeWing.id + '<em class="gw-wing-denom">/' + totalStr + '</em></span>' +
        '<span class="gw-wing-sep" aria-hidden="true">·</span>' +
        '<span>' + activeWing.name + '</span>' +
        '<svg class="gw-wing-btn__swap" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          '<path d="M5 6l3-3 3 3"></path>' +
          '<path d="M5 10l3 3 3-3"></path>' +
        '</svg>';

      var curIdx = getWingIndex(activeWing);
      var prevWing = WINGS[(curIdx - 1 + WINGS.length) % WINGS.length];
      var nextWing = WINGS[(curIdx + 1) % WINGS.length];
      var stepper = blogInfo.querySelector('.gw-wing-stepper');
      if (!stepper) {
        stepper = document.createElement('span');
        stepper.className = 'gw-wing-stepper';
        blogInfo.appendChild(stepper);
      }
      stepper.innerHTML =
        '<a class="gw-step-btn" href="' + prevWing.route + '" title="上一展厅：' + prevWing.id + ' · ' + prevWing.name + '" aria-label="上一展厅：' + prevWing.name + '">‹</a>' +
        '<a class="gw-step-btn" href="' + nextWing.route + '" title="下一展厅：' + nextWing.id + ' · ' + nextWing.name + '" aria-label="下一展厅：' + nextWing.name + '">›</a>';
    }

    // 1.5) 中胶囊注入当前展厅 L2 语境子栏（方案一：左切展厅 × 中切当前展厅子视图）
    renderContextualSubnav(activeWing);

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
     1.5 中胶囊 L2 语境子导航（随当前展厅动态切换，零平级重复）
     --------------------------------------------------------------------- */
  function buildSubnavItems(activeWing) {
    var p = (window.location.pathname || '/').toLowerCase();
    var header = document.getElementById('page-header');
    var isPost = !!(header && header.classList.contains('post-bg'));

    // 文章详情页：返回阅读展厅 + 标题 + 实时进度 + 目录开关
    if (isPost) {
      var titleEl = document.querySelector('#post-info .post-title');
      var titleText = titleEl ? titleEl.textContent.trim() : document.title;
      var hasToc = !!document.getElementById('card-toc');
      return {
        mode: 'post',
        title: titleText,
        hasToc: hasToc
      };
    }

    // 01 阅读展厅：精选流 / 归档 / 分类 / 标签
    if (activeWing.key === 'blog') {
      var onArchives = p.indexOf('/archives') === 0;
      var onCategories = p.indexOf('/categories') === 0;
      var onTags = p.indexOf('/tags') === 0;
      var onFeed = !onArchives && !onCategories && !onTags;
      return {
        mode: 'links',
        items: [
          { type: 'link', label: '精选流', href: '/blog/', active: onFeed },
          { type: 'link', label: '归档', href: '/archives/', active: onArchives },
          { type: 'link', label: '分类', href: '/categories/', active: onCategories },
          { type: 'link', label: '标签', href: '/tags/', active: onTags }
        ]
      };
    }

    // 02 跃动展厅：直接镜像真实动态筛选 #mj-filter-pills [data-mj-f]
    if (activeWing.key === 'moments') {
      var mjDefs = [
        { key: 'all', label: '全部动态' },
        { key: 'run', label: '夜跑' },
        { key: 'study', label: '408 学习' },
        { key: 'code', label: '折腾灵感' },
        { key: 'anime', label: '二次元' }
      ];
      var mjItems = [];
      mjDefs.forEach(function (d) {
        var realBtn = document.querySelector('#mj-filter-pills [data-mj-f="' + d.key + '"]');
        if (realBtn) {
          mjItems.push({
            type: 'trigger',
            label: d.label,
            selector: '#mj-filter-pills [data-mj-f="' + d.key + '"]',
            scrollTo: '#mj-filter-pills',
            active: realBtn.classList.contains('is-on')
          });
        }
      });
      if (mjItems.length === 0) {
        mjItems.push({ type: 'link', label: '全部动态', href: '/moments/', active: true });
      }
      return { mode: 'links', items: mjItems };
    }

    // 03 影像展厅：直接镜像页面真实照片墙分类筛选按钮 [data-pw-cat]
    if (activeWing.key === 'photos') {
      var pwTabs = Array.prototype.slice.call(document.querySelectorAll('.pw-tab[data-pw-cat]'));
      if (pwTabs.length > 0) {
        var picked = pwTabs.slice(0, 6).map(function (btn) {
          var catVal = btn.getAttribute('data-pw-cat') || 'all';
          var lblEl = btn.querySelector('.pw-tab__label');
          var lbl = lblEl ? lblEl.textContent.trim() : btn.textContent.trim();
          return {
            type: 'trigger',
            label: lbl,
            selector: '.pw-tab[data-pw-cat="' + catVal.replace(/"/g, '\\"') + '"]',
            scrollTo: '.pw-tabs, #pw-wall',
            active: btn.classList.contains('is-active')
          };
        });
        return { mode: 'links', items: picked };
      }
      return {
        mode: 'links',
        items: [
          { type: 'anchor', label: '全部实拍', selector: '#page-header', active: true }
        ]
      };
    }

    // 04 奔跑展厅：跑力数据 / 生活奔跑
    if (activeWing.key === 'running') {
      var onLife = p.indexOf('/life') === 0;
      return {
        mode: 'links',
        items: [
          { type: 'link', label: '跑力数据', href: '/running/', active: !onLife },
          { type: 'link', label: '生活奔跑', href: '/life/', active: onLife }
        ]
      };
    }

    // 05 工坊展厅：直接镜像页面真实项目筛选按钮 #sk-proj-filters [data-pcat]
    if (activeWing.key === 'projects') {
      var projDefs = [
        { key: 'all', label: '全部作品' },
        { key: 'system', label: '课程与系统' },
        { key: 'ai', label: 'AI & 工具' },
        { key: 'web', label: 'Web & 博客' }
      ];
      var projItems = [];
      projDefs.forEach(function (d) {
        var realBtn = document.querySelector('#sk-proj-filters [data-pcat="' + d.key + '"]');
        if (realBtn) {
          projItems.push({
            type: 'trigger',
            label: d.label,
            selector: '#sk-proj-filters [data-pcat="' + d.key + '"]',
            scrollTo: '#sk-proj-filters',
            active: realBtn.classList.contains('is-active')
          });
        }
      });
      if (projItems.length > 0) {
        return { mode: 'links', items: projItems };
      }
      return {
        mode: 'links',
        items: [{ type: 'link', label: '全部作品', href: '/projects/', active: true }]
      };
    }

    // 06 邻里展厅：友链大厅 / 来客留言簿
    if (activeWing.key === 'friends') {
      var onGuestbook = p.indexOf('/guestbook') === 0;
      return {
        mode: 'links',
        items: [
          { type: 'link', label: '友链大厅', href: '/friends/', active: !onGuestbook },
          { type: 'link', label: '来客留言簿', href: '/guestbook/', active: onGuestbook }
        ]
      };
    }

    // 07 雪落展厅：关于页真实章节锚点
    if (activeWing.key === 'about') {
      var aboutItems = [
        { type: 'anchor', label: '个人档案', selector: '.el-about-profile, #page-header', active: true }
      ];
      if (document.querySelector('#el-mbti')) {
        aboutItems.push({ type: 'anchor', label: 'MBTI 人格', selector: '#el-mbti', active: false });
      }
      if (document.querySelector('#el-pacts')) {
        aboutItems.push({ type: 'anchor', label: '时光之约', selector: '#el-pacts', active: false });
      }
      if (document.querySelector('.el-shelf, .el-about-likes')) {
        aboutItems.push({ type: 'anchor', label: '兴趣与书架', selector: '.el-about-likes, .el-shelf', active: false });
      }
      if (document.querySelector('#el-site')) {
        aboutItems.push({ type: 'anchor', label: '关于本站', selector: '#el-site', active: false });
      }
      return { mode: 'links', items: aboutItems };
    }

    return {
      mode: 'links',
      items: [{ type: 'link', label: activeWing.name, href: activeWing.route, active: true }]
    };
  }

  function renderContextualSubnav(activeWing) {
    var menus = document.getElementById('menus');
    if (!menus) return;

    var subnav = menus.querySelector('.gw-subnav');
    if (!subnav) {
      subnav = document.createElement('div');
      subnav.className = 'gw-subnav';
      subnav.setAttribute('role', 'navigation');
      subnav.setAttribute('aria-label', '当前展厅子导航');
      var toggleMenu = document.getElementById('toggle-menu');
      if (toggleMenu && toggleMenu.parentNode === menus) {
        menus.insertBefore(subnav, toggleMenu);
      } else {
        menus.appendChild(subnav);
      }
    }

    var spec = buildSubnavItems(activeWing);
    if (spec.mode === 'post') {
      var collapsed = document.body.classList.contains('gw-toc-collapsed');
      subnav.classList.add('is-post-mode');
      subnav.innerHTML =
        '<a class="gw-subnav__item gw-subnav__back" href="/blog/" title="返回阅读展厅">← 阅读</a>' +
        '<button type="button" class="gw-subnav__post-title" data-gw-top="1" title="' + escHtml(spec.title) + '">' + escHtml(spec.title) + '</button>' +
        '<span class="gw-subnav__pct" id="gw-read-pct">0%</span>' +
        (spec.hasToc
          ? '<button type="button" class="gw-subnav__item gw-subnav__toc" id="gw-nav-toc-btn">' + (collapsed ? '展开目录' : '目录') + '</button>'
          : '');
      updateReadProgress();
    } else {
      subnav.classList.remove('is-post-mode');
      subnav.innerHTML = spec.items.map(function (it) {
        var cls = 'gw-subnav__item' + (it.active ? ' is-active' : '');
        if (it.type === 'link') {
          var fullAttr = it.full ? ' data-gw-full="1" data-pjax-state="false"' : '';
          return '<a class="' + cls + '" href="' + escHtml(it.href) + '"' + fullAttr + '>' + escHtml(it.label) + '</a>';
        }
        if (it.type === 'trigger') {
          return '<button type="button" class="' + cls + '" data-gw-trigger="' + escHtml(it.selector) + '" data-gw-scroll="' + escHtml(it.scrollTo || '') + '">' + escHtml(it.label) + '</button>';
        }
        return '<button type="button" class="' + cls + '" data-gw-anchor="' + escHtml(it.selector) + '">' + escHtml(it.label) + '</button>';
      }).join('');
    }

    document.documentElement.classList.add('gw-l2-ready');
  }

  var readPctRaf = 0;
  function updateReadProgress() {
    var pctEl = document.getElementById('gw-read-pct');
    if (!pctEl) return;
    var doc = document.documentElement;
    var scrollTop = window.pageYOffset || doc.scrollTop || 0;
    var maxScroll = Math.max(1, (doc.scrollHeight || document.body.scrollHeight) - window.innerHeight);
    var pct = Math.min(100, Math.max(0, Math.round((scrollTop / maxScroll) * 100)));
    pctEl.textContent = pct + '%';
  }

  function smoothScrollToTarget(selector) {
    if (!selector) return;
    var target = document.querySelector(selector);
    if (!target) return;
    var y = target.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || 0) - 76;
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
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
    if (file) file.textContent = (ex.caption || '深夜画廊典藏') + ' · 背景溢光同步联动';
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
    var navToc = document.getElementById('gw-nav-toc-btn');
    if (navToc) {
      navToc.textContent = active ? '展开目录' : '目录';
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

    var h1 = box.querySelector('#site-title, h1.site-title');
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

      if (t.closest('#gw-coach-close')) {
        e.stopPropagation();
        dismissCoach(true);
        return;
      }

      if (t.closest('#gw-wing-btn') || t.closest('#gw-hero-floor-cta')) {
        e.stopPropagation();
        var isOpen = floorMapEl && floorMapEl.classList.contains('is-open');
        if (isOpen && floorPinned) {
          setFloorOpen(false, false);
        } else {
          setFloorOpen(true, true);
        }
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

      if (t.closest('#gw-toc-toggle-pill') || t.closest('.gw-toc-mini-btn') || t.closest('#gw-nav-toc-btn')) {
        var nowCollapsed = document.body.classList.contains('gw-toc-collapsed');
        applyTocCollapsed(!nowCollapsed, true);
        return;
      }

      // 中胶囊 L2：文章标题点回顶部
      if (t.closest('.gw-subnav [data-gw-top]')) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      // 中胶囊 L2：触发页面内真实筛选按钮（照片墙 / 项目 / 动态）
      var trigBtn = t.closest('.gw-subnav [data-gw-trigger]');
      if (trigBtn) {
        var sel = trigBtn.getAttribute('data-gw-trigger');
        var scrollSel = trigBtn.getAttribute('data-gw-scroll');
        var realTarget = sel ? document.querySelector(sel) : null;
        if (realTarget) {
          realTarget.click();
          var siblings = trigBtn.parentNode ? trigBtn.parentNode.querySelectorAll('.gw-subnav__item') : [];
          Array.prototype.forEach.call(siblings, function (el) { el.classList.remove('is-active'); });
          trigBtn.classList.add('is-active');
          if (scrollSel) {
            var scrollNode = document.querySelector(scrollSel);
            if (scrollNode) {
              var rect = scrollNode.getBoundingClientRect();
              if (rect.top < 64 || rect.top > window.innerHeight * 0.62) {
                smoothScrollToTarget(scrollSel);
              }
            }
          }
        }
        return;
      }

      // 中胶囊 L2：页内章节平滑定位（关于页等）
      var ancBtn = t.closest('.gw-subnav [data-gw-anchor]');
      if (ancBtn) {
        var ancSel = ancBtn.getAttribute('data-gw-anchor');
        smoothScrollToTarget(ancSel);
        var ancSiblings = ancBtn.parentNode ? ancBtn.parentNode.querySelectorAll('.gw-subnav__item') : [];
        Array.prototype.forEach.call(ancSiblings, function (el) { el.classList.remove('is-active'); });
        ancBtn.classList.add('is-active');
        return;
      }

      // 页面内筛选按钮被直接点击时，反向同步顶栏 L2 高亮
      if (t.closest('.pw-tab[data-pw-cat]') || t.closest('#sk-proj-filters [data-pcat]') || t.closest('#mj-filter-pills [data-mj-f]')) {
        window.setTimeout(function () {
          renderContextualSubnav(detectWing());
        }, 30);
        return;
      }

      // L1 七厅导览、步进器 ‹ › & L2 子栏链接：内部 Butterfly 页走 PJAX 不断音，独立全屏页走整页跳转
      var navLink = t.closest('#gw-floor-map a, .gw-subnav a, .gw-wing-stepper a');
      if (navLink && navLink.href) {
        setFloorOpen(false, false);
        dismissCoach(true);
        if (navLink.getAttribute('data-gw-full') === '1') {
          e.preventDefault();
          e.stopPropagation();
          window.location.href = navLink.href;
          return;
        }
        if (window.pjax && typeof window.pjax.loadUrl === 'function' && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
          e.preventDefault();
          e.stopPropagation();
          window.pjax.loadUrl(navLink.href);
          return;
        }
        return;
      }

      if (floorMapEl && floorMapEl.classList.contains('is-open') && !t.closest('#gw-floor-map')) {
        setFloorOpen(false, false);
      }
    });

    window.addEventListener('scroll', function () {
      if (!document.getElementById('gw-read-pct')) return;
      if (readPctRaf) return;
      readPctRaf = window.requestAnimationFrame(function () {
        readPctRaf = 0;
        updateReadProgress();
      });
    }, { passive: true });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        setFloorOpen(false, false);
        dismissCoach(true);
      }
    });

    // 监听 data-theme 变化，实时刷新右胶囊「点亮晨光 / 切回深夜」文字
    if (window.MutationObserver) {
      new MutationObserver(syncThemeLabel).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme']
      });
    }
  }

  function guardBusuanziSpinners() {
    window.setTimeout(function () {
      var ids = ['busuanzi_value_site_uv', 'busuanzi_value_site_pv', 'busuanzi_value_page_pv'];
      ids.forEach(function (id) {
        var el = document.getElementById(id);
        if (!el) return;
        if (el.querySelector('.fa-spinner, .fa-spin')) {
          el.textContent = '--';
          el.title = '统计服务暂不可用';
        }
      });
    }, 4500);
  }

  function boot() {
    bindEvents();
    var activeWing = detectWing();
    setAmbientImage(activeWing.img);
    enhanceNavbar(activeWing);
    enhanceBlogHero();
    enhancePostHeader();
    enhanceSubpagePlaque(activeWing);
    maybeShowFirstVisitCoach();
    guardBusuanziSpinners();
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
  /* ---- PJAX 跨展厅跳转时按需动态补载该展厅专属 CSS / JS ---- */
  function loadCssOnce(href) {
    if (document.querySelector('link[rel="stylesheet"][href="' + href + '"]')) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    var wingsCss = document.querySelector('link[rel="stylesheet"][href^="/css/gallery-wings.css"]');
    if (wingsCss && wingsCss.parentNode) {
      wingsCss.parentNode.insertBefore(link, wingsCss);
    } else {
      document.head.appendChild(link);
    }
  }

  function loadJsOnce(src) {
    if (document.querySelector('script[src="' + src + '"]')) return;
    var s = document.createElement('script');
    s.src = src;
    s.async = false;
    document.body.appendChild(s);
  }

  function ensureWingAssets() {
    var p = (window.location.pathname || '/').toLowerCase();
    if (p.indexOf('/photos') === 0 || document.getElementById('photo-wall')) {
      loadCssOnce('/css/photo-wall.css');
      loadJsOnce('/js/photo-wall.js');
    }
    if (p.indexOf('/about') === 0 || document.querySelector('.el-about')) {
      loadCssOnce('/css/about.css');
      loadJsOnce('/js/about.js');
    }
    if (p.indexOf('/friends') === 0 || document.querySelector('.el-friends-page, .el-friends')) {
      loadCssOnce('/css/friends.css');
      loadJsOnce('/js/friends.js?v=20261211');
    }
    if (p.indexOf('/running') === 0 || document.querySelector('.el-running-page, #el-running-app')) {
      loadCssOnce('/css/running.css');
      loadJsOnce('/js/running.js');
    }
    if (p.indexOf('/moments') === 0 || document.querySelector('#sekai-snake, .sekai-snake, [data-snake-canvas]')) {
      loadJsOnce('/js/sekai-snake.js');
    }
  }

  document.addEventListener('pjax:complete', function () {
    ensureWingAssets();
    setFloorOpen(false, false);
    dismissCoach(false);
    boot();
  });
})();
