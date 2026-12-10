/* ==========================================================================
   EndlessLiu · 胡桃木 × 黄铜微缩黑胶唱机（PJAX 全程不断音 + music.yml 直链）
   --------------------------------------------------------------------------
   - 挂载于 document.body 左下角，Butterfly PJAX 切页永不销毁 <audio>；
   - 优先从构建期导出的 /music-data.json 读取 12 首实测免 VIP 网易云直链；
   - 通过 localStorage('el-gallery-vinyl-v1') 与根路径 / 深夜画廊黑胶台同步曲目记忆。
   ========================================================================== */

(function () {
  'use strict';

  var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (conn && conn.saveData) return;

  var SYNC_KEY = 'el-gallery-vinyl-v1';
  var DOCK_KEY = 'el-walnut-docked-v1';

  // 内置兜底（与 source/_data/music.yml 一致），确保首帧立即可见歌名与唱片槽
  var FALLBACK_TRACKS = [
    { no: '01', title: '如果呢', artist: '郑润泽', duration: '4:08', netease_id: '1842728629' },
    { no: '02', title: '海屿你', artist: '马也_Crabbit', duration: '4:45', netease_id: '1973665667' },
    { no: '03', title: '还是会想你', artist: '林达浪 / h3R3', duration: '3:04', netease_id: '1827600686' },
    { no: '04', title: '罗生门（Follow）', artist: '梨冻紧 / Wiz_H张子豪', duration: '3:56', netease_id: '1456890009' },
    { no: '05', title: '嗜好', artist: '颜人中', duration: '4:35', netease_id: '1391891631' },
    { no: '06', title: '阿拉斯加海湾', artist: '蓝心羽', duration: '3:54', netease_id: '1500569811' },
    { no: '07', title: '于是', artist: '郑润泽', duration: '3:46', netease_id: '1303464858' },
    { no: '08', title: '忘不掉的你', artist: 'h3R3', duration: '2:47', netease_id: '1851652156' },
    { no: '09', title: '过', artist: '王嘉尔 / 林俊杰', duration: '3:18', netease_id: '1804879213' },
    { no: '10', title: '星星在唱歌', artist: '司南', duration: '5:37', netease_id: '1807381939' },
    { no: '11', title: '万拒（吉他版）', artist: '就是南方凯', duration: '3:35', netease_id: '1812225658' },
    { no: '12', title: '三号线（吉他版）', artist: '刘大壮', duration: '3:28', netease_id: '1497799734' }
  ];

  var tracks = FALLBACK_TRACKS.slice();
  var trackIdx = 0;
  var rackPage = 0;
  var isOpen = false;
  var isDocked = false;
  var loadedTrackIdx = -1;
  var errCount = 0;
  var lastSaveTs = 0;

  var rootEl, drawerEl, slotsEl, audioEl;
  var titleEls, artistEls, playBtns, barFillEl, curEl, durEl;

  function trackUrl(tr) {
    if (!tr) return '';
    if (tr.url) return tr.url;
    return 'https://music.163.com/song/media/outer/url?id=' + encodeURIComponent(tr.netease_id) + '.mp3';
  }

  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function readSync() {
    try {
      var raw = localStorage.getItem(SYNC_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function writeSync(force) {
    var now = Date.now();
    if (!force && now - lastSaveTs < 2500) return;
    lastSaveTs = now;
    try {
      localStorage.setItem(SYNC_KEY, JSON.stringify({
        idx: trackIdx,
        time: audioEl ? (audioEl.currentTime || 0) : 0,
        playing: audioEl ? !audioEl.paused : false,
        ts: now
      }));
    } catch (e) {}
  }

  function isMobileViewport() {
    return window.innerWidth <= 768;
  }

  function readDockedPref() {
    if (isMobileViewport()) return true;
    try {
      var v = localStorage.getItem(DOCK_KEY);
      if (v === '1') return true;
      if (v === '0') return false;
    } catch (e) {}
    return false;
  }

  function writeDockedPref(flag) {
    if (isMobileViewport()) return;
    try {
      localStorage.setItem(DOCK_KEY, flag ? '1' : '0');
    } catch (e) {}
  }

  function syncUI() {
    var tr = tracks[trackIdx] || tracks[0];
    var playing = audioEl && !audioEl.paused;
    var effectiveDocked = isMobileViewport() ? !isOpen : (isDocked && !isOpen);
    rootEl.classList.toggle('is-playing', !!playing);
    rootEl.classList.toggle('is-open', isOpen);
    rootEl.classList.toggle('is-docked', effectiveDocked);

    for (var i = 0; i < titleEls.length; i++) titleEls[i].textContent = tr.title || '黑胶电台';
    for (var j = 0; j < artistEls.length; j++) {
      artistEls[j].textContent = (tr.artist || 'Endless Radio') + ' · ' + (tr.no || String(trackIdx + 1)) + '/' + tracks.length;
    }
    for (var k = 0; k < playBtns.length; k++) playBtns[k].textContent = playing ? '❚❚' : '▶';

    if (durEl && (!audioEl || !isFinite(audioEl.duration) || !audioEl.duration)) {
      durEl.textContent = tr.duration || '00:00';
    }
    renderSlots();
  }

  function renderSlots() {
    if (!slotsEl) return;
    var start = rackPage * 6;
    var slice = tracks.slice(start, start + 6);
    slotsEl.innerHTML = slice.map(function (t, off) {
      var idx = start + off;
      var active = idx === trackIdx;
      return (
        '<button type="button" class="el-wt-slot' + (active ? ' is-active' : '') + '" data-wt-pick="' + idx + '" title="' + t.title + ' - ' + t.artist + '">' +
          '<div class="el-wt-slot-well">' +
            '<div class="el-wt-slot-disc el-wt-grooves"><span class="el-wt-slot-no">' + (t.no || (idx + 1)) + '</span></div>' +
          '</div>' +
          '<span class="el-wt-slot-name">' + t.title + '</span>' +
        '</button>'
      );
    }).join('');
  }

  function loadAndPlay(idx, seekSec, autoPlay) {
    if (!tracks.length) return;
    trackIdx = ((idx % tracks.length) + tracks.length) % tracks.length;
    rackPage = Math.floor(trackIdx / 6);
    var tr = tracks[trackIdx];

    if (loadedTrackIdx !== trackIdx) {
      loadedTrackIdx = trackIdx;
      audioEl.src = trackUrl(tr);
      audioEl.load();
    }

    if (typeof seekSec === 'number' && seekSec > 0) {
      var onMeta = function () {
        audioEl.removeEventListener('loadedmetadata', onMeta);
        try {
          if (audioEl.duration && seekSec < audioEl.duration - 2) {
            audioEl.currentTime = seekSec;
          }
        } catch (e) {}
      };
      audioEl.addEventListener('loadedmetadata', onMeta);
    }

    if (autoPlay) {
      var p = audioEl.play();
      if (p && p.catch) p.catch(function () {});
    }
    syncUI();
    writeSync(true);
  }

  function togglePlay() {
    if (!audioEl) return;
    if (loadedTrackIdx !== trackIdx) {
      loadAndPlay(trackIdx, 0, true);
      return;
    }
    if (audioEl.paused) {
      var p = audioEl.play();
      if (p && p.catch) p.catch(function () {});
    } else {
      audioEl.pause();
    }
    syncUI();
    writeSync(true);
  }

  function buildUI() {
    if (document.getElementById('el-walnut-player')) return;

    rootEl = document.createElement('div');
    rootEl.id = 'el-walnut-player';
    rootEl.innerHTML =
      '<div class="el-wt-drawer el-wt-box" id="el-wt-drawer" role="dialog" aria-label="胡桃木黑胶唱机">' +
        '<div class="el-wt-head">' +
          '<span class="el-wt-brand"><i></i>胡桃木黑胶唱机 · 同源画廊</span>' +
          '<div class="el-wt-head-btns">' +
            '<button type="button" class="el-wt-swap" data-wt-act="swap">换一批 6 张 ↻</button>' +
            '<button type="button" class="el-wt-swap" data-wt-act="dock" title="贴边收起，不遮挡阅读">贴边 ⇤</button>' +
            '<button type="button" class="el-wt-close" data-wt-act="close" aria-label="收起唱机">✕</button>' +
          '</div>' +
        '</div>' +
        '<div class="el-wt-slots" id="el-wt-slots"></div>' +
        '<div class="el-wt-ctrl-row">' +
          '<div class="el-wt-meta">' +
            '<div class="el-wt-title js-wt-title">如果呢</div>' +
            '<div class="el-wt-artist js-wt-artist">郑润泽 · 01/12</div>' +
          '</div>' +
          '<div class="el-wt-btns">' +
            '<button type="button" class="el-wt-btn" data-wt-act="prev" aria-label="上一首">⏮</button>' +
            '<button type="button" class="el-wt-btn is-main js-wt-play" data-wt-act="toggle" aria-label="播放/暂停">▶</button>' +
            '<button type="button" class="el-wt-btn" data-wt-act="next" aria-label="下一首">⏭</button>' +
          '</div>' +
        '</div>' +
        '<div class="el-wt-prog">' +
          '<span id="el-wt-cur">00:00</span>' +
          '<div class="el-wt-bar" id="el-wt-bar"><div class="el-wt-bar-fill" id="el-wt-fill"></div></div>' +
          '<span id="el-wt-dur">04:08</span>' +
        '</div>' +
      '</div>' +

      '<button type="button" class="el-wt-edge-tab el-wt-box" id="el-wt-edge-tab" data-wt-act="undock" aria-label="展开黑胶唱机" title="展开胡桃木黑胶唱机">' +
        '<span class="el-wt-edge-disc el-wt-grooves"><span class="el-wt-edge-dot"></span></span>' +
        '<span class="el-wt-edge-note" aria-hidden="true">♪</span>' +
      '</button>' +

      '<div class="el-wt-trigger el-wt-box" id="el-wt-trigger">' +
        '<button type="button" class="el-wt-dock-x" data-wt-act="dock" aria-label="贴边收起唱机" title="贴边收起，不遮挡页面">⇤</button>' +
        '<div class="el-wt-plinth">' +
          '<div class="el-wt-disc el-wt-grooves"><span class="el-wt-label"></span></div>' +
          '<svg class="el-wt-arm" viewBox="0 0 24 44" fill="none" aria-hidden="true">' +
            '<circle cx="18" cy="8" r="3.5" fill="#e8c38e" stroke="#6b4b26" stroke-width="1"/>' +
            '<path d="M18 8 L14 32 L10 37" stroke="#fde68a" stroke-width="1.8" stroke-linecap="round"/>' +
            '<rect x="7.5" y="35" width="4.5" height="6" rx="1" transform="rotate(24 9 37)" fill="#f59e0b"/>' +
          '</svg>' +
          '<span class="el-wt-led"></span>' +
        '</div>' +
        '<div class="el-wt-peek">' +
          '<div>' +
            '<div class="el-wt-peek-title js-wt-title">如果呢</div>' +
            '<div class="el-wt-peek-sub js-wt-artist">郑润泽 · 点开 12 首黑胶架</div>' +
          '</div>' +
          '<button type="button" class="el-wt-mini-play js-wt-play" data-wt-act="toggle" aria-label="播放/暂停">▶</button>' +
        '</div>' +
      '</div>';

    audioEl = document.createElement('audio');
    audioEl.preload = 'none';
    audioEl.volume = 0.72;
    rootEl.appendChild(audioEl);
    document.body.appendChild(rootEl);

    drawerEl = document.getElementById('el-wt-drawer');
    slotsEl = document.getElementById('el-wt-slots');
    titleEls = rootEl.querySelectorAll('.js-wt-title');
    artistEls = rootEl.querySelectorAll('.js-wt-artist');
    playBtns = rootEl.querySelectorAll('.js-wt-play');
    barFillEl = document.getElementById('el-wt-fill');
    curEl = document.getElementById('el-wt-cur');
    durEl = document.getElementById('el-wt-dur');

    // 点击交互
    rootEl.addEventListener('click', function (e) {
      var pick = e.target.closest && e.target.closest('[data-wt-pick]');
      if (pick) {
        e.stopPropagation();
        errCount = 0;
        loadAndPlay(parseInt(pick.getAttribute('data-wt-pick'), 10), 0, true);
        return;
      }
      var actEl = e.target.closest && e.target.closest('[data-wt-act]');
      if (actEl) {
        e.stopPropagation();
        var act = actEl.getAttribute('data-wt-act');
        if (act === 'toggle') togglePlay();
        else if (act === 'prev') { errCount = 0; loadAndPlay(trackIdx - 1, 0, true); }
        else if (act === 'next') { errCount = 0; loadAndPlay(trackIdx + 1, 0, true); }
        else if (act === 'swap') {
          var pages = Math.max(1, Math.ceil(tracks.length / 6));
          rackPage = (rackPage + 1) % pages;
          renderSlots();
        } else if (act === 'dock') {
          isOpen = false;
          isDocked = true;
          writeDockedPref(true);
          syncUI();
        } else if (act === 'undock') {
          if (window.innerWidth <= 768) {
            isOpen = true;
          } else {
            isDocked = false;
            writeDockedPref(false);
          }
          syncUI();
        } else if (act === 'close') {
          isOpen = false;
          if (window.innerWidth <= 768) isDocked = true;
          syncUI();
        }
        return;
      }
      if (e.target.closest && e.target.closest('#el-wt-trigger')) {
        isOpen = !isOpen;
        syncUI();
      }
    });

    document.getElementById('el-wt-bar').addEventListener('click', function (e) {
      if (!audioEl || !audioEl.duration) return;
      var r = e.currentTarget.getBoundingClientRect();
      var ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      audioEl.currentTime = ratio * audioEl.duration;
      writeSync(true);
    });

    document.addEventListener('pointerdown', function (e) {
      if (!isOpen) return;
      if (e.target && e.target.closest && e.target.closest('#el-walnut-player')) return;
      isOpen = false;
      if (window.innerWidth <= 768) isDocked = true;
      syncUI();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen) {
        isOpen = false;
        if (isMobileViewport()) isDocked = true;
        syncUI();
      }
    });

    window.addEventListener('resize', function () {
      if (!rootEl) return;
      isDocked = readDockedPref();
      syncUI();
    });

    // Audio 事件
    audioEl.addEventListener('play', function () { errCount = 0; syncUI(); writeSync(true); });
    audioEl.addEventListener('pause', function () { syncUI(); writeSync(true); });
    audioEl.addEventListener('loadedmetadata', function () {
      if (durEl && isFinite(audioEl.duration)) durEl.textContent = fmt(audioEl.duration);
    });
    audioEl.addEventListener('timeupdate', function () {
      var cur = audioEl.currentTime || 0;
      var dur = audioEl.duration || 0;
      if (curEl) curEl.textContent = fmt(cur);
      if (barFillEl && dur > 0) barFillEl.style.width = ((cur / dur) * 100).toFixed(2) + '%';
      writeSync(false);
    });
    audioEl.addEventListener('ended', function () {
      loadAndPlay(trackIdx + 1, 0, true);
    });
    audioEl.addEventListener('error', function () {
      errCount++;
      if (errCount < tracks.length) {
        loadAndPlay(trackIdx + 1, 0, true);
      }
    });

    // 恢复与 / 深夜画廊同步的曲目索引与进度
    var saved = readSync();
    if (saved && typeof saved.idx === 'number' && saved.idx >= 0 && saved.idx < tracks.length) {
      trackIdx = saved.idx;
      rackPage = Math.floor(trackIdx / 6);
      if (saved.playing && Date.now() - (saved.ts || 0) < 300000) {
        // 若刚从 / 画廊播放着走进博客，尝试无缝续播（被浏览器拦截则静默保持当前曲目待点）
        loadAndPlay(trackIdx, saved.time || 0, true);
      }
    }

    isDocked = readDockedPref();
    syncUI();

    // 仅桌面端且未贴边收起时轻提示 2.2s 展开曲名条
    var trig = document.getElementById('el-wt-trigger');
    if (trig && !isDocked && window.innerWidth > 768) {
      trig.classList.add('is-peeking');
      window.setTimeout(function () { trig.classList.remove('is-peeking'); }, 2200);
    }

    // 异步拉取构建期最新的 /music-data.json（修改 music.yml 后自动生效）
    fetch('/music-data.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && Array.isArray(data.tracks) && data.tracks.length) {
          tracks = data.tracks;
          if (trackIdx >= tracks.length) trackIdx = 0;
          syncUI();
        }
      })
      .catch(function () {});
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildUI);
  } else {
    buildUI();
  }
})();
