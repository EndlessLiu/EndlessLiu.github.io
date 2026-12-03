/* ==========================================================================
   EndlessLiu · SEKAI 2.0 构建期引擎（Hexo 生成器 + 标签插件 + 统一壳层注入）
   --------------------------------------------------------------------------
   1. 生成 /moments-data.json（供实时 BFS 贪吃蛇画布读取真实动态与文章日期）
   2. 生成 /portal/index.html（00 入口门户页，对标 www.nekro.top）
   3. 生成 /status/index.html（08 实时状态看板，对标 nozoki.nekro.top）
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
   1. 生成 /moments-data.json + /portal/index.html + /status/index.html
   ========================================================================== */
hexo.extend.generator.register('sekai_standalone_and_data', function (locals) {
  var mData = loadYaml('moments.yml');
  var sData = loadYaml('status.yml');
  var pData = loadYaml('photos.yml');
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
  var runCur = (energy.running && energy.running.current) || 620;
  var runTar = (energy.running && energy.running.target) || 1000;
  var studyCur = (energy.study && energy.study.current) || 42;
  var photoCount = Array.isArray(pData.photos) ? pData.photos.length : 264;
  var postCount = locals.posts.length || 11;

  var jsonPayload = {
    streak_days: (mData.stats && mData.stats.streak_days) || 14,
    total_count: (mData.stats && mData.stats.total_count) || moments.length,
    moments_by_date: momentDays,
    posts_by_date: postDates
  };

  return [
    {
      path: 'moments-data.json',
      data: JSON.stringify(jsonPayload)
    },
    {
      path: 'portal/index.html',
      data: buildPortalHtml(runCur, runTar, studyCur, postCount, photoCount)
    },
    {
      path: 'status/index.html',
      data: buildStatusHtml(runCur, runTar, studyCur, postCount, photoCount)
    }
  ];
});

/* ==========================================================================
   2. {% sekai_moments %} 标签插件：贪吃蛇动态画布 + 2 栏零空白动态流
   ========================================================================== */
