/* ==========================================================================
   EndlessLiu · 07 跃动展厅交互引擎（真实 26 周足迹 ⇄ 简约经典贪吃蛇 + 3 列等高筛选/详情弹窗）
   --------------------------------------------------------------------------
   - 0 假数据 26 周单色四阶真实足迹热力图（来源 /moments-data.json: COROS + 动态 + 文章）
   - 同色系 24×13 简约正宗贪吃蛇（60fps 插值平滑蛇身、单食物+定时加分星、真实变长、
     递增速度、双键输入队列、有墙/穿墙切换、408 BFS + 尾可达安全检查 AI、触屏方向键）
   - 3 列等高齐底网格的分类筛选 / #标签筛选 / 关键词搜索 / 点赞持久化 / 详情大图弹窗
   - 严格 PJAX 生命周期清理（pjax:send 自动释放 rAF 与全局监听，零内存泄漏）
   ========================================================================== */

(function () {
  'use strict';

  var LIKE_STORAGE_KEY = 'el-moments-likes-v2';
  var BEST_STORAGE_KEY = 'el-mini-snake-best-v2';
  var VISITOR_REC_KEY = 'el-mini-snake-visitor-record-v1';
  var VISITOR_NICK_KEY = 'el-mini-snake-visitor-nick-v1';
  var cleanupCurrent = null;

  function safeGet(k, fb) {
    try { return localStorage.getItem(k) || fb; } catch (e) { return fb; }
  }
  function safeSet(k, v) {
    try { localStorage.setItem(k, v); } catch (e) {}
  }
  function safeGetJson(k, fb) {
    try {
      var raw = localStorage.getItem(k);
      return raw ? JSON.parse(raw) : fb;
    } catch (e) { return fb; }
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function fmtDate(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }

  function teardown() {
    if (typeof cleanupCurrent === 'function') {
      try { cleanupCurrent(); } catch (e) {}
      cleanupCurrent = null;
    }
  }

  function boot() {
    teardown();

    var root = document.querySelector('.mj-shell');
    if (!root) return;

    var hero = document.getElementById('mj-hero');
    var dualStage = document.getElementById('mj-dual-stage');
    var heatGrid = document.getElementById('mj-heat-grid');
    var heatTip = document.getElementById('mj-heat-tip');
    var statActive = document.getElementById('mj-stat-active');
    var btnToSnake = document.getElementById('mj-btn-to-snake');
    var btnToFootprint = document.getElementById('mj-btn-to-footprint');
    var btnHeroSnake = document.getElementById('mj-btn-hero-snake');

    var canvas = document.getElementById('mj-snake-canvas');
    var sctx = canvas ? canvas.getContext('2d') : null;
    var ov = document.getElementById('mj-snake-ov');
    var ovTitle = document.getElementById('mj-ov-title');
    var ovSub = document.getElementById('mj-ov-sub');
    var scoreEl = document.getElementById('mj-s-score');
    var bestEl = document.getElementById('mj-s-best');
    var holderEl = document.getElementById('mj-s-holder');
    var nickInput = document.getElementById('mj-s-nick');
    var btnStart = document.getElementById('mj-s-start');
    var btnShare = document.getElementById('mj-s-share');
    var btnPause = document.getElementById('mj-s-pause');
    var btnWall = document.getElementById('mj-s-wall');
    var btnReset = document.getElementById('mj-s-reset');
    var dpad = document.getElementById('mj-dpad');

    var filterWrap = document.getElementById('mj-filter-pills');
    var searchInput = document.getElementById('mj-search');
    var gridEl = document.getElementById('mj-grid');
    var emptyEl = document.getElementById('mj-empty');
    var modal = document.getElementById('mj-modal');
    var modalCard = document.getElementById('mj-modal-card');
    var recordModal = document.getElementById('mj-record-modal');
    var recordCard = document.getElementById('mj-record-card');
    var dataScript = document.getElementById('mj-bootstrap-data');

    // 将两类弹窗 Portal 到 document.body，彻底规避 #page 的 backdrop-filter / #content-inner 层叠上下文导致 fixed 定位错位与撑满整页
    var portaledNodes = [];
    [modal, recordModal].forEach(function (node) {
      if (node && node.parentNode !== document.body) {
        document.body.appendChild(node);
        portaledNodes.push(node);
      }
    });

    var momentsList = [];
    var momentsMap = {};
    if (dataScript) {
      try {
        momentsList = JSON.parse(dataScript.textContent || '[]') || [];
        momentsList.forEach(function (m) { momentsMap[m.id] = m; });
      } catch (e) {}
    }

    var disposed = false;
    var rafId = null;
    var observer = null;
    var visible = true;

    /* ---------------- 1. 26 周 0 假数据真实热力图 ---------------- */
    var activityMap = {};

    function renderHeatmap(act) {
      if (!heatGrid) return;
      activityMap = act || {};
      var keys = Object.keys(activityMap).sort();
      if (statActive && keys.length) statActive.textContent = String(keys.length);

      var endDate = keys.length ? new Date(keys[keys.length - 1] + 'T00:00:00') : new Date();
      var totalDays = 26 * 7;
      var startDate = new Date(endDate.getTime() - (totalDays - 1) * 86400000);

      heatGrid.innerHTML = '';
      var frag = document.createDocumentFragment();
      var latestKey = null;

      for (var i = 0; i < totalDays; i++) {
        var dt = new Date(startDate.getTime() + i * 86400000);
        var k = fmtDate(dt);
        var recs = activityMap[k] || [];
        if (recs.length) latestKey = k;
        var lvl = recs.length === 0 ? 0 : (recs.length === 1 ? 1 : (recs.length === 2 ? 2 : 3));
        var cell = document.createElement('div');
        cell.className = 'mj-h-cell';
        cell.setAttribute('data-lvl', String(lvl));
        cell.setAttribute('data-date', k);
        frag.appendChild(cell);
      }
      heatGrid.appendChild(frag);

      if (latestKey) {
        showHeatTip(latestKey, heatGrid.querySelector('[data-date="' + latestKey + '"]'));
      }
    }

    function showHeatTip(k, el) {
      if (!heatGrid || !heatTip) return;
      heatGrid.querySelectorAll('.mj-h-cell.is-sel').forEach(function (n) { n.classList.remove('is-sel'); });
      if (el) el.classList.add('is-sel');
      var recs = activityMap[k] || [];
      heatTip.textContent = recs.length ? (k + ' · ' + recs[0]) : (k + ' · 安静的一天');
    }

    if (heatGrid) {
      heatGrid.addEventListener('pointerover', function (e) {
        var c = e.target.closest('.mj-h-cell');
        if (c) showHeatTip(c.getAttribute('data-date'), c);
      });
      heatGrid.addEventListener('click', function (e) {
        var c = e.target.closest('.mj-h-cell');
        if (!c) return;
        var dk = c.getAttribute('data-date');
        showHeatTip(dk, c);
        if (!gridEl) return;
        var card = gridEl.querySelector('.mj-card[data-mj-day="' + dk + '"]');
        if (card) {
          if (card.classList.contains('is-hidden')) {
            filterType = 'all';
            keyword = '';
            if (searchInput) searchInput.value = '';
            if (filterWrap) {
              filterWrap.querySelectorAll('[data-mj-f]').forEach(function (b) {
                b.classList.toggle('is-on', b.getAttribute('data-mj-f') === 'all');
              });
            }
            applyFilters();
          }
          card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          card.classList.add('is-flash');
          setTimeout(function () { card.classList.remove('is-flash'); }, 1600);
        }
      });
    }

    // 先用已有 moments 立即绘制首屏，再异步拉取 /moments-data.json 合并 COROS 与全部文章真实足迹
    var fallbackAct = {};
    momentsList.forEach(function (m) {
      var d = String(m.date || '').slice(0, 10);
      if (d.length === 10) {
        if (!fallbackAct[d]) fallbackAct[d] = [];
        fallbackAct[d].push((m.mood ? m.mood + ' · ' : '') + (m.title || m.text || '').slice(0, 32));
      }
    });
    renderHeatmap(fallbackAct);

    fetch('/moments-data.json')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (payload) {
        if (disposed || !payload) return;
        if (payload.activity_by_date && Object.keys(payload.activity_by_date).length) {
          renderHeatmap(payload.activity_by_date);
        }
      })
      .catch(function () {});

    /* ---------------- 2. 双面切换 + 简约正宗 24×13 贪吃蛇（含游客最高记录） ---------------- */
    var snakeOpen = false;
    var COLS = 24;
    var ROWS = 13;

    var siteBestScore = parseInt(dualStage && dualStage.getAttribute('data-site-best') || '0', 10) || 0;
    var siteBestHolder = String((dualStage && dualStage.getAttribute('data-site-holder')) || '').trim();
    var savedNick = String(safeGet(VISITOR_NICK_KEY, '')).trim();
    if (nickInput && savedNick) nickInput.value = savedNick;

    var legacyBest = parseInt(safeGet(BEST_STORAGE_KEY, '0'), 10) || 0;
    var localRec = safeGetJson(VISITOR_REC_KEY, null);
    if (!localRec || typeof localRec !== 'object') {
      localRec = legacyBest > 0 ? { score: legacyBest, holder: savedNick || '匿名游客', length: 4 } : { score: 0, holder: '', length: 0 };
    } else if (legacyBest > (Number(localRec.score) || 0)) {
      localRec.score = legacyBest;
      if (!localRec.holder) localRec.holder = savedNick || '匿名游客';
    }

    function getCurrentTopRecord() {
      var lScore = Number(localRec && localRec.score) || 0;
      if (lScore >= siteBestScore && lScore > 0) {
        return { score: lScore, holder: (localRec.holder || savedNick || '匿名游客'), isLocal: true };
      }
      if (siteBestScore > 0) {
        return { score: siteBestScore, holder: siteBestHolder || '认证游客', isLocal: false };
      }
      return { score: 0, holder: '', isLocal: true };
    }

    function renderRecordHud() {
      var top = getCurrentTopRecord();
      if (bestEl) bestEl.textContent = String(top.score);
      if (holderEl) {
        holderEl.textContent = top.score > 0 ? (top.holder + ' · ' + top.score + ' 分') : '虚位以待';
      }
    }

    function getActiveNick() {
      var val = nickInput ? nickInput.value.trim() : savedNick;
      if (val) {
        savedNick = val;
        safeSet(VISITOR_NICK_KEY, val);
      }
      return val || '匿名游客';
    }

    if (nickInput) {
      nickInput.addEventListener('input', function () {
        var val = nickInput.value.trim();
        savedNick = val;
        safeSet(VISITOR_NICK_KEY, val);
        if (localRec && localRec.score > 0) {
          localRec.holder = val || '匿名游客';
          safeSet(VISITOR_REC_KEY, JSON.stringify(localRec));
          renderRecordHud();
        }
      });
    }

    var game = {
      status: 'idle', // idle | playing | paused | over
      wrapWalls: false,
      snake: [],
      prev: [],
      dir: { x: 1, y: 0 },
      q: [],
      food: null,
      bonus: null,
      eaten: 0,
      score: 0,
      recordBeforeRun: 0,
      brokeRecordThisRun: false,
      lastTick: 0
    };
    renderRecordHud();

    function cssVar(name, fb) {
      var v = getComputedStyle(root).getPropertyValue(name).trim();
      if (!v) v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      return v || fb;
    }

    function intervalMs() {
      return Math.max(72, 132 - Math.max(0, game.snake.length - 4) * 2);
    }

    function occ(x, y, skipTail) {
      var n = skipTail ? game.snake.length - 1 : game.snake.length;
      for (var i = 0; i < n; i++) {
        if (game.snake[i].x === x && game.snake[i].y === y) return true;
      }
      return false;
    }

    function randFree() {
      var arr = [];
      for (var y = 0; y < ROWS; y++) {
        for (var x = 0; x < COLS; x++) {
          if (!occ(x, y, false) && (!game.food || game.food.x !== x || game.food.y !== y)) {
            arr.push({ x: x, y: y });
          }
        }
      }
      return arr.length ? arr[Math.floor(Math.random() * arr.length)] : null;
    }

    function resetSnake() {
      game.snake = [{ x: 10, y: 6 }, { x: 9, y: 6 }, { x: 8, y: 6 }, { x: 7, y: 6 }];
      game.prev = game.snake.map(function (p) { return { x: p.x, y: p.y }; });
      game.dir = { x: 1, y: 0 };
      game.q = [];
      game.food = randFree();
      game.bonus = null;
      game.eaten = 0;
      game.score = 0;
      game.lastTick = performance.now();
      if (scoreEl) scoreEl.textContent = '0';
    }

    function startSnake() {
      getActiveNick();
      game.recordBeforeRun = getCurrentTopRecord().score;
      game.brokeRecordThisRun = false;
      resetSnake();
      game.status = 'playing';
      if (btnShare) btnShare.style.display = 'none';
      if (ov) ov.classList.add('is-hidden');
      closeRecordModal();
    }

    function pauseToggle() {
      if (game.status === 'playing') {
        game.status = 'paused';
        if (ovTitle) ovTitle.textContent = '已暂停';
        if (ovSub) ovSub.textContent = '按空格或点击继续恢复当前对局';
        if (btnStart) btnStart.textContent = '▶ 继续游戏';
        if (btnShare) btnShare.style.display = 'none';
        if (ov) ov.classList.remove('is-hidden');
      } else if (game.status === 'paused') {
        game.status = 'playing';
        game.lastTick = performance.now();
        if (ov) ov.classList.add('is-hidden');
      } else {
        startSnake();
      }
    }

    function closeRecordModal() {
      if (!recordModal) return;
      recordModal.classList.remove('is-open');
      recordModal.setAttribute('aria-hidden', 'true');
    }

    function openRecordModal(score, length, prevRecord) {
      if (!recordModal || !recordCard) return;
      var modeLabel = game.wrapWalls ? '穿墙休闲' : '有墙经典';
      var subLine = prevRecord > 0
        ? (score + ' 分 · ' + length + ' 节 · ' + modeLabel + '（刷新此前 ' + prevRecord + ' 分）')
        : (score + ' 分 · ' + length + ' 节 · ' + modeLabel + '（首位纪录）');

      recordCard.innerHTML =
        '<div class="mj-rec-head">' +
          '<span class="mj-rec-pill">🏆 NEW RECORD</span>' +
          '<button type="button" class="mj-rec-x" id="mj-rec-close" aria-label="关闭">✕</button>' +
        '</div>' +
        '<div class="mj-rec-body">' +
          '<h3 class="mj-rec-title">您已成为游客最高纪录！</h3>' +
          '<p class="mj-rec-sub">' + esc(subLine) + '</p>' +
        '</div>' +
        '<div class="mj-rec-form">' +
          '<input type="text" class="mj-nick-input" id="mj-rec-nick" maxlength="16" value="' + esc(savedNick || '') + '" placeholder="留个昵称记入榜单..." aria-label="纪录保持者昵称" />' +
          '<button type="button" class="mj-btn is-primary" id="mj-rec-copy">📋 复制打榜</button>' +
          '<button type="button" class="mj-btn" id="mj-rec-again">↻ 再来一局</button>' +
        '</div>';

      recordModal.classList.add('is-open');
      recordModal.setAttribute('aria-hidden', 'false');

      var recNickEl = document.getElementById('mj-rec-nick');
      if (recNickEl) {
        recNickEl.addEventListener('input', function () {
          var v = recNickEl.value.trim();
          savedNick = v;
          safeSet(VISITOR_NICK_KEY, v);
          if (nickInput) nickInput.value = v;
          if (localRec && localRec.score > 0) {
            localRec.holder = v || '匿名游客';
            safeSet(VISITOR_REC_KEY, JSON.stringify(localRec));
            renderRecordHud();
          }
        });
      }
      var recCopy = document.getElementById('mj-rec-copy');
      if (recCopy) {
        recCopy.addEventListener('click', function () {
          var finalNick = getActiveNick();
          var txt = '🏆 贪吃蛇新纪录｜昵称：' + finalNick + '｜得分：' + score + ' 分（蛇长 ' + length + ' 节 · ' + modeLabel + '）';
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(function () {
              recCopy.textContent = '✓ 已复制';
              var cmt = document.getElementById('post-comment');
              if (cmt) setTimeout(function () { closeRecordModal(); cmt.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 360);
            }).catch(function () {
              recCopy.textContent = score + ' 分';
            });
          } else {
            recCopy.textContent = score + ' 分';
          }
        });
      }
      var recAgain = document.getElementById('mj-rec-again');
      if (recAgain) recAgain.addEventListener('click', function () { startSnake(); });
      var recClose = document.getElementById('mj-rec-close');
      if (recClose) recClose.addEventListener('click', closeRecordModal);
    }

    if (recordModal) {
      recordModal.addEventListener('click', function (e) {
        if (e.target === recordModal) closeRecordModal();
      });
    }

    function updateVisitorRecord(score, length) {
      if (score <= 0) return false;
      if (score > game.recordBeforeRun) {
        game.brokeRecordThisRun = true;
      }
      if (score > (Number(localRec.score) || 0)) {
        localRec = {
          score: score,
          holder: getActiveNick(),
          length: length,
          mode: game.wrapWalls ? '穿墙休闲' : '有墙经典',
          date: fmtDate(new Date())
        };
        safeSet(VISITOR_REC_KEY, JSON.stringify(localRec));
        safeSet(BEST_STORAGE_KEY, String(score));
        renderRecordHud();
      }
      return game.brokeRecordThisRun;
    }

    function gameOver(msg) {
      game.status = 'over';
      updateVisitorRecord(game.score, game.snake.length);
      var broke = game.brokeRecordThisRun && game.score > 0;
      var top = getCurrentTopRecord();
      if (ovTitle) {
        ovTitle.textContent = broke
          ? ('🏆 您已成为游客最高纪录！' + game.score + ' 分')
          : (msg + ' · ' + game.score + ' 分');
      }
      if (ovSub) {
        ovSub.textContent = '蛇长 ' + game.snake.length + ' 节 · 当前游客最高 ' + (top.score > 0 ? (top.holder + ' ' + top.score + ' 分') : '0 分');
      }
      if (btnStart) btnStart.textContent = '↻ 再来一局';
      if (btnShare) {
        btnShare.style.display = game.score > 0 ? 'inline-flex' : 'none';
        btnShare.textContent = '📋 复制战绩投稿';
      }
      if (ov) ov.classList.remove('is-hidden');
      if (broke) {
        openRecordModal(game.score, game.snake.length, game.recordBeforeRun);
      }
    }

    function tickSnake(now) {
      if (game.bonus && now > game.bonus.exp) game.bonus = null;
      game.prev = game.snake.map(function (p) { return { x: p.x, y: p.y }; });
      if (game.q.length) game.dir = game.q.shift();

      var h = game.snake[0];
      var nx = h.x + game.dir.x;
      var ny = h.y + game.dir.y;
      if (game.wrapWalls) {
        nx = (nx + COLS) % COLS;
        ny = (ny + ROWS) % ROWS;
      } else if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {
        return gameOver('撞到边界啦');
      }

      var ateF = game.food && nx === game.food.x && ny === game.food.y;
      var ateB = game.bonus && nx === game.bonus.x && ny === game.bonus.y;
      if (occ(nx, ny, !(ateF || ateB))) return gameOver('咬到自己尾巴了');

      game.snake.unshift({ x: nx, y: ny });
      if (ateF) {
        game.score += 10;
        game.eaten++;
        game.food = randFree();
        if (game.eaten % 5 === 0 && !game.bonus) {
          var b = randFree();
          if (b) game.bonus = { x: b.x, y: b.y, exp: now + 8000 };
        }
      } else if (ateB) {
        game.score += 30;
        game.bonus = null;
      } else {
        game.snake.pop();
      }

      updateVisitorRecord(game.score, game.snake.length);
      if (scoreEl) scoreEl.textContent = String(game.score);
    }

    function queueDir(dx, dy) {
      if (game.status !== 'playing') startSnake();
      var last = game.q.length ? game.q[game.q.length - 1] : game.dir;
      if ((last.x + dx === 0 && last.y + dy === 0) || (last.x === dx && last.y === dy)) return;
      if (game.q.length < 2) game.q.push({ x: dx, y: dy });
    }

    function resizeSnake() {
      if (!canvas || !sctx) return;
      var r = canvas.getBoundingClientRect();
      if (!r.width) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function setSnakeOpen(open) {
      snakeOpen = !!open;
      if (dualStage) dualStage.classList.toggle('is-snake', snakeOpen);
      if (hero) hero.classList.toggle('is-playing-snake', snakeOpen);
      if (btnHeroSnake) btnHeroSnake.textContent = snakeOpen ? '🗓 返回 26 周足迹' : '🐍 玩一局简约贪吃蛇';
      if (snakeOpen) {
        setTimeout(resizeSnake, 35);
      } else if (game.status === 'playing') {
        game.status = 'paused';
      }
    }

    if (btnToSnake) btnToSnake.addEventListener('click', function () { setSnakeOpen(true); });
    if (btnToFootprint) btnToFootprint.addEventListener('click', function () { setSnakeOpen(false); });
    if (btnHeroSnake) btnHeroSnake.addEventListener('click', function () { setSnakeOpen(!snakeOpen); });

    if (btnStart) {
      btnStart.addEventListener('click', function () {
        if (game.status === 'paused') {
          game.status = 'playing';
          game.lastTick = performance.now();
          if (ov) ov.classList.add('is-hidden');
        } else {
          startSnake();
        }
      });
    }
    if (btnShare) {
      btnShare.addEventListener('click', function () {
        var nick = getActiveNick();
        var modeLabel = game.wrapWalls ? '穿墙休闲' : '有墙经典';
        var txt = '🐍 贪吃蛇打榜｜昵称：' + nick + '｜得分：' + game.score + ' 分（蛇长 ' + game.snake.length + ' 节 · ' + modeLabel + '）';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            btnShare.textContent = '✓ 已复制！贴到下方评论区即可打榜';
            var cmt = document.getElementById('post-comment');
            if (cmt) setTimeout(function () { cmt.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 500);
          }).catch(function () {
            btnShare.textContent = '请手动记录：' + game.score + ' 分';
          });
        } else {
          btnShare.textContent = '战绩：' + nick + ' ' + game.score + ' 分';
        }
      });
    }
    if (btnPause) btnPause.addEventListener('click', pauseToggle);
    if (btnWall) {
      btnWall.addEventListener('click', function () {
        game.wrapWalls = !game.wrapWalls;
        btnWall.textContent = game.wrapWalls ? '🌀 穿墙休闲' : '🧱 有墙经典';
        btnWall.classList.toggle('is-on', game.wrapWalls);
      });
    }
    if (btnReset) btnReset.addEventListener('click', function () { startSnake(); });
    if (dpad) {
      dpad.addEventListener('click', function (e) {
        var b = e.target.closest('[data-dir]');
        if (!b) return;
        var d = b.getAttribute('data-dir');
        if (d === 'up') queueDir(0, -1);
        else if (d === 'down') queueDir(0, 1);
        else if (d === 'left') queueDir(-1, 0);
        else if (d === 'right') queueDir(1, 0);
      });
    }

    function drawLoop(now) {
      if (disposed) return;
      if (snakeOpen && visible && canvas && sctx && canvas.width > 0) {
        if (game.status === 'playing' && now - game.lastTick >= intervalMs()) {
          game.lastTick = now;
          tickSnake(now);
        }
        var r = canvas.getBoundingClientRect();
        var w = r.width;
        var h = r.height;
        var cw = w / COLS;
        var ch = h / ROWS;
        var ba = cssVar('--mj-board-a', '#0a1020');
        var bb = cssVar('--mj-board-b', '#0e162b');
        var sh = cssVar('--mj-snake-hi', '#fde68a');
        var sl = cssVar('--mj-snake-lo', '#d97706');
        var fc = cssVar('--mj-food', '#f472b6');
        var bc = cssVar('--mj-bonus', '#38bdf8');

        for (var y = 0; y < ROWS; y++) {
          for (var x = 0; x < COLS; x++) {
            sctx.fillStyle = (x + y) % 2 === 0 ? ba : bb;
            sctx.fillRect(x * cw, y * ch, cw + 0.5, ch + 0.5);
          }
        }
        if (game.food) {
          var fx = (game.food.x + 0.5) * cw;
          var fy = (game.food.y + 0.5) * ch;
          var fr = Math.min(cw, ch) * 0.34 * (1 + Math.sin(now * 0.007) * 0.08);
          sctx.fillStyle = fc;
          sctx.beginPath();
          sctx.arc(fx, fy, fr, 0, Math.PI * 2);
          sctx.fill();
        }
        if (game.bonus) {
          var bx = (game.bonus.x + 0.5) * cw;
          var by = (game.bonus.y + 0.5) * ch;
          var br = Math.min(cw, ch) * 0.35;
          var rem = Math.max(0, (game.bonus.exp - now) / 8000);
          sctx.strokeStyle = bc;
          sctx.lineWidth = 2;
          sctx.beginPath();
          sctx.arc(bx, by, br + 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rem);
          sctx.stroke();
          sctx.fillStyle = bc;
          sctx.beginPath();
          sctx.arc(bx, by, br * 0.75, 0, Math.PI * 2);
          sctx.fill();
        }

        var alpha = game.status === 'playing' ? Math.min(1, (now - game.lastTick) / intervalMs()) : 1;
        var pts = game.snake.map(function (cur, idx) {
          var prv = game.prev[Math.min(idx, game.prev.length - 1)] || cur;
          var dx = cur.x - prv.x;
          var dy = cur.y - prv.y;
          return {
            x: ((Math.abs(dx) > 1 ? cur.x : prv.x + dx * alpha) + 0.5) * cw,
            y: ((Math.abs(dy) > 1 ? cur.y : prv.y + dy * alpha) + 0.5) * ch
          };
        });
        var br0 = Math.min(cw, ch) * 0.4;
        for (var s = pts.length - 1; s >= 0; s--) {
          var rad = br0 * (1 - (s / Math.max(1, pts.length - 1)) * 0.34);
          if (s > 0 && Math.hypot(pts[s].x - pts[s - 1].x, pts[s].y - pts[s - 1].y) < cw * 1.8) {
            sctx.strokeStyle = s < 3 ? sh : sl;
            sctx.lineWidth = rad * 2;
            sctx.lineCap = 'round';
            sctx.beginPath();
            sctx.moveTo(pts[s].x, pts[s].y);
            sctx.lineTo(pts[s - 1].x, pts[s - 1].y);
            sctx.stroke();
          }
          sctx.fillStyle = s < 3 ? sh : sl;
          sctx.beginPath();
          sctx.arc(pts[s].x, pts[s].y, rad, 0, Math.PI * 2);
          sctx.fill();
        }
        if (pts.length) {
          var hp = pts[0];
          var ex = game.dir.x;
          var ey = game.dir.y;
          var px = -ey;
          var py = ex;
          sctx.fillStyle = document.documentElement.getAttribute('data-theme') === 'light' ? '#fffcf7' : '#060a16';
          sctx.beginPath();
          sctx.arc(hp.x + ex * br0 * 0.25 + px * br0 * 0.4, hp.y + ey * br0 * 0.25 + py * br0 * 0.4, Math.max(1.8, br0 * 0.22), 0, Math.PI * 2);
          sctx.arc(hp.x + ex * br0 * 0.25 - px * br0 * 0.4, hp.y + ey * br0 * 0.25 - py * br0 * 0.4, Math.max(1.8, br0 * 0.22), 0, Math.PI * 2);
          sctx.fill();
        }
      }
      rafId = requestAnimationFrame(drawLoop);
    }

    resetSnake();
    rafId = requestAnimationFrame(drawLoop);

    if ('IntersectionObserver' in window && dualStage) {
      observer = new IntersectionObserver(function (entries) {
        visible = entries.some(function (en) { return en.isIntersecting; });
      }, { threshold: 0.05 });
      observer.observe(dualStage);
    }

    function onKeyDown(e) {
      if (recordModal && recordModal.classList.contains('is-open')) {
        if (e.key === 'Escape') closeRecordModal();
        return;
      }
      if (modal && modal.classList.contains('is-open')) {
        if (e.key === 'Escape') closeModal();
        return;
      }
      if (!snakeOpen) return;
      var tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      var k = e.key;
      if (k === 'ArrowUp' || k === 'w' || k === 'W') { e.preventDefault(); queueDir(0, -1); }
      else if (k === 'ArrowDown' || k === 's' || k === 'S') { e.preventDefault(); queueDir(0, 1); }
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); queueDir(-1, 0); }
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); queueDir(1, 0); }
      else if (k === ' ') { e.preventDefault(); pauseToggle(); }
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', resizeSnake);

    /* ---------------- 3. 3 列等高网格筛选、点赞持久化与详情弹窗 ---------------- */
    var filterType = 'all';
    var keyword = '';

    function applyFilters() {
      if (!gridEl) return;
      var q = keyword.replace(/^#/, '').trim().toLowerCase();
      var shown = 0;
      gridEl.querySelectorAll('.mj-card').forEach(function (card) {
        var t = card.getAttribute('data-mj-type') || 'life';
        var hay = card.getAttribute('data-mj-search') || '';
        var ok = (filterType === 'all' || t === filterType) && (!q || hay.indexOf(q) !== -1);
        card.classList.toggle('is-hidden', !ok);
        if (ok) shown++;
      });
      if (emptyEl) emptyEl.style.display = shown === 0 ? 'block' : 'none';
    }

    if (filterWrap) {
      filterWrap.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-mj-f]');
        if (!btn) return;
        filterType = btn.getAttribute('data-mj-f') || 'all';
        filterWrap.querySelectorAll('[data-mj-f]').forEach(function (b) {
          b.classList.toggle('is-on', b === btn);
        });
        applyFilters();
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', function () {
        keyword = searchInput.value || '';
        applyFilters();
      });
    }

    // 恢复本地点赞状态
    var likedMap = safeGetJson(LIKE_STORAGE_KEY, {});
    if (gridEl) {
      gridEl.querySelectorAll('[data-mj-like]').forEach(function (btn) {
        var id = btn.getAttribute('data-mj-like');
        var base = parseInt(btn.getAttribute('data-base'), 10) || 0;
        if (likedMap[id]) {
          btn.classList.add('is-liked');
          var sp = btn.querySelector('span');
          if (sp) sp.textContent = String(base + 1);
        }
      });

      gridEl.addEventListener('click', function (e) {
        var likeBtn = e.target.closest('[data-mj-like]');
        if (likeBtn) {
          var id = likeBtn.getAttribute('data-mj-like');
          var base = parseInt(likeBtn.getAttribute('data-base'), 10) || 0;
          var map = safeGetJson(LIKE_STORAGE_KEY, {});
          map[id] = !map[id];
          safeSet(LIKE_STORAGE_KEY, JSON.stringify(map));
          likeBtn.classList.toggle('is-liked', !!map[id]);
          var sp = likeBtn.querySelector('span');
          if (sp) sp.textContent = String(base + (map[id] ? 1 : 0));
          return;
        }

        var tagBtn = e.target.closest('[data-mj-tag]');
        if (tagBtn && searchInput) {
          var tg = tagBtn.getAttribute('data-mj-tag');
          searchInput.value = searchInput.value === '#' + tg ? '' : '#' + tg;
          keyword = searchInput.value;
          applyFilters();
          return;
        }

        var openEl = e.target.closest('[data-mj-open]');
        if (openEl) {
          var mid = openEl.getAttribute('data-mj-open');
          if (mid && momentsMap[mid]) openModal(momentsMap[mid]);
        }
      });
    }

    function openModal(m) {
      if (!modal || !modalCard) return;
      var imgs = Array.isArray(m.images) && m.images.length
        ? '<div class="mj-modal-imgs">' + m.images.map(function (src) {
            return '<a href="' + esc(src) + '" data-fancybox="moments-modal" target="_blank" rel="noopener"><img src="' + esc(src) + '" alt="' + esc(m.title) + '"></a>';
          }).join('') + '</div>'
        : '';
      var code = m.code
        ? '<pre class="mj-modal-code"><code>' + esc(String(m.code).trim()) + '</code></pre>'
        : '';
      var metrics = Array.isArray(m.metrics) && m.metrics.length
        ? '<div class="mj-chips">' + m.metrics.map(function (x) {
            return '<span class="mj-chip is-metric">' + esc(x) + '</span>';
          }).join('') + '</div>'
        : '';
      var tags = Array.isArray(m.tags) && m.tags.length
        ? '<div class="mj-chips">' + m.tags.map(function (t) {
            return '<span class="mj-chip">#' + esc(t) + '</span>';
          }).join('') + '</div>'
        : '';
      var link = (m.link && m.link.url)
        ? '<div class="mj-modal-link"><a class="mj-cta" href="' + esc(m.link.url) + '">↗ ' + esc(m.link.label || '阅读关联文章') + '</a></div>'
        : '';
      var meta = [m.date, m.location, m.weather].filter(Boolean).join(' · ');

      modalCard.innerHTML =
        '<div class="mj-modal-head">' +
          '<span class="mj-status" data-type="' + esc(m.type) + '">' + esc(m.mood) + '</span>' +
          '<button type="button" class="mj-btn" id="mj-modal-close">✕ 关闭</button>' +
        '</div>' +
        '<h3 class="mj-modal-title">' + esc(m.title) + '</h3>' +
        '<div class="mj-modal-meta">' + esc(meta) + '</div>' +
        '<p class="mj-modal-text">' + esc(m.text) + '</p>' +
        metrics + code + imgs + tags + link;

      modal.classList.add('is-open');
      modal.setAttribute('aria-hidden', 'false');
      var closeBtn = document.getElementById('mj-modal-close');
      if (closeBtn) closeBtn.addEventListener('click', closeModal);
    }

    function closeModal() {
      if (!modal) return;
      modal.classList.remove('is-open');
      modal.setAttribute('aria-hidden', 'true');
    }

    if (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target === modal) closeModal();
      });
    }

    cleanupCurrent = function () {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (observer) observer.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', resizeSnake);
      portaledNodes.forEach(function (node) {
        if (node && node.parentNode === document.body) {
          document.body.removeChild(node);
        }
      });
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  document.addEventListener('pjax:complete', boot);
  document.addEventListener('pjax:send', teardown);
})();
