/* ==========================================================================
   EndlessLoop · 折纸信笺飞机光标 × 十字星闪点击 × 头像五声音阶八音盒
   --------------------------------------------------------------------------
   - 桌面精细指针（pointer: fine）：启用 0ms 零延迟折纸信笺飞机 SVG 指针 +
     气动微偏航 + 1.4px 淡金轻航迹（静止自动停帧省电）+ 情境微标，不回退三角箭头。
   - 全站左键点击：非圆形「旋转菱形星芒 + 十字光刃 + 6 颗折纸星芒 ✧/✦」。
   - 头像旋转音效：Web Audio API 零外链实时合成黄铜八音盒五声音阶（6 连击三和弦
     + 彩蛋气泡）；左下角胡桃木黑胶唱机播放时自动 Ducking 降权 40%。
   - 全站事件委托绑定，PJAX 切页零重复监听。
   ========================================================================== */

(function () {
  'use strict';

  var CAPS = window.EL_CAPS || {};
  var reduceMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isFinePointer =
    window.matchMedia && window.matchMedia('(pointer: fine)').matches;
  var fxEnabled = CAPS.reduce !== true && CAPS.saveData !== true && !reduceMotion;

  var bound = false;
  var lastFxAt = 0;

  /* ---------------------------------------------------------------------
     1. Web Audio API 物理合成音效引擎（零外链 / 0 KB）
     --------------------------------------------------------------------- */
  var audioCtx = null;
  var PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]; // C5 D5 E5 G5 A5 C6
  var BUBBLES = [
    '信封抓稳啦~ ♪',
    '再转要晕乎乎啦 ✦',
    '五声音阶好听吗？',
    '风铃轻轻响了一下',
    '再来一下有惊喜！',
    '✨ 解锁隐藏三和弦 ♪'
  ];
  var combo = 0;
  var lastSpinAt = 0;
  var bubbleTimer = null;

  function isSfxMuted() {
    try {
      return localStorage.getItem('el-sfx-muted') === '1';
    } catch (e) {
      return false;
    }
  }

  function isVinylPlaying() {
    var p = document.getElementById('el-walnut-player');
    if (p && p.classList.contains('is-playing')) return true;
    var g = document.getElementById('listening-console');
    if (g && g.classList.contains('is-playing')) return true;
    return false;
  }

  function ensureAudio() {
    if (isSfxMuted()) return null;
    if (!audioCtx) {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function playMusicBoxNote(freq, gainScale, delay) {
    var ctx = ensureAudio();
    if (!ctx || ctx.state !== 'running') return;
    var duck = isVinylPlaying() ? 0.58 : 1;
    var t = ctx.currentTime + (delay || 0);
    var vol = (gainScale || 1) * 0.14 * duck;

    var o1 = ctx.createOscillator();
    var o2 = ctx.createOscillator();
    var g = ctx.createGain();
    var g2 = ctx.createGain();

    o1.type = 'sine';
    o1.frequency.setValueAtTime(freq, t);
    o2.type = 'triangle';
    o2.frequency.setValueAtTime(freq * 2, t);
    g2.gain.setValueAtTime(0.22, t);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.92);

    o1.connect(g);
    o2.connect(g2);
    g2.connect(g);
    g.connect(ctx.destination);

    o1.start(t);
    o2.start(t);
    o1.stop(t + 0.96);
    o2.stop(t + 0.96);
  }

  function playChord() {
    playMusicBoxNote(523.25, 0.85, 0);
    playMusicBoxNote(659.25, 0.8, 0.075);
    playMusicBoxNote(783.99, 0.8, 0.15);
    playMusicBoxNote(1046.5, 0.95, 0.225);
  }

  function playSwitchClick() {
    var ctx = ensureAudio();
    if (!ctx || ctx.state !== 'running') return;
    var duck = isVinylPlaying() ? 0.6 : 1;
    var t = ctx.currentTime;
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1380, t);
    o.frequency.exponentialRampToValueAtTime(240, t + 0.03);
    g.gain.setValueAtTime(0.11 * duck, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    o.stop(t + 0.05);
  }

  function playWingChime() {
    playMusicBoxNote(659.25, 0.55, 0);
    playMusicBoxNote(987.77, 0.5, 0.07);
  }

  function playClickTick() {
    var ctx = ensureAudio();
    if (!ctx || ctx.state !== 'running') return;
    var duck = isVinylPlaying() ? 0.55 : 1;
    var t = ctx.currentTime;
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(900, t);
    o.frequency.exponentialRampToValueAtTime(1340, t + 0.042);
    g.gain.setValueAtTime(0.036 * duck, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    o.stop(t + 0.065);
  }

  function showAvatarBubble(cardInfo, text) {
    if (!cardInfo) return;
    var bub = cardInfo.querySelector('.el-avatar-bubble');
    if (!bub) {
      bub = document.createElement('div');
      bub.className = 'el-avatar-bubble';
      bub.setAttribute('aria-hidden', 'true');
      cardInfo.appendChild(bub);
    }
    bub.textContent = text;
    bub.classList.add('is-show');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(function () {
      bub.classList.remove('is-show');
    }, 1600);
  }

  function triggerAvatarSpin(avatarEl) {
    var now = performance.now();
    if (now - lastSpinAt < 260) return;
    if (now - lastSpinAt > 5000) combo = 0;
    lastSpinAt = now;

    var cardInfo = avatarEl.closest ? avatarEl.closest('.card-info') : null;
    var ctx = ensureAudio();

    if (!ctx || ctx.state !== 'running') {
      showAvatarBubble(cardInfo, '轻点页面唤醒八音盒 ♪');
      return;
    }

    var idx = combo % PENTA.length;
    combo++;

    if (idx === PENTA.length - 1) {
      playChord();
      var rect = avatarEl.getBoundingClientRect();
      if (fxEnabled) {
        spawnStarBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 10, true);
      }
    } else {
      playMusicBoxNote(PENTA[idx], 1.0, 0);
    }

    showAvatarBubble(cardInfo, BUBBLES[idx]);
  }

  /* ---------------------------------------------------------------------
     2. 非圆形点击特效：旋转菱形星芒 + 十字光刃 + 折纸星芒粒子
     --------------------------------------------------------------------- */
  function autoRemove(el) {
    el.addEventListener(
      'animationend',
      function () {
        el.remove();
      },
      { once: true }
    );
  }

  function spawnStarBurst(x, y, count, force) {
    if (!fxEnabled) return;
    var now = performance.now();
    if (!force && now - lastFxAt < 140) return;
    lastFxAt = now;

    var dia = document.createElement('span');
    dia.className = 'el-fx-diamond';
    dia.setAttribute('aria-hidden', 'true');
    dia.style.left = x + 'px';
    dia.style.top = y + 'px';
    document.body.appendChild(dia);
    autoRemove(dia);

    var fh = document.createElement('span');
    fh.className = 'el-fx-flare-h';
    fh.setAttribute('aria-hidden', 'true');
    fh.style.left = x + 'px';
    fh.style.top = y + 'px';
    document.body.appendChild(fh);
    autoRemove(fh);

    var fv = document.createElement('span');
    fv.className = 'el-fx-flare-v';
    fv.setAttribute('aria-hidden', 'true');
    fv.style.left = x + 'px';
    fv.style.top = y + 'px';
    document.body.appendChild(fv);
    autoRemove(fv);

    var isLight = document.documentElement.getAttribute('data-theme') === 'light';
    var c1 = isLight ? '#d97706' : '#fde68a';
    var c2 = isLight ? '#db2777' : '#f472b6';
    var n = count || 6;
    var baseAngle = Math.random() * Math.PI * 2;

    for (var i = 0; i < n; i++) {
      var angle = baseAngle + (i * Math.PI * 2) / n + (Math.random() - 0.5) * 0.35;
      var dist = 22 + Math.random() * 22;
      var shard = document.createElement('span');
      shard.className = 'el-fx-shard';
      shard.setAttribute('aria-hidden', 'true');
      shard.textContent = i % 2 === 0 ? '✧' : '✦';
      shard.style.left = x + 'px';
      shard.style.top = y + 'px';
      shard.style.color = i % 2 === 0 ? c1 : c2;
      shard.style.setProperty('--el-dx', (Math.cos(angle) * dist).toFixed(1) + 'px');
      shard.style.setProperty('--el-dy', (Math.sin(angle) * dist).toFixed(1) + 'px');
      shard.style.setProperty('--el-rot', ((Math.random() - 0.5) * 150).toFixed(0) + 'deg');
      document.body.appendChild(shard);
      autoRemove(shard);
    }
  }

  /* ---------------------------------------------------------------------
     3. 折纸信笺飞机自定义矢量指针（桌面精细指针，0ms 精准尖端热点）
     --------------------------------------------------------------------- */
  function initOrigamiCursor() {
    if (!isFinePointer || document.getElementById('el-plane-cursor')) return;

    document.documentElement.classList.add('el-plane-cursor-on');

    // 淡金轻航迹画布
    var canvas = null;
    var cctx = null;
    var cw = 0;
    var ch = 0;
    if (fxEnabled) {
      canvas = document.createElement('canvas');
      canvas.id = 'el-plane-trail';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
      cctx = canvas.getContext('2d');
    }

    function resizeCanvas() {
      if (!canvas || !cctx) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      cw = window.innerWidth;
      ch = window.innerHeight;
      canvas.width = cw * dpr;
      canvas.height = ch * dpr;
      canvas.style.width = cw + 'px';
      canvas.style.height = ch + 'px';
      cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas, { passive: true });

    var cursor = document.createElement('div');
    cursor.id = 'el-plane-cursor';
    cursor.className = 'el-plane-cursor';
    cursor.setAttribute('aria-hidden', 'true');
    cursor.innerHTML =
      '<div class="el-plane-cursor__svg" id="el-plane-svg">' +
        '<svg viewBox="0 0 32 32" width="30" height="30" fill="none" xmlns="http://www.w3.org/2000/svg">' +
          '<path d="M2.5 2.5 L28 11.5 L16 16 L11.5 28 Z" fill="url(#el-pl-grad)" stroke="#fffbeb" stroke-width="1.25" stroke-linejoin="round"/>' +
          '<path d="M2.5 2.5 L16 16 L20.5 21 L14.5 18.5 Z" fill="#f472b6" fill-opacity="0.86"/>' +
          '<path d="M2.5 2.5 L16 16" stroke="#b45309" stroke-opacity="0.55" stroke-width="1.15"/>' +
          '<defs><linearGradient id="el-pl-grad" x1="2" y1="2" x2="26" y2="26">' +
            '<stop stop-color="#ffffff"/><stop offset="0.55" stop-color="#fde68a"/><stop offset="1" stop-color="#f9a8d4"/>' +
          '</linearGradient></defs>' +
        '</svg>' +
      '</div>' +
      '<div class="el-plane-cursor__beam"></div>' +
      '<div class="el-plane-cursor__tag" id="el-plane-tag">VIEW ↗</div>';
    document.body.appendChild(cursor);

    var svgWrap = document.getElementById('el-plane-svg');
    var tagEl = document.getElementById('el-plane-tag');

    var lastMx = -100;
    var lastMy = -100;
    var tiltDeg = 0;
    var targetTilt = 0;
    var ribbonPts = [];
    var rafId = 0;

    function tick() {
      tiltDeg += (targetTilt - tiltDeg) * 0.2;
      targetTilt *= 0.88;

      if (!cursor.classList.contains('is-hover') && !cursor.classList.contains('is-down')) {
        svgWrap.style.transform = 'rotate(' + tiltDeg.toFixed(1) + 'deg)';
      } else {
        svgWrap.style.transform = '';
      }

      if (cctx) {
        cctx.clearRect(0, 0, cw, ch);
        if (ribbonPts.length > 1) {
          var isLight = document.documentElement.getAttribute('data-theme') === 'light';
          var rgb = isLight ? '180, 83, 9' : '253, 230, 138';
          for (var i = 1; i < ribbonPts.length; i++) {
            var p0 = ribbonPts[i - 1];
            var p1 = ribbonPts[i];
            p1.life -= 0.07;
            if (p1.life <= 0) continue;
            cctx.beginPath();
            cctx.moveTo(p0.x, p0.y);
            cctx.lineTo(p1.x, p1.y);
            cctx.strokeStyle = 'rgba(' + rgb + ',' + (p1.life * 0.44).toFixed(2) + ')';
            cctx.lineWidth = 1.4;
            cctx.stroke();
          }
          ribbonPts = ribbonPts.filter(function (p) {
            return p.life > 0;
          });
        }
      }

      // 静止且航迹淡出后自动停止 rAF，0% 空闲 CPU
      if (ribbonPts.length > 1 || Math.abs(tiltDeg) > 0.12 || Math.abs(targetTilt) > 0.12) {
        rafId = requestAnimationFrame(tick);
      } else {
        if (cctx) cctx.clearRect(0, 0, cw, ch);
        rafId = 0;
      }
    }

    function wakeLoop() {
      if (!rafId) rafId = requestAnimationFrame(tick);
    }

    document.addEventListener(
      'pointermove',
      function (e) {
        if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
        var mx = e.clientX;
        var my = e.clientY;
        var vx = lastMx === -100 ? 0 : mx - lastMx;
        var vy = lastMy === -100 ? 0 : my - lastMy;
        lastMx = mx;
        lastMy = my;

        cursor.style.transform = 'translate3d(' + (mx - 3) + 'px,' + (my - 3) + 'px,0)';
        if (!cursor.classList.contains('is-visible')) cursor.classList.add('is-visible');

        if (Math.abs(vx) + Math.abs(vy) > 1.5) {
          targetTilt = Math.max(-22, Math.min(22, vx * 0.9));
        }
        if (cctx && Math.hypot(vx, vy) > 2) {
          ribbonPts.push({ x: mx + 12, y: my + 12, life: 1 });
          if (ribbonPts.length > 16) ribbonPts.shift();
        }
        wakeLoop();

        var t = e.target;
        var textEl =
          t && t.closest
            ? t.closest('input, textarea, [contenteditable="true"], pre, code')
            : null;
        var avatarEl =
          t && t.closest ? t.closest('#aside-content .card-info .avatar-img') : null;
        var artEl =
          t && t.closest
            ? t.closest('.gw-exhibit-frame, .pw-card, .post_cover, .frame-card, .exhibit-card')
            : null;
        var clickEl =
          t && t.closest
            ? t.closest('a, button, [role="button"], .site-page, summary, .el-wt-trigger')
            : null;

        cursor.classList.toggle('is-text', !!textEl);
        cursor.classList.toggle('is-hover', !textEl && !!(clickEl || artEl || avatarEl));

        if (!textEl && avatarEl) {
          tagEl.textContent = 'SPIN ♪';
          cursor.classList.add('has-tag');
        } else if (!textEl && artEl) {
          tagEl.textContent = 'VIEW ↗';
          cursor.classList.add('has-tag');
        } else {
          cursor.classList.remove('has-tag');
        }
      },
      { passive: true }
    );

    document.addEventListener(
      'pointerdown',
      function () {
        cursor.classList.add('is-down');
      },
      { passive: true }
    );
    document.addEventListener(
      'pointerup',
      function () {
        cursor.classList.remove('is-down');
      },
      { passive: true }
    );
    document.addEventListener('mouseleave', function () {
      cursor.classList.remove('is-visible');
    });
  }

  /* ---------------------------------------------------------------------
     4. 全局事件绑定（PJAX 安全，仅绑定一次）
     --------------------------------------------------------------------- */
  function initAll() {
    if (bound) return;
    bound = true;

    initOrigamiCursor();

    // 左键点击：解锁音频 + 十字星闪特效 + 微音效
    document.addEventListener(
      'pointerdown',
      function (e) {
        ensureAudio();
        if (e.button && e.button !== 0) return;
        var t = e.target;
        if (t && t.closest && t.closest('input, textarea, select')) return;
        spawnStarBurst(e.clientX, e.clientY, 6, false);

        if (t && t.closest) {
          if (t.closest('#el-nav-theme, #lightBtn')) {
            playSwitchClick();
            return;
          }
          if (t.closest('#gw-exhibit-next, #gw-wing-btn, .gw-floor-item')) {
            playWingChime();
            return;
          }
          var av = t.closest('#aside-content .card-info .avatar-img');
          if (av) {
            triggerAvatarSpin(av);
            return;
          }
        }
        playClickTick();
      },
      { passive: true }
    );

    // 头像悬停旋转触发八音盒（事件委托，PJAX 切页自动生效）
    document.addEventListener(
      'pointerover',
      function (e) {
        var av = e.target && e.target.closest
          ? e.target.closest('#aside-content .card-info .avatar-img')
          : null;
        if (!av) return;
        if (e.relatedTarget && av.contains(e.relatedTarget)) return;
        triggerAvatarSpin(av);
      },
      { passive: true }
    );
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll, { once: true });
  } else {
    initAll();
  }
})();
