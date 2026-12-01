/* ==========================================================================
   EndlessLoop · 主页 Explore · 探索区域（构建期生成）
   --------------------------------------------------------------------------
   从 Hexo 真实数据读取分类 / 标签（含文章数量），在主页 #recent-posts 之前
   注入「Explore · 探索」区域。以后新增文章 / 分类 / 标签会自动更新，无需改代码。

   分类图标 / 描述是「设计映射」（按分类名匹配），新分类走兜底图标；
   文章数量、标签数量、跳转链接全部来自 Hexo 真实数据。
   ========================================================================== */

'use strict';

var CATEGORY_META = {
  'CS / 计算机': { icon: 'monitor', desc: '408、数据结构、操作系统、计算机网络、C++' },
  '学习': { icon: 'graduation', desc: '考研、笔记与方法' },
  '技术': { icon: 'wrench', desc: '折腾、踩坑与成长记录' },
  '数据库': { icon: 'database', desc: '' },
  '操作系统': { icon: 'cpu', desc: '' },
  '网络': { icon: 'network', desc: '' },
  '编程': { icon: 'code', desc: '' },
  'AI': { icon: 'neural', desc: '' },
  'AI / Agent': { icon: 'bot', desc: 'Claude、Agent 与智能体' },
  '跑步': { icon: 'activity', desc: '马拉松与夜跑' },
  '生活': { icon: 'camera', desc: '生活的碎片与彩蛋' },
  '随笔': { icon: 'feather', desc: '记录与思考' },
  '二次元': { icon: 'sparkle', desc: '番剧、插画与手办' }
};

/* --------------------------------------------------------------------------
   分类图标：统一「线性 + 渐变描边」的 SVG（Feather/Lucide 风格，24×24 viewBox）。
   每个图标只是纯描边 body，渐变描边 / 唯一 id / 尺寸由 svgIcon() 统一注入，
   保证所有分类观感一致（同样粗细、同样的渐变走向、同样的圆角线帽）。
   色相跟随整站 --accent-hue：中饱和度 + 中亮度，压在白色玻璃卡片上也看得清。
   -------------------------------------------------------------------------- */
var ICON_SVG = {
  // 计算机 / 显示器
  monitor: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  // 学习 / 学士帽
  graduation: '<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12.5V17c3.3 2 8.7 2 12 0v-4.5"/>',
  // 技术 / 扳手（折腾、踩坑、工具）
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  // 数据库 / 圆柱
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/>',
  // 操作系统 / 芯片
  cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v2M15 2v2M9 20v2M15 20v2M2 9h2M2 15h2M20 9h2M20 15h2"/>',
  // 网络 / 节点
  network: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="M12 7.5L6 15.5M12 7.5L18 15.5"/>',
  // 编程 / 代码括号
  code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
  // AI / 神经网络（多输入汇聚单节点）
  neural: '<circle cx="5" cy="5" r="2"/><circle cx="5" cy="12" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="18" cy="12" r="2.5"/><path d="M7 5l9 5.5M7 12h9M7 19l9-5.5"/>',
  // AI Agent / 机器人
  bot: '<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M12 8V4M8 4h8"/><circle cx="9" cy="13" r="1"/><circle cx="15" cy="13" r="1"/>',
  // 跑步 / 活力曲线
  activity: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
  // 生活 / 相机
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  // 随笔 / 羽毛笔
  feather: '<path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><path d="M16 8L2 22"/><path d="M17.5 15H9"/>',
  // 二次元 / 星芒
  sparkle: '<path d="M12 3l1.9 5.8L20 10l-6.1 1.2L12 17l-1.9-5.8L4 10l6.1-1.2z"/><path d="M19 15l.7 2.1L22 18l-2.3.9L19 21l-.7-2.1L16 18l2.3-.9z"/>',
  // 兜底 / 立方盒（中性，刻意不用文件夹，避免回到旧观感）
  box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.3 7l8.7 5 8.7-5M12 22V12"/>'
};

/* 把单个图标的 body 包成带「唯一渐变描边」的内联 SVG。
   idx 用渲染序号，保证页面上每个 <linearGradient> 的 id 不重复。 */