hexo.extend.tag.register('sekai_moments', function () {
  var mData = loadYaml('moments.yml');
  var sData = loadYaml('status.yml');
  var moments = Array.isArray(mData.moments) ? mData.moments : [];
  var streak = (mData.stats && mData.stats.streak_days) || 14;
  var total = (mData.stats && mData.stats.total_count) || moments.length;
  var runCur = (sData.energy && sData.energy.running && sData.energy.running.current) || 620;
  var runTar = (sData.energy && sData.energy.running && sData.energy.running.target) || 1000;
  var studyCur = (sData.energy && sData.energy.study && sData.energy.study.current) || 42;

  var cardsHtml = moments.map(function (m) {
    var moodCls = m.type === 'run' ? 'mood-run'
      : (m.type === 'study' || m.type === 'code' ? 'mood-study'
      : (m.type === 'food' ? 'mood-food' : 'mood-anime'));

    var metricsHtml = '';
    if (Array.isArray(m.metrics) && m.metrics.length) {
      var isStudy = m.type === 'study' || m.type === 'code';
      metricsHtml = '<div class="sk-chip-row">' + m.metrics.map(function (mt) {
        return '<span class="sk-metric-chip' + (isStudy ? ' is-study' : '') + '">' + esc(mt) + '</span>';
      }).join('') + '</div>';
    }

    var codeHtml = '';
    if (m.code) {
      codeHtml = '<pre style="margin:0 0 11px;padding:11px 13px;border-radius:10px;background:var(--sk-card-sub);border:1px solid var(--sk-card-border);font-size:12px;overflow-x:auto;line-height:1.6;"><code>' + esc(m.code.trim()) + '</code></pre>';
    }

    var imgsHtml = '';
    if (Array.isArray(m.images) && m.images.length) {
      var n = Math.min(3, m.images.length);
      imgsHtml = '<div class="sk-moment-imgs n-' + n + '">' + m.images.map(function (src) {
        return '<a href="' + esc(src) + '" data-fancybox="moments"><img src="' + esc(src) + '" alt="动态配图" loading="lazy"></a>';
      }).join('') + '</div>';
    }

    var linkHtml = '';
    if (m.link && m.link.url) {
      linkHtml = '<div style="margin-bottom:10px;"><a href="' + esc(m.link.url) + '" style="font-size:12px;font-weight:700;color:var(--sk-primary-text);">↗ ' + esc(m.link.label || '查看关联文章') + '</a></div>';
    }

    var reacts = m.reactions || { heart: 3 };
    var reactBtns = Object.keys(reacts).map(function (rk) {
      var emo = REACT_EMOJI[rk] || '❤️';
      return '<button type="button" class="sk-react-btn" data-sk-react="' + esc(m.id + ':' + rk) + '" data-base="' + esc(reacts[rk]) + '">' + emo + ' <span>' + esc(reacts[rk]) + '</span></button>';
    }).join('');

    var tagsStr = Array.isArray(m.tags) ? m.tags.map(function (t) { return '#' + esc(t); }).join(' ') : '';

    return (
      '<article class="sk-moment-card" data-moment-type="' + esc(m.type || 'life') + '" data-moment-date="' + esc(String(m.date || '').slice(0, 10)) + '">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:9px;">' +
          '<div style="display:flex;align-items:center;gap:9px;">' +
            '<img src="/img/avatar.webp" alt="EndlessLiu" style="width:36px;height:36px;border-radius:10px;object-fit:cover;border:1.5px solid var(--sk-primary-soft);">' +
            '<div>' +
              '<div style="font-weight:800;font-size:13.5px;color:var(--sk-text);">EndlessLiu' + (m.pinned ? ' <span style="font-size:11px;color:var(--sk-primary-text);margin-left:4px;">置顶</span>' : '') + '</div>' +
              '<div style="font-size:11.5px;color:var(--sk-text-mute);">' + esc(m.date) + (m.location ? ' · 📍 ' + esc(m.location) : '') + (m.weather ? ' · ' + esc(m.weather) : '') + '</div>' +
            '</div>' +
          '</div>' +
          '<span class="sk-mood-pill ' + moodCls + '" style="padding:3px 10px;border-radius:99px;font-size:11px;font-weight:700;background:var(--sk-primary-soft);color:var(--sk-primary-text);">' + esc(m.mood || '日常') + '</span>' +
        '</div>' +
        '<p style="font-size:13.8px;line-height:1.75;color:var(--sk-text);margin:0 0 11px;">' + esc(m.text) + '</p>' +
        metricsHtml +
        codeHtml +
        imgsHtml +
        linkHtml +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding-top:9px;border-top:1px dashed var(--sk-divider);font-size:11.5px;color:var(--sk-text-mute);">' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;">' + reactBtns + '</div>' +
          '<span style="color:var(--sk-primary-text);font-weight:600;">' + tagsStr + '</span>' +
        '</div>' +
      '</article>'
    );
  }).join('');

  return (
    '<div class="sekai-moments-page" data-sekai-wide="1">' +
      /* 1. 1360px 通栏实时贪吃蛇贡献画布 */
      '<section class="sk-snake-card" aria-label="EndlessSnake 每日动态贪吃蛇贡献画布">' +
        '<div class="sk-snake-head">' +
          '<div>' +
            '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
              '<span style="font-size:20px;font-weight:900;">🐍 EndlessSnake · 每日动态贪吃蛇画布</span>' +
              '<span style="padding:2px 10px;border-radius:99px;background:rgba(244,114,182,0.24);color:#fbcfe8;font-size:11px;font-weight:700;">连续打卡 ' + esc(streak) + ' 天 · 累计 ' + esc(total) + ' 条</span>' +
            '</div>' +
            '<div style="font-size:12.5px;color:rgba(248,239,244,0.78);margin-top:3px;">近 266 天日常轨迹实时生成贪吃蛇地图：小蛇通过 BFS 算法自动寻路吃掉你的夜跑、408 与生活方块，点击右侧按钮可用键盘亲自试玩！</div>' +
          '</div>' +
          '<div class="sk-snake-hud">' +
            '<span class="sk-hud-btn" id="sk-snake-score" style="font-family:monospace;cursor:default;">SCORE 0 · EATEN 0</span>' +
            '<button type="button" class="sk-hud-btn is-auto" id="sk-snake-mode-btn">● 自动寻路中</button>' +
            '<button type="button" class="sk-hud-btn is-play" id="sk-snake-play-btn">🎮 键盘接管试玩</button>' +
            '<button type="button" class="sk-hud-btn" id="sk-snake-reset-btn">↻ 重置</button>' +
          '</div>' +
        '</div>' +
        '<div class="sk-snake-arena">' +
          '<div class="sk-snake-toast" id="sk-snake-toast">' +
            '<span><b style="color:#fde047;">★ 实时巡航</b> · 正在加载 266 天动态轨迹...</span>' +
            '<span style="opacity:0.75;">悬停任意格子可预览当天日常</span>' +
          '</div>' +
          '<canvas class="sk-snake-canvas" id="sekai-snake-canvas" width="1260" height="232"></canvas>' +
          '<div class="sk-mobile-dpad" id="sk-mobile-dpad">' +
            '<button type="button" class="sk-dpad-btn" data-dir="left">←</button>' +
            '<button type="button" class="sk-dpad-btn" data-dir="up">↑</button>' +
            '<button type="button" class="sk-dpad-btn" data-dir="down">↓</button>' +
            '<button type="button" class="sk-dpad-btn" data-dir="right">→</button>' +
          '</div>' +
          '<div class="sk-snake-legend">' +
            '<div style="display:flex;gap:14px;flex-wrap:wrap;">' +
              '<span><i class="sk-lg-dot" style="background:rgba(255,255,255,0.14);"></i>未记录</span>' +
              '<span><i class="sk-lg-dot" style="background:#ee82aa;"></i>日常/干饭</span>' +
              '<span><i class="sk-lg-dot" style="background:#818cf8;"></i>408 学习</span>' +
              '<span><i class="sk-lg-dot" style="background:#34d399;"></i>夜跑打卡</span>' +
              '<span><i class="sk-lg-dot" style="background:linear-gradient(135deg,#f472b6,#fbbf24);"></i>满贯日</span>' +
              '<span><i class="sk-lg-dot" style="background:#fde047;"></i>当前目标</span>' +
            '</div>' +
            '<span>HTML5 Canvas + BFS 广度优先寻路 · 离开视野自动休眠省电</span>' +
          '</div>' +
        '</div>' +
      '</section>' +

      /* 2. 下方 2 栏等高零留白结构（左 272px 速发/筛选/统计 + 右双列瀑布流） */
      '<div class="sk-wide-2col">' +
        '<aside class="sk-wide-left">' +
          '<div class="sk-card" style="border-color:var(--sk-primary-border);">' +
            '<div class="sekai-heading">30 秒速发日常</div>' +
            '<textarea id="sk-composer-text" rows="3" placeholder="此刻在想什么？发一条夜跑配速、食堂干饭或 408 灵感碎片..." style="width:100%;border-radius:10px;border:1px solid var(--sk-divider);background:var(--sk-card-sub);color:var(--sk-text);padding:10px;font-size:12.5px;resize:vertical;margin-bottom:9px;"></textarea>' +
            '<div style="display:flex;gap:6px;margin-bottom:9px;">' +
              '<select id="sk-composer-type" style="flex:1;height:32px;border-radius:8px;border:1px solid var(--sk-divider);background:var(--sk-card-sub);color:var(--sk-text);font-size:12px;padding:0 8px;">' +
                '<option value="run">🏃 夜跑打卡</option>' +
                '<option value="study">📚 408 学习</option>' +
                '<option value="food">🍜 干饭日常</option>' +
                '<option value="code">💻 折腾灵感</option>' +
                '<option value="anime">✨ 二次元随笔</option>' +
                '<option value="life">🌿 生活微光</option>' +
              '</select>' +
              '<button type="button" id="sk-composer-submit" style="padding:0 14px;height:32px;border-radius:8px;border:none;background:var(--sk-primary);color:#fff;font-size:12px;font-weight:700;cursor:pointer;">发布预览</button>' +
            '</div>' +
            '<button type="button" id="sk-composer-copy" style="width:100%;height:30px;border-radius:8px;border:1px solid var(--sk-primary-border);background:var(--sk-primary-soft);color:var(--sk-primary-text);font-size:11.5px;font-weight:700;cursor:pointer;">📋 复制为 moments.yml 片段</button>' +
            '<div id="sk-composer-msg" style="font-size:11px;color:var(--sk-text-mute);margin-top:6px;">本地预览即时可见，复制 YAML 追加即可永久同步至 GitHub。</div>' +
          '</div>' +

          '<div class="sk-card">' +
            '<div class="sekai-heading">分类筛选</div>' +
            '<div id="sk-moment-filters" style="display:flex;flex-direction:column;gap:6px;">' +
              '<button type="button" class="sekai-cat-pill is-active" data-filter="all" style="justify-content:space-between;cursor:pointer;"><span>全部动态</span><span>' + esc(moments.length) + '</span></button>' +
              '<button type="button" class="sekai-cat-pill" data-filter="run" style="justify-content:space-between;cursor:pointer;"><span>🏃 夜跑与马拉松</span></button>' +
              '<button type="button" class="sekai-cat-pill" data-filter="study" style="justify-content:space-between;cursor:pointer;"><span>📚 408 学习打卡</span></button>' +
              '<button type="button" class="sekai-cat-pill" data-filter="food" style="justify-content:space-between;cursor:pointer;"><span>🍜 干饭与校园</span></button>' +
              '<button type="button" class="sekai-cat-pill" data-filter="code" style="justify-content:space-between;cursor:pointer;"><span>💻 折腾与灵感</span></button>' +
              '<button type="button" class="sekai-cat-pill" data-filter="anime" style="justify-content:space-between;cursor:pointer;"><span>✨ 二次元碎片</span></button>' +
              '<button type="button" class="sekai-cat-pill" data-filter="life" style="justify-content:space-between;cursor:pointer;"><span>🌿 生活微光</span></button>' +
            '</div>' +
          '</div>' +

          '<div class="sk-card">' +
            '<div>' +
              '<div class="sekai-heading">2026 双维打卡进度</div>' +
              '<div style="margin-bottom:10px;">' +
                '<div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;"><span>年度跑量</span><b style="color:#0f8a62;">' + esc(runCur) + ' / ' + esc(runTar) + ' km</b></div>' +
                '<div class="sekai-bar-track"><div class="sekai-bar-fill is-run" style="width:' + Math.min(100, Math.round(runCur / runTar * 100)) + '%;"></div></div>' +
              '</div>' +
              '<div style="margin-bottom:14px;">' +
                '<div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;"><span>408 考研一轮</span><b style="color:#4c51cf;">' + esc(studyCur) + '%</b></div>' +
                '<div class="sekai-bar-track"><div class="sekai-bar-fill is-code" style="width:' + esc(studyCur) + '%;"></div></div>' +
              '</div>' +
            '</div>' +
            '<div style="padding-top:12px;border-top:1px dashed var(--sk-divider);font-size:12px;color:var(--sk-text-sub);line-height:1.7;">' +
              '<div class="sekai-heading" style="margin-bottom:8px;">快捷前往</div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:6px;">' +
                '<a class="sekai-cat-pill" href="/life/">🏃 奔跑数据页</a>' +
                '<a class="sekai-cat-pill" href="/photos/">📷 照片墙</a>' +
                '<a class="sekai-cat-pill" href="/status/">🛰 实时状态</a>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</aside>' +

        '<section style="min-width:0;display:flex;flex-direction:column;gap:16px;">' +
          '<div class="sk-moments-masonry" id="sk-moments-grid">' + cardsHtml + '</div>' +
        '</section>' +
      '</div>' +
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
    return '<div class="sk-proj-win" style="padding:0;overflow:hidden;"><img src="/img/hyxhn.jpg" alt="Blog 2.0" style="width:100%;height:78px;object-fit:cover;object-position:center 28%;"><div style="padding:7px 10px;display:flex;justify-content:space-between;align-items:center;"><b>EndlessLiu · SEKAI 2.0</b><span style="padding:1px 7px;border-radius:99px;background:var(--sk-primary-soft);color:var(--sk-primary-text);font-weight:700;">LIVE</span></div></div>';
  }
  if (type === 'run') {
    return '<div class="sk-proj-win"><div style="display:flex;justify-content:space-between;"><b style="color:#0f8a62;">HALF MARATHON PB</b><b style="font-family:monospace;">01:27:34</b></div><div style="display:flex;align-items:flex-end;gap:5px;height:48px;"><span style="flex:1;height:55%;background:var(--sk-primary-soft);border-radius:4px;"></span><span style="flex:1;height:75%;background:var(--sk-primary-mid);border-radius:4px;"></span><span style="flex:1;height:90%;background:var(--sk-primary);border-radius:4px;"></span><span style="flex:1;height:82%;background:#10b981;border-radius:4px;"></span><span style="flex:1;height:96%;background:#10b981;border-radius:4px;"></span></div><div style="font-size:10px;color:var(--sk-text-mute);">COROS 均配 4\'07"/km · 620/1000 km</div></div>';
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
  var runCur = (sData.energy && sData.energy.running && sData.energy.running.current) || 620;
  var runTar = (sData.energy && sData.energy.running && sData.energy.running.target) || 1000;
  var studyCur = (sData.energy && sData.energy.study && sData.energy.study.current) || 42;
  var pct = Math.min(100, Math.round(runCur / runTar * 100));

  var bars = [
    ['5月', 68, false], ['6月', 74, false], ['7月', 82, false], ['8月', 91, false],
    ['9月', 106, true], ['10月', 88, false], ['11月', 65, false], ['12月', 46, false]
  ];
  var barsHtml = bars.map(function (b) {
    return (
      '<div class="sk-run-bar-col">' +
        '<span style="font-size:11px;font-weight:700;color:var(--sk-text-mute);">' + b[1] + '</span>' +
        '<div class="sk-run-bar-pill' + (b[2] ? ' is-peak' : '') + '" style="height:' + Math.round(b[1] * 0.72) + 'px;"></div>' +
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
          '<div style="font-size:13px;opacity:0.92;margin-top:4px;">记录半马 1:27:34 完赛轨迹、夜跑训练与日常成长碎片</div>' +
        '</div>' +
        '<div style="text-align:right;">' +
          '<div style="font-size:30px;font-weight:900;line-height:1;">' + esc(runCur) + ' <span style="font-size:14px;">km</span></div>' +
          '<div style="font-size:12px;opacity:0.92;margin-top:4px;">2026 年度累计跑量 · 已完成 ' + pct + '%</div>' +
        '</div>' +
      '</div>' +

      '<div class="sk-kpi-grid">' +
        '<div class="sk-card"><div style="font-size:12px;color:var(--sk-text-mute);">半程马拉松 PB</div><div style="font-size:22px;font-weight:900;color:#0f8a62;margin:3px 0;">1:27:34</div><div style="font-size:11.5px;color:var(--sk-primary-text);font-weight:600;">2026 南京半马 · 4\'09"/km</div></div>' +
        '<div class="sk-card"><div style="font-size:12px;color:var(--sk-text-mute);">最快单公里配速</div><div style="font-size:22px;font-weight:900;margin:3px 0;">3\'59"</div><div style="font-size:11.5px;color:var(--sk-text-mute);">COROS 实测 · 心率 170</div></div>' +
        '<div class="sk-card"><div style="font-size:12px;color:var(--sk-text-mute);">年度跑量目标</div><div style="font-size:22px;font-weight:900;color:var(--sk-primary-text);margin:3px 0;">' + esc(runCur) + ' km</div><div style="font-size:11.5px;color:var(--sk-text-mute);">目标 ' + esc(runTar) + ' km</div></div>' +
        '<div class="sk-card"><div style="font-size:12px;color:var(--sk-text-mute);">408 考研坚持</div><div style="font-size:22px;font-weight:900;color:#4c51cf;margin:3px 0;">' + esc(studyCur) + '%</div><div style="font-size:11.5px;color:var(--sk-text-mute);">数据结构 · OS · 计组 · 计网</div></div>' +
      '</div>' +

      '<div class="sk-card" style="margin-bottom:16px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">' +
          '<div class="sekai-heading" style="margin-bottom:0 !important;">2026 月度跑量趋势（km）</div>' +
          '<span style="font-size:12px;color:#0f8a62;font-weight:700;">峰值：9 月 106 km（赛前强化期） · <a href="/moments/" style="color:var(--sk-primary-text);">去每日动态看贪吃蛇打卡 →</a></span>' +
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
  var moments = Array.isArray(mData.moments) ? mData.moments : [];
  var latest = moments[0] || { mood: '🏃 夜跑打卡', date: '今天', text: '操场夜跑 10km，保持配速与节奏！' };
  var second = moments[1] || { mood: '🍜 干饭日常', date: '昨天', text: '东苑食堂干饭补给，下午继续 408！' };
  var streak = (mData.stats && mData.stats.streak_days) || 14;
  var runCur = (sData.energy && sData.energy.running && sData.energy.running.current) || 620;
  var runTar = (sData.energy && sData.energy.running && sData.energy.running.target) || 1000;
  var runPct = Math.min(100, Math.round(runCur / runTar * 100));
  var studyCur = (sData.energy && sData.energy.study && sData.energy.study.current) || 42;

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

  /* B. 在 #page-header 底部注入 3 层 SVG 水波纹 */
  if (out.indexOf('sekai-hero-waves') === -1 && out.indexOf('</header>') !== -1) {
    out = out.replace('</header>', WAVE_HTML + '</header>');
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
        '<a class="sekai-strip-card" href="/life/">' +
          '<div class="sekai-strip-head"><span style="font-weight:700;">🏃 年度跑量</span><strong style="color:#0f8a62;">' + esc(runCur) + ' / ' + esc(runTar) + ' km</strong></div>' +
          '<div class="sekai-bar-track"><div class="sekai-bar-fill is-run" style="width:' + runPct + '%;"></div></div>' +
          '<div class="sekai-strip-sub">南京半马 PB 1:27:34 · 点击看曲线</div>' +
        '</a>' +
        '<a class="sekai-strip-card" href="/status/">' +
          '<div class="sekai-strip-head"><span style="font-weight:700;">📚 408 考研进度</span><strong style="color:#4c51cf;">' + esc(studyCur) + '%</strong></div>' +
          '<div class="sekai-bar-track"><div class="sekai-bar-fill is-code" style="width:' + esc(studyCur) + '%;"></div></div>' +
          '<div class="sekai-strip-sub">OS · 数据结构 · 计组 · 计网</div>' +
        '</a>' +
        '<a class="sekai-strip-card" href="/portal/">' +
          '<div style="display:flex;align-items:center;gap:10px;">' +
            '<img src="/img/photos/202.jpg" alt="Portal" style="width:40px;height:40px;border-radius:50%;object-fit:cover;border:2px solid var(--sk-primary-mid);flex-shrink:0;">' +
            '<div style="min-width:0;flex:1;">' +
              '<div style="font-size:13px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">EndlessLiu\'s SEKAI</div>' +
              '<div style="font-size:11px;color:var(--sk-text-mute);">入口门户 · 实时状态 · 音乐</div>' +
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
          '<a class="sekai-cat-pill is-active" href="/">全部文章 <span>' + totalPosts + '</span></a>' +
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
              '<a href="/">› 博客主页</a><a href="/moments/">› 每日动态 <b>NEW</b></a>' +
              '<a href="/archives/">› 文章归档</a><a href="/projects/">› 项目作品集</a>' +
              '<a href="/photos/">› 照片墙画廊</a><a href="/life/">› 生活与奔跑</a>' +
              '<a href="/about/">› 关于 EndlessLiu</a><a href="/status/">› 实时状态看板</a>' +
              '<a href="/friends/">› 友链与邻里</a><a href="/portal/">› 入口门户页</a>' +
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
              '<a class="sk-btn-main" href="/portal/" style="flex:1;height:32px;">🚪 入口门户</a>' +
              '<a class="sk-btn-main" href="#top" id="sekai-backtop" style="flex:1;height:32px;">↑ 回到顶部</a>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="sekai-bf-bottom">' +
          '<div>© 2026 <b>EndlessLiu · Code &amp; Life</b> · endlessliu.github.io · Inspired by <b>Nekro\'s SEKAI</b></div>' +
          '<div style="display:flex;gap:7px;flex-wrap:wrap;">' +
            '<span class="sekai-bf-badge">CC BY-NC-SA 4.0</span>' +
            '<span class="sekai-bf-badge">半马 PB 1:27:34</span>' +
            '<span class="sekai-bf-badge">Hexo + SEKAI 2.0</span>' +
          '</div>' +
        '</div>' +
      '</div>';

    out = out.replace(/(<footer id="footer"[^>]*>)/, '$1' + bentoFooter);
  }

  return out;
});

/* ==========================================================================
   6. 独立全屏页面模板：/portal/ (00 入口门户页) & /status/ (08 实时状态看板)
   ========================================================================== */
function buildPortalHtml(runCur, runTar, studyCur, postCount, photoCount) {
  var runPct = Math.min(100, Math.round(runCur / runTar * 100));
  return '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>EndlessLiu\'s SEKAI · 数字入口门户</title><link rel="icon" href="/img/favicon.ico">' +
    '<style>' +
    '*{box-sizing:border-box;margin:0;padding:0}body{min-height:100vh;background:#141017;color:#f4eef2;font-family:"Microsoft YaHei UI","PingFang SC",system-ui,sans-serif;overflow-x:hidden;position:relative}' +
    '.bg{position:fixed;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.72) saturate(1.08);z-index:0}' +
    '.veil{position:fixed;inset:0;background:radial-gradient(circle at 50% 45%,rgba(20,12,22,.14),rgba(14,9,16,.6));z-index:1}' +
    '.stage{position:relative;z-index:5;max-width:1160px;min-height:calc(100vh - 50px);margin:0 auto;padding:48px 28px 68px;display:grid;grid-template-columns:1fr 1.08fr;gap:48px;align-items:center}' +
    '.glass{background:rgba(16,13,19,.38);backdrop-filter:blur(14px) saturate(140%);-webkit-backdrop-filter:blur(14px) saturate(140%);border:1px solid rgba(255,255,255,.17);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.22)}' +
    '.brand{display:flex;align-items:center;gap:20px;margin-bottom:22px}.brand img{width:104px;height:104px;border-radius:50%;object-fit:cover;border:3px solid rgba(255,255,255,.65);box-shadow:0 8px 28px rgba(224,107,150,.35)}' +
    '.domain{font-size:38px;font-weight:800;letter-spacing:-.02em;line-height:1.1}.domain span{font-size:20px;color:#f7bfd4}' +
    '.tag{margin-top:6px;font-size:13px;color:rgba(255,255,255,.8);letter-spacing:.08em}' +
    '.card-p{padding:18px 20px;margin-bottom:14px}.cap-row{margin-top:9px}.cap-l{display:flex;justify-content:space-between;font-size:12px;color:rgba(255,255,255,.82);margin-bottom:4px}' +
    '.track{height:6px;border-radius:99px;background:rgba(255,255,255,.15);overflow:hidden}.fill{height:100%;border-radius:99px;background:linear-gradient(90deg,#ee82aa,#f6b3cc)}' +
    '.rtop{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:20px}' +
    '.clock{font-family:Consolas,monospace;font-size:34px;font-weight:800;letter-spacing:.06em;text-shadow:0 0 18px rgba(238,130,170,.45);margin:8px 0}' +
    '.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:13px}' +
    '.tile{height:92px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;color:#fff;text-decoration:none;font-weight:700;font-size:15px;transition:transform .18s ease,background .18s ease}' +
    '.tile:hover{transform:translateY(-3px);background:rgba(224,107,150,.36);border-color:rgba(247,191,212,.6)}' +
    '.tile.main{background:rgba(224,107,150,.32);border-color:rgba(247,191,212,.52)}.tile small{font-size:11px;font-weight:500;color:rgba(255,255,255,.74)}' +
    '.foot{position:fixed;left:0;right:0;bottom:0;height:44px;z-index:6;background:rgba(14,10,16,.52);backdrop-filter:blur(14px);border-top:1px solid rgba(255,255,255,.12);display:flex;align-items:center;justify-content:space-between;padding:0 28px;font-size:12px;color:rgba(255,255,255,.78)}' +
    '.social{display:flex;gap:10px;flex-wrap:wrap;padding:12px 16px;align-items:center;justify-content:space-between}.sbtn{padding:6px 12px;border-radius:9px;background:rgba(255,255,255,.12);color:#fff;text-decoration:none;font-size:12px;font-weight:600}.sbtn:hover{background:rgba(238,130,170,.45)}' +
    '@media(max-width:900px){.stage{grid-template-columns:1fr;gap:24px;padding:28px 18px 72px}.rtop{grid-template-columns:1fr}.grid{grid-template-columns:repeat(2,1fr)}.foot{justify-content:center;font-size:11px}.foot .fr{display:none}}' +
    '</style></head><body>' +
    '<img class="bg" src="/img/photos/200.jpg" alt="SEKAI Wallpaper"><div class="veil"></div>' +
    '<main class="stage"><div>' +
      '<div class="brand"><img src="/img/avatar.webp" alt="EndlessLiu"><div><div class="domain">EndlessLiu<span>.sekai</span></div><div class="tag">CODE · MARATHON · PHOTOGRAPHY · LIFE</div></div></div>' +
      '<div class="glass card-p"><div style="color:#f7bfd4;font-weight:800;margin-bottom:6px;">“ 阅己 · 越己 · 悦己</div><div style="font-size:16px;font-weight:700;margin-bottom:4px;">Hello ! 我是 EndlessLiu，雪落山静の普通人。</div><div style="font-size:13px;color:rgba(255,255,255,.78);">CS 本科生 / 408 考研人 / 半马 1:27:34 跑者 · 写代码，也奔跑在夜风里。</div></div>' +
      '<div class="glass card-p"><div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;"><span>⏳ 时光胶囊 · Time Capsule</span><span style="color:#f7bfd4;">年度跑量 ' + runCur + '/' + runTar + ' km</span></div>' +
        '<div class="cap-row"><div class="cap-l"><span>今日已度过</span><span id="p-day">--%</span></div><div class="track"><div class="fill" id="b-day" style="width:50%"></div></div></div>' +
        '<div class="cap-row"><div class="cap-l"><span>今年已度过</span><span id="p-year">--%</span></div><div class="track"><div class="fill" id="b-year" style="width:90%"></div></div></div>' +
        '<div class="cap-row"><div class="cap-l"><span>年度跑量推进</span><span>' + runPct + '%</span></div><div class="track"><div class="fill" style="width:' + runPct + '%;background:linear-gradient(90deg,#34d399,#6366f1)"></div></div></div>' +
      '</div>' +
      '<div class="glass social"><div style="display:flex;gap:8px;flex-wrap:wrap;"><a class="sbtn" href="https://github.com/EndlessLiu" target="_blank" rel="noopener">GitHub</a><a class="sbtn" href="https://space.bilibili.com/474189920" target="_blank" rel="noopener">Bilibili</a><a class="sbtn" href="/about/">关于我</a><a class="sbtn" href="/friends/">友链</a></div><span style="font-size:12px;color:#f7bfd4;">欢迎来到我的数字世界 →</span></div>' +
    '</div><div>' +
      '<div class="rtop">' +
        '<div class="glass card-p" style="margin:0;display:flex;flex-direction:column;justify-content:space-between;min-height:152px;">' +
          '<div id="p-quote" style="font-size:14.5px;font-weight:600;line-height:1.65;">“ 幸福就像是隐藏在电影里的彩蛋，总在不经意间照亮奔跑的夜晚。”</div>' +
          '<div style="display:flex;justify-content:space-between;font-size:12px;color:#f7bfd4;padding-top:10px;border-top:1px solid rgba(255,255,255,.14);margin-top:10px;"><span>—— EndlessLiu</span><span style="cursor:pointer" id="p-next-q">换一句 ↻</span></div>' +
        '</div>' +
        '<div class="glass card-p" style="margin:0;text-align:center;display:flex;flex-direction:column;justify-content:center;min-height:152px;">' +
          '<div id="p-date" style="font-size:12.5px;color:rgba(255,255,255,.82);">--</div>' +
          '<div class="clock" id="p-clock">--:--:--</div>' +
          '<div style="font-size:12px;color:rgba(255,255,255,.78);">📍 江苏镇江 · 408 进度 ' + studyCur + '%</div>' +
        '</div>' +
      '</div>' +
      '<div style="font-size:14.5px;font-weight:800;margin-bottom:12px;">🧭 网站列表 · SEKAI PORTAL</div>' +
      '<div class="grid">' +
        '<a class="glass tile main" href="/"><span>📚 博客主站</span><small>' + postCount + ' 篇文章 · 技术与随笔</small></a>' +
        '<a class="glass tile" href="/moments/"><span>🐍 每日动态</span><small>可玩贪吃蛇日常流</small></a>' +
        '<a class="glass tile" href="/projects/"><span>💻 项目展示</span><small>6 个 CS 与 AI 作品</small></a>' +
        '<a class="glass tile" href="/photos/"><span>📷 照片墙</span><small>' + photoCount + ' 张影像画廊</small></a>' +
        '<a class="glass tile" href="/life/"><span>🏃 生活奔跑</span><small>半马 1:27:34 · ' + runCur + 'km</small></a>' +
        '<a class="glass tile" href="/status/"><span>🛰 实时状态</span><small>Nozoki Bento 看板</small></a>' +
      '</div>' +
    '</div></main>' +
    '<footer class="foot"><div>Copyright © 2026 <b>EndlessLiu - Code &amp; Life</b> · endlessliu.github.io</div><div class="fr">Inspired by Nekro\'s SEKAI · <a href="/" style="color:#f7bfd4;text-decoration:none;">直接进入博客 →</a></div></footer>' +
    '<script>(function(){var qs=["“ 幸福就像是隐藏在电影里的彩蛋，总在不经意间照亮奔跑的夜晚。”","“ 人生和马拉松一样，不能靠想象跑完 42.195 公里，只能一公里一公里地跑。”","“ 把课本里的知识写成代码，把代码做成系统，这就是计算机最迷人的地方。”","“ 休息一下，生命力会重新拥抱你。”"];var qi=0;var qEl=document.getElementById("p-quote");document.getElementById("p-next-q").onclick=function(){qi=(qi+1)%qs.length;qEl.textContent=qs[qi];};function tick(){var n=new Date();var w=["日","一","二","三","四","五","六"][n.getDay()];var pad=function(x){return String(x).padStart(2,"0");};document.getElementById("p-date").textContent=n.getFullYear()+" 年 "+pad(n.getMonth()+1)+" 月 "+pad(n.getDate())+" 日 · 星期"+w;document.getElementById("p-clock").textContent=pad(n.getHours())+":"+pad(n.getMinutes())+":"+pad(n.getSeconds());var dp=((n.getHours()*3600+n.getMinutes()*60+n.getSeconds())/86400*100).toFixed(1);document.getElementById("p-day").textContent=dp+"%";document.getElementById("b-day").style.width=dp+"%";var s=new Date(n.getFullYear(),0,1),e=new Date(n.getFullYear()+1,0,1);var yp=((n-s)/(e-s)*100).toFixed(1);document.getElementById("p-year").textContent=yp+"%";document.getElementById("b-year").style.width=yp+"%";}tick();setInterval(tick,1000);})();</script>' +
    '</body></html>';
}

function buildStatusHtml(runCur, runTar, studyCur, postCount, photoCount) {
  var runPct = Math.min(100, Math.round(runCur / runTar * 100));
  var upBars = new Array(16).fill('<i></i>').join('');
  return '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>EndlessLiu · 实时状态看板 (Nozoki)</title><link rel="icon" href="/img/favicon.ico">' +
    '<style>' +
    '*{box-sizing:border-box;margin:0;padding:0}body{min-height:100vh;background:#1a1621;color:#261f25;font-family:"Microsoft YaHei UI","PingFang SC",system-ui,sans-serif;overflow-x:hidden}' +
    '.bg{position:fixed;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 28%;z-index:0}' +
    '.veil{position:fixed;inset:0;background:linear-gradient(to bottom,rgba(16,14,24,.16),rgba(16,14,24,.46));z-index:1}' +
    '.top{position:relative;z-index:5;max-width:1380px;margin:0 auto;padding:20px 24px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}' +
    '.pill{display:inline-flex;align-items:center;gap:10px;padding:7px 16px 7px 9px;border-radius:99px;background:rgba(255,255,255,.82);backdrop-filter:blur(18px);font-weight:800;font-size:13.5px;box-shadow:0 4px 16px rgba(0,0,0,.12)}' +
    '.pill img{width:26px;height:26px;border-radius:50%;object-fit:cover}.navbtn{padding:8px 14px;border-radius:99px;background:rgba(255,255,255,.82);backdrop-filter:blur(16px);color:#261f25;text-decoration:none;font-size:12.5px;font-weight:700}' +
    '.bento{position:relative;z-index:5;max-width:1380px;margin:64px auto 32px;padding:0 24px;display:grid;grid-template-columns:repeat(4,1fr);gap:16px}' +
    '.card{background:rgba(255,255,255,.78);backdrop-filter:blur(22px) saturate(160%);-webkit-backdrop-filter:blur(22px) saturate(160%);border:1px solid rgba(255,255,255,.68);border-radius:20px;padding:18px 20px;min-height:224px;box-shadow:0 10px 30px rgba(18,12,24,.18);display:flex;flex-direction:column;justify-content:space-between}' +
    '.hd{display:flex;justify-content:space-between;align-items:center;font-size:14px;font-weight:800;margin-bottom:8px}' +
    '.rings{display:flex;justify-content:space-around;align-items:center;margin:6px 0}' +
    '.ring{width:92px;height:92px;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:900;margin:0 auto 6px}' +
    '.r-run{background:radial-gradient(closest-side,rgba(255,255,255,.94) 76%,transparent 77%),conic-gradient(#10b981 0% ' + runPct + '%,rgba(16,185,129,.16) ' + runPct + '% 100%)}' +
    '.r-code{background:radial-gradient(closest-side,rgba(255,255,255,.94) 76%,transparent 77%),conic-gradient(#6366f1 0% ' + studyCur + '%,rgba(99,102,241,.16) ' + studyCur + '% 100%)}' +
    '.devg{display:grid;grid-template-columns:1fr 1fr;gap:9px}.devi{background:rgba(255,255,255,.55);border-radius:12px;padding:9px 10px;font-size:11.5px}' +
    '.tr{height:7px;border-radius:99px;background:rgba(45,35,40,.08);overflow:hidden}.fl{height:100%;border-radius:99px}' +
    '.up{display:grid;grid-template-columns:repeat(16,1fr);gap:2px;margin-top:3px}.up i{height:7px;border-radius:2px;background:#10b981;display:block}' +
    '.q2{display:grid;grid-template-columns:1fr 1fr;gap:12px}.qt{background:rgba(255,255,255,.8);backdrop-filter:blur(20px);border:1px solid rgba(255,255,255,.7);border-radius:18px;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:800;color:#2d2328;text-decoration:none;min-height:104px;transition:transform .16s ease}.qt:hover{transform:translateY(-2px);background:#fff}' +
    '@media(max-width:1100px){.bento{grid-template-columns:repeat(2,1fr);margin-top:20px}}@media(max-width:640px){.bento{grid-template-columns:1fr}}' +
    '</style></head><body>' +
    '<img class="bg" src="/img/photos/227.jpg" alt="Status BG"><div class="veil"></div>' +
    '<header class="top"><div class="pill"><img src="/img/avatar.webp" alt="Avatar"><span>EndlessLiu · 实时状态看板</span><span style="padding:2px 8px;border-radius:99px;background:#e7f8f2;color:#0f8a62;font-size:11px;">● 在线</span></div><div style="display:flex;gap:8px;"><a class="navbtn" href="/">← 返回博客</a><a class="navbtn" href="/moments/">🐍 每日动态</a><a class="navbtn" href="/portal/">🚪 门户页</a></div></header>' +
    '<main class="bento">' +
      '<div class="card"><div class="hd"><span>✦ 2026 双维年度目标</span><span style="font-size:11px;color:#b3446f;">LIVE</span></div><div class="rings"><div style="text-align:center"><div class="ring r-run"><span style="font-size:18px;color:#0f8a62;">' + runPct + '%</span><span style="font-size:10px;color:#5c4e55;">' + runCur + ' km</span></div><div style="font-size:11.5px;font-weight:700;">年度跑量</div></div><div style="text-align:center"><div class="ring r-code"><span style="font-size:18px;color:#4c51cf;">' + studyCur + '%</span><span style="font-size:10px;color:#5c4e55;">408</span></div><div style="font-size:11.5px;font-weight:700;">考研一轮</div></div></div><div style="font-size:11px;color:#6d5f66;text-align:center;">半马 PB 1:27:34 · 距离目标还差 ' + Math.max(0, runTar - runCur) + ' km</div></div>' +
      '<div class="card"><div class="hd"><span>💻 我的设备矩阵</span><span style="font-size:11px;color:#0f8a62;">4 台</span></div><div class="devg"><div class="devi"><b>Windows 11 PC</b><div style="color:#0f8a62;font-weight:700;">● 编码中</div><div style="color:#6d5f66;">电源供电</div></div><div class="devi"><b>COROS 跑表</b><div style="color:#b3446f;font-weight:700;">● 10.2 km</div><div style="color:#6d5f66;">均配 4\'18"</div></div><div class="devi"><b>主力手机</b><div style="color:#4c51cf;font-weight:700;">● 音乐/动态</div><div style="color:#6d5f66;">镇江 Wi-Fi</div></div><div class="devi"><b>iPad 考研板</b><div style="color:#6d5f66;font-weight:700;">○ 408 PDF</div><div style="color:#6d5f66;">图书馆常驻</div></div></div></div>' +
      '<div class="card"><div class="hd"><span>📚 408 四科雷达</span><span style="font-size:11px;color:#4c51cf;">稳步推进</span></div><div style="display:flex;flex-direction:column;gap:9px;font-size:12px;">' +
        '<div><div style="display:flex;justify-content:space-between;margin-bottom:3px;"><b>数据结构</b><span>68%</span></div><div class="tr"><div class="fl" style="width:68%;background:#6366f1"></div></div></div>' +
        '<div><div style="display:flex;justify-content:space-between;margin-bottom:3px;"><b>操作系统</b><span>55%</span></div><div class="tr"><div class="fl" style="width:55%;background:#e06b96"></div></div></div>' +
        '<div><div style="display:flex;justify-content:space-between;margin-bottom:3px;"><b>计算机组成原理</b><span>32%</span></div><div class="tr"><div class="fl" style="width:32%;background:#f59e0b"></div></div></div>' +
        '<div><div style="display:flex;justify-content:space-between;margin-bottom:3px;"><b>计算机网络</b><span>28%</span></div><div class="tr"><div class="fl" style="width:28%;background:#10b981"></div></div></div>' +
      '</div></div>' +
      '<div class="card"><div class="hd"><span>🤖 AI Agent 状态</span><span style="font-size:11px;color:#0f8a62;">● Gateway UP</span></div><div style="background:rgba(255,255,255,.58);border-radius:12px;padding:12px;font-size:12px;line-height:1.7;"><b>OpenClaw Local Node</b><br>模型：Claude / DeepSeek<br>博客文章：' + postCount + ' 篇 · 照片：' + photoCount + ' 张</div><div style="display:flex;justify-content:space-between;font-size:11.5px;color:#6d5f66;"><span>SEKAI 2.0 稳定运行</span><b style="color:#0f8a62;">100%</b></div></div>' +
      '<div class="card"><div class="hd"><span>⏱ 此刻在干嘛</span><span style="padding:2px 8px;border-radius:99px;background:rgba(224,107,150,.16);color:#b3446f;font-size:11px;">实时作息</span></div><div><div id="st-phase" style="font-size:22px;font-weight:900;">图书馆学习</div><div style="font-size:11.5px;color:#6d5f66;margin-top:2px;">距离下一时段切换还剩</div><div id="st-left" style="font-family:Consolas,monospace;font-size:28px;font-weight:900;margin:4px 0;">--:--:--</div></div><div><div class="tr"><div id="st-bar" class="fl" style="width:50%;background:#10b981"></div></div><div style="display:flex;justify-content:space-between;font-size:10.5px;color:#6d5f66;margin-top:4px;"><span>08:30 图书馆</span><span>20:00 夜跑</span><span>22:30 博客</span></div></div></div>' +
      '<div class="card"><div class="hd"><span>♫ 最近在听与在追</span><span style="font-size:11px;color:#b3446f;">单曲循环</span></div><div style="display:flex;align-items:center;gap:12px;background:rgba(255,255,255,.6);padding:10px;border-radius:12px;"><img src="/img/photos/202.jpg" style="width:46px;height:46px;border-radius:10px;object-fit:cover;"><div><div style="font-size:13px;font-weight:800;">スパークル (Sparkle)</div><div style="font-size:11px;color:#6d5f66;">RADWIMPS · 你的名字。</div></div></div><div style="font-size:12px;color:#5c4e55;line-height:1.6;"><b>近期重温：</b>《葬送的芙莉莲》·《紫罗兰永恒花园》</div></div>' +
      '<div class="card"><div class="hd"><span>🛰 站点服务监控</span><span style="font-size:11px;color:#0f8a62;">全部正常</span></div><div style="display:flex;flex-direction:column;gap:7px;font-size:11.5px;">' +
        '<div><div style="display:flex;justify-content:space-between;"><b>● EndlessLiu Blog</b><span>42 ms</span></div><div class="up">' + upBars + '</div></div>' +
        '<div><div style="display:flex;justify-content:space-between;"><b>● GitHub Pages</b><span>36 ms</span></div><div class="up">' + upBars + '</div></div>' +
        '<div><div style="display:flex;justify-content:space-between;"><b>● Photo Gallery</b><span>48 ms</span></div><div class="up">' + upBars + '</div></div>' +
      '</div></div>' +
      '<div class="q2"><a class="qt" href="/">📚 博客</a><a class="qt" href="/moments/">🐍 动态</a><a class="qt" href="/projects/">💻 项目</a><a class="qt" href="/photos/">📷 照片墙</a></div>' +
    '</main>' +
    '<script>(function(){var slots=[[0,8,"🌙 休息充电"],[8,12,"📚 上午图书馆 · 408"],[12,14,"🍜 东苑干饭 & 午休"],[14,19,"💻 专业课 & 写代码"],[19,21,"🏃 操场夜跑训练"],[21,24,"✨ 博客折腾 & 复盘"]];function tick(){var n=new Date(),h=n.getHours(),m=n.getMinutes(),s=n.getSeconds();var cur=slots.find(function(x){return h>=x[0]&&h<x[1];})||slots[0];var total=(cur[1]-cur[0])*3600,el=(h-cur[0])*3600+m*60+s,left=Math.max(0,total-el);var pad=function(v){return String(v).padStart(2,"0");};document.getElementById("st-phase").textContent=cur[2];document.getElementById("st-left").textContent=pad(Math.floor(left/3600))+":"+pad(Math.floor(left%3600/60))+":"+pad(left%60);document.getElementById("st-bar").style.width=Math.round(el/total*100)+"%";}tick();setInterval(tick,1000);})();</script>' +
    '</body></html>';
}
