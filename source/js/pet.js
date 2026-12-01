/* ==========================================================================
   EndlessLoop · 星尘点击反馈（克制版）
   --------------------------------------------------------------------------
   已下线原先的 6 只挂边宠物与 Hello Kitty / 核心价值观贴纸：
   改为极轻量的同心星尘光环 + 4 颗微光粒子，不遮挡正文与移动端抽屉。
   严格保证全局只绑定一次 pointerdown（防止 PJAX 切页导致监听叠加）。
   ========================================================================== */

(function () {
  'use strict';

  var CAPS = window.EL_CAPS || {};
  var reduceMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var enabled = CAPS.reduce !== true && CAPS.saveData !== true && !reduceMotion;

  var bound = false;
  var lastFxAt = 0;

  function autoRemove(el) {
    el.addEventListener(
      'animationend',
      function () {
        el.remove();
      },
      { once: true }
    );
  }

  function spawnStardust(x, y) {
    var now = performance.now();
    // 节流：避免快速连点堆叠 DOM
    if (now - lastFxAt < 180) return;
    lastFxAt = now;

    var ring = document.createElement('span');
    ring.className = 'el-click-ring';
    ring.setAttribute('aria-hidden', 'true');
    ring.style.left = x + 'px';
    ring.style.top = y + 'px';
    document.body.appendChild(ring);
    autoRemove(ring);

    // 4 颗克制微星尘，沿 4 个错开角度轻轻散开
    var baseAngle = Math.random() * Math.PI * 0.5;
    for (var i = 0; i < 4; i++) {
      var angle = baseAngle + (i * Math.PI) / 2 + (Math.random() - 0.5) * 0.45;
      var dist = 16 + Math.random() * 14;
      var dot = document.createElement('span');
      dot.className = 'el-click-spark';
      dot.setAttribute('aria-hidden', 'true');
      dot.style.left = x + 'px';
      dot.style.top = y + 'px';
      dot.style.setProperty('--el-dx', (Math.cos(angle) * dist).toFixed(1) + 'px');
      dot.style.setProperty('--el-dy', (Math.sin(angle) * dist).toFixed(1) + 'px');
      document.body.appendChild(dot);
      autoRemove(dot);
    }
  }

  function initClickFx() {
    if (!enabled || bound) return;
    bound = true;

    document.addEventListener(
      'pointerdown',
      function (e) {
        // 仅响应主按键 / 触摸；忽略在表单控件内的点击
        if (e.button && e.button !== 0) return;
        var t = e.target;
        if (t && t.closest && t.closest('input, textarea, select')) return;
        spawnStardust(e.clientX, e.clientY);
      },
      { passive: true }
    );
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initClickFx, { once: true });
  } else {
    initClickFx();
  }
})();
