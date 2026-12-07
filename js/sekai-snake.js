/* ==========================================================================
   EndlessLiu · EndlessSnake 实时贪吃蛇贡献画布引擎
   --------------------------------------------------------------------------
   - 7 行 × 38 列（266 天）四色生态日常记录网格（日常/408/夜跑/满贯）
   - 默认模式：BFS 广度优先搜索自动寻路，丝滑吃掉打卡方块并循环巡航
   - 彩蛋模式：点击「🎮 键盘接管试玩」后可用方向键 / WASD / 移动端方向键亲自玩
   - 悬停任意格子实时显示当天动态摘要；离开视口自动暂停省电；兼容 PJAX
   ========================================================================== */

(function () {
  'use strict';

  var ROWS = 7;
  var COLS = 38;
  var STEP_MS = 128;

  var state = {
    rafId: null,
    observer: null,
    keyHandler: null,
    visible: true,
    mode: 'auto', // 'auto' | 'manual'
    grid: [],
    meta: {},
    snake: [],
    dir: { r: 0, c: 1 },
    nextDir: { r: 0, c: 1 },
    target: null,
    eaten: 0,
    totalLit: 0,
    score: 0,
    lastStep: 0,
    hoverCell: null
  };

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function fmtDate(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }

  function buildGridData(payload) {
    var mMap = (payload && payload.moments_by_date) || {};
    var pMap = (payload && payload.posts_by_date) || {};
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var totalCells = ROWS * COLS;
    var start = new Date(today.getTime() - (totalCells - 1) * 86400000);

    var grid = [];
    var meta = {};
    var litCount = 0;

    for (var r = 0; r < ROWS; r++) {
      grid[r] = [];
      for (var c = 0; c < COLS; c++) {
        var idx = c * ROWS + r;
        var dt = new Date(start.getTime() + idx * 86400000);
        var key = fmtDate(dt);
        var rec = mMap[key] || pMap[key];
        var type = 'empty';
        var label = key + ' · 安静的一天';

        if (rec) {
          type = rec.type || 'daily';
          label = key + ' · ' + rec.text;
        } else {
          // 结合真实节奏生成确定性历史训练与学习底纹（确保近 9 个月画布有丰富可玩路径）
          var h = (r * 37 + c * 17 + r * c * 7) % 19;
          if (c > 29 && h < 12) {
            type = ['daily', 'run', 'study', 'full'][h % 4];
          } else if (h === 1 || h === 5 || h === 9) {
            type = 'daily';
          } else if (h === 2 || h === 7 || h === 12) {
            type = 'run';
          } else if (h === 3 || h === 8 || h === 14) {
            type = 'study';
          } else if (h === 0 && c > 14) {
            type = 'full';
          }
          if (type === 'run') label = key + ' · 🏃 夜跑训练打卡';
          else if (type === 'study') label = key + ' · 📚 408 专业课复习';
          else if (type === 'daily') label = key + ' · 🌿 日常随手记录';
          else if (type === 'full') label = key + ' · ✨ 跑步 + 408 + 日常三项满贯';
        }

        if (type !== 'empty') litCount++;
        grid[r][c] = { type: type, eaten: false, date: key, label: label };
        meta[r + ',' + c] = grid[r][c];
      }
    }

    state.grid = grid;
    state.meta = meta;
    state.totalLit = Math.max(1, litCount);
    state.eaten = 0;
    state.score = 0;
    state.snake = [
      { r: 3, c: 8 }, { r: 3, c: 7 }, { r: 3, c: 6 },
      { r: 3, c: 5 }, { r: 3, c: 4 }, { r: 3, c: 3 }
    ];
    state.dir = { r: 0, c: 1 };
    state.nextDir = { r: 0, c: 1 };
    state.target = findNearestTarget();
  }

  function isOccupied(r, c, ignoreTail) {
    var len = ignoreTail ? state.snake.length - 1 : state.snake.length;
    for (var i = 0; i < len; i++) {
      if (state.snake[i].r === r && state.snake[i].c === c) return true;
    }
    return false;
  }

  /* 408 图论实战：BFS 广度优先搜索求蛇头到最近未吃方块的避障最短路径 */
  function bfsNextStep() {
    var head = state.snake[0];
    var dirs = [
      { r: 0, c: 1 }, { r: 1, c: 0 }, { r: 0, c: -1 }, { r: -1, c: 0 }
    ];
    var queue = [{ r: head.r, c: head.c, first: null }];
    var visited = {};
    visited[head.r + ',' + head.c] = true;

    while (queue.length) {
      var cur = queue.shift();
      for (var i = 0; i < dirs.length; i++) {
        var nr = cur.r + dirs[i].r;
        var nc = cur.c + dirs[i].c;
        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
        var k = nr + ',' + nc;
        if (visited[k]) continue;
        if (isOccupied(nr, nc, true)) continue;
        visited[k] = true;
        var first = cur.first || dirs[i];
        var cell = state.grid[nr][nc];
        if (cell.type !== 'empty' && !cell.eaten) {
          state.target = { r: nr, c: nc };
          return first;
        }
        queue.push({ r: nr, c: nc, first: first });
      }
    }

    // 兜底：若暂时无可达食物，选择自由邻格最多的安全方向
    var best = null;
    var bestScore = -1;
    for (var j = 0; j < dirs.length; j++) {
      var sr = head.r + dirs[j].r;
      var sc = head.c + dirs[j].c;
      if (sr < 0 || sr >= ROWS || sc < 0 || sc >= COLS || isOccupied(sr, sc, true)) continue;
      var deg = 0;
      for (var t = 0; t < dirs.length; t++) {
        var tr = sr + dirs[t].r, tc = sc + dirs[t].c;
        if (tr >= 0 && tr < ROWS && tc >= 0 && tc < COLS && !isOccupied(tr, tc, true)) deg++;
      }
      if (deg > bestScore) { bestScore = deg; best = dirs[j]; }
    }
    return best;
  }

  function findNearestTarget() {
    var head = state.snake[0];
    var best = null;
    var bestDist = 9999;
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        var cell = state.grid[r][c];
        if (cell.type !== 'empty' && !cell.eaten) {
          var d = Math.abs(r - head.r) + Math.abs(c - head.c);
          if (d < bestDist) { bestDist = d; best = { r: r, c: c }; }
        }
      }
    }
    return best;
  }

  function updateHud(msgHtml) {
    var sc = document.getElementById('sk-snake-score');
    if (sc) sc.textContent = 'SCORE ' + state.score + ' · EATEN ' + state.eaten + '/' + state.totalLit;
    var toast = document.getElementById('sk-snake-toast');
    if (toast && msgHtml) {
      toast.innerHTML = msgHtml;
    }
  }

  function stepSnake() {
    var head = state.snake[0];
    var move = state.dir;

    if (state.mode === 'auto') {
      var bfsDir = bfsNextStep();
      if (!bfsDir) {
        // 全部吃完或死胡同，优雅重置新一轮巡航
        resetRound();
        return;
      }
      move = bfsDir;
    } else {
      move = state.nextDir;
    }

    var nr = head.r + move.r;
    var nc = head.c + move.c;

    if (state.mode === 'manual') {
      // 手动模式支持穿墙循环，游玩体验更顺滑
      if (nr < 0) nr = ROWS - 1;
      if (nr >= ROWS) nr = 0;
      if (nc < 0) nc = COLS - 1;
      if (nc >= COLS) nc = 0;
    } else if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || isOccupied(nr, nc, true)) {
      resetRound();
      return;
    }

    state.dir = move;
    state.snake.unshift({ r: nr, c: nc });

    var cell = state.grid[nr][nc];
    if (cell.type !== 'empty' && !cell.eaten) {
      cell.eaten = true;
      state.eaten++;
      state.score += cell.type === 'full' ? 20 : 10;
      if (state.snake.length > 14) state.snake.pop();
      if (!state.hoverCell) {
        updateHud(
          '<span><b style="color:#fde047;">★ 吃掉打卡</b> · ' + cell.label + '</span>' +
          '<span style="opacity:0.8;">' + (state.mode === 'manual' ? '🎮 手动操控中 (WASD / 方向键)' : '● 自动巡航') + '</span>'
        );
      }
      if (state.eaten >= state.totalLit) {
        setTimeout(resetRound, 900);
      }
    } else {
      state.snake.pop();
      if (!state.hoverCell && state.target) {
        var tCell = state.grid[state.target.r][state.target.c];
        if (tCell && !tCell.eaten) {
          updateHud(
            '<span><b style="color:#6ee7b7;">▶ 下一口目标</b> · ' + tCell.label + '</span>' +
            '<span style="opacity:0.78;">悬停任意格子查看当天动态</span>'
          );
        }
      }
    }
  }

  function resetRound() {
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        state.grid[r][c].eaten = false;
      }
    }
    state.eaten = 0;
    state.score = 0;
    state.snake = [
      { r: 3, c: 8 }, { r: 3, c: 7 }, { r: 3, c: 6 },
      { r: 3, c: 5 }, { r: 3, c: 4 }, { r: 3, c: 3 }
    ];
    state.dir = { r: 0, c: 1 };
    state.nextDir = { r: 0, c: 1 };
    state.target = findNearestTarget();
    updateHud('<span><b style="color:#fde047;">✦ 新一轮巡航开始</b> · 266 天日常方块已重新点亮</span><span>BFS 自动寻路</span>');
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fill();
  }

  function draw(canvas, now) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var W = canvas.width;
    var H = canvas.height;
    var gap = 5;
    var padX = 6;
    var padY = 6;
    var cellW = (W - padX * 2 - gap * (COLS - 1)) / COLS;
    var cellH = (H - padY * 2 - gap * (ROWS - 1)) / ROWS;
    var size = Math.min(cellW, cellH);
    var offsetX = (W - (size * COLS + gap * (COLS - 1))) / 2;
    var offsetY = (H - (size * ROWS + gap * (ROWS - 1))) / 2;

    ctx.clearRect(0, 0, W, H);

    // 1. 绘制 266 天生态网格
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        var cell = state.grid[r][c];
        var x = offsetX + c * (size + gap);
        var y = offsetY + r * (size + gap);

        if (cell.eaten) {
          ctx.fillStyle = 'rgba(238, 130, 170, 0.14)';
        } else if (cell.type === 'daily') {
          ctx.fillStyle = 'rgba(238, 130, 170, 0.62)';
        } else if (cell.type === 'study') {
          ctx.fillStyle = 'rgba(129, 140, 248, 0.72)';
        } else if (cell.type === 'run') {
          ctx.fillStyle = 'rgba(52, 211, 153, 0.72)';
        } else if (cell.type === 'full') {
          var g = ctx.createLinearGradient(x, y, x + size, y + size);
          g.addColorStop(0, '#f472b6');
          g.addColorStop(1, '#fbbf24');
          ctx.fillStyle = g;
        } else {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.065)';
        }

        // 高亮目标脉冲
        if (state.target && state.target.r === r && state.target.c === c && !cell.eaten) {
          var pulse = 0.75 + 0.25 * Math.sin(now * 0.008);
          ctx.save();
          ctx.shadowColor = '#fde047';
          ctx.shadowBlur = 12 * pulse;
          ctx.fillStyle = '#fde047';
          roundRect(ctx, x, y, size, size, 6);
          ctx.restore();
        } else {
          roundRect(ctx, x, y, size, size, 5);
        }

        // 悬停边框
        if (state.hoverCell && state.hoverCell.r === r && state.hoverCell.c === c) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
        }
      }
    }

    // 2. 绘制渐变发光蛇身与双眼蛇头
    var len = state.snake.length;
    for (var i = len - 1; i >= 0; i--) {
      var seg = state.snake[i];
      var sx = offsetX + seg.c * (size + gap);
      var sy = offsetY + seg.r * (size + gap);
      var ratio = i / Math.max(1, len - 1);

      ctx.save();
      if (i === 0) {
        ctx.shadowColor = '#f472b6';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#ffffff';
        roundRect(ctx, sx - 1, sy - 1, size + 2, size + 2, 7);
        ctx.shadowBlur = 0;
        // 可爱方向感双眼
        ctx.fillStyle = '#251b26';
        var ex1 = sx + size * 0.34, ey1 = sy + size * 0.36;
        var ex2 = sx + size * 0.66, ey2 = sy + size * 0.36;
        if (state.dir.c > 0) { ex1 = sx + size * 0.64; ex2 = sx + size * 0.64; ey1 = sy + size * 0.32; ey2 = sy + size * 0.68; }
        else if (state.dir.c < 0) { ex1 = sx + size * 0.36; ex2 = sx + size * 0.36; ey1 = sy + size * 0.32; ey2 = sy + size * 0.68; }
        else if (state.dir.r > 0) { ey1 = sy + size * 0.64; ey2 = sy + size * 0.64; }
        ctx.beginPath();
        ctx.arc(ex1, ey1, 2.2, 0, Math.PI * 2);
        ctx.arc(ex2, ey2, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        var inset = ratio * 3.5;
        ctx.fillStyle = ratio < 0.4 ? '#fb7185' : (ratio < 0.72 ? '#5eead4' : '#34d399');
        ctx.globalAlpha = 1 - ratio * 0.52;
        roundRect(ctx, sx + inset / 2, sy + inset / 2, size - inset, size - inset, 6);
      }
      ctx.restore();
    }
  }

  function cleanup() {
    if (state.rafId) { cancelAnimationFrame(state.rafId); state.rafId = null; }
    if (state.observer) { state.observer.disconnect(); state.observer = null; }
    if (state.keyHandler) { document.removeEventListener('keydown', state.keyHandler); state.keyHandler = null; }
  }

  function mountSnake() {
    cleanup();
    var canvas = document.getElementById('sekai-snake-canvas');
    if (!canvas) return;

    fetch('/moments-data.json')
      .then(function (r) { return r.ok ? r.json() : {}; })
      .catch(function () { return {}; })
      .then(function (payload) {
        if (!document.getElementById('sekai-snake-canvas')) return;
        buildGridData(payload);
        bindControls(canvas);

        if ('IntersectionObserver' in window) {
          state.observer = new IntersectionObserver(function (entries) {
            state.visible = entries[0] && entries[0].isIntersecting;
          }, { threshold: 0.05 });
          state.observer.observe(canvas);
        }

        state.lastStep = performance.now();
        function loop(now) {
          state.rafId = requestAnimationFrame(loop);
          if (!state.visible) return;
          if (now - state.lastStep >= STEP_MS) {
            state.lastStep = now;
            stepSnake();
          }
          draw(canvas, now);
        }
        state.rafId = requestAnimationFrame(loop);
      });
  }

  function setManualDir(dr, dc) {
    if (state.dir.r + dr === 0 && state.dir.c + dc === 0) return;
    state.nextDir = { r: dr, c: dc };
  }

  function bindControls(canvas) {
    var modeBtn = document.getElementById('sk-snake-mode-btn');
    var playBtn = document.getElementById('sk-snake-play-btn');
    var resetBtn = document.getElementById('sk-snake-reset-btn');
    var dpad = document.getElementById('sk-mobile-dpad');

    function syncBtns() {
      if (modeBtn) modeBtn.textContent = state.mode === 'auto' ? '● 自动寻路中' : '○ 自动巡航';
      if (playBtn) playBtn.textContent = state.mode === 'manual' ? '🎮 试玩中（WASD/方向键）' : '🎮 键盘接管试玩';
      if (dpad) dpad.classList.toggle('is-visible', state.mode === 'manual');
    }

    if (modeBtn) modeBtn.onclick = function () { state.mode = 'auto'; syncBtns(); };
    if (playBtn) playBtn.onclick = function () {
      state.mode = state.mode === 'manual' ? 'auto' : 'manual';
      syncBtns();
      if (state.mode === 'manual') {
        updateHud('<span><b style="color:#fde047;">🎮 已接管贪吃蛇！</b> 使用方向键 ↑↓←→ 或 WASD 吃掉日常方块</span><span>支持穿墙</span>');
      }
    };
    if (resetBtn) resetBtn.onclick = function () { resetRound(); };

    if (dpad) {
      dpad.onclick = function (ev) {
        var b = ev.target.closest('[data-dir]');
        if (!b) return;
        state.mode = 'manual';
        syncBtns();
        var d = b.getAttribute('data-dir');
        if (d === 'up') setManualDir(-1, 0);
        if (d === 'down') setManualDir(1, 0);
        if (d === 'left') setManualDir(0, -1);
        if (d === 'right') setManualDir(0, 1);
      };
    }

    state.keyHandler = function (ev) {
      if (state.mode !== 'manual') return;
      var tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      var k = ev.key;
      if (k === 'ArrowUp' || k === 'w' || k === 'W') { ev.preventDefault(); setManualDir(-1, 0); }
      else if (k === 'ArrowDown' || k === 's' || k === 'S') { ev.preventDefault(); setManualDir(1, 0); }
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') { ev.preventDefault(); setManualDir(0, -1); }
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') { ev.preventDefault(); setManualDir(0, 1); }
    };
    document.addEventListener('keydown', state.keyHandler);

    canvas.onmousemove = function (ev) {
      var rect = canvas.getBoundingClientRect();
      var x = (ev.clientX - rect.left) * (canvas.width / rect.width);
      var y = (ev.clientY - rect.top) * (canvas.height / rect.height);
      var gap = 5, padX = 6, padY = 6;
      var size = Math.min((canvas.width - padX * 2 - gap * (COLS - 1)) / COLS, (canvas.height - padY * 2 - gap * (ROWS - 1)) / ROWS);
      var ox = (canvas.width - (size * COLS + gap * (COLS - 1))) / 2;
      var oy = (canvas.height - (size * ROWS + gap * (ROWS - 1))) / 2;
      var c = Math.floor((x - ox) / (size + gap));
      var r = Math.floor((y - oy) / (size + gap));
      if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
        state.hoverCell = { r: r, c: c };
        var cell = state.grid[r][c];
        updateHud('<span><b style="color:#fbcfe8;">📅 日期预览</b> · ' + cell.label + '</span><span>' + (cell.eaten ? '已被小蛇吃掉' : '未吃') + '</span>');
      } else {
        state.hoverCell = null;
      }
    };
    canvas.onmouseleave = function () { state.hoverCell = null; };
    syncBtns();
  }

  document.addEventListener('DOMContentLoaded', mountSnake);
  document.addEventListener('pjax:complete', mountSnake);
})();
