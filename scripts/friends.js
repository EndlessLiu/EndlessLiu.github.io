/* ==========================================================================
   EndlessLoop · 友链标签插件
   --------------------------------------------------------------------------
   在页面里写 {% friends %} 即可展开成完整友链页：
     - 标题区（FRIENDS / 天涯若比邻）
     - 友链卡片网格（普通卡 + featured 横向大卡）
     - 友邻动态（静态卡片）
     - 添加友链（「我的信息 / 申请友链」双 Tab）

   数据源：source/_data/friends.yml（site / friends / posts）。
   前端交互在 source/js/friends.js，样式在 source/css/friends.css。

   为什么是标签插件而不是 generator：和照片墙同一套理由 ——
   页面仍是普通 markdown 页，数据用 js-yaml 直接读文件。
   ========================================================================== */

'use strict';

var fs = require('fs');
var path = require('path');
var yaml = require('js-yaml');

function loadData() {
  var file = path.join(hexo.base_dir, 'source', '_data', 'friends.yml');
  try {
    var raw = fs.readFileSync(file, 'utf8');
    return yaml.load(raw) || {};
  } catch (err) {
    hexo.log.warn('[friends] 读取 friends.yml 失败：' + err.message);
    return {};
  }
}

// HTML 转义：名称/简介/链接等都可能含特殊字符。
function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// js-yaml 会把未加引号的 YYYY-MM-DD 自动解析成 Date 对象，直接 String() 会输出冗长本地时间串。
function formatDate(val) {
  if (val instanceof Date && !isNaN(val.getTime())) {
    var y = val.getUTCFullYear();
    var m = ('0' + (val.getUTCMonth() + 1)).slice(-2);
    var d = ('0' + val.getUTCDate()).slice(-2);
    return y + '-' + m + '-' + d;
  }
  return val == null ? '' : String(val);
}

hexo.extend.tag.register('friends', function () {
  var data = loadData();
  var friends = Array.isArray(data.friends) ? data.friends : [];
  var posts = Array.isArray(data.posts) ? data.posts : [];
  var site = data.site || {};

  /* ---- 友链卡片 ---- */
  var cards = '';
  friends.forEach(function (f) {
    var featured = f.featured ? ' el-friend-card--featured' : '';
    var tags = '';
    (Array.isArray(f.tags) ? f.tags : []).forEach(function (t) {
      tags += '<span class="el-friend-card__tag">' + esc(t) + '</span>';
    });
    cards +=
      '<a class="el-friend-card' + featured + '" href="' + esc(f.link) + '" target="_blank" rel="noopener">' +
      '<span class="el-friend-card__avatar"><img src="' + esc(f.avatar) + '" alt="' + esc(f.name) + '" loading="lazy"></span>' +
      '<span class="el-friend-card__body">' +
      '<span class="el-friend-card__name">' + esc(f.name) + '</span>' +
      '<span class="el-friend-card__desc">' + esc(f.desc) + '</span>' +
      '<span class="el-friend-card__tags">' + tags + '</span>' +
      '</span>' +
      '</a>';
  });

  /* ---- 友邻动态 ---- */
  var postCards = '';
  posts.forEach(function (p) {
    postCards +=
      '<a class="el-friends-post" href="' + esc(p.link) + '" target="_blank" rel="noopener">' +
      '<span class="el-friends-post__title">' + esc(p.title) + '</span>' +
      '<span class="el-friends-post__meta"><span>' + esc(p.author) + '</span><span>' + esc(formatDate(p.date)) + '</span></span>' +
      '</a>';
  });

  /* ---- 我的信息（复制行） ---- */
  var infoRows = [
    { label: '站点名称', value: site.name },
    { label: '网站地址', value: site.url },
    { label: '头像地址', value: site.avatar },
    { label: '站点描述', value: site.desc },
    { label: 'RSS', value: site.rss }
  ];
  var infoHtml = '';
  infoRows.forEach(function (r) {
    var v = r.value == null ? '' : String(r.value);
    infoHtml +=
      '<div class="el-friends-info__row">' +
      '<span class="el-friends-info__label">' + esc(r.label) + '</span>' +
      '<span class="el-friends-info__value">' + esc(v) + '</span>' +
      '<button class="el-friends-copy" type="button" data-copy="' + esc(v) + '" aria-label="复制' + esc(r.label) + '">复制</button>' +
      '</div>';
  });

  /* ---- 申请友链表单 ---- */
  var formHtml =
    '<form class="el-friends-form" data-mail="' + esc(site.email) + '">' +
    '<input class="el-friends-form__input" name="name" type="text" placeholder="昵称 *" required>' +
    '<input class="el-friends-form__input" name="url" type="text" placeholder="网站地址 *" required>' +
    '<input class="el-friends-form__input" name="avatar" type="text" placeholder="头像地址">' +
    '<input class="el-friends-form__input" name="desc" type="text" placeholder="一句话介绍">' +
    '<input class="el-friends-form__input" name="email" type="email" placeholder="联系邮箱">' +
    '<input class="el-friends-form__input" name="tags" type="text" placeholder="标签（用逗号分隔）">' +
    '<input class="el-friends-form__input" name="rss" type="text" placeholder="RSS 地址">' +
    '<button class="el-friends-form__submit" type="submit">提交申请</button>' +
    '</form>';

  var sectionHead = function (en, zh) {
    return (
      '<div class="el-friends__section-head">' +
      '<span class="el-friends__section-en">' + esc(en) + '</span>' +
      '<h2 class="el-friends__section-title">' + esc(zh) + '</h2>' +
      '</div>'
    );
  };

  return (
    '<div class="el-friends" id="el-friends">' +
    '<header class="el-friends__hero">' +
    '<span class="el-friends__en">FRIENDS</span>' +
    '<h1 class="el-friends__title">天涯若比邻</h1>' +
    '</header>' +
    '<div class="el-friends__grid">' + cards + '</div>' +
    '<section class="el-friends-posts">' + sectionHead('RECENT', '友邻动态') +
    '<div class="el-friends-posts__grid">' + postCards + '</div></section>' +
    '<section class="el-friends-add">' + sectionHead('JOIN', '添加友链') +
    '<div class="el-friends-add__tabs">' +
    '<button class="el-friends-tab is-active" type="button" data-tab="mine">我的信息</button>' +
    '<button class="el-friends-tab" type="button" data-tab="apply">申请友链</button>' +
    '</div>' +
    '<div class="el-friends-panel is-active" data-panel="mine">' + infoHtml + '</div>' +
    '<div class="el-friends-panel" data-panel="apply">' + formHtml + '</div>' +
    '</section>' +
    '</div>'
  );
});
