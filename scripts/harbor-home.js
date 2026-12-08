/* ==========================================================================
   EndlessLiu · 蓝调海湾 42.195 km 3D 互动首页生成器 (Hexo Generator)
   --------------------------------------------------------------------------
   将 source/harbor/template.html 与博客真实数据源绑定，生成站点根路径 /index.html。
   原 Butterfly 博客列表页通过 _config.yml index_generator.path: 'blog' 无损保留在 /blog/。
   ========================================================================== */

'use strict';

var fs = require('fs');
var path = require('path');
var yaml = require('js-yaml');

function loadDataYaml(name) {
  var file = path.join(hexo.base_dir, 'source', '_data', name);
  try {
    return yaml.load(fs.readFileSync(file, 'utf8')) || {};
  } catch (e) {
    hexo.log.warn('[harbor-home] 读取 ' + name + ' 失败：' + e.message);
    return {};
  }
}

hexo.extend.generator.register('harbor_home', function (locals) {
  var tplPath = path.join(hexo.base_dir, 'source', 'harbor', 'template.html');
  if (!fs.existsSync(tplPath)) {
    hexo.log.error('[harbor-home] 缺少模板文件：' + tplPath);
    return [];
  }

  var statusData = loadDataYaml('status.yml');
  var runData = loadDataYaml('running.yml');
  var friendsData = loadDataYaml('friends.yml');
  var photosData = loadDataYaml('photos.yml');
  var momentsData = loadDataYaml('moments.yml');
  var projectsData = loadDataYaml('projects.yml');
  var musicData = loadDataYaml('music.yml');

  var energy = statusData.energy || {};
  var runCur = (energy.running && Number(energy.running.current)) || 2269;
  var runTar = (energy.running && Number(energy.running.target)) || 2500;
  var runTotal = (energy.running && Number(energy.running.cumulative)) || (runData.summary && Number(runData.summary.cumulative_distance_km)) || 2708;
  var cyclingKm = (runData.cycling && Number(runData.cycling.total_distance_km)) || 350.06;
  var cyclingMaxKm = (runData.cycling && Number(runData.cycling.longest_ride_km)) || 114.27;
  var cyclingMaxElev = (runData.cycling && Number(runData.cycling.max_elevation_m)) || 1005;
  var studyCur = (energy.study && Number(energy.study.current));
  if (isNaN(studyCur)) studyCur = 25;
  var studySubjects = (energy.study && Array.isArray(energy.study.subjects)) ? energy.study.subjects : [
    { name: '数据结构', pct: 42, note: '一轮推进中' },
    { name: '操作系统', pct: 28, note: '结合课程设计实验' },
    { name: '计算机组成原理', pct: 18, note: '刚起步打基础' },
    { name: '计算机网络', pct: 12, note: '刚开启第一章' }
  ];

  // Extract real COROS PBs from running.yml
  var pbs = Array.isArray(runData.pbs) ? runData.pbs : [];
  var pb5kObj = pbs.find(function (p) { return String(p.label || '') === '5K'; });
  var pb10kObj = pbs.find(function (p) { return String(p.label || '') === '10K'; });
  var halfObj = pbs.find(function (p) { return String(p.label || '').indexOf('半') !== -1; });
  var fullObj = pbs.find(function (p) { return String(p.label || '').indexOf('全') !== -1; });
  var pb5k = (pb5kObj && pb5kObj.time) || '18:03';
  var pb10k = (pb10kObj && pb10kObj.time) || '38:52';
  var halfPb = (halfObj && halfObj.time) || '1:26:57';
  var fullPb = (fullObj && fullObj.time) || '3:05:49';

  // Extract real newest posts from Hexo locals
  var sortedPosts = locals.posts.sort('-date').toArray();
  var latestPosts = sortedPosts.slice(0, 5).map(function (p) {
    var catName = '文章';
    if (p.categories && p.categories.length) {
      var firstCat = p.categories.toArray()[0];
      if (firstCat && firstCat.name) catName = firstCat.name;
    }
    var url = '/' + String(p.path || '').replace(/^\/+/, '');
    return {
      title: String(p.title || '未命名文章'),
      url: url,
      cat: catName
    };
  });

  // Latest moment
  var moments = Array.isArray(momentsData.moments) ? momentsData.moments : [];
  var latestMoment = moments[0]
    ? ((moments[0].mood ? moments[0].mood + ' · ' : '') + String(moments[0].text || '').slice(0, 38) + (String(moments[0].text || '').length > 38 ? '…' : ''))
    : '🏃 操场夜跑 10km，保持配速与节奏！';

  // Top projects
  var projects = Array.isArray(projectsData.projects) ? projectsData.projects : [];
  var topProjects = projects.slice(0, 3).map(function (pr) {
    return {
      k: pr.category_label || '作品',
      v: pr.name || '项目',
      url: pr.cta_url || '/projects/'
    };
  });

  // Curated 6 real photos for Brass Viewing Telescope from photos.yml
  var photos = Array.isArray(photosData.photos) ? photosData.photos : [];
  var gallery = [];
  if (photos.length) {
    var step = Math.max(1, Math.floor(photos.length / 6));
    for (var pi = 0; pi < photos.length && gallery.length < 6; pi += step) {
      var ph = photos[pi];
      if (ph && ph.src) {
        var encodedSrc = String(ph.src)
          .split('/')
          .map(function (seg) {
            if (!seg) return '';
            try { return encodeURIComponent(decodeURIComponent(seg)); }
            catch (e) { return encodeURIComponent(seg); }
          })
          .join('/');
        var subLabel = Array.isArray(ph.subcategories) && ph.subcategories.length
          ? ph.category + ' / ' + ph.subcategories.join(' / ')
          : (ph.category || '实拍影像');
        gallery.push({
          src: encodedSrc,
          title: (ph.title || subLabel) + ' · 来自你的 /photos/ 画廊'
        });
      }
    }
  }

  // Harbor Fleet of Friends built dynamically from friends.yml (plus harbor neighbors if < 6 so bay stays lively)
  var rawFriends = Array.isArray(friendsData.friends) ? friendsData.friends : [];
  var lanes = [
    { type: 'Boat_Ferry', z: -42, xMin: -58, xMax: 118, speed: 2.6, dir: -1, startX: 46, accent: '#fde68a' },
    { type: 'Boat_Sailboat', z: -24, xMin: 20, xMax: 95, speed: 1.5, dir: 1, startX: 34, accent: '#93c5fd' },
    { type: 'Boat_Sailboat', z: 18, xMin: 18, xMax: 78, speed: 1.35, dir: -1, startX: 48, accent: '#a5f3fc' },
    { type: 'Boat_Ferry', z: -66, xMin: -65, xMax: 130, speed: 2.2, dir: 1, startX: -18, accent: '#f9a8d4' },
    { type: 'Boat_WaterBus', z: -54, xMin: -52, xMax: 110, speed: 3.3, dir: 1, startX: 72, accent: '#5eead4' },
    { type: 'Boat_WaterBus', z: -32, xMin: -46, xMax: 92, speed: 2.9, dir: -1, startX: -28, accent: '#c4b5fd' }
  ];
  var fleet = rawFriends.slice(0, 6).map(function (fr, idx) {
    var ln = lanes[idx % lanes.length];
    return {
      id: 'fr_' + idx,
      name: fr.name || ('友链 #' + (idx + 1)),
      type: fr.featured ? 'Boat_Ferry' : ln.type,
      tag: Array.isArray(fr.tags) ? fr.tags.join(' / ') : '独立博客友链',
      desc: fr.desc || '来自 friends.yml 的海湾友链船只。',
      link: fr.link || '/friends/',
      z: ln.z, xMin: ln.xMin, xMax: ln.xMax, speed: ln.speed, dir: ln.dir, startX: ln.startX, accent: ln.accent
    };
  });
  var fillerBoats = [
    { id: 'hb_sekai', name: 'Nekro\'s SEKAI 号', type: 'Boat_Ferry', tag: '灵感邻里 · 二次元/折腾', desc: '温暖的双层夜航游轮，沿着跨海大桥前方的深水航道缓缓驶过。', link: '/friends/' },
    { id: 'hb_run', name: '夜跑同路人 · 水上巴士', type: 'Boat_WaterBus', tag: '跑步与摄影', desc: '沿着跨海马拉松大桥下方海面巡航的快艇，与桥上的夜跑者遥相呼应。', link: '/running/' },
    { id: 'hb_408', name: '408 研友号 · 港口快艇', type: 'Boat_WaterBus', tag: 'CS · 考研上岸', desc: '绕着东岸 408 进度灯塔巡航的伙伴小艇，一起奔赴终点！', link: '/about/' }
  ];
  var fi = 0;
  while (fleet.length < 6 && fi < fillerBoats.length) {
    var ln2 = lanes[fleet.length];
    var fb = fillerBoats[fi++];
    fleet.push(Object.assign({}, fb, { z: ln2.z, xMin: ln2.xMin, xMax: ln2.xMax, speed: ln2.speed, dir: ln2.dir, startX: ln2.startX, accent: ln2.accent }));
  }

  var payload = {
    studyPct: studyCur,
    studySubjects: studySubjects,
    runCur: runCur,
    runTar: runTar,
    runTotal: runTotal,
    cyclingKm: cyclingKm,
    cyclingMaxKm: cyclingMaxKm,
    cyclingMaxElev: cyclingMaxElev,
    pb5k: pb5k,
    pb10k: pb10k,
    halfPb: halfPb,
    fullPb: fullPb,
    postCount: sortedPosts.length,
    photoCount: photos.length || 264,
    projectCount: projects.length || 6,
    streakDays: (momentsData.stats && momentsData.stats.streak_days) || 14,
    latestPosts: latestPosts,
    latestMoment: latestMoment,
    topProjects: topProjects,
    gallery: gallery,
    fleet: fleet,
    music: {
      playlist_name: musicData.playlist_name || '鲸鱼yyyi喜欢的音乐',
      playlist_id: musicData.playlist_id || '',
      tracks: Array.isArray(musicData.tracks) ? musicData.tracks : []
    }
  };

  var safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  var harborHtml = fs.readFileSync(tplPath, 'utf8');
  harborHtml = harborHtml.replace('<!-- __HARBOR_DATA_INJECT__ -->', '<script>window.HARBOR_DATA=' + safeJson + ';</script>');

  // New primary homepage (/index.html): Midnight Anime Gallery (Tier A)
  // Original 3D Harbor Direction A preserved intact as Easter-egg route /harbor/index.html!
  var galleryTplPath = path.join(hexo.base_dir, 'source', 'gallery', 'template.html');
  var routes = [
    {
      path: 'harbor/index.html',
      data: harborHtml
    }
  ];

  if (fs.existsSync(galleryTplPath)) {
    var galleryPayload = {
      postCount: payload.postCount,
      photoCount: payload.photoCount,
      projectCount: payload.projectCount,
      friendCount: rawFriends.length || payload.fleet.length,
      fullPb: payload.fullPb,
      halfPb: payload.halfPb,
      runCur: payload.runCur,
      studyPct: payload.studyPct,
      music: payload.music
    };
    var safeGalleryJson = JSON.stringify(galleryPayload).replace(/</g, '\\u003c');
    var galleryHtml = fs.readFileSync(galleryTplPath, 'utf8');
    galleryHtml = galleryHtml.replace('<!-- __GALLERY_DATA_INJECT__ -->', '<script>window.GALLERY_DATA=' + safeGalleryJson + ';</script>');
    routes.unshift({
      path: 'index.html',
      data: galleryHtml
    });
  } else {
    routes.unshift({
      path: 'index.html',
      data: harborHtml
    });
  }

  return routes;
});
