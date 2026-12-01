/* ==========================================================================
   EndlessLoop · 全站轻量搜索索引生成器（供 Ctrl/Cmd + K 指令面板消费）
   --------------------------------------------------------------------------
   构建期输出 /search-index.json，仅保留标题、路径、日期、分类、标签与短摘要，
   不含整篇正文 HTML，体积极轻（约几 KB），零外部依赖。
   ========================================================================== */

'use strict';

function stripText(html) {
  return String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function formatDate(d) {
  if (!d) return '';
  if (typeof d.format === 'function') return d.format('YYYY-MM-DD');
  var dt = new Date(d);
  if (isNaN(dt.getTime())) return '';
  var m = ('0' + (dt.getMonth() + 1)).slice(-2);
  var day = ('0' + dt.getDate()).slice(-2);
  return dt.getFullYear() + '-' + m + '-' + day;
}

hexo.extend.generator.register('el_search_index', function (locals) {
  var root = hexo.config.root || '/';
  var normUrl = function (p) {
    if (!p) return root;
    return p.charAt(0) === '/' ? p : root + p;
  };

  var posts = locals.posts
    .sort('-date')
    .toArray()
    .map(function (post) {
      var cats = post.categories && post.categories.toArray
        ? post.categories.toArray().map(function (c) { return c.name; })
        : [];
      var tags = post.tags && post.tags.toArray
        ? post.tags.toArray().map(function (t) { return t.name; })
        : [];
      var raw = post.description || stripText(post.excerpt || post.content);
      return {
        title: post.title || '无标题',
        url: normUrl(post.path),
        date: formatDate(post.date),
        categories: cats,
        tags: tags,
        excerpt: raw.slice(0, 120)
      };
    });

  var categories = locals.categories
    .sort('name')
    .toArray()
    .map(function (c) {
      return {
        name: c.name,
        url: normUrl(c.path),
        count: c.length || 0
      };
    });

  var tags = locals.tags
    .sort('name')
    .toArray()
    .map(function (t) {
      return {
        name: t.name,
        url: normUrl(t.path),
        count: t.length || 0
      };
    });

  return {
    path: 'search-index.json',
    data: JSON.stringify({ posts: posts, categories: categories, tags: tags })
  };
});
