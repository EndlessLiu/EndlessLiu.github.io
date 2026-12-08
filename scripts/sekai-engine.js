/* ==========================================================================
   EndlessLiu · SEKAI 2.0 构建期引擎（Hexo 生成器 + 标签插件 + 统一壳层注入）
   --------------------------------------------------------------------------
   1. 生成 /moments-data.json（供实时 BFS 贪吃蛇画布读取真实动态与文章日期）
   2. 生成 /portal/index.html（00 入口门户页，对标 www.nekro.top）
   3. 保留 status.yml 数据源供全站仪表盘复用（独立 /status/ 页面已下线）
   4. 注册标签：{% sekai_moments %} / {% sekai_projects %} / {% sekai_life %}
   5. after_render:html 统一注入：
      - 3 层 SVG 头图水波纹
      - 首页顶部 1360px 4 格 Bento 仪表带 + 分类筛选条
      - 左侧栏月历微件
      - 全站 1360px 4 列 Bento 页脚
   ========================================================================== */

'use strict';

var fs = require('fs');
var path = require('path');
var yaml = require('js-yaml');

function loadYaml(relPath) {
  var file = path.join(hexo.base_dir, 'source', '_data', relPath);
  try {
    return yaml.load(fs.readFileSync(file, 'utf8')) || {};
  } catch (e) {
    hexo.log.warn('[sekai-engine] 读取 ' + relPath + ' 失败: ' + e.message);
    return {};
  }
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

var WAVE_HTML =
  '<svg class="sekai-hero-waves" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true">' +
  '<path fill="var(--sk-page-bg)" fill-opacity="0.32" d="M0,46 C260,82 480,14 760,48 C1040,82 1240,22 1440,42 L1440,90 L0,90 Z"/>' +
  '<path fill="var(--sk-page-bg)" fill-opacity="0.58" d="M0,56 C220,24 520,84 820,52 C1100,22 1280,68 1440,54 L1440,90 L0,90 Z"/>' +
  '<path fill="var(--sk-page-bg)" fill-opacity="1" d="M0,66 C320,38 620,86 960,58 C1190,39 1340,68 1440,60 L1440,90 L0,90 Z"/>' +
  '</svg>';

var REACT_EMOJI = {
  fire: '🔥',
  run: '🏃',
  heart: '❤️',
  yum: '😋',
  like: '👍',
  book: '📚',
  sparkle: '✨',
  bolt: '⚡',
  cake: '🎂'
};

/* ==========================================================================
   1. 生成 /moments-data.json + /music-data.json（原 /portal/ 与 /status/ 已下线）
   ========================================================================== */
hexo.extend.generator.register('sekai_standalone_and_data', function (locals) {
  var mData = loadYaml('moments.yml');
  var sData = loadYaml('status.yml');
  var pData = loadYaml('photos.yml');
  var musicData = loadYaml('music.yml');
  var moments = Array.isArray(mData.moments) ? mData.moments : [];
  var postDates = {};

  locals.posts.forEach(function (post) {
    if (!post.date) return;
    var d = post.date.format ? post.date.format('YYYY-MM-DD') : '';
    if (d) {
      postDates[d] = {
        type: 'study',
        text: '发布文章《' + (post.title || '') + '》'
      };
    }
  });

  var momentDays = {};
  moments.forEach(function (m) {
    var d = String(m.date || '').slice(0, 10);
    if (!d) return;
    var t = m.type === 'run' ? 'run' : (m.type === 'study' || m.type === 'code' ? 'study' : 'daily');
    if (momentDays[d] && momentDays[d].type !== t) {
      momentDays[d].type = 'full';
    } else {
      momentDays[d] = {
        type: t,
        text: (m.mood ? m.mood + ' · ' : '') + String(m.text || '').slice(0, 46)
      };
    }
  });

  var energy = sData.energy || {};
  var rData = loadYaml('running.yml');
  var runCur = (energy.running && energy.running.current) || 2269;
  var runTar = (energy.running && energy.running.target) || 2500;
  var runCum = (energy.running && energy.running.cumulative) || (rData.summary && rData.summary.cumulative_distance_km) || 2708;
  var pbs = Array.isArray(rData.pbs) ? rData.pbs : [];
  var halfPbObj = pbs.find(function (p) { return String(p.label || '').indexOf('半') !== -1; });
  var fullPbObj = pbs.find(function (p) { return String(p.label || '').indexOf('全') !== -1; });
  var halfPb = (halfPbObj && halfPbObj.time) || '1:26:57';
  var fullPb = (fullPbObj && fullPbObj.time) || '3:05:49';
  var studyCur = (energy.study && energy.study.current) || 25;
  var studySubjects = (energy.study && Array.isArray(energy.study.subjects)) ? energy.study.subjects : [
    { name: '数据结构', pct: 42, color: '#6366f1' },
    { name: '操作系统', pct: 28, color: '#e06b96' },
    { name: '计算机组成原理', pct: 18, color: '#f59e0b' },
    { name: '计算机网络', pct: 12, color: '#10b981' }
  ];
  var photoCount = Array.isArray(pData.photos) ? pData.photos.length : 264;
  var postCount = locals.posts.length || 11;

  // 合并 100% 真实生活足迹（COROS 跑步 + 每日动态 + 博客文章，0 假数据）
  var activityByDate = {};
  function pushAct(d, label) {
    if (!d || d.length < 10) return;
    var key = d.slice(0, 10);
    if (!activityByDate[key]) activityByDate[key] = [];
    var txt = String(label || '').trim().slice(0, 46);
    if (txt && activityByDate[key].indexOf(txt) === -1) {
      activityByDate[key].push(txt);
    }
  }
  Object.keys(momentDays).forEach(function (d) {
    pushAct(d, momentDays[d].text);
  });
  Object.keys(postDates).forEach(function (d) {
    pushAct(d, postDates[d].text);
  });
  var runActs = Array.isArray(rData.activities) ? rData.activities : [];
  runActs.forEach(function (a) {
    if (!a || !a.date) return;
    var dist = a.distance_km ? ' · ' + a.distance_km + ' km' : '';
    pushAct(String(a.date), '🏃 ' + (a.name || '跑步训练') + dist);
  });

  var jsonPayload = {
    streak_days: (mData.stats && mData.stats.streak_days) || 14,
    total_count: moments.length,
    active_days: Object.keys(activityByDate).length,
    moments_by_date: momentDays,
    posts_by_date: postDates,
    activity_by_date: activityByDate
  };

  var musicPayload = {
    playlist_name: musicData.playlist_name || '深夜抖音热歌 · 黑胶电台',
    tracks: Array.isArray(musicData.tracks) ? musicData.tracks : []
  };

  return [
    {
      path: 'moments-data.json',
      data: JSON.stringify(jsonPayload)
    },
    {
      path: 'music-data.json',
      data: JSON.stringify(musicPayload)
    }
  ];
});

/* ==========================================================================
   2. {% sekai_moments %} 标签插件：07 · 跃动展厅（对标 /projects/ 3 列等高齐底网格 + 双面真实足迹/简约贪吃蛇）
   ========================================================================== */
function deriveMomentTitle(m) {
  if (m && m.title) return String(m.title);
  var presets = {
    'm-20261203': '操场夜跑 10 公里 · 散掉晚自习疲惫',
    'm-20261202': '9.70 元大学食堂 · 考研人补给站',
    'm-20260615': 'OS 读者-写者公平锁 PV 原语手推',
    'm-20261129': '睡前紫罗兰与星空海 · 情绪充电器',
    'm-20261128': '个人博客视觉体系与图论实践手记',
    'm-20261114': '姑苏阴天漫游 · 撞进「旧城以西」',
    'm-20261108': '2026 宛山湖全马 · 人生首马完赛',
    'm-20261025': '2026 泰州半马 · 96% 湿度与凤冠奖牌',
    'm-20261003': '21 岁生日 · 四寸蓝莓小蛋糕',
    'm-20261002': '阴雨扬州 · 大运河馆灯火与两碗面',
    'm-20260925': '中秋夜风 · 图书馆到操场的十公里',
    'm-20260315': '2026 南京半马 PB · 01:27:34'
  };
  if (m && m.id && presets[m.id]) return presets[m.id];
  var loc = String((m && m.location) || '').trim();
  var moodClean = String((m && m.mood) || '').replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+/, '').trim();
  if (moodClean && loc) return moodClean + ' · ' + loc;
  return moodClean || '日常切片';
}

