/* ==========================================================================
   EndlessLoop · Command Palette 全站指令面板（Ctrl/Cmd + K）
   --------------------------------------------------------------------------
   特性：
     - Ctrl+K / Cmd+K 随时唤起（非输入框状态下按 / 也可唤起）
     - 首次打开按需拉取 /search-index.json 并缓存，不拖慢首屏加载
     - 支持文章、分类、标签实时模糊检索 + 系统快捷指令（昼夜切换/外观面板/音乐/导航）
     - 完整键盘导航（↑ ↓ Enter Esc）+ 兼容 Butterfly PJAX 无刷新跳转
   ========================================================================== */

(function () {
  'use strict';

  var indexData = null;
  var loading = false;
  var backdrop = null;
  var input = null;
  var listEl = null;
  var countEl = null;
  var activeIdx = 0;
  var flatItems = [];

  var NAV_COMMANDS = [
    {
      id: 'cmd-theme',
      group: '系统指令',
      icon: 'fas fa-circle-half-stroke',
      title: '切换 星夜深色 / 朝雾浅色',
      sub: '带光波扩散过渡的昼夜模式切换',
      badge: 'Theme',
      keywords: 'dark light theme 深色 浅色 夜间 昼夜 主题',
      run: function () {
        if (window.EL_APPEARANCE && window.EL_APPEARANCE.toggleTheme) {
          window.EL_APPEARANCE.toggleTheme(document.getElementById('el-nav-theme'));
        } else {
          var btn = document.getElementById('el-nav-theme') || document.getElementById('darkmode');
          if (btn) btn.click();
        }
      }
    },
    {
      id: 'cmd-appearance',
      group: '系统指令',
      icon: 'fas fa-sliders',
      title: '打开外观与特效设置',
      sub: '调整文章布局、樱花光斑、波浪衔接等',
      badge: 'Dock',
      keywords: 'appearance settings 外观 设置 布局 网格 列表 特效',
      run: function () {
        if (window.EL_APPEARANCE && window.EL_APPEARANCE.togglePanel) {
          window.EL_APPEARANCE.togglePanel();
        } else {
          var btn = document.getElementById('el-dock-btn');
          if (btn) btn.click();
        }
      }
    },
    {
      id: 'cmd-music',
      group: '系统指令',
      icon: 'fas fa-music',
      title: '播放 / 暂停 Endless Radio',
      sub: '控制底部音乐胶囊播放状态',
      badge: 'Audio',
      keywords: 'music audio radio 音乐 播放 暂停 歌单',
      run: function () {
        var playBtn = document.querySelector('.el-music-mini__play');
        if (playBtn) playBtn.click();
      }
    },
    {
      id: 'nav-home',
      group: '空间传送',
      icon: 'fas fa-home',
      title: '首页 · EndlessLiu',
      sub: '返回主视觉首屏、Dashboard 与文章流',
      badge: '/',
      keywords: 'home index 首页 主页',
      url: '/'
    },
    {
      id: 'nav-archives',
      group: '空间传送',
      icon: 'fas fa-archive',
      title: '文章归档',
      sub: '按时间轴浏览全部技术与生活文章',
      badge: '/archives/',
      keywords: 'archives 文章 归档 时间轴',
      url: '/archives/'
    },
    {
      id: 'nav-categories',
      group: '空间传送',
      icon: 'fas fa-folder-open',
      title: '分类索引',
      sub: '技术、操作系统、数据库、跑步与生活',
      badge: '/categories/',
      keywords: 'categories 分类 目录',
      url: '/categories/'
    },
    {
      id: 'nav-photos',
      group: '空间传送',
      icon: 'fas fa-images',
      title: '照片墙 · Photo Wall',
      sub: '旅行、马拉松、二次元与随手拍画廊',
      badge: '/photos/',
      keywords: 'photos gallery 照片墙 相册 二次元 马拉松',
      url: '/photos/'
    },
    {
      id: 'nav-about',
      group: '空间传送',
      icon: 'fas fa-user',
      title: '关于我 · About',
      sub: 'MBTI、技术栈与个人简介',
      badge: '/about/',
      keywords: 'about 关于 简介 mbti',
      url: '/about/'
    },
    {
      id: 'nav-friends',
      group: '空间传送',
      icon: 'fas fa-link',
      title: '友链 · Friends',
      sub: '天涯若比邻与友邻动态',
      badge: '/friends/',
      keywords: 'friends 友链 朋友',
      url: '/friends/'
    },
    {
      id: 'nav-guestbook',
      group: '空间传送',
      icon: 'fas fa-comment-dots',
      title: '留言板 · Guestbook',
      sub: '留下你的足迹与想法',
      badge: '/guestbook/',
      keywords: 'guestbook 留言板 评论',
      url: '/guestbook/'
    }
  ];

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function navigateTo(url) {
    if (!url) return;
    if (window.pjax && typeof window.pjax.loadUrl === 'function') {
      try {
        window.pjax.loadUrl(url);
        return;
      } catch (e) {
        /* 退回原生跳转 */
      }
    }
    window.location.href = url;
  }

  function fetchIndex() {
    if (indexData || loading) return;
    loading = true;
    fetch('/search-index.json')
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (data) {
        loading = false;
        if (data) {
          indexData = data;
          if (isOpen()) render(input.value);
        }
      })
      .catch(function () {
        loading = false;
      });
  }

  function ensureDOM() {
    if (backdrop) return;
    backdrop = document.createElement('div');
    backdrop.className = 'el-cmd-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', '全站指令与搜索面板');
    backdrop.innerHTML =
      '<div class="el-cmd">' +
      '<div class="el-cmd__head">' +
      '<i class="fas fa-terminal el-cmd__icon" aria-hidden="true"></i>' +
      '<input class="el-cmd__input" type="search" autocomplete="off" spellcheck="false" placeholder="搜索文章、分类、标签，或输入快捷指令…">' +
      '<button class="el-cmd__esc" type="button" data-el-cmd-close>ESC</button>' +
      '</div>' +
      '<div class="el-cmd__list" role="listbox"></div>' +
      '<div class="el-cmd__foot">' +
      '<div class="el-cmd__hints">' +
      '<span><kbd>↑</kbd><kbd>↓</kbd>选择</span>' +
      '<span><kbd>↵</kbd>执行</span>' +
      '<span><kbd>ESC</kbd>关闭</span>' +
      '</div>' +
      '<span class="el-cmd__count"></span>' +
      '</div>' +
      '</div>';

    document.body.appendChild(backdrop);
    input = backdrop.querySelector('.el-cmd__input');
    listEl = backdrop.querySelector('.el-cmd__list');
    countEl = backdrop.querySelector('.el-cmd__count');

    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop || (e.target.closest && e.target.closest('[data-el-cmd-close]'))) {
        close();
        return;
      }
      var btn = e.target.closest ? e.target.closest('.el-cmd__item') : null;
      if (btn) {
        var idx = parseInt(btn.getAttribute('data-idx'), 10);
        if (!isNaN(idx)) execute(idx);
      }
    });

    input.addEventListener('input', function () {
      activeIdx = 0;
      render(input.value);
    });

    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (flatItems.length) {
          activeIdx = (activeIdx + 1) % flatItems.length;
          syncActive();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (flatItems.length) {
          activeIdx = (activeIdx - 1 + flatItems.length) % flatItems.length;
          syncActive();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (flatItems.length) execute(activeIdx);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    });
  }

  function scoreMatch(haystack, tokens) {
    var lower = haystack.toLowerCase();
    for (var i = 0; i < tokens.length; i++) {
      if (lower.indexOf(tokens[i]) === -1) return false;
    }
    return true;
  }

  function render(rawQuery) {
    var q = String(rawQuery || '').trim().toLowerCase();
    var tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    var groups = {};
    var groupOrder = [];
    flatItems = [];

    function pushItem(item) {
      if (!groups[item.group]) {
        groups[item.group] = [];
        groupOrder.push(item.group);
      }
      groups[item.group].push(item);
    }

    if (!tokens.length) {
      // 空查询：展示最近 5 篇文章 + 常用系统指令与页面入口
      if (indexData && Array.isArray(indexData.posts)) {
        indexData.posts.slice(0, 5).forEach(function (p) {
          pushItem({
            group: '最近文章',
            icon: 'fas fa-feather-pointed',
            title: p.title,
            sub: (p.categories && p.categories.length ? p.categories.join(' / ') + ' · ' : '') + p.excerpt,
            badge: p.date,
            url: p.url
          });
        });
      }
      NAV_COMMANDS.forEach(function (c) {
        pushItem(c);
      });
    } else {
      // 有搜索词：优先文章，其次系统指令与空间传送，再次分类/标签
      if (indexData && Array.isArray(indexData.posts)) {
        indexData.posts.forEach(function (p) {
          var hay =
            p.title +
            ' ' +
            p.excerpt +
            ' ' +
            (p.categories || []).join(' ') +
            ' ' +
            (p.tags || []).join(' ');
          if (scoreMatch(hay, tokens)) {
            pushItem({
              group: '文章',
              icon: 'fas fa-file-lines',
              title: p.title,
              sub: p.excerpt,
              badge: p.date,
              url: p.url
            });
          }
        });
      }

      NAV_COMMANDS.forEach(function (c) {
        var hay = c.title + ' ' + c.sub + ' ' + (c.keywords || '');
        if (scoreMatch(hay, tokens)) pushItem(c);
      });

      if (indexData && Array.isArray(indexData.categories)) {
        indexData.categories.forEach(function (c) {
          if (scoreMatch(c.name, tokens)) {
            pushItem({
              group: '分类',
              icon: 'fas fa-folder',
              title: c.name,
              sub: '查看该分类下全部文章',
              badge: c.count + ' 篇',
              url: c.url
            });
          }
        });
      }

      if (indexData && Array.isArray(indexData.tags)) {
        indexData.tags.forEach(function (t) {
          if (scoreMatch(t.name, tokens)) {
            pushItem({
              group: '标签',
              icon: 'fas fa-hashtag',
              title: '#' + t.name,
              sub: '查看该标签下全部文章',
              badge: t.count + ' 篇',
              url: t.url
            });
          }
        });
      }
    }

    var html = '';
    groupOrder.forEach(function (gName) {
      html += '<div class="el-cmd__group">' + esc(gName) + '</div>';
      groups[gName].forEach(function (item) {
        var idx = flatItems.length;
        flatItems.push(item);
        html +=
          '<button type="button" class="el-cmd__item' +
          (idx === activeIdx ? ' is-active' : '') +
          '" role="option" data-idx="' +
          idx +
          '">' +
          '<span class="el-cmd__item-ico"><i class="' +
          esc(item.icon) +
          '" aria-hidden="true"></i></span>' +
          '<span class="el-cmd__item-main">' +
          '<span class="el-cmd__item-title">' +
          esc(item.title) +
          '</span>' +
          (item.sub ? '<span class="el-cmd__item-sub">' + esc(item.sub) + '</span>' : '') +
          '</span>' +
          (item.badge ? '<span class="el-cmd__item-badge">' + esc(item.badge) + '</span>' : '') +
          '</button>';
      });
    });

    if (!flatItems.length) {
      html = '<div class="el-cmd__empty">没有找到匹配的文章或指令，换个关键词试试？</div>';
    }

    listEl.innerHTML = html;
    if (countEl) countEl.textContent = flatItems.length + ' ITEMS';
  }

  function syncActive() {
    if (!listEl) return;
    var items = listEl.querySelectorAll('.el-cmd__item');
    for (var i = 0; i < items.length; i++) {
      var on = i === activeIdx;
      items[i].classList.toggle('is-active', on);
      if (on && items[i].scrollIntoView) {
        items[i].scrollIntoView({ block: 'nearest' });
      }
    }
  }

  function execute(idx) {
    var item = flatItems[idx];
    if (!item) return;
    close();
    if (typeof item.run === 'function') item.run();
    else if (item.url) navigateTo(item.url);
  }

  function isOpen() {
    return !!(backdrop && backdrop.classList.contains('is-open'));
  }

  function open() {
    ensureDOM();
    fetchIndex();
    activeIdx = 0;
    input.value = '';
    render('');
    backdrop.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    window.setTimeout(function () {
      input.focus();
    }, 30);
  }

  function close() {
    if (!backdrop) return;
    backdrop.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  document.addEventListener('keydown', function (e) {
    // Ctrl+K / Cmd+K
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      if (isOpen()) close();
      else open();
      return;
    }

    // 非输入状态下按 / 也可快捷打开
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !isOpen()) {
      var t = e.target;
      var tag = t && t.tagName ? t.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) {
        return;
      }
      e.preventDefault();
      open();
    }
  });

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('[data-el-open-cmd]')) {
      e.preventDefault();
      open();
    }
  });

  window.EL_CMD = { open: open, close: close };
})();