function svgIcon(name, idx) {
  var body = ICON_SVG[name] || ICON_SVG.box;
  var id = 'el-ic-g-' + idx;
  return (
    '<svg class="el-explore-cat__svg" viewBox="0 0 24 24" fill="none" ' +
    'stroke="url(#' + id + ')" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<defs><linearGradient id="' + id + '" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">' +
    '<stop offset="0" style="stop-color:hsl(var(--accent-hue), 50%, 64%)"/>' +
    '<stop offset="0.5" style="stop-color:hsl(calc(var(--accent-hue) - 37), 44%, 60%)"/>' +
    '<stop offset="1" style="stop-color:hsl(calc(var(--accent-hue) - 74), 48%, 58%)"/>' +
    '</linearGradient></defs>' +
    body +
    '</svg>'
  );
}

function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function urlFor(path) {
  var fn = hexo.extend.helper.get('url_for');
  return fn ? fn.call(hexo, path) : (hexo.config.root + path);
}

function buildExplore() {
  var cats = hexo.locals.get('categories');
  var tags = hexo.locals.get('tags');
  var catList = cats && cats.toArray ? cats.toArray() : [];
  var tagList = tags && tags.toArray ? tags.toArray() : [];

  /* ---- 分类卡片 ---- */
  var catHtml = '';
  catList.forEach(function (c, i) {
    var name = c.name;
    var meta = CATEGORY_META[name] || { icon: 'box', desc: '' };
    var count = c.length || 0;
    catHtml +=
      '<a class="el-explore-cat" href="' + esc(urlFor(c.path)) + '">' +
      '<span class="el-explore-cat__icon" aria-hidden="true">' + svgIcon(meta.icon, i) + '</span>' +
      '<span class="el-explore-cat__body">' +
      '<span class="el-explore-cat__name">' + esc(name) + '</span>' +
      '<span class="el-explore-cat__count">' + count + ' Articles</span>' +
      (meta.desc ? '<span class="el-explore-cat__desc">' + esc(meta.desc) + '</span>' : '') +
      '</span>' +
      '<span class="el-explore-cat__go" aria-hidden="true">Explore →</span>' +
      '</a>';
  });

  /* ---- 热门标签（按数量降序，字号相近、不悬殊） ---- */
  var sorted = tagList.slice().sort(function (a, b) {
    return (b.length || 0) - (a.length || 0);
  });
  var maxCount = sorted.length ? (sorted[0].length || 0) : 1;
  var minCount = sorted.length ? (sorted[sorted.length - 1].length || 0) : 1;
  var tagHtml = '';
  sorted.forEach(function (t) {
    var count = t.length || 0;
    var ratio = maxCount > minCount ? (count - minCount) / (maxCount - minCount) : 0;
    var size = 0.82 + ratio * 0.34; // 0.82em ~ 1.16em，相近不悬殊
    tagHtml +=
      '<a class="el-explore-tag" href="' + esc(urlFor(t.path)) + '" style="font-size:' + size.toFixed(2) + 'em">' +
      '<span class="el-explore-tag__name">#' + esc(t.name) + '</span>' +
      '<span class="el-explore-tag__count">' + count + '</span>' +
      '</a>';
  });

  return (
    '<section class="el-explore" id="el-explore">' +
    '<header class="el-explore__head">' +
    '<span class="el-explore__en">Explore · 探索</span>' +
    '<p class="el-explore__slogan">走进不同的世界，发现更大的自己</p>' +
    '</header>' +
    '<div class="el-explore__section">' +
    '<h2 class="el-explore__sub"><span class="el-explore__sub-en">Categories</span>分类</h2>' +
    '<div class="el-explore__cats">' + catHtml + '</div>' +
    '</div>' +
    '<div class="el-explore__section">' +
    '<h2 class="el-explore__sub"><span class="el-explore__sub-en">Tags</span>热门标签</h2>' +
    '<div class="el-explore__tags">' + tagHtml + '</div>' +
    '</div>' +
    '</section>'
  );
}

hexo.extend.filter.register('after_render:html', function (str) {
  // 只在主页注入（主页有 id="recent-posts"）
  // 必须注入到 #recent-posts 内部、.recent-post-items 之前，不能作为 #content-inner 的
  // 第三个 flex 子项，否则会把左侧 #aside-content 挤压变窄。
  if (str.indexOf('id="recent-posts"') === -1) return str;
  if (str.indexOf('class="recent-post-items"') !== -1) {
    return str.replace(/(<div[^>]*class="recent-post-items"[^>]*>)/, buildExplore() + '$1');
  }
  return str.replace(/(<div[^>]*id="recent-posts"[^>]*>)/, '$1' + buildExplore());
});
