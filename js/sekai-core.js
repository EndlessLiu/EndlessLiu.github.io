/* ==========================================================================
   EndlessLiu · SEKAI 2.0 全站交互逻辑（月历 / 动态筛选与速发 / 反应 / 项目筛选 / 运行计时）
   ========================================================================== */

(function () {
  'use strict';

  var REACT_KEY = 'sekai-moment-reacts';
  var DRAFT_KEY = 'sekai-local-moments';
  var SITE_START = new Date('2026-09-22T00:00:00+08:00').getTime();

  function lsGet(k, fallback) {
    try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function lsSet(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }

  /* 1. 左侧栏实时月历 */
  function initCalendar() {
    var grid = document.getElementById('sekai-cal-grid');
    var title = document.getElementById('sekai-cal-title');
    if (!grid || !title) return;

    var now = new Date();
    var y = now.getFullYear();
    var m = now.getMonth();
    var today = now.getDate();
    title.textContent = y + '年 ' + (m + 1) + '月';

    var firstDow = new Date(y, m, 1).getDay();
    var offset = (firstDow + 6) % 7; // 周一起始
    var daysInMonth = new Date(y, m + 1, 0).getDate();

    var html = ['一', '二', '三', '四', '五', '六', '日'].map(function (d) {
      return '<span class="sekai-cal-dow">' + d + '</span>';
    }).join('');

    for (var i = 0; i < offset; i++) html += '<span class="sekai-cal-day"></span>';
    for (var d = 1; d <= daysInMonth; d++) {
      var cls = 'sekai-cal-day';
      if (d === today) cls += ' is-today';
      if (d === 3 || d === 15 || d === 22 || d === 27) cls += ' has-dot';
      html += '<span class="' + cls + '">' + d + '</span>';
    }
    grid.innerHTML = html;
  }

  /* 2. 全宽页脚运行天数动态计算 */
  function initUptime() {
    var el = document.getElementById('sekai-uptime');
    if (!el) return;
    var diff = Math.max(0, Date.now() - SITE_START);
    var days = Math.floor(diff / 86400000);
    var hrs = Math.floor((diff % 86400000) / 3600000);
    el.textContent = days + ' 天 ' + hrs + ' 时';
  }

  /* 3. 动态页：分类筛选 + Emoji 轻互动 + 30 秒速发本地预览与 YAML 导出 */
  function initMoments() {
    var grid = document.getElementById('sk-moments-grid');
    if (!grid) return;

    // 恢复本地速发预览卡片
    var drafts = lsGet(DRAFT_KEY, []);
    drafts.forEach(function (item) { prependMomentCard(grid, item, true); });

    // 分类筛选
    var fWrap = document.getElementById('sk-moment-filters');
    if (fWrap) {
      fWrap.onclick = function (ev) {
        var btn = ev.target.closest('[data-filter]');
        if (!btn) return;
        var val = btn.getAttribute('data-filter');
        fWrap.querySelectorAll('[data-filter]').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        grid.querySelectorAll('.sk-moment-card').forEach(function (card) {
          var t = card.getAttribute('data-moment-type');
          card.classList.toggle('is-hidden', val !== 'all' && t !== val);
        });
      };
    }

    // Emoji 反应
    var likedMap = lsGet(REACT_KEY, {});
    grid.querySelectorAll('.sk-react-btn').forEach(function (btn) {
      var k = btn.getAttribute('data-sk-react');
      var base = parseInt(btn.getAttribute('data-base'), 10) || 0;
      if (likedMap[k]) {
        btn.classList.add('is-liked');
        var sp = btn.querySelector('span');
        if (sp) sp.textContent = String(base + 1);
      }
    });

    grid.onclick = function (ev) {
      var btn = ev.target.closest('.sk-react-btn');
      if (!btn) return;
      var k = btn.getAttribute('data-sk-react');
      var base = parseInt(btn.getAttribute('data-base'), 10) || 0;
      var map = lsGet(REACT_KEY, {});
      map[k] = !map[k];
      lsSet(REACT_KEY, map);
      btn.classList.toggle('is-liked', !!map[k]);
      var sp = btn.querySelector('span');
      if (sp) sp.textContent = String(base + (map[k] ? 1 : 0));
    };

    // 30 秒速发框
    var textEl = document.getElementById('sk-composer-text');
    var typeEl = document.getElementById('sk-composer-type');
    var subBtn = document.getElementById('sk-composer-submit');
    var copyBtn = document.getElementById('sk-composer-copy');
    var msgEl = document.getElementById('sk-composer-msg');

    function buildEntry() {
      var txt = (textEl && textEl.value || '').trim();
      var tp = (typeEl && typeEl.value) || 'life';
      var moodMap = {
        run: '🏃 夜跑打卡', study: '📚 408 学习', food: '🍜 干饭日常',
        code: '💻 折腾灵感', anime: '✨ 二次元随笔', life: '🌿 生活微光'
      };
      var n = new Date();
      var p2 = function (x) { return x < 10 ? '0' + x : '' + x; };
      var dt = n.getFullYear() + '-' + p2(n.getMonth() + 1) + '-' + p2(n.getDate()) + ' ' + p2(n.getHours()) + ':' + p2(n.getMinutes());
      return {
        id: 'm-' + n.getTime(),
        date: dt,
        type: tp,
        mood: moodMap[tp] || '🌿 日常',
        text: txt
      };
    }

    if (subBtn && textEl) {
      subBtn.onclick = function () {
        var entry = buildEntry();
        if (!entry.text) {
          if (msgEl) msgEl.textContent = '先写一句话再发布吧 ✦';
          return;
        }
        var cur = lsGet(DRAFT_KEY, []);
        cur.push(entry);
        lsSet(DRAFT_KEY, cur);
        prependMomentCard(grid, entry, false);
        textEl.value = '';
        if (msgEl) msgEl.textContent = '✓ 已发布到本地预览！点击上方按钮可一键复制 YAML。';
      };
    }

    if (copyBtn && textEl) {
      copyBtn.onclick = function () {
        var entry = buildEntry();
        var body = entry.text || '今天也在认真写代码和跑步！';
        var yml =
          '  - id: ' + entry.id + '\n' +
          '    date: "' + entry.date + '"\n' +
          '    type: ' + entry.type + '\n' +
          '    mood: "' + entry.mood + '"\n' +
          '    location: "江苏省镇江市"\n' +
          '    text: "' + body.replace(/"/g, '\\"') + '"\n' +
          '    tags: [日常]\n';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(yml).then(function () {
            if (msgEl) msgEl.textContent = '✓ 已复制 YAML！粘贴到 source/_data/moments.yml 顶部即可。';
          });
        } else if (msgEl) {
          msgEl.textContent = '请复制：\n' + yml;
        }
      };
    }
  }

  function prependMomentCard(grid, item, silent) {
    if (grid.querySelector('[data-local-id="' + item.id + '"]')) return;
    var el = document.createElement('article');
    el.className = 'sk-moment-card';
    el.setAttribute('data-moment-type', item.type);
    el.setAttribute('data-local-id', item.id);
    el.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:9px;">' +
        '<div style="display:flex;align-items:center;gap:9px;">' +
          '<img src="/img/avatar.webp" alt="EndlessLiu" style="width:36px;height:36px;border-radius:10px;object-fit:cover;">' +
          '<div><div style="font-weight:800;font-size:13.5px;">EndlessLiu <span style="font-size:11px;color:var(--sk-primary-text);">本地预览</span></div><div style="font-size:11.5px;color:var(--sk-text-mute);">' + item.date + '</div></div>' +
        '</div>' +
        '<span style="padding:3px 10px;border-radius:99px;font-size:11px;font-weight:700;background:var(--sk-primary-soft);color:var(--sk-primary-text);">' + item.mood + '</span>' +
      '</div>' +
      '<p style="font-size:13.8px;line-height:1.75;margin:0;"></p>';
    el.querySelector('p').textContent = item.text;
    grid.insertBefore(el, grid.firstChild);
    if (!silent) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /* 4. 项目展示页分类筛选 */
  function initProjects() {
    var fWrap = document.getElementById('sk-proj-filters');
    var grid = document.getElementById('sk-proj-grid');
    if (!fWrap || !grid) return;
    fWrap.onclick = function (ev) {
      var btn = ev.target.closest('[data-pcat]');
      if (!btn) return;
      var val = btn.getAttribute('data-pcat');
      fWrap.querySelectorAll('[data-pcat]').forEach(function (b) {
        b.classList.toggle('is-active', b === btn);
      });
      grid.querySelectorAll('.sk-proj-card').forEach(function (card) {
        card.classList.toggle('is-hidden', val !== 'all' && card.getAttribute('data-proj-cat') !== val);
      });
    };
  }

  /* 5. 页脚回到顶部平滑滚动 */
  function initBackTop() {
    var bt = document.getElementById('sekai-backtop');
    if (!bt) return;
    bt.onclick = function (ev) {
      ev.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
  }

  function boot() {
    initCalendar();
    initUptime();
    initMoments();
    initProjects();
    initBackTop();
  }

  document.addEventListener('DOMContentLoaded', boot);
  document.addEventListener('pjax:complete', boot);
})();
