/* ==========================================================================
   EndlessLoop · 个人状态数据注入 + 「番剧 / 灵感档案」书架标签插件
   --------------------------------------------------------------------------
   数据源：source/_data/status.yml
     1. after_render:html —— 仅在首页注入 window.EL_STATUS（供 dashboard.js 渲染双维能量环）；
     2. {% shelf %} 标签插件 —— 在 /about/ 页面渲染「番剧 / 灵感档案」精致玻璃书架。
   ========================================================================== */

'use strict';

var fs = require('fs');
var path = require('path');
var yaml = require('js-yaml');

function loadStatus() {
  var file = path.join(hexo.base_dir, 'source', '_data', 'status.yml');
  try {
    var raw = fs.readFileSync(file, 'utf8');
    return yaml.load(raw) || {};
  } catch (err) {
    hexo.log.warn('[status-data] 读取 status.yml 失败：' + err.message);
    return {};
  }
}

function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderStars(n) {
  var rating = Math.max(1, Math.min(5, parseInt(n, 10) || 5));
  var out = '';
  for (var i = 0; i < 5; i++) {
    out += '<span class="el-shelf-card__star' + (i < rating ? ' is-on' : '') + '">★</span>';
  }
  return out;
}

/* 1. 首页注入 window.EL_STATUS（供 dashboard.js 渲染「跑步 × 代码」双维能量环） */
hexo.extend.filter.register('after_render:html', function (str) {
  if (str.indexOf('id="recent-posts"') === -1) return str;
  var data = loadStatus();
  var energy = data.energy || null;
  if (!energy) return str;
  var safeJson = JSON.stringify(energy).replace(/</g, '\\u003c');
  var tag = '<script>window.EL_STATUS=' + safeJson + ';</script>';
  if (str.indexOf('</head>') !== -1) {
    return str.replace('</head>', tag + '</head>');
  }
  return str;
});

/* 2. {% shelf %} 标签插件：在关于页渲染「番剧 / 灵感档案」精致玻璃书架 */
hexo.extend.tag.register('shelf', function () {
  var data = loadStatus();
  var items = Array.isArray(data.shelf) ? data.shelf : [];
  if (!items.length) return '';

  var cards = '';
  items.forEach(function (it, idx) {
    var accent = it.accent || '#9d8cff';
    var num = ('0' + (idx + 1)).slice(-2);
    cards +=
      '<article class="el-shelf-card" style="--shelf-accent:' + esc(accent) + '">' +
      '<div class="el-shelf-card__top">' +
      '<span class="el-shelf-card__num">' + num + '</span>' +
      '<span class="el-shelf-card__type">' + esc(it.type || '收藏') + '</span>' +
      '<span class="el-shelf-card__stars" aria-label="评分 ' + esc(it.rating || 5) + ' 星">' + renderStars(it.rating) + '</span>' +
      '</div>' +
      '<h3 class="el-shelf-card__title">' + esc(it.title) + '</h3>' +
      (it.tag ? '<span class="el-shelf-card__tag">' + esc(it.tag) + '</span>' : '') +
      (it.note ? '<p class="el-shelf-card__note">' + esc(it.note) + '</p>' : '') +
      '</article>';
  });

  return (
    '<section class="el-shelf" id="el-shelf" aria-label="番剧与灵感档案">' +
    '<div class="el-shelf__head">' +
    '<span class="el-shelf__label">ANIME &amp; INSPIRATION ARCHIVE</span>' +
    '<span class="el-shelf__label-zh">番剧与灵感档案</span>' +
    '<span class="el-shelf__head-line" aria-hidden="true"></span>' +
    '</div>' +
    '<div class="el-shelf__grid">' + cards + '</div>' +
    '</section>'
  );
});
