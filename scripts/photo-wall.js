/* ==========================================================================
   EndlessLoop · 照片墙标签插件（Bento Grid 摄影画廊版）
   --------------------------------------------------------------------------
   在页面里写 {% photowall %} 展开成两级结构：

     1. 分类首页（.photo-wall__index）—— 6 张分类大卡片，不规则 Bento Grid：
        一张整行 hero + 五张两列、大小不一的卡片。每张卡片用该分类第一张
        照片做背景，叠加半透明深色毛玻璃信息框（英文分类名 / 中文大标题 /
        照片数量）。

     2. 画廊视图（.photo-wall__gallery）—— 默认隐藏，点卡片后显示该分类的
        照片（不规则 masonry 网格）+ 返回按钮。灯箱由 source/js/photo-wall.js
        在「当前分类」内驱动。

   数据源：source/_data/photos.yml（photos 列表，每项 src / category / caption）。
   分类、英文名、卡片尺寸档位都在 CATEGORY_META 里定义。

   为什么是标签插件而不是 generator：
   - 页面仍是普通 markdown 页（front-matter 的 title/aside/comments 照常生效）；
   - 数据用 js-yaml 直接读文件，不依赖 hexo.locals 的加载时序。
   ========================================================================== */

'use strict';

var fs = require('fs');
var path = require('path');
var yaml = require('js-yaml');

/* 分类元信息。顺序即 bento 布局顺序；size 决定卡片尺寸档位（对应 CSS 里的
   .photo-wall__card--{size} 的 grid-row span）。英文名是小字距的大写标签。 */
var CATEGORY_META = [
  { zh: '旅行 & 风景', en: 'TRAVEL', size: 'hero' },
  { zh: '运动 & 马拉松', en: 'MARATHON', size: 'tall' },
  { zh: '随手拍', en: 'SNAPSHOTS', size: 'tall' },
  { zh: '二次元', en: 'ANIME', size: 'med' },
  { zh: '美食', en: 'FOOD', size: 'med' },
  { zh: '个人生活', en: 'LIFE', size: 'wide' }
];

function loadPhotos() {
  var file = path.join(hexo.base_dir, 'source', '_data', 'photos.yml');
  try {
    var raw = fs.readFileSync(file, 'utf8');
    var data = yaml.load(raw) || {};
    return Array.isArray(data.photos) ? data.photos : [];
  } catch (err) {
    hexo.log.warn('[photo-wall] 读取 photos.yml 失败：' + err.message);
    return [];
  }
}

// HTML 转义：src/category/caption 都可能含特殊字符，拼进属性前必须转义。
function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

hexo.extend.tag.register('photowall', function () {
  var photos = loadPhotos();

  // 按分类分组（只收 CATEGORY_META 里登记的分类，数据里出现陌生分类则忽略）。
  var groups = {};
  CATEGORY_META.forEach(function (m) {
    groups[m.zh] = [];
  });
  photos.forEach(function (p) {
    if (Object.prototype.hasOwnProperty.call(groups, p.category)) {
      groups[p.category].push(p);
    }
  });

  /* ---- 分类首页：Bento Grid ---- */
  var cards = '';
  CATEGORY_META.forEach(function (m) {
    var list = groups[m.zh] || [];
    var cover = list.length ? list[0].src : '';
    cards +=
      '<button class="photo-wall__card photo-wall__card--' + m.size + '" type="button"' +
      ' data-pw-open="' + esc(m.zh) + '">' +
      (cover
        ? '<img class="photo-wall__card-img" src="' + esc(cover) + '" alt="' + esc(m.zh) + '" loading="lazy" decoding="async">'
        : '') +
      '<span class="photo-wall__card-info">' +
      '<span class="photo-wall__card-en">' + esc(m.en) + '</span>' +
      '<span class="photo-wall__card-zh">' + esc(m.zh) + '</span>' +
      '<span class="photo-wall__card-count">' + list.length + ' 张 <span class="photo-wall__card-arrow" aria-hidden="true">↗</span></span>' +
      '</span>' +
      '</button>';
  });

  /* ---- 画廊视图：按分类存为轻量 JSON，进入分类后分批 24 张渲染，避免首屏并发 269 张 <img> ---- */
  var payload = {};
  CATEGORY_META.forEach(function (m) {
    payload[m.zh] = (groups[m.zh] || []).map(function (p) {
      return {
        src: p.src || '',
        caption: p.caption || ''
      };
    });
  });

  var jsonSafe = JSON.stringify(payload).replace(/</g, '\\u003c');

  var empty = photos.length
    ? ''
    : '<p class="photo-wall__empty">还没有照片，去 source/_data/photos.yml 里添加吧。</p>';

  return (
    '<div class="photo-wall" id="photo-wall">' +
    '<div class="photo-wall__index">' +
    '<div class="photo-wall__bento">' + cards + '</div>' +
    '</div>' +
    '<div class="photo-wall__gallery" hidden>' +
    '<header class="photo-wall__gallery-head">' +
    '<button class="photo-wall__gallery-back" type="button" aria-label="返回全部分类"><span aria-hidden="true">←</span> 全部分类</button>' +
    '<h2 class="photo-wall__gallery-title"></h2>' +
    '<span class="photo-wall__gallery-stat"></span>' +
    '</header>' +
    '<div class="photo-wall__gallery-body">' +
    '<div class="photo-wall__masonry" data-pw-grid></div>' +
    '<div class="photo-wall__more-wrap" hidden>' +
    '<button class="photo-wall__more-btn" type="button">加载更多照片</button>' +
    '</div>' +
    '<div class="photo-wall__sentinel" aria-hidden="true"></div>' +
    '</div>' +
    '</div>' +
    '<script type="application/json" id="el-photo-data">' + jsonSafe + '</script>' +
    empty +
    '</div>'
  );
});