hexo.extend.tag.register('sekai_moments', function () {
  var mData = loadYaml('moments.yml');
  var sData = loadYaml('status.yml');
  var rData = loadYaml('running.yml');
  var rawMoments = Array.isArray(mData.moments) ? mData.moments : [];
  var pinned = rawMoments.filter(function (x) { return !!x.pinned; });
  var others = rawMoments.filter(function (x) { return !x.pinned; }).sort(function (a, b) {
    return String(b.date || '').localeCompare(String(a.date || ''));
  });
  var moments = pinned.concat(others);

  var runCur = (sData.energy && sData.energy.running && sData.energy.running.current) || 2269;
  var runTar = (sData.energy && sData.energy.running && sData.energy.running.target) || 2500;
  var runPct = Math.min(100, Math.round((runCur / runTar) * 100));
  var studyCur = (sData.energy && sData.energy.study && sData.energy.study.current) || 25;
  var snakeRec = (mData.stats && mData.stats.snake_record) || {};
  var siteBestScore = Number(snakeRec.score) || 0;
  var siteBestHolder = String(snakeRec.holder || '').trim();

  // 计算真实足迹天数（COROS + 动态 + 博客文章）
  var activeSet = {};
  moments.forEach(function (m) {
    var d = String(m.date || '').slice(0, 10);
    if (d.length === 10) activeSet[d] = true;
  });
  (Array.isArray(rData.activities) ? rData.activities : []).forEach(function (a) {
    var d = String((a && a.date) || '').slice(0, 10);
    if (d.length === 10) activeSet[d] = true;
  });
  try {
    hexo.locals.get('posts').forEach(function (p) {
      var d = p.date && p.date.format ? p.date.format('YYYY-MM-DD') : '';
      if (d.length === 10) activeSet[d] = true;
    });
  } catch (e) {}
  var activeDaysCount = Object.keys(activeSet).length;

  var cardsHtml = moments.map(function (m) {
    var day = String(m.date || '').slice(0, 10);
    var title = deriveMomentTitle(m);
    var pinPrefix = m.pinned ? '置顶 · ' : '';

    // 统一 158px 顶部视觉视窗（图片 / 代码终端 / 手账引语展签）
    var winHtml = '';
    if (Array.isArray(m.images) && m.images.length) {
      var n = Math.min(3, m.images.length);
      winHtml =
        '<div class="mj-win">' +
          '<div class="mj-win-imgs n-' + n + '">' +
            m.images.slice(0, 3).map(function (src) {
              return '<img src="' + esc(src) + '" alt="' + esc(title) + '" loading="lazy" data-mj-open="' + esc(m.id) + '">';
            }).join('') +
          '</div>' +
          '<span class="mj-win-badge">' + esc(pinPrefix + day) + '</span>' +
        '</div>';
    } else if (m.code) {
      winHtml =
        '<div class="mj-win">' +
          '<div class="mj-win-code" data-mj-open="' + esc(m.id) + '">' +
            '<div class="mj-win-code-bar"><span>408 · OS_Sync.c</span><span>' + esc(day) + '</span></div>' +
            '<pre>' + esc(String(m.code).trim()) + '</pre>' +
          '</div>' +
        '</div>';
    } else {
      var locStr = [m.location, m.weather].filter(Boolean).join(' · ') || '日常随想';
      winHtml =
        '<div class="mj-win">' +
          '<div class="mj-win-note" data-mj-open="' + esc(m.id) + '">' +
            '<div class="mj-win-note-kicker"><span>' + esc(m.mood || '日常') + '</span><span>' + esc(day) + '</span></div>' +
            '<div class="mj-win-note-quote">“' + esc(m.text) + '”</div>' +
            '<div class="mj-win-note-loc">📍 ' + esc(locStr) + '</div>' +
          '</div>' +
        '</div>';
    }

    var chips = [];
    (Array.isArray(m.metrics) ? m.metrics.slice(0, 2) : []).forEach(function (mt) {
      chips.push('<span class="mj-chip is-metric">' + esc(mt) + '</span>');
    });
    (Array.isArray(m.tags) ? m.tags.slice(0, 3) : []).forEach(function (tg) {
      chips.push('<button type="button" class="mj-chip" data-mj-tag="' + esc(tg) + '">#' + esc(tg) + '</button>');
    });

    var reacts = m.reactions || { heart: 3 };
    var totalReacts = Object.keys(reacts).reduce(function (sum, k) {
      return sum + (Number(reacts[k]) || 0);
    }, 0);

    var ctaHtml = (m.link && m.link.url)
      ? '<button type="button" class="mj-cta" data-mj-open="' + esc(m.id) + '">↗ 展开详情与关联长文</button>'
      : '<button type="button" class="mj-cta is-subtle" data-mj-open="' + esc(m.id) + '">展开完整切片</button>';

    var searchHay = (title + ' ' + (m.text || '') + ' ' + (m.mood || '') + ' ' + (m.location || '') + ' ' + (Array.isArray(m.tags) ? m.tags.join(' ') : '')).toLowerCase();

    return (
      '<article class="mj-card" data-mj-id="' + esc(m.id) + '" data-mj-type="' + esc(m.type || 'life') + '" data-mj-day="' + esc(day) + '" data-mj-search="' + esc(searchHay) + '">' +
        winHtml +
        '<div class="mj-title-row">' +
          '<h3 class="mj-title" title="' + esc(title) + '">' + esc(title) + '</h3>' +
          '<span class="mj-status" data-type="' + esc(m.type || 'life') + '">' + esc(m.mood || '日常') + '</span>' +
        '</div>' +
        '<p class="mj-desc">' + esc(m.text) + '</p>' +
        '<div class="mj-chips">' + chips.join('') + '</div>' +
        '<div class="mj-footer">' +
          ctaHtml +
          '<button type="button" class="mj-like-btn" data-mj-like="' + esc(m.id) + '" data-base="' + esc(totalReacts) + '">❤️ <span>' + esc(totalReacts) + '</span></button>' +
        '</div>' +
      '</article>'
    );
  }).join('');

  var bootstrapMoments = moments.map(function (m) {
    return {
      id: m.id,
      title: deriveMomentTitle(m),
      date: String(m.date || ''),
      type: m.type || 'life',
      mood: m.mood || '🌿 日常',
      location: m.location || '',
      weather: m.weather || '',
      text: m.text || '',
      metrics: Array.isArray(m.metrics) ? m.metrics : [],
      code: m.code || '',
      images: Array.isArray(m.images) ? m.images : [],
      tags: Array.isArray(m.tags) ? m.tags : [],
      link: m.link || null
    };
  });
  var safeJson = JSON.stringify(bootstrapMoments).replace(/<\//g, '<\\/');

  return (
    '<div class="sekai-moments-page mj-shell" data-sekai-wide="1">' +
      /* 1. 顶部双翼展台：左文案与双进度 + 右「26周真实足迹 ⇄ 简约经典贪吃蛇」 */
      '<section class="mj-hero" id="mj-hero" aria-label="跃动展厅 · 真实足迹与简约贪吃蛇">' +
        '<div class="mj-hero-left">' +
          '<div class="mj-kicker">' +
            '<span class="mj-kicker-badge">EX.07</span>' +
            '<span>MOMENTS · 3 列等高齐底画布</span>' +
          '</div>' +
          '<h2 class="mj-hero-title">生活碎片与日常手账</h2>' +
          '<p class="mj-hero-desc">与 04 · 工坊展厅一脉相承的宽幅 3 列等高卡片画布：每一行严格齐底，点击任意卡片展开完整正文与高清原图，右上角随时切换一局简约正宗贪吃蛇。</p>' +
          '<div class="mj-meters">' +
            '<div class="mj-meter">' +
              '<div class="mj-meter-top"><span>🏃 2026 年度跑量</span><span class="is-run">' + esc(runCur) + ' / ' + esc(runTar) + ' km</span></div>' +
              '<div class="mj-meter-track"><div class="mj-meter-fill is-run" style="width:' + runPct + '%;"></div></div>' +
            '</div>' +
            '<div class="mj-meter">' +
              '<div class="mj-meter-top"><span>📚 408 考研一轮</span><span class="is-study">' + esc(studyCur) + '%</span></div>' +
              '<div class="mj-meter-track"><div class="mj-meter-fill is-study" style="width:' + esc(studyCur) + '%;"></div></div>' +
            '</div>' +
          '</div>' +
          '<div class="mj-hero-stats">' +
            '<span class="mj-stat-chip">真实足迹 <b id="mj-stat-active">' + esc(activeDaysCount) + '</b> 天</span>' +
            '<span class="mj-stat-chip">精选切片 <b id="mj-stat-moments">' + esc(moments.length) + '</b> 条</span>' +
            '<button type="button" class="mj-btn is-on" id="mj-btn-hero-snake">🐍 玩一局简约贪吃蛇</button>' +
          '</div>' +
        '</div>' +

        '<div class="mj-dual-stage" id="mj-dual-stage" data-site-best="' + esc(siteBestScore) + '" data-site-holder="' + esc(siteBestHolder) + '">' +
          '<div class="mj-footprint-view">' +
            '<div class="mj-dual-head">' +
              '<span class="mj-dual-title">🗓 近 26 周真实生活足迹（0 假数据）</span>' +
              '<div class="mj-dual-right">' +
                '<span class="mj-heat-tip" id="mj-heat-tip">悬停任意方格查看当天真实记录</span>' +
                '<button type="button" class="mj-btn is-on" id="mj-btn-to-snake">🐍 玩一局</button>' +
              '</div>' +
            '</div>' +
            '<div class="mj-heat-grid" id="mj-heat-grid" aria-label="近 26 周真实活动热力图"></div>' +
            '<div class="mj-heat-foot">' +
              '<span>同步自 COROS 跑步 + 每日动态 + 博客文章</span>' +
              '<span class="mj-heat-scale">少 <i class="lv-0"></i><i class="lv-1"></i><i class="lv-2"></i><i class="lv-3"></i> 多</span>' +
            '</div>' +
          '</div>' +

          '<div class="mj-snake-view">' +
            '<div class="mj-dual-head">' +
              '<span class="mj-dual-title">🐍 简约经典贪吃蛇 · 24 × 13</span>' +
              '<div class="mj-dual-right">' +
                '<span class="mj-snake-stats">SCORE <b id="mj-s-score">0</b> · 游客最高 <b id="mj-s-best">' + esc(siteBestScore) + '</b></span>' +
                '<button type="button" class="mj-btn" id="mj-btn-to-footprint">🗓 返回足迹</button>' +
              '</div>' +
            '</div>' +
            '<div class="mj-snake-board-wrap">' +
              '<canvas id="mj-snake-canvas"></canvas>' +
              '<div class="mj-snake-ov" id="mj-snake-ov">' +
                '<div class="mj-ov-title" id="mj-ov-title">简约正宗贪吃蛇</div>' +
                '<div class="mj-ov-sub" id="mj-ov-sub">WASD / 方向键操控 · 吃一颗长一节 · 空格暂停</div>' +
                '<div class="mj-nick-row">' +
                  '<input type="text" class="mj-nick-input" id="mj-s-nick" maxlength="16" placeholder="游客昵称（留名刷新最高记录）" aria-label="游客昵称" />' +
                '</div>' +
                '<div class="mj-ov-actions">' +
                  '<button type="button" class="mj-btn is-primary" id="mj-s-start">▶ 开始游戏</button>' +
                  '<button type="button" class="mj-btn" id="mj-s-share" style="display:none;">📋 复制战绩投稿</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="mj-dpad" id="mj-dpad" aria-label="触屏方向键">' +
              '<button type="button" class="mj-dpad-btn" data-dir="left">←</button>' +
              '<button type="button" class="mj-dpad-btn" data-dir="up">↑</button>' +
              '<button type="button" class="mj-dpad-btn" data-dir="down">↓</button>' +
              '<button type="button" class="mj-dpad-btn" data-dir="right">→</button>' +
            '</div>' +
            '<div class="mj-snake-bar">' +
              '<div class="mj-snake-btns">' +
                '<button type="button" class="mj-btn" id="mj-s-pause">⏸ 暂停</button>' +
                '<button type="button" class="mj-btn" id="mj-s-wall">🧱 有墙经典</button>' +
                '<button type="button" class="mj-btn" id="mj-s-reset">↻ 重开</button>' +
              '</div>' +
              '<span class="mj-record-badge">🏆 游客最高：<b id="mj-s-holder">虚位以待</b></span>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      /* 2. 清爽筛选与搜索胶囊条 */
      '<section class="mj-toolbar" aria-label="动态分类筛选与搜索">' +
        '<div class="mj-filter-pills" id="mj-filter-pills">' +
          '<button type="button" class="mj-btn is-on" data-mj-f="all">全部 (' + esc(moments.length) + ')</button>' +
          '<button type="button" class="mj-btn" data-mj-f="run">🏃 夜跑与马拉松</button>' +
          '<button type="button" class="mj-btn" data-mj-f="study">📚 408 学习</button>' +
          '<button type="button" class="mj-btn" data-mj-f="food">🍜 干饭日常</button>' +
          '<button type="button" class="mj-btn" data-mj-f="code">💻 折腾灵感</button>' +
          '<button type="button" class="mj-btn" data-mj-f="anime">✨ 二次元碎片</button>' +
          '<button type="button" class="mj-btn" data-mj-f="life">🌿 生活微光</button>' +
        '</div>' +
        '<input type="search" class="mj-search" id="mj-search" placeholder="搜索动态关键词或 #标签..." aria-label="搜索动态" />' +
      '</section>' +

      /* 3. 严格等高齐底 3 列标准画廊网格 */
      '<section class="mj-grid-3x" id="mj-grid">' + cardsHtml + '</section>' +
      '<div class="mj-empty" id="mj-empty" style="display:none;">没有找到匹配的日常碎片，换个关键词或分类试试吧～</div>' +

      /* 4. 详情与高清大图弹窗 */
      '<div class="mj-modal" id="mj-modal" role="dialog" aria-modal="true" aria-hidden="true">' +
        '<div class="mj-modal-card" id="mj-modal-card"></div>' +
      '</div>' +

      /* 5. 贪吃蛇破纪录庆祝弹窗 */
      '<div class="mj-modal" id="mj-record-modal" role="dialog" aria-modal="true" aria-hidden="true">' +
        '<div class="mj-modal-card mj-record-card" id="mj-record-card"></div>' +
      '</div>' +

      '<script type="application/json" id="mj-bootstrap-data">' + safeJson + '</script>' +
    '</div>'
  );
});

/* ==========================================================================
   3. {% sekai_projects %} 标签插件：2 栏宽幅 + 3 列项目作品集
   ========================================================================== */
function renderProjectPreview(type) {
  if (type === 'os') {
    return '<div class="sk-proj-win"><div style="font-family:monospace;color:var(--sk-text-mute);">OS_Lab_Studio.py</div><div style="display:grid;grid-template-columns:repeat(2,1fr);gap:5px;margin:6px 0;"><span style="background:var(--sk-primary-soft);color:var(--sk-primary-text);padding:4px 6px;border-radius:6px;font-weight:700;text-align:center;">银行家算法</span><span style="background:var(--sk-code-soft);color:#4a4fd6;padding:4px 6px;border-radius:6px;font-weight:700;text-align:center;">处理机调度</span><span style="background:var(--sk-run-soft);color:#0f8a62;padding:4px 6px;border-radius:6px;font-weight:700;text-align:center;">页面置换</span><span style="background:var(--sk-amber-soft);color:#b86e00;padding:4px 6px;border-radius:6px;font-weight:700;text-align:center;">磁盘调度</span></div><div style="font-family:monospace;font-size:10px;color:var(--sk-text-sub);">[SAFE] 安全序列校验通过 · 8 合 1 GUI</div></div>';
  }
  if (type === 'db') {
    return '<div class="sk-proj-win"><div style="font-family:monospace;color:var(--sk-text-mute);">DineFlow · MySQL Console</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0;"><div style="background:var(--sk-card-sub);padding:6px;border-radius:7px;"><b>桌台 #A04</b><br>菜品 5 份 · ¥168</div><div style="background:var(--sk-run-soft);color:#0f8a62;padding:6px;border-radius:7px;font-weight:700;">触发器已校验<br>COMMIT ✓</div></div><div style="font-size:10px;color:var(--sk-text-mute);">E-R 建模 · 3NF 规范化 · 存储过程</div></div>';
  }
  if (type === 'agent') {
    return '<div class="sk-proj-win"><div style="font-family:monospace;color:var(--sk-text-mute);">OpenClaw Gateway :18789</div><div style="font-family:monospace;font-size:10.5px;line-height:1.55;"><b style="color:var(--sk-primary-text);">agent&gt;</b> 归档本周 OS 错题<br><span style="color:#0f8a62;">✓</span> read_notes(14 files)<br><span style="color:#4a4fd6;">✓</span> export_markdown ✓</div><div style="font-size:10px;color:var(--sk-primary-text);font-weight:700;">Claude + DeepSeek Multi-Model</div></div>';
  }
  if (type === 'blog') {
    return '<div class="sk-proj-win" style="padding:0;overflow:hidden;"><img src="/img/二次元/9.jpg" alt="Blog 2.0" style="width:100%;height:78px;object-fit:cover;object-position:center 28%;"><div style="padding:7px 10px;display:flex;justify-content:space-between;align-items:center;"><b>EndlessLiu · SEKAI 2.0</b><span style="padding:1px 7px;border-radius:99px;background:var(--sk-primary-soft);color:var(--sk-primary-text);font-weight:700;">LIVE</span></div></div>';
  }
  if (type === 'run') {
    return '<div class="sk-proj-win"><div style="display:flex;justify-content:space-between;"><b style="color:#0f8a62;">MARATHON PB</b><b style="font-family:monospace;">3:05:49 / 1:26:57</b></div><div style="display:flex;align-items:flex-end;gap:5px;height:48px;"><span style="flex:1;height:55%;background:var(--sk-primary-soft);border-radius:4px;"></span><span style="flex:1;height:75%;background:var(--sk-primary-mid);border-radius:4px;"></span><span style="flex:1;height:90%;background:var(--sk-primary);border-radius:4px;"></span><span style="flex:1;height:82%;background:#10b981;border-radius:4px;"></span><span style="flex:1;height:96%;background:#10b981;border-radius:4px;"></span></div><div style="font-size:10px;color:var(--sk-text-mute);">COROS 累计 2708 km · 骑行 350.06 km</div></div>';
  }
  return '<div class="sk-proj-win"><b style="color:#4a4fd6;">408 四科核心知识库</b><div style="display:flex;flex-direction:column;gap:5px;"><div class="sekai-bar-track"><div class="sekai-bar-fill is-code" style="width:68%;"></div></div><div class="sekai-bar-track"><div class="sekai-bar-fill" style="width:55%;"></div></div><div class="sekai-bar-track"><div class="sekai-bar-fill is-run" style="width:32%;"></div></div></div><div style="font-size:10px;color:var(--sk-text-mute);">数据结构 · OS · 计组 · 计网</div></div>';
}

hexo.extend.tag.register('sekai_projects', function () {
  var pData = loadYaml('projects.yml');
  var projects = Array.isArray(pData.projects) ? pData.projects : [];

  var cards = projects.map(function (p) {
    var stBg = p.status_type === 'done' ? 'var(--sk-run-soft)' : (p.status_type === 'plan' ? 'var(--sk-code-soft)' : 'var(--sk-primary-soft)');
    var stCol = p.status_type === 'done' ? '#0f8a62' : (p.status_type === 'plan' ? '#4a4fd6' : 'var(--sk-primary-text)');
    var techs = (p.techs || []).map(function (t) {
      return '<span style="padding:2px 8px;border-radius:6px;background:var(--sk-primary-soft);color:var(--sk-primary-text);font-size:11px;font-weight:700;font-family:monospace;">' + esc(t) + '</span>';
    }).join('');
    return (
      '<article class="sk-proj-card" data-proj-cat="' + esc(p.category || 'web') + '">' +
        '<div class="sk-proj-preview">' + renderProjectPreview(p.preview_type) + '</div>' +
        '<div class="sk-proj-body">' +
          '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:7px;">' +
            '<h3 style="margin:0;font-size:15.5px;font-weight:800;line-height:1.35;color:var(--sk-text);">' + esc(p.name) + '</h3>' +
            '<span style="padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700;flex-shrink:0;background:' + stBg + ';color:' + stCol + ';">' + esc(p.status) + '</span>' +
          '</div>' +
          '<p style="margin:0 0 12px;font-size:12.8px;line-height:1.65;color:var(--sk-text-sub);flex:1;">' + esc(p.desc) + '</p>' +
          '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:13px;">' + techs + '</div>' +
          '<div class="sk-proj-actions">' +
            '<a class="sk-btn-main' + (p.featured ? ' is-solid' : '') + '" href="' + esc(p.cta_url || '#') + '">↗ ' + esc(p.cta_label || '查看详情') + '</a>' +
            '<a class="sk-btn-main" href="' + esc(p.github || 'https://github.com/EndlessLiu') + '" target="_blank" rel="noopener" title="GitHub"><i class="fab fa-github"></i></a>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }).join('');

  return (
    '<div class="sekai-projects-page" data-sekai-wide="1">' +
      '<div class="sk-card" style="margin-bottom:16px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">' +
        '<div>' +
          '<div class="sekai-heading" style="font-size:20px !important;margin-bottom:4px !important;">个人项目作品集（宽幅 3 列画布）</div>' +
          '<div style="font-size:13px;color:var(--sk-text-mute);padding-left:13px;">把计算机课本原理写成代码，把代码打磨成真正可交互的系统 · 共 ' + esc(projects.length) + ' 项</div>' +
        '</div>' +
        '<div id="sk-proj-filters" style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" class="sekai-cat-pill is-active" data-pcat="all" style="cursor:pointer;">全部 (' + esc(projects.length) + ')</button>' +
          '<button type="button" class="sekai-cat-pill" data-pcat="system" style="cursor:pointer;">🖥 课程与系统</button>' +
          '<button type="button" class="sekai-cat-pill" data-pcat="ai" style="cursor:pointer;">🤖 AI &amp; 工具</button>' +
          '<button type="button" class="sekai-cat-pill" data-pcat="web" style="cursor:pointer;">🌐 Web &amp; 博客</button>' +
        '</div>' +
      '</div>' +
      '<div class="sk-proj-grid" id="sk-proj-grid">' + cards + '</div>' +
    '</div>'
  );
});

/* ==========================================================================
   4. {% sekai_life %} 标签插件：生活与奔跑记录页（KPI + 8 月柱状图 + 精选记录）
   ========================================================================== */
hexo.extend.tag.register('sekai_life', function () {
  var sData = loadYaml('status.yml');
  var mData = loadYaml('moments.yml');
  var rData = loadYaml('running.yml');
  var runCur = (sData.energy && sData.energy.running && sData.energy.running.current) || 2269;
  var runTar = (sData.energy && sData.energy.running && sData.energy.running.target) || 2500;
  var runCum = (sData.energy && sData.energy.running && sData.energy.running.cumulative) || (rData.summary && rData.summary.cumulative_distance_km) || 2708;
  var studyCur = (sData.energy && sData.energy.study && sData.energy.study.current) || 25;
  var pct = Math.min(100, Math.round(runCur / runTar * 100));

  var pbs = Array.isArray(rData.pbs) ? rData.pbs : [];
  var pb5k = (pbs.find(function (p) { return String(p.label || '') === '5K'; }) || {}).time || '18:03';
  var pb10k = (pbs.find(function (p) { return String(p.label || '') === '10K'; }) || {}).time || '38:52';
  var halfPb = (pbs.find(function (p) { return String(p.label || '').indexOf('半') !== -1; }) || {}).time || '1:26:57';
  var fullPb = (pbs.find(function (p) { return String(p.label || '').indexOf('全') !== -1; }) || {}).time || '3:05:49';
  var bikeKm = (rData.cycling && rData.cycling.total_distance_km) || 350.06;
  var bikeMaxKm = (rData.cycling && rData.cycling.longest_ride_km) || 114.27;
  var bikeMaxElev = (rData.cycling && rData.cycling.max_elevation_m) || 1005;

  // 按 COROS 2026 真实月度跑量动态计算近 8 个月柱状图
  var monthTotals = {};
  (Array.isArray(rData.activities) ? rData.activities : []).forEach(function (a) {
    var ds = String(a.date || '');
    if (ds.slice(0, 4) === '2026') {
      var mo = parseInt(ds.slice(5, 7), 10);
      if (mo >= 1 && mo <= 12) {
        monthTotals[mo] = (monthTotals[mo] || 0) + Number(a.distance_km || 0);
      }
    }
  });
  var activeMonths = [5, 6, 7, 8, 9, 10, 11, 12];
  var peakMonth = 5;
  var peakVal = 0;
  activeMonths.forEach(function (mo) {
    var v = Math.round(monthTotals[mo] || 0);
    if (v > peakVal) { peakVal = v; peakMonth = mo; }
  });
  var bars = activeMonths.map(function (mo) {
    var v = Math.round(monthTotals[mo] || 0);
    return [mo + '月', v, v > 0 && mo === peakMonth];
  });
  var barsHtml = bars.map(function (b) {
    var hPx = peakVal > 0 ? Math.max(10, Math.round((b[1] / peakVal) * 78)) : 10;
    return (
      '<div class="sk-run-bar-col">' +
        '<span style="font-size:11px;font-weight:700;color:var(--sk-text-mute);">' + b[1] + '</span>' +
        '<div class="sk-run-bar-pill' + (b[2] ? ' is-peak' : '') + '" style="height:' + hPx + 'px;"></div>' +
        '<span style="font-size:11px;color:var(--sk-text-mute);">' + b[0] + '</span>' +
      '</div>'
    );
  }).join('');

  var moments = (Array.isArray(mData.moments) ? mData.moments : []).filter(function (m) {
    return m.type === 'run' || m.type === 'life' || m.type === 'food';
  });

  var streamHtml = moments.map(function (m) {
    var imgs = Array.isArray(m.images) && m.images.length
      ? '<div class="sk-moment-imgs n-' + Math.min(2, m.images.length) + '">' + m.images.slice(0, 2).map(function (src) {
          return '<a href="' + esc(src) + '" data-fancybox="life"><img src="' + esc(src) + '" alt="生活记录" loading="lazy"></a>';
        }).join('') + '</div>'
      : '';
    return (
      '<article class="sk-moment-card">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">' +
          '<strong style="font-size:14.5px;color:var(--sk-text);">' + esc(m.mood) + ' · ' + esc(m.location || '镇江') + '</strong>' +
          '<span style="font-size:12px;color:var(--sk-text-mute);">' + esc(m.date) + '</span>' +
        '</div>' +
        '<p style="font-size:13.8px;color:var(--sk-text-sub);line-height:1.75;margin:0 0 11px;">' + esc(m.text) + '</p>' +
        imgs +
        (m.link && m.link.url ? '<a href="' + esc(m.link.url) + '" style="font-size:12.5px;font-weight:700;color:var(--sk-primary-text);">↗ ' + esc(m.link.label) + '</a>' : '') +
      '</article>'
    );
  }).join('');

  return (
    '<div class="sekai-life-page" data-sekai-wide="1">' +
      '<div class="sk-life-hero">' +
        '<div>' +
          '<div style="font-size:24px;font-weight:900;">生活与奔跑日记 · Life &amp; Marathon</div>' +
          '<div style="font-size:13px;opacity:0.92;margin-top:4px;">全马 ' + esc(fullPb) + ' · 半马 ' + esc(halfPb) + ' · 10K ' + esc(pb10k) + ' · 5K ' + esc(pb5k) + ' · 骑行 ' + esc(bikeKm) + ' km</div>' +
        '</div>' +
        '<div style="text-align:right;">' +
          '<div style="font-size:30px;font-weight:900;line-height:1;">' + esc(runCum) + ' <span style="font-size:14px;">km</span></div>' +
          '<div style="font-size:12px;opacity:0.92;margin-top:4px;">去年至今累计总跑量 · 2026 已完成 ' + esc(runCur) + ' km (' + pct + '%)</div>' +
        '</div>' +
      '</div>' +

      '<div class="sk-kpi-grid">' +
        '<div class="sk-card"><div style="font-size:12px;color:var(--sk-text-mute);">全程 / 半程马拉松 PB</div><div style="font-size:20px;font-weight:900;color:#0f8a62;margin:3px 0;">' + esc(fullPb) + ' / ' + esc(halfPb) + '</div><div style="font-size:11.5px;color:var(--sk-primary-text);font-weight:600;">5K ' + esc(pb5k) + ' · 10K ' + esc(pb10k) + '</div></div>' +
        '<div class="sk-card"><div style="font-size:12px;color:var(--sk-text-mute);">去年至今累计总跑量</div><div style="font-size:22px;font-weight:900;color:var(--sk-primary-text);margin:3px 0;">' + esc(runCum) + ' km</div><div style="font-size:11.5px;color:var(--sk-text-mute);">2026 跑量 ' + esc(runCur) + ' / ' + esc(runTar) + ' km</div></div>' +
        '<div class="sk-card"><div style="font-size:12px;color:var(--sk-text-mute);">骑行累计里程</div><div style="font-size:22px;font-weight:900;margin:3px 0;">' + esc(bikeKm) + ' km</div><div style="font-size:11.5px;color:var(--sk-text-mute);">最长 ' + esc(bikeMaxKm) + ' km · 最高爬升 ' + esc(bikeMaxElev) + ' m</div></div>' +
        '<div class="sk-card"><div style="font-size:12px;color:var(--sk-text-mute);">408 考研坚持</div><div style="font-size:22px;font-weight:900;color:#4c51cf;margin:3px 0;">' + esc(studyCur) + '%</div><div style="font-size:11.5px;color:var(--sk-text-mute);">数据结构 · OS · 计组 · 计网</div></div>' +
      '</div>' +

      '<div class="sk-card" style="margin-bottom:16px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">' +
          '<div class="sekai-heading" style="margin-bottom:0 !important;">2026 月度跑量趋势（COROS 实测 km）</div>' +
          '<span style="font-size:12px;color:#0f8a62;font-weight:700;">峰值：' + peakMonth + ' 月 ' + peakVal + ' km · <a href="/running/" style="color:var(--sk-primary-text);">查看完整跑步与骑行数据中心 →</a></span>' +
        '</div>' +
        '<div class="sk-run-bars">' + barsHtml + '</div>' +
      '</div>' +

      '<div class="sk-moments-masonry">' + streamHtml + '</div>' +
    '</div>'
  );
});

/* ==========================================================================
   5. after_render:html 全站统一壳层增强（波浪 / 首页 Bento 带 / 分类条 / 日历 / 全宽页脚）
   ========================================================================== */
hexo.extend.filter.register('after_render:html', function (html, data) {
  if (!html || html.indexOf('id="body-wrap"') === -1) return html;

  var mData = loadYaml('moments.yml');
  var sData = loadYaml('status.yml');
  var rData = loadYaml('running.yml');
  var moments = Array.isArray(mData.moments) ? mData.moments : [];
  var latest = moments[0] || { mood: '🏃 夜跑打卡', date: '今天', text: '操场夜跑 10km，保持配速与节奏！' };
  var second = moments[1] || { mood: '🍜 干饭日常', date: '昨天', text: '东苑食堂干饭补给，下午继续 408！' };
  var streak = (mData.stats && mData.stats.streak_days) || 14;
  var runCur = (sData.energy && sData.energy.running && sData.energy.running.current) || 2269;
  var runTar = (sData.energy && sData.energy.running && sData.energy.running.target) || 2500;
  var runCum = (sData.energy && sData.energy.running && sData.energy.running.cumulative) || (rData.summary && rData.summary.cumulative_distance_km) || 2708;
  var runPct = Math.min(100, Math.round(runCur / runTar * 100));
  var studyCur = (sData.energy && sData.energy.study && sData.energy.study.current) || 25;
  var pbs = Array.isArray(rData.pbs) ? rData.pbs : [];
  var halfPb = (pbs.find(function (p) { return String(p.label || '').indexOf('半') !== -1; }) || {}).time || '1:26:57';
  var fullPb = (pbs.find(function (p) { return String(p.label || '').indexOf('全') !== -1; }) || {}).time || '3:05:49';

  var out = html;

  /* A. 为宽幅自定义页面标记 body.is-sekai-wide */
  if (out.indexOf('data-sekai-wide="1"') !== -1) {
    out = out.replace(/<body([^>]*)>/i, function (m, attrs) {
      if (attrs.indexOf('class=') !== -1) {
        return '<body' + attrs.replace(/class="([^"]*)"/, 'class="$1 is-sekai-wide"') + '>';
      }
      return '<body class="is-sekai-wide"' + attrs + '>';
    });
  }

  /* B. 注入一馆七厅 Ambient 氛围溢光背景层与真实站内统计数据（取代旧水波纹） */
  if (out.indexOf('gw-ambient-bg') === -1 && out.indexOf('id="body-wrap"') !== -1) {
    var pDataStats = loadYaml('photos.yml');
    var prDataStats = loadYaml('projects.yml');
    var frDataStats = loadYaml('friends.yml');
    var gwStats = {
      posts: hexo.locals.get('posts').length || 11,
      photos: Array.isArray(pDataStats.photos) ? pDataStats.photos.length : 264,
      projects: Array.isArray(prDataStats.projects) ? prDataStats.projects.length : 6,
      friends: Array.isArray(frDataStats.friends) ? frDataStats.friends.length : 6,
      runCur: runCur,
      runTar: runTar,
      runCum: runCum,
      fullPb: fullPb,
      halfPb: halfPb,
      studyPct: studyCur,
      streak: streak
    };
    var ambientHtml =
      '<div class="gw-ambient-bg" aria-hidden="true">' +
        '<div class="gw-ambient-art" id="gw-ambient-art"></div>' +
        '<div class="gw-ambient-veil"></div>' +
      '</div>' +
      '<script>window.EL_GALLERY_STATS=' + JSON.stringify(gwStats).replace(/</g, '\\u003c') + ';</script>';
    out = out.replace(/(<div[^>]*id="body-wrap"[^>]*>)/, '$1' + ambientHtml);
  }

  /* C. 仅在首页（存在 id="recent-posts"）注入 1360px 4 格顶部 Bento 仪表带 + 分类筛选条 */
  if (out.indexOf('id="recent-posts"') !== -1 && out.indexOf('sekai-top-strip') === -1) {
    var topStrip =
      '<section class="sekai-top-strip" aria-label="EndlessLiu 实时状态速览">' +
        '<a class="sekai-strip-card is-moment" href="/moments/">' +
          '<div class="sekai-strip-head">' +
            '<span class="sekai-pill-solid">🐍 最新每日动态</span>' +
            '<span style="color:var(--sk-primary-text);font-weight:700;">连续 ' + esc(streak) + ' 天 · 全部 ›</span>' +
          '</div>' +
          '<div class="sekai-strip-text">' + esc(latest.mood) + ' · ' + esc(latest.text) + '</div>' +
        '</a>' +
        '<a class="sekai-strip-card" href="/running/">' +
          '<div class="sekai-strip-head"><span style="font-weight:700;">🏃 年度跑量</span><strong style="color:#0f8a62;">' + esc(runCur) + ' / ' + esc(runTar) + ' km</strong></div>' +
          '<div class="sekai-bar-track"><div class="sekai-bar-fill is-run" style="width:' + runPct + '%;"></div></div>' +
          '<div class="sekai-strip-sub">总跑量 ' + esc(runCum) + ' km · 全马 ' + esc(fullPb) + ' · 半马 ' + esc(halfPb) + '</div>' +
        '</a>' +
        '<a class="sekai-strip-card" href="/about/">' +
          '<div class="sekai-strip-head"><span style="font-weight:700;">📚 408 考研进度</span><strong style="color:#4c51cf;">' + esc(studyCur) + '%</strong></div>' +
          '<div class="sekai-bar-track"><div class="sekai-bar-fill is-code" style="width:' + esc(studyCur) + '%;"></div></div>' +
          '<div class="sekai-strip-sub">OS · 数据结构 · 计组 · 计网</div>' +
        '</a>' +
        '<a class="sekai-strip-card" href="/">' +
          '<div style="display:flex;align-items:center;gap:10px;">' +
            '<img src="/img/二次元/5.jpg" alt="回到画廊" style="width:40px;height:40px;border-radius:50%;object-fit:cover;border:2px solid var(--sk-primary-mid);flex-shrink:0;">' +
            '<div style="min-width:0;flex:1;">' +
              '<div style="font-size:13px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">回到画廊 · 主页</div>' +
              '<div style="font-size:11px;color:var(--sk-text-mute);">微光展墙 · 黑胶唱机 · 3D 特展厅</div>' +
            '</div>' +
            '<span style="width:28px;height:28px;border-radius:50%;background:var(--sk-primary-soft);color:var(--sk-primary-text);display:inline-flex;align-items:center;justify-content:center;font-weight:800;">›</span>' +
          '</div>' +
        '</a>' +
      '</section>';

    out = out.replace('<main class="layout"', topStrip + '<main class="layout"');

    var cats = hexo.locals.get('categories').sort('-length').toArray().slice(0, 5);
    var totalPosts = hexo.locals.get('posts').length;
    var catBar =
      '<div class="sekai-cat-bar">' +
        '<div class="sekai-cat-pills">' +
          '<a class="sekai-cat-pill is-active" href="/blog/">全部文章 <span>' + totalPosts + '</span></a>' +
          cats.map(function (c) {
            return '<a class="sekai-cat-pill" href="/' + encodeURI(c.path) + '">' + esc(c.name) + ' <span>' + c.length + '</span></a>';
          }).join('') +
        '</div>' +
        '<a class="sekai-cat-pill" href="/moments/" style="background:var(--sk-primary-soft);color:var(--sk-primary-text) !important;border-color:var(--sk-primary-border);">🐍 去玩贪吃蛇动态 →</a>' +
      '</div>';

    out = out.replace(/(<div[^>]*id="recent-posts"[^>]*>)/, '$1' + catBar);
  }

  /* D. 在有侧边栏的页面注入紧凑交互月历卡（配合等高齐底） */
  if (out.indexOf('class="sticky_layout"') !== -1 && out.indexOf('sekai-cal-card') === -1) {
    var calWidget =
      '<div class="card-widget sekai-cal-card">' +
        '<div class="item-headline"><span id="sekai-cal-title">本月日历</span></div>' +
        '<div class="sekai-cal-grid" id="sekai-cal-grid"></div>' +
      '</div>';
    out = out.replace('<div class="sticky_layout">', '<div class="sticky_layout">' + calWidget);
  }

  /* E. 注入 1360px 全宽 4 列 Bento 页脚 */
  if (out.indexOf('sekai-bento-footer') === -1 && out.indexOf('<footer id="footer"') !== -1) {
    var bentoFooter =
      '<div class="sekai-bento-footer">' +
        '<div class="sekai-bf-grid">' +
          '<div>' +
            '<div style="display:flex;align-items:center;gap:11px;margin-bottom:10px;">' +
              '<img src="/img/avatar.webp" alt="EndlessLiu" style="width:42px;height:42px;border-radius:12px;border:2px solid var(--sk-primary-soft);object-fit:cover;">' +
              '<div>' +
                '<div style="font-size:15.5px;font-weight:900;">EndlessLiu · Code &amp; Life</div>' +
                '<div style="font-size:11.5px;color:var(--sk-primary-text);font-weight:700;">阅己 · 越己 · 悦己</div>' +
              '</div>' +
            '</div>' +
            '<p style="font-size:12.5px;color:var(--sk-text-sub);line-height:1.68;margin:0 0 8px;">记录 CS 本科学习、408 考研攻坚、AI Agent 实践、马拉松奔跑与日常微光。</p>' +
            '<div style="font-size:11.5px;color:var(--sk-text-mute);">📍 江苏省镇江市 · 已平稳运行 <b id="sekai-uptime" style="color:var(--sk-primary-text);">72 天</b></div>' +
          '</div>' +

          '<div>' +
            '<div class="sekai-heading">站内快速导航</div>' +
            '<div class="sekai-bf-nav">' +
              '<a href="/harbor/">› 蓝调海湾 3D</a><a href="/moments/">› 每日动态 <b>NEW</b></a>' +
              '<a href="/blog/">› 博客文章</a><a href="/projects/">› 项目作品集</a>' +
              '<a href="/photos/">› 照片墙画廊</a><a href="/life/">› 生活与奔跑</a>' +
              '<a href="/about/">› 关于 EndlessLiu</a><a href="/guestbook/">› 来客留言簿</a>' +
              '<a href="/friends/">› 友链与邻里</a><a href="/archives/">› 文章归档</a>' +
            '</div>' +
          '</div>' +

          '<div>' +
            '<div class="sekai-heading">最新日常动态</div>' +
            '<a class="sekai-bf-moment" href="/moments/">' +
              '<div style="display:flex;justify-content:space-between;font-size:11px;color:var(--sk-text-mute);margin-bottom:2px;"><b style="color:#0f8a62;">' + esc(latest.mood) + '</b><span>' + esc(String(latest.date || '').slice(5, 16)) + '</span></div>' +
              esc(String(latest.text || '').slice(0, 44)) + '...' +
            '</a>' +
            '<a class="sekai-bf-moment" href="/moments/">' +
              '<div style="display:flex;justify-content:space-between;font-size:11px;color:var(--sk-text-mute);margin-bottom:2px;"><b style="color:var(--sk-primary-text);">' + esc(second.mood) + '</b><span>' + esc(String(second.date || '').slice(5, 16)) + '</span></div>' +
              esc(String(second.text || '').slice(0, 44)) + '...' +
            '</a>' +
          '</div>' +

          '<div>' +
            '<div class="sekai-heading">2026 双维进度与快捷</div>' +
            '<div style="background:var(--sk-card-sub);border:1px solid var(--sk-card-border);border-radius:12px;padding:11px 13px;margin-bottom:10px;">' +
              '<div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:4px;"><span>年度跑量 ' + esc(runCur) + '/' + esc(runTar) + ' km</span><b style="color:#0f8a62;">' + runPct + '%</b></div>' +
              '<div class="sekai-bar-track" style="margin-bottom:8px;"><div class="sekai-bar-fill is-run" style="width:' + runPct + '%;"></div></div>' +
              '<div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:4px;"><span>408 考研一轮</span><b style="color:#4c51cf;">' + esc(studyCur) + '%</b></div>' +
              '<div class="sekai-bar-track"><div class="sekai-bar-fill is-code" style="width:' + esc(studyCur) + '%;"></div></div>' +
            '</div>' +
            '<div style="display:flex;gap:8px;">' +
              '<a class="sk-btn-main" href="/" style="flex:1;height:32px;">🖼️ 回到画廊</a>' +
              '<a class="sk-btn-main" href="#top" id="sekai-backtop" style="flex:1;height:32px;">↑ 回到顶部</a>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="sekai-bf-bottom">' +
          '<div>© 2026 <b>EndlessLiu · Code &amp; Life</b> · endlessliu.github.io · Inspired by <b>Nekro\'s SEKAI</b></div>' +
          '<div style="display:flex;gap:7px;flex-wrap:wrap;">' +
            '<span class="sekai-bf-badge">CC BY-NC-SA 4.0</span>' +
            '<span class="sekai-bf-badge">全马 ' + esc(fullPb) + ' · 半马 ' + esc(halfPb) + '</span>' +
            '<span class="sekai-bf-badge">Hexo + SEKAI 2.0</span>' +
          '</div>' +
        '</div>' +
      '</div>';

    out = out.replace(/(<footer id="footer"[^>]*>)/, '$1' + bentoFooter);
  }

  return out;
});

/* 独立 /status/ 看板页面已按需下线，408 进度与奔跑数据保留在 status.yml 供全站复用 */
